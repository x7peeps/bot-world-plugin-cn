# Changelog

本文件记录 Bot World 中文版（`bot-world-cn`）的用户可见变化。版本号与 `orca-plugin.json` 保持一致。

## 1.7.36 — 原版区域标识 · Original office labels · 기존 구역 표식

- 撤下1.7.35新增十五块区域牌及其设置，恢复主人桌、门、自动化看板原标识；普通办公室保持私有团队区、主人漫游原提示。直播、独立采集不显示私有团队区名，也不恢复摄影大标题。
- Preserve approved silent delivery media, real doorway guest recency, saved layout and stable capture URL; no other features change.
- 기존 표식을 복원하며 새 구역 안내판과 라이브의 비공개 팀 구역 이름을 제거합니다. [Release](docs/releases/1.7.36.md)

## 1.7.35 — 访客进退 · Actual doorway visits · 방문객 출입

- 访客从真实门阈进出，沿保存布局的安全通路及树下互不重叠的站位集合；近期互动 TTL 90/120 秒，180 秒退休上限，缺真实离场源不冒充在线人数，停播撤权即时清。
- 实际办公室区域统一较小三语标签，随摆放/库存，普通、直播、独立采集一致；不暴露私有自定义区域。
- 可信本地登记 v3 支持已批准的同尺寸图片、静音原始帧序列、文档封面。五秒可见后浮升淡出；仅当前获准的不透明引用可取有界像素，媒体不进 scene JSON，无文件扫描、音频、外网、路径、凭据或采集链接变化。旧登记继续兼容，未接 v3 时降级原类型图标。 [Release](docs/releases/1.7.35.md)

## 1.7.34 — 直播布局保护 · Live layout protection · 라이브 배치 보호

- 当前已选择的直播摆放及库存不会被旧版编辑器、其他文档、未同步的普通办公室或竞争写入重置。真实本地落位自动落盘；普通编辑仓库可立即保存，并在选择同主题文档后明确从当前直播恢复。
- 仓库快捷选择圣诞树；选择后收回、库存再拖出、撤销与合法路线全部使用原有注册表。
- Bot 详情及工具栏仓库使用同一合法已解锁装备、角色赠礼及显示状态；桌面摆件在普通、直播和只读采集均使用实际闭合外观。
- 已授权的摄影相册图片等比例居中铺满 LED，保持五秒轮播、暂停、撤权和原采集链接。 [Release](docs/releases/1.7.34.md)

## 1.7.33 — 访客集合 · Guest gathering · 방문객 모임

- 访客进入办公室后按当前圣诞树位置在合法空地集合，默认静候。树移走或收回时集合位跟随或安全回落到入口附近；没有常驻自动漫游。
- 已获明确公开显示授权且可信来源声明的安全昵称采用原文；仅提供昵称哈希的来源可显示当前公开字段，但不作为真实本人身份。缺名使用本场序号，不显示哈希代号，名字放大并优先避让气泡及角色。
- 只有可信、稳定本人明确的短走指令，才使该虚拟访客短走十八秒并归位；其他访客及主人不受影响。保留原已批准的定向设施动作、授权和固定采集链接。
- 获准的真实公开弹幕在对应访客头顶短显，弱身份改用标明「弹幕」的单事件临时形象，不冒认本人。移除无事件的随机地图提示和虚构闲谈文字，保留真实互动与状态问答。
- 兼容可信桥的旧字符串和新版非聚合每事件点赞增量对象；匿名单次真实增量可展示，弱身份多事件不合计为某人连赞，不扩大语音类别授权。 [Release](docs/releases/1.7.33.md)

## 1.7.32 — 角色图恢复 · Sprite recovery · 캐릭터 이미지 복구

- 修复本地内置角色图一次暂时加载失败后永远不重试的情况；同角色已解码姿势优先、不可用时使用小型中性像素占位而非大方块。
- Bounded local-only retry with one wake timer; no new permissions or external asset requests. Saved layouts, approved album, capture URL and live interaction remain unchanged. [Release](docs/releases/1.7.32.md)

## 1.7.31 — 自由摆放补充 · Freestanding décor · 독립 장식 배치

- 两张咖啡圆桌、健身收纳筒、圣诞树进入现有库存注册。真实空地1px摆放/收回/撤销，原地物理占地释放，普通与直播/独立采集保留选定办公室布局。
- 大型私有状态包先保留当前批准相册的实际JPEG，必要时可信操作窗只读取当前批准图，不再停在载入中。
- Original asset contours, measured foot contacts and shared route geometry; the moved or returned tree changes actual virtual visits, guest gathering and festive gift anchors. No new external permissions or capture key. [Release](docs/releases/1.7.31.md)

## 1.7.30 — 摄影相册 · Approved photo album · 승인 사진 앨범

- 授权本地横屏照片经私有只读预览缓存，在原可移动三拼 LED 上五秒洗牌、无连续重复；支持暂停当前照片与原布景，断线或撤销安全待机。
- Same capture capability and office geometry; only a bounded, metadata-free current JPEG is fetched over the existing read-only loopback. No NAS scan or raw photo access in the plugin. Optional macOS user-session producer and explicit settings.
- 신뢰하는 방송 프로세스의 숫자 및 불투명 세대 호환, 이전 이벤트 재생 방지, 추가 가상 주인 실제 상태 질문. [Release](docs/releases/1.7.30.md)

## 1.7.29 — 自动感谢与虚拟互动 · Authorized thanks & avatars · 자동 감사 및 가상 상호작용

- 已有直播授权时合并真实进房、点赞、礼物、文字、关注与分享；需可信稳定身份才做本人动作和精确连赞。仅已批准的安全昵称/短答，无平台发言和现实命令。
- 主人虚拟角色根据真实位置、手动/长睡优先及可达路线回复和移动。已批准真实语句在选定普通办公室、直播画面、独立采集中可见。
- 私有本机口播统一WAV增益、限幅及音量，扩展Dalu词表需明确同音色证明；同一房间实名整句私有内存缓存受授权、冷却及身份/音色约束。
- 授权交付产物最多4张分组浮出+N，真正批准图片或视频静音封面，缺图用类型；摄影区标记及直播文字可读性。报告板、稳定采集链接、布局、既有隐私约束保留。 [说明](docs/releases/1.7.29.md)

## 1.7.28 — 2026-12-24
- Same-link background live mode from a configured, verified room and persisted running capture; separate new-viewer welcome, automatic guest visuals and exclusive enabled macOS local playback without a mounted office pane. No capture audio, no platform action.

- 中文：可信公开原话与汇报原文、当前和真实下一句歌词、匿名访客与稳定身份 A/B 投票、授权本地商品清单。无源不编造，不擅自公开私聊或凭据。
- English: Exact approved public originals, readable current and next lyrics, anonymous visitors and stable-identity polling, and approved local catalog. No fake source data.
- 한국어: 승인 공개 원문, 두 줄 가사, 익명 손님과 투표, 승인된 로컬 상품 목록. 데이터가 없으면 표시하지 않습니다.

## 1.7.27 — 直播自动互动与真实传递 · Live reaction entry · 라이브 반응 복구

- 可信直播模式入口自动恢复已配置的匿名互动、同一选定办公室采集和本机语音；持久暂停、固定链接、真实房间欢迎去重及公开访客许可保留。
- 点名固定招呼、点赞事件聚合彩蛋、主人快捷动作及只统计本机回应的反馈；不执行弹幕、不自动发平台消息。
- 当前子助理类型状态可见，真实消息/子助理传递飞行动效保留 9 秒；已批准公开的报告延长到 8–15 秒，可信登记桥缺失时不会虚构数据。 [说明](docs/releases/1.7.27.md)

## 1.7.26 — 摆放同步与采集位置恢复 · Saved live office · 저장한 라이브 사무실

