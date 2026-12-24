# 摄影展区 / Photo corner / 사진 전시

## 全景 LED 背景屏 / Panoramic LED backdrop / 파노라마 LED 배경 (1.7.23)

普通办公室按 **U → 创作工坊 → 摄影展示与本地展品 → 全景 LED 背景屏**。保留原展区、三席站位、相机、授权照片和到访后展品图卡。屏幕为独立三拼像素画面，非真实直播视频。

- 默认四种原创宽景每 45 秒换一次，1.4 秒柔和淡入；减少动效时静态切换。可设 10–300 秒整数；勾选轮播幕、上下移动排序，始终至少一幕。可固定任意已选/已导入背景，暂停保持当前幕或恢复默认轮播（已导入图保留）。
- 本地导入 PNG、JPEG 或 WebP 静态图，每张最高 4 MiB/4096 边长/16.8MP；明确勾选公开权限且无隐私后保存。保持比例，留边而非拉伸/裁切；装入 60×30 不透明 RGB332 像素小画面，最多四张。源文件不修改，删除背景副本不删原图。不得导入私密或无授权图片。
- 采集读取当前与下一幕的授权像素（严格 56 KiB 原有采集限制，超限优先保当前，否则降级原创景）。路径、文件名、原始数据、编辑控件不出采集；断开或脱敏回退原创，自动轮播按本地时钟同步。无需重新生成采集链接。

**English:** In the ordinary office, open **U → Creator Studio → Photography and local exhibits → Panoramic LED backdrop**. Select and reorder any original or up to four explicitly approved local PNG/JPEG/WebP stills. Use a whole interval of 10–300 seconds (default 45), fix one scene, pause or restore the original playlist without deleting imported tiles. Images retain their aspect ratio inside the 60×30 opaque pixel canvas. Each still must be at most 4 MiB, 4096 px per edge and 16.8 MP. No paths, filenames, EXIF or source bytes are transmitted; capture receives only the approved current and upcoming tiles, yields optional tiles to its existing 56 KiB ceiling, and retains the same link. Redaction or retry hides custom tiles. Existing gallery, visitor positions and exhibit cards remain separate.

**한국어:** 일반 사무실에서 **U → 창작 스튜디오 → 사진과 로컬 전시품 → 파노라마 LED 배경**을 엽니다. 창작 풍경 또는 승인된 로컬 PNG/JPEG/WebP 정지 이미지 네 장까지 선택·정렬하고 10–300초(기본 45초) 간격, 고정, 일시 정지, 기본 순환 복원을 설정합니다. 가져온 이미지는 비율을 유지한 60×30 불투명 픽셀만 저장되며 원본과 경로, 파일명, EXIF는 전달되지 않습니다. 캡처는 승인된 현재/다음 장면만 받으며 기존 56 KiB 제한과 동일한 링크를 유지합니다. 비공개 모드나 재접속 중에는 사용자 이미지를 숨깁니다. 기존 방문 자리, 전시 사진, 전시품 카드 유지.


在初创办公室原柜体处找摄影展台。直播摄影棚在原有范围内保留了照片画廊、原三处来访站位和产品卡，并加入朝向背景板的像素三脚架相机；它只是地图道具。在普通可编辑办公室（不是采集页）可拖左上手柄到合法空地、点右下角复位。布局保存在当前办公室文件。现有可移动电子牌、版本牌、电影灯箱仍按各自规则；不是所有旧家具都可拖动。

在普通操作窗口按 **U → 创作工坊 → 摄影展示与本地展品**。选择确实有权公开展示、且无个人隐私的本机 JPEG/PNG/WebP 静态图片，勾选确认并导入。可为展台存一张照片，为三件展品分别存图、短标题、最多 49 字介绍。照片与图卡只保存 36×24 的有界像素，不保存原图、路径、文件名、EXIF、链接或价格字段。不扫描本机照片目录。可清除插件内副本，不会删除原始图片。

同一私有设置内的「摄影棚背景」默认自动轮换日落山湖、绿意庭院、城市天际线和雪夜小屋四种原创本地像素场景，每 45 秒换场、约 1.4 秒柔和淡入淡出。可固定某种场景、暂停当前背景或恢复自动。减少动态效果时不做交叠动画而直接换场。背景只由本机时钟和保存的场景选项决定，因此办公室、直播模式、只读采集共享同一场景，不依赖 Bot 到访才变换，也不会覆盖授权照片或展品图卡。设置独立于保存的照片和产品。插件不读取真实相机、不播放或采集视频、不联网。

选择「展示本地演示」「轮播已授权本地展品」或「关闭自动到访与图卡」。轮展没配置产品时不会冒充商品。当前可信办公室连续可用约三分钟后，最多三位真正空闲的同事会偶尔按合法动线走到摄影背景板前站立；图卡右侧缩略图只在实际到位后出现。工作、长睡和主人手动操作优先，不触发真实任务。每轮约间隔六分钟，同一角色约十五分钟冷却。可编辑的桌面办公室是动作权威，直播操作窗和只读采集同步；只读采集不能邀请、拖放或改图。主机关窗或无人接管采集时，不编造新到访。

**English:** The photo studio is a movable pixel set with a decorative tripod-mounted camera facing a backdrop, a separate gallery print and up to three existing visitor spots with standing poses in front of the backdrop. All four original local scenery themes (sunset lake, garden, skyline and snowy cottages) rotate every 45 seconds with a gentle 1.4-second transition. In **Creator Studio → Photography and local exhibits → Studio backdrop**, choose Auto, hold the current scene or fix any one theme. Reduce Motion changes the scene without animation. All three office surfaces use the same local clock and persisted preset. No physical camera, video or recording is accessed.

Open **Creator Studio → Photography and local exhibits** from your ordinary office. Approve one photograph and up to three exhibit cards from local JPEG/PNG/WebP stills. Images are reduced to bounded opaque pixels; capture receives only the approved gallery and the current arrived-visitor card. The rotation can be stopped, and approved copies can be removed without changing your originals. Only authorized artwork shows in public capture. There is no device camera access, recording, shop listing, audio, third-party upload or platform message.

**한국어:** 사진 전시대를 그대로 옮길 수 있는 픽셀 촬영 스튜디오로 꾸몄습니다. 장식용 삼각대 카메라가 배경막을 바라보고, 승인된 사진과 도착한 방문객의 전시품 카드는 별도로 표시됩니다. 해질녘 호수, 정원, 도시 풍경, 눈 오는 마을의 네 가지 로컬 배경이 45초마다 부드럽게 1.4초 동안 전환됩니다. **창작 스튜디오 → 사진과 로컬 전시품 → 스튜디오 배경**에서 자동 전환, 현재 배경 유지 또는 고정 배경을 선택할 수 있습니다. 동작 줄이기에서는 애니메이션 없이 바뀝니다. 일반 사무실, 라이브 모드 및 읽기 전용 캡처는 동일한 로컬 시계와 저장된 설정을 공유합니다. 실제 카메라, 동영상, 녹화는 사용하지 않습니다.

일반 사무실의 **창작 스튜디오 → 사진과 로컬 전시품**에서 공개 권한이 있는 로컬 정지 사진 한 장과 전시품 최대 세 개를 승인할 수 있습니다. 캡처에는 승인된 작은 사진과 실제 도착한 임시 카드만 표시됩니다. 원본 파일, 경로, 메타데이터, 편집 도구를 전송하지 않습니다. 실제 카메라 사용, 녹화, 상품 등록 및 플랫폼 전송은 없습니다.
