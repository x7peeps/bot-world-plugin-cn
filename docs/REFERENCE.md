[English README](../README.md) · [한국어 README](../README.ko.md) · [中文 README](../README.zh-CN.md) · **Full Reference**

# Bot World Technical Reference (`v1.7.36`)

Complete reference for plugin settings, keyboard shortcuts, Bot RPG mechanics, security architecture, verification commands, and release history. A genuine Live Mode entry in the trusted operator window resumes configured anonymous reactions and the matching saved capture, never steals another owner or starts a broadcast. Configured dedicated local voice credentials support first-entry enrollment, remembered categories, and one verified room welcome. Explicit stop, mute, forget, inactive/hidden window, source loss and room markers remain enforced. Independent capture is silent and has no controls. Public viewer nicknames and chat still require explicit per-stream consent; private chats and tools are never automatically published. See [voice contract](room-owner-voice-contract.md), [live content contract](live-content-source-contract.md) and [release](releases/1.7.29.md).

---

## Complete Settings Reference

### Manifest Settings (`orca-plugin.json`)

| Key | Type | Values / Range | Default | Description |
| --- | --- | --- | --- | --- |
| `localCompanionEnabled` / `localCompanionUrl` | boolean / string | literal IPv4 loopback HTTP | `false` / empty | Optional preview-only companion; encrypted plugin-owned credential, separately configured. |
| `qqMusicBridgeEnabled` / `qqMusicBridgeUrl` | boolean / string | literal IPv4 loopback HTTP, fixed `/nowplaying` | `false` / empty | Optional read-only metadata; no filesystem or playback access. |
| `showTokenUsageBoard` | boolean | true / false | false | Show the editable floor sign in the Petal office and the read-only projection in capture. |
| `tokenUsageBridgeEnabled` / `tokenUsageBridgeUrl` | boolean / string | literal IPv4 HTTP loopback, fixed `/usage` | false / empty | Optional read-only aggregates, never files or account metadata. |
| `defaultTheme` | `string` | `startup_office`, `corporate_office`, `cozy_cafe`, `cyber_ops` | `startup_office` | Default office canvas theme (`Startup Office`, `Corporate Office`, `Cozy Cafe`, or `Cyber Ops`). |
| `redactMode` | `boolean` | `true` / `false` | `false` | Hide sensitive task titles, tool names, message bodies, and event summaries. |
| `pollIntervalSec` | `integer` | `2` – `60` | `5` | Default status polling interval in seconds. |
| `language` | `string` | `auto`, `zh-CN`, `en`, `ko` | `zh-CN` | Display language (`auto` follows Orca UI locale). |
| `atmosphereMode` | `string` | `auto`, `day`, `sunset`, `night` | `auto` | Time-of-day lighting (`auto` follows live or replay timestamp; `day` 07:00–16:59, `sunset` 17:00–19:59, `night` 20:00–06:59). |
| `weatherMode` | `string` | `auto`, `clear`, `rain`, `snow`, `starlight` | `auto` | Ambient weather effect (`auto` matches active theme and time of day). |
| `viewMode` | `string` | `office`, `pet`, `broadcast` | `office` | Default visualization mode (`Isometric Office`, `Pocket Pet Terrarium`, or `Broadcast Chroma Bar`). |
| `allowQuickSend` | `boolean` | `true` / `false` | `true` | Allow sending messages and 1-click `Needs You` decision replies to Orca bots via direct agent send or chat-open + clipboard fallback (on by default; turn off in Settings to disable bot messages). |
| `desktopNotifications` | `boolean` | `true` / `false` | `false` | Opt-in: OS desktop alerts when a bot enters `Needs You`, `Error`, or `Stuck Watchdog` state (disabled by default; Redact-safe). |
| `stuckThresholdMin` | `integer` | `0` – `180` | `15` | Minutes without status, task, or tool change before flagging a `Working` bot or active sub-worker as stuck (`0` disables watchdog). |
| `bossRaidMode` | `string` | `auto`, `off` | `auto` | Enable automatic office Boss Raid encounters and canvas rendering (`off` suppresses boss raid spawning and rendering). |

### Workspace & UI Preferences

- **`soundMode`** (`off` | `chimes` | `ambient`, default `off`): Toggled via `M` or the toolbar button and persisted locally in `botWorld.prefs`. Only synthesizes Web Audio cues after an explicit user gesture.
- **`broadcastChroma`** (`green` | `blue` | `black` | `charcoal`, default `green`): Chroma-key backdrop color for the Broadcast Chroma Bar (`B`), kept in view session memory (not persisted).
- **`.botworld` Document Fields**: Custom board files store view preferences only (`themeId`, `atmosphereMode`, `weatherMode`, `redactMode`, `selectedBotId`, `botAppearances`, `customDeskPositions`, `zones`, `showZones`) and never persist sensitive task text.
- **24h Replay Timeline**: Automatically records sanitized snapshots into `botWorld.timeline` for 24h scrubbing (`1x`, `2x`, `5x`, `10x`) and 10-second Daily Timelapse playback.

---

## Complete Keyboard Shortcuts

All shortcuts work outside text inputs in both the Sidebar Panel and `.botworld` Office Board (`Space` applies to `.botworld` Replay; `WASD` / `Arrow` keys apply while Owner Avatar Roaming is active).

