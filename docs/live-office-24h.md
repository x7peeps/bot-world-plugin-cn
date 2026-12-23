# Bot World CN：24 小时办公室采集手册

适用：Bot World 1.6.6 至 1.6.8。画面固定 **1920×1080 / 16:9**，上限约 20 帧/秒，保留办公室和宠物日常。插件不发起直播，不控制 OBS、抖音直播伴侣或摄像头，不读其它窗口，也不录屏、生成或管理本地录像。试播复盘仅用脱敏数据与运行指标。此前 OBS / B 仍是原有绿幕宠物条。

## 选源、开场和退出

1. 在 Bot World 点 OBS 旁的 **直播模式**；悬停在顶边呼出原工具栏，再开 **直播采集** 小菜单，点击 **启动办公室采集画面**。默认非真实直播且无弹幕、无 HUD。仅演练才勾选 **显示明确标注的测试预览与测试 HUD**。
2. 在同一小菜单复制私有采集地址，在**独立 Chrome 窗**的地址栏粘贴。不要把完整的链接放到命令行、截图、日志、聊天或公网。页面会移除地址片段，只在当前标签会话保留采集凭据。Chrome 应用窗口若没有方便的地址栏，使用只有这一页的专用 Chrome 普通窗口，裁掉窗口框即可，不要把凭据当作 `--app` 参数。Mac/Chrome 的窗口标题可能带前后缀，按画面而不是标题绑定。
3. 直播伴侣添加 **窗口捕获**，选专用 Chrome 窗口而不是 Orca、控制台、桌面或整个显示器。输出设 1920×1080，等比适配画布（不要拉伸宽高）。网页尺寸 1920×1080 固定且 Chrome 页面缩放应为 100%；Mac Retina / DPR 改变系统窗口的物理采样分辨率，不改变场景逻辑尺寸，检查采集预览确实是 16:9、清晰且不裁画面；如果操作系统的系统标题栏仍被采到，只裁掉标题栏，确认预览不含顶部工具条或标题。OBS 同理。画布不显示地址栏、按钮或控制台。软件抓取最小化窗口的行为由捕获端决定；建议不要最小化专用窗口，先在伴侣的本地预览看画面与空白保护，再决定使用，插件不会开启直播。
4. 停止时，**先切走或关闭采集端的这个窗口来源**。回采集小菜单点 **停止采集**；独立页收到停止 410 会变黑（链接保留），之后可关 Chrome 专用窗口。按 Esc 或再点原「直播模式」只是回到普通办公室，独立源继续运行。只有真正预览中看到干净画面才可据此搭台，不能把 CSS 隐藏当成桌面隐私保护。

