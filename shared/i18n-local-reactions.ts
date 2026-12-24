import type {UiLocale} from '../src/types.ts';
import type {LocalReactionKind} from './local-reaction-policy.ts';
import type {LocalReactionArmBlock} from '../src/local-reaction-channel.ts';

export const LOCAL_REACTION_LINES:Readonly<Record<UiLocale,Readonly<Record<LocalReactionKind,string>>>>={
 'zh-CN':{wave:'你好呀！',heart:'谢谢喜欢！',office:'这里是小伙伴的办公室。',idea:'谢谢建议！',music:'主人可以手动挑一首。',thanks:'谢谢你来玩！',like:'收到点赞，谢谢！',gift:'谢谢送的礼物，感谢支持！',enter:'欢迎来到直播间！',nod:'好呀。',question:'谢谢提问，我记下了。',roomAside:'休息区也可以逛逛。',namedWave:'你好，很高兴见到你！',likeBurst:'谢谢大家的点赞！'},
 en:{wave:'Hello!',heart:'Glad you like it!',office:'This is the bots’ office.',idea:'Thanks for the idea!',music:'The host can pick a song.',thanks:'Thanks for stopping by!',like:'Thanks for the likes!',gift:'Thank you for the gift!',enter:'Welcome to the stream!',nod:'Okay!',question:'Thanks for the question!',roomAside:'Feel free to look around the lounge.',namedWave:'Nice to see you!',likeBurst:'Thanks for all the likes!'},
 ko:{wave:'안녕하세요!',heart:'마음에 든다니 기뻐요!',office:'여기는 동료들의 사무실이에요.',idea:'제안 고마워요!',music:'호스트가 직접 고를 수 있어요.',thanks:'들러 주셔서 고마워요!',like:'좋아요 고마워요!',gift:'선물 고마워요!',enter:'라이브 방송에 오신 걸 환영해요!',nod:'좋아요!',question:'질문해 주셔서 고마워요!',roomAside:'휴게실도 둘러보세요.',namedWave:'만나서 반가워요!',likeBurst:'좋아요 모두 고마워요!'},
};
export const PREVIEW_LOCAL_ANSWER:Readonly<Record<UiLocale,string>>={
 'zh-CN':'这里是花瓣办公室，空闲同事会去休息。',
 en:'Coworkers can relax in the lounge.',
 ko:'동료들은 휴게실에서 쉴 수 있어요.',
};
export const OWNER_GESTURE_COPY={
 'zh-CN':{title:'主人动作 · 只在本机演示',thanks:'谢谢',heart:'比心',nod:'点头',wave:'挥手',enter:'欢迎进房（测试）',answer:'测试一句短答',nodLine:'好呀。',waitingForNew:'互动已启用，等待新的合规互动。旧消息不会重播。'},
 en:{title:'Owner gestures · Local preview only',thanks:'Thank',heart:'Heart',nod:'Nod',wave:'Wave',enter:'Welcome (test)',answer:'Try a short answer',nodLine:'Okay!',waitingForNew:'Reactions are enabled. Waiting for new eligible events; old messages will not replay.'},
 ko:{title:'소유자 동작 · 로컬 미리 보기',thanks:'감사',heart:'하트',nod:'끄덕임',wave:'손 흔들기',enter:'입장 환영 (테스트)',answer:'짧은 답변 테스트',nodLine:'좋아요!',waitingForNew:'반응이 켜졌습니다. 새로 허용된 이벤트를 기다립니다. 이전 메시지는 재생하지 않습니다.'},
} as const;
type MenuCopy={title:string;test:string;testing:string;arm:string;confirm:string;pause:string;waiting:string;ready:string;off:string;configure:string;small:string;cancel:string;note:string;label:string};
export const LOCAL_REACTION_MENU_COPY:Readonly<Record<UiLocale,MenuCopy>>={
 'zh-CN':{title:'办公室小互动',test:'测试一个动效（非真实观众）',testing:'正在显示测试动效',arm:'已开播？开启小互动',confirm:'我已开播，确认开启',pause:'暂停互动',waiting:'等直播桥确认开播',ready:'仅办公室动画已启用',off:'互动未开启',configure:'在插件设置中启用只读弹幕桥',small:'测试 · 非真实观众',cancel:'取消',note:'点赞和礼物只播办公室动效；问答只在操作窗。不会发弹幕或自动播语音。',label:'办公室互动状态'},
 en:{title:'Office reactions',test:'Preview an effect (not real chat)',testing:'Showing a synthetic effect',arm:'Already live? Enable reactions',confirm:'I am live; enable reactions',pause:'Pause reactions',waiting:'Waiting for a live room',ready:'Office-only reactions are on',off:'Reactions are off',configure:'Enable the read-only chat bridge in plugin settings',small:'Preview · Not real chat',cancel:'Cancel',note:'Office effects; answers stay private. No sends or automatic voice.',label:'Office reaction status'},
 ko:{title:'사무실 반응',test:'효과 미리 보기 (실제 채팅 아님)',testing:'테스트 효과를 표시하고 있어요',arm:'방송 중인가요? 반응 켜기',confirm:'방송 중입니다. 반응을 켭니다',pause:'반응 일시 정지',waiting:'방송 시작 확인 중',ready:'사무실 반응만 켜졌어요',off:'반응이 꺼져 있어요',configure:'플러그인 설정에서 읽기 전용 채팅 연동을 켜세요',small:'미리 보기 · 실제 채팅 아님',cancel:'취소',note:'답변은 개인 조작 창에만 표시하며 메시지나 음성을 자동 전송하지 않아요.',label:'사무실 반응 상태'},
};