| Key | Action | Scope |
| --- | --- | --- |
| `T` | Cycle office theme (`Startup Office` → `Corporate Office` → `Cozy Cafe` → `Cyber Ops`) | Panel & `.botworld` |
| `A` | Cycle atmosphere (`Auto` → `Day` → `Sunset` → `Night`) | Panel & `.botworld` |
| `W` | Cycle weather (`Auto` → `Clear` → `Rain` → `Snow` → `Starlight`) | Panel & `.botworld` |
| `M` | Cycle sound mode (`Off` → `Chimes` → `Ambient`) | Panel & `.botworld` |
| `G` | Toggle visualization mode (`Office` ↔ `Pocket Pet Terrarium`) | Panel & `.botworld` |
| `B` | Toggle Broadcast Chroma-Key Pet Bar (`ON` / `OFF`) | Panel & `.botworld` |
| `U` | Open / close Creator Studio | Panel & `.botworld` |
| `X` | Toggle Boss Raid & Pomodoro Co-op | Panel & `.botworld` |
| `Y` | Toggle Git History Theater | Panel & `.botworld` |
| `V` | Toggle Owner Avatar Roaming (`ON` / `OFF`) | Panel & `.botworld` |
| `WASD` / `Arrow` / Double-click | Walk Owner Avatar across the office floor (when Roaming is `ON`) | Stage Canvas |
| `H` | High-Five nearby bot (`+8 XP`, 3s cooldown) | Panel & `.botworld` |
| `K` | Hand Coffee to nearby bot (`+10 XP`, 3s cooldown) | Panel & `.botworld` |
| `N` | Focus urgent (`Needs You` / `Error`) or active bot (Focus Spotlight) | Panel & `.botworld` |
| `F` | Toggle Follow Cam on selected bot | Panel & `.botworld` |
| `0` | Reset camera zoom & pan | Panel & `.botworld` |
| `/` | Focus bot search input | Panel & `.botworld` |
| `C` | Toggle 24h collaboration network overlay | Panel & `.botworld` |
| `Z` | Toggle `.botworld` Team Zones floor overlay | Panel & `.botworld` |
| `P` | Save 1-click PNG Photo Card snapshot | Panel & `.botworld` |
| `I` | Open / close 24h Office Digest Report | Panel & `.botworld` |
| `R` | Toggle Redact Mode (`ON` / `OFF`) | Panel & `.botworld` |
| `L` | Switch display language (`zh-CN` → `en` → `ko`) | Panel & `.botworld` |
| `D` | Toggle Demo Office (`ON` / `OFF`) | Panel & `.botworld` |
| `Space` | Play / pause 24h timeline replay | `.botworld` Editor |
| `Esc` | Close modal, release Follow Cam, clear search/filter, or clear selection | Panel & `.botworld` |
| `?` | Show / hide Keyboard Shortcuts modal | Panel & `.botworld` |

---

## Bot RPG & Owner Roaming Mechanics

The Startup Office owner may choose a short, silent route through central floor bays after ten minutes of local inactivity. A mounted visible operator chooses it; a visible capture-owning operator may keep doing so after switching apps. Pointer presses, wheel gestures and keyboard input take over immediately. Long sofa rest, facility visits, office activities, modal dialogs, and reduced motion prevent automatic walking. On lost visibility or an occupied route, stop at the current floor position. The read-only capture mirrors only the existing anonymous pose and never plans a second walk. See [the verification checklist](owner-idle-roam.md).

### Level Progression & Titles

| Level | XP Floor | English Title | 한국어 칭호 |
| :---: | :---: | :--- | :--- |
| `Lv.1` | `0` | Intern | 인턴 |
| `Lv.2` | `40` | Junior | 주니어 |
| `Lv.3` | `100` | Engineer | 엔지니어 |
| `Lv.4` | `190` | Senior | 시니어 |
| `Lv.5` | `320` | Staff | 스태프 |
| `Lv.6+` | `500` (`+250` per level above Lv.6) | Archmage | 아크메이지 |

### XP Sources & Desk Props

- **Interactive Actions** (`RPG_ACTION_XP`, 3-second per-bot/action cooldown): `headpat` (`+5 XP`), `toy` (`+5 XP`), `high_five` (`+8 XP`), `coffee` (`+10 XP`).
- **Automated Work Events** (deduplicated per event ID): task/worker/automation completions (`+25 XP`), sub-worker starts & bot messages (`+10 XP`), working state ticks (`+5 XP`).
- **6 Unlockable Pixel Desk Props**: `🦆` Rubber Duck (`Lv.1`), `🪴` Mini Plant (`Lv.2`), `⌨️` Mech Keyboard (`Lv.3`), `🖥️` Dual Monitor (`Lv.4`), `🐱` Cat Plush (`Lv.5`), `🏆` Gold Trophy (`Lv.6`).

---

## Boss Raid, Git History Theater & Worker RPCs

- **Boss Raid & Pomodoro Co-op (`X`)**: `shared/boss-raid.ts` spawns 4 Canvas 2D pixel bosses (`error_blob`, `stall_golem`, `ci_wyvern`, `sprint_titan`) from live errors, stuck/`Needs You` bottlenecks, busy sprints (`workingBots + activeWorkers >= 4`), or Pomodoro Co-op (`15m` / `25m` / `50m`) sprints. Bot events fire attack beams and owner clicks strike the boss; Practice Boss spawns stay isolated in memory (non-persisted in `storage:own`); sound cues (`raid_spawn`, `raid_hit`, `raid_victory`) synthesize via Web Audio only when `soundMode` is not `off`; non-PII integer stats persist in `botWorld.raid.v1` and roll into the 24h Digest (`I`).
- **Git History Theater (`Y`)**: `shared/git-theater.ts` & `src/git-history.ts` play a 30-second (`THEATER_DURATION_SECS`) commit timelapse (`0.5x`, `1x`, `2x`, `4x` speeds + scrubber) over local workspace repositories (`7` / `14` / `30` days, `10–120` commits, default `60`) or a 24-commit Demo reel with zero `git` calls. Mutually exclusive with Boss Raid, 24h timeline replay, Pocket Pet, Broadcast Bar, and modals.
- **Worker RPCs (`src/protocol.ts`)**:
  - **State & Preferences**: `botWorld.getState`, `botWorld.refresh`, `botWorld.setUiActive`, `botWorld.setTheme`, `botWorld.setAtmosphereMode`, `botWorld.setWeatherMode`, `botWorld.setSoundMode`, `botWorld.setViewMode`, `botWorld.setRedactMode`, `botWorld.setBotAppearance`, `botWorld.setLanguage`.
  - **Quick Send, Needs You & Teleport**: `botWorld.sendQuickMessage`, `botWorld.replyNeedsOwnerItem`, `botWorld.focusTerminal`, `botWorld.openWorkspace`.
  - **Bot RPG & Creator Studio**: `botWorld.awardRpgXp`, `botWorld.equipDeskProp`, `botWorld.getCreatorAssets`, `botWorld.setCustomAvatar`, `botWorld.setCustomBackground`, `botWorld.importCreatorPack`, `botWorld.resetCustomAssets`.
  - **Boss Raid & Git History Theater**: `botWorld.getRaidStats`, `botWorld.recordRaidOutcome`, `botWorld.listGitRepos`, `botWorld.getGitHistoryReel`.
  - **Panel Push Event**: `botWorld.stateUpdated`.

