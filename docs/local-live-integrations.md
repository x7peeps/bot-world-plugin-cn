# 可选本机联动 / Optional local integrations / 선택형 로컬 연동

Nothing is linked on install. Integration switches are off and addresses are empty. No data is migrated from an older operator setup, and the plugin does not search for credentials, media, files, applications or ports.

## Local test companion · 本机直播伴随服务

1. In **Orca → Settings → Plugins → Bot World**, enter the HTTP address of a service you operate: `http://127.0.0.1:PORT`. The worker uses only the service’s fixed `/api/botworld/v1` routes. No hostname, other IP, embedded credential, query, redirects or alternative local-file source are accepted.
2. In Bot World, open **Live capture → Open the private chat/reply console → Test preview → Optional: Set local test service credential**. Enter the service’s credential and click **Save securely**. The value is sent to Orca’s `secrets.set`, not `settings.set` or a capture endpoint. It is never read back to the interface. **Remove credential** clears it and discards the old test session. No OS keyring or permission means the service remains unavailable.
3. Enable **Local live companion** in Orca settings, then explicitly click the private preview check. It requires verified preview-only mode, no outbound platform messages, no recording, and no takeover. It can read test data, require two separate clicks for a short test reply or a supported test moderation record, and optionally validate a confirmed short preset WAV through the same authenticated service. It never publishes on a platform, enables or plays audio, enters live mode, exports or edits actual audience history, invokes shell/tools, or reads real viewer content. Close or disable it when done.

中文：先在 Orca 插件设置填写自己的环回地址；到私有测试控台用系统加密存储保存凭据，再启用并手动检查。不要把凭据填进 URL 或普通设置。没有系统安全存储就不接入。它仍只是测试连接，不向直播平台发言。

한국어: Orca 플러그인 설정에 본인의 루프백 주소를 입력한 뒤 비공개 콘솔에서 자격 증명을 암호화해 저장하세요. 사용을 켜고 직접 테스트를 확인합니다. URL에 자격 증명을 넣지 마세요. 안전한 저장소가 없으면 연결하지 않습니다.

## QQ Music · QQ 音乐 · QQ 뮤직

Enter your own HTTP `http://127.0.0.1:PORT/nowplaying` endpoint and enable the QQ bridge in Orca settings. The bridge must return at most 4 KiB of UTF-8 JSON. Bot World sends only a GET about every two seconds while displayed; no auth header, discovery, redirects or playback commands. It shows a validated title and artist, plus one optional current lyric line (40 characters maximum), and drops old data on pause, disconnect, switch or after ten seconds without a fresh timestamp. If you enable this bridge and start capture, its text can appear in the capture window; confirm your permissions before showing it publicly. Turn the bridge off to omit those details from all views.

Schema: `{ "ok": true, "source": "ax", "playing": true, "updatedAt": "<ISO-8601 with timezone>", "title": "<current track>", "artist": "<artist or empty>", "lyricsCurrentLine": null, "reason": null }`. Use `playing:false` and `reason:"qqmusic_paused"` for pause, or `reason:"qqmusic_not_running"` for exit. An absent/invalid lyric stays absent. The plugin neither starts nor controls QQ, nor reads music or uploads text.

中文：只使用你提供的只读环回桥接。需要在直播画面显示歌名或单行歌词时才启用，暂停/离开即清掉旧词。한국어: 읽기 전용 브리지 주소를 직접 제공한 경우에만 곡과 가사를 표시하며, 일시 정지나 연결 해제 시 이전 내용을 지웁니다.

## Optional TokenTracker usage board

In Orca’s Bot World settings, **Show token usage board** adds the sign left of the tree, even without a connection. To show usage, separately enable **TokenTracker read-only bridge** and enter your own `http://127.0.0.1:PORT/usage` URL. Both switches default to off and the address is blank. The plugin has no file or upstream-account fallback. It issues a bounded JSON-only GET at most once every 45 seconds while shown and in use. There is no discovery, redirect, request credential, write operation, service start or external request.

The expected response is `{ok,source:"TokenTracker",date:"YYYY-MM-DD",dataThrough:"YYYY-MM-DD",timezone:"Area/City",updatedAt:"ISO8601",reason:null,today:{tokens},total:{tokens,costUsd?}}`. A real zero appears as zero; absent, invalid, disconnected or new-local-day data does not become a zero. An older coverage date or a reading older than ten minutes is dimmed. Total USD is shown only when provided. The board and capture receive bounded daily and total values, the optional USD total and timestamps; no project, model, task, accounts or conversation details enter the scene. Enabling it before starting capture intentionally shares these aggregates on the office canvas.

Drag the board by its brass grip or body on the ordinary map or in the operator’s Live Mode. Nearby marked floor positions snap into place; an invalid drop keeps the old position. Click the small curved-arrow corner to reset. The position persists locally. The independent capture source mirrors only the last saved point, with no grip, reset control or pointer/keyboard interaction.
