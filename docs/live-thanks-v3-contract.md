# Versioned live thanks and voice gain (development checkpoint)

The private automatic and individually confirmed voice workers apply its configured gain to the existing
authorized, bounded PCM WAV exactly once before either the exclusive native
or private browser consumer takes the one-use handle. Defaults: +8 dB,
100% voice volume; 0–10 dB and 0–100% respectively. Smooth sample peak
limiting at −1 dBFS, no device-volume changes, QQ changes, platform posts,
capture-page playback, external audio fetches or mixed-stream loudness claim.
Silent or malformed data remains silent, not reconstructed. The current
v2 service/session authorization, cooldown and idempotency still apply.
Settings are private, not public scene data; zero prevents new automatic
synthesis and revokes the old wave/lease. Existing session mute and pause
remain the stop controls. There is no external QQ mixer interface.

## Source and gateway compatibility

The approved Chinese fixed text bank is **thanks-20261225-v3**. The exact
30 templates are in a separate resource. Old template numbers from other
revisions must never be interpreted as this version. Other languages use
their existing stock lines until their own exact approved gateway templates
exist. The live consumer uses a bounded queue only on current new verified
live events, with first-packet watermarks, exact event IDs and freshness.
Optional room-scoped stable opaque viewer IDs must be verified by the
trusted producer, never inferred from a display name or old 12-hex hash.
A genuine per-event count must be explicitly verified; group unknown
identity/category only and never invent a per-person numerical count.
The local memory coalesces new events for 1.2 s, limits a verified viewer
to one thanks per 60 s, chooses only applicable fixed text, keeps recent
five phrase families out of selection, and destroys room identity memory
when stopped or anonymized.

Public nickname data requires the current real approved public display
scope and verified same-room identity. Reject an entire unsafe original.
Display a complete verified safe name (no truncation) only if the whole line
fits 49 UTF-16 units and codepoints. For speech use a safe name stripped
of decorations only after verifying the whole original, limited to eight
graphemes, otherwise the exact neutral template fallback.
No stable-person or name data is published from the private queue.

A gateway must explicitly advertise the exact revision, supported categories and Dalu voice identity in its scoped receipt before issuing a new fixed-template request. The local pure `thanksGatewayRequest` validator checks the exact
authorized template result, revision, category and declared named support;
it never sends or connects. Additive receipt capability:
`{revision:"thanks-20261225-v3",kinds:["welcome","gift","like",...],named:true}`.
Additive synth fields in addition to the existing scoped v2 request:
`templateRevision, phraseId, kind, text, name?`. Exact named lines are
constructed by the fixed template and safe speech name; no free-form
TTS or arbitrary file/path. Verified exact likes 2/3/5 select rows 07/08/09;
row 10 or 28 requires a real verified repeated-like signal. The screen
may show a verified count ×N; the spoken words are exact fixed strings.
Old v2 scopes do not imply consent to danmuThanks/follow/share. No existing
user's scopes are silently expanded. The producer must provide those
actual types. The proposal retains the existing `/v2/owner-voice/session` and `/synthesize` routes; no new endpoint or external provider. The session must include `audioEngine:{engine:"dalu-8771",voiceId:"stable-reference-identifier"}` and each successful WAV must provide matching `X-Owner-Voice-Engine: dalu-8771` and `X-Owner-Voice-Id`. Explicit other engine or mismatched WAV is rejected. Session renewals may not change voice ID. A legacy receipt without identity may use only existing stock lines and cannot prove uniform engine identity; the extended v3 path is disabled. The service must use the same authorized Dalu reference, engine and inference parameters for every line and every approved generic cached line. Neither the old Breeze/23002 cache nor a different synthesis route is used by this plugin. Real engine attestation, approved re-recorded generic WAVs and off-air listening remain service-coordinator work. No 429 retry and no fallback to a different engine.
The optional private client cache key uses an ephemeral per-room HMAC over already-authorized stable viewer identity; no raw alias or cache subject is sent to the gateway, no extra permission and no unapproved file lookup. The client may reuse a raw, validated, proven Dalu WAV in private memory only when the current fresh approved named thanks template, ephemeral room-person HMAC, capture epoch, exact session scope, template revision and ID, safe full speech digest, voice reference ID and inference parameters all match. This is not a new endpoint. Require optional audioEngine.paramsId and matching X-Owner-Voice-Params before cache admission or hit. A named WAV enters the cache only when its successful response also declares X-Owner-Voice-Mode: exact and X-Owner-Voice-Text-Sha256 equal to the SHA-256 of the exact requested UTF-8 speech text. A service-internal same-event generic fallback may use X-Owner-Voice-Mode: generic-fallback with the digest of the exact same approved template rendered without the name (including verified count); it is played once as authorized but never stored under the named key. Wrong declared mode/digest is rejected; an otherwise approved legacy WAV without text proof may play once, never populate the named cache. No extra request or fallback after HTTP 429, and rejected/timeout requests remain silent/text-only unless the gateway itself returns a single valid fallback. No subject exits the worker. Memory cache at most 200 entries and 16 MiB, 48-hour maximum TTL, LRU, immediately cleared on stop/revoke/service loss; current-room-only HMAC means no cross-room or restart identity guessing. Existing one-wave, session and 12-second local scheduling gate still applies, raw audio receives gain exactly once each use. On busy/429 no retry or cache fallback for the failed event.
The host offers storage:own but supplies no verified private filesystem/0600 protection or audio size guarantee. Persistent named WAVE cache is deliberately not placed in JSON settings, external bot directories or guessed user paths. It remains pending a verified private audio storage capability. Named state and generic bridge answers without exact template/revision plus approved room identity are not eligible for caching; safe replay requires that explicit metadata rather than a text-only or alias-only hit.