---

## Security & Permissions

Bot status polling is read-only. Quick Send is separate and can be disabled. Settings, local plugin storage and your explicitly enabled preview actions remain separate from polling.

- **Local read-only capture**: A user-started source binds only to IPv4 `127.0.0.1:18767`; the default is 1080p, and the next copied link can specify one of the four fixed sizes. The 24-byte random Bearer capability is stored in the plug-in’s own secret namespace, compared with `timingSafeEqual`, and protected with strict Host, Origin, Content Security Policy and route checks. A saved running source may resume anonymously when the plug-in restarts; the capture does not restore private controls, task text, raw names, or voice. Recognized AI roles may enter the public scene only as bounded role and level values. Stop protects the picture while keeping the link dormant; explicit reset revokes the old capability. See [the upgrade and capture checklist](releases/1.7.12.md).
- **Local deliverables**: read-only inspection is restricted to verified bot identities under `$ORCA_USER_DATA_PATH/bots` and `~/.orca/bots`, and only `deliveries`, `deliverables`, `学习交付区`, `输出`, and `artifacts`. Redact Mode disables it. Symlinks, traversal, unsupported or sensitive filenames, mismatched owners and changed identity are excluded; opens use `O_NOFOLLOW`, realpath, identity checks, size and chunk limits. No arbitrary path comes from the viewer.
- **Optional companion and QQ**: both off by default, with empty addresses. No credentials from bot directories, no filesystem bridge discovery and no network call without explicit settings. The companion uses Orca encrypted plugin-owned `secrets:own` and rejects unavailable OS storage; QQ reads only the configured loopback `/nowplaying` JSON endpoint and has no audio controls. Neither follows redirects or connects externally. See [configuration](./local-live-integrations.md).

### Declared Capabilities (`orca-plugin.json`)

| Capability | Purpose & Strict Scope |
| --- | --- |
| `storage:own` | Persists `botWorld.prefs`, `botWorld.timeline`, `botWorld.weeklyTrend`, `botWorld.rpg.v1`, `botWorld.creator.v1`, `botWorld.raid.v1`, and `bot-world:desk-keepsakes:v1` locally inside plugin storage. |
| `secrets:own` | Stores this plug-in’s own authorized local integration credentials and private capture capability/state in the operating-system keyring; uses a matching non-secret run marker in scoped local storage to fail closed after interrupted writes; credentials never enter capture payloads, ordinary storage, settings exports, or logs. |
| `settings:own` | Reads and reacts to user-configured plugin settings in Orca. |
| `agent:read` | Reads live bot, chat, worktree, orchestration, and automation snapshots. |
| `workspace:write` | Used exclusively for 1-click teleport (`terminal.focus` and `workspace.open`) on `↗ Terminal` / `↗ Workspace` clicks and Quick Send / Needs You fallback focus — never writes files or workspace config. |
| `notifications:show` | Used exclusively for opt-in OS notifications (`desktopNotifications: false` by default) when a bot enters `Needs You`, `Error`, or `Stuck Watchdog`. |

### Runtime & Storage Guards

- **Zero External Network (`connect-src 'none'`)**: Both `panel/index.html` and `editor/index.html` enforce `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';`, and the `.botworld` editor runs with `"frame": "isolated"`.
- **XSS-Safe DOM**: Renders UI solely via `textContent` and `createTextNode` (`shared/dom.ts`), with zero `innerHTML` or `eval`.
- **CLI Subcommand Allowlist & Safe Spawn**: Read-only polling runs via `execFile(..., { shell: false })` with `TRUSTED_ORCA_PATHS`, symlink/ownership checks, `buildMinimalSafeEnv()`, and `assertAllowedSubcommand()` permitting only:
  - `status --json`
  - `bot list --json`, `bot chats --bot <name> --all --json`, `bot item list --bot <name> [--all] --json`
  - `worktree ps --since <dur> --json`
  - `orchestration inbox --limit <n> --full --json`, `orchestration worker-list --limit <n> [--cursor <c>] --full --json`, `orchestration run-list --full --json`
  - `automations list --json`, `automations runs --json`
- **Quick Send, Decision Replies, Notifications & Watchdog**:
  - `allowQuickSend` (`true` by default; set `false` to disable bot messages): every send is an explicit owner action (Enter / **✈ Send** in the quick send box, or a click on a `Needs You` option); nothing is sent automatically. `sendQuickBotMessage` (`buildQuickSendArgs`) and `botWorld.replyNeedsOwnerItem` (`buildItemReplyArgs` → `replyNeedsOwnerItem`) resolve target sessions (`item.chatId` → `bot.homeChatId` → `bot.terminalHandle`) and dispatch via `orca agent send --id <orca_session_id:...> --text=<value> --json` (using `--text=` to prevent flag injection). When no active chat session is reachable, `deliverWithFallback` attempts `orca bot chats open <chatId> --bot <name> --focus --json` (`buildOpenBotChatArgs` → `openBotChat`) and `workspace:write` (`terminal.focus` / `workspace.open`) focus, then returns `deliveryMode: 'fallback_chat_copy'` for clipboard copy + localized toast guidance. Inputs validate bot/item ownership, reject control characters, enforce `1–500` character limits, apply a 2-second per-bot cooldown, normalize/scrub errors via `normalizeDeliveryFailureCode` + `scrubAll()`, and stay strictly separated from `assertAllowedSubcommand()`.
  - `desktopNotifications` (`false` by default): Skips initial sync bursts, applies a 60-second per-bot/kind cooldown for `Needs You` / `Error` and a 15-minute cooldown (`STUCK_NOTIFY_COOLDOWN_MS`) for `Stuck` alerts, truncates title/body lengths, and masks names/prompts/tasks/tools/errors with `scrubAll()` and **Redact Mode** aliases (`Bot #N` / `봇 #N`).
  - `StuckWatchdogTracker` (`stuckThresholdMin`, default `15`, `0` disables): Monitors `Working` bots and active sub-workers strictly in memory (capped at `MAX_TRACKED_WATCHDOG_ENTRIES = 256` per map), suppresses evaluation when disconnected/offline (`!snapshot.runtime.connected`) or during timeline replay, enforces the 15-minute notification cooldown (`STUCK_NOTIFY_COOLDOWN_MS`), and applies `scrubAll()` plus **Redact Mode** masking (`Bot #N` / `봇 #N`, hiding `lastTaskTitle` and `lastTool`).
