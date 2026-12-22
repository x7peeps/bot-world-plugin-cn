# Bot World 1.3.1 三语审计

基线为已发布的 v1.3.0（979f0dd）。从 v1.2.1 到该版本共变更 43 个运行时 TypeScript 文件（含声明文件，排除测试）。检查这些文件及其调用的文案、模板、无障碍、详情和宿主入口。附表列出本次集中管理的 162 条界面文案和 59 个清单字段。按叶子计数，数组中的每一句单独列出。原有 shared/i18n.ts 每语 494 个顶层键，含函数与嵌套内容，另由原一致性测试覆盖。两种统计口径不相加。

## 逐文件结论

下表省略 shared/ 前缀。多数中文命中来自分散的三语字典。未发现这些字典整组缺失英文或韩文。实际问题包括固定英文、旧语言残留、静态中文、翻译未受统一检查和辅助标签遗漏。

|入口和文件|1.3.0 问题与 1.3.1 处理|
|---|---|
|office-menu.ts、office-life.ts、office-party.ts、owner-scene.ts、owner-avatar.ts、src/owner-contacts.ts|主人桌四动作、双人游戏、会议、面谈、全员分发、安全通报、集合和回座、主持人、来源及人数、预览、核对、发送结果原有三语内联。改为 i18n-office-menu.ts 共 33 项，含分隔符。修正换语言清空草稿和活动、弹窗标题与异步回执滞留。核对时锁定名单，实际发送前复核。补英语和韩语主持人与通知识别。人物、扇形站位与联系计数不输出对白。|
|office-access.ts、desk-moves.ts、petal-seats.ts、facility-seats.ts、petal-recreation.ts、petal-recreation-paint.ts|工位、选择、换座、只读、占用、可用、停止、到达反馈等 23 项和设施 8 项汇入 i18n-office-activities.ts。修复提示、读屏、异步状态沿用旧语言。工位编号和席位几何保持稳定。|
|petal-cargo.ts、office-encounters.ts、motion.ts、office-breaks.ts、office-break-effects.ts、fitness-motion.ts|同一资源含抱物起身 1 句、设施反应 8 句、同席回应 8 句及 8 主题 20 对对白（40 句）。旧版切换语言会丢失当前对话。按主题、句序和轮次重绘，保留后句。睡眠 z 是图形。锻炼、休息调度无单独文案。|
|stage-renderer.ts、studio-assistants.ts、studio-assistant-gestures.ts、actor-labels.ts、speech-layout.ts、src/types.ts|原固定 Cmd、Edit、Write、Read、Web、Exec 与 MCP 移入 i18n-office-canvas.ts，另收录工作和等待各 3 个短句。去除固定 YOU 回退，按语言和宽度显示地标。七类状态移至 src/i18n-bot-status.ts。名签和气泡布局只测量传入文字。|
|studio-screens.ts、work-hands.ts、actor-outline.ts、petal-depth.ts、map-navigation.ts、walk-facing.ts、studio-soundscape.ts|关机、待机、工作、琥珀待处理、红色错误、锁屏均为无字图形。没有可翻译的任务文本。状态徽章走 tStrings。中英韩正则仅做本地分类。手势、描边、遮挡、路径、朝向和声音无界面文字。|
|bot-detail-view.ts、desk-display.ts、src/desk-keepsakes.ts|详情中装备、赠礼、同款、摆放位置、收纳、装饰屏 7 项及摆件 14 项原有内联三语，分别迁至 i18n-office-detail.ts、i18n-desk.ts。识别规则不翻译。|
|panel/main.ts、editor/main.ts、两端 index.html、quick-send.ts、dom.ts、toolbar-chrome.ts、tooltip.ts、shortcuts.ts、editor/doc-sync.ts|快发初始化固定 Target bot、Message selected bot… (Enter to send)、✈ Send、Read-only 改用已有字典，隐藏只读标记也更新。补办公室、宠物、重置缩放和跟随镜头的无障碍名称。标题、语言属性、提示、按键说明及详情由现有刷新流程同步。实际键位保持原样。|
|assets-catalog.ts、creator-studio.ts、pet-terrarium.ts、src/desktop-notify.ts、src/events.ts、src/worker.ts、src/protocol.ts、src/node-env.d.ts|角色、主题、桌面提醒和事件沿用已有本地化。另核对 demo-office.ts、git-theater.ts、office-report.ts、src/git-history.ts 的既有三语分支。模板、素材包持久名、协议、类型、内部诊断不作为新增界面译文。|
|orca-plugin.json|目录描述、封面替代文本、六张截图的替代文本和说明、编辑器与命令四项、11 个设置的标题和说明、19 项选项标签共 59 项。旧版主要是中文或中英混排。宿主只接受纯字符串，改为简中 / 英 / 韩并列。语言选项使用自称，插件、面板和状态栏保留注册品牌。|

