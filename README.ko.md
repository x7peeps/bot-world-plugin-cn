[English](./README.md) · **한국어** · [中文](./README.zh-CN.md) · [전체 레퍼런스](./docs/REFERENCE.md)

# Bot World for Orca

**Orca 봇과 실시간 서브 워커의 협업을 아이소메트릭 가상 사무실, 포켓 펫 테라리움, 방송용 크로마키 펫 바, 로컬 봇 RPG로 시각화합니다 — 선택한 봇에게 바로 메시지를 보낼 수 있으며 외부 네트워크 통신이 없습니다.**

![Version 1.4.0](https://img.shields.io/badge/version-1.4.0-2563eb) ![Orca >= 1.4.265](https://img.shields.io/badge/Orca-%3E%3D1.4.265-0f766e) ![License MIT](https://img.shields.io/badge/license-MIT-475569) ![Privacy First](https://img.shields.io/badge/privacy--first-zero%20external%20network-16a34a)

![Bot World live preview](assets/showcase/preview.gif)

*가상 사무실, 보스 레이드 & 포모도로 코옵(`X`), Git 히스토리 극장(`Y`), 포켓 펫 테라리움(`G`), 방송용 크로마키 바(`B`), 크리에이터 스튜디오(`U`), 봇 RPG(`V`/`H`/`K`), 빠른 전송·결정 응답, 멈춤 감시, 24시간 리포트(`I`)를 Orca 안에서 모두 로컬로 실행합니다.*

## 빠른 시작

1. **설치**: Orca 플러그인 카탈로그에서 설치하거나 로컬 저장소로 불러옵니다.
   ```sh
   orca plugin install x7peeps/bot-world-plugin-cn
   ```
   ```sh
   git clone https://github.com/x7peeps/bot-world-plugin-cn.git && cd bot-world-plugin-cn && orca plugin dev load .
   ```
2. **화면 실행**: Orca 상태 표시줄의 **Bot World**를 눌러 사이드바 패널을 표시하거나, **새 파일 → 새 봇 월드 보드(`.botworld`)**로 2단 전체 오피스와 24시간 타임라인을 실행합니다.
3. **즉시 체험**: 봇이 없는 워크스페이스에서 **데모 오피스 체험**(또는 상단 **데모** 버튼)을 누르면 CLI 쓰기 없이 애니메이션, RPG 책상 소품, 포켓 펫, 방송용 크로마키 바, 크리에이터 스튜디오를 바로 시험할 수 있습니다.

> 1.4.0은 로컬 검토용 버전입니다. 카탈로그와 공개 저장소에는 이전 버전이 표시될 수 있습니다. 이 작업 트리를 시험하려면 루트에서 `orca plugin dev load .`을 실행하세요.

## 1.4.0 · 기념일 장식

중국, 한국, 미국과 국제 기념일을 아우르는 23가지 테마가 추가됐습니다. 기념일 3일 전부터 의상과 장식이 나타나고 기념일이 끝나면 자정에 사라집니다.

사무실의 **기념일 장식**에서 장식을 켜거나 끄고 여러 지역과 시간대를 선택하거나 테마를 미리 볼 수 있습니다. **자동**을 선택하면 달력으로 돌아갑니다. 크리스마스의 빨간 모자와 눈꽃, 선물 상자를 찾아보세요. 모든 그림은 플러그인에 포함됩니다.

**꽃잎 사무실에서 동료를 끌 때** 다른 동료가 지나가도 처음 누른 동료가 계속 선택됩니다. 드래그를 시작한 마우스나 손가락으로만 동료를 옮길 수 있습니다. 들어 올린 동료는 가구에 가려지지 않습니다. 다른 창이나 탭으로 전환하면 드래그가 취소되고 다른 동료들은 원래 경로를 따라 이동하던 지점부터 계속 걷습니다.

말풍선은 말하는 동료의 머리 바로 위에서 함께 움직입니다. 동료를 시설에 놓으면 시설을 이용하고, 빈 바닥이나 다른 사람이 앉아 있는 의자에 놓으면 자기 자리로 돌아갑니다.

`.botworld` 편집기에서 동료를 배정되지 않은 자리로 끌어 옮길 수 있습니다. 휴식 중인 동료의 자리로 끌면 두 사람이 자리를 맞바꿉니다. 쉬고 돌아온 동료는 옮긴 동료가 원래 앉던 자리에 앉습니다. 책상 위 소품은 각자 주인을 따라갑니다. 패널에서는 좌석 배치가 바뀌지 않습니다.

**일이 먼저입니다.** 한가한 동료는 돌아가며 소파, 커피 바, 책장, 오락기나 창가를 찾거나 자리에서 게임을 하고 휴대폰을 보거나 졸기도 합니다. 일이 생기면 자기 자리로 돌아와 작업 화면과 키보드 또는 마우스 동작이 함께 복구됩니다. 대기 중인 화면에는 화면 보호기나 잠금 화면이 표시됩니다. **주인 활동**에서 **자동 휴식**을 꺼도 직접 초대할 수 있습니다. 말풍선은 말하는 동료 머리 위 가운데에 고정되며, 공간이 부족할 때 옆으로 튀어나오지 않습니다.

**사무실에서 로컬 산출물 보기.** 동료의 머리 옆 폴더를 눌러 최근 파일 12개까지 확인하세요. 이미지, 영상, PDF, 정적 마크다운 및 텍스트를 미리 보고, 지원하지 않는 파일은 정보만 표시합니다. 신원을 확인한 로컬 전달 폴더만 사용합니다. 정보 숨김, 원격 호스트 및 다시 보기에서는 사용할 수 없습니다.

[연간 달력 및 장식 목록](docs/holidays.md) · [버전 안내](docs/releases/1.4.0.md)

## 1.3.1 · 하나의 사무실, 세 가지 언어

`L` 키나 언어 버튼으로 중국어 간체, 영어, 한국어를 차례로 전환할 수 있습니다. 기본값은 `zh-CN`입니다. Orca의 언어 설정을 따르려면 `auto`를 선택하세요. 한 플러그인에 세 언어가 모두 들어 있습니다.

언어를 바꿔도 진행 중인 대화, 메시지 초안과 검토 중인 수신자 목록은 유지됩니다. Orca 카탈로그와 설정의 고정 문구는 세 언어로 함께 표시됩니다. 이름과 사용자 메시지는 원문을 유지합니다.

- 대기 중인 동료들이 함께 쉬러 갑니다. 여덟 곳에 마련된 16개 자리에서 커피, 독서, 소파 휴식, 요가, 실내 자전거, 덤벨 운동, 오락실 게임을 즐깁니다. 동료를 끌어 옮기면 책상 물건을 안고 가서 내려놓은 뒤 활동합니다. 마주친 동료끼리 미리 작성된 짧은 인사를 주고받기도 합니다.
- 자리를 비우거나 1분간 대기하면 화면이 잠깁니다. 돌아올 때는 길을 따라 방향을 바꾸고, 자리에 앉으면 모니터를 바라봅니다. 모니터에는 현재 상태가 다시 표시됩니다. 작업 화면과 오류 창에 실제 작업 내용은 나오지 않습니다.
- 주인은 자리에 앉아 담배를 피우거나 술을 마시거나 휴대폰을 볼 수 있습니다. 쉬는 동료를 게임이나 회의에 초대하고, 로컬에서 집계한 대화 빈도를 참고해 면담 상대를 고를 수 있습니다.
- 전체 공지나 보안 공지 때는 자동화 보드 앞에 반원으로 모였다가 각자 자리로 돌아갑니다. 미리 보기에서는 메시지가 전송되지 않습니다. 수신자와 본문을 검토한 뒤 전송을 확정하세요.

새 기능은 세 언어의 문구와 문서, 회귀 검사와 함께 제공합니다. [버전 안내](docs/releases/1.3.1.md) · [현지화 점검표](docs/i18n-audit-1.3.1.md)

## 주요 기능

- **살아 움직이는 가상 사무실**
  - 스타트업 오피스에 컴팩트한 **꽃잎 클러스터** 맵(14+6석, 20개 화면), 화면을 바라보는 자연스러운 뒷모습 좌석, 14종 역할별 책상 소품, 2차원으로 흩어지는 대기 도우미, 애니메이션 작업 화면, 8개 휴식 공간, 정합된 노을·야간 조명과 창문 전용 날씨를 추가했습니다.
  - v1.3.0: 발밑 파란/노란 상태 링을 캐릭터 실루엣을 따르는 몸 테두리로 변경했습니다(선택=파랑, 도움 필요=노랑, 필터/근접/스포트라이트=맞춤 광채, 팀 그룹=민트 테두리, 부드러운 발밑 그림자 유지). 꽃잎 클러스터 책상 모니터는 상태를 반영합니다(작업 중=미리 만든 작업 화면 재생, 대기=밝은 파란 바탕 화면, 오류=빨간 경고창, 전원 꺼짐=검은 화면, 도움 필요=호박색 안내, 작업 텍스트 없음). 작업 중인 봇과 도우미는 타이핑 또는 마우스 손 애니메이션을 보여주며, reduced motion이나 낮은 프레임에서는 책상 위에 정지한 손으로 표시됩니다.
  - 꽃잎 사무실에서 동료를 여덟 곳의 휴식 공간으로 끌어 놓거나 **주인 활동**에서 게임, 회의, 전체 공지를 선택할 수 있습니다. 받는 사람과 본문을 확인한 뒤 전송합니다.
  - v1.2.1: 키보드(Tab/방향키/Enter/Esc)로 자리와 시설을 둘러보고, 이동은 `.botworld` 편집기에서 빈 자리만 허용·원래 자리로 돌아가면 방향을 복원합니다. 도우미는 볼 때만 표시되고 여러 통로로 차례로 퇴장합니다. 책상 소장품과 RPG 장비는 각각 기록되며 같은 소품은 한 번만 표시됩니다. 작업 화면은 미리 만든 가상 애니메이션만 재생하고, 야간에는 파란 창과 국소 따뜻한 등불을 유지합니다. 시설 효과음은 선택 사항이며 기본 꺼짐입니다.
  - 4가지 테마(`스타트업`, `대기업`, `코지 카페`, `사이버 관제실`), `자동`/`낮`/`노을`/`야간` 조명(`A`), `비`/`눈`/`별빛` 날씨(`W`)를 지원합니다.
  - Web Audio 기반 로컬 사운드스케이프(`M`, 기본 음소거), 드래그 앤 드롭 좌석 배치, `.botworld` 팀 구역(`Z`)을 제공합니다.
- **보스 레이드와 포모도로 코옵 (`X`)**
  - 실시간 오류·멈춤·집중 스프린트에 맞춰 4종의 오리지널 픽셀 보스(`오류 덩어리`, `지연 골렘`, `CI 와이번`, `스프린트 타이탄`)가 출현하며, `15분`/`25분`/`50분` **포모도로 코옵**으로 봇들과 함께 집중 세션을 진행할 수 있습니다.
  - 봇 작업 이벤트 공격, 오너 클릭 타격, 비영속 연습 보스(라이브·데모 격리), Web Audio 레이드 효과음(`M`), 개인정보 없는 정수 통계(`botWorld.raid.v1`), 24시간 리포트 연동, `bossRaidMode`(`auto`/`off`) 설정을 지원합니다.
- **Git 히스토리 극장 (`Y`)**
  - 불투명 `repoId` 조회와 `shell: false` 읽기 전용 `git log --numstat`(이메일 미수집, 비영속)로 로컬 커밋 이력을 **30초 타임랩스**로 재생하며, `git` 호출 없는 24커밋 데모 릴을 함께 제공합니다.
  - `0.5x`/`1x`/`2x`/`4x` 배속·탐색 막대, 가림 모드 마스킹(`저장소 #N`, `작성자 #N`, 오류 배너 경로 차단), 보스 레이드·24시간 리플레이·포켓 펫·방송 바·모달과의 상호 배타 전환을 지원합니다.
- **포켓 펫과 빠른 전송**
  - 사이드바와 `.botworld` 보드 어디서든 **포켓 펫 테라리움(`G`)**으로 전환해 펫을 쓰다듬거나 **☕ 커피 / 🎾 공 / 🍪 간식**을 건넬 수 있습니다.
  - 오너 책상에서 종이비행기를 날리는 **빠른 전송**(`allowQuickSend`, 기본 켜짐, 플러그인 설정에서 끌 수 있음)은 입력창에 메시지를 쓰고 Enter 또는 **✈ 전송**을 누르면 선택한 봇에게 전달됩니다. `orca agent send --id orca_session_id:<id> --text=<value> --json`(`item.chatId` → `homeChatId` → `terminalHandle`)으로 직접 전송하며, 휴면·구버전 채팅일 때는 `orca bot chats open --focus` / `workspace:write` 포커스 및 클립보드 복사로 자동 전환합니다. 1클릭 **↗ 터미널** · **↗ 워크스페이스** 이동도 지원합니다.
- **크리에이터 스튜디오와 방송용 크로마키 바**
  - **크리에이터 스튜디오(`U`)**에서 드래그 앤 드롭으로 커스텀 봇 아바타와 오피스 배경을 등록하고(캔버스 재인코딩 래스터 PNG/JPEG만 허용, SVG/HTML 차단) `.botworld-pack.json` 팩으로 내보내거나 가져옵니다.
  - OBS·스트리밍용 **방송용 크로마키 펫 바(`B`)**(초록/파랑/검정/차콜 배경 및 마우스 오버 종료 알약 버튼)로 전환하고, 모든 컨트롤에서 통일된 네이티브 툴팁을 확인할 수 있습니다.
- **봇 RPG와 오너 산책**
  - 개인정보를 저장하지 않는 로컬 XP·레벨 시스템(`Lv.1 인턴` → `Lv.6+ 아크메이지`)으로 6종의 픽셀 책상 소품(`🦆`, `🪴`, `⌨️`, `🖥️`, `🐱`, `🏆`)을 해금해 책상 위에 배치합니다.
  - **오너 아바타 산책(`V`)**을 켜고 `WASD` · 방향키 · 캔버스 더블클릭으로 이동하며, 봇 근처에서 `H`(**하이파이브**, `+8 XP`)와 `K`(**커피 건네기**, `+10 XP`)를 실행하고 대기 중 소소한 잡담 말풍선을 확인합니다.
- **고정 레이아웃 툴바 및 성능 엔진**
  - 고정 높이·고정 폭 상단바(440px 패널 2단 · 1280px 에디터 단일 행, 클릭 시 `0px` 변동)와 JPEG 오피스 배경 경량화를 적용했습니다.
  - CLI 병렬 폴링, 스냅샷 지문 무변화 시 IPC 억제, UI 비활성 12초 백오프, `ResizeObserver`, `visibilitychange` 정지, 오프스크린 배경 캐시, `DPR <= 2` 상한, 포켓 펫 3단계 감속을 지원합니다.
- **운영 제어 및 스탠드업 내보내기**
  - **결정 대기 1클릭 응답**(`allowQuickSend`를 따르며 기본 켜짐, 데모 즉시 체험)과 **멈춤 봇 감시(Stuck Bot Watchdog)**(`stuckThresholdMin` 기본 15분: 책상 `⏳` 배지 · 상세 배너 · 15분 쿨다운 마스킹 알림)를 제공합니다.
  - 24시간 오피스 리포트(`I`)에서 **일간 스탠드업 Markdown 내보내기**를 1클릭으로 복사합니다.
- **리플레이, 다이제스트와 프라이버시**
  - 24시간 스냅샷 탐색, **10초 일간 타임랩스**, **24시간 오피스 리포트(`I`)**(오늘의 MVP, 봇 성장·레벨, **7일 주간 추이**, Markdown 복사), **PNG 포토 카드(`P`)** 저장을 제공합니다.
  - 읽기 전용 폴링, 원클릭 **가림 모드(`R`)**, `connect-src 'none'` CSP, 기본 켜짐인 빠른 전송(설정에서 끄면 완전한 읽기 전용)과 옵트인 OS 데스크톱 알림 보호 장치를 적용합니다.

## 쇼케이스

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/petal-cluster-day.jpg" alt="Bot World 꽃잎 클러스터 낮 장면: 작업 화면, 책상 소장품, 도우미" />
      <br /><strong>1.2.1 꽃잎 클러스터와 키보드 접근</strong><br />
      <sub>Tab/방향키/Enter/Esc로 자리와 시설을 둘러보고 편집기에서 이동; 도우미는 통로를 나눠 퇴장.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/petal-cluster-night-rain.jpg" alt="Bot World 꽃잎 클러스터 밤비 장면: 파란 창과 국소 따뜻한 등불" />
      <br /><strong>야간 따뜻한 조명과 시설 사운드</strong><br />
      <sub>파란 창은 유지하고 책상 등·커피 바·소파에 국소 따뜻한 빛; 9가지 날씨; 시설 효과음 기본 꺼짐.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-rpg-roam.jpg" alt="Bot World 오너 아바타 산책, 근접 하이파이브 HUD, RPG 책상 소품 화면" />
      <br /><strong>오너 산책 및 RPG 책상 소품</strong><br />
      <sub>사무실을 돌아다니며(<code>V</code>) <code>H</code> 하이파이브 · <code>K</code> 커피를 건네고 책상 소품을 해금합니다.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/pet-terrarium.jpg" alt="Bot World 포켓 펫 테라리움 모드와 장난감 상호작용 화면" />
      <br /><strong>포켓 펫 테라리움 모드</strong><br />
      <sub>앞 유리를 두드리는 <code>결정 대기</code> 펫, 쓰다듬기, ☕/🎾/🍪 상호작용(<code>G</code>).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/broadcast-chroma.jpg" alt="Bot World 방송용 크로마키 펫 바 초록 배경과 마우스 오버 종료 바 화면" />
      <br /><strong>방송용 크로마키 펫 바</strong><br />
      <sub>초록/파랑/검정/차콜 OBS 크로마키 배경과 마우스 오버 종료 버튼(<code>B</code>).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/creator-studio.jpg" alt="Bot World 크리에이터 스튜디오 커스텀 아바타, 배경 업로드, .botworld-pack.json 공유 모달" />
      <br /><strong>크리에이터 스튜디오 &amp; 에셋 팩</strong><br />
      <sub>드래그 앤 드롭 커스텀 아바타·배경 등록과 <code>.botworld-pack.json</code> 공유(<code>U</code>).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-quicksend.jpg" alt="Bot World 빠른 전송 바에서 황금 종이비행기를 날리는 화면" />
      <br /><strong>빠른 전송 종이비행기</strong><br />
      <sub>오너 책상에서 출발하는 황금 종이비행기 전송(실시간 모드와 데모 모두 기본 사용 가능).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/showcase/office-report.jpg" alt="Bot World 24시간 오피스 리포트 모달의 봇 성장과 7일 주간 추이 화면" />
      <br /><strong>24시간 오피스 리포트 · 봇 성장 · 7일 추이</strong><br />
      <sub>지표, 오늘의 MVP 배지, 봇 성장·레벨, 시간대 막대, Markdown 복사(<code>I</code>).</sub>
    </td>
  </tr>
</table>

<details>
<summary>추가 스크린샷 (10종 더 보기)</summary>

| 화면 | 미리보기 | 화면 | 미리보기 |
| :--- | :---: | :--- | :---: |
| **스타트업 오피스** | ![Startup Office](assets/showcase/startup-office.jpg) | **대기업 오피스** | ![Corporate Office](assets/showcase/corporate-office.jpg) |
| **사이버 관제실** | ![Cyber Ops](assets/showcase/cyber-ops.jpg) | **야간 조명** | ![Night Office](assets/showcase/night-office.jpg) |
| **코지 카페 + 비 (`W`)** | ![Cozy Cafe Rain](assets/showcase/cozy-rain.jpg) | **RPG 레벨 · 책상 소품** | ![RPG Detail Props](assets/showcase/rpg-detail-props.jpg) |
| **팀 구역 (`Z`)** | ![Team Zones](assets/showcase/team-zones.jpg) | **가림 & 24시간 리플레이 (`R`)** | ![Redact & Replay](assets/showcase/redact-replay.jpg) |
| **협업 네트워크 (`C`)** | ![Collab Network](assets/showcase/command-collab.jpg) | **사이드바 패널** | ![Compact Sidebar Panel](assets/showcase/sidebar-panel.jpg) |

</details>

## 핵심 단축키

| 키 | 동작 | 키 | 동작 |
| :---: | :--- | :---: | :--- |
| `L` | 언어 전환 | `Tab` / `Enter` / `Esc` | 자리와 시설 탐색 |
| `G` | 사무실 ↔ 포켓 펫 전환 | `B` | 방송용 크로마키 펫 바 전환 |
| `X` | 보스 레이드 & 포모도로 코옵 전환 | `Y` | Git 히스토리 극장 전환 |
| `U` | 크리에이터 스튜디오 표시/숨김 | `M` | 사운드 순환 (`음소거` / `효과음` / `앰비언트`) |
| `V` | 오너 산책 전환 (`WASD`/방향키 이동) | `I` | 24시간 오피스 리포트 표시/숨김 |
| `H` / `K` | 근처 봇에게 하이파이브 / 커피 건네기 | `P` | PNG 포토 카드 로컬 저장 |
| `T` | 4종 사무실 테마 순환 | `R` | 가림 모드 전환 (`ON` / `OFF`) |
| `W` | 날씨 순환 (`자동` / `맑음` / `비` / `눈` / `별빛`) | `?` | 전체 단축키 안내 보기 |

전체 단축키 20여 종, 설정 항목, 보안 구조는 [전체 레퍼런스](./docs/REFERENCE.md)에서 확인할 수 있습니다.

## 보안 및 프라이버시 요약

- **읽기 전용 폴링 및 명시적 전송**: CLI 조회는 `assertAllowedSubcommand()` 허용 목록(`execFile`, `shell: false`)으로만 실행하며, Git 히스토리 극장은 불투명 `repoId`와 `assertAllowedGitArgs()` 읽기 전용 `git` 명령(이메일 미수집)만 허용합니다. `allowQuickSend`(빠른 전송 및 1클릭 `결정 대기` 응답 — `orca agent send` 직접 전송 및 `orca bot chats open`/클립보드 폴백)는 기본값이 `true`이며(모든 전송은 오너가 직접 실행하고, 설정에서 끄면 완전한 읽기 전용), `desktopNotifications`(`결정 대기` / `오류` / `멈춤 감시`)는 기본값이 `false`입니다. `workspace:write`는 `terminal.focus` / `workspace.open` 1클릭 이동과 폴백 포커스에만 사용합니다.
- **외부 네트워크 통신 없음**: 격리된 에디터 프레임(`frame: "isolated"`)과 `connect-src 'none'` CSP를 적용해 오디오, 날씨 입자, PNG 포토 카드, 크리에이터 스튜디오 이미지 재인코딩, XP 저장이 전부 로컬에서 동작합니다.
- **개인정보 마스킹 및 가림 모드**: 비밀 키, 토큰, 이메일, 카드번호, 12자리 AWS 계정 ID를 저장·렌더링 전에 마스킹하며 `botWorld.weeklyTrend`, `botWorld.rpg.v1`, `botWorld.creator.v1`, `botWorld.raid.v1`에는 개인정보를 저장하지 않습니다.
- **XSS 방지 DOM**: `textContent`와 `createTextNode`만 사용해 렌더링합니다(`innerHTML`, `eval` 미사용).

자세한 내용: [보안 및 권한 레퍼런스](./docs/REFERENCE.md#security--permissions).

---

[MIT License](./LICENSE)에 따라 배포됩니다.