- **Read-Only Git History Theater**:
  - `botWorld.listGitRepos` / `botWorld.getGitHistoryReel` assign opaque `repo_<N>` IDs (`^repo_\d+$`, never exposing raw filesystem paths to UI), validate keys via `ALLOWED_RPC_INPUT_KEYS`, run `git` via `execFile(..., { shell: false })` with `buildMinimalGitEnv()` (`GIT_TERMINAL_PROMPT=0`), and enforce `assertAllowedGitArgs()` (`rev-parse --is-inside-work-tree`, `rev-parse --abbrev-ref HEAD`, and `log --no-color --date=unix --numstat --max-count=<10..120> --since=<7|14|30>.days --pretty=format:...` with `%ae`/`%ce`/`%aE`/`%cE` blocked). Raw stderr is collapsed via `summarizeGitFailure()`, history reels remain non-persisted and capped within `MAX_IPC_PAYLOAD_BYTES`, and Redact Mode masks labels to `Repo #N` / `저장소 #N`, `Author #N` / `작성자 #N`, `Area #N` / `영역 #N`, and `branch`/`브랜치`.
- **PII-Free Local Schemas & Secret Scrubbing**:
  - `scrubAll()` masks AWS access keys, Slack/GitHub/Bearer/API tokens, webhook URLs, PEM private key blocks, email addresses, payment card numbers, and 12-digit AWS account IDs before storage or rendering.
  - `botWorld.weeklyTrend` stores daily integer rollups only (`date`, `events`, `tasksDone`, `workerRuns`, `collaborations`).
  - `botWorld.rpg.v1` stores numeric counters and `equippedProp` IDs only (capped at `MAX_RPG_PROFILES = 256`, zero task text or PII).
  - `botWorld.raid.v1` stores non-PII integer counters only (`version`, `raidsCleared`, `pomodorosCompleted`, `totalFocusMinutes`, `totalDamage`, `currentStreak`, `bestStreak`, `updatedAtMs`).
  - `botWorld.creator.v1` stores user-uploaded custom avatars and office backgrounds via canvas-reencoded raster PNG/JPEG only (raw uploads capped at `4 MiB`; SVG, HTML, and non-raster payloads blocked; avatars cropped/re-encoded to `128×128` or `96×96` PNG `<= 120 KiB` up to `24` entries; backgrounds scaled up to `1600×1000` JPEG `<= 450 KiB`; stored payload capped at `900 KiB`; `.botworld-pack.json` export/import capped at `1,200 KiB` with `slot-N` keys, path stripping, and `scrubAll()` on pack names for zero PII).
  - **Redact Mode (`R`)** masks bot names as `Bot #N` / `봇 #N` across Pet mode, Broadcast mode, Quick Send, sidebar quick pills, filters, hover HUD, 24h Digest & Markdown export, and OS desktop notifications, while scrubbing secrets (`scrubAll()`) on stage labels/detail headers and masking all task titles, tool badges, and Team Zones (`Zone #N` / `구역 #N`).

---

## 1.4.0 [Holiday decor · 节日装饰 · 기념일 장식](holidays.md)

The office now celebrates 23 occasions across China, Korea, the US and the international calendar. Holiday outfits and decorations appear three calendar days before each occasion and come down at midnight after it ends.

办公室新增 23 套中国、韩国、美国和国际节日主题。服饰与装饰在节日前三个自然日开始展示，节日结束后的零点撤下。

중국, 한국, 미국과 국제 기념일을 아우르는 23가지 테마가 추가됐습니다. 기념일 3일 전부터 의상과 장식이 나타나고 기념일이 끝나면 자정에 사라집니다.

## 1.3.1 Localization

Every feature and release must include Simplified Chinese (`zh-CN`), English (`en`) and Korean (`ko`) together. Keep dictionary keys and scripted dialogue turns aligned. Update all three READMEs, release notes, and regression coverage in the same change. See the [localization audit](i18n-audit-1.3.1.md).

Before release, switch languages in the panel and editor. Check owner activities, all eight activity spots, encounters, keyboard guidance, accessible names and send confirmation. Use preview or cancel at review. Bot names and user-authored messages retain their original spelling.

## 1.3.0 Work Monitors, Typing Hands & Body Outlines

- **Body outlines replace floor rings**: every actor status highlight is now painted as a tinted alpha silhouette of the character sprite (`shared/actor-outline.ts`), stamped behind the body with the same flip / lean / squash / seat-offset / y-bob transform. Selected and dragging use blue (`#38bdf8`), Needs You uses amber/yellow (`#f59e0b` / `#facc15`), nearby and spotlight use warm yellow, filter uses the blue contour, and crew-family selection uses a mint outline (`#90ffe0`) instead of the old green foot ellipse. No ground ellipses or rounded rectangles are drawn for actor status, the soft foot shadow remains, and click/hover/drag hit geometry is unchanged. Offscreen silhouettes are cached by sprite source, colour and quantised size in a bounded LRU (`OUTLINE_CACHE_LIMIT = 48`); reduced motion keeps the outline static.
- Petal supports 20 monitors. Working uses a pre-baked film selected locally by tool or role. Idle uses standby, NeedsOwner an amber alert and Error a red dialog. Leaving a desk or remaining idle for 60 seconds locks its screen. Empty seats stay dark. Work animations never display task text.
- **Working hands animation**: `shared/work-hands.ts` assigns each Working actor deterministically to typing (alternating left/right paws on a small keyboard) or mouse (resting left paw plus moving/clicking right paw), drawn procedurally on the desk surface in front of the seated sprite. Only `Working` bots at their desk, seated working studio assistants, and seated legacy working sub-workers get hands; Idle, Needs You, walking, dragging, break/sofa and leaving states show none. Assignment records are cached in a bounded LRU (`WORK_HAND_CACHE_LIMIT = 128`); no external assets, no text, no image/offscreen rebuild per frame. `prefers-reduced-motion`, `reduceStudioMotion` and a sustained low frame rate degrade to static hands resting on the desk.
- [Owner activities, movement, contact history and local verification](office-life.md) cover the Petal live view. The standalone Chromium preview uses sample data. Native Orca acceptance is pending.