- 同一办公室保存后的看板、电影牌、摄影棚、设施及收回库存跟随普通/直播/只读采集；不在切模式或短暂断线时改回默认。
- 采集恢复前读取最后明确选择的办公室布局；只写本插件匿名布局坐标，不保存文档标识、私聊、凭据或语音授权。重新选择另一办公室使用原固定链接，不自动混用不同工作区。
- 普通办公室和库存物件按整数设计像素精确落点，不再强制吸附八像素格；碰撞、边界、门和通行校验保留。
- 采集控件收在可信操作窗，原授权、语音、公开访客、媒体、仓库与安全链接规则均保留。 [说明](docs/releases/1.7.26.md)

## 1.7.25 — 仓库直拖、精简直播菜单与摄影棚修复 · Direct stockroom & studio repair · 보관함 바로 배치 및 촬영장 수정

- 顶部原工具栏小仓库图标打开库存；拖卡即放，不需先部署。现有物件普通办公室可直接拖，点选才出现收回。撤销、单件复位、上次备份在收起式仓库内。
- 直播模式采用原工具栏同规格图标与小状态点；默认仅进入/退出、采集开停/复制、必要本场互动和访客许可，分辨率、预演、语音细项及其他可选设置折叠。保留逐场公开授权、既有持久语音授权及安全离线状态。
- 实际空地可摆放，取消宽通道及空置旧家具位置的历史禁放；防实体碰撞、越界、堵门及切断真实访问路径。
- 修复摄影棚原地毯纹理和金边接缝；LED、灯、相机及展架分别按实体轮廓遮挡，不再用整块摄影区矩形切掉人物。背景和展品授权逻辑、已保存位置、采集固定链接不改。 [完整说明](docs/releases/1.7.25.md)

## 1.7.24 — 直播空间、统一设置与物件库存 · Integrated Live Office · 통합 라이브 사무실

- 按选定参考修正全景 LED 棚的比例、暖色软光和相机；成果展板融入办公室而非侧栏，访客步道及名字统一风格。保留已有背景编辑、轮播、三席及展品。
- 单一私有直播模式入口；逐场公开授权与整条昵称/弹幕过滤。删除常驻头顶状态文字，保留名称、等级及气泡。
- 普通可编辑办公室的看板/海报/成果展板/展示架/白板可收回、放置、拖拽、复位、撤销与恢复上次备份。采集无控件，稳定链接不变。 [完整说明](docs/releases/1.7.24.md)

## 1.7.23 — 全景 LED 摄影棚 · Editable LED studio · 편집 가능한 LED 스튜디오

- 中文：现有可拖摄影棚换为三拼 LED 背景屏、双摄影灯与装饰相机。四套原创全景可和最多四张授权本地 PNG/JPEG/WebP 静态背景混合排序轮播；默认 45 秒，允许 10–300 秒、固定、暂停及恢复默认。保留三席来访、照片、展品图卡及摆放。减少动效时静态换景；独立采集只收批准的小像素图，不读取拍摄设备或原始文件，保留采集链接。
- English: Upgrades the movable photo studio to three-panel LED scenery, twin lights and a decorative camera. Combine and order four original panoramic paintings and up to four approved local PNG/JPEG/WebP stills; rotate every 45 seconds by default, set 10–300 s, fix, pause or restore the preset. Visits, gallery, exhibit cards and layout are preserved. Capture receives only approved bounded display pixels; no device access or original file transfer, and the capture link is unchanged.
- 한국어: 이동식 촬영 스튜디오에 3분할 LED 화면, 조명 두 개, 장식 카메라를 추가했습니다. 창작 파노라마 네 장과 승인된 로컬 정지 이미지(PNG/JPEG/WebP) 네 장까지 선택·정렬하여 순환합니다. 기본 45초, 10–300초 설정, 고정, 일시 정지, 기본 복원 지원. 방문객 세 자리, 사진, 전시품 카드와 배치를 유지합니다. 캡처는 승인된 작은 픽셀만 받으며 실제 장치나 원본 파일에 접근하지 않습니다.

- 修复窄屏预览裁切 / Fit narrow preview without clipping / 좁은 화면 잘림 수정.

## 1.7.22 — 办公室连接修复 · Office connection fix · 사무실 연결 수정

- 主人从桌面聊天窗向 bot 发送消息后，办公室可再次显示皇冠交谈动效。仅匹配已接受的桌面发送回执，不读取聊天正文。
- Desktop sends can trigger the crown again without reading message content.
- 데스크톱에서 보낸 메시지의 본문을 읽지 않고 왕관 효과를 다시 표시합니다.
- 修复编辑页与侧栏启动、刷新时因可选字段值未定义导致整份快照被拒收的问题。编辑页加载文档后即订阅状态，首包失败后仍可接收后续更新。
- The sidebar and editor now receive JSON-safe snapshots. The editor can recover on a later update if its first request fails.
- 사이드바와 편집기의 스냅샷 형식을 수정했습니다. 편집기는 첫 요청 실패 후에도 다음 업데이트를 받을 수 있습니다.

## 1.7.21 — 直播访客与同步动效 · Stream guests and sync signals · 방송 방문객과 동기화 효과

- 直播访客默认关闭。本场开启后，直播画面和独立采集可显示访客的公开昵称与头顶弹幕气泡，随时可一键清场。Bot 之间发生真实同步时，纸飞机或信封会在匿名工位之间飞行 5 秒，不显示消息内容。
- Stream guests are off by default. When enabled for this session, Live Mode and separate capture can show public nicknames and chat bubbles above guests. Clear guests with one click. A real bot sync triggers a five-second paper plane or envelope animation between anonymous slots without showing message content.
- 방송 방문객은 기본적으로 꺼져 있습니다. 이번 방송에서 켜면 라이브 모드와 별도 캡처에서 방문객 머리 위에 공개 닉네임과 채팅 말풍선이 표시될 수 있습니다. 한 번 누르면 방문객이 모두 사라집니다. 봇이 실제로 동기화할 때 익명 자리 사이에 종이비행기나 봉투가 5초 동안 날아가며 메시지 내용은 표시되지 않습니다.

## 1.7.20 — 直播工作状态与成果展板 · Public office activity · 공개 작업 상태

- 匿名工作状态、公开气泡和可选常驻成果展板。操作窗点击「开启成果展板」后，会持续展示最近已审公开成果，默认三条。

- Anonymous work status, public speech and an optional persistent board. Select “Show delivery board” on the operator toolbar to include recent approved public work. The default is three items.

- 익명 작업 상태와 공개 말풍선을 표시합니다. 조작 창에서 “성과판 켜기”를 누르면 최근 공개 승인된 성과가 계속 나타납니다. 기본값은 3개입니다.

## 1.7.19 — 直播摄影棚 · Photo Studio · 촬영 스튜디오

- 中文：原有摄影区改成三脚架相机面对背景板的可移动像素摄影棚。四组原创离线像素背景每45秒柔和换景，可固定或暂停；减少动态效果时不做淡入动画。保留现有照片授权、三席来访、到场展品卡和合法拖放。普通、直播与只读采集共享背景，用不上真实相机、视频或录屏。
- English: Upgrades the existing movable photo corner with a decorative tripod camera facing four original offline backdrops, rotating every 45 seconds with an optional fixed or held scene. Approved prints, up to three idle visitors, arrival-only exhibit cards and the legal layout are preserved. No camera device, video or recording access.
- 한국어: 기존 이동식 사진 전시대가 장식용 삼각대 카메라와 45초마다 바뀌는 네 가지 로컬 배경을 갖춘 픽셀 촬영 스튜디오가 되었습니다. 배경을 고정하거나 멈출 수 있으며 승인된 사진, 방문객 세 자리, 도착 후 전시품 카드 및 배치 설정은 유지됩니다. 실제 카메라, 동영상 및 녹화를 사용하지 않습니다.