## Real virtual owner state
The worker consumes exact whole phrases from a new real same-room event. Stable viewer identity is required for local avatar movement; anonymous genuine state questions are safe with global dedupe/cooldown. The latest approved operation table maps bare and explicit "you/owner" phrases to the virtual owner only, explicit "my role" to the sender's own virtual sprite. The selected office's actual pose, route and saved geometry determine current state; unsafe or unclear requests never move. Acknowledge walking only after a reachable route is accepted, arrival only on actual state; no claim of real human activity, business task or action. The existing answer scope is checked again and the short safe first-person line is simultaneously available as public text. Manual takeover/long sofa, stop, pause, stale bridge and workspace changes keep priority.

**Development only:** producer v2 capability and Dalu proofs must be independently verified, actual Mac native and isolated Chrome acceptance remain mandatory. Frozen 1.7.28, production capture link/window and external services unchanged.

## Live producer process restart and trusted replies
An optional top-level `streamEpoch` is 32 lowercase hexadecimal random characters generated for each bridge process, not an account or room ID. A fresh same-source live packet with a new epoch, or a lower sequence without an epoch, is a conservative new baseline: no replay of the first snapshot, old timestamp / retired epoch rejected, current selected capture and existing scoped voice authorization retained. Actual idle, unavailable, pause, source/owner change, expiry and explicit revocation still stop or clear as before. The producer's exact Boolean `replyTrusted` with whole safe input and safe <=49-unit output permits conversation without relying on question punctuation. Legacy unknown identities share a 12-second answer-only gate, not a fictitious per-person count. Identified visitors retain the 60-second per-person event gate. Exact application facts (Bot World is an AI office, the real host is not inferred, movable sofa) and actual virtual owner's state take precedence over unrelated static replies. No audience commands or platform writes.

## Remembered selected capture public guest display
Independent, explicit default-OFF setting `publicRoomGuestDisplayEnabled` permits approved safe public guest names and chat only for the current selected capture and configured bridge. It does not authorize speech, does not infer lost former session grants, and does not transfer to a different bridge or newly selected office. An authentic same-owner layout save updates the private validated scene hash; restoration does not expose that hash. Requires both `guestIdentity=public-viewer-v1` and `viewerIdentity=stable-room-person-v1` with stable record identity. A missing proof leaves anonymous guests, with no guessed identity. Explicit hide persists for the matching saved capture; revoke removes public guest information immediately. No actual original messages, identity, room hashes or capture capability are written to the setting record.

The Dalu session proof and renewals accept bounded safe `voiceId`, `referenceId`, and `paramsId` (up to 160 characters). If declared, each WAV must match its reference header (`X-Owner-Voice-Reference-Id`; compatible `X-Owner-Voice-Reference` only if consistent). Named cache admission additionally requires exact reference and parameters and the exact text digest; absence of reference proof permits only otherwise legal compatible single playback, not a named cache or a guarantee of equal voice. For a literal trusted question and actual-state answer, a service cached WAV must attest its *exact* requested text; generic thanks are never a replacement. A service same-template generic fallback remains allowed only for its scoped approved template.