---

## v1.2.1 Keyboard Access, Lighting & Facility Sounds

- **Petal drag controls (1.4.0)** lock onto the coworker pressed. Speech bubbles track the speaker’s head. Dropping on open floor or a chair someone is sitting in returns the coworker to their desk. In the `.botworld` editor, dropping on a desk whose owner is away on break swaps assignments. The returning coworker takes the dragged coworker’s former seat. Desk items stay with their owners.
- **Keyboard access (P1)**: In the Petal Cluster map, `Tab` / arrow keys / `Enter` / `Esc` move through the desks and six recreation facilities in a native accessible list with visible focus and live status feedback. The sidebar panel is read-only for seating (`查看`); moving a seat (`换座`) is available only from the `.botworld` editor, allows keyboard moves to available seats, and returning to the home seat clears the override and restores the original facing. Occupied seats and non-current states are announced; first entry shows a one-time hint. Verified in wide, 390 px narrow, high-contrast and reduced-motion Chrome previews; native WebView/VoiceOver remains unverified in this release.
- **Assistants & stage**: Waiting assistants keep the deterministic 2D scatter around both chair edges and are briefly marked with their parent only when hovered or keyboard-viewed (marker does not affect pointer hit-testing). Groups departing together merge into three lanes, then cross the doorway in single file before fading. The P1 performance work reuses throttled assistant-effect snapshots and skips effects under reduced motion; no real-host FPS/IPC claim is made.
- **Warm lighting, weather & screens (P2)**: Registered day/sunset/night backgrounds keep the blue night windows while adding local warm pools to the desk lamp, coffee bar and sofa, with nine weather combinations confined to window panes; furniture and screen rectangles do not move. Seven work-screen categories use a pre-rendered fictional atlas with high-contrast icons and no real task text, commands or file names; desk mini screens are static warm display props. Replay never fabricates desk display state.
- **Two ledgers**: Role keepsakes live in `bot-world:desk-keepsakes:v1` (keyed by stable bot ID); RPG equipment lives in `botWorld.rpg.v1` (`equippedProp`). Both are shown in bot details; if the same item is in both, it is displayed once on the desk; moving desks carries both items; if no safe table/shelf slot exists, the item stays in its ledger and the UI states 「没空位，仍在册」 (localized). Existing settings keys are unchanged.
- **Facility sounds**: `soundMode` remains `off` by default, `chimes` for cues only, `ambient` for cues plus the ambient bed (`M` cycles; persisted in `botWorld.prefs`). Facility cues only play when `soundMode !== 'off'`, the audio context is unlocked by a user gesture, the page is focused and visible, the stage is live and not in replay, `prefers-reduced-motion` is off, the theme is `startup_office`, the owner arrives at a facility or a nearby bot starts an action within 160 px, and at least 1850 ms has passed since the last cue. Hiding, blurring, muting, replay or reduced motion re-arms without replaying missed cues; all audio is locally synthesized and carries no task content or network traffic.
- [Owner activities, movement, contact history and local verification](office-life.md) cover the Petal live view. The standalone Chromium preview uses sample data. Native Orca acceptance is pending.

---

## Verification Commands

Run the official Orca plugin verification gates from the repository root:

```sh
orca plugin validate . --json
orca plugin check . --json
orca plugin test . --json
```

---

## 1.6.1 local capture candidate

- [Owner toolbar and renderer fallback](live-office-recovery.md): capture capabilities remain panel-scoped. The protected output does not contain the toolbar or private console. Rendering retries are bounded, and explicit source revocation is never undone by recovery.
- [Visual rehearsal](live-office-hot-reload-plan.md): allowlisted PNG layers only; offscreen proof, operator confirmation, on-canvas receipt, and single manual rollback. No actual live deployment.
- [QQ Music mirror](qq-music-mirror.md): read only, single bounded local source, no playback APIs, no internal song catalogue, stale and paused content excluded.

## Release History (`v0.1.0` → `v1.6.8`)