## 1.7.18 — 私有直播状态入口 · Private live status · 비공개 방송 상태

- 中文：原工具栏的直播采集按钮改为「直播互动 / 语音」状态入口，指明采集归属、本场确认、真实点击解锁或等待新事件，显示最近一次本机播报结果与失败原因。独立采集仍只出画面，不公开操作或声音。
- English: The existing private toolbar button shows live interaction, capture ownership, live confirmation, browser audio unlock and the most recent local playback outcome. Dedicated capture remains picture-only.
- 한국어: 기존 비공개 도구 모음 버튼에서 방송 반응, 캡처 권한, 방송 확인, 오디오 잠금 해제 및 최근 로컬 재생 결과를 보여 줍니다. 전용 캡처는 화면만 제공합니다.

## 1.7.17 — 办公室摆放 · Office arrangement · 사무실 배치

- 中文：在可编辑的初创办公室，十三件物件和设施可拖放、微调、撤销和复位。占地、座位与走位同源；固定墙门、工位、水槽和季节布景不移动。
- English: Snapped placement and undo for thirteen objects or facilities in editable Startup Offices. The document owns the saved layout; live mode and capture never expose the editor.
- 한국어: 편집 가능한 스타트업 사무실에서 열세 개의 물건과 시설을 배치하고 취소 또는 초기화할 수 있습니다. 전용 캡처에는 편집 UI가 나오지 않습니다.

## 1.7.16 — 产物队列同步 · Delivery queue synchronization · 결과물 대기열 동기화

- 中文：普通办公室会立即收到下一张产物卡或到期清空的状态；独立采集先读取，也不会吞掉这次更新。不重播历史，不提高桥轮询频率。
- English: Tell the ordinary office immediately when a queued card becomes active or clears, including when the independent capture reads first. No history replay or increase in bridge polling.
- 한국어: 다음 결과물 카드가 표시되거나 만료되면 일반 오피스에 즉시 알립니다. 독립 캡처가 먼저 읽어도 이전 카드를 다시 재생하거나 브리지를 더 자주 조회하지 않습니다.

## 1.7.15 — 摄影展区与本地展品 · Photo corner and local exhibits · 사진 전시와 로컬 전시품

- 中文：原柜体处新增摄影展台。在可编辑办公室可移动和复位，普通、直播与采集共用经验证的布局和走位；只有空闲同事实际到位时才展示图卡。创作工坊可导入一张授权照片、三件本地展品，或关闭自动到访。文字不超过 49 字，不推送任何平台商品。
- English: Adds a movable photo corner, up to three eligible idle coworkers and arriving-visitor exhibit cards. Creator Studio accepts one approved photograph and three local exhibit entries. No camera, recording, external catalog, product listing, or platform action.
- 한국어: 이동 가능한 사진 전시대에 동료 최대 세 명이 쉴 때 방문합니다. 승인된 사진 한 장과 전시품 세 개를 창작 스튜디오에서 설정할 수 있습니다. 카메라, 녹화, 플랫폼 상품 등록은 사용하지 않습니다.

## 1.7.14 — 稳稳夹住 · Rhythm Studio · 리듬 스튜디오

- 中文：普通办公室新增五关本机节拍练习。鼠标、触控、Space 或 J 都可按住／松开；失焦自动暂停，手动继续。真人档案和明确标记的 Bot 自动演示分榜。默认静音，不进入独立采集，也不改链接或语音授权。
- English: Adds five private rhythm charts, local practice profiles, a separate bot demonstration board and optional procedural audio. Losing focus pauses immediately; the dedicated capture player is unchanged.
- 한국어: 일반 오피스에서 다섯 리듬 레벨과 로컬 연습 순위를 즐길 수 있습니다. 자동 봇 시범은 별도이며 포커스를 잃으면 일시 정지합니다. 전용 캡처 및 채널 권한에는 변화가 없습니다.

## 1.7.13 — 纯图电影灯箱 · Image-only lightboxes · 이미지 전용 영화 안내판

- 放大两块灯箱的图片区（面积约 +29%），不裁切或拉伸已导入的图。普通办公室、直播与独立采集不再叠加海报标题；空位为无字图框。
- Existing approved imports, slot locations, restore defaults, visibility, and read-only capture links stay unchanged. The optional private label may be blank and never enters the public scene.
- 저장된 사진, 위치, 복원 기본값과 읽기 전용 캡처 링크는 그대로 유지됩니다. 선택 사항인 비공개 라벨을 화면에 표시하지 않습니다.

- 修复私有采集链接设置未挂载。没有纪录时直接展示「保留旧采集链接」与两步确认的新建选项；已有地址、已存运行意图与 1440p 等档位不变。

## 1.7.12 — 稳定采集链接 · Stable capture link · 고정 캡처 링크

- 明确开启后可保持原采集链接；正常重启只恢复本机匿名采集，不自动开播或恢复语音。停止遮黑，直到主人再次启动。
- The existing capture page reconnects in place to the same valid link, without replaying old interaction. Link reset revokes the previous capability.
- 유효한 캡처 링크로 동일한 페이지에서 다시 연결합니다. 예전 상호작용을 재생하지 않으며, 링크 초기화 시 이전 링크가 폐기됩니다.

## 1.7.11 — 采集分辨率 · Capture link resolution · 캡처 링크 해상도

- 新采集链接支持四档 16:9 分辨率：720p、900p、1080p、1440p。旧链接仍用 1080p，修改偏好不动当前直播源。
- The chosen resolution sets the actual canvas pixel size independently of DPR. The display fits without cropping; capture stays read-only.
- 새 링크에 선택한 해상도가 실제 픽셀 크기에 반영됩니다. 기존 링크와 방송 중인 소스는 변경되지 않습니다.

## 1.7.10 — 主人语音授权 · Saved owner voice consent · 소유자 음성 승인

- 首次明确保存私有默认授权后，在同一配置的新确认直播中恢复指定语音类目。配置改动或断流不能代替新的授权。
- Stop for this broadcast survives refresh and rebind. A real local gesture may still be required by the browser before audio can play.
- 이번 방송 중지는 새로고침 후에도 유지합니다. 음성은 유효한 저장 승인과 실제 방송 확인이 있어야 다시 시작됩니다.

## 1.7.9 — 电影灯箱本机换图与独立拖放 · Local posters and independent lightbox positions · 로컬 포스터와 개별 위치

- 两块灯箱可分别导入获准公开展示的本机静态图片、修改短标题、隐藏或恢复默认图。原图、文件名和元数据不会进直播画面或公开包。
- Place or reset either board in the editable Startup Office file. The saved location and approved picture follow the stable left/right board roles; separate capture has no editing controls.
- 두 영화 안내판의 위치와 포스터를 각각 설정할 수 있습니다. 승인된 현지 포스터가 없으면 대기 상태를 표시합니다.

## 1.7.8 — 版本牌与岗位名 · Release board and role labels · 버전 안내판과 직무 이름

- 初创办公室版本牌可在可编辑的办公室文件中拖动、回弹、复位并保存位置。直播与采集只显示最终位置和累计摘要，不含编辑控件。
- Recognized AI roles use approved short names. Unknown roles stay blank instead of showing coworker numbers; levels do not change.
- 편집 가능한 사무실에서는 버전 안내판을 움직일 수 있습니다. 캡처는 편집 기능 없이 저장 위치와 승인된 AI 직무 이름만 표시합니다.

## 1.7.7 — 直播报告接力 · Live report briefs · 라이브 보고서 브리핑

- 直播只自动展开明确获准公开的新登记报告摘要，一次一张，位置让开字幕、头顶名牌或气泡。
- Late, private or unapproved report copy never enters the capture. The normal office keeps its small delivery card.
- 명시적으로 공개 승인을 받은 요약만 라이브에서 한 장씩 표시합니다. 평소 사무실에는 작은 전달물 카드만 표시합니다.

