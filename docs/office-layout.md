# Arrange the Startup Office / 摆放初创办公室 / 스타트업 사무실 배치

## 中文

1. 打开可编辑的 `.botworld` 文件，选择「初创办公室」，退出直播、回放、演示和宠物视图。左下「摆放物品」进入。
2. 拖动物件轮廓或先在列表选择。红色禁止、绿色可放；落点按八个设计像素吸附。方向按钮可微调一格，「撤销上一次」可回退最近移动，「复位所选」回本物件默认位置。完成后点「完成摆放」或 Esc。
3. 保存的是这间办公室文件。直播控制窗和独立采集只接收最终合法位置，不显示编辑器、网格、拖放手柄，也不能写入位置。不同 `.botworld` 文件不共享布局。

本版可摆放 13 件：Token 牌（已启用时）、版本牌、双电影灯箱（未隐藏时）、摄影展台、街机、唱片机、动感单车、沙发、书架、瑜伽/拉伸垫和哑铃。已存在的照片、海报授权数据以及旧坐标保留。有角色使用的设施不能搬动；有角色的落点、门墙、工位、保护通道和无法通行的落点均拒绝。书架、沙发等过大的物件只在能容纳整组及其出入口的空地上可放；搬移这些旧背景物件会用同一时段原图的小块地毯或地板修补原位，可能看出纹理接缝。

固定建筑（墙窗、门、主管和同事工位、自动化板、与墙相连的咖啡水槽）、季节布景、固定装饰、其他地图和自定义背景本版不开放。新增可放物件在注册表填写尺寸、默认锚点、访问和渲染数据后默认是可移动的；只有标明固定理由的项目不进入编辑列表。

## English

Open an editable `.botworld` Startup Office and choose **Arrange office**. Drag an outline to empty floor, or select an object and use the arrow buttons. Green means the complete object fits; red means the move is rejected. **Undo last move**, **Reset selected**, and **Done arranging** are available. A room stores its own settings. Live and capture read only the committed layout, without editor controls.

This release covers the token display, release board, two movie lightboxes, photo corner, arcade, record player, bikes, sofa, shelves, yoga pad, stretching pad, and weights. Busy fixtures, fixed workstations, exit or service walls, seasonal props, custom backgrounds, and other themes cannot be moved. Large objects require space for their full shape and reachable seats. Relocating a formerly painted piece restores its old floor with matching local textures, where a seam may be visible.

## 한국어

편집 가능한 스타트업 사무실 `.botworld`에서 **사무실 배치**를 누릅니다. 빈 바닥으로 끌거나 목록에서 물건을 골라 화살표로 옮깁니다. 초록색은 이동 가능, 빨간색은 이동 불가입니다. **마지막 이동 취소**, **선택 항목 초기화**, **배치 완료**를 사용할 수 있습니다. 일반 화면, 라이브, 읽기 전용 캡처가 저장 위치를 공유하지만 캡처에는 편집 도구가 보이지 않습니다.

토큰 보드, 공지판, 영화 라이트박스 두 개, 사진 전시대, 오락기, 턴테이블, 자전거, 소파, 책장, 요가 및 스트레칭 매트, 덤벨 배치를 지원합니다. 사용 중인 시설, 벽과 출입구, 고정 책상, 벽에 연결된 카운터, 계절 장식, 다른 테마 또는 사용자 배경은 이동할 수 없습니다. 가구가 크면 접근로와 좌석에 맞는 공간이 필요합니다.

## 1.7.25 stockroom and direct placement
In an ordinary editable startup office, drag placed objects directly (a short click still selects or uses the original interaction). The stockroom icon beside Creator Studio in the existing top toolbar opens the private compact drawer: drag a stock card straight onto the floor. Selected storable objects reveal one contextual recall action; click away or Esc to hide it. Undo/reset/backup and accessible keyboard placement remain in the drawer. A stored board retains its material and previous anchor. The modern inventory validates actual physical shapes, boundary and door access, not historical broad lane keepouts. A moved fixture frees its former position. Committed inventory feet also participate in navigation. The capture viewer and Live Mode never show these editing controls.

## 1.7.26 selected office synchronization
The saved editor document remains authoritative. Live Mode in that editor uses its exact layout and stock. A capture-owning editor publishes a validated complete layout after the host document flush, and the worker restores the last explicitly selected anonymous layout before its existing capture listener. Another workspace never replaces that selection merely by editing. To select another office, use the private Live Mode menu's explicit same-link office action. See [1.7.26](releases/1.7.26.md).

Pointer drag and stock placement now save the exact nearest design pixel. Existing grid and historic coordinates remain valid. Only route search and suggested keyboard placement use the coarse grid. Actual physical limits and reachability remain enforced.

## 1.7.31 registered freestanding objects / 独立摆件 / 독립 장식

The same private stockroom now includes both café tables (each tabletop plant moves as part of that table), the gym roll holder, and the decorative tree. These four extend the existing sixteen supported objects. Drag an existing object directly; select it to recall, then drag the card back out of stock. Undo and the last local inventory backup preserve the exact previous anchor. The tree is an owner-managed decoration even outside the seasonal animation period; store it whenever wanted. Its physical footprint, actual guest gathering and virtual owner access, and seasonal gift drop points move together. Returning it clears the target and previous occupied floor. A moved/stored table also removes the original footprint and uses a silhouette-only repair from the corresponding bundled backdrop, not a rectangular overlay.

The walls, windows, threshold, assigned work desks and plumbing-connected coffee bar are still fixed. Baked wall-side foliage and the intertwined sofa-side plant are not represented as independently layered objects; moving them would require their actual artwork layers rather than cropping the surrounding scenery. No arbitrary old bay prevents the remaining registered props from using actual clear floor. New stockable display/decor objects are registered in the same geometry registry and automatically join inventory; the new artwork still needs its own layer/contour and localized label. Live Mode and the same independent capture remain read-only and use the saved selected office.
