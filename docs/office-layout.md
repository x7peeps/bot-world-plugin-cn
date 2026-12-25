# Arrange the Startup Office / 摆放初创办公室 / 스타트업 사무실 배치

## 中文（当前用法）

1. 打开可编辑的 `.botworld` 文件并选择「初创办公室」；退出直播、回放、演示和宠物视图。普通办公室里直接拖动已经摆好的可移动物件，不必另进编辑模式。也可点击顶部工具栏的「仓库」图标，从抽屉直接拖出库存卡片放到实际空地。
2. 绿色落点合法，红色表示物件、墙、必要通道或工位冲突；非法松手不改变原位置。落位精确到一个设计像素，不强制八像素吸附。短点选中物件后才出现「收回」按钮，点空地或 Esc 收起。仓库保留撤销、复位、布局备份和键盘放置操作，收回物件时素材及原锚点不丢。
3. 这间办公室的已保存布局及库存会同步到同一选定办公室的直播模式和独立只读采集；直播/采集不显示仓库或编辑控件。另一文件或工作区不会覆盖当前直播布局，切换采集办公室时使用明确的同链接选项。

已注册的牌、电影灯箱、成果展板、摄影棚、办公室家具及独立摆件都按实际可用空地摆放。包括最近新增的两张咖啡圆桌、健身收纳筒和圣诞树。设施访问点、树下集合及礼物位置随合法锚点移动；收回圣诞树时访客在合法空地集合而不是使用不存在的树。墙窗、门口通行、固定工位和连墙水槽仍受保护。使用中的设施及碰撞或不可达落点不允许搬移；新增可移动对象需登记实际尺寸、图层、锚点及通行数据。

## English (current guide)

Open an editable Startup Office `.botworld` in ordinary mode. Drag placed objects directly, or click the stockroom icon in the existing top toolbar and drag a stock card straight to real empty floor. Green is valid; red means a physical collision, boundary or required access restriction, so releasing there keeps the original position. Save to the nearest design pixel, without a forced eight-pixel snap. A short click selects the object and reveals its recall action; click away or press Esc to dismiss it. The private stockroom also preserves undo, reset, layout backup and keyboard placement. Recalled objects retain their materials and prior anchor.

The same saved office and stock appear in Live Mode and read-only capture without editing controls; another document or workspace cannot overwrite the selected capture. Choose another office explicitly using the same-link option. Registered props, including the two café tables, gym roll holder and decorative tree, can move; access points, guest gathering and festive gift positions follow legal placement. When the tree is stored, guests use safe empty floor instead of a nonexistent tree. Structural walls, windows, the necessary doorway, assigned workstations and plumbing remain fixed; occupied fixtures and invalid or inaccessible placements are rejected. New movable objects need their real geometry, artwork layers, anchor and access data in the registry.

## 한국어 (현재 안내)

편집 가능한 스타트업 사무실 `.botworld`의 일반 화면에서 배치된 물건을 바로 끕니다. 기존 위쪽 도구 모음의 보관함 아이콘을 눌러 보관함 카드도 바로 빈 바닥으로 끌 수 있습니다. 초록색은 이동 가능, 빨간색은 충돌·경계·필수 통로 제한이며, 잘못된 위치에 놓으면 원래 위치가 유지됩니다. 8픽셀 강제 스냅 없이 디자인 1픽셀 단위로 저장합니다. 짧게 클릭해 선택한 물건에만 회수 버튼이 나타나며 빈 바닥이나 Esc로 닫습니다. 비공개 보관함에서 실행 취소, 초기화, 배치 백업과 키보드 배치를 사용할 수 있고 회수한 물건의 소재와 기존 위치를 유지합니다.

동일한 사무실의 저장 배치와 보관함 상태가 라이브 및 읽기 전용 캡처에 반영되고 편집 도구는 표시되지 않습니다. 다른 문서·작업 공간이 현재 방송 사무실을 덮어쓰지 않으며, 사무실 전환은 동일 링크 옵션에서 명시적으로 선택합니다. 등록된 가구와 전시물, 카페 원탁 두 개, 운동 매트 보관통과 트리를 이동할 수 있습니다. 이동하면 접근 지점, 트리 모임 및 선물 위치가 함께 바뀌며 트리를 회수하면 안전한 빈 바닥에서 기다립니다. 벽·창·필수 출입 통로·고정 책상·배관은 고정되고 사용 중인 시설·충돌·접근 불가 위치는 거부됩니다. 새 이동 물건은 실제 크기, 레이어, 기준점과 접근 정보를 등록합니다.

## Historical implementation notes / 历史实现 / 이전 버전 설명

## 1.7.25 stockroom and direct placement
In an ordinary editable startup office, drag placed objects directly (a short click still selects or uses the original interaction). The stockroom icon beside Creator Studio in the existing top toolbar opens the private compact drawer: drag a stock card straight onto the floor. Selected storable objects reveal one contextual recall action; click away or Esc to hide it. Undo/reset/backup and accessible keyboard placement remain in the drawer. A stored board retains its material and previous anchor. The modern inventory validates actual physical shapes, boundary and door access, not historical broad lane keepouts. A moved fixture frees its former position. Committed inventory feet also participate in navigation. The capture viewer and Live Mode never show these editing controls.

## 1.7.26 selected office synchronization
The saved editor document remains authoritative. Live Mode in that editor uses its exact layout and stock. A capture-owning editor publishes a validated complete layout after the host document flush, and the worker restores the last explicitly selected anonymous layout before its existing capture listener. Another workspace never replaces that selection merely by editing. To select another office, use the private Live Mode menu's explicit same-link office action. See [1.7.26](releases/1.7.26.md).

Pointer drag and stock placement now save the exact nearest design pixel. Existing grid and historic coordinates remain valid. Only route search and suggested keyboard placement use the coarse grid. Actual physical limits and reachability remain enforced.

## 1.7.31 registered freestanding objects / 独立摆件 / 독립 장식

The same private stockroom now includes both café tables (each tabletop plant moves as part of that table), the gym roll holder, and the decorative tree. These four extend the existing sixteen supported objects. Drag an existing object directly; select it to recall, then drag the card back out of stock. Undo and the last local inventory backup preserve the exact previous anchor. The tree is an owner-managed decoration even outside the seasonal animation period; store it whenever wanted. Its physical footprint, actual guest gathering and virtual owner access, and seasonal gift drop points move together. Returning it clears the target and previous occupied floor. A moved/stored table also removes the original footprint and uses a silhouette-only repair from the corresponding bundled backdrop, not a rectangular overlay.

The walls, windows, threshold, assigned work desks and plumbing-connected coffee bar are still fixed. Baked wall-side foliage and the intertwined sofa-side plant are not represented as independently layered objects; moving them would require their actual artwork layers rather than cropping the surrounding scenery. No arbitrary old bay prevents the remaining registered props from using actual clear floor. New stockable display/decor objects are registered in the same geometry registry and automatically join inventory; the new artwork still needs its own layer/contour and localized label. Live Mode and the same independent capture remain read-only and use the saved selected office.
