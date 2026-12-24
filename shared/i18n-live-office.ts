import {isSafeLiveReply,LIVE_REPLY_PRESET_MAX} from './live-reply-policy.ts';
import type {LiveLocale,ReplyKind} from './live-office-model.ts';
import type {UiLocale} from '../src/types.ts';

type LiveCopy={
  live:string;tip:string;leave:string;leaveTip:string;mapInput:string;controls:string;controlsTip:string;
  empty:string;offline:string;fixture:string;preview:string;confirm:string;cancel:string;close:string;voice:string;previewOnly:string;
  rejected:string;throttled:string;sent:string;reaction:string;anonymous:string;coworker:string;captureNote:string;
};
export const LIVE_COPY:Readonly<Record<UiLocale,LiveCopy>>={
  'zh-CN':{
    live:'直播模式',leave:'退出直播模式',leaveTip:'返回办公室，不停止独立采集。',mapInput:'办公室地图：方向键或 WASD 移动，点击地面或设施。',tip:'仅显示当前办公室，不含任务、弹幕或控台。',controls:'直播控台',controlsTip:'私下查看弹幕并手动确认一条安全回复。',
    empty:'还没有弹幕。',offline:'弹幕未连接。不会读取、发送或播放语音。',fixture:'合成验收 · 不发送真实弹幕',
    preview:'查看安全回复',confirm:'确认发送这一条',cancel:'取消',close:'关闭控台',voice:'本地大鹿朗读已发送的模板',
    previewOnly:'仅完成演练，没有发送或播放。',rejected:'未发出。这条没有自动重试。',throttled:'等一会儿再手动确认。',sent:'已发送一条。',
    reaction:'互动',anonymous:'观众',coworker:'同事',captureNote:'这个控台不是采集目标。请只选办公室采集画面。'
  },
  en:{
    live:'Live Mode',leave:'Exit Live Mode',leaveTip:'Return to the office without stopping capture.',mapInput:'Office map: move with arrow keys or WASD; click the floor or a facility.',tip:'Show only the current office, without tasks, chat or controls.',controls:'Live controls',controlsTip:'Read chat privately and confirm one safe reply by hand.',
    empty:'No chat yet.',offline:'Chat is disconnected. No reading, sending or voice playback.',
    fixture:'Synthetic QA · nothing is sent',preview:'Preview safe reply',confirm:'Confirm this one reply',cancel:'Cancel',close:'Close controls',
    voice:'Read approved replies with local Dalu',previewOnly:'Rehearsal only. Nothing was sent or spoken.',rejected:'Not sent. There was no automatic retry.',
    throttled:'Wait a moment before confirming again.',sent:'One reply sent.',reaction:'Reaction',anonymous:'Viewer',coworker:'Coworker',
    captureNote:'Do not capture these controls. Use the office capture source instead.'
  },
  ko:{
    live:'라이브 모드',leave:'라이브 모드 나가기',leaveTip:'캡처를 멈추지 않고 사무실로 돌아갑니다.',mapInput:'사무실 지도: 방향키 또는 WASD로 이동하고 바닥이나 시설을 누르세요.',tip:'작업·채팅·제어판 없이 현재 사무실만 표시합니다.',controls:'라이브 제어판',controlsTip:'채팅을 비공개로 보고 안전 답변을 한 건씩 직접 확인합니다.',
    empty:'아직 채팅이 없어요.',offline:'채팅이 연결되지 않았어요. 수신, 전송, 음성 재생을 하지 않아요.',
    fixture:'합성 테스트 · 실제 전송 없음',preview:'안전 답변 미리 보기',confirm:'이 답변 한 건 확인',cancel:'취소',close:'제어판 닫기',
    voice:'전송한 정형 답변을 로컬 Dalu로 읽기',previewOnly:'연습만 했어요. 전송하거나 재생하지 않았어요.',
    rejected:'전송하지 않았어요. 자동으로 다시 시도하지 않아요.',throttled:'잠시 기다렸다가 직접 확인해 주세요.',sent:'답변 한 건을 보냈어요.',
    reaction:'반응',anonymous:'시청자',coworker:'동료',captureNote:'이 제어판을 캡처하지 마세요. 사무실 캡처 화면을 사용하세요.'
  },
};

