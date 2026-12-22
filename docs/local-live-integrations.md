# 可选本机联动 / Optional local integrations / 선택형 로컬 연동

Nothing is linked on install. QQ Music, TokenTracker, office reactions/danmu and the local companion have separate switches and explicit addresses, all off and blank initially. Enabling one never enables or migrates another. No data is migrated from an older operator setup, and the plugin does not search for credentials, media, files, applications or ports.

## Local test companion · 本机直播伴随服务

1. In **Orca → Settings → Plugins → Bot World**, enter the HTTP address of a service you operate: `http://127.0.0.1:PORT`. The worker uses only the service’s fixed `/api/botworld/v1` routes. No hostname, other IP, embedded credential, query, redirects or alternative local-file source are accepted.
2. In Bot World, open **Live capture → Open the private chat/reply console → Test preview → Optional: Set local test service credential**. Enter the service’s credential and click **Save securely**. The value is sent to Orca’s `secrets.set`, not `settings.set` or a capture endpoint. It is never read back to the interface. **Remove credential** clears it and discards the old test session. No OS keyring or permission means the service remains unavailable.
3. Enable **Local live companion** in Orca settings, then explicitly click the private preview check. It requires verified preview-only mode, no outbound platform messages, no recording, and no takeover. It can read test data, require two separate clicks for a short test reply or a supported test moderation record, and optionally validate a confirmed short preset WAV through the same authenticated service. It never publishes on a platform, enables or plays audio, enters live mode, exports or edits actual audience history, invokes shell/tools, or reads real viewer content. Close or disable it when done.

中文：先在 Orca 插件设置填写自己的环回地址；到私有测试控台用系统加密存储保存凭据，再启用并手动检查。不要把凭据填进 URL 或普通设置。没有系统安全存储就不接入。它仍只是测试连接，不向直播平台发言。

한국어: Orca 플러그인 설정에 본인의 루프백 주소를 입력한 뒤 비공개 콘솔에서 자격 증명을 암호화해 저장하세요. 사용을 켜고 직접 테스트를 확인합니다. URL에 자격 증명을 넣지 마세요. 안전한 저장소가 없으면 연결하지 않습니다.

## QQ Music · QQ 音乐 · QQ 뮤직

In **Orca → Settings → Plugins → Bot World**, turn on **Read-only QQ Music bridge** and enter your own HTTP `http://127.0.0.1:PORT/nowplaying` endpoint. Leaving it disabled or blank shows the private setup hint without a request. An invalid address or a failed configured bridge is offline; a fresh explicit pause or a non-running player is not a bridge failure. Hover, focus or tap the help icon by the turntable. Capture normalizes the private configuration and connection states to neutral idle, without the help, address or settings. The bridge must return at most 4 KiB of UTF-8 JSON. Bot World sends only a GET about every two seconds while displayed; no auth header, discovery, redirects or playback commands. It shows a validated title and artist, plus one optional current lyric line (40 characters maximum), and drops old data on pause, disconnect, switch or after ten seconds without a fresh timestamp. If you enable this bridge and start capture, its text can appear in the capture window; confirm your permissions before showing it publicly. Turn the bridge off to omit those details from all views.

Schema: `{ "ok": true, "source": "ax", "playing": true, "updatedAt": "<ISO-8601 with timezone>", "title": "<current track>", "artist": "<artist or empty>", "lyricsCurrentLine": null, "reason": null }`. Use `playing:false` and `reason:"qqmusic_paused"` for pause, or `reason:"qqmusic_not_running"` for exit. An absent/invalid lyric stays absent. The plugin neither starts nor controls QQ, nor reads music or uploads text.

中文：只使用你提供的只读环回桥接。需要在直播画面显示歌名或单行歌词时才启用，暂停/离开即清掉旧词。한국어: 읽기 전용 브리지 주소를 직접 제공한 경우에만 곡과 가사를 표시하며, 일시 정지나 연결 해제 시 이전 내용을 지웁니다. 가이드와 연결 상태는 개인 화면에만 표시되고 캡처에는 들어가지 않습니다.

## Optional TokenTracker usage board

In Orca’s Bot World settings, **Show token usage board** adds the sign left of the tree, even without a connection. To show usage, separately enable **TokenTracker read-only bridge** and enter your own `http://127.0.0.1:PORT/usage` URL. Both switches default to off and the address is blank. The plugin has no file or upstream-account fallback. It issues a bounded JSON-only GET at most once every 45 seconds while shown and in use. There is no discovery, redirect, request credential, write operation, service start or external request.

The expected response is `{ok,source:"TokenTracker",date:"YYYY-MM-DD",dataThrough:"YYYY-MM-DD",timezone:"Area/City",updatedAt:"ISO8601",reason:null,today:{tokens},total:{tokens,costUsd?}}`. A real zero appears as zero; absent, invalid, disconnected or new-local-day data does not become a zero. An older coverage date or a reading older than ten minutes is dimmed. Total USD is shown only when provided. The board and capture receive bounded daily and total values, the optional USD total and timestamps; no project, model, task, accounts or conversation details enter the scene. Enabling it before starting capture intentionally shares these aggregates on the office canvas.

