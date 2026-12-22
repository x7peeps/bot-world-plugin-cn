# QQ 音乐只读跟随 · Read-only QQ Music · QQ 뮤직 읽기 전용

- 在 Orca 的 Bot World 设置中手动启用可选桥接，并填写自有的环回 `/nowplaying` 地址。默认不读文件、不访问桥接、不启动或控制 QQ。地址与响应格式见[可选本机联动](local-live-integrations.md#qq-music--qq-音乐--qq-뮤직)。
- 正在播放时，可显示安全歌名、艺人与最多 40 字的当前行。歌词会在唱片机上向上飘并淡出；新行会替代旧行，最多保留一个短尾影。同一行每 4.2 秒至多重复一次，不随轮询跳动；减弱动态时静态显示当前行。暂停、切歌、无词、断连、过期就清旧，不下载、不推测、不读完整歌词。
- 普通办公室、主直播窗和独立采集一致。启用后启动采集会显示同一公开投影；关闭桥接即回到空状态。音频、QQ 音量以及 QQ 播放完全由使用者自行控制。观众点歌只在额外启用的私有测试控台作为建议，不会选歌或播放。
- The bridge is off by default. It returns read-only metadata, never audio. Enabling it can show a sanitized title, artist and optional single lyric line in capture. No lyric is inferred when the source has none. / 기본 꺼짐인 읽기 전용 브리지입니다. 켜면 캡처에 제목, 아티스트, 현재 가사 한 줄을 표시할 수 있습니다. 가사가 없으면 추측하지 않습니다.