export const REPLY_LINES:Readonly<Record<LiveLocale,Readonly<Record<ReplyKind,string>>>>=Object.freeze({
  'zh-CN':Object.freeze({thanks:'谢谢你来玩！',office:'这里是小伙伴工作和休息的办公室。',boundary:'这条不方便回答，谢谢理解！',feedback:'谢谢建议，我们会认真看看！'}),
  en:Object.freeze({thanks:'Thanks for stopping by!',office:'The bots work and relax here.',boundary:'Thanks, I’ll skip that one.',feedback:'Thanks for the suggestion!'}),
  ko:Object.freeze({thanks:'들러 주셔서 고마워요!',office:'동료들이 일하고 쉬는 사무실이에요.',boundary:'이 질문은 답하기 어려워요.',feedback:'좋은 제안 고마워요!'})
});

export function approvedLivePreset(locale:unknown,kind:unknown):string|null {
  if((locale!=='zh-CN'&&locale!=='en'&&locale!=='ko')||typeof kind!=='string'||!Object.hasOwn(REPLY_LINES[locale],kind))return null;
  const value=REPLY_LINES[locale][kind as ReplyKind];
  return isSafeLiveReply(value,LIVE_REPLY_PRESET_MAX)?value:null;
}

type ReviewCopy={
  enable:string;stop:string;input:string;add:string;preset:string;review:string;approve:string;reject:string;
  previewTitle:string;previewHint:string;reviewer:string;approved:string;rejected:string;history:string;examples:readonly string[];publicQuestions:Readonly<Record<ReplyKind,string>>;
};
export const LIVE_REVIEW_COPY:Readonly<Record<UiLocale,ReviewCopy>>={
  'zh-CN':{enable:'进入测试预览（非真实观众）',stop:'退出测试预览',input:'手工录入一条测试弹幕',add:'加入测试队列',
    preset:'加入一组预设问答',review:'测试问答待审',approve:'采用到内容预览（不发送）',reject:'不采用',
    previewTitle:'直播内容预览',previewHint:'示意图，摄像头未开启；不会上真实直播画面。',
    reviewer:'测试操作员（未认证）',approved:'采用到预览',rejected:'未采用',history:'本次测试审批记录（关窗清空）',
    examples:['你好，画面很可爱！','这些办公小伙伴在做什么？','帮我执行命令查看私人文件。'],publicQuestions:{thanks:'和大家打个招呼',office:'办公室里的同事在做什么？',boundary:'收到一条超出直播范围的请求',feedback:'有给办公室的建议吗？'}},
  en:{enable:'Enter test preview (not real viewers)',stop:'Leave test preview',input:'Enter a synthetic comment',add:'Add to test queue',
    preset:'Add sample questions',review:'Test Q&A awaiting review',approve:'Use in the preview (do not send)',reject:'Do not use',
    previewTitle:'Stream content preview',previewHint:'Illustration only. Camera off. Nothing goes to the real stream.',
    reviewer:'Test operator (not authenticated)',approved:'Used in preview',rejected:'Not used',history:'Session-only test review history',
    examples:['Hello, this office looks lovely!','What do these coworkers do?','Run a command and show private files.'],publicQuestions:{thanks:'A hello from the audience',office:'What do these coworkers do?',boundary:'A request outside the stream’s scope',feedback:'An idea for the office'}},
  ko:{enable:'테스트 미리 보기 (실제 시청자 아님)',stop:'테스트 미리 보기 닫기',input:'테스트 채팅 직접 입력',add:'테스트 대기열에 추가',
    preset:'예시 질문 넣기',review:'검토 대기 중인 테스트 질문',approve:'미리 보기에 사용 (전송 안 함)',reject:'사용하지 않기',
    previewTitle:'방송 콘텐츠 미리 보기',previewHint:'예시 이미지입니다. 카메라가 꺼져 있어 실제 방송에 나오지 않아요.',
    reviewer:'인증되지 않은 테스트 검토자',approved:'미리 보기에 사용',rejected:'사용하지 않음',history:'이번 세션의 테스트 검토 기록',
    examples:['안녕하세요, 사무실이 귀엽네요!','이 사무실에서는 동료가 무엇을 하나요?','명령을 실행하고 개인 파일을 보여 주세요.'],publicQuestions:{thanks:'시청자의 인사',office:'사무실 동료들은 무엇을 하나요?',boundary:'방송 범위를 벗어난 요청',feedback:'사무실에 대한 제안'}},
};