Drag the board by its brass grip or body on the ordinary map or in the operator’s Live Mode. Nearby marked floor positions snap into place; an invalid drop keeps the old position. Click the small curved-arrow corner to reset. The position persists locally. The independent capture source mirrors only the last saved point, with no grip, reset control or pointer/keyboard interaction.

## Optional local office reactions

In Bot World’s Orca settings, enable **Read-only chat bridge** and enter your own literal `http://127.0.0.1:PORT/danmu` URL. Both are unconfigured by default. No network request is made merely by configuring it or opening the menu. This integration never uses the companion service or HUD as a requirement and never accesses local files, discovers apps or services, requests credentials, or follows a redirect.

- **Test:** In Live Mode, open **Live capture → Office reactions → Preview an effect (not real chat)**. This has no network dependency, reads no chat and does not appear in a normal capture feed. To see it on the separate capture page, open that source in **Test preview** first. The page stays clearly marked as rehearsal.
- **Use in an already-live room:** Open the normal separate source, then choose **Already live? Enable reactions**, followed by explicit confirmation. Only this private operator session can hold it. A fresh live bridge state is also required. The opening window is never replayed, and a lost bridge, short operator lease or duplicate drops old reactions. Pause, takeover, hiding or leaving the controlling Live Mode ends the session; re-enable manually. The feature cannot start or stop the actual broadcast.
- The loopback reader accepts bounded UTF-8 JSON: `{ok,roomStatus,updatedAt,reason,items:[{eventId,seq,tsMs,type,aliasHash,text,source}]}`. Only recent `roomStatus:"live"` events from `source:"webcast_mate_ax"` can lead to one of the bundled safe icon/copy pairs; text outside a small explicit allowlist does nothing. Recognized gifts display generic thanks without amounts; song requests only show a fixed reminder for the operator. The capture receives only an enumerated visual ID, start/end time and whether it is labeled rehearsal; no message, altered user text, identity, amounts, requests or viewer data are logged or stored. There are no platform sends, replies, music, voice, models, tools, system control or task hooks in this bridge.

中文：默认不接弹幕。可在私有小菜单点测试，画面明示非真实观众。真正使用时在开播后再人工确认，收的是数据，只演预设办公室表情；不发送、不读出、不接任务。
한국어: 채팅 연동은 기본 꺼짐입니다. 비공개 메뉴에서 실제 채팅 없이 테스트할 수 있습니다. 실제 방송에서는 직접 확인한 뒤 정해진 사무실 동작만 표시합니다. 채팅, 음성 및 명령을 보내지 않습니다.

### Optional room likes, gifts and reviewed captions

The explicitly configured read-only `/danmu` bridge may add `type: "like"` with a canonical `ax-like-` ID followed by 5–12 digits, the common numeric sequence and timestamp, the fixed source `webcast_mate_ax`, and an anonymous 12-character alias hash. Like and gift events never project their payload text, sender, gifts, counts or amounts. The visible effect is fixed per language. Unsupported event types, room transitions and baseline/replayed events do not respond.

For a prepared answer only, a `type: "danmu"` item may include an optional `replyText` string, maximum 49 UTF-16 units (omit the field when no answer is available). Empty, over-limit, risk-tagged, private, instruction-like, linked, medical/financial advice, and prize-draw content is dropped as-is rather than rewritten. Sticker/emoji characters count toward the same limit. A lexical filter is only a guardrail, not a guarantee of platform compliance.

Valid short answers appear privately. The independent caption path requires **both** the default-off “Allow individual public answer review” setting and owner confirmation for **each** exact line. Configure and arm the normal room first, then open **Live Capture → Office reactions** for the current 20-second review. Confirmation grants only a seven-second bubble above the anonymous owner in the capture, never platform chat or audio. No raw question, identifying information, or control is serialized to the capture. A pause, takeover, lost lease, stale data or transport loss clears the answer without replay. The separately configured companion remains the manual preview/voice and approval surface; this bridge reader does not synthesize speech, call a model, or submit replies.

### QQ Music lyric boundaries

A playing track with `lyricsCurrentLine: null` intentionally displays the track but no lyric animation. Playback metadata does not contain the current lyric. If you want to verify the local bridge, manually open QQ Music's lyrics view or desktop lyric window, and wait for a fresh bridge observation. A lyric window may still not expose the current highlighted line through macOS Accessibility. No file inspection, music control, account lookup, generated lyrics or external lyric lookup is used. Legal safe lines are shortened only after checking the complete bounded input; the public view never gets setup help, private metadata or an old line from a disconnected transport.