## 1.7.6 — 已登记产物浮卡 · Registered delivery cards · 등록된 전달물 카드

- 新登记交付可在同事头顶显示短暂浮卡。登记桥须显式配置，默认不读取；仅明确获准的类型或像素缩略图可进入匿名直播采集。
- Live Mode shows keyboard and pointer tooltips again after the toolbar moves into the live view. Hints stay off the capture.
- 등록된 전달물 카드는 잠시 표시되며 브리지는 기본으로 꺼져 있습니다. 라이브 도구 설명은 캡처에 나오지 않습니다.

## 1.7.5 — 电影灯箱 · Cinema lightboxes · 영화 안내판

- 初创办公室左下角新增两块原创竖版灯箱：个人海报占位与原创放映示意。设置可关；未接电影榜，不使用个人图片或现成海报。
- Two original portrait props appear in the office and its capture. There is no chart feed, media playback or external request.
- 사무실과 캡처에 창작 안내판 두 개를 표시합니다. 순위 정보, 영상 재생 및 외부 요청은 없습니다.

## 1.7.4 — 项目版本牌 · Project release board · 프로젝트 버전 안내판

- 初创办公室新增静态版本牌：运行版本、目录确认状态和随包更新摘要。普通、直播和独立采集用同一块牌；在插件设置中可关。
- The same read-only board appears in the office, Live Mode and separate capture. Unknown catalog status is explicit; no online check or added permissions.
- 사무실, 라이브 모드와 별도 캡처에 같은 읽기 전용 안내판을 표시합니다. 미확인 카탈로그 상태는 그대로 표시합니다.

- 恢复匿名直播名牌与等级并列：仅使用本地化的「同事 1」等编号，不公开真实名称或经验值。 / Anonymous capture now adds numbered coworker names next to existing levels. / 별도 캡처에서는 기존 레벨과 익명 동료 번호를 함께 표시합니다.

## 1.7.3 — 参谋小动作 · Quiet advisor gestures · 관찰자 동작

- 主人可为正在播的房间指定一位在场同事，空闲时偶尔在原地看牌、思考或伸懒腰。真实的进房、点赞或礼物只触发低频的像素动作。读不到真实直播状态、同事开始工作或暂停时立即让位。 / A coworker designated by the owner can make quiet desk gestures and acknowledge fresh, verified entries, likes and gifts with motion only. Work, pauses and loss of the live connection take priority. / 소유자가 지정한 동료가 쉴 때 작은 동작을 하며 실제 입장, 좋아요, 선물에 동작으로만 반응합니다. 업무, 일시 중지, 연결 끊김이 우선합니다.

## 1.7.2 — 地图等级徽标 · Office map level tags · 사무실 레벨 표시

- 普通办公室、直播模式与独立采集的同事名牌可显示 `Lv.n`；初始一级，可在插件设置关闭。采集没有精确经验值、称号、统计或私聊；原升级气泡不变。 / Coworker name tags can show `Lv.n` in the office, Live Mode and separate capture. New coworkers start at level one. The tags are optional; level-up bubbles are unchanged. / 사무실, 라이브 모드 및 별도 캡처의 동료 이름표에 레벨이 표시됩니다. 새 동료는 1레벨로 시작하며 설정에서 끌 수 있습니다. 레벨업 말풍선은 그대로 유지됩니다.

## 1.7.1 — 主人空闲漫步 · Owner idle stroll · 오너의 산책

- 初创办公室主人十分钟无操作可安静短走，长躺、手动操作与减少动态效果优先。直播界面与独立画面共用同一主人姿态。 / The Startup Office owner can take a silent stroll after ten minutes without input. Sofa rest, manual control and reduced motion take precedence; Live Mode and capture share the same pose. / 10분 동안 조작하지 않으면 스타트업 오피스 오너가 조용히 잠깐 산책합니다. 소파 휴식, 수동 조작 및 동작 줄이기가 우선이며 라이브 화면과 캡처는 같은 자세를 사용합니다.

## 1.7.0 — 直播切窗不断 · Visible-window live continuity · 보이는 창의 방송 유지

- 主人明确授权本场后，操作窗仍可见时切到别的应用不撤销自动互动或语音；仍须确认原采集归属和真实直播状态。隐藏、退出、暂停、接管、断流或租约失效立即回退；恢复不补播旧消息。 / A visible operator window can lose focus without revoking expressly authorized reactions or voice. Hiding, leaving, pausing, takeover, lost live signal or expiry still stops the session, with no replay. / 명시적으로 허용한 뒤 조작 창이 보이면 다른 앱으로 전환해도 반응과 음성이 유지됩니다. 창 숨김, 종료, 일시 정지, 제어권 변경, 신호 끊김 또는 기간 만료 시 중지되며 이전 이벤트는 재생하지 않습니다.

## 1.6.10 — 匿名进房欢迎 · Anonymous room welcomes · 익명 입장 인사

- 匿名进房事件合并为主人挥手和固定欢迎语，15 秒内最多一次；不报昵称或人数，不发弹幕、不出声。确认开启本场互动后默认显示于独立采集，可关闭。 / Anonymous arrivals trigger a fixed welcome and wave at most once every 15 seconds, with no names, counts, posts or voice; they can appear in the separate capture after the room is confirmed, and can be turned off. / 익명 입장을 합쳐 15초에 한 번만 고정 환영 문구와 손인사를 표시합니다. 이름, 인원수, 채팅 전송과 음성은 없으며 방송 확인 후 별도 캡처에 표시되며 끌 수 있습니다.
- 直播采集菜单新增主人固定动作快捷选项和同事安全台词。只显示固定台词和无身份动作，不发送消息或播放语音。 / The capture menu can show manual stock gestures and a coworker’s preset line without a chat bridge. It never sends or plays anything. / 캡처 메뉴에서 브리지 없이 정해진 동작과 동료의 고정 문구를 표시합니다. 채팅이나 음성은 전송하지 않습니다.
- 私有菜单的「欢迎进房（测试）」无需桥即可静音演示，合成演示不会进入独立采集。 / The private “Welcome (test)” button works without the bridge and never enters the separate capture. / 비공개 ‘입장 환영 (테스트)’ 버튼은 브리지 없이 작동하며 별도 캡처에 표시되지 않습니다.

- Token 牌可跟随本地桥提供的累计总榜 #名次；缺失或过期则不显示。 / The token board can show a fresh all-time rank from the configured local bridge; missing or stale ranks stay hidden. / 로컬 브리지가 제공하는 최신 전체 순위만 토큰 표지에 표시합니다.

- 直播操作窗一次确认后，本场合规互动自动展示；首批旧事件不播、断流撤销，不自动播语音。 / Live Mode now supports one explicit opt-in per session for automatic safe visuals, with no backlog, no automatic speech and revocation on loss. / 이번 방송을 직접 확인하면 안전한 동작을 자동 표시하며 이전 이벤트와 자동 음성은 없고 연결이 끊기면 해제합니다.

- 直播欢迎、点赞、礼物感谢和安全问答可选用本机自动语音，须另配置兼容服务、按场选择类别并明确授权。默认静音，断线停播，不自动发弹幕。 / Optional automatic voice for welcomes, likes, gift thanks and safe answers requires a separate local gateway, category selection and per-session consent. Silent by default, revoked on loss, and never sends posts. / 입장 환영, 좋아요, 선물 감사와 안전한 답변의 자동 음성에는 별도 로컬 서비스와 방송별 항목 선택 및 승인이 필요합니다. 기본은 무음이며 연결 해제 시 중지되고 채팅을 자동 전송하지 않습니다.

