import type {UiLocale} from '../src/types.ts';
import type {LocalReactionKind} from './local-reaction-policy.ts';

export const LOCAL_REACTION_LINES:Readonly<Record<UiLocale,Readonly<Record<LocalReactionKind,string>>>>={
 'zh-CN':{wave:'你好呀！',heart:'谢谢喜欢！',office:'这里是小伙伴的办公室。',idea:'谢谢建议！',music:'主人可以手动挑一首。',thanks:'谢谢你来玩！',like:'收到点赞，谢谢！',gift:'谢谢送的礼物，感谢支持！'},
 en:{wave:'Hello!',heart:'Glad you like it!',office:'This is the bots’ office.',idea:'Thanks for the idea!',music:'The host can pick a song.',thanks:'Thanks for stopping by!',like:'Thanks for the likes!',gift:'Thank you for the gift!'},
 ko:{wave:'안녕하세요!',heart:'마음에 든다니 기뻐요!',office:'여기는 동료들의 사무실이에요.',idea:'제안 고마워요!',music:'호스트가 직접 고를 수 있어요.',thanks:'들러 주셔서 고마워요!',like:'좋아요 고마워요!',gift:'선물 고마워요!'},
};
export const PREVIEW_LOCAL_ANSWER:Readonly<Record<UiLocale,string>>={
 'zh-CN':'这里是花瓣办公室，空闲同事会去休息。',
 en:'Coworkers can relax in the lounge.',
 ko:'동료들은 휴게실에서 쉴 수 있어요.',
};
type MenuCopy={title:string;test:string;testing:string;arm:string;confirm:string;pause:string;waiting:string;ready:string;off:string;configure:string;small:string;cancel:string;note:string;label:string};
export const LOCAL_REACTION_MENU_COPY:Readonly<Record<UiLocale,MenuCopy>>={
 'zh-CN':{title:'办公室小互动',test:'测试一个动效（非真实观众）',testing:'正在显示测试动效',arm:'已开播？开启小互动',confirm:'我已开播，确认开启',pause:'暂停互动',waiting:'等直播桥确认开播',ready:'仅办公室动画已启用',off:'互动未开启',configure:'在插件设置中启用只读弹幕桥',small:'测试 · 非真实观众',cancel:'取消',note:'点赞和礼物只播办公室动效；问答只在操作窗。不会发弹幕或自动播语音。',label:'办公室互动状态'},
 en:{title:'Office reactions',test:'Preview an effect (not real chat)',testing:'Showing a synthetic effect',arm:'Already live? Enable reactions',confirm:'I am live; enable reactions',pause:'Pause reactions',waiting:'Waiting for a live room',ready:'Office-only reactions are on',off:'Reactions are off',configure:'Enable the read-only chat bridge in plugin settings',small:'Preview · Not real chat',cancel:'Cancel',note:'Office effects; answers stay private. No sends or automatic voice.',label:'Office reaction status'},
 ko:{title:'사무실 반응',test:'효과 미리 보기 (실제 채팅 아님)',testing:'테스트 효과를 표시하고 있어요',arm:'방송 중인가요? 반응 켜기',confirm:'방송 중입니다. 반응을 켭니다',pause:'반응 일시 정지',waiting:'방송 시작 확인 중',ready:'사무실 반응만 켜졌어요',off:'반응이 꺼져 있어요',configure:'플러그인 설정에서 읽기 전용 채팅 연동을 켜세요',small:'미리 보기 · 실제 채팅 아님',cancel:'취소',note:'답변은 개인 조작 창에만 표시하며 메시지나 음성을 자동 전송하지 않아요.',label:'사무실 반응 상태'},
};

export const LOCAL_ANSWER_REVIEW_COPY={
 'zh-CN':{label:'即将公开的答案（仅此一句）',open:'审阅后上屏',confirm:'确认公开此答案',published:'已批准此条字幕',failed:'这条已过期或已撤销'},
 en:{label:'Answer to show (this line only)',open:'Review before showing',confirm:'Show this answer',published:'Caption approved',failed:'This answer expired or was withdrawn'},
 ko:{label:'공개할 답변 (이 한 문장만)',open:'검토 후 표시',confirm:'이 답변 표시',published:'자막을 승인했어요',failed:'답변이 만료되었거나 취소되었어요'},
} as const;

export const PUBLISHED_ROOM_ANSWER_LABELS={'zh-CN':'办公室回应',en:'Office reply',ko:'사무실 답변'} as const;