export const AUTO_ROOM_COPY={
 'zh-CN':{enable:'恢复本场互动',continuity:'可切到其他应用；只要本操作窗仍可见，本场互动就会继续。隐藏窗口或暂停会停止。',pause:'暂停本场自动互动',active:'会自动展示安全回复和动作，不会发弹幕。已配置语音会自动播报；可静音。',waiting:'正在核对只读直播状态；旧事件不会补播。',stop:'直播信号或操作窗中断，自动互动已停止。'},
 en:{enable:'Resume reactions',continuity:'You can switch apps. Reactions continue while this window stays visible. Hide it or pause to stop.',pause:'Pause automatic reactions',active:'Safe replies and gestures appear automatically without chat posts. Configured voice plays automatically; mute anytime.',waiting:'Checking the read-only live status. Old events will not be replayed.',stop:'The live signal or operator view was interrupted. Automatic reactions stopped.'},
 ko:{enable:'이번 방송 반응 다시 켜기',continuity:'다른 앱으로 전환해도 이 창이 보이면 반응이 계속됩니다. 창을 숨기거나 일시 정지하면 멈춥니다.',pause:'이번 방송의 자동 반응 중지',active:'안전한 답변과 동작을 자동 표시하되 채팅은 보내지 않습니다. 설정한 음성이 자동 재생되며 음소거할 수 있습니다.',waiting:'읽기 전용 방송 상태 확인 중입니다. 이전 이벤트는 재생하지 않습니다.',stop:'방송 신호나 조작 창이 끊겨 자동 반응을 중지했습니다.'}
} as const;
export const PUBLIC_FIXED_COPY={
 'zh-CN':{title:'采集画面动作（固定短句）',enter:'欢迎',thanks:'谢谢',heart:'比心',nod:'点头',wave:'挥手',office:'让同事说一句',show:'显示在直播画面',shown:'已上屏，只显示动作和固定台词。',blocked:'当前无法上屏：请确认公开互动设置、采集状态或等待当前动作结束。'},
 en:{title:'Capture action (fixed line)',enter:'Welcome',thanks:'Thanks',heart:'Heart',nod:'Nod',wave:'Wave',office:'Let a coworker speak',show:'Show on the capture',shown:'Shown with a fixed line and gesture only.',blocked:'Not shown: check public effects, capture readiness, or wait for the current effect to finish.'},
 ko:{title:'캡처 동작 (고정 문구)',enter:'환영',thanks:'감사',heart:'하트',nod:'끄덕임',wave:'손인사',office:'동료의 한마디',show:'캡처에 표시',shown:'정해진 문구와 동작만 표시했어요.',blocked:'표시할 수 없어요. 공개 동작 설정과 캡처 상태를 확인하거나 현재 동작이 끝날 때까지 기다리세요.'},
} as const;