## 1.6.9 — 小互动开播诊断 · Live reaction activation · 라이브 반응 켜기

- 私有菜单区分采集未就绪、其他窗口控制、演练、接管、办公室条件和桥设置，并在条件恢复后要求重新两步确认。不会更改采集归属、自动开播或发声。 / The private menu explains why reactions cannot be enabled and asks for fresh confirmation when the blocker clears. It never transfers capture control, starts a stream or plays sound. / 비공개 메뉴에서 반응을 켤 수 없는 이유를 표시하고 문제가 해소되면 다시 확인을 요청합니다. 캡처 제어 권한을 이전하거나 방송을 시작하거나 소리를 내지 않습니다.

- 直播操作窗原 Bot 对话入口补回当前 Bot 的已同步请求/回复，真正新回复可短暂显示气泡；完整会话由主人点开 Orca，私聊不进独立采集。 / The private Live Mode conversation tool shows synced requests and replies for the selected bot, with a short bubble for new replies. Full history opens in Orca and never enters separate capture. / 비공개 라이브 대화 도구에 선택한 봇의 동기화된 요청과 답변을 표시합니다. 새 답변은 짧은 말풍선으로 나오며 전체 대화는 Orca에서 열고 별도 캡처에는 표시하지 않습니다.

- 主人头像会挥手、比心、点头或感谢；合规新弹幕在字幕冷却中只给一个合并的无字动作。主人可以在私有菜单手动测试五种动作，不读取直播数据、不进独立采集、不播放语音。 / The owner avatar waves, nods, makes hearts and thanks viewers. Eligible new events merge into one wordless cue during text cooldown. Five manual previews stay local and silent, without reading the live bridge or entering separate capture. / 소유자 아바타가 손을 흔들거나 끄덕이며 하트와 감사를 표현합니다. 자막 대기 중에는 허용된 새 이벤트를 말 없는 동작 하나로 합칩니다. 다섯 가지 수동 미리 보기는 채팅을 읽지 않으며 로컬 화면에만 조용히 표시됩니다.

- 本机语音客户端默认关闭；需显式配置独立合成服务、插件自身加密凭据和逐条确认。没有自动公播、弹幕发送或 QQ 混音；真实服务仍待验收。 / The optional owner voice client defaults to off and requires a dedicated synthesis service, a plugin-owned encrypted credential and per-line confirmation. No automatic public speech, chat posts or QQ mixing; real service acceptance is pending. / 선택형 로컬 음성은 기본 꺼짐이며 전용 합성 서비스, 자체 암호화 자격 증명과 문장별 확인이 필요합니다. 자동 공개 발화, 채팅 전송 또는 QQ 믹싱은 없습니다. 실제 서비스는 별도 검증이 필요합니다.

## 1.6.8 — 点赞、礼物与审阅短答 · Likes, gifts and reviewed captions · 좋아요, 선물과 검토 자막

- 直播与普通办公室共用可选小互动：匿名点赞、固定礼物感谢与私有短答。直播私有菜单保留原 Bot 选择和对话工具。 / Optional likes, gift thanks and private short answers work in regular and Live Mode offices. The original bot picker and conversation controls remain in the private Live Mode menu. / 일반 사무실과 라이브 모드에서 선택형 좋아요, 선물 감사, 비공개 답변을 제공합니다. 라이브 조작 창에 기존 봇 선택과 대화 도구를 유지합니다.
- 对外短答默认关闭，需另开启、逐条确认；最长 49 个 UTF-16 单元，不带原问题、昵称或金额，也不自动发公屏或播语音。 / Public captions are off by default and require each answer to be reviewed. Maximum 49 UTF-16 units. No source question, names, amounts, automatic posts or voice. / 공개 자막은 기본 꺼짐이고 답변별 확인이 필요합니다. UTF-16 49단위 이하이며 원문, 이름, 금액, 자동 채팅 전송이나 음성은 포함하지 않습니다.

- 补上两条子助手显示路径：普通办公室识别有真实归属的原生子会话，直播与独立采集只绘匿名小角色；结束记录不画，明确活跃但未归属的助手最多两只在看板旁等候。 / Native child sessions are shown in the regular office; Live Mode and separate capture use anonymous helpers. Finished records never render and at most two confirmed unassigned helpers wait near the board. / 일반 사무실에 실제 하위 세션을 표시하고 라이브·캡처에서는 익명 보조 봇만 표시합니다. 종료된 항목은 숨기며 배정 전에는 최대 두 명만 대기합니다.
- QQ 当前歌词行只在桥确实提供时上浮；长行先检查完整内容再截至 40 个单位，暂停、换歌、断线或过期时清除旧词。 / The turntable shows lyrics only when the bridge provides a current line. Safe long lines are shortened to 40 UTF-16 units; old lyrics clear on pause, track change, outage or expiry. / 브리지가 현재 가사를 제공할 때만 표시합니다. 안전한 긴 가사는 UTF-16 40단위로 줄이고 일시 정지, 곡 변경, 연결 끊김 또는 만료 시 지웁니다.

## 1.6.7 — 普通办公室动画 · Regular office motion · 일반 사무실 움직임

- 普通办公室在绘制变慢、窗口切焦后仍按正确时钟推进。不追赶长时间暂停，独立采集的停止与隐私设置不变。 / Regular office motion keeps time through slow frames and focus changes, without jumping after long pauses. Capture Stop and privacy are unchanged. / 일반 사무실에서 화면이 느려지거나 포커스가 바뀌어도 애니메이션 시간이 유지되며, 장시간 중단 뒤 동작이 뛰지 않습니다. 캡처 중지와 개인정보 설정은 그대로입니다.
- 已同步的空闲同事不再被残留的对话标题困在工位；真任务、工具、助手、待审批和错误仍阻止自动离座。 / A leftover chat title no longer blocks visits by synchronized idle coworkers. Actual tasks, tools, helpers, approvals and errors still prevent automatic breaks. / 이전 대화 제목이 남아 있어도 동기화된 유휴 동료는 시설을 이용합니다. 실제 작업, 도구, 보조 봇, 승인 대기와 오류는 자동 휴식을 계속 막습니다.

## 1.6.6 — QQ 音乐状态 · QQ Music status · QQ 뮤직 상태

- 唱片机区分未配置、桥离线、待机、暂停和播放；可用鼠标、键盘或触摸查看简短设置提示。独立采集不显示提示、配置或地址；可选桥接仍须主动启用。 / The turntable distinguishes setup, offline, idle, paused and playback. Help is reachable by mouse, keyboard and touch, stays out of capture, and never enables a bridge. / 턴테이블이 미설정, 오프라인, 대기, 일시 정지, 재생을 구분합니다. 마우스, 키보드, 터치로 도움말을 열 수 있으며 캡처에는 나오지 않습니다.

- 修复没有 Node 转译接口时 Orca 内置 Bun 宿主无法启用插件的问题。 / The plugin can start on Orca’s bundled Bun hosts that lack Node’s TypeScript compiler export. / Node 컴파일러가 없는 Orca 내장 Bun 호스트에서도 플러그인을 시작할 수 있습니다.

## 1.6.5 — 办公室小互动与采集保活 · Office reactions and capture continuity · 사무실 반응과 캡처 유지

- 私有小菜单可手动测试办公室表情。真正互动默认关闭，启用本机只读桥并确认开播后才读取；只用预设动作和短句，不公开原话、不发弹幕、不播放语音。 / The private menu previews office gestures. Real-room responses are off by default and require a manually confirmed live room and a read-only loopback bridge. Only fixed local visuals; no raw chat, sends or voice. / 비공개 메뉴에서 반응을 미리 봅니다. 실제 반응은 기본 꺼짐이며 수동 방송 확인과 읽기 전용 브리지가 필요합니다. 원문이나 채팅을 보내거나 음성을 재생하지 않습니다.
- 独立采集遇后台节流时保留受限补帧和状态更新；显式停止仍撤销，普通办公室仍可后台省电。 / Separate capture keeps bounded frame and state updates under background throttling; Stop still revokes access, and normal office views keep saving power. / 별도 캡처는 백그라운드에서 제한된 갱신을 유지합니다. 중지하면 접근이 해제되고 일반 사무실은 절전 모드를 유지합니다.