- **`v1.7.36`**: removed the fifteen added area plates; restored original landmarks and ordinary private zone/roaming hints. Live and read-only capture do not show private zones, and the 1.7.35 guest/media functions remain. [Release](releases/1.7.36.md).
- **`v1.7.35`**: actual legal guest doorway arrival and exit; recent-interaction recency instead of claimed attendance, compact actual area labels and explicitly approved silent local media cards. [Release](releases/1.7.35.md).
- **`v1.7.34`**: protect selected live layout from stale editors; explicit same-theme recovery, same actual desk ornaments across views and private selectors, tree recall, approved LED center cover. [Release](releases/1.7.34.md).
- **`v1.7.33`**: stationary tree gathering, larger approved guest names or room admission numbers, verified self-only bounded stroll, approved exact public event captions on the matching avatar or a temporally bounded labeled speaker, no invented idle tour prompts or banter text, no extra voice scope. [Release](releases/1.7.33.md).
- **`v1.7.32`**: bounded recovery of transient local character image failures, same-character cached pose and compact neutral loading silhouette; no capture/storage/permission changes. [Release](releases/1.7.32.md).
- **`v1.7.31`**: remaining freestanding décor and the private studio album payload repair. Existing photo gallery, selected-office layout and capture link remain. [Release](releases/1.7.31.md).
- **`v1.7.30`**: approved local photography album, five-second shuffle and private hold in the existing studio; same-key current JPEG route, numeric stream epochs and more owner-state questions. [Album](studio-photo-album.md) · [Release](releases/1.7.30.md).
- **`v1.7.29`**: verified local thanks, actual virtual avatar state replies, authorized same-engine voice cache and artifact groups. [Voice](live-thanks-v3-contract.md) · [Artifacts](delivery-preview-batches-v2.md) · [Release](releases/1.7.29.md).
- **`v1.7.28`**: exact authorized public original records, current/next lyric strip, anonymous guests and verified-alias polls, local approved product catalog. [Source contract](live-content-source-contract.md) · [Release](releases/1.7.28.md).
- **`v1.7.27`**: trusted entry resumes configured local voice and anonymous reactions; named greetings, aggregated like celebrations, local feedback, helper family/status and actual transfers; longer public-approved reports. [Release](releases/1.7.27.md).
- **`v1.7.26`**: selected office geometry and stock are saved separately from capture authority; operator/capture follow the selected anonymous layout, with explicit source selection on the same URL. [Release](releases/1.7.26.md).
- **`v1.7.25`**: compact private stockroom, one-step inventory drag and normal-map direct drag, contextual recall, physical free-floor validation, studio rug/solid depth repair, standard toolbar icons and a compact Live Mode menu (optional integrations remain in More settings); [release and usage](releases/1.7.25.md). Stable capture key lifecycle unchanged.
- **`v1.7.24`**: Integrated LED studio and in-room showcase, consolidated private Live Mode settings, unabridged filtered public visitor text, clean names/levels, private movable display inventory with backup; stable capture link unchanged.
- **`v1.7.23`**: [Editable LED studio](releases/1.7.23.md). The existing approved photo store saves up to four 60×30 opaque RGB332 backdrop tiles and bounded ordered scene references. The capture state receives only approved active/next tiles, and retains its fixed 56 KiB limit, stable URL and read-only boundary. Original images, paths and filenames are not persisted or transmitted.
- **`v1.7.22`**: JSON-safe editor and sidebar snapshots and recovery through subscribed updates after an initial request failure.
- **`v1.7.21`**: [Session-only guests, public nicknames, chat bubbles and bot sync signals](releases/1.7.21.md)
- **`v1.7.20`**: [Anonymous office activity and approved board](releases/1.7.20.md)
- **`v1.7.19`**: [Photo Studio](releases/1.7.19.md). Four original procedural backdrops, a decorative tripod camera and one private enum setting within the existing authorized local photo store. There is no device access or network permission change; capture only receives a closed backdrop preset.
- **`v1.7.18`**: [Private live status and audio checklist](releases/1.7.18.md). The existing private toolbar entry explains missing capture ownership and live consent, a genuine local audio unlock, or the latest local playback result. No system-audio permission or public audio route is added.
- **`v1.7.17`**: [Office arrangement](releases/1.7.17.md). Thirteen registered objects in the editable Startup Office can be placed on legal floor, saved and undone locally. Capture only reads final geometry.
- **`v1.7.16`**: [Delivery queue synchronization](releases/1.7.16.md). The worker immediately publishes queue changes to the ordinary office, even if the read-only capture advances the shared queue first. Expiry is local and does not increase bridge polling.
- **`v1.7.15`**: [Photo corner and local exhibit settings](photo-visits.md). The private Creator Studio accepts user-selected JPEG/PNG/WebP stills after explicit public-display approval; plugin storage keeps only bounded opaque 36×24 pixels and safe descriptions. Capture can see at most the approved gallery picture and the current exhibit, never the original file, paths, other exhibits, or editor controls.
- **`v1.7.14`**: [Private local rhythm practice](releases/1.7.14.md). Five rhythm charts, local practice profiles, a distinct bot demonstration board, and visual/audio cues without capture or platform access.
- **`v1.7.13`**: [Image-only local movie lightboxes](releases/1.7.13.md). Approved pixels and positions remain; optional internal labels are not part of the public projection.
- **`v1.7.12`**: [Stable capture link and recovery](releases/1.7.12.md). The approved local capability can survive worker restarts, explicit Stop protects the picture without rotation, and an explicit Reset revokes the old link.
- **`v1.7.11`**: [Capture link resolution](releases/1.7.11.md). An authenticated read-only link has one bounded 16:9 raster size; the existing token and active source are not replaced by changing the private preference.
- **`v1.7.10`**: [Saved owner voice consent](releases/1.7.10.md). The private worker can save a consent preference for the exact pair of configured loopback endpoints, not a credential or service lease.
- **`v1.7.9`**: [Local movie lightbox images](movie-billboard-local-images.md) and [placement](movie-board-placement.md). RGB565 thumbnails consume a bounded local projection; capture receives no original files, image metadata, controls or source path.
- **`v1.7.8`**: [Release board and role labels](releases/1.7.8.md). Document-scoped map placement sends only validated coordinates to the dedicated capture; coworker display uses a closed semantic role list.
- **`v1.7.7`**: [Live report briefs](releases/1.7.7.md). The same opt-in delivery registry may supply a separately approved, bounded public report excerpt. No source document is read; unsafe or missing excerpts preserve the type cue.
- **`v1.7.6`**: [Registered delivery cards](releases/1.7.6.md). The separately opted-in IPv4 loopback registry can deliver vetted metadata and a tiny palette raster; it never reads delivery files or shares a private artifact. [Protocol and limits](delivery-preview-registry.md).
- **`v1.7.5`**: [Cinema lightboxes](releases/1.7.5.md). Two original static props inside the Startup office; one public visibility bit, no content, URLs or edit controls in the projection.
- **`v1.7.4`**: [Project release board](releases/1.7.4.md). A public, read-only scene prop displays the plugin's running version and approved packaged note keys; an absent catalog receipt is never replaced by an assumption.
- **`v1.7.3`**: [Quiet advisor gestures](releases/1.7.3.md). Only the current owner can designate an idle coworker for the verified live session.
- **`v1.7.2`**: [Optional map level tags](releases/1.7.2.md). Only anonymous bounded level numbers can enter separate office capture.
- **`v1.7.1`**: [Short owner walks after ten idle minutes](releases/1.7.1.md). Sofa rest, manual control and reduced motion still take precedence.
- **`v1.7.0`**: [Keep authorized reactions and voice in a visible operator window](releases/1.7.0.md). Hiding it, pausing or losing the live source still stops the session.
- **`v1.6.10`**: [Anonymous arrivals and private welcome preview](releases/1.6.10.md). The capture has toggles for anonymous welcomes and stock gestures.
- **`v1.6.9`**: The private operator menu explains activation prerequisites without transferring control or starting capture.
- **`v1.6.8`**: [Likes, gifts and reviewed captions](releases/1.6.8.md). Public captions are default-off and separate from private answers and manual voice.
- **`v1.6.7`**: [Regular office motion and idle visits](releases/1.6.7.md). The animation clock keeps time across draws; synchronized work status, not a display title, determines idle eligibility.
- **`v1.6.6`**: [Private QQ Music setup, offline and playback states](releases/1.6.6.md). Optional bridges remain off and separately configured.
- **`v1.6.5`**: [Optional read-only office reactions and background rendering](releases/1.6.5.md). Incoming chat never becomes a task, log entry or capture caption.
- **`v1.6.4`**: [Optional token board and live operator movement](releases/1.6.4.md).
- **`v1.6.3`**: [Opt-in local integrations, owner sofa rest and clean Live Mode exit](releases/1.6.3.md).
- **`v1.6.2`**: [Original toolbar on demand and small capture menu](releases/1.6.2.md).
- **`v1.6.1`**: [Local visual rehearsal candidate](releases/1.6.1.md).
- **`v1.6.0`**: [Lounge record player](releases/1.6.0.md), private timed lyric preview and a muted capture projection.
- **`v1.5.0`**: [Live Mode · 直播模式 · 라이브 모드](releases/1.5.0.md). The capture pane and separate 1080p loopback source consume anonymous projections only; the private console has no task bridge. See the [24-hour capture runbook](live-office-24h.md).
- **`v1.4.0`**: [Holiday decor · 节日装饰 · 기념일 장식](releases/1.4.0.md)
- **`v1.3.1`**: [Three-language update](releases/1.3.1.md) for owner activities, encounters, accessibility and send confirmation.
- **`v1.3.0`**: Live work monitors, typing and mouse hands, body outlines, furniture occlusion, rotating breaks, prop carrying, owner activities and confirmed briefings. See [release notes](releases/1.3.0.md).
- **`v1.2.1`**: **Keyboard office access, warm local lighting, pre-rendered work screens & optional facility sounds** — the Petal Cluster map can be browsed from the keyboard (Tab / arrow keys / Enter / Esc; focus restores when closing): the panel lists desks and facilities read-only, while seat changes happen in the `.botworld` editor and only accept available seats; returning to the home seat clears the override and restores facing. Assistants are marked only while viewed and, after forming a group, leave through separate collision-checked corridors in single file at the doorway. Desk keepsakes (`bot-world:desk-keepsakes:v1`) and RPG equipment (`botWorld.rpg.v1`) remain separate ledgers, matching items are displayed once, and an item with no safe slot stays recorded (`没空位，仍在册`). Working assistants are explained by seven pre-rendered fictional work-screen categories without real task text, commands or file names; desk mini screens are static display props. Registered day/sunset/night lighting refines local warm pools (desk lamp, coffee bar, sofa) while keeping the blue night windows, nine weather combinations, and five idle easter eggs. Optional synthesized facility cues (coffee, bookshelf, sofa, exercise bike, yoga, arcade) stay off by default: they require `soundMode` `chimes` or `ambient`, a user-gesture unlock, active visible focus, live non-replay stage, no reduced-motion preference, proximity within 160 px and a 1850 ms gap; hidden/blocked/muted periods do not replay missed cues. Chrome/editor previews and real Orca dev-host panel/editor shots were verified; native old-document upgrade, VoiceOver/screen-reader and real-device audio remain explicitly unverified, and no host performance promise is made.
- **`v1.2.0`**: **Petal Cluster office, living assistants & recreation room** — redesigns the live Startup Office as a compact 1376×768 Petal Cluster map with 14 regular + 6 overflow seats, 20 work screens and no painted fixed desk chairs. Bots use screen-facing `sit-back.png` sprites with stable subtle leans/offsets and preserve sprite size while walking, sitting or moving desks. Working assistants use quiet desk gestures and sparse overhead stickers; waiting assistants form a deterministic two-dimensional scatter around both chair edges instead of a single row, follow relocated parents, and leave through varied collision-checked lanes. Adds 14 role-aware desk keepsakes that travel with their bot between desks, five idle easter eggs, and six pet/owner recreation interactions (coffee machine, bookshelf, sofa, yoga mat, exercise bike and two-player arcade), including owner-roaming facility use and removal of the old floating coffee badge. Animated fictional work screens, aligned sunset/night backgrounds, local character lighting and window-masked rain/snow/starlight complete the scene without changing live tasks, replay or the other themes.
- **`v1.1.3`**: **Seated sprites, Quick Send on by default, Chinese settings** — every bot sits on its desk chair with a real seated sprite (`assets/characters/<id>/sit.png`, 11 characters) facing the desk and mirrored for left-facing seats; seated seat offsets are a per-theme × desk-slot `dx`/`dy` table (14 seats per theme, overflow grid falls back to `[0, 8]`); a 15th bot no longer crashes the editor (an overflow seat with no desk slot falls back to facing `right`); **Quick Send** (`allowQuickSend`) now defaults to `true` — type and press Enter or the send button to deliver to the selected bot (turn it off in settings to stay read-only); and the plugin settings page (`orca-plugin.json` titles, descriptions and enum labels) is localized to Simplified Chinese.
- **`v1.1.2`**: **One language per page** — fixes the three-language switch (`L`) of `v1.1.1`, which mixed languages: the zh-CN character and theme tables were missing (a zh-CN render crashed halfway and left the rest of the page in the previous language), the language button was labelled with the *next* language, and hidden controls (Broadcast bar, roam buttons, tooltips) kept the language they were first drawn in. The panel and editor now repaint once from the state the worker builds in the new language, every control follows the switch, and a render failure is written to `orca plugin logs` (`botWorld.reportUiError`) instead of being swallowed. The language button names the language shown: `中文` → `EN` → `한글` → `中文`.
- **`v1.1.1`**: Simplified Chinese interface (`zh-CN`, the default `language` setting) and the three-language cycle for the language button and `L`.
- **`v1.1.0`**: **Boss Raid & Pomodoro Co-op** (`X`, `bossRaidMode`: 4 pixel bosses, `15m`/`25m`/`50m` Pomodoro sprints, bot event attacks & owner clicks, isolated Practice Boss, Web Audio raid cues, `botWorld.raid.v1` non-PII stats, 24h Digest integration); **Git History Theater** (`Y`: 30s commit timelapse via opaque `repoId` + read-only `git log --numstat` with `shell: false` and zero emails, 24-commit Demo reel, `0.5x`/`1x`/`2x`/`4x` playback & scrubber, Redact masking, mutual exclusion); and **Quick Send & Needs You 1-Click Delivery Fix (`#1`)** (direct `orca agent send --id orca_session_id:<id> --text=<value> --json` replacing terminal-dependent `orca orchestration send`, plus automatic `orca bot chats open --focus` / `workspace:write` focus & clipboard copy fallback).
- **`v1.0.0`**: Zero-layout-shift fixed-size toolbar (2-row 440px panel · single-row 1280px editor) & performance engine (parallel CLI polling, unchanged-snapshot fingerprint IPC suppression, 12s inactive-UI backoff, `ResizeObserver`, `visibilitychange` pause, offscreen backdrop cache, `DPR <= 2`, 3-tier Pocket Pet throttling, JPEG backdrops); opt-in **Needs You 1-Click Decision Reply** (`buildItemReplyArgs` / `botWorld.replyNeedsOwnerItem`, `allowQuickSend` default `false`, instant in Demo); **Stuck Bot Watchdog** (`StuckWatchdogTracker`, `stuckThresholdMin` default `15`, desk `⏳` badge, detail banner, 15m-cooldown Redact-safe OS alerts); and 24h Digest (`I`) **Daily Standup Markdown Export**.
- **`v0.9.0`**: Creator Studio (`U`) for canvas-sanitized custom avatars, office backgrounds, and `.botworld-pack.json` sharing (`botWorld.creator.v1`); Broadcast Chroma-Key Pet Bar (`B`) with Green/Blue/Black/Charcoal keys & hover-reveal exit pill; universal native hover tooltips across every control; and Redact Mode (`R`) alias coverage across Pet/Broadcast/Quick Send/pills/filters/hover HUD/notifications.
- **`v0.8.0`**: Bot RPG XP/leveling (`Lv.1 Intern` → `Lv.6+ Archmage`) with 6 desk props, Owner Avatar Roaming (`V`, `H` High-Five, `K` Hand Coffee), idle watercooler banter, opt-in OS desktop notifications (`desktopNotifications`), and RPG growth in the 24h Digest.
- **`v0.7.0`**: Pocket Pet Terrarium mode (`G`) with headpats & toys (`☕`/`🎾`/`🍪`), 1-click Terminal/Workspace teleport (`↗ Terminal`/`↗ Workspace`), and opt-in Quick Send paper planes (`allowQuickSend`).
- **`v0.6.0`**: 1-click PNG Photo Card (`P`), 10-second Daily Timelapse, PII-free 7-Day Weekly Activity Trend, and `.botworld` Team Zones (`Z`).
- **`v0.5.0`**: Procedural Web Audio soundscape (`M`), ambient weather particles (`W`), and office micro-events (error beacons, completion milestones, huddle sparkles).
- **`v0.4.0`**: Smart Camera (`N`, `F`, `0`, zoom/pan), status filter chips & `/` search, 24h Collaboration Network overlay (`C`), and Daily MVP / Office Badges.
- **`v0.3.0`**: `Cozy Cafe` & `Cyber Ops` themes (`T`), drag-and-drop custom desk layouts, and 24h Daily Office Digest Report (`I`).
- **`v0.2.0`**: Living Office time-of-day atmosphere (`A`), curved paper-plane/envelope couriers, sub-worker door commutes, and keyboard shortcuts (`?`).
- **`v0.1.3`**: Read-only **Try Demo Office** onboarding mode (`D`) and animated showcase preview.
- **`v0.1.2`**: Generalized role-aware avatar matching and 15+ bot overflow seating grid.
- **`v0.1.1`**: Bilingual English / 한국어 UI (`L` and `language` setting).
- **`v0.1.0`**: Initial public release with Sidebar Panel, `.botworld` Office Board, Redact Mode (`R`), and 24h timeline replay.

