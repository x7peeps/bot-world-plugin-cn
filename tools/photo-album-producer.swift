// Local, user-session-only producer for the existing LED studio.
// Compile inside an authorized macOS session. No network, mount, or daemon.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
import CryptoKit
import Darwin

private let manifestName = "photo-album.json"
private let maxEntries = 1024
private let maxCandidates = 4096
private let maxSourceBytes: Int64 = 128 * 1024 * 1024
private let maxPreviewBytes = 48 * 1024
private let maxFullBytes = 320 * 1024
private let maxCacheBytes = 384 * 1024 * 1024
private let cacheTTL: Int64 = 7 * 24 * 60 * 60 * 1000

private enum AlbumError: Error { case configuration, privacy, sourceUnavailable, cache, busy }
private func millis() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }
private func digest(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }
private func hex(_ s: String, _ n: Int) -> Bool {
    s.utf8.count == n && s.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
}
private func newAlbum() -> String { UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased() }
private func canonical(_ path: String) -> String? {
    guard path.hasPrefix("/"), !path.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }),
          path.count <= 2048, (path as NSString).standardizingPath == path,
          let ptr = realpath(path, nil) else { return nil }
    defer { free(ptr) }
    return String(cString: ptr) == path ? path : nil
}
private func fileStat(_ path: String) -> stat? { var value = stat(); return lstat(path, &value) == 0 ? value : nil }
private func kind(_ s: stat, _ type: mode_t) -> Bool { (s.st_mode & mode_t(S_IFMT)) == type }
private func owned(_ s: stat, _ mode: mode_t) -> Bool {
    s.st_uid == geteuid() && s.st_mode & 0o7777 == mode
}
private func privateDirectory(_ path: String) -> Bool {
    guard canonical(path) == path, let st = fileStat(path) else { return false }
    return kind(st, mode_t(S_IFDIR)) && owned(st, 0o700)
}
private func privateFile(_ path: String, _ cap: Int) -> Bool {
    guard canonical(path) == path, let st = fileStat(path) else { return false }
    return kind(st, mode_t(S_IFREG)) && owned(st, 0o600) && st.st_nlink == 1 && st.st_size > 0 && st.st_size <= cap
}
private func version(_ s: stat) -> String {
    "\(s.st_dev):\(s.st_ino):\(s.st_size):\(s.st_mtimespec.tv_sec):\(s.st_mtimespec.tv_nsec):\(s.st_ctimespec.tv_sec):\(s.st_ctimespec.tv_nsec)"
}
private func safeReadPrivate(_ path: String, cap: Int) -> Data? {
    guard privateFile(path, cap), let before = fileStat(path) else { return nil }
    let fd = open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK)
    guard fd >= 0 else { return nil }
    defer { close(fd) }
    var observed = stat()
    guard fstat(fd, &observed) == 0, version(observed) == version(before) else { return nil }
    var result = Data(count: Int(before.st_size))
    let read = result.withUnsafeMutableBytes { b -> Int in
        guard let target = b.baseAddress else { return -1 }
        var cursor = 0
        while cursor < b.count {
            let n = Darwin.read(fd, target.advanced(by: cursor), b.count-cursor)
            if n <= 0 { return -1 }
            cursor += n
        }
        return cursor
    }
    guard read == result.count, fstat(fd, &observed) == 0, version(observed) == version(before),
          privateFile(path, cap), let after = fileStat(path), version(after) == version(before) else { return nil }
    return result
}
private func atomicWrite(_ data: Data, _ path: String) throws {
    let parent = (path as NSString).deletingLastPathComponent
    guard privateDirectory(parent), !data.isEmpty else { throw AlbumError.privacy }
    if fileStat(path) != nil && !privateFile(path, Int.max) { throw AlbumError.privacy }
    let tmp = parent + "/.pending-" + newAlbum()
    let fd = open(tmp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, mode_t(0o600))
    guard fd >= 0 else { throw AlbumError.cache }
    var renamed = false
    defer { close(fd); if !renamed { _ = unlink(tmp) } }
    let ok = data.withUnsafeBytes { b -> Bool in
        guard let bytes = b.baseAddress else { return false }
        var i = 0
        while i < b.count {
            let n = Darwin.write(fd, bytes.advanced(by: i), b.count-i)
            if n <= 0 { return false }
            i += n
        }
        return true
    }
    guard ok, fchmod(fd, 0o600) == 0, fsync(fd) == 0, privateDirectory(parent),
          rename(tmp, path) == 0 else { throw AlbumError.cache }
    renamed = true
}
private func safeRoot(_ path: String, readOnly: Bool) -> Bool {
    guard canonical(path) == path, let st = fileStat(path), kind(st, mode_t(S_IFDIR)), access(path, R_OK | X_OK) == 0 else { return false }
    if readOnly {
        guard (try? URL(fileURLWithPath: path).resourceValues(forKeys: [.volumeIsReadOnlyKey]).volumeIsReadOnly) == true else { return false }
    }
    return true
}
private struct Candidate {
    let root: String
    let path: String
    let fingerprint: String
    let stamp: String
    let size: Int64
    let raw: Bool
}
private let accepted = Set(["cr3", "jpg", "jpeg", "png", "webp", "heic", "heif"])
private func scan(roots: [String], requireReadOnly: Bool) throws -> [Candidate] {
    var results: [Candidate] = []
    for root in roots {
        guard safeRoot(root, readOnly: requireReadOnly) else { throw AlbumError.sourceUnavailable }
        // Only direct regular files in each explicitly selected directory.
        // Do not recurse or resolve symlinks into adjacent/private folders.
        let urls = try FileManager.default.contentsOfDirectory(at: URL(fileURLWithPath: root, isDirectory: true),
            includingPropertiesForKeys: nil, options: [.skipsHiddenFiles])
        guard urls.count <= maxCandidates else { throw AlbumError.configuration }
        for url in urls {
            let path = url.path, ext = url.pathExtension.lowercased()
            guard accepted.contains(ext), canonical(path) == path, (path as NSString).deletingLastPathComponent == root,
                  let st = fileStat(path), kind(st, mode_t(S_IFREG)), st.st_nlink == 1,
                  st.st_size > 0, st.st_size <= maxSourceBytes else { continue }
            let stamp = version(st)
            results.append(Candidate(root: root, path: path,
                fingerprint: digest(Data((path + "\u{0}" + stamp).utf8)), stamp: stamp, size: st.st_size, raw: ext == "cr3"))
            if results.count > maxCandidates { throw AlbumError.configuration }
        }
    }
    return results
}
// A verified descriptor-backed provider lets ImageIO seek to metadata or an
// embedded preview without copying entire RAW files into process memory.
private final class SourceDescriptor {
    let fd: Int32
    let size: Int64
    init(_ fd: Int32, _ size: Int64) { self.fd = fd; self.size = size }
    deinit { close(fd) }
}
private func imageSource(_ item: Candidate, requireReadOnly: Bool) -> (CGImageSource, SourceDescriptor)? {
    guard safeRoot(item.root, readOnly: requireReadOnly), canonical(item.path) == item.path,
          let before = fileStat(item.path), kind(before, mode_t(S_IFREG)), version(before) == item.stamp else { return nil }
    let fd = open(item.path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK)
    guard fd >= 0 else { return nil }
    var actual = stat()
    guard fstat(fd, &actual) == 0, version(actual) == item.stamp else { close(fd); return nil }
    let handle = SourceDescriptor(fd, item.size)
    let info = Unmanaged.passRetained(handle).toOpaque()
    var callbacks = CGDataProviderDirectCallbacks(version: 0,
        getBytePointer: nil, releaseBytePointer: nil,
        getBytesAtPosition: { ptr, target, offset, count in
            guard let ptr = ptr else { return 0 }
            let handle = Unmanaged<SourceDescriptor>.fromOpaque(ptr).takeUnretainedValue()
            guard offset >= 0, offset < handle.size else { return 0 }
            let bounded = min(count, Int(handle.size-offset))
            let read = pread(handle.fd, target, bounded, offset)
            return read > 0 ? read : 0
        },
        releaseInfo: { ptr in if let ptr = ptr { Unmanaged<SourceDescriptor>.fromOpaque(ptr).release() } })
    guard let provider = CGDataProvider(directInfo: info, size: item.size, callbacks: &callbacks) else {
        Unmanaged<SourceDescriptor>.fromOpaque(info).release(); return nil
    }
    guard let source = CGImageSourceCreateWithDataProvider(provider, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
    return (source, handle)
}
private func flatten(_ image: CGImage, maxSide: Int) -> CGImage? {
    let scale = min(1.0, Double(maxSide) / Double(max(image.width, image.height)))
    let w = max(1, Int((Double(image.width) * scale).rounded())), h = max(1, Int((Double(image.height) * scale).rounded()))
    guard w > h, let srgb = CGColorSpace(name: CGColorSpace.sRGB),
          let context = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                  space: srgb, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
    context.setFillColor(red: 0.13, green: 0.14, blue: 0.17, alpha: 1)
    context.fill(CGRect(x: 0,y: 0,width: w,height: h))
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: 0,y: 0,width: w,height: h))
    return context.makeImage()
}
// JPEG marker parser: retain only image coding segments and optional fixed,
// thumbnail-free JFIF. EXIF/XMP, ICC (already rendered to sRGB), comments and
// all other APP data are removed. No data beyond EOI survives.
private func cleanJPEG(_ data: Data) -> Data? {
    let a = [UInt8](data)
    guard a.count > 32, a[0] == 255, a[1] == 216 else { return nil }
    var out = Data([255,216]), i = 2, scans = 0, segments = 0, inScan = false
    while i < a.count && segments < 512 {
        if inScan {
            let start = i
            while i < a.count {
                if a[i] != 255 { i += 1; continue }
                let marker = i
                while i < a.count && a[i] == 255 { i += 1 }
                guard i < a.count else { return nil }
                if a[i] == 0 || (208...215).contains(a[i]) { i += 1; continue }
                i = marker; break
            }
            guard i < a.count else { return nil }
            out.append(contentsOf: a[start..<i]); inScan = false
        }
        guard a[i] == 255 else { return nil }
        while i < a.count && a[i] == 255 { i += 1 }
        guard i < a.count else { return nil }
        let marker = a[i]; i += 1; segments += 1
        if marker == 217 {
            guard i == a.count, scans > 0 else { return nil }
            out.append(contentsOf: [255,217]); return out
        }
        guard i+2 <= a.count else { return nil }
        let length = Int(a[i])*256 + Int(a[i+1]), end = i+length
        guard length >= 2, end <= a.count else { return nil }
        let essential = [UInt8(192),194,196,219,221,218].contains(marker)
        let jfif = marker == 224 && length == 16 && Array(a[(i+2)..<(i+7)]) == [74,70,73,70,0] && a[end-2] == 0 && a[end-1] == 0
        if essential || jfif {
            out.append(contentsOf: [255,marker]);out.append(contentsOf: a[i..<end])
        } else if !(224...239).contains(marker) && marker != 254 { return nil }
        if marker == 218 { scans += 1; guard scans <= 32 else { return nil }; inScan = true }
        i = end
    }
    return nil
}
private func boundedJPEG(_ original: CGImage, side: Int, cap: Int) -> (Data, Int, Int)? {
    for factor in [1.0,0.85,0.72,0.60] {
        let edge = max(200, Int(Double(side)*factor))
        guard let image = flatten(original, maxSide: edge) else { return nil }
        for quality in [0.84,0.72,0.60,0.46,0.34] {
            let data = NSMutableData()
            guard let writer = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
            CGImageDestinationAddImage(writer, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
            if CGImageDestinationFinalize(writer), let clean = cleanJPEG(data as Data), clean.count <= cap {
                return (clean, image.width, image.height)
            }
        }
    }
    return nil
}
private struct Rendition {
    let full: Data
    let small: Data
    let width: Int
    let height: Int
}
private func thumbnail(_ item: Candidate, requireReadOnly: Bool) -> Rendition? {
    autoreleasepool {
        guard let (source, handle) = imageSource(item, requireReadOnly: requireReadOnly),
          let p = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString:Any],
          let w = p[kCGImagePropertyPixelWidth] as? Int, let h = p[kCGImagePropertyPixelHeight] as? Int else { return nil }
        let orientation = (p[kCGImagePropertyOrientation] as? Int) ?? 1
        guard (1...8).contains(orientation), w > 0, h > 0, w <= 16000, h <= 16000,
              Int64(w)*Int64(h) <= 120_000_000 else { return nil }
        let landscape = orientation >= 5 ? h > w : w > h
        guard landscape else { return nil }
        // RAW uses an available embedded camera preview first, never a
        // forced full-resolution RAW development. Unsupported files are skipped.
        let options: [CFString:Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: !item.raw,
            kCGImageSourceCreateThumbnailFromImageIfAbsent: !item.raw,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 1920,
            kCGImageSourceShouldCacheImmediately: true,
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
              image.width > image.height, image.width >= 32,
              let full = boundedJPEG(image, side: 1920, cap: maxFullBytes),
              let small = boundedJPEG(image, side: 480, cap: maxPreviewBytes) else { return nil }
        var after = stat()
        guard fstat(handle.fd, &after) == 0, version(after) == item.stamp,
              safeRoot(item.root, readOnly: requireReadOnly), canonical(item.path) == item.path,
              let current = fileStat(item.path), version(current) == item.stamp else { return nil }
        return Rendition(full: full.0, small: small.0, width: small.1, height: small.2)
    }
}
private struct Preview: Codable {
    let id: String
    let width: Int
    let height: Int
    let bytes: Int
}
private struct CacheRecord: Codable {
    let preview: Preview
    let fullBytes: Int
    let madeAt: Int64
}
private struct ProducerState: Codable {
    let scope: String
    let album: String
    var records: [String: CacheRecord]
    var skipped: [String:Int64]
}
private struct Manifest: Encodable {
    let source = "owner-approved-photo-album-v1"
    let approved = true
    let album: String
    let updatedAt: Int64
    let state: String
    let entries: [Preview]
}
private final class Cache {
    let root: String
    let previewRoot: String
    let fullRoot: String
    let statePath: String
    let lockFD: Int32
    var state: ProducerState
    init(root: String, scope: String, revokeOnly: Bool = false) throws {
        self.root = root
        previewRoot = root + "/previews"; fullRoot = root + "/full"; statePath = root + "/producer-state.json"
        guard root.hasPrefix("/"), (root as NSString).standardizingPath == root,
              canonical((root as NSString).deletingLastPathComponent) != nil else { throw AlbumError.privacy }
        if fileStat(root) == nil {
            guard !revokeOnly, mkdir(root, 0o700) == 0 else { throw AlbumError.privacy }
        }
        guard privateDirectory(root) else { throw AlbumError.privacy }
        let marker = root + "/.approved-photo-cache-v1"
        if fileStat(marker) == nil {
            guard !revokeOnly, try FileManager.default.contentsOfDirectory(atPath: root).isEmpty else { throw AlbumError.privacy }
            try atomicWrite(Data("BW photo preview cache v1".utf8), marker)
        }
        guard safeReadPrivate(marker, cap: 64) == Data("BW photo preview cache v1".utf8) else { throw AlbumError.privacy }
        let lock = root + "/.album-lock"
        if fileStat(lock) == nil { try atomicWrite(Data([0]), lock) }
        guard privateFile(lock, 1) else { throw AlbumError.privacy }
        let fd = open(lock, O_RDWR | O_NOFOLLOW)
        guard fd >= 0 else { throw AlbumError.cache }
        guard flock(fd, LOCK_EX | LOCK_NB) == 0 else { close(fd); throw AlbumError.busy }
        lockFD = fd
        state = ProducerState(scope: scope, album: newAlbum(), records: [:], skipped: [:])
        do {
            for dir in [previewRoot, fullRoot] {
                if fileStat(dir) == nil { guard mkdir(dir, 0o700) == 0 else { throw AlbumError.cache } }
                guard privateDirectory(dir) else { throw AlbumError.privacy }
            }
            let loaded = safeReadPrivate(statePath, cap: 2*1024*1024).flatMap { try? JSONDecoder().decode(ProducerState.self, from: $0) }
            if let previous = loaded, hex(previous.album,32), previous.scope == scope || revokeOnly {
                state = previous
            } else {
                state = ProducerState(scope: scope, album: newAlbum(), records: [:], skipped: [:])
            }
        } catch { close(fd); throw error }
    }
    deinit { close(lockFD) }
    private func valid(_ r: CacheRecord, now: Int64) -> Bool {
        let p = r.preview
        return hex(p.id,64) && p.width > p.height && p.width <= 480 && p.height >= 1 &&
            p.bytes > 32 && p.bytes <= maxPreviewBytes && r.fullBytes > 32 && r.fullBytes <= maxFullBytes &&
            r.madeAt <= now && now-r.madeAt <= cacheTTL &&
            privateFile(previewRoot+"/"+p.id+".jpg", maxPreviewBytes) &&
            privateFile(fullRoot+"/"+p.id+".jpg", maxFullBytes) &&
            fileStat(previewRoot+"/"+p.id+".jpg")?.st_size == Int64(p.bytes) &&
            fileStat(fullRoot+"/"+p.id+".jpg")?.st_size == Int64(r.fullBytes)
    }
    func reconcile(_ current: Set<String>, now: Int64) throws {
        state.records = state.records.filter { current.contains($0.key) && valid($0.value,now:now) }
        state.skipped = state.skipped.filter { current.contains($0.key) && $0.value <= now && now-$0.value <= cacheTTL }
        // Delete only our own opaque JPEG files. Never traverse or remove any
        // directory, symlink, source photograph or unrelated user file.
        try trim(now: now)
    }
    private func trim(now: Int64) throws {
        state.records = state.records.filter { hex($0.key,64) && valid($0.value,now:now) }
        var total = state.records.values.reduce(0) { $0+$1.preview.bytes+$1.fullBytes }
        for row in state.records.sorted(by: { $0.value.madeAt < $1.value.madeAt }) {
            if state.records.count <= maxEntries && total <= maxCacheBytes { break }
            total -= row.value.preview.bytes+row.value.fullBytes
            state.records.removeValue(forKey: row.key)
        }
        let ids = Set(state.records.values.map { $0.preview.id })
        for dir in [previewRoot, fullRoot] {
            guard privateDirectory(dir) else { throw AlbumError.privacy }
            for name in try FileManager.default.contentsOfDirectory(atPath: dir) where name.hasSuffix(".jpg") {
                let id = String(name.dropLast(4)), path = dir+"/"+name
                if hex(id,64) && !ids.contains(id), let s = fileStat(path), kind(s,mode_t(S_IFREG)), owned(s,0o600), s.st_nlink == 1 {
                    _ = unlink(path)
                }
            }
        }
        let data = try JSONEncoder().encode(state)
        guard data.count <= 2*1024*1024 else { throw AlbumError.cache }
        try atomicWrite(data, statePath)
    }
    func record(_ item: Candidate, _ rendition: Rendition, now: Int64) throws {
        let id = digest(rendition.small)
        guard rendition.width > rendition.height, rendition.width <= 480, rendition.small.count <= maxPreviewBytes,
              rendition.full.count <= maxFullBytes else { throw AlbumError.cache }
        let p = Preview(id: id,width: rendition.width,height: rendition.height,bytes: rendition.small.count)
        try atomicWrite(rendition.full,fullRoot+"/"+id+".jpg")
        try atomicWrite(rendition.small,previewRoot+"/"+id+".jpg")
        state.records[item.fingerprint] = CacheRecord(preview:p,fullBytes:rendition.full.count,madeAt:now)
        try trim(now:now)
    }
    func publish(online: Bool, now: Int64) throws {
        var entries: [Preview] = []
        if online {
            var ids = Set<String>()
            entries = state.records.values.filter { valid($0,now:now) }.map { $0.preview }
                .sorted { $0.id < $1.id }.filter { ids.insert($0.id).inserted }
        }
        let manifest = Manifest(album: state.album,updatedAt:now,state:online ? "ready":"offline",entries:entries)
        let data = try JSONEncoder().encode(manifest)
        guard data.count <= 180*1024 else { throw AlbumError.cache }
        try atomicWrite(data, root+"/"+manifestName)
    }
    func expire(now: Int64) throws {
        state.skipped = state.skipped.filter { $0.value <= now && now-$0.value <= cacheTTL }
        try trim(now:now)
    }
    func revoke() throws {
        // Publish an unambiguous offline revocation BEFORE deleting previews.
        try publish(online:false,now:millis())
        state.records = [:];state.skipped = [:]
        try trim(now:millis())
    }
}
// Low-priority independent producer: don't transcode on a busy streaming host.
private func cpuTicks() -> [UInt32]? {
    var info = host_cpu_load_info_data_t()
    var count = mach_msg_type_number_t(MemoryLayout<host_cpu_load_info_data_t>.size / MemoryLayout<integer_t>.size)
    let capacity = Int(count)
    let result = withUnsafeMutablePointer(to: &info) {
        $0.withMemoryRebound(to: integer_t.self, capacity: capacity) { host_statistics(mach_host_self(), HOST_CPU_LOAD_INFO, $0, &count) }
    }
    guard result == KERN_SUCCESS else { return nil }
    return [info.cpu_ticks.0,info.cpu_ticks.1,info.cpu_ticks.2,info.cpu_ticks.3]
}
private func hasHeadroom() -> Bool {
    if ProcessInfo.processInfo.thermalState == .serious || ProcessInfo.processInfo.thermalState == .critical { return false }
    var loads = [Double](repeating: 0,count:3)
    guard getloadavg(&loads,3) == 3, loads[0] < 39, let a = cpuTicks() else { return false }
    Thread.sleep(forTimeInterval:0.35)
    guard let b = cpuTicks() else { return false }
    let d = zip(a,b).map { UInt64($0.1 &- $0.0) }, total = d.reduce(0,+)
    // Darwin CPU_STATE_IDLE = 2.
    return total > 0 && Double(d[2])/Double(total) >= 0.26
}
private struct Options {
    var roots: [String] = []
    var cache = ""
    var approved = false
    var requireReadOnly = false
    var watch = false
    var revoke = false
    var limit = 8
    static func parse() throws -> Options {
        var out = Options(), args = Array(CommandLine.arguments.dropFirst())
        while !args.isEmpty {
            let arg = args.removeFirst()
            switch arg {
            case "--source": guard !args.isEmpty else { throw AlbumError.configuration };out.roots.append(args.removeFirst())
            case "--cache-root": guard out.cache.isEmpty,!args.isEmpty else{throw AlbumError.configuration};out.cache=args.removeFirst()
            case "--approve-public-display":out.approved=true
            case "--require-read-only-volume":out.requireReadOnly=true
            case "--watch":out.watch=true
            case "--revoke":out.revoke=true
            case "--limit":guard !args.isEmpty,let n=Int(args.removeFirst()),(1...16).contains(n) else{throw AlbumError.configuration};out.limit=n
            default:throw AlbumError.configuration
            }
        }
        guard !out.cache.isEmpty else { throw AlbumError.configuration }
        if out.revoke { guard !out.watch,out.roots.isEmpty else{throw AlbumError.configuration};return out }
        guard out.approved,(1...3).contains(out.roots.count),Set(out.roots).count==out.roots.count,
              out.roots.allSatisfy({$0.hasPrefix("/")&&($0 as NSString).standardizingPath==$0}) else { throw AlbumError.configuration }
        for root in out.roots {
            guard root != out.cache,!out.cache.hasPrefix(root+"/"),!root.hasPrefix(out.cache+"/"),!out.roots.contains(where:{$0 != root && (root.hasPrefix($0+"/") || $0.hasPrefix(root+"/"))}) else { throw AlbumError.configuration }
        }
        return out
    }
}
@main private enum Main {
    static func main() {
        umask(0o077)
        _ = setpriority(PRIO_PROCESS,0,19)
        do {
            let options = try Options.parse()
            let scope = digest(Data(options.roots.sorted().joined(separator:"\u{0}").utf8))
            let cache = try Cache(root:options.cache,scope:scope,revokeOnly:options.revoke)
            if options.revoke { try cache.revoke(); print("photo-album: revoked");return }
            // Clear stale authorization until the exact selected roots have
            // been rechecked. No stale cache is published from a failed scan.
            try cache.publish(online:false,now:millis())
            var files:[Candidate]=[],online=false,lastScan:Int64=0,lastPublish:Int64=0,lastDecode:Int64=0,lastExpiry:Int64=0,processed=0
            repeat {
                let now=millis()
                if now-lastExpiry>=300_000 { try cache.expire(now:now);lastExpiry=now }
                if options.roots.contains(where:{ !safeRoot($0,readOnly:options.requireReadOnly) }) {
                    if online || now-lastPublish>=30_000 { try cache.publish(online:false,now:now);lastPublish=now }
                    online=false;lastScan=0;files=[]
                } else if lastScan==0 || now-lastScan >= (online ? 300_000 : 30_000) {
                    do {
                        files=try scan(roots:options.roots,requireReadOnly:options.requireReadOnly)
                        try cache.reconcile(Set(files.map{$0.fingerprint}),now:now)
                        online=true
                    } catch { online=false;files=[] }
                    lastScan=now;try cache.publish(online:online,now:now);lastPublish=now
                }
                if online && now-lastPublish>=30_000 { try cache.publish(online:true,now:now);lastPublish=now }
                let pending=online ? files.filter{cache.state.records[$0.fingerprint]==nil&&cache.state.skipped[$0.fingerprint]==nil}:[]
                if online, processed<options.limit || options.watch,
                   !pending.isEmpty, !options.watch || now-lastDecode>=15_000 {
                    guard hasHeadroom() else {
                        if !options.watch { break }
                        Thread.sleep(forTimeInterval:5);continue
                    }
                    // One decode at a time, in arbitrary order; only approved
                    // cache artifacts are rotated by the plugin, not RAW paths.
                    if let item=pending.randomElement() {
                        lastDecode=millis();processed+=1
                        if let rendition=thumbnail(item,requireReadOnly:options.requireReadOnly) {
                            try cache.record(item,rendition,now:millis())
                        } else {
                            cache.state.skipped[item.fingerprint]=millis()
                        }
                        try cache.reconcile(Set(files.map{$0.fingerprint}),now:millis())
                        try cache.publish(online:true,now:millis());lastPublish=millis()
                    }
                } else if !options.watch { break }
                if !options.watch && processed>=options.limit { break }
                if options.watch { Thread.sleep(forTimeInterval:5) }
            } while true
            // Only counts, never names, directory paths, EXIF, or image data.
            print("photo-album: ready=\(cache.state.records.count) skipped=\(cache.state.skipped.count) processed=\(processed) online=\(online)")
        } catch {
            fputs("photo-album: stopped (configuration, permission, cache or source unavailable)\n",stderr)
            exit(1)
        }
    }
}