## 复核与边界

- 执行 `orca plugin test .`、`orca plugin validate .`、`orca plugin check .`。重点见 src/office-localization.test.ts、office-menu-locale、office-activities-i18n、office-encounters、office-canvas-i18n、language-chrome、language-consistency、settings-i18n、release-version 等测试。
- 安装仓内预览工具所需的 Playwright 与 Chromium 后运行 `python3 tools/capture-office.py /tmp/bot-world-preview i18n`。同页切换三语，检查咖啡区、地标、菜单、面谈、全员及安全通报、核对页、草稿与读屏标签。模拟数据，无真实投递。
- 本次受测的英语、韩语界面资源未检出遗留汉字或待译占位。专名、真实姓名、用户文本、工具 ID、文件名和已有历史内容原样保留。静态清单不会随插件语言按钮切换。自动检查无法判定翻译语气，也不能穷举动态拼接和所有外部输入。
- 后续每个功能及版本须同一提交交付 zh-CN、en、ko。新增文案进入受测字典，补切换测试，连同三份 README、版本日志及发行说明同步审查。详见 CONTRIBUTING.md。

## 逐条对照

前六组的键可按上表追溯到原调用文件。后续为清单路径。每一行同时列出三语发布值。

### shared/i18n-desk.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`KEEPSAKE_STRINGS.duck`|小黄鸭|Rubber duck|고무 오리|
|`KEEPSAKE_STRINGS.keyboard`|键盘|Keyboard|키보드|
|`KEEPSAKE_STRINGS.camera`|相机|Camera|카메라|
|`KEEPSAKE_STRINGS.film`|胶片|Film|필름|
|`KEEPSAKE_STRINGS.headphones`|耳机|Headphones|헤드폰|
|`KEEPSAKE_STRINGS.record`|黑胶|Record|레코드|
|`KEEPSAKE_STRINGS.toolbox`|工具箱|Toolbox|공구함|
|`KEEPSAKE_STRINGS.router`|路由器|Router|라우터|
|`KEEPSAKE_STRINGS.lens`|放大镜|Magnifier|돋보기|
|`KEEPSAKE_STRINGS.notes`|剪报笔记|Scrapbook|스크랩북|
|`KEEPSAKE_STRINGS.palette`|调色板|Palette|팔레트|
|`KEEPSAKE_STRINGS.swatch`|色卡|Swatches|색상표|
|`KEEPSAKE_STRINGS.cup`|咖啡杯|Coffee cup|커피잔|
|`KEEPSAKE_STRINGS.sprout`|小盆栽|Sprout|새싹|

