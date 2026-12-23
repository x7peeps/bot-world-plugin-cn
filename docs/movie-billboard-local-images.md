# Local movie lightbox images / 本机电影灯箱图像 / 로컬 영화 라이트박스 이미지

## Operator setup

1. In the normal, non-redacted owner office, open **Creator Studio (U)**. The new **Movie lightboxes · Local settings** section is separate from avatar/background exports.
2. In the left **Left poster** row, choose the owner-provided JPEG using the local file picker. Leave the optional internal label blank or enter one for yourself, confirm the image is permitted for public display and contains no private information, and click **Import and display**. The first approved import is saved automatically as that slot's restore default. To replace that default deliberately, select **Also save as the restore default**. Original files are never modified.
3. The right row is **Right poster**. Without an approved local image it shows the same neutral, text-free picture frame as the left. Do not substitute an unlicensed promotional image, pretend a chart is connected, or place the source image in the public plugin archive. Use the same import confirmation in that slot once rights for the intended display are established.
4. Each lightbox has its own optional private label and visibility controls, restore-default, replacement, and removal of its plugin-owned pixel copy. Editing a label does not change or disclose the picture's label in the office. The original image remains untouched; the owner's private import is not part of a Creator Studio pack export.
5. Only the approved pixels are displayed in ordinary, live-operator and independent capture scenes. The old title and caption space increases the picture from 44×50 to about 50×57 design pixels without changing either lightbox's position or proportions; the file picker and edit controls never enter the capture projection. Turning off the existing global movie billboard setting hides both. Changing a local poster does not contact a film service or change the live capture source. Capture transport loss drops the previously approved poster pixels until a fresh projection arrives.

Only choose an already authorized local JPEG/PNG/WebP still up to 4 MiB, 4096px each side and bounded total pixels. The private browser checks file signatures and dimensions, then uses local image decoding and a ratio-preserving contain fit on a fixed **88×100** canvas (the same bounded cache as before; older imported images remain usable). It sends only opaque RGB565 pixels encoded as bounded Base64, explicit approval, and an optional safety-checked label kept in the private plugin store. No original image, EXIF, filename, path, URL, HTML or script is stored or projected. The public scene contains no label field. Only a private owner panel/editor may write the plugin's own poster store; the capture window cannot edit. The capture scene validates that record again and bounds total scene size to 56 KiB (two fixed-length pixel assets plus the original bounded scene).

In an editable Startup Office file you can also use [the separate grip and reset for each lightbox](movie-board-placement.md). The approved image follows its stable owner/cinema slot, including the drag preview; position and image restoration are separate. A hidden lightbox has no editing grip until shown again. It does not connect a real cinema chart. It intentionally has no private source path or third-party image in the distributed plugin. Import the intended owner image once, at a safe time outside the broadcast operator window. No production import or live change has been made by this patch.

## 中文操作摘要

普通工作窗取消隐藏隐私模式后，按 **U** 打开创作工坊 → **电影灯箱 · 本机设置** → 左牌选择主人授权图片，内部标签可留空，勾选公开展示确认，然后点击导入。首张授权图片自动成为该牌恢复默认图；后续换图可选是否覆盖默认，两个牌的素材、内部标签和显示开关互相独立。未导入时左右均只显示无字图框，不做电影榜单，不联网。普通、直播和独立采集只画获准的图像，不显示新旧标题；图面扩大约 29%，不改变牌体占地、不需重新导入；内部标签不进入匿名投影。

## 한국어 요약

일반 소유자 오피스에서 **U** → 창작 스튜디오 → 영화 라이트박스 로컬 설정을 열고 표시 권한이 있는 실제 로컬 이미지를 골라 승인 후 가져옵니다. 첫 이미지는 복원 기본값으로 보관되며 좌우 라이트박스는 서로 독립적입니다. 원본과 메타데이터는 전송되지 않고 승인된 작은 픽셀 이미지만 방송 화면에 표시됩니다. 선택 사항인 내부 라벨은 공개 장면에 전달되지 않습니다. 오른쪽 포스터의 표시 권한이 없거나 파일이 없으면 텍스트가 없는 빈 틀을 표시합니다. 실제 영화 순위 연결은 별도의 작업입니다.
