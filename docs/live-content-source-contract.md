# Live content sources (1.7.28)

The existing room, delivery and music readers remain loopback only, explicitly configured, read-only and off for a fresh installation. They do not discover or connect to a platform. No viewer instruction is executed and no action writes to a platform.

## Original public Bot dialogue and reports

Owners choose the public publisher as the source. Once that source is configured, approved *original* Bot dialogue/report records need no additional operator click. The existing native Orca inbox has a body and payload, but the normalizer scrubs them; the resulting Handoff / Question / StatusReport / Reply records carry subject, sender, recipient and message ID, not a reliable exact original or a public audience marker. The private conversation reader also has no such marker. Neither is a trustworthy public-content feed. Do not scrape or query additional histories or apply a blanket public flag to a private inbox.

Use the existing configured `/artifact-previews` window, as documented in [Registered delivery previews](delivery-preview-registry.md). A trusted producer which already knows that a message is the owner's Bot's original **public** speech may register:

```json
{"seq":32,"eventId":"public-dialogue-32","botId":"known-coworker","at":1798100000000,"kind":"text","scope":"public","dialogueApproved":true,"dialogue":{"source":"approved-bot-dialogue-v1","text":"The release is ready for a second check."}}
```

The runtime ID, member ID, cursor/epoch and authoritative recent window are mandatory. The publisher asserts public audience, actual Bot authorship and rights at the source (e.g., a workflow expressly publishing its own output); this is not an instruction to send private or external-user messages for sanitizing. Exact dialogue text: 1–280 UTF-16 units, up to eight original lines, no markup/other control characters, contact/private account data, private source marker, secret credential/value, actual internal IDs or tool/system output. No rewriting or masking, whole unsafe/overlong entries omitted. Normal harmless technical vocabulary is not filtered merely because it mentions a task or a token. Original text is queued, shown over the real current Bot or in an original-text reading panel if available space permits, 10–18s per short cue and up to 35s for longer originals, also visible on the read-only capture. A bounded recent-dialogue shelf retains up to three actual new original records (including sequential records from the same Bot), renders the newest two messages with separate role labels when space permits; longer originals are wrapped and paginated, never clipped or rewritten, and does not repeat stock working/resting phrases when the configured public registry is available. Records expire within 60 seconds and disappear on source loss, revocation or a new epoch. For an actual trusted handoff or reply with a known recipient, the producer may add `transferApproved:true,transfer:{source:"approved-bot-transfer-v1",kind:"handoff",toBotId:"known-recipient"}` (kind may also be reply). Both IDs must refer to actual distinct current roster Bots; a true edge is projected only after the fresh watermark, deduplicated against the existing native Orca edge. New events only after first watermark, bounded queue; offline/revocation/expired/ineligible entries vanish. No raw registry identity is projected.

For reports retain the existing `kind:"report",scope:"public",reportApproved:true` envelope; additionally set `reportOriginalApproved:true` to attest the whole supplied `report` is the actual public original, rather than a generated summary. Title up to 36 units, one to three original lines up to 96 units each. Unmarked reports retain the existing conservative excerpt policy. Full approved text is wrapped in the live report presentation for 12–30 seconds, proportional to actual length; the compact physical showcase remains an overview. No document scan or history expansion. The plugin supports the contract; an old publisher sending only metadata or summaries cannot produce an original dialogue. Real producer rollout is separate.

## Polls

The optional room feed must assert top-level `voteIdentity:"stable-room-person-v1"` and supply per fresh real `danmu` event `voterAliasStable:true` and `voterAlias`: 16–64 lowercase hex characters, opaque, stable for a single actual viewer throughout this room and not derived solely from display nickname. The producer, not the canvas, must verify that mapping. Current nickname hashes are not reliable unique voter IDs; without the contract the private poll action clearly indicates unsupported. The operator starts and ends/clears a local poll; only literal A/B or 1/2, one accepted ballot per verified alias, at most 5,000 per poll. No names/aliases/source text or platform totals on screen; only accepted local counts. Stale/disconnect, pause, room loss, missing declaration and revocation drop the poll and memory. No automatic public posts.

## Visitor characters

After an authorized automatic live room starts, new individual enter records with a valid opaque alias can create locally illustrated visitor characters automatically. Aggregate enter counts never fabricate individuals, old first-packet entries never replay. Movement and effects retain bounded pacing and capacity; default 20. Anonymous local characters are **not a viewer's real avatar**. To display the actual public nickname/chat and an actual public avatar, the current operator still explicitly selects public guest display for this stream. The configured trusted room source (legacy public guest source or a configured feed declaring top-level `guestIdentity:"public-viewer-v1"`) may supply `avatarApproved:true,avatarPixels` (exactly 192 base64 alphabet characters: opaque 12×12 RGB332 raster, row-major; no URL, no original photo/metadata). The source must have permission to publish the actual avatar. Otherwise the local pixel character remains. Turning off public/anonymous visitors clears the current roster. The existing filters for phone, QQ, WeChat, links, advertisements, abusive text and sensitive data reject the whole public caption. Only new public records are projected after consent; no retroactively naming anonymous visitors.

## Current and next lyrics