## 1.6.4 — 用量和直播互动 · Usage and live interactions · 사용량과 라이브 상호작용

- 可选的 Token 用量牌、位置吸附与复位，主直播窗恢复键鼠互动。 / Optional token board with safe snapping and reset, and operator interactions in Live Mode. / 선택형 토큰 사용 표지와 안전한 이동·초기화, 라이브 모드 상호작용.

## 1.6.3 — 直播与隐私 · Live Mode and privacy · 라이브 모드와 개인정보

- 可选本机伴随和 QQ 桥接默认关闭；只用显式回环地址和 Orca 插件专属加密凭据，移除旧文件扫描和私有曲库。 / Optional loopback bridges default to off and require explicit settings; companion credentials use Orca's own encrypted storage. / 로컬 브리지는 기본 꺼짐이며 주소를 직접 설정합니다. 도우미 자격 증명은 Orca가 암호화해 보관합니다。
- 主直播窗与独立采集镜像同一匿名主人；Esc 或原工具栏返回，只有「停止采集」撤销源。QQ 有当前歌词时才显示上飘。 / Both live views show the same anonymous owner. Escape returns; Stop alone revokes capture. QQ lyrics animate only when supplied. / 두 라이브 화면에 같은 익명 소유자가 보입니다. Esc는 돌아가기, 중지만 캡처를 해제합니다. 제공되는 QQ 가사만 움직입니다。

- 主人可主动在中央沙发位长躺，只有明确起身或改选另一项活动才结束。 / The owner can lie down on the sofa and stay until choosing to rise or begin another activity. / 소유자는 소파에 누워 직접 일어나거나 다른 활동을 선택할 때까지 쉴 수 있습니다.

## 1.6.2

- 移除常驻新增主人栏，直播操作窗默认收起原工具栏，顶部悬停、键盘或触摸可叫出。五项采集动作集中在小菜单，私有控台仅手动打开。 / Removes the added owner bar. The original toolbar reveals on demand, with five capture actions and a private console that opens only on request. / 추가 제어 막대를 제거하고 기존 도구 모음을 필요할 때 표시합니다. 캡처 메뉴는 다섯 항목만 제공하며 비공개 제어판은 수동으로 엽니다.

## 1.6.1

- 隔离试播可在同一画布预载两张内置装饰，经二次人工确认切换；坏素材不覆盖，支持回退和限频。正式直播关闭。 / Two bundled accents preload offscreen and switch on the same canvas after a second confirmation, with failure retention, rollback and rate limits. Disabled in live mode. / 내장 장식 두 가지를 화면 밖에서 준비하고 두 번째 확인 후 같은 캔버스에서 전환합니다. 오류 시 기존 화면을 유지하며 되돌리기와 빈도 제한을 지원합니다. 실제 방송에서는 비활성화됩니다.

- 普通场景与采集源均改为只读 QQ 音乐跟随；移除内置选歌、试听和音轨。 / Both views now mirror read-only QQ Music; no built-in picker or playback. / 두 화면 모두 QQ 뮤직을 읽기만 하며 내장 선곡 및 재생을 제거합니다.

- 主人控制栏常显；匿名采集不含控件。渲染错误用匿名静态地图和有限重试恢复。 / Always-visible owner controls and clean capture. Render faults use a static anonymous scene and bounded retries. / 소유자 제어판을 상시 표시합니다. 그림 오류 시 익명 정적 화면과 제한된 재시도를 사용합니다.

## 1.6.0

- 休息区新增唱片机，显示待机、私下曲名和同步歌词预览；空闲同事偶尔会来拨唱针，只表演不切歌；采集画面默认静音，不含候选歌词。
- Added the lounge turntable, a private timed lyric preview, and a muted capture presentation. Idle coworkers can mime a needle drop without playing or skipping music. Track metadata is separate from actual playback.
- 휴게실 턴테이블에 로컬 싱크 가사 미리보기를 추가했습니다. 쉬는 동료가 바늘을 움직이는 연출은 실제 음악을 재생하지 않습니다. 캡처는 음소거이며 후보 곡의 가사가 들어가지 않습니다.

- 单车、瑜伽、伸展、哑铃各两席，主人和同事可一起锻炼，满员提示与回座让位。
- Two independent places for cycling, yoga, stretching and dumbbells, with private occupancy hints and work preemption.
- 자전거, 요가, 스트레칭, 아령 운동에 두 자리를 배치했습니다. 시설 목록에서 이용 인원을 확인할 수 있고 업무가 우선입니다.

- 连续空闲一小时进入长睡，沙发分位或工位趴睡、电脑熄屏；真实任务即醒来回座。
- After an hour of genuine idle time, coworkers sleep indefinitely with powered-off monitors until called back by real work.
- 한 시간 동안 실제 작업이 없으면 화면을 끄고 잠들며 작업이 오면 자리로 돌아옵니다.

- 直播回复、精选问答与语音硬限 49，三语预设最多 40；实时计数，过长或不安全不能确认，绝不自动发送。
- Live replies are capped at 49 UTF-16 units, with presets capped at 40 and a private live counter. No trimming to fit and no automatic sends.
- 라이브 답변은 최대 49자, 정형 답변은 40자입니다. 길이를 바로 표시하며 초과 답변을 잘라 보내거나 자동 전송하지 않습니다.

- 私有控台接通 local companion v1.3 只读健康、测试点歌、测试建议、授权曲库与测试归档汇总；断开、接管、允许录制或外发时拒绝接入，仍不播放、审批、外发或导出。
- Private local companion v1.3 preview checks health, test requests and suggestions, authorized tracks, and aggregate test archive counts. Playback, approval, publishing and exporting stay disabled.
- 비공개 local companion v1.3 미리보기에서 연결 상태, 테스트 신청곡·제안, 허용 곡과 테스트 보관 집계를 읽습니다. 재생, 승인, 외부 전송, 내보내기는 비활성 상태입니다.

- 花瓣圣诞：12/20–1/5 窗霜、雪脚印、灯树和全员帽，雪橇偶尔从拱窗掠过放礼物。上班/睡觉不动，减弱动态只显示装饰。
- Petal Christmas adds frosted arches, footprints, a lit tree, team hats and occasional window sleigh deliveries. Tasks and sleep take priority; reduced motion keeps static decor.
- 꽃잎 사무실에 창 서리, 발자국, 트리, 산타 모자와 썰매 선물을 추가합니다. 업무와 수면이 우선이며 동작 줄이기에서는 장식만 표시합니다.

- 修复子助手堆在门口：任务完结优先于终端存活；完整列表会清理消失项，每位同事仅显示两名助手，门槛单行，卡住时只回收画面。真正活跃的等待者不按旧活动时间误清。
- Fixed doorway ghost helpers. Completed records do not spawn actors, complete pages reconcile missing records, and each coworker can show two helpers. Doorway traffic is single-file. Confirmed live waiting workers are kept.
- 완료된 기록으로 도우미가 출입구에 쌓이는 문제를 수정했습니다. 동료당 최대 두 명을 표시하고 한 명씩 출입합니다. 실제 대기 중인 도우미는 유지합니다.

