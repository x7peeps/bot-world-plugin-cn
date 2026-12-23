# Owner stroll · 主人空闲走动 · 오너의 짧은 산책

## Behavior and bounds

- In the mounted Startup Office, a visible, focused operator window, or the visible current capture-owning operator window, can pick an authored central-floor bay after **600 seconds** without local pointer/wheel/key input. An attempted walk may be skipped if the destination or route cannot be confirmed clear. A new attempt waits at least 20 seconds; completed short walks are spaced by at least 50 seconds. No clock runs in the capture view.
- Input immediately cancels just the automatic path and leaves the owner at their current foot position. Long sofa rest never wakes, and manual routes, facility activities, party interactions, reduced motion, protected modes and held pointer drags are not overridden. A new hidden window/session waits a full idle interval.
- The planner checks authored walls and furniture, doorway, music/sofa/seasonal and caption reservations, the token board footprint and current visual actor positions. On a blocked route the owner stops rather than crossing the obstruction. It uses one wake timer, bounded route attempts, and the existing stage animation path limited to about 30 updates/s for automatic movement. Capture receives only the same anonymous pose, with no new controls, sound, input logging, timer or data source.

## 验收 · Checks · 확인

- **普通 / Live Mode / capture:** in an isolated Startup Office, use a fake monotonic clock for the 599/600-second boundary. In a quiet real session, switch between the ordinary office and Live Mode, then compare the anonymous read-only capture: the pose is shared, not a second actor. Check dark/bright views and captions. A hidden or unfocused non-owning tab cannot begin walking.
- **Long sofa / 长躺 / 소파 휴식:** start long sofa rest before the idle deadline, wait past it, and confirm both public and private views keep the resting pose. Mid-walk input, a scroll or zoom, a held drag, a blocking actor, or a preference change to reduced motion stops the automatic target without teleporting.
- The fake-clock and geometry checks don't measure native Orca frame rates, platform preview sources, or the exact display of owner motion on an already-running broadcast. Review those in a short isolated window before release.

简体中文：在可见的初创办公室里空闲满十分钟，主人才会择路短走。长躺保持，手动输入立即接管，采集只镜像，不读键盘记录或另跑动画。

한국어: 보이는 스타트업 오피스에서 10분간 조작이 없을 때만 잠깐 걷습니다. 소파 휴식은 유지되고 수동 조작이 즉시 우선합니다. 캡처는 같은 익명 자세만 표시하며 입력 기록이나 별도 이동 경로가 없습니다.
