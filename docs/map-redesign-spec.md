# Bot World 中文版 — 地图重设计规格（坐姿/宠物兼容）

> 目标：为 GPT 的 dots 图像工具提供可直接执行的美术规格，解决“底图凳子/椅子与 sit.png 自带椅子重叠、宠物坐凳子被踩在底下”的问题。
> 本文件只描述视觉与坐标契约，不含正式图；正式图由指定工具生成后替换 `assets/themes/*/bg.jpg`。
> 现状诊断叠层（**非**正式图、程序绘制、零图像额度）在 `docs/map-layout-overlays/*-before.jpg`：红框=14 个常规坐席占用框，蓝框=6 个溢出坐席，红点=坐席互相重叠，黄圈=landmark 净空。

## 1. 问题诊断（已用代码与图像确认）

1. 角色坐姿精灵 `assets/characters/*/sit.png`（192×192 RGBA）**自带一把带滚轮的办公椅**（见 `ddochi/sit.png`）。
2. 四张主题底图 `assets/themes/*/bg.jpg`（1376×768）在桌子旁**也画了办公椅/凳子**，且 startup 休息区还有三个豆袋。
3. 当前实现用 `SEATED_SEAT_OFFSETS`（按主题 × slot）把精灵椅子挪到底图椅子上对齐；这只能缓解，无法消除双重椅子：
   - 精灵椅子与设计大小约 90×90 design px；两个座位中心距离 < 90px 时椅子精灵互相重叠。
   - 实测当前偏移后的座位中心，存在多组重叠（见下表），说明靠偏移无法根治。
4. “宠物坐凳子被踩在底下”即：宠物/角色坐在底图凳子上，但 sit 精灵的椅子画在更高层，把底图凳子完全盖住，视觉上像凳子被踩扁。
5. 15 人溢出座位（`overflow_grid`）没有底图椅子，使用默认偏移 `[0,8]`，在重设计地图里必须有明确“备用凳/长椅”区域，否则溢出角色悬空。

### 当前 sprite-chair 重叠（诊断基线，提交 7e85617）
| 主题 | 重叠座位对 (slot,slot) | 中心距(design px) |
|---|---|---|
| startup_office | (0,11)=26, (4,13)=91 | 26, 91 |
| corporate_office | (1,12)=63, (2,4)=54 | 63, 54 |
| cozy_cafe | (1,11)=40, (8,13)=93 | 40, 93 |
| cyber_ops | (1,4)=27, (3,12)=54, (5,11)=37 | 27, 54, 37 |

额外发现（新地图必须一并修复）：
- startup_office 的溢出座位 14、17 离 Owner Desk 分别只有 95px、83px（要求 ≥ 136px）。
- cozy_cafe 溢出座位 17 与常规座位 9 中心距仅 52px；cyber_ops 溢出座位 18 与常规座位 11 中心距仅 80px（要求 ≥ 96px）。
- 因此溢出区不能简单平移，需在新地图中重新规划为独立长椅/地垫排，与 14 个常规座位和 landmark 同时保持净空。

## 2. 设计决策（治本）

**底图不再画任何单人办公椅/凳子/豆袋。** 由 `sit.png` 精灵自带的椅子作为唯一椅子图层。底图只提供桌子、桌面物品、地毯、动线、宠物窝/长椅等**不与坐姿椅子共享同一像素区域**的静态元素。

这样：
- 每个坐姿角色 = 一把精灵椅子，永远只有一层椅子，不会“凳子被踩在底下”。
- 宠物（独立 terrarium 视图）与办公室视图分离；办公室地图中的宠物窝/长椅画在休息区，作为视觉元素，角色坐席不与之重叠。
- 15 人溢出位有专用“长椅/吧台凳排”，与精灵椅子对齐；`SEATED_SEAT_OVERFLOW_OFFSET` 调整为新长椅的坐点偏移。

## 3. 画布与分层（所有主题统一）

- 画布：1376 × 768 px，等距 2:1 视角（与现有 4 张 bg.jpg 一致），暖色像素/手绘混合风格。
- 固定 landmark 坐标（不得被装饰遮挡，留出 ≥ 40px 净空）：
  - `bossDesk` / Owner Desk：约 (825, 215)
  - `officeDoor` / Entrance：约 (1140, 625)
  - `automationBoard` / Automation Board：约 (175, 320)
- 严格分层（自下而上）：
  1. L0 地板与地毯
  2. L1 桌子、柜子、植物、墙饰、宠物窝/长椅（**不含任何单人椅/凳子**）
  3. L2 坐姿/站姿角色与子工作者精灵（运行时绘制）
  4. L3 状态气泡、徽章、HUD、拖拽反馈（运行时绘制）
- 底图中任何 L1 元素的**占用区**不得与下表“坐席占用框”相交（见第 5 节精确坐标）。

## 4. 坐席几何（design px）

