# Registered delivery previews: local source protocol

This feature does not wrap the existing protected delivery browser. That browser reads local folders on demand for private use and has no publication metadata. Orca's documented plugin event set as of 1.4.319 does not expose an artifact registration event. A producer must supply this dedicated protocol; no producer is bundled, and no current workstation producer is assumed.

Configure a **trusted** local publisher in Orca → Plugins → Bot World. Enable the local delivery registry, present its explicit IPv4 loopback address using the exact `/artifact-previews` route, and leave **Show new delivery cards** on. The cards setting defaults on; the reader defaults off and the URL is empty. A user trusts the service listening on the configured local address. The plugin does not probe other services, follow redirects, forward credentials, call the public Artifacts service, open files, watch folders or infer deliveries from task states. The read-only publisher should bind loopback and not allow untrusted callers to register events or control publication flags.

The trusted producer serves bounded `application/json` (16,384 bytes maximum) containing a monotonic cursor for the current Orca runtime and registry epoch, with up to 24 recent records:

```json
{"source":"registered-deliverables-v1","epoch":"generation-1","runtimeId":"runtime-1","cursor":31,"events":[{"seq":31,"eventId":"result-31","botId":"known-coworker","at":1797988255147,"kind":"report","scope":"type"}]}
```

- `runtimeId` must match the current Orca runtime. `botId` must match a current displayed coworker, never a guessed name. The producer assigns unique positive `seq` values and unique opaque `eventId` values, increasing the cursor across newly registered records. Do not use paths, labels or titles as identifiers. `at` is when the record was registered, epoch milliseconds. An old record, unknown coworker, repeat or shape mismatch never starts a card.
- Allowed kinds: `image`, `report`, `audio`, `video`, `text`, `file`. `scope: "private"` permits only a local generic type, never a capture cue. `"type"` authorizes an anonymous public type icon only. `"public"` authorizes the public type icon and permits a thumbnail **only** with `previewApproved: true` and a valid `pixels` raster. Unknown scope is ignored.
- `pixels` is a 24×16 raster in row-major order, exactly 384 lowercase hexadecimal palette indices. The 16-color palette is in `shared/delivery-preview-paint.ts`. It cannot contain metadata, markup or a URL. The producer must check the actual content (including text in the artwork), rights, and audience before asserting approval, and must convert only the approved image to this representation. Omitting or failing the thumbnails checks yields a generic type icon. No original bytes, task text, names, URLs, paths or approval tokens are rendered.
- The first response in each epoch, on connection or reconnect, is only a watermark. Fresh events display automatically after baseline. At most three entries are accepted per active queue, including the one currently displayed; same-bot arrivals merge by dropping duplicates. Active time is five seconds, with a short rise/fade or a static reduced-motion view. Alerts, all speech, camera limits and capture controls take priority. The configured reader polls on demand, at most once every three seconds with one outstanding request; the public capture polls more quickly while the registry is available.
- Only the current anonymous slot, allowed visual kind, times and optional vetted pixels can reach capture. First render, transport loss, exit and reduced motion do not replay past cues. No cloud endpoints, screenshots from user's environment or real producer validation are needed for synthetic acceptance. A live producer and an explicitly approved real image remain separate end-to-end rollout checks.

## Optional approved report excerpt

For a record with `kind:"report"` and `scope:"public"`, a trusted producer may also supply `reportApproved:true` and `report:{"category":"news","title":"A short approved title","lines":["One short approved summary line."]}`. Map categories to `news`, `analysis` or `report`. Approval of a thumbnail or public type does not approve a report excerpt.

The approved title must not exceed 36 UTF-16 units. Use one to three lines of up to 44 units each. The producer must confirm rights and audience and remove private details before asserting the report approval flag; the plugin checks format and risky text again, and rejects the whole excerpt on a violation. Do not send private material to be “cleaned” by this reader. No title or body is taken from report files, tools, task names or conversations.

A valid excerpt shares the existing queue, limit and first-packet watermark. The live office may use at most 40% of viewport width and plays the report for 8–15 seconds, calculated as `6 + ceil(visible characters / 18)` clamped to that range. Excerpts yield to the existing UI, people, captions and safe screen boundaries; when space is insufficient, the anonymous type card remains. The ordinary office continues to display the small head card with no excerpt text. The separate capture has the same vetted presentation and no controls. A private operator window discards the current expanded report on focus loss, independently of the already-authorized capture source; losing the capture connection drops old reports. Turning off **Show approved live report summaries** drops the report queue and establishes a new source watermark. No event already in that watermark can be replayed.

## Seeing a newly registered card in the ordinary office

The worker owns one shared queue. When it changes the current card or clears an expired one, it publishes one update to the ordinary office even if the read-only capture was the first to read the queue. A single local expiry timer advances the queue without polling the registry. A generic card lasts five seconds; an approved excerpt and its ordinary-office head card share the same 8–15 second window. Queue sync does not extend that window or bypass placement and visibility checks.

Before the next genuine new delivery, use a visible Startup Office in **Office** view, either the Bot World sidebar with its actual office canvas or a separate office document. Keep the target coworker's head in view and leave room around it. Do not use the detail, pet, replay, or capture-only view to judge the ordinary card. Let the registry establish its first watermark, then note the time of a genuine new record and observe the head area before and for around 25 seconds after registration. Confirm the coworker is active and eligible and the card is not yielding to speech, alerts, screen safety margins or a hidden document. Use separate time-stamped stills if needed. An approved live excerpt is not proof that the ordinary card was visible. A new view or reconnect does not replay old records. Existing capture links, registered content and approval flags need not change.

## 1.7.28 public originals
See [Live content sources](live-content-source-contract.md) for the exact
dialogueApproved and reportOriginalApproved contract, whole-text validation,
new-only rolling dialogue shelf, and expanded report timing. Existing
metadata-only records and approved summaries remain compatible.

## 1.7.35 approved media v3
See [the exact v3 local protocol](delivery-preview-media-v3.md) for the separate bounded pixel transfer, full current approval window, document-cover and no-audio five-second original-frame preview. Existing v1/v2 and independent public report/dialogue registration remain supported. The visible v2 group now lasts five seconds; old 2.5s projections remain readable.