- 1.6 已实测本机两步确认：测试回复、指定 QA 审合、授权曲目静音选播和停止，以及已确认短答的大鹿 WAV 验证。无平台发送、无音频播放、无录像。
- The native preview console verifies two-step local replies, authorized test reviews, muted track selection and stop, and Dalu WAV validation. It never posts to the platform, plays audio or records.
- 네이티브 미리보기에서 두 단계의 로컬 답변, 지정된 테스트 검토, 음소거 곡 선택·중지 및 다루 WAV 검증을 지원합니다. 플랫폼 전송, 음성 재생, 녹화는 하지 않습니다.

## 1.5.0 — 本地试用 · local rehearsal · 로컬 기능

- OBS 旁新增纯办公室直播画面，隐藏名字、任务、气泡和产物；退出先遮黑。保留原 OBS/B。弹幕控台独立、未接入时不读不发。
- Live Mode next to OBS shows only the anonymous office and blacks out on exit. The old OBS bar and B remain. Separate chat controls fail closed without a verified adapter.
- OBS 옆 라이브 모드는 익명 사무실만 표시하고 나갈 때 화면을 가립니다. 기존 OBS와 B는 유지합니다. 로컬 연결이 없으면 별도 제어판에서 채팅이나 음성을 보내지 않습니다.

- 中文：新增独立 1920×1080 回环采集源（约 20 FPS），和控台、回复、真实身份隔离；异常暂时保留办公室，停止撤销先遮黑。local companion v1 只读契约做过合成验证，真实发送与语音仍锁定。
- English: Added a separate 1920×1080, capped loopback capture source with clean output, revocation blackout, and offline office animation. The local companion v1 read adapter is covered by synthetic tests; real sending and speech stay disabled.
- 한국어: 1920×1080 로컬 캡처 소스가 사무실만 보여 주며 일시 연결 장애에도 움직임을 유지합니다. local companion v1 읽기는 시험 데이터로 검증했고 실제 전송과 음성은 비활성 상태입니다.

## 1.4.0 — 本地试用 · local rehearsal · 로컬 기능

- 工作优先，空闲轮换活动；气泡固定头顶，同事斜上方可查看已核实的本机产物。
- Work preempts rotating downtime. Head-centered speech and an in-office viewer for verified local deliverables.
- 일이 생기면 자동 휴식을 멈춥니다. 머리 위 말풍선과 확인된 로컬 산출물 미리 보기를 제공합니다.


### English

The office now celebrates 23 occasions across China, Korea, the US and the international calendar. Holiday outfits and decorations appear three calendar days before each occasion and come down at midnight after it ends. Open **Holiday decor** in the office to switch decorations on or off, choose regions, change the time zone or preview a theme. Select **Automatic** to resume the calendar. Try Christmas for red hats, snowflakes and gift boxes. All artwork ships with the plugin.

Dragging now keeps the selected coworker visible above furniture, even when others cross the pointer. Switching away cancels the drag. Other coworkers keep their progress. Speech bubbles follow each speaker’s head. In the Petal office editor, coworkers can swap desks with colleagues away on break. Each keeps their own items. Dropping on open floor or a chair someone is sitting in returns the coworker to their desk.

### 简体中文

办公室新增 23 套中国、韩国、美国和国际节日主题。服饰与装饰在节日前三个自然日开始展示，节日结束后的零点撤下。 在办公室打开**节日装饰**，可开关装饰、多选地区、切换时区或预览主题。选择**自动**恢复日历。试试圣诞的红帽、窗花和礼盒。所有素材均随插件离线提供。

拖动时锁定按下的同事，途经其他角色也不会换人，拖起后不会被家具挡住。切走页面会取消拖动，其他同事保留行走进度。说话气泡跟随发言者头顶。编辑器中可以与离席休息的同事互换工位，桌面物品各随其主。拖到空地或仍有人坐着的椅子上会回座。

### 한국어

중국, 한국, 미국과 국제 기념일을 아우르는 23가지 테마가 추가됐습니다. 기념일 3일 전부터 의상과 장식이 나타나고 기념일이 끝나면 자정에 사라집니다. 사무실의 **기념일 장식**에서 장식을 켜거나 끄고 여러 지역과 시간대를 선택하거나 테마를 미리 볼 수 있습니다. **자동**을 선택하면 달력으로 돌아갑니다. 크리스마스의 빨간 모자와 눈꽃, 선물 상자를 찾아보세요. 모든 그림은 플러그인에 포함됩니다.

드래그 중에 다른 동료가 지나가도 처음 누른 동료가 계속 선택되며 가구에 가려지지 않습니다. 다른 창이나 탭으로 전환하면 드래그가 취소되고 다른 동료들은 걷던 지점부터 계속 이동합니다. 말풍선은 말하는 동료의 머리 위를 따라갑니다. 편집기에서는 휴식 중인 동료와 자리를 맞바꿀 수 있고 책상 소품은 각자 주인을 따라갑니다. 빈 바닥이나 다른 사람이 앉아 있는 의자에 놓으면 자기 자리로 돌아갑니다.

[1.4.0 · zh-CN / en / ko](docs/releases/1.4.0.md) · [Calendar · 日历 · 달력](docs/holidays.md)

## 1.3.1 — 本地试用 · local rehearsal · 로컬 기능

### English

Owner activities, encounters, facility labels, send confirmation, tooltips and accessibility text follow the selected language. New features must ship with Simplified Chinese, English and Korean strings, documentation and regression checks together.

### 简体中文

主人活动、偶遇对白、设施名称、发送确认、提示框与无障碍文案随语言切换。此后新增功能必须同时交付简体中文、英语、韩语文案、文档和回归检查。

### 한국어

주인 활동, 만남 대화, 시설 이름, 전송 확인, 도움말과 접근성 문구에 선택한 언어가 적용됩니다. 앞으로 모든 새 기능은 중국어 간체, 영어, 한국어 문구와 문서, 회귀 검사를 함께 제공해야 합니다.

[1.3.1 · zh-CN / en / ko](docs/releases/1.3.1.md) · [i18n](docs/i18n-audit-1.3.1.md)

## 1.3.0 — 2026-12-22

本地试用，等待主人确认发布。花瓣群桌新增[主人活动、多人休息与拖放互动](docs/office-life.md)。员工和助手沿通道绕过桌子，前景家具遮住后方角色。常联系名单使用本机元数据，确认名单和正文后才能从活动菜单发送。

### 实测调整
- 空闲同事会结伴出发，咖啡台、沙发和书架各有三个错开的落点，哑铃和街机支持双人。单车有人使用时，第二位同事可先热身再轮换。锻炼动作按角色原有比例缩短手脚和踏板行程。
- 路上擦肩、同区休息时偶尔打招呼，使用有冷却的预制短句。集合、拖动和重要状态优先。
- 角色离开工位或连续待机一分钟时显示像素锁，空席和关机保持黑屏。行走按当前路段和角色原画方向翻转，回座后恢复面向屏幕。
- 名签与选择器按完整姓名排版，长名换行。缩小说话、状态和说明气泡，随角色移动。脱敏模式继续使用别名。
- 主人和同事均可骑动感单车、在两块瑜伽垫上拉伸、在哑铃架前交替弯举。单车的手、臀与脚分别对准车把、坐垫和转动的踏板。
- 主人工位的星标沿桌面中轴贴在前沿。显示器朝向主人，访客看到背板。键盘在主人手边，抽屉把手不再朝外。

### 新增
- **工作显示器状态（Petal 场景）**：所有有工位显示器的 bot 都按状态呈现：
  - `Working`：屏幕播放预制虚构工作动画（代码/研究/写作/媒体/设计/运维/通用等分类，20 个工位全覆盖，包含暂停但状态仍为 Working 的 bot；按工具或职责在本地选择预制片段，屏幕不显示标题、工具名或路径）。
  - `Idle`：蓝色背光桌面和电源灯。空席、断连和 Paused 为黑屏，指示灯熄灭。
  - NeedsOwner 显示琥珀警告三角与停滞进度条，Error 显示红色错误弹窗与故障条纹。
  - 动画帧确定性可复现；尊重 `prefers-reduced-motion` / `reduceStudioMotion`；不改动布局、尺寸或命中区域。