### Automatic live sessions and window visibility

A real owner click in the foreground enables automatic reactions in the current live operator window; another optional foreground click grants selected voice categories. Focus may subsequently move to a different app while that same operator window remains visible. Pause, capture stop/change, loss of Orca or the verified room, takeover, a host-hidden or closed view, and expiry all end the session. It does not restart itself or replay history. The webview's visibility and unload signals are used without extra permissions; if an Orca build treats an occluded or minimized view as hidden, this safety stop still applies. Separate capture has no controls, voice or credentials. See [1.7.0](releases/1.7.0.md).

### Private office arrangement

The editable Startup Office document may retain numeric placement anchors for registered room objects. Placement is local and requires the private editor; live and independent capture receive only validated final geometry, never the layout toolbar, drafts, document paths, or interaction controls. This feature does not add permissions or change capture credentials. See [Office arrangement](office-layout.md) for controls and fixed features.

### 1.7.31 office inventory
The four additional freestanding props use the existing selected-office inventory and measured contact/contour and bounded edge-matched material repair, with tree visits and gifts resolving the actual saved tree anchor. The owner can return the tree to stock. See [layout](office-layout.md) and [release](releases/1.7.31.md).

### 1.7.34 selected-office protection and desk ornaments
The private stockroom automatically saves legal edits, can explicitly save or restore the selected same-theme live layout to the current editable document, and offers direct selection/recall of the tree. Current live layout is the protected selection; only actual edits from the owning editor against the exact expected snapshot may replace it. Old mounts, ordinary monitors and other editors cannot write it. Bot detail and stockroom use the same equipped profile and role gift; capture receives only validated closed ornament enums. Approved album frames center-cover the LED without stretching. No additional permissions or capture-key rotation.

### 1.7.35–1.7.36 real doorway, original landmarks and local delivery media
Public visitor visuals represent [recent verified interactions](live-guest-recency.md), not live platform attendance. Only the actual saved door-connected floor, current tree/gathering positions and bounded expiry are used. Since 1.7.36, the added fifteen permanent area plates and their setting are retired. Original owner desk, door and automation landmarks remain; private editable TeamZones and contextual owner-roaming facility hints appear only in the ordinary office, never as public private-zone names. [Approved v3 media](delivery-preview-media-v3.md) is opt-in via the existing local registry, and only current approved inert pixel bytes are retrieved separately via the existing scoped IPC or capture capability. No actual media or identity is discovered from private paths.