The configured, owner-authorized QQ reader may optionally emit `lyricsNextLine` alongside its actual `lyricsCurrentLine`, from the same current track and current timestamp. Only read a real next line already supplied by that source: never reconstruct, guess, fetch a protected lyric from outside, scan caches or invent lyrics. Two separate high-contrast rows show these lines while fresh; long lines gently scroll, reduced motion stays still. No next row when absent, invalid or identical; no cue when no actual current line. Stale, idle, paused, track switch or source failure clear the prior strip. The plugin does not read or play the song. Older bridges with no current/next still work, displaying track data only. Reading actual visible lyrics requires an authorized producer capable of retrieving them; plugin code cannot make a self-drawn inaccessible lyrics window emit text.

## Product list

In the private Creator Studio's local exhibits panel, choose an explicitly approved local JSON catalog and check public display approval. It atomically replaces the three exhibit slots and selects custom mode, no external request, no background file watcher or continuous scraping. The existing individual local picture/description editor also works. The exact schema (16 KiB maximum):

```json
{"source":"owner-approved-product-catalog-v1","products":[]}
```

Nonempty entries have exactly `approved:true, title, intro, pixels`, where title <=24 UTF-16 units, intro <=49 accepted by the existing safe answer/description checks, pixels exactly 1152 base64 alphabet characters (36×24 opaque RGB332 local raster). Retain only authorized visuals/text; no link, price, inventory, account, path or platform action fields. On an authenticated actual Bot arrival at the studio the selected approved product card and its exact description bubble can show in the local scene and capture; no product catalog or no item = explicit unavailable/pending, not an invented product. A historical labeled local demo is not a platform item. Actual audible synthesis of product speech would need its own explicit scoped voice authorization/validator on the existing companion; do **not** misuse the audience-answer scope or request a real product voice by default. On-screen Bot caption is the safe integrated fallback. This plugin neither accesses the storefront nor pushes products, orders or messages.

## Acceptance and security

Check the real current configured producer contracts separately from isolated synthetic fixtures. Stable capture link/selected office, anonymous and public permission separation, pure read-only capture, no automatic platform/control actions, no disclosure of private history, no bridge/host/audio changes, and a fresh installation without optional providers must continue to hold.

## Already-running browser capture: automatic local mode

A previously selected, persisted and running capture (including the legacy
generic default office, never an unrelated editor) and a configured opted-in
room reader are the authority for automatic anonymous reactions. A fresh
verified live room observation, not a window title, process name, open port, or
browser click, activates the worker's consumer. On restart, its first valid
packet establishes a watermark; older viewers are not replayed. No room is
started and no capture link is changed. When a pane leaves or is destroyed,
only its private operator authority, personal previews, and public-identity
permission end; accepted anonymous reactions and characters continue in the
same independent output. The private Live Mode menu can pause/resume the
background reactions or mute/resume local speech. Explicit stop, reset, source
change, takeover, disconnect or verified room loss clears the existing cues
and voice queue. A paused room remains paused across restarts until explicitly
resumed or a genuinely fresh off-air observation ends that room.

A new real viewer's fixed anonymous welcome has a separate visual cue and one
coalesced pending voice timestamp. It cannot be dropped merely because the
owner's greeting or a gift occupies another cue. A separate 15-second visual
cooldown and the existing scoped synthesis cooldown prevent spam; there is
never a viewer count or hidden retry backlog.

For macOS, the installed worker may use the existing automatic-voice v2
gateway and a fixed, native one-shot system player when no trusted operator
pane is playing audio. This requires automatic voice explicitly enabled in
plugin settings, its exact configured loopback endpoint, the plugin's own
OS-protected synthesis credential, and the genuinely live selected capture.
A previously saved category list, pause or revocation is retained. A legacy
blank category record is migrated from this already opted-in configuration;
malformed or revoked grants are not automatically recreated. The service
gets only bounded approved phrases, and the validated WAV is delivered once
to one worker-owned local player via a short-lived private temporary file,
removed on completion or cancellation. No WAV or credential is returned by
the capture page; no duplicate audio per browser source. The player does not
change system volume/output routing or the music app. A present operator can
take over the single playback slot through the usual real local gesture;
no autoplay or fake click is attempted. macOS native process completion is
not proof of viewer hearing. Other platforms without a supported native
player keep the visual interaction and clearly indicate the missing playback
connection. Off-air audible routing is a separate acceptance check.

### Authorized work-dialogue feed adapter

An existing source approved by the owner and security review can be converted
inside the already trusted local registry producer without granting the plugin
access to private files, user paths, or databases. A v1.0 work-dialogue row
already authorized for public display maps its actual `bot` UUID to `botId`,
`tsMs` to `at`, a stable opaque ID to `eventId` and the producer's durable
monotonic registration sequence to `seq`. Preserve its complete safe
`text` in the dialogue envelope above; map an actual distinct recipient of
an authorized handoff/reply to the optional approved transfer. Do not turn
a status label into made-up speech. Seed old IDs and watermark, then register
only independently new genuine recent messages. Never replay a 50-entry
startup window as fresh dialogue. The window remains at most 24 entries and
16 KiB (take fewer entries when long originals fill the budget). No file
path, actual conversation identity, private source message, recipient ID or
credential reaches public capture. The existing configured endpoint is
unchanged; no second plugin setting or user button is needed.