- **工作员工键鼠手部动画**：`Working` 的 bot（含在座的 studio 助手与旧版在座工作中的子助手）在工位桌面显示程序化绘制的手部/爪子动画，每人固定分配一种：
  - 敲键盘：左右爪交替敲击，按键高亮随节奏变化。
  - 握鼠标：左爪放在键盘边缘，右爪移动/点击鼠标并出现点击光圈。
  - 非工作状态（`Idle`、`NeedsOwner`、`Blocked`、`Paused`、`Error`）、休息/沙发、离开、行走、拖动时均不显示；不挡脸、不改 hit box；无外部素材、无网络请求。
  - 分配结果缓存有界；`prefers-reduced-motion` / `reduceStudioMotion` 或持续低帧率时降级为静态手放桌上。
- **发布信息**：新增本 `CHANGELOG.md` 与 `docs/releases/1.3.0.md`；三语 README 增加 1.3.0 说明；`docs/REFERENCE.md` 增加「1.3.0 Work Monitors, Typing Hands & Body Outlines」小节与 release history；`orca-plugin.json` 版本升至 `1.3.0` 并更新 description。

### 修复 / 优化
- **脚底状态圈改为身体描边**：移除选中（蓝）、`NeedsOwner`（黄）、筛选（蓝）、邻近（黄）、聚焦（黄）、拖动（蓝）的地面圆角矩形/椭圆状态环，以及助手聚队的绿色脚底椭圆；改为贴合 sprite / 自定义头像 alpha 轮廓的描边与柔光：
  - 选中 = 蓝，`NeedsOwner` = 黄/琥珀，筛选 = 蓝轮廓，邻近/聚焦 = 黄轮廓与柔光，聚队 = 薄荷绿轮廓，拖动 = 蓝色虚线轮廓。
  - 保留脚下柔和阴影；描边随 sprite 翻转、微歪、缩放、坐姿偏移与 yBob 一起变换；位于角色层，不覆盖其他桌子/显示器。
  - 离屏 silhouette 按 sprite/颜色/缩放量化尺寸做有界 LRU 缓存，避免每帧重建；reduced motion 下静态。
  - 拖到设施只触发临时活动，普通换座沿用编辑器保存逻辑。
- `studio-screens` 不再因 `paused` 跳过 `Working` bot 的工作屏，确保每只工作 bot 的工位显示器都有状态。

### 升级说明
1. 在 Orca 中更新/重新加载插件，或执行 `orca plugin dev load .` 本地加载。
2. 重启或刷新 Bot World 面板/编辑器，确认版本显示为 `1.3.0`。
3. 无需迁移既有数据：设置键、`botWorld.prefs`、时间轴/摘要、RPG 与桌面收藏记录保持兼容；未新增权限、网络请求或需要用户开启的音频。
4. 校验命令：`orca plugin validate . --json`、`orca plugin check . --json`、`orca plugin test . --json`。

### 验收进展与已知限制

- 上一轮候选版由小助理在真实 Orca 桌面端以开发插件方式加载 `local.bot-world-cn` 1.3.0，打开 Bot World 面板并保存截图，截图结果为 `errors=[]`。插件目录继续使用原有展示图。
- `orca plugin validate` 和 `orca plugin check` 均通过。在工作树中运行 `orca plugin test`，上一轮通过 291/291 项，前次调整通过 308/308 项，本轮通过 331/331 项。新增视觉变化已在离线 Chromium 复验，仍待主人在真实面板复核。
- **真实消息投递仍待主人验收。** 本次仅模拟发送，未向真实同事发送任务或消息。
- 描边依赖宿主的 Canvas 离屏合成能力（正常浏览器/Orca WebView 可用）；无法创建离屏画布时仅回退到角色外框描边，不影响命中与布局。
- 未新增 VoiceOver/屏幕阅读器专项验证；低帧率降级基于帧间隔阈值，具体表现取决于宿主性能。

---

## 1.2.1 — 2026-12-22

花瓣群桌 P1/P2 增强：键盘访问、夜间暖光、预制工作屏、设施音效与两套收藏记录。

### 新增 / 变更
- **花瓣群桌键盘访问**：`Tab` / 方向键 / `Enter` / `Esc` 可浏览工位与六处活动设施（带可见焦点与状态播报）；侧边栏保持只读「查看」，换座仅在 `.botworld` 编辑器提供，只接受空闲座位，回到原位会清除覆盖并恢复朝向。
- **助手聚队分流离场**：等待助手按二维扇区散布在椅子两侧，查看/悬停时才标识所属父 bot；组队离开时分三路合流，并在门口单列依次离场，再淡出；标识与动效不改变点击命中。
- **桌面收藏与 RPG 装备分开记录**：角色桌面收藏存于 `bot-world:desk-keepsakes:v1`，RPG 装备存于 `botWorld.rpg.v1`；两者都在 bot 详情显示，同款只摆一次；换工位随身携带；没有安全桌面/搁板位置时仍保留在记录中并提示「没空位，仍在册」。
- **夜间与天气**：注册式白天/黄昏/夜晚背景保留蓝色夜景窗，并为桌灯、咖啡台、沙发增加局部暖光；九种天气组合只作用于窗格；家具与屏幕矩形不移动。
- **预制工作屏**：工作屏只播放 7 类预制虚构工作动画（现为 10 行图集含 dashboard/game/lock），使用高对比图标，不显示真实任务标题、命令或文件名；桌面迷你屏为静态暖色道具；回放不伪造桌面显示状态。
- **可选设施音效**：`soundMode` 仍默认 `off`，可选 `chimes`/`ambient`（`M` 切换，存于 `botWorld.prefs`）；设施提示音仅在非 off、用户手势解锁、页面聚焦可见、实时非回放、未开启 reduced motion、位于 `startup_office` 主题、主人到达设施或 160px 内邻近 bot 开始动作且距上次提示至少 1850ms 时播放；隐藏/失焦/静音/回放/reduced motion 不补播；全部本地合成，无任务内容或网络流量。

### 升级说明
- 设置键保持不变；新增的 `bot-world:desk-keepsakes:v1` 与既有 `botWorld.rpg.v1` 独立存储，不需迁移。
- 可选设施音效无需开启；如不需要保持 `soundMode: off`。

---

## 1.2.0 — 2026-12-22

花瓣群桌地图与实时助手活动室。

### 新增 / 变更
- **花瓣群桌（Petal Cluster）地图**：将初创办公室重设计为 1376×768 的紧凑地图，含 14 个常规席 + 6 个溢出席、20 个工作屏；去除底图固定椅子，bot 使用面向屏幕的 `sit-back.png` 坐姿，带稳定轻微倾斜/偏移，并在行走、坐姿与换工位时保持 sprite 尺寸一致。
- **实时助手活动室**：工作中的助手在工位旁做安静手势与稀疏贴纸；等待助手以确定性二维散布在椅子两侧并可跟随换位后的父 bot；离场走多条避障通道。
- **桌面小玩意与设施**：14 种角色桌面收藏可随 bot 换工位；新增五个空闲彩蛋与六处主人/bot 休闲设施（咖啡机、书架、沙发、瑜伽垫、动感单车、双人街机），支持主人漫游使用设施，并移除旧的浮动咖啡徽章。
- **界面与氛围**：预制动效的虚构工作屏、对齐的黄昏/夜景背景、角色局部光照与窗格内雨/雪/星光，不改变实时任务、回放或其他三个主题。

### 升级说明
- 既有主题、设置、RPG/收藏和 `.botworld` 文档保持兼容；旧的固定椅子布局由花瓣群桌的座位绑定接管。
