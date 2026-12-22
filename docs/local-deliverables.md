# 办公室产物 · Office deliverables · 사무실 산출물

**花瓣群桌 / Petal office / 꽃잎 사무실**
在实时办公室面板或 `.botworld` 编辑器里，点击同事斜上方的文件夹，或用 Tab、Enter 打开。列表最多 12 件。窗口很窄或角色拥挤时，图标会避开人和气泡，必要时暂不显示。隐藏模式、离线、演示、回放、延时和抠像不会显示产物。
In the live office panel or `.botworld` editor, click the folder beside a coworker’s head or use Tab and Enter. Up to 12 items appear. The button yields to characters and speech in crowded or narrow views. Deliverables are hidden when redacted, disconnected, in demo, replay, timelapse or broadcast.
실시간 사무실 패널 또는 `.botworld` 편집기에서 동료의 머리 옆 파일 아이콘을 클릭하거나 Tab과 Enter를 누르세요. 최대 12개가 표시됩니다. 좁거나 혼잡한 화면에서는 캐릭터와 말풍선을 가리지 않도록 버튼이 숨겨질 수 있습니다. 정보 숨김, 오프라인, 데모, 다시 보기, 타임랩스, 방송 모드에서는 나타나지 않습니다.

**What counts as a delivery.** Only a numbered local Orca bot home with an exact, unique bot ID and name in the local roster and its own `bot.json`. Place regular files directly in `deliveries/`, `deliverables/`, `学习交付区/`, `输出/`, or `artifacts/` inside that bot home. An Orca workspace, chat attachment, remote host or same-looking name is not a substitute. No scans of general projects or chats, no nested directories, symbolic links, hidden files, or common credential names and extensions. Only place files you intend to show in the office; name filtering is not a content classifier. A valid delivery folder can be empty. When the identity or file changes, reopen the list.

**Preview limits.** In-office preview supports PNG/JPEG/WebP/GIF, browser-supported MP4/WebM/MOV, UTF-8 text, plain Markdown headings/lists/code and PDF canvas pages. Markdown is inert text, external images and links are not loaded. PDF.js 6.5.438 is an offline Apache-2.0 component ([notice](../shared/vendor/pdfjs/README.md)); no scripting, XFA or clickable annotations. Encrypted, unsupported, unusually large or failed formats show file information, without external navigation. Text cap: 512 KiB; images and PDF: 8 MiB; videos: 16 MiB; PDF: up to 120 pages. Byte chunks carry no local path, at most 120 KiB raw. No filenames or contents are added to timeline, exports, or logs.

**Native acceptance.** This feature was developed using temporary synthetic bot homes and the real renderer in local Chromium. The browser uses an equivalent production CSP, but native Orca frame enforcement, IPC and codecs must be exercised in a separate candidate-host acceptance. Do not load over the installed release for this check.