### shared/i18n-office-activities.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`OFFICE_ACTIVITIES.access.title`|工位与设施|Desks & facilities|자리와 시설|
|`OFFICE_ACTIVITIES.access.tip`|双击地面走动，也可以到「工位与设施」选目的地。|Double-click the floor to walk, or choose a destination in Desks & facilities.|바닥을 두 번 클릭해 걷거나 자리와 시설에서 목적지를 고르세요.|
|`OFFICE_ACTIVITIES.access.dismiss`|知道了|Got it|알겠어요|
|`OFFICE_ACTIVITIES.access.close`|关闭|Close|닫기|
|`OFFICE_ACTIVITIES.access.bot`|选择同事|Choose a coworker|동료 선택|
|`OFFICE_ACTIVITIES.access.seat`|选择工位|Choose a desk|자리 선택|
|`OFFICE_ACTIVITIES.access.openBot`|查看同事|View coworker|동료 보기|
|`OFFICE_ACTIVITIES.access.move`|换到此位|Move to this desk|이 자리로 이동|
|`OFFICE_ACTIVITIES.access.facility`|选择设施|Choose a facility|시설 선택|
|`OFFICE_ACTIVITIES.access.go`|前往设施|Visit facility|시설로 이동|
|`OFFICE_ACTIVITIES.access.stop`|停止活动|Stop activity|활동 중지|
|`OFFICE_ACTIVITIES.access.readOnly`|可查看工位。在 .botworld 编辑器里可换座。|Desks are viewable here. To move one, use the .botworld editor.|여기서는 자리만 볼 수 있습니다. .botworld 편집기에서 자리를 옮기세요.|
|`OFFICE_ACTIVITIES.access.work`|常规位|Regular|일반석|
|`OFFICE_ACTIVITIES.access.overflow`|备用位|Overflow|예비석|
|`OFFICE_ACTIVITIES.access.home`|原位|Home|원래 자리|
|`OFFICE_ACTIVITIES.access.available`|可用|Available|비어 있음|
|`OFFICE_ACTIVITIES.access.occupied`|已占用|Occupied|사용 중|
|`OFFICE_ACTIVITIES.access.current`|当前|Current|현재|
|`OFFICE_ACTIVITIES.access.moving`|正在前往：|Heading to: |이동 중: |
|`OFFICE_ACTIVITIES.access.moved`|已选新工位。|New desk selected.|새 자리를 선택했습니다.|
|`OFFICE_ACTIVITIES.access.unavailable`|现在不可用，请重新选择。|Unavailable now. Choose again.|지금 사용할 수 없습니다. 다시 선택하세요.|
|`OFFICE_ACTIVITIES.access.cancelled`|已停止本次活动。|Activity stopped.|활동을 중지했습니다.|
|`OFFICE_ACTIVITIES.access.none`|暂无同事|No coworkers yet|동료가 없습니다|
|`OFFICE_ACTIVITIES.facilities.tea`|咖啡机|Coffee bar|커피 머신|
|`OFFICE_ACTIVITIES.facilities.books`|书架|Bookshelf|책장|
|`OFFICE_ACTIVITIES.facilities.sofa`|沙发|Sofa|소파|
|`OFFICE_ACTIVITIES.facilities.stretch`|瑜伽垫（右）|Yoga mat (right)|요가 매트 (오른쪽)|
|`OFFICE_ACTIVITIES.facilities.yoga`|瑜伽垫（左）|Yoga mat (left)|요가 매트 (왼쪽)|
|`OFFICE_ACTIVITIES.facilities.dumbbell`|哑铃架|Dumbbell rack|덤벨 랙|
|`OFFICE_ACTIVITIES.facilities.cycle`|动感单车|Spin bike|실내 자전거|
|`OFFICE_ACTIVITIES.facilities.arcade`|双人游戏机|Two-player arcade|2인용 게임기|
|`OFFICE_ACTIVITIES.cargo.lift`|出发啦！|Off we go!|출발!|
|`OFFICE_ACTIVITIES.cargo.remarks.tea`|好香呀！|Smells good!|향이 좋아!|
|`OFFICE_ACTIVITIES.cargo.remarks.books`|翻两页～|One chapter!|한 장만!|
|`OFFICE_ACTIVITIES.cargo.remarks.arcade`|再来一局！|One more!|한 판 더!|
|`OFFICE_ACTIVITIES.cargo.remarks.stretch`|伸伸腰～|Stretch!|쭉쭉!|
|`OFFICE_ACTIVITIES.cargo.remarks.yoga`|深呼吸～|Breathe!|심호흡!|
|`OFFICE_ACTIVITIES.cargo.remarks.dumbbell`|再举一次！|One more rep!|하나 더!|
|`OFFICE_ACTIVITIES.cargo.remarks.sofa`|好舒服～|So cozy!|포근해!|
|`OFFICE_ACTIVITIES.cargo.remarks.cycle`|加把劲！|Let’s go!|힘내자!|
|`OFFICE_ACTIVITIES.cargo.replies.tea.0`|来一杯！|Me too!|나도 한 잔!|
|`OFFICE_ACTIVITIES.cargo.replies.tea.1`|慢慢喝～|Sip slowly!|천천히~|
|`OFFICE_ACTIVITIES.cargo.replies.books.0`|这本妙！|Great read!|재밌다!|
|`OFFICE_ACTIVITIES.cargo.replies.books.1`|借我看～|Me next!|다음엔 나!|
|`OFFICE_ACTIVITIES.cargo.replies.sofa.0`|靠一靠～|So soft!|푹신해!|
|`OFFICE_ACTIVITIES.cargo.replies.sofa.1`|眯一会～|Nap time!|졸려~|
|`OFFICE_ACTIVITIES.cargo.replies.arcade.0`|接招吧！|Game on!|덤벼!|
|`OFFICE_ACTIVITIES.cargo.replies.dumbbell.0`|一起练！|Together!|같이 해!|
|`OFFICE_ACTIVITIES.encounters.tea.0.0`|咖啡好香！|Smells good!|향이 좋다!|
|`OFFICE_ACTIVITIES.encounters.tea.0.1`|要加奶吗？|Milk?|우유 넣을까?|
|`OFFICE_ACTIVITIES.encounters.tea.1.0`|来一杯？|Coffee?|커피 한 잔?|
|`OFFICE_ACTIVITIES.encounters.tea.1.1`|少糖，谢谢！|Less sugar!|덜 달게!|
|`OFFICE_ACTIVITIES.encounters.tea.2.0`|续杯吗？|Refill?|리필할까?|
|`OFFICE_ACTIVITIES.encounters.tea.2.1`|好呀！|Yes please!|좋아!|
|`OFFICE_ACTIVITIES.encounters.sofa.0.0`|歇会儿？|Take five?|좀 쉴까?|
|`OFFICE_ACTIVITIES.encounters.sofa.0.1`|挪个位置～|Scoot over!|자리 좀 줘!|
|`OFFICE_ACTIVITIES.encounters.sofa.1.0`|摸鱼五分钟？|Quick break?|잠깐 쉴까?|
|`OFFICE_ACTIVITIES.encounters.sofa.1.1`|就五分钟！|Five minutes!|딱 5분!|
|`OFFICE_ACTIVITIES.encounters.books.0.0`|这本好看吗？|Good read?|재밌어?|
|`OFFICE_ACTIVITIES.encounters.books.0.1`|结尾超棒！|Great ending!|결말이 좋아!|
|`OFFICE_ACTIVITIES.encounters.books.1.0`|有推荐吗？|Any picks?|추천해 줄래?|
|`OFFICE_ACTIVITIES.encounters.books.1.1`|试试这本！|Try this!|이거 봐!|
|`OFFICE_ACTIVITIES.encounters.yoga.0.0`|慢慢吸气～|Breathe in…|숨을 들이쉬고|
|`OFFICE_ACTIVITIES.encounters.yoga.0.1`|肩膀放松～|Relax…|힘 빼고~|
|`OFFICE_ACTIVITIES.encounters.yoga.1.0`|换一边？|Other side?|반대쪽도?|
|`OFFICE_ACTIVITIES.encounters.yoga.1.1`|一起伸展！|Stretch!|쭉 펴자!|
|`OFFICE_ACTIVITIES.encounters.cycle.0.0`|节奏不错！|Nice pace!|리듬 좋다!|
|`OFFICE_ACTIVITIES.encounters.cycle.0.1`|一起加油！|Keep going!|힘내자!|
|`OFFICE_ACTIVITIES.encounters.cycle.1.0`|还骑吗？|Still riding?|더 탈 거야?|
|`OFFICE_ACTIVITIES.encounters.cycle.1.1`|最后一圈！|Last lap!|마지막 바퀴!|
|`OFFICE_ACTIVITIES.encounters.dumbbell.0.0`|再来一组？|One more set?|한 세트 더?|
|`OFFICE_ACTIVITIES.encounters.dumbbell.0.1`|帮我数数！|Count for me!|세어 줘!|
|`OFFICE_ACTIVITIES.encounters.dumbbell.1.0`|加油！|Go for it!|힘내!|
|`OFFICE_ACTIVITIES.encounters.dumbbell.1.1`|稳住啦！|Steady!|천천히!|
|`OFFICE_ACTIVITIES.encounters.arcade.0.0`|来一局？|Play a round?|한 판?|
|`OFFICE_ACTIVITIES.encounters.arcade.0.1`|我选二号！|Player two!|난 2번!|
|`OFFICE_ACTIVITIES.encounters.arcade.1.0`|快接招！|Your turn!|네 차례야!|
|`OFFICE_ACTIVITIES.encounters.arcade.1.1`|看我的！|Watch this!|잘 봐!|
|`OFFICE_ACTIVITIES.encounters.walk.0.0`|嗨，你好！|Hey there!|안녕!|
|`OFFICE_ACTIVITIES.encounters.walk.0.1`|嗨！|Hi!|반가워!|
|`OFFICE_ACTIVITIES.encounters.walk.1.0`|加油呀！|You got this!|힘내!|
|`OFFICE_ACTIVITIES.encounters.walk.1.1`|你也是！|You too!|너도!|
|`OFFICE_ACTIVITIES.encounters.walk.2.0`|一起走？|Walk with me?|같이 갈까?|
|`OFFICE_ACTIVITIES.encounters.walk.2.1`|走吧！|Sure!|그래!|
|`OFFICE_ACTIVITIES.encounters.walk.3.0`|借过啦～|Coming by!|지나갈게~|
|`OFFICE_ACTIVITIES.encounters.walk.3.1`|请！|Go ahead!|먼저 가!|
|`OFFICE_ACTIVITIES.encounters.walk.4.0`|开会去吗？|Meeting?|회의 가요?|
|`OFFICE_ACTIVITIES.encounters.walk.4.1`|一起走！|Let’s go!|같이 가요!|