参考：[抖音直播伴侣 Mac 版](https://streamingtool.douyin.com/docs/8uxkey2t_mac)；[窗口捕获指南](https://streamingtool.douyin.com/docs/guide_window)。本地浏览器与隔离 Orca 验收不等于已经实测抖音直播伴侣，也不等于已开播。

## Orca 切标签与专用 Chrome 备用

- Orca 的 Bot World 普通办公室和编辑器保留地图时，后台采用低帧绘制，前台用浏览器的正常绘制节奏。切走会释放键盘、触摸或拖动，保留办公室状态，不把演示、回放、宠物条变为后台常驻。主直播操作窗保持场景更新，仍暂停隐藏时的观众互动。
- 如果宿主彻底卸载了标签、系统不再合成覆盖窗口，插件无法维持那个窗口的系统捕获画面。直播采集优先推荐下方专用 Chrome 窗；把 Orca 主窗当操作界面，而不是需要一直采到的来源。
- 在 Mac 上手动新开只有独立采集画面的 Chrome 进程。下面是可选启动命令，不会改已有 Chrome 进程、配置或置顶，也不应在旧窗口仍作为直播源时关闭旧窗。命令不包含任何采集凭据；进入后再手动粘贴刚复制的私有链接。

```sh
profile="$(mktemp -d "${TMPDIR:-/tmp}/bot-world-capture.XXXXXX")"
open -n -a "Google Chrome" --args --user-data-dir="$profile" --new-window \
  --disable-backgrounding-occluded-windows --disable-renderer-backgrounding \
  --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion about:blank
```

这些开关只是尽力减少新进程的节流。Chrome/macOS 版本可能忽略一部分。不要最小化；机器休眠、Electron 卸载和伴侣窗口合成都不是插件可以保证的。请先确认伴侣本地预览画面仍动。**明确重置链接时先切走直播源**；旧链接收到永久撤销 401/403 后无法重新连接，但浏览器若被系统冻结，画面直到它下次执行才会更新。

## 长时间运行、断线和恢复

- 只监听 IPv4 `127.0.0.1:18767`，用于本地只读画面。端口被占用时显示「不可用」，不要为试播停止别人的进程。不会通过扫描其他端口、启动网络代理或访问云补救。只读固定资源、固定状态接口，拒绝跨来源/非本机/写请求；源页无摄像头、麦克风、文件浏览或回复工具。
- 画面在本机使用匿名色块/角色外观、工作/空闲等合成状态与随包地图，不显示真实名字、任务原文、显式对话、产物和控制台；按需固定模板型 HUD，不展示原始弹幕。缺少授权/批准/依赖时不传 HUD；预览明确标记非真实直播。弹幕认证凭据不进入此传输，独立采集链接也不用于弹幕认证。
- 独立采集用显示帧为主、低频计时器兜底，即使页面不在前台也请求新状态，停源后全部取消。工作进程进入后台或浏览器/采集软件休眠，仍可能降低帧率或中断；操作系统睡眠时不可保证连续抓取。保持独立窗口可绘制、预留机器资源、检查控台最后一次画面读取时间。不开启桌面级自动恢复或前台操作。采集进程只记录总数、有限的最近事件种类和时间，不落弹幕正文、令牌、URL 或绝对路径。
- 临时断开时只保留匿名、空闲办公室，清除旧互动、海报、字幕、歌词与数据牌读数。仍有效的原页按 2/4/8/16/30 秒退避重连，不刷新、不补播。收到 410 后遮黑并每 30 秒只读检查原能力，直到主人真正再次开启并收到匿名新状态；401/403 拒绝旧能力并停止。曾明确启动且未停止的源可随插件重启恢复原链接；捕获端不会自动开播、取得新权限或恢复私有语音。若宿主退出时原页未收到停止信号，短时不可保证完全黑屏，停留在无任务的匿名回退画面；如需确定停止播出，亦在伴侣侧切离该画面。
- 合成跑分：真实 1080p Chromium 使用 20 名角色、夜雨、状态轮换，使用 `python3 tools/capture-live-output.py … --seconds 600`，记录实际绘制 FPS、Chromium/CDP 主线程任务占比、JS 堆、进程 RSS/PID 与本地断连恢复。另用 `node --experimental-transform-types --expose-gc tools/live-output-accelerated.mjs …` 模拟 24 小时调度与退避，**不把加速模拟当作真实整日直播**。具体结果放本轮验收目录的 JSON。实测 600.5 秒、绘制 39 组，中位 15.59 FPS、主线程 33.16%、聚合进程 CPU 中位 35.6%、JS 堆 4.59–11.28 MiB；测试了批准的合成 HUD 与临时断连恢复。隔离 Orca 原生控台触发专用源并撤销后验证像素遮黑。没有真实连续 24 小时播出。

## 可选本机服务与隐私

直播伴随服务和 QQ 音乐桥接默认关闭，停用时不访问该服务。见[可选本机联动](local-live-integrations.md)。只有手动进入、核验且确认后才能测试短回复；不会在平台发言，不开启直播、不录屏、不播放音轨。匿名办公室采集无需任何伴随服务或 QQ。

### Browser source output resolution
Open the private Capture menu and choose the preferred output size (720p = 1280×720, 900p = 1600×900, 1080p = 1920×1080, or 1440p = 2560×1440). The preference is remembered. Choose **Copy capture link** and paste the new link into the streaming application's browser source; configure that source's width and height to match. Changing the preference does not alter, restart, or resize the currently attached source. The old link without resolution parameters remains 1080p. Treat copied links as local private capabilities, not shareable URLs.
The renderer allocates the selected pixel dimensions exactly, without multiplying by device pixel ratio. The same scene is centered, preserving its aspect ratio, and only scales down to fit a smaller viewport. A larger viewport will show margins, not an upscaled image. Existing capture drawing cadence (50 ms minimum frame interval, approximately 20 fps) remains unchanged; 1440p uses about 78% more canvas pixels than 1080p, so use 1080p/900p if the computer is busy. 4K is not offered. Real live-stream frame rate and encoder quality remain host-dependent.

### 持久采集链接 / Stable local source
- 首次明确选择新建（无旧链接才确认新建）时，插件 secrets:own 使用系统加密存储生成并读回 24 字节随机能力。普通存储仅留不含密钥的运行意图随机标记；两份记录必须吻合才自动恢复。没有记录默认关闭。端口冲突或加密存储失败不会接管端口、扫描端口或退回明文。停止优先立即遮黑；若两个存储同时无法保存停止，菜单明确报告未能持久保存，修复存储并重试停止后再退出。
- 若从历史随机链接版本升级且需要保留旧源：不要事先创建新链接，也不要点击旧版本 Stop。进入可信本机操作窗「直播采集 → 保留旧采集链接（一次性）」；首次选项直接可见，无需展开设置。旧面板发来的普通启动请求不会创建随机链接，只有明确确认新建才消耗首次导入机会。只粘贴自己的原始本机链接并确认恢复。输入遮蔽、仅本机处理、不显示/打印能力；仅接受精确 127.0.0.1:18767/capture/ 地址、合法分辨率查询及唯一随机能力片段，且仅在没有既有记录时允许一次。成功后同一旧源恢复，不需更改直播软件的来源地址。旧脚本若收到停止并已清除 sessionStorage 能力，请在伴侣用其**既有同一原始地址刷新一次**，而非更换地址；只有确实没有原链接可用才需最后一次复制新链接。
- 正常停止不会生成新能力；再次手动启动，或运行状态下插件更新、工作器重启，都沿用地址。自动恢复仅为匿名办公室画面，操作窗可手动选择“管理已恢复的采集”取得本次私有控制。只有“重置采集链接”确认后更换能力，旧地址收到 401/403 终止；不要把此选项当作正常停止。不要公开或转发链接。浏览器或伴侣冻结、宿主停机、端口冲突时不能保证零黑屏或恢复时长。

操作窗仅显示持久链接读回核验结果，不显示密钥。已有安全密钥记录的来源不会再显示首次迁移入口；例行更新、重新启动、停止再启动、复制或改变首选分辨率都沿用原密钥。不要为了恢复入口删除密钥记录。只有明确重置链接才更换。