export const LOCAL_ANSWER_REVIEW_COPY={
 'zh-CN':{label:'即将公开的答案（仅此一句）',open:'审阅后上屏',confirm:'确认公开此答案',published:'已批准此条字幕',failed:'这条已过期或已撤销'},
 en:{label:'Answer to show (this line only)',open:'Review before showing',confirm:'Show this answer',published:'Caption approved',failed:'This answer expired or was withdrawn'},
 ko:{label:'공개할 답변 (이 한 문장만)',open:'검토 후 표시',confirm:'이 답변 표시',published:'자막을 승인했어요',failed:'답변이 만료되었거나 취소되었어요'},
} as const;

export const LOCAL_REACTION_ARM_COPY:Readonly<Record<UiLocale,Readonly<Record<LocalReactionArmBlock|'failed',string>>>>={
 'zh-CN':{'capture-not-ready':'当前插件的采集还未就绪。在本窗口启动办公室采集后再试。','different-capture-owner':'采集由另一窗口控制。请在原来启动采集的窗口开启互动；直播中不要停止采集。','rehearsal':'当前采集是演练，真实互动不可开启。保持现有采集，安全时再换正式采集。','takeover':'本机伴随服务正在接管，互动已停。结束接管后再手动确认。','office-required':'只有花瓣群桌办公室且不在隐私模式时才能开启互动。','bridge-not-configured':'请在插件设置启用并配置只读弹幕桥。',failed:'未收到开启确认。请确认本窗口仍在控制采集，再手动重试。'},
 en:{'capture-not-ready':'This plugin’s capture is not ready. Start office capture in this window, then try again.','different-capture-owner':'Another window controls capture. Enable reactions where you started capture; do not stop an ongoing stream.','rehearsal':'Capture is in rehearsal. Keep the current capture until it is safe to switch to live capture.','takeover':'The local companion is in takeover. End takeover before confirming again.','office-required':'Use the Petal Office with privacy mode off to enable reactions.','bridge-not-configured':'Enable and configure the read-only chat bridge in plugin settings.',failed:'Enablement was not confirmed. Check that this window still controls capture, then try again manually.'},
 ko:{'capture-not-ready':'이 플러그인의 캡처가 아직 준비되지 않았어요. 이 창에서 사무실 캡처를 시작한 뒤 다시 시도하세요.','different-capture-owner':'다른 창이 캡처를 제어합니다. 캡처를 시작한 창에서 반응을 켜고 방송 중에는 캡처를 중지하지 마세요.','rehearsal':'캡처가 리허설 중입니다. 안전하게 전환할 수 있을 때까지 현재 캡처를 유지하세요.','takeover':'로컬 도우미가 제어 중입니다. 제어를 종료한 뒤 다시 확인하세요.','office-required':'반응은 꽃잎 사무실에서 개인정보 보호 모드를 끈 경우에만 켤 수 있어요.','bridge-not-configured':'플러그인 설정에서 읽기 전용 채팅 브리지를 켜고 설정하세요.',failed:'켜졌다는 확인을 받지 못했어요. 이 창이 캡처를 제어하는지 확인한 뒤 수동으로 다시 시도하세요.'},
};

export const ADVISOR_ROOM_COPY={
 'zh-CN':{start:'让当前 Bot 担任本场观察员',stop:'停用本场参谋动作',
  hint:'先在 Bot 对话里选同事。确认本场后，空闲时的小动作会出现在直播；不公开聊天或播报。',
  ready:'已指定。仅在空闲且直播连接正常时出动作。',blocked:'没有指定。请确认直播已开、当前选了在场 Bot。'},
 en:{start:'Let the selected bot observe this stream',stop:'Turn off advisor gestures',
  hint:'Choose a coworker in Bot Conversation. Once confirmed, their idle gestures can appear in capture. No chats or audio are shared.',
  ready:'Assigned. Gestures require a live connection and an idle coworker.',blocked:'Not assigned. Confirm the room is live and select a coworker in the scene.'},
 ko:{start:'선택한 봇을 이번 방송의 관찰자로 지정',stop:'이번 방송의 관찰자 동작 끄기',
  hint:'봇 대화에서 동료를 선택하세요. 확인 후 쉬는 동료의 동작이 캡처에 표시됩니다. 대화와 음성은 공유되지 않습니다.',
  ready:'지정했습니다. 방송 연결이 정상이고 동료가 쉬는 중에만 동작합니다.',blocked:'지정하지 못했습니다. 방송 상태와 선택한 동료를 확인하세요.'},
} as const;

