# Move the release board (private editor)

在可编辑的 `.botworld` 办公室文件里，退出直播模式后，拖版本牌左上角的小点把手。绿色表示可放置，红色放开会回原位；右下角是复位按钮。悬停牌面可看完整说明。位置随这份办公室文件保存，切换地图不改写原位置；直播界面和独立采集只读，不能拖。普通侧边栏因没有可写的办公室文件，只展示默认落点。

In an editable `.botworld` document, leave Live Mode and drag the dotted handle at the board’s top left. Green is an allowed spot; red returns to the previous spot. The lower right resets. Hover on the board to see the complete cumulative notes. The position is scoped to this office file and the stock Startup Office map. Live Mode and independent capture show coordinates only. The ordinary sidebar without a writable office file shows the authored default.

편집 가능한 `.botworld` 사무실에서 라이브 모드를 종료한 뒤 안내판 왼쪽 위 손잡이를 끌어 이동합니다. 초록색은 배치 가능, 빨간색은 원래 자리 유지입니다. 오른쪽 아래 버튼은 초기화합니다. 배치는 현재 사무실 파일에 보관되며 라이브 화면에서는 읽기만 가능합니다.

The board shows all seven cumulative shipped features through 1.7.7 in three groups, plus safe role labels from 1.7.8; idle walking already shipped in 1.7.1. Private hover lists the separate entries. A separately packaged, verified Catalog receipt may report a different published version than the running package; the tag alone does not supply a Catalog receipt. The movement validates a shared registered footprint against obstacles, protected lanes, doors, and nearby Token/cinema boards. Cinema boards are not draggable in this patch. This does not alter avatar routing or make every item editable.

## 当前整图摆放及版本更换（本地候选 item 463）

当前版位以实际仓库和同一办公室布局注册为准（上文旧1.7.8历史说明仅作背景）：私有编辑办公室可直接短按选中、拖动有合法落点的板体到空地、通过顶栏仓库收纳/恢复；已保存的位置同步只读直播与独立采集，不另设硬编码格位或重置现布局。原标题两行、左对齐连续更新序号、Token 牌旁默认落位继续保留；悬停显示项目完整名「Orca插件Bot World中文版开发」及白名单功能变化。实际包内 manifest 版本与该包增量更新是当前显示；只有受信打包 Catalog 发布凭证具有版本时，头行小字附已上线版本，不出现“目录发布待确认”或伪造发布。没有凭证保持原设计。

新视觉换板：插件私有存储仅记已经真实见过的当前版本和最高版本。首次启用此功能/新装只种下基线、不把未知历史说成升级；真正高于已见最高版本且成功持久化后启动共享约6秒的装饰维护 bot（视觉助手，不是伪造真实同事的任务）。从当前版本牌旁合法空地接近，旧牌抬起、交接、放下新牌，再退回。使用保存位置及实际 floor 约束；无合法通路/人物占位、拖动中、减弱动效、撤回或离线即静态新牌。回退及再次回到以前见过的版本都不重复播，所有画布共享一条有界时间戳，不增加新任务、音轨、网络依赖、权限或平台写入。只读采集从同一安全投影接收闭合的旧版本与时间窗，无内部存储信息/编辑控件；重连/过期不补播。此本地提交不改正式版本号、不宣称已发布；待下一次正式发版时依真实包版本更新摘要和验收。

The current stockroom/direct-drag layout persists per office and shares read-only capture geometry. A proven forward package update can animate one short decorative maintenance helper at the saved board, never inventing an actual coworker/task. A fresh installation just initializes its version baseline, rollback never replays. Static fallback on blocked routes or reduced motion. Only a verified bundled Catalog receipt supplies a published version; no pending status.

현재 창고/직접 배치 위치는 사무실별 저장되며 읽기 전용 방송 화면과 공유됩니다. 실제로 확인한 더 높은 패키지 버전만 짧은 장식용 교체 동작을 실행하며, 첫 설치는 기준을 저장하고 롤백에서는 재생하지 않습니다. 길이 막히거나 동작 줄이기가 켜지면 새 안내판을 정적으로 보여 줍니다. 출시 버전은 검증된 번들 Catalog 영수증이 있을 때만 표시합니다.
