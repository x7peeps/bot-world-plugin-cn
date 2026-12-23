# Move the two cinema lightboxes / 移动两块电影灯箱 / 영화 안내판 이동

In a writable `.botworld` office document, exit Live Mode and drag either lightbox by its top-left dotted handle (mouse or touch). Green positions can be placed; invalid red positions return to the saved spot. Use the little reset symbol at the bottom right of either stand to restore only that stand. The two stands keep their artwork roles when moved. This saves to the current office document. Live operator and independent capture display the committed placement without any handles.

在可编辑的办公室文件中退出直播，用鼠标或手指拖灯箱左上角小点；绿色可放，红色放开回原位。各自右下角的复位按钮只复位这一块灯箱。摆放跟随当前办公室文件保存，另一块灯箱不动。直播和独立采集只显示保存后的灯箱位置，不显示编辑控件。

편집 가능한 사무실 파일에서 라이브 모드를 종료하고 각 안내판 왼쪽 위의 점 손잡이를 끌어 옮깁니다. 빨간 위치는 저장되지 않으며 오른쪽 아래 버튼은 그 안내판만 초기화합니다. 라이브 및 캡처에는 편집 도구가 표시되지 않습니다.

Both use the same eight-pixel grid, floor bounds and reserved clearance as the release board, check the other stand, the Token and release boards, and continue to protect the furniture, door and walking lanes. The original authored lower-left positions remain defaults. When other saved props genuinely occupy a default, that stand picks an available default near the left floor without overwriting the document.

This patch changes placement only: it works with the original bundled illustrations and does not import, fetch, decode, publish or change poster art. Real Orca mouse/touch interaction and live capture synchronization need short isolated acceptance after merge; pure stage and local transport have synthetic coverage.
