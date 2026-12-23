# Owner-only office voice

The office chat reader and capture source never trigger audio on their own. A gift or a prepared answer appears in the existing owner interaction surface. Likes, ordinary chats, greetings and synthetic previews only use visual effects. Public answers already have a separate default-off, per-line capture approval; approving a caption is not voice consent.

The local playback gate is implemented and tested with silent in-memory PCM. It holds a single offer and at most one WAV job, requires explicit approval for that offer and current owner/visibility gates, checks the exact text, rate-limits, consumes the offer before dispatch, and ignores a late/invalid WAV. Pause cancels locally without a global stop call. The audio bridge is not enabled without a documented local synthesis contract.

## Integration requirements

- Authenticate on a narrowly scoped loopback-only route or confirmed service contract using the plugin's own encrypted credential. Do not expose addresses or tokens to the public capture client; do not read another agent's token or default to an operator's address. Keep the deployment off unless explicitly configured.
- Bind the worker's reviewed gift/fixed line or verified short answer to the owner's current live session and a one-use approval (with expiry, idempotency/cooldown and a clear locked/paused response). Never send original chat, viewer identity or gift details.
- The request must be synthesize-only, without platform actions, local auto-play or a voice queue on any public client. Serve bounded mono PCM WAV (24 kHz, 16-bit), with a busy/unavailable response and no retries that could overlap another job. Keep the IPC result below budget; any real speaker must stay in the private operator surface.
- The existing preview reply voice route requires a service-confirmed reply ID and ticket. A local gift or answer is not such a reply. Do not fake a ticket, create a platform reply just to obtain one, reuse a different approval or fall back to an uncredentialed endpoint.
- There is no supported mixer for the external QQ Music app in this plugin. Do not change QQ, device volume, microphones or a streaming window. Actual broadcaster-audio routing or a scoped mixer must be coordinated separately. Local/fake audio tests are not evidence of actual capture audio or ducking.


## Required handoff before binding a transport

1. Return the exact owner-voice method, path and credential grant procedure. Use a loopback address the operator explicitly configures and a credential assigned to this plugin in its own secret store. The route is synthesis only. No credential may be obtained from another service's files or from the capture URL.
2. Specify how the coordinator issues and consumes an owner-approved, short-lived, one-use permit and how an idempotency key is checked. The payload should bind the current eligible event or offer, the fixed type (`gift` or `answer`), and the exact safe text (at most 49 UTF-16 units), not a viewer payload. Clarify denied, busy, stale and cancelled response semantics.
3. Return raw bounded `audio/wav` (16-bit mono PCM at 24 kHz, at most 480,044 bytes) or a non-audio error and never send anything on the streaming platform. Provide one local test permit and permitted time for an isolated audition. Do not use the generic chat reply ticket for this route.
4. Name the separately controllable and explicitly authorized audio track(s) and their reversible duck/restore operation. Without that contract the client cannot safely duck QQ Music or prove the live stream hears the independent owner audio. Keep the live output silent on uncertainty; the newly added owner gestures remain available with no audio, bridge or mixer.