export const ADVISOR_REMINDERS={
 'zh-CN':{lag:'有人说卡，承认下看到了在查',office:'有人问画面是什么，可以回一句',
   connect:'有人想来连线。这场不连就直接说',quiet:'公屏有点安静，说句话？'},
 en:{lag:'Viewer reports lag. Say we see it and will check.',
   office:'Someone asked what this is. Give a short answer.',
   connect:'A guest asks to join. Say if joins are off.',
   quiet:'Chat is quiet. Want to say a few words?'},
 ko:{lag:'끊긴다는 제보가 있어요. 확인 중이라고 알려 주세요.',
   office:'화면이 뭔지 물었어요. 짧게 답해 주세요.',
   connect:'합방 요청이 왔어요. 안 받으면 알려 주세요.',
   quiet:'채팅이 조용해요. 한마디 해 볼까요?'},
} as const satisfies Record<UiLocale,Record<AdvisorReminder,string>>;
export type AdvisorReminder='lag'|'office'|'connect'|'quiet';

export const LIVE_HELPER_COPY={
 'zh-CN':{helper:'助理',working:'工作',waiting:'等待'},
 en:{helper:'Helper',working:'Work',waiting:'Wait'},
 ko:{helper:'보조',working:'작업',waiting:'대기'},
} as const;
export const LIVE_FEEDBACK_COPY={
 'zh-CN':{responded:'本地回应',celebrations:'比心彩蛋'},
 en:{responded:'Local replies',celebrations:'hearts'},
 ko:{responded:'로컬 반응',celebrations:'하트'},
} as const;
export const QUICK_VOICE_COPY={
 'zh-CN':{on:'静音',muted:'恢复语音',unlock:'点击启用声音'},
 en:{on:'Mute voice',muted:'Resume voice',unlock:'Enable sound'},
 ko:{on:'음소거',muted:'음성 재개',unlock:'음성 켜기'},
} as const;

export const OFFICE_QUESTION_ALIASES={
 'zh-CN':{game:['这是什么游戏','什么游戏','这个是什么游戏','你们在玩什么','你在玩什么游戏','这是啥游戏'],host:['主播在吗','主播在不在','主播在这里吗'],rest:['休息区在哪','休息区在哪里','休息区在哪儿']},
 en:{game:['what game is this','what are you playing','what game are you playing','which game is this','what are you all playing','what is this game'],host:['is the streamer here','is the host here','is the streamer present'],rest:['where is the rest area','where is the lounge','where can i rest']},
 ko:{game:['이건 무슨 게임이에요','무슨 게임이야','뭐 하는 게임이야','어떤 게임이에요','무슨 게임을 하고 있나요','이 게임은 뭐예요'],host:['스트리머 있나요','방송자 있나요','스트리머 여기 있나요'],rest:['휴식 공간은 어디예요','휴게실이 어디예요','어디에서 쉴 수 있나요']},
} as const;
export const OFFICE_QUESTION_COPY={
 'zh-CN':{game:'这里是Bot World的AI办公室，不是游戏。',host:'我是AI助手，真人主播是否在场我不能确认。',rest:'想休息可以找地图上的沙发区。'},
 en:{game:'Bot World is an AI office, not a game.',host:'I am AI; I cannot confirm the host is here.',rest:'Look for the sofa area on the map.'},
 ko:{game:'Bot World는 AI 사무실이지 게임이 아닙니다.',host:'저는 AI예요. 실제 방송자의 참석은 확인할 수 없어요.',rest:'지도에서 소파가 있는 휴식 공간을 찾아보세요.'}
} as const;