### shared/i18n-office-canvas.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`OFFICE_CANVAS.tools.run_command`|命令|Cmd|명령|
|`OFFICE_CANVAS.tools.edit_file`|编辑|Edit|편집|
|`OFFICE_CANVAS.tools.write_file`|写入|Write|쓰기|
|`OFFICE_CANVAS.tools.read_file`|读取|Read|읽기|
|`OFFICE_CANVAS.tools.search_web`|搜索|Web|검색|
|`OFFICE_CANVAS.tools.call_mcp_tool`|MCP|MCP|MCP|
|`OFFICE_CANVAS.tools.execute`|执行|Exec|실행|
|`OFFICE_CANVAS.working.0`|哒哒|tap tap|톡톡|
|`OFFICE_CANVAS.working.1`|嗯嗯|hmm|음음|
|`OFFICE_CANVAS.working.2`|好嘞|got it|좋아|
|`OFFICE_CANVAS.waiting.0`|唔…|hmm…|음…|
|`OFFICE_CANVAS.waiting.1`|咕噜|bloop|뽀글|
|`OFFICE_CANVAS.waiting.2`|等一下|one sec|잠깐|

### shared/i18n-office-detail.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`OFFICE_DETAIL_STRINGS.xp`|XP 装备 · 随等级解锁|XP equipment · unlocked by level|XP 장비 · 레벨 보상|
|`OFFICE_DETAIL_STRINGS.gift`|角色赠礼 · 随同事保存|Role gift · stays with this coworker|역할 선물 · 동료별 보관|
|`OFFICE_DETAIL_STRINGS.same`|同款只摆一件|Matching items share one display|같은 소품은 하나만 전시|
|`OFFICE_DETAIL_STRINGS.table`|已摆桌面|On desk|책상에 전시|
|`OFFICE_DETAIL_STRINGS.shelf`|已摆侧桌|On side stand|보조 선반에 전시|
|`OFFICE_DETAIL_STRINGS.stored`|没空位，仍在册|Stored until space opens up|자리가 없어 보관 중|
|`OFFICE_DETAIL_STRINGS.display`|摆件小屏（不播放任务）|Decorative display (no task activity)|장식 모니터 (작업 내용 표시 안 함)|

