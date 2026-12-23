# Independent live-room reaction plan

This is the original 1.6.5 design. [1.6.8 changes](releases/1.6.8.md) add likes, private prepared answers and an explicitly enabled, individually approved public caption. The original boundaries below still apply to unapproved messages. [1.6.10](releases/1.6.10.md) adds anonymous welcome waves and a separate setting for showing them in capture only after the owner confirms the live room.

**Goal:** let an operator opt into small anonymous office reactions without HUD, a model, platform writes, recording, or system controls.

**Architecture:** a worker-owned, single-room loopback reader handles unknown JSON. A finite allowlist maps a new eligible item to a stock effect identifier. Live and synthetic rehearsals are isolated. The operator menu controls activation and interruption; all captured outputs are only locally generated enums and timestamps, not input messages.

## Guardrails

- Settings are off and URL empty by default. Only a literal numeric IPv4 loopback address with port and exactly `/danmu`; GET, no credential, redirect, discovery, file fallback, external URL or platform client. No poll until the operator separately confirms the current session after going live.
- Freshness, bounded JSON/body, 50 items, source/schema, room status, freshness, valid canonical event IDs, replays, deduplication and clock rollback must fail safely. Room transition, reconnect or bridge restart empties any pending reaction and seeds the current window without reactions. Deliberately drop traffic during the cooldown; never delay and replay it after a pause.
- The user must open the regular local capture source before enabling real-room reactions. A short operator visibility lease, Stop, leaving Live Mode, opt-out, pause, takeover, or failure ends/blocks this layer without stopping or controlling the actual broadcast. Capture autonomy is visual only.
- Only fixed translations and finite small icon gestures. Unknown language, ads, links, private details, insults or commands do nothing; raw text/sender/amount/date details are never returned or stored. Music requests, if recognized, only show a stock notice directing the operator to choose manually. No reply integration, model, voice, task writing, tools, commands or QQ control.
- Synthetic rehearsals require a manual action, are clearly labeled non-viewer and run with no bridge request. An active normal capture can never receive a synthetic effect, and an active test capture can never receive a real-room effect.

## Verification table

| Behavior | Evidence |
| --- | --- |
| Default off and strict /danmu route | Unit tests; mock budget counter; public package scan |
| No backlog, stale data, repeated IDs, or reconnect replay | Fake time and limited window tests; intentionally malicious text fixtures |
| Owner lease, explicit preview, confirmed read-only real mode, pause/takeover | Worker unit contracts plus isolated Orca trusted clicks |
| No command/control or raw-text capture leakage | Tests of exact public projection fields, quiet room and long synthetic run |
| Animated and reduced-motion visual presentation | StageRenderer + Chromium synthetic static proofs; manual preview inside isolated app |