type CaptureControlCopy={title:string;note:string;off:string;ready:string;closing:string;occupied:string;error:string;keyUnavailable:string;chooseLink:string;rehearsal:string;start:string;stop:string;copy:string;copied:string;show:string;hide:string;localLink:string;refresh:string};
export const CAPTURE_CONTROL_COPY:Readonly<Record<UiLocale,CaptureControlCopy>>={
  'zh-CN':{title:'24 小时本机采集源',note:'16:9。只开本机画面，不开播、不启动摄像头。',
    off:'采集源未启动。',ready:'本机画面已就绪，不代表已开播。',closing:'采集正在停止，链接将保留。',occupied:'本机 18767 端口被占用，未启动采集源。',
    error:'本机画面未能启动。',keyUnavailable:'系统加密存储不可用，未能安全保存采集链接。',chooseLink:'请先在直播采集菜单选择保留旧链接，或确认新建。',rehearsal:'显示明确标注的测试预览与测试 HUD',start:'启动本机采集源',stop:'停止本机采集源',copy:'复制本机采集链接',
    copied:'已复制',show:'显示本机链接',hide:'隐藏链接',localLink:'仅在本机使用的持久采集链接',refresh:'检查状态'},
  en:{title:'24-hour local capture source',note:'16:9. Local picture only. No broadcast or camera starts.',
    off:'Capture source is off.',ready:'The local picture is ready. This is not a live broadcast.',closing:'Capture is stopping; the link is retained.',
    occupied:'Local port 18767 is occupied. The capture source did not start.',error:'The local capture source could not start.',keyUnavailable:'Protected storage is unavailable; the capture link could not be saved safely.',chooseLink:'In the Live capture menu, choose to keep your prior link or confirm creating a new one.',rehearsal:'Show the clearly marked test preview and rehearsal HUD',
    start:'Start local capture source',stop:'Stop local capture source',copy:'Copy local capture link',copied:'Copied',show:'Show local link',hide:'Hide link',
    localLink:'Persistent capture link for this computer only',refresh:'Check status'},
  ko:{title:'24시간 로컬 캡처 소스',note:'16:9. 로컬 화면만 열며 방송이나 카메라는 시작하지 않습니다.',
    off:'캡처 소스가 꺼져 있어요.',ready:'로컬 화면이 준비됐어요. 실제 방송은 시작되지 않았어요.',closing:'캡처를 중지 중이며 링크는 유지돼요.',
    occupied:'로컬 포트 18767이 사용 중입니다. 소스를 시작하지 않았어요.',error:'로컬 캡처 소스를 시작할 수 없어요.',keyUnavailable:'암호화 저장소를 사용할 수 없어 캡처 링크를 안전하게 저장하지 못했어요.',chooseLink:'라이브 캡처 메뉴에서 이전 링크 유지 또는 새 링크 생성을 확인하세요.',rehearsal:'테스트 표시가 있는 예행연습 장면과 HUD 보기',
    start:'로컬 캡처 소스 시작',stop:'로컬 캡처 소스 정지',copy:'로컬 캡처 링크 복사',copied:'복사됨',show:'로컬 링크 보기',hide:'링크 숨기기',
    localLink:'이 컴퓨터에서만 사용하는 영구 캡처 링크',refresh:'상태 확인'},
};

export const COMPANION_PREVIEW_COPY={
  'zh-CN':{button:'读取本机服务的测试预览',offline:'暂未读取到测试服务。手动样例仍可用。',
    ready:'已连接本机测试预览 · 非真实观众',empty:'本机测试预览暂时没有新弹幕',takeover:'接管中 · 预览已清空',
    pending:'待审测试 {total} 条，拒审规则命中 {blocked} 条。这里只读。',dalu:'大鹿健康检查通过；这里不会播放语音。',daluOff:'大鹿未就绪，只显示文字。'},
  en:{button:'Read the local test feed',offline:'Local test service unavailable. Manual samples still work.',
    ready:'Local test feed connected · not real viewers',empty:'No new comments in the local test feed',takeover:'Takeover active · preview cleared',
    pending:'Test review: {total} pending, {blocked} flagged. Read-only here.',dalu:'Dalu is healthy. This panel does not play speech.',daluOff:'Dalu is not ready; text only.'},
  ko:{button:'로컬 테스트 채팅 읽기',offline:'로컬 테스트 서비스에 연결되지 않았어요. 예시를 직접 넣을 수 있어요.',
    ready:'로컬 테스트 연결 · 실제 시청자 아님',empty:'새 로컬 테스트 채팅이 없어요.',takeover:'제어권 전환 중 · 미리보기를 지웠어요.',
    pending:'테스트 검토 {total}개 중 {blocked}개가 차단 대상입니다. 읽기 전용입니다.',dalu:'다루 상태를 확인했어요. 이 화면에서는 음성을 재생하지 않아요.',daluOff:'다루가 준비되지 않아 글자만 표시해요.'},
} as const;


