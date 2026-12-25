**[English](./README.md)** · **[한국어](./README.ko.md)** · **中文** · [完整参考](./docs/REFERENCE.md)

# Bot World for Orca — 中文版

**将你的 Orca bots 和实时子工作者变成一个生动的等距办公室、口袋宠物生态缸、广播色度栏和本地 Bot RPG — 给所选机器人发消息开箱即用，零外部网络调用。**

![Version 1.7.36](https://img.shields.io/badge/version-1.7.36-2563eb) ![Orca >= 1.4.265](https://img.shields.io/badge/Orca-%3E%3D1.4.265-0f766e) ![License MIT](https://img.shields.io/badge/license-MIT-475569) ![Privacy First](https://img.shields.io/badge/privacy--first-zero%20external%20network-16a34a)

**1.7.36** 撤下新增的15个区域牌，恢复原办公室标识与普通私有团队区/主人漫游提示。直播及独立采集不显示新增牌或私有团队区名。访客进退、布局、授权静音产物媒体及固定链接保持。 [版本说明](docs/releases/1.7.36.md)

**1.7.35** 近期真实互动访客从实际门口进出，按时退出而不冒充在线人数；各实际区域小标签随保存布局，普通/直播/采集一致。明确批准的图片、静音短视频原帧、文档封面采用有界本地登记接口，五秒浮卡。[版本说明](docs/releases/1.7.35.md) · [登记协议 v3](docs/delivery-preview-media-v3.md)

**1.7.34** 保护当前选定直播布局，普通办公室自动保存并可明确恢复；仓库快捷收回圣诞树，Bot 详情与仓库共用桌面摆件，普通/直播/采集一致；批准相册等比铺满 LED。 [Release](docs/releases/1.7.34.md)

**1.7.32** 角色的本地姿势图暂时无法读取时自动退避重试，优先保留已解码的同一角色姿势，不再长期显示大色块。保存布局、摄影相册与固定采集链接均保留。 [版本说明](docs/releases/1.7.32.md)

**1.7.31** 两张咖啡圆桌、健身收纳筒、圣诞树加入现有拖放库存；空地直接摆放、收回与撤销，树的主人/访客及礼物位置随动。普通、直播与独立采集保持同一保存布局；大型内置状态包恢复已批准相册图。 [布局说明](docs/office-layout.md) · [版本说明](docs/releases/1.7.31.md)

**1.7.30** 授权本地横屏摄影相册在现有可拖摄影棚 LED 五秒换景，私有暂停与原布景切换；沿用固定采集链接、兼容直播桥代际及真实主人状态短问。实际摄影须配置只读私有缓存。 [说明](docs/releases/1.7.30.md)

**1.7.23** 原可移动摄影棚升级为全景三拼 LED 背景屏与双摄影灯。创作工坊支持四种原创风景、最多四张授权本地静态背景，勾选排序、固定或暂停，换景间隔 10–300 秒（默认 45 秒）。相机仍只作像素道具。[设置说明](docs/photo-visits.md) · [1.7.23](docs/releases/1.7.23.md)

**1.7.22** 修复编辑页与侧栏启动、刷新时因可选字段值未定义导致整份快照被拒收的问题。编辑页加载文档后即订阅状态，首包失败后仍可接收后续更新。 [1.7.22](docs/releases/1.7.22.md)

**1.7.21** 直播访客默认关闭。本场开启后，直播画面和独立采集可显示访客的公开昵称与头顶弹幕气泡，随时可一键清场。Bot 之间发生真实同步时，纸飞机或信封会在匿名工位之间飞行 5 秒，不显示消息内容。 [1.7.21](docs/releases/1.7.21.md)

**1.7.20** 匿名工作状态、公开气泡和可选常驻成果展板。操作窗点击「开启成果展板」后，会持续展示最近已审公开成果，默认三条。 [1.7.20](docs/releases/1.7.20.md)

**1.7.19**：可移动直播摄影棚新增像素相机三脚架和四组自动柔和换景的原创背景板，可在创作工坊固定或停止轮换。保留授权照片和到位来访的展品图卡。[摄影棚设置](docs/photo-visits.md) · [版本说明](docs/releases/1.7.19.md)。

**1.7.18**：原私有工具栏直接显示直播互动 / 语音状态、下一步操作、本机播放结果和安全失败原因。独立采集仍只出画面。 [1.7.18](docs/releases/1.7.18.md).

**1.7.17（历史版本）**：首次支持十三件物件及设施摆放。现行顶部仓库、直接拖动、精确落点见[当前布局说明](docs/office-layout.md)；[旧版本说明](docs/releases/1.7.17.md)。

**1.7.16**：产物队列切到下一张时立即更新普通办公室；即使独立采集先读取，也不会让普通视图等下一轮状态刷新。不重播过期卡片。 [1.7.16](docs/releases/1.7.16.md).

**1.7.15**：普通可编辑办公室新增摄影展区。空闲同事实际到位后，才会展示标记为本地演示或经确认的展品图卡；主人可在创作工坊导入自己的照片、三件展品，或关闭自动到访。[摄影展区](docs/photo-visits.md) · [版本说明](docs/releases/1.7.15.md)。

**1.7.14**：普通办公室工具栏新增「稳稳夹住 · 节拍闯关」。五关、视觉节拍、可选原创音效和本机排行榜；Bot 自动演示与真人档案分榜，不进入专用采集画面。[玩法](docs/rhythm-practice.md) · [版本说明](docs/releases/1.7.14.md)。

**1.7.13**：两块电影灯箱只显示获准的本机图片，不再叠加标题；图面面积扩大约 29%，保留原导入、位置和默认图，内部标签可留空。首次采集会直接显示保留旧地址与确认新建的选择；已存地址不变。[1.7.13](docs/releases/1.7.13.md)。

**1.7.12**：正常重启或手动停止后再启动，可继续使用同一个本机采集链接；断网恢复时原页自动连回，不刷新、不补播。只有明确重置才换链接。[1.7.12](docs/releases/1.7.12.md)。

**1.7.11**：可为下一条只读采集链接选择 720p、900p、1080p 或 1440p，使用时在直播伴侣填相同宽高。现有直播源不会自动改动。[1.7.11](docs/releases/1.7.11.md)。

**1.7.10**：主人可明确保存自动语音的默认类目。下次确认是真实直播且配置未变后可恢复；「本场停止」不会因刷新而失效。[1.7.10](docs/releases/1.7.10.md)。

**1.7.9**：两块电影灯箱可在创作工坊分别导入获准展示的本机图片，并在可编辑办公室文件中各自移动、复位。个人图和电影海报均不随公开包分发。[1.7.9](docs/releases/1.7.9.md)。

**1.7.8**：可编辑办公室内支持拖动、复位版本牌，直播只同步位置；画面显示获准的 AI 岗位短名，未知岗位留空，不显示编号或原始私有名称。[1.7.8](docs/releases/1.7.8.md)。

**1.7.7**：可信本地登记桥提供且明确获准公开的报告，可在直播画面短暂展开匿名摘要。不读取或公开私人报告。[1.7.7](docs/releases/1.7.7.md)。

**1.7.0**：主人明确授权后，切到其他应用不会停止自动互动和可选语音，只要原操作窗仍可见、直播源仍有效。隐藏窗口、暂停或失去直播源时停止，不补播旧消息。[1.7.0](docs/releases/1.7.0.md)。

**1.6.10**：确认开播后，主人可对新进房观众挥手并显示固定欢迎语，最多每 15 秒一次。不叫名、不报人数、不出声；主人确认开启本场自动互动后，独立采集默认可见，可关闭。没有弹幕桥时，主人仍可手动把固定动作上屏。[1.6.10](docs/releases/1.6.10.md)。

**1.6.9**：小互动未能开启时，操作窗显示拦截原因；采集控制权、两步确认和文字输出不变。[1.6.9](docs/releases/1.6.9.md)。

**1.6.5**：独立采集遇遮挡继续更新；新增默认关闭的办公室小互动，只读本机桥，确认开播才启用，不发弹幕。 [1.6.5](docs/releases/1.6.5.md).

**1.6.4**：主直播窗可用 WASD/方向键移动主人、点地面与设施、拖动可选 Token 用量牌。独立采集仍只读，桥接默认关闭。 [1.6.4](docs/releases/1.6.4.md).

**直播模式**按需显示原工具栏，采集小菜单和私有控台彼此分开。见[直播说明](docs/live-office.md)和[长时采集手册](docs/live-office-24h.md)。

![Bot World live preview](assets/showcase/preview.gif)

*虚拟办公室、Boss Raid 与番茄钟协作 (`X`)、Git 历史剧场 (`Y`)、口袋宠物生态缸 (`G`)、广播色度栏 (`B`)、创作者工作室 (`U`)、Bot RPG (`V`/`H`/`K`)、快速发送与决策回复、卡住看门狗和 24 小时摘要 (`I`) — 全部在 Orca 内部本地运行。*

> 本仓库为 [ddochi-nyang/bot-world-plugin](https://github.com/ddochi-nyang/bot-world-plugin) 的中文本地化分支，由 x7peeps 维护，保留原 MIT 许可证。

## 快速开始

1. **安装**：从 Orca 插件目录安装或本地加载：
   ```sh
   orca plugin install x7peeps/bot-world-plugin-cn
   ```
   ```sh
   git clone https://github.com/x7peeps/bot-world-plugin-cn.git && cd bot-world-plugin-cn && orca plugin dev load .
   ```
2. **打开视图**：点击 Orca 状态栏中的 **Bot World**（侧边栏面板），或创建 **新文件 → 新 Bot World 看板 (`.botworld`)** 以获得全屏双栏舞台和 24 小时时间线。
3. **立即预览**：在空工作区点击 **试用演示办公室**（或工具栏中的 **Demo**），无需任何 CLI 写入即可测试实时动画、RPG 道具、口袋宠物玩具、广播色度栏和创作者工作室。

单车、瑜伽、伸展和哑铃各有两个活动位。空闲一小时的同事会长睡并关屏，真有工作才醒。办公室有 23 套节日主题，圣诞雪橇可预览。测试控台逐条预览和确认，不会向直播平台发送。

## 1.5.0 · 直播模式

原 OBS 旁的「直播模式」只显示当前办公室，不含真实名字、任务、对话气泡或产物；退出先遮黑。原 OBS 宠物条和 B 键不变。请采集独立画面窗口（支持时）或专用「直播画面」，不要采集整个 Orca 窗口。弹幕控台独立，未确认本机弹幕接口时不读、不发、不播。[使用和安全边界](docs/live-office.md) · [1.5.0 说明](docs/releases/1.5.0.md)

在私有控台点击 **启动本机采集源**（1080p），将回环地址放到独立 Chrome 应用窗口，再让直播伴侣或 OBS 只采集这个窗口。参阅 [24 小时采集手册](docs/live-office-24h.md)。 私有测试预览可手动读取经授权的本地测试弹幕、待审数量和 Dalu 健康，不发送、不播报。

## 1.4.0 · 节日装饰

办公室新增 23 套中国、韩国、美国和国际节日主题。服饰与装饰在节日前三个自然日开始展示，节日结束后的零点撤下。

在办公室打开**节日装饰**，可开关装饰、多选地区、切换时区或预览主题。选择**自动**恢复日历。试试圣诞的红帽、窗花和礼盒。所有素材均随插件离线提供。

**花瓣群桌拖动**会锁定按下时选中的同事，只有发起拖动的鼠标或手指能控制本次移动。被拖起的同事始终显示在家具上方。窗口失焦或页面隐藏时，未完成的拖动会取消，其他同事保留原路线和进度。

说话气泡会贴着发言者头顶移动。把同事放到设施旁即可互动，放到空地或仍有人坐着的椅子上会回到自己的工位。

在 `.botworld` 编辑器里，把同事拖到空工位即可换座。如果工位的主人正在外面休息，两人会互换座位。休息结束后，对方会坐到被拖动者原来的位置，桌面物品各随其主。面板不会改写座位安排。

**有任务先工作。** 空闲同事轮流去沙发、茶水台、书架、街机或窗边，也会在工位玩游戏、看手机或打盹。来任务就回自己的座位，工作屏和键鼠动作一同恢复。空闲屏显示屏保或锁屏。在「主人活动」关闭「空闲自动活动」不影响手动邀请。对话气泡贴着发言者头顶居中，挤不下时让位，不跑到侧面。

**办公室内看产物。** 点击同事斜上方的文件夹即可查看最近 12 件本地交付。支持图片、视频、PDF、静态 Markdown 和文本，不支持时显示文件信息。只读取身份已核实的本机交付目录，隐私模式、远端和回放不显示。

[全年日历与资产清单](docs/holidays.md) · [版本说明](docs/releases/1.4.0.md)

## 1.3.1 · 一个办公室，三种语言

按 `L` 或点击语言按钮，在简体中文、英语和韩语之间循环切换。默认语言为 `zh-CN`，选择 `auto` 可跟随 Orca。三种语言随同一个插件交付。

切换语言时保留当前对白、草稿和正在核对的收件人。Orca 目录与设置页的静态文案并列展示三语。姓名和用户消息保留原文。

- 空闲同事会结伴出发。八个活动点共有 16 个位置，可喝咖啡、看书、坐沙发、做瑜伽、骑单车、举哑铃或玩街机。拖动同事离开工位，他们会抱起物品，到设施旁放下再互动。相遇时偶尔会用预制短句打招呼。
- 同事离座或连续待机一分钟后，显示器会锁屏。返回时角色随路段转向，到座后面向屏幕，显示器恢复当前状态。工作屏和故障提示都不显示真实任务内容。
- 主人可以在工位坐下、抽烟、喝酒、玩手机，也可以邀请空闲同事玩游戏或开会。面对面活动按本地往来频次提供候选人。
- 全员分发和安全通报时，同事们在自动化看板前围成半圈，结束后各自回座。仅播放动画不会发送消息。发送前须核对收件人与正文并确认。

新功能必须同步交付三语文案、文档与回归检查。[版本说明](docs/releases/1.3.1.md) · [本地化审计](docs/i18n-audit-1.3.1.md)

## 功能亮点

- **生动的虚拟办公室**
  - 初创办公室新增紧凑型「花瓣群桌」地图（14+6 席、20 屏），包含自然微歪的面向屏幕背坐姿态、14 种角色桌面小玩意、二维随机散布的等待助手、动画工作屏、八处活动设施，以及对位黄昏/夜景与仅限窗外的天气效果。
  - 1.3.0：脚底蓝/黄状态圈改为贴合角色轮廓的身体描边（选中=蓝、需要你=黄、筛选/邻近/聚焦=相应柔光、聚队=薄荷绿描边，保留脚下柔和阴影）；花瓣群桌工位显示器随状态变化（工作中的 bot 播放预制工作屏、Idle 蓝色待机桌面、NeedsOwner 琥珀提示、Error 红色故障窗、关机黑屏，不含任务文本）；工作的 bot 与子助手显示敲键盘或握鼠标手部动画，reduced motion 或低帧率时变为静态手放桌上。
  - 拖动同事到八处设施，观察放下随身物品、互动和返回。在「主人活动」中可回座、双人游戏、开会、面谈或全员分发。发送前需核对名单与正文。[操作和验证说明](docs/office-life.md)
  - 1.2.1：花瓣群桌支持键盘（Tab/方向键/Enter/Esc）查看工位与设施、在 .botworld 编辑器换座（回原位恢复朝向）；助手只在查看时标识、聚队后分走廊依次离场；桌面收藏与 RPG 装备分开记录、同款只摆一件；工作屏只播预制虚构动画，夜间保留蓝窗并加局部暖灯；可选轻量设施声效，默认关闭。
  - 4 种主题（`Startup Office`、`Corporate Office`、`Cozy Cafe`、`Cyber Ops`），支持 `Auto`/`Day`/`Sunset`/`Night` 光照 (`A`) 和 `Rain`/`Snow`/`Starlight` 天气 (`W`)。
  - 零资源程序化 Web Audio 音景（`M`，默认关闭），支持拖拽自定义座位，以及半透明 `.botworld` 团队区域 (`Z`)。
- **Boss Raid 与番茄钟协作 (`X`)**
  - 4 个原创像素 Boss（`Error Blob`、`Stall Golem`、`CI Wyvern`、`Sprint Titan`），由实时威胁或**番茄钟协作**（`15m`/`25m`/`50m`）冲刺驱动。
  - Bot 事件攻击光束 + 主人点击，独立的非持久化练习 Boss，程序化 Web Audio 突袭提示音 (`M`)，非 PII 整数统计 (`botWorld.raid.v1`)，24 小时摘要汇总，以及 `bossRaidMode`（`auto`/`off`）。
- **Git 历史剧场 (`Y`)**
  - 通过不透明 `repoId` 查找和只读 `git log --numstat`（`shell: false`，零邮箱收集，非持久化）实现本地提交的 **30 秒延时回放**，另有零 `git` 调用的 24 条提交演示卷。
  - `0.5x`/`1x`/`2x`/`4x` 播放速度、拖动条、脱敏遮罩（`Repo #N`、`Author #N`、汇总错误），以及与 Boss Raid、24 小时回放、宠物、广播和模态框互斥的视图状态。
- **口袋宠物与快速发送**
  - 在侧边栏或 `.botworld` 看板中切换至口袋宠物生态缸 (`G`) — 抚摸 bot 触发爱心反应，或投掷 **☕ 咖啡 / 🎾 球 / 🍪 零食** 玩具。
  - **快速发送**纸飞机从主人桌发出（`allowQuickSend`，默认开启，可在插件设置中关闭）：在输入框输入文字后按回车或点 **✈ 发送**，消息即送达所选机器人；投递通过 `orca agent send --id orca_session_id:<id> --text=<value> --json`（`item.chatId` → `homeChatId` → `terminalHandle`），自动执行 `orca bot chats open --focus` / `workspace:write` 聚焦 + 剪贴板复制回退，另有一键 **↗ 终端** 和 **↗ 工作区** 传送。
- **创作者工作室与广播栏**
  - 打开**创作者工作室** (`U`) 可拖拽自定义 bot 头像和办公室背景（canvas 净化的光栅 PNG/JPEG，阻止 SVG/HTML），并分享可移植的 `.botworld-pack.json` 资源包。
  - 切换至 OBS/直播**广播色度键宠物栏** (`B`)，支持绿/蓝/黑/炭色色度键、悬停显示的退出按钮，以及所有控件的通用原生悬停提示。
- **Bot RPG 与主人漫游**
  - 隐私安全的本地 XP 与升级系统（`Lv.1 Intern` → `Lv.6+ Archmage`）解锁 6 个像素桌面道具（`🦆`、`🪴`、`⌨️`、`🖥️`、`🐱`、`🏆`），直接显示在每个 bot 的桌面上。
  - 切换**主人头像漫游** (`V`)，使用 `WASD` / 方向键 / 画布双击行走，按 `H` **击掌**（`+8 XP`）或 `K` **递咖啡**（`+10 XP`），享受空闲时的饮水机闲聊。
  - 初创办公室里，十分钟未操作时主人会安静地在办公室短走一圈。点击、按键或拖动马上接管；长躺与减少动态效果时不自动走。直播模式与采集画面沿用同一个姿态。
- **零布局偏移工具栏与性能引擎**
  - 固定高度、固定宽度的工具栏（2 行 440px 面板 · 单行 1280px 编辑器，点击时 `0px` 偏移），以及轻量级 JPEG 办公室背景。
  - 并行 CLI 轮询，未变更快照指纹 IPC 抑制和 12 秒非活跃 UI 退避，配合 `ResizeObserver`、`visibilitychange` 暂停、离屏背景缓存、`DPR <= 2` 上限和三级口袋宠物节流。
- **命令与运维控制**
  - **Needs You 一键决策回复**（随 `allowQuickSend` 默认开启，可在设置中关闭；Demo 中即时生效）和**卡住 Bot 看门狗**（`stuckThresholdMin` 默认 `15` 分钟：桌面 `⏳` 徽章、详情横幅和 15 分钟冷却的脱敏安全系统通知）。
  - 24 小时办公室摘要 (`I`) 内一键**每日站会 Markdown 导出**。
- **回放、摘要与隐私优先设计**
  - 拖动 24 小时快照、播放 **10 秒每日延时**、查看 **24 小时办公室摘要** (`I`)（含每日 MVP、Bot 成长和 **7 天周趋势**），或保存 **PNG 照片卡片** (`P`)。
  - 状态轮询只读，一键**脱敏模式** (`R`)，严格 `connect-src 'none'` CSP 零外部网络；快速发送开箱即用（可在设置中关闭），OS 桌面通知为选择性启用。

- **直播摄影棚**：像素三脚架相机和四套离线原创背景，可自动柔和轮播、固定或暂停，保留原审批照片、到位来访和本地展品卡。[设置与摆放](docs/photo-visits.md)。

## 展示

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/petal-cluster-day.jpg" alt="Bot World 花瓣群桌白天场景：工作屏、桌面收藏与助手" />
      <br /><strong>1.2.1 花瓣群桌与键盘访问</strong><br />
      <sub>Tab/方向键/Enter/Esc 浏览工位与设施；编辑器换座、助手分走廊离场。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/petal-cluster-night-rain.jpg" alt="Bot World 花瓣群桌夜雨场景：蓝窗与局部暖灯" />
      <br /><strong>夜间暖光与设施声景</strong><br />
      <sub>保留蓝窗，桌灯/咖啡台/沙发局部暖光；九组天气；设施短音默认关闭。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-rpg-roam.jpg" alt="Bot World Owner Avatar Roaming, High-Five proximity HUD, and RPG desk props" />
      <br /><strong>主人漫游与 RPG 桌面道具</strong><br />
      <sub>在地板上行走 (<code>V</code>)，触发邻近 <code>H</code> 击掌 / <code>K</code> 递咖啡，解锁桌面道具。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/pet-terrarium.jpg" alt="Bot World Pocket Pet Terrarium mode with interactive toys and live animations" />
      <br /><strong>口袋宠物生态缸模式</strong><br />
      <sub>敲玻璃的 <code>Needs You</code> 宠物、抚摸和 ☕/🎾/🍪 玩具 (<code>G</code>)。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/broadcast-chroma.jpg" alt="Bot World Broadcast Chroma-Key Pet Bar with Green chroma background and hover-reveal toolbar" />
      <br /><strong>广播色度键宠物栏</strong><br />
      <sub>OBS 就绪的绿/蓝/黑/炭色色度栏，悬停显示的退出按钮 (<code>B</code>)。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/creator-studio.jpg" alt="Bot World Creator Studio modal for custom avatars, backgrounds, and .botworld-pack.json export" />
      <br /><strong>创作者工作室与资源包</strong><br />
      <sub>拖拽 canvas 净化的头像与背景，导出 <code>.botworld-pack.json</code> (<code>U</code>)。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-quicksend.jpg" alt="Bot World Quick Send bar launching a golden paper-plane courier" />
      <br /><strong>快速发送纸飞机</strong><br />
      <sub>从主人桌发出的金色纸飞机投递（实时模式与 Demo 中默认可用）。</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-report.jpg" alt="Bot World 24h Office Digest modal with Bot Growth and Levels and 7-Day Weekly Trend" />
      <br /><strong>24 小时办公室摘要、Bot 成长与 7 天趋势</strong><br />
      <sub>KPI、每日 MVP 徽章、Bot 成长与等级、小时图表和 Markdown 导出 (<code>I</code>)。</sub>
    </td>
  </tr>
</table>

<details>
<summary>更多截图（10 个额外视图）</summary>

| 视图 | 预览 | 视图 | 预览 |
| :--- | :---: | :--- | :---: |
| **Startup Office** | ![Startup Office](assets/showcase/startup-office.jpg) | **Corporate Office** | ![Corporate Office](assets/showcase/corporate-office.jpg) |
| **Cyber Ops** | ![Cyber Ops](assets/showcase/cyber-ops.jpg) | **夜间氛围** | ![Night Office](assets/showcase/night-office.jpg) |
| **Cozy Cafe + 下雨 (`W`)** | ![Cozy Cafe Rain](assets/showcase/cozy-rain.jpg) | **RPG 等级与桌面道具** | ![RPG Detail Props](assets/showcase/rpg-detail-props.jpg) |
| **团队区域 (`Z`)** | ![Team Zones](assets/showcase/team-zones.jpg) | **脱敏与 24 小时回放 (`R`)** | ![Redact & Replay](assets/showcase/redact-replay.jpg) |
| **协作网络 (`C`)** | ![Collab Network](assets/showcase/command-collab.jpg) | **紧凑侧边栏面板** | ![Compact Sidebar Panel](assets/showcase/sidebar-panel.jpg) |

</details>

## 常用快捷键

| 按键 | 操作 | 按键 | 操作 |
| :---: | :--- | :---: | :--- |
| `L` | 切换语言 | `Tab` / `Enter` / `Esc` | 浏览工位和设施 |
| `G` | 切换 办公室 ↔ 口袋宠物 | `B` | 切换广播色度键宠物栏 |
| `X` | 切换 Boss Raid 与番茄钟协作 | `Y` | 切换 Git 历史剧场 |
| `U` | 打开/关闭创作者工作室 | `M` | 切换音效（`Off` / `Chimes` / `Ambient`） |
| `V` | 切换主人头像漫游（`WASD`/方向键） | `I` | 打开/关闭 24 小时办公室摘要 |
| `H` / `K` | 向附近的 bot 击掌/递咖啡 | `P` | 保存一键 PNG 照片卡片 |
| `T` | 循环 4 种办公室主题 | `R` | 切换脱敏模式（`ON` / `OFF`） |
| `W` | 循环天气（`Auto` / `Clear` / `Rain` / `Snow` / `Starlight`） | `?` | 打开所有键盘快捷键 |

查看 [完整快捷键、设置与安全参考](./docs/REFERENCE.md) 了解全部 20+ 快捷键、`.botworld` 选项和 RPG 表格。

## 安全与隐私摘要

- **独立采集**：主人首次手动开启后，只在 IPv4 本机回环 `127.0.0.1:18767` 提供匿名只读办公室。此前已开启且未停止的源可在插件重启后恢复；不会恢复私有场控、语音或直播平台会话。24 字节随机 Bearer 能力由插件自己的秘密存储保管，恒时比较并校验 Host、Origin 和 CSP。停止遮黑但不换链接，明确重置才撤销旧地址；不要分享私有采集链接。
- **产物预览**：仅对核验名单内的本机同事，在 `$ORCA_USER_DATA_PATH/bots` 和 `~/.orca/bots` 下的 `deliveries`、`deliverables`、`学习交付区`、`输出`、`artifacts` 只读访问。隐藏模式禁用；用 `O_NOFOLLOW`、`realpath`、文件身份复验、大小限制与秘密文件名拒绝列表约束。
- **可选本机桥接默认关闭**：直播伴随服务用你显式配置的环回地址和 Orca 插件专属加密 `secrets:own` 存储，没系统钥匙串就不连接；QQ 音乐只读显式指定的环回 `/nowplaying`，不扫描文件、不控制播放。关闭时零桥接请求，不找其它 Bot 的凭据，不追踪重定向、不访问外网。见[配置和界限](docs/local-live-integrations.md)。

- **只读轮询与显式写入**：CLI 轮询使用严格的 `assertAllowedSubcommand()` 白名单（`execFile`，`shell: false`），Git 历史剧场使用不透明 `repoId` 令牌配合 `assertAllowedGitArgs()`（`shell: false`，零邮箱占位符）。`allowQuickSend`（快速发送与一键 `Needs You` 回复，通过 `orca agent send` 配合 `orca bot chats open` + 剪贴板回退）默认开启——每条消息都由主人亲手发送，可在设置中关闭以保持完全只读；`desktopNotifications`（`Needs You` / `Error` / `Stuck Watchdog`）默认为 `false`，`workspace:write` 仅用于 `terminal.focus` / `workspace.open` 传送和回退聚焦。
- **零外部网络**：隔离自定义编辑器框架（`frame: "isolated"`）配合 `connect-src 'none'`；所有音频、粒子、PNG 照片卡片、创作者工作室重编码和 XP 存储均 100% 本地运行。
- **PII 清洗与脱敏模式**：密钥、令牌、邮箱、卡片和 12 位 AWS 账户 ID 在存储或渲染前被遮蔽；`botWorld.weeklyTrend`、`botWorld.rpg.v1`、`botWorld.creator.v1` 和 `botWorld.raid.v1` 强制严格 schema，零 PII。
- **XSS 安全 DOM**：完全使用 `textContent` 和 `createTextNode` 构建（零 `innerHTML` 或 `eval`）。

完整详情：[安全与权限参考](./docs/REFERENCE.md#security--permissions)。

---

基于 [MIT 许可证](./LICENSE) 授权。