### shared/i18n-office-menu.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`OFFICE_MENU_STRINGS.title`|主人活动|Owner activities|주인 활동|
|`OFFICE_MENU_STRINGS.sit`|回座|Sit down|착석|
|`OFFICE_MENU_STRINGS.smoke`|抽烟|Smoke|흡연|
|`OFFICE_MENU_STRINGS.drink`|喝酒|Drink|음주|
|`OFFICE_MENU_STRINGS.phone`|玩手机|Phone|휴대폰|
|`OFFICE_MENU_STRINGS.game`|双人街机|Two-player arcade|2인용 아케이드|
|`OFFICE_MENU_STRINGS.meeting`|空闲会议|Meet idle bots|대기 동료 회의|
|`OFFICE_MENU_STRINGS.talk`|面对面|One-on-one|면담|
|`OFFICE_MENU_STRINGS.dispatch`|全员分发|Team briefing|전체 공지|
|`OFFICE_MENU_STRINGS.security`|安全通报|Security alert|보안 공지|
|`OFFICE_MENU_STRINGS.end`|结束活动|End activity|활동 종료|
|`OFFICE_MENU_STRINGS.preview`|仅播放动画|Preview only|애니메이션 미리 보기|
|`OFFICE_MENU_STRINGS.review`|核对发送|Review message|전송 내용 확인|
|`OFFICE_MENU_STRINGS.confirm`|确认发送|Confirm and send|확인 후 전송|
|`OFFICE_MENU_STRINGS.edit`|返回修改|Edit|수정|
|`OFFICE_MENU_STRINGS.contacts`|本地往来|Recent contacts|최근 대화 상대|
|`OFFICE_MENU_STRINGS.noIdle`|没有可邀请的空闲同事|No idle coworkers|대기 중인 동료 없음|
|`OFFICE_MENU_STRINGS.noContacts`|暂无可核实的往来记录|No verified contacts|확인된 대화 없음|
|`OFFICE_MENU_STRINGS.chooseHost`|选择主持人|Choose host|진행자 선택|
|`OFFICE_MENU_STRINGS.placeholder`|任务或要点，最多 500 字|Task or key points, up to 500 characters|작업 또는 요점, 최대 500자|
|`OFFICE_MENU_STRINGS.recipients`|收件人|Recipients|받는 사람|
|`OFFICE_MENU_STRINGS.accepted`|已被 Orca 接受|Accepted by Orca|Orca 접수|
|`OFFICE_MENU_STRINGS.unconfirmed`|未确认|Unconfirmed|미확인|
|`OFFICE_MENU_STRINGS.invalid`|请先核实收件人和发送设置|Check recipients and settings|대상과 설정을 확인하세요|
|`OFFICE_MENU_STRINGS.previewOnly`|演示、脱敏、离线或关闭快捷发送时仅可预览|Preview only in demo, privacy mode, offline or with Quick Send off|데모, 보호 모드, 오프라인 또는 빠른 전송이 꺼져 있으면 미리보기만 가능|
|`OFFICE_MENU_STRINGS.close`|关闭|Close|닫기|
|`OFFICE_MENU_STRINGS.sending`|发送中…|Sending…|전송 중…|
|`OFFICE_MENU_STRINGS.sources`|最近 30 天桌面发送与主人评论，加上本次插件发送。仅统计可用记录。|Counts include recorded desktop messages and owner comments from the last 30 days, plus messages sent in this plugin session.|최근 30일간 데스크톱에서 보낸 메시지와 주인이 남긴 댓글, 이번 플러그인 세션에서 보낸 메시지를 집계합니다.|
|`OFFICE_MENU_STRINGS.author`|主持人在看板前分发卡片。确认后，由主人向全员发送同一条消息。|The host hands out cards at the board. Once you confirm, everyone receives the same message from you.|진행자는 보드 앞에서 카드를 나눠 줍니다. 확인하면 주인 이름으로 모두에게 같은 메시지가 전송됩니다.|
|`OFFICE_MENU_STRINGS.gather`|正在集合|Gathering|모이는 중|
|`OFFICE_MENU_STRINGS.hold`|活动中|In progress|진행 중|
|`OFFICE_MENU_STRINGS.returning`|正在返回|Returning|돌아가는 중|
|`OFFICE_MENU_STRINGS.separator`|、|, |, |