- 单个坐姿精灵脚点 = 当前 `botDesks[i].x + worker_offset + SEATED_SEAT_OFFSETS[theme][i]`（见 `src/desk-facing.test.ts` 与 `shared/assets-catalog.ts`）。
- 精灵椅子视觉占用框（以脚点为底中心）：宽 96、高 96，向上延伸；即矩形 `[x-48, y-96, x+48, y]`。
- 两个坐席框的中心距必须 ≥ 96px（验收硬约束）。
- 坐席框不得与 bossDesk / officeDoor / automationBoard 的 40px 净空框相交。
- 14 个常规座位 + 6 个溢出座位（第 15–20 个 bot）。溢出网格参数见 theme.json 的 `overflow_grid`（stepX ≥ 124, stepY ≥ 74, cols=3）。

## 5. 每主题坐席锚点（运行时现状，重设计底图需围绕这些锚点留空）

下表为“精灵椅子脚点”（= desk + worker_offset + seated offset），底图在这些点周围 96×96 内不得有椅子/凳子/豆袋：

### startup_office
`(278,440) (418,528) (648,291) (783,338) (180,670) (775,673) (306,716) (495,695) (639,777) (909,753) (97,534) (232,466) (545,573) (236,598)`
溢出网格起点 (905,155)，步长 132×74，3 列 → `(905,155) (1037,155) (1169,155) (905,229) …`

### corporate_office
`(470,291) (823,484) (271,448) (618,340) (242,403) (626,496) (439,548) (1127,473) (698,678) (538,641) (499,382) (38,504) (781,531) (875,594)`
溢出网格起点 (890,160)，步长 130×74，3 列。

### cozy_cafe
`(272,438) (433,333) (112,465) (618,400) (767,460) (383,602) (545,555) (752,650) (605,713) (985,521) (432,486) (413,370) (468,672) (623,616)`
溢出网格起点 (885,390)，步长 126×86，3 列。

### cyber_ops
`(460,298) (665,383) (198,413) (355,483) (605,450) (975,461) (1105,519) (613,587) (747,667) (450,563) (835,547) (1055,421) (355,421) (695,478)`
溢出网格起点 (855,280)，步长 126×86，3 列。

> 注意：上表由现有 theme.json + SEATED_SEAT_OFFSETS 计算得出；若 GPT 重画地图后需要微调 theme.json 的 desk/offset，请同步更新本节与 `SEATED_SEAT_OFFSETS`。

## 6. 给 GPT / dots 的美术提示词（可直接复制）

### 6.1 主提示词（每张主题图分别生成）

> Redesign the office background for an isometric 2:1 pixel-art/hand-drawn hybrid game scene, canvas 1376×768, matching the warm lighting and palette of the current Bot World theme **{theme_name}**. Keep the same camera angle, floor perspective, desks, monitors, plants, wall art, and landmarks at the same positions as the reference image. **CRITICAL: Remove every office chair, stool, beanbag, and seat from the entire background.** No chairs anywhere — the game renders its own animated seated characters with their own chairs at predetermined screen coordinates. Desks must have clear floor space in front of them (see attached coordinate overlay) where those chairs will be placed at runtime. Keep a small pet bed / rug in the lounge area as a decorative prop only, clearly separated from desk seating zones. Maintain the landmark objects (owner desk, entrance door, automation board) unobstructed with at least 40px clearance. Do not add any text labels. Preserve the original art style, line weight, and color grading. Output: flat 2D PNG/JPEG, no transparency needed, exact 1376×768.

### 6.2 坐标叠层提示词（给 dots 的参考图）

> Generate a transparent 1376×768 overlay matching `docs/map-layout-overlays/*-before.jpg`, marking 20 seated-character occupancy boxes as 96×96px rounded rectangles with 50% red fill and 2px white border, centered on the runtime seat anchors listed in the spec. Also mark the three landmarks with 40px-clearance rings. This overlay is for layout verification only; do not include it in the final background.

### 6.3 溢出长椅提示词

> Design a single row of 6 simple stools/bench seats suitable for the isometric office scene, matching {theme_name} palette, evenly spaced 126px apart horizontally and 86px vertically in a 3-column grid, with no characters, no text, transparent background. These will be placed in the overflow area; the runtime seated sprites include their own chairs, so draw only flat floor markings / empty parking spots, not physical chairs.

## 7. 验收清单（验收脚本见 `src/map-layout.test.ts`）

- [ ] 四张 `bg.jpg` 替换后，人工检查任意 14 常规座位 + 6 溢出座位：看不到两把椅子叠在一起。
- [ ] 每个坐席 96×96 框内，底图无椅子/凳子/豆袋像素（视觉检查 + 坐标叠层比对）。
- [ ] 坐席两两中心距 ≥ 96px（自动测试）。
- [ ] 坐席与 landmark 40px 净空不相交（自动测试）。
- [ ] 溢出座位 15–20 在底图有明确地面标识（空位/地垫），角色不悬空。
- [ ] sit-sprite 现有测试（sit.png 回退、镜像、偏移、worker 0.72 缩放、owner 漫游）全部通过。
- [ ] panel/editor 三主题切换后截图各一张，提供前后对比。

## 8. 不做的事

- 不修改后台、不发布、不合并到 main（由主控处理）。
- 在 GPT/dots 工具与额度确认前，不生成正式图、不替换 `assets/themes/*/bg.jpg`。
- 不删除/重命名 sit.png（角色自带椅子是唯一椅子图层）。