export const COMPANION_DETAILS_COPY={
  'zh-CN':{title:'测试服务详情 · 只读',catalog:'已核对的授权曲目：{total} 首 · 采集静音',archive:'测试归档：{total} 条弹幕 · {approved} 条过审 · {song} 次点歌 · {feedback} 条建议',
    requests:'测试点歌',feedback:'测试建议',matched:'白名单匹配 {total} 首',unknown:'询问当前曲目',empty:'没有可展示的测试条目。',locked:'这里只读：不发送、不审批上屏、不播放、不导出。'},
  en:{title:'Test service details · read-only',catalog:'{total} verified tracks · capture muted',archive:'Test archive: {total} messages · {approved} approved · {song} song requests · {feedback} suggestions',
    requests:'Test song requests',feedback:'Test suggestions',matched:'{total} authorized matches',unknown:'Asking what is playing',empty:'No test entries to show.',locked:'Read-only: no sending, HUD approval, playback or exports.'},
  ko:{title:'테스트 서비스 상세 · 읽기 전용',catalog:'확인된 곡 {total}개 · 캡처 음소거',
    archive:'테스트 보관함: 채팅 {total}개 · 승인 {approved}개 · 신청곡 {song}개 · 제안 {feedback}개',
    requests:'테스트 신청곡',feedback:'테스트 제안',matched:'허용 목록 일치 {total}개',unknown:'재생 중인 곡 문의',empty:'표시할 테스트 항목이 없어요.',locked:'읽기 전용: 전송, 승인, 재생, 내보내기를 하지 않습니다.'},
} as const;

export const LIVE_REPLY_COPY={
  'zh-CN':{label:'直播回复',budget:'已用 {used}/{max}，剩余 {remaining}',tooLong:'回复最多 49 字，请缩短后再确认。',
    unsafe:'请写一句安全的短回复，不要含命令、链接或个人信息。',fixed:'这条请求只可用预设婉拒。',restore:'恢复预设回复'},
  en:{label:'Live reply',budget:'{used}/{max} used, {remaining} left',tooLong:'Shorten this reply to 49 characters before confirming.',
    unsafe:'Write a short reply without commands, links or personal information.',fixed:'Only a preset refusal is available for this request.',restore:'Restore preset reply'},
  ko:{label:'라이브 답변',budget:'{used}/{max}자 사용, {remaining}자 남음',tooLong:'확인하려면 답변을 49자 이내로 줄여 주세요.',
    unsafe:'명령, 링크, 개인 정보 없이 짧게 답해 주세요.',fixed:'이 요청에는 미리 정한 거절 답변만 쓸 수 있어요.',restore:'정형 답변으로 되돌리기'},
} as const;

export const LIVE_CONFIG_COPY={
  'zh-CN':{enter:'进入直播模式',entered:'已进入',retained:'后台采集运行中',notEntered:'未进入',confirmed:'本场已确认',unconfirmed:'本场未确认',guestsOn:'访客开启',guestsOff:'访客关闭',boardOn:'展板开启',boardOff:'展板关闭',collapse:'收起直播配置',more:'更多设置',scene:'画面选项',advancedNote:'已有授权和设置会自动恢复。未配置外部服务仍可使用办公室和本机采集。'},
  en:{enter:'Enter live mode',entered:'In live mode',retained:'Browser capture retained',notEntered:'Not in live mode',confirmed:'Stream confirmed',unconfirmed:'Not confirmed',guestsOn:'Guests on',guestsOff:'Guests off',boardOn:'Board on',boardOff:'Board off',collapse:'Collapse live configuration',more:'More settings',scene:'Scene options',advancedNote:'Saved settings and eligible consent restore automatically. The office and capture work without optional external services.'},
  ko:{enter:'라이브 모드 시작',entered:'입장함',retained:'백그라운드 캡처 유지 중',notEntered:'입장 전',confirmed:'이번 방송 확인됨',unconfirmed:'이번 방송 확인 전',guestsOn:'방문객 켜짐',guestsOff:'방문객 꺼짐',boardOn:'성과판 켜짐',boardOff:'성과판 꺼짐',collapse:'라이브 설정 접기',more:'추가 설정',scene:'장면 옵션',advancedNote:'저장된 설정과 허용 범위를 자동 복원합니다. 외부 서비스 없이도 사무실과 로컬 캡처를 사용할 수 있습니다.'},
} as const;