### src/i18n-bot-status.ts

|Key|简体中文|English|한국어|
|---|---|---|---|
|`BOT_STATUS_STRINGS.Paused`|已暂停|Paused|일시 정지|
|`BOT_STATUS_STRINGS.NeedsOwner`|需要你|Needs You|결정 대기|
|`BOT_STATUS_STRINGS.Blocked`|审批·阻塞|Blocked|승인·차단|
|`BOT_STATUS_STRINGS.WaitingAnswer`|等待回复|Waiting|응답 대기|
|`BOT_STATUS_STRINGS.Working`|工作中|Working|작업 중|
|`BOT_STATUS_STRINGS.Error`|错误|Error|오류|
|`BOT_STATUS_STRINGS.Idle`|空闲|Idle|대기 중|

### orca-plugin.json

|Key|简体中文|English|한국어|
|---|---|---|---|
|`description`|在像素办公室查看 Orca 同事和子助手的实时状态。1.3.1 同步支持简体中文、英语和韩语。显示器、键鼠动作和描边提示工作状态，离座锁屏。主人可坐下、抽烟、喝酒、玩手机，邀空闲同事玩街机或开会。多人结伴休息，拖动同事时会抱起物品，落地后放下物品、与设施互动，用表情和气泡打招呼。按本地往来频次找人面谈。全员分发或安全通报时，小助理或安全员居中，同事在自动化看板前向室内围半圈，可重叠、不踩墙桌，散会回座。任务或消息由主人确认后发送。|Bot World 1.3.1 brings live Orca bots and assistants to a pixel office in Chinese, English and Korean. See work animations and away locks. Sit, smoke, drink, check your phone or invite idle bots to play or meet. Drag bots to take breaks and chat together. Find frequent contacts locally. Bots gather around the board for team briefs and security alerts, then return. Confirm before sending messages or tasks.|Bot World 1.3.1은 중국어 간체, 영어, 한국어로 Orca 봇과 보조 봇의 실시간 활동을 보여 줍니다. 자리를 비우면 화면이 잠깁니다. 자리에 앉아 흡연, 음주, 휴대폰 사용을 하거나 쉬는 동료를 게임과 회의에 초대하세요. 동료를 끌어다 놓으면 함께 쉬며 대화합니다. 로컬 교류 횟수로 면담 상대를 찾으세요. 전체 전달과 보안 공지 때는 보드 앞에 반원으로 모였다가 복귀합니다. 작업과 메시지는 확인 후에만 전송됩니다.|
|`cover.alt`|初创办公室里的 10 个 Orca 机器人与子助手|Ten Orca bots and their assistants in the startup office|스타트업 오피스의 Orca 봇 10명과 보조 봇|
|`screenshots.0.alt`|白天的花瓣群桌、工作屏和助手|Petal desks, monitors and assistants by day|낮의 꽃잎 책상과 작업 화면, 보조 봇|
|`screenshots.0.caption`|键盘访问工位和设施，工作屏使用预制动画|Keyboard navigation and preset screen animations|키보드로 자리와 시설 탐색, 미리 만든 작업 화면|
|`screenshots.1.alt`|夜雨中蓝窗、桌灯、咖啡台和沙发|Rainy night with blue windows, desk lamps, coffee bar and sofa|비 내리는 밤의 푸른 창과 책상 조명, 커피 바, 소파|
|`screenshots.1.caption`|夜雨暖光，设施音效默认关闭|Warm lights in the rain. Sounds off by default.|빗속의 따뜻한 불빛, 시설 효과음은 기본으로 꺼짐|
|`screenshots.2.alt`|企业办公室的审批徽章、待办和自动化状态|Approval badges, pending work and automation in the corporate office|기업 오피스의 승인 배지, 대기 작업, 자동화 상태|
|`screenshots.2.caption`|企业办公室的待审批事项|Corporate office with pending approvals|기업 오피스와 승인 요청|
|`screenshots.3.alt`|隐藏模式下暂停的 24 小时回放|Paused 24-hour replay in privacy mode|정보 숨김 모드에서 일시 정지한 24시간 다시 보기|
|`screenshots.3.caption`|隐藏敏感信息并拖动时间轴|Hide sensitive details and scrub the timeline|민감한 정보를 숨기고 타임라인 탐색|
|`screenshots.4.alt`|日落咖啡馆中木桌和圆桌旁的八位同事|Eight bots at café tables at sunset|해 질 녘 카페 테이블 옆 동료 8명|
|`screenshots.4.caption`|温馨咖啡馆的空中交接信使|A handoff courier flies through the café|아늑한 카페를 날아가는 인계 전령|
|`screenshots.5.alt`|午夜霓虹控制室中的机器人、屏幕与助手|Bots, screens and assistants in a neon control room at midnight|자정의 네온 관제실과 봇, 화면, 보조 봇|
|`screenshots.5.caption`|赛博运维的台灯和休息气泡|Cyber Ops desk lamps and sleep bubbles|사이버 관제실의 책상 조명과 수면 말풍선|
|`contributes.customEditors.0.title`|Bot World 办公室|Bot World Office|Bot World 오피스|
|`contributes.newFiles.0.title`|新建 Bot World 看板|New Bot World board|Bot World 보드 만들기|
|`contributes.commands.0.title`|打开 Bot World|Open Bot World|Bot World 열기|
|`contributes.commands.1.title`|刷新 Bot World|Refresh Bot World|Bot World 새로 고침|
|`contributes.settings.0.title`|默认办公室主题|Default Office Theme|기본 오피스 테마|
|`contributes.settings.0.enumLabels.0`|初创办公室|Startup Office|스타트업 오피스|
|`contributes.settings.0.enumLabels.1`|企业办公室|Corporate Office|기업 오피스|
|`contributes.settings.0.enumLabels.2`|温馨咖啡馆|Cozy Cafe|아늑한 카페|
|`contributes.settings.0.enumLabels.3`|赛博运维|Cyber Ops|사이버 관제실|
|`contributes.settings.0.description`|选择默认办公室场景。|Choose the default office scene.|기본 오피스 장면을 선택하세요.|
|`contributes.settings.1.title`|隐藏模式|Redact Mode|정보 숨김 모드|
|`contributes.settings.1.description`|隐藏任务标题、工具名称、消息正文和事件摘要。|Hide task titles, tool names, messages and event summaries.|작업 제목, 도구 이름, 메시지 본문과 이벤트 요약을 숨깁니다.|
|`contributes.settings.2.title`|轮询间隔（秒）|Poll Interval (seconds)|조회 간격(초)|
|`contributes.settings.2.description`|每隔 2–60 秒检查状态。|Check status every 2–60 seconds.|2~60초 간격으로 상태를 확인합니다.|
|`contributes.settings.3.title`|显示语言|Display Language|표시 언어|
|`contributes.settings.3.enumLabels.0`|自动（跟随 Orca）|Follow Orca|Orca 설정 따르기|
|`contributes.settings.3.description`|默认简体中文。自动模式跟随 Orca。|Defaults to Simplified Chinese. Auto follows Orca.|기본값은 중국어 간체입니다. 자동 모드는 Orca 언어 설정을 따릅니다.|
|`contributes.settings.4.title`|办公室氛围|Office Atmosphere|오피스 조명|
|`contributes.settings.4.enumLabels.0`|自动|Auto|자동|
|`contributes.settings.4.enumLabels.1`|白天|Day|낮|
|`contributes.settings.4.enumLabels.2`|日落|Sunset|노을|
|`contributes.settings.4.enumLabels.3`|夜间|Night|밤|
|`contributes.settings.4.description`|自动模式跟随实时或回放时间，也可固定光照。|Match live or replay time automatically, or choose fixed lighting.|실시간 또는 다시 보기 시각에 맞추거나 조명을 고정합니다.|
|`contributes.settings.5.title`|办公室天气|Office Weather|오피스 날씨|
|`contributes.settings.5.enumLabels.0`|自动|Auto|자동|
|`contributes.settings.5.enumLabels.1`|晴朗|Clear|맑음|
|`contributes.settings.5.enumLabels.2`|下雨|Rain|비|
|`contributes.settings.5.enumLabels.3`|下雪|Snow|눈|
|`contributes.settings.5.enumLabels.4`|星光|Starlight|별빛|
|`contributes.settings.5.description`|根据主题和时段自动设置天气，也可固定天气。|Match the theme and time of day or choose fixed weather.|테마와 시간대에 맞추거나 날씨를 고정합니다.|
|`contributes.settings.6.title`|默认视图模式|Default View Mode|기본 보기|
|`contributes.settings.6.enumLabels.0`|等距办公室|Isometric Office|아이소메트릭 오피스|
|`contributes.settings.6.enumLabels.1`|口袋宠物箱|Pocket Pet Terrarium|포켓 펫 테라리움|
|`contributes.settings.6.enumLabels.2`|直播抠像条|Broadcast Chroma Bar|방송용 크로마키 바|
|`contributes.settings.6.description`|选择办公室、宠物箱或直播抠像条。|Choose the office, pet terrarium or broadcast chroma bar.|오피스, 펫 테라리움 또는 방송용 크로마키 바를 선택합니다.|
|`contributes.settings.7.title`|允许快速发送|Allow Quick Send to Bots|봇에게 빠른 전송 허용|
|`contributes.settings.7.description`|默认开启。可直接发消息和回复决策，失败时打开会话并复制到剪贴板。关闭后只读。|On by default. Send messages and decisions directly or open the chat and copy to the clipboard as a fallback. Turn off for read-only access.|기본으로 켜져 있습니다. 메시지와 결정을 바로 보내거나 전송이 안 되면 채팅을 열고 클립보드에 복사합니다. 끄면 읽기 전용입니다.|
|`contributes.settings.8.title`|系统桌面通知|OS Desktop Notifications|데스크톱 알림|
|`contributes.settings.8.description`|需要你处理、出错或卡住时通知。默认关闭，遵循隐藏模式。|Notify when bots need you, fail or stall. Off by default. Respects privacy mode.|확인이 필요하거나 오류 또는 멈춤이 발생하면 알립니다. 기본값은 꺼짐이며 정보 숨김 설정을 따릅니다.|
|`contributes.settings.9.title`|卡住判定阈值（分钟）|Stuck Bot Threshold (minutes)|멈춤 기준(분)|
|`contributes.settings.9.description`|工作中的机器人或助手状态、任务、工具无变化多久后视为卡住。0 表示关闭。|Minutes without status, task or tool changes before a working bot or assistant is flagged as stuck. Set to 0 to disable.|작업 중인 봇이나 보조 봇의 상태, 작업, 도구가 바뀌지 않으면 멈춤으로 판단하는 시간입니다. 0으로 설정하면 감시를 끕니다.|
|`contributes.settings.10.title`|Boss 讨伐与番茄钟协作|Boss Raid & Pomodoro Co-op|보스 레이드와 뽀모도로 협동|
|`contributes.settings.10.enumLabels.0`|自动（威胁与番茄钟）|Auto (threats and Pomodoro)|자동(위협과 뽀모도로)|
|`contributes.settings.10.enumLabels.1`|关闭|Off|끄기|
|`contributes.settings.10.description`|自动触发和显示 Boss 讨伐。关闭后不生成或显示。|Start and show boss raids automatically. Off disables both.|보스 레이드를 자동으로 시작하고 표시합니다. 끄면 시작하거나 표시하지 않습니다.|
