# Owner-only office voice

The office chat reader and capture source never trigger audio on their own. A gift or a prepared answer appears in the existing owner interaction surface. Likes, ordinary chats, greetings and synthetic previews only use visual effects. Public answers already have a separate default-off, per-line capture approval; approving a caption is not voice consent.

The local playback gate is implemented and tested with silent in-memory PCM. It holds a single offer and at most one WAV job, requires explicit approval for that offer and current owner/visibility gates, checks the exact text, rate-limits, consumes the offer before dispatch, and ignores a late/invalid WAV. Pause cancels locally without a global stop call. The audio bridge is not enabled without a documented local synthesis contract.

## Integration requirements

- Authenticate on a narrowly scoped loopback-only route or confirmed service contract using the plugin's own encrypted credential. Do not expose addresses or tokens to the public capture client; do not read another agent's token or default to an operator's address. Keep the deployment off unless explicitly configured.
- Bind the worker's reviewed gift/fixed line or verified short answer to the owner's current live session and a one-use approval (with expiry, idempotency/cooldown and a clear locked/paused response). Never send original chat, viewer identity or gift details.
- The request must be synthesize-only, without platform actions, local auto-play or a voice queue on any public client. Serve bounded mono PCM WAV (24 kHz, 16-bit), with a busy/unavailable response and no retries that could overlap another job. Keep the IPC result below budget; any real speaker must stay in the private operator surface.
- The existing preview reply voice route requires a service-confirmed reply ID and ticket. A local gift or answer is not such a reply. Do not fake a ticket, create a platform reply just to obtain one, reuse a different approval or fall back to an uncredentialed endpoint.
- There is no supported mixer for the external QQ Music app in this plugin. Do not change QQ, device volume, microphones or a streaming window. Actual broadcaster-audio routing or a scoped mixer must be coordinated separately. Local/fake audio tests are not evidence of actual capture audio or ducking.
