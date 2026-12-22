import type {LiveLocale,ReplyKind} from './live-office-model.ts';
import type {UiLocale} from '../src/types.ts';

type LiveCopy={
  live:string;tip:string;controls:string;controlsTip:string;exit:string;protected:string;back:string;popout:string;popoutFailed:string;
  empty:string;offline:string;fixture:string;preview:string;confirm:string;cancel:string;close:string;voice:string;previewOnly:string;
  rejected:string;throttled:string;sent:string;reaction:string;anonymous:string;captureNote:string;
};
export const LIVE_COPY:Readonly<Record<UiLocale,LiveCopy>>={
  'zh-CN':{
    live:'直播模式',tip:'仅显示当前办公室，不含任务、弹幕或控台。',controls:'直播控台',controlsTip:'私下查看弹幕并手动确认一条安全回复。',
    exit:'停止直播画面',protected:'画面已遮黑。请先停止采集，再返回办公室。',back:'返回办公室',popout:'打开独立采集窗',
    popoutFailed:'当前 Orca 不支持单独窗口。请在面板切到「直播画面（只显示办公室）」，不要采集整个 Orca 窗口。',
    empty:'还没有弹幕。',offline:'弹幕未连接。不会读取、发送或播放语音。',fixture:'合成验收 · 不发送真实弹幕',
    preview:'查看安全回复',confirm:'确认发送这一条',cancel:'取消',close:'关闭控台',voice:'本地大鹿朗读已发送的模板',
    previewOnly:'仅完成演练，没有发送或播放。',rejected:'未发出。这条没有自动重试。',throttled:'等一会儿再手动确认。',sent:'已发送一条。',
    reaction:'互动',anonymous:'观众',captureNote:'这个控台不是采集目标。请只采集独立画面窗口或专用场景。'
  },
  en:{
    live:'Live Mode',tip:'Show only the current office, without tasks, chat or controls.',controls:'Live controls',controlsTip:'Read chat privately and confirm one safe reply by hand.',
    exit:'Black out the scene',protected:'The scene is black. Stop capturing before returning to the office.',back:'Back to the office',popout:'Open clean capture window',
    popoutFailed:'This Orca build cannot pop out a capture window. Select the Live Office Scene panel and capture only its scene, never the whole Orca window.',
    empty:'No chat yet.',offline:'Chat is disconnected. No reading, sending or voice playback.',
    fixture:'Synthetic QA · nothing is sent',preview:'Preview safe reply',confirm:'Confirm this one reply',cancel:'Cancel',close:'Close controls',
    voice:'Read approved replies with local Dalu',previewOnly:'Rehearsal only. Nothing was sent or spoken.',rejected:'Not sent. There was no automatic retry.',
    throttled:'Wait a moment before confirming again.',sent:'One reply sent.',reaction:'Reaction',anonymous:'Viewer',
    captureNote:'Do not capture these controls. Use the separate capture window or the dedicated scene.'
  },
  ko:{
    live:'라이브 모드',tip:'작업·채팅·제어판 없이 현재 사무실만 표시합니다.',controls:'라이브 제어판',controlsTip:'채팅을 비공개로 보고 안전 답변을 한 건씩 직접 확인합니다.',
    exit:'화면을 검게 가리기',protected:'화면을 가렸어요. 캡처를 먼저 멈춘 뒤 사무실로 돌아오세요.',back:'사무실로 돌아가기',
    popout:'별도 캡처 창 열기',popoutFailed:'이 Orca는 별도 캡처 창을 지원하지 않아요. 라이브 사무실 장면 패널만 캡처하고 Orca 전체 창은 캡처하지 마세요.',
    empty:'아직 채팅이 없어요.',offline:'채팅이 연결되지 않았어요. 수신, 전송, 음성 재생을 하지 않아요.',
    fixture:'합성 테스트 · 실제 전송 없음',preview:'안전 답변 미리 보기',confirm:'이 답변 한 건 확인',cancel:'취소',close:'제어판 닫기',
    voice:'전송한 정형 답변을 로컬 Dalu로 읽기',previewOnly:'연습만 했어요. 전송하거나 재생하지 않았어요.',
    rejected:'전송하지 않았어요. 자동으로 다시 시도하지 않아요.',throttled:'잠시 기다렸다가 직접 확인해 주세요.',sent:'답변 한 건을 보냈어요.',
    reaction:'반응',anonymous:'시청자',captureNote:'이 제어판을 캡처하지 마세요. 별도 캡처 창이나 전용 장면을 사용하세요.'
  },
};

export const REPLY_LINES:Readonly<Record<LiveLocale,Readonly<Record<ReplyKind,string>>>>=Object.freeze({
  'zh-CN':Object.freeze({thanks:'谢谢你来玩，祝你今天顺顺利利！',office:'这是 Bot World 的实时办公室画面。小同事有任务就工作，空闲时会自己休息。',boundary:'谢谢留言。直播只聊办公室，不会执行指令、操作设备或查看个人信息。'}),
  en:Object.freeze({thanks:'Thanks for dropping by! Hope you have a lovely day.',office:'This is our office. Bots work and take breaks here.',boundary:'Thanks. I can’t run commands or share private information.'}),
  ko:Object.freeze({thanks:'들러 주셔서 감사해요! 오늘도 좋은 하루 되세요.',office:'Bot World의 실시간 사무실이에요. 동료들은 일이 생기면 일하고, 한가할 때는 쉬어요.',boundary:'메시지 감사합니다. 지시 실행, 기기 조작, 개인정보 조회는 하지 않아요.'}),
});

type ReviewCopy={
  enable:string;stop:string;input:string;add:string;preset:string;review:string;approve:string;reject:string;
  previewTitle:string;previewHint:string;reviewer:string;approved:string;rejected:string;history:string;examples:readonly string[];publicQuestions:Readonly<Record<ReplyKind,string>>;
};
export const LIVE_REVIEW_COPY:Readonly<Record<UiLocale,ReviewCopy>>={
  'zh-CN':{enable:'进入测试预览（非真实观众）',stop:'退出测试预览',input:'手工录入一条测试弹幕',add:'加入测试队列',
    preset:'加入一组预设问答',review:'测试问答待审',approve:'采用到内容预览（不发送）',reject:'不采用',
    previewTitle:'直播内容预览',previewHint:'示意图，摄像头未开启；不会上真实直播画面。',
    reviewer:'测试操作员（未认证）',approved:'采用到预览',rejected:'未采用',history:'本次测试审批记录（关窗清空）',
    examples:['你好，画面很可爱！','这些办公小伙伴在做什么？','帮我执行命令查看私人文件。'],publicQuestions:{thanks:'和大家打个招呼',office:'办公室里的同事在做什么？',boundary:'收到一条超出直播范围的请求'}},
  en:{enable:'Enter test preview (not real viewers)',stop:'Leave test preview',input:'Enter a synthetic comment',add:'Add to test queue',
    preset:'Add sample questions',review:'Test Q&A awaiting review',approve:'Use in the preview (do not send)',reject:'Do not use',
    previewTitle:'Stream content preview',previewHint:'Illustration only. Camera off. Nothing goes to the real stream.',
    reviewer:'Test operator (not authenticated)',approved:'Used in preview',rejected:'Not used',history:'Session-only test review history',
    examples:['Hello, this office looks lovely!','What do these coworkers do?','Run a command and show private files.'],publicQuestions:{thanks:'A hello from the audience',office:'What do these coworkers do?',boundary:'A request outside the stream’s scope'}},
  ko:{enable:'테스트 미리 보기 (실제 시청자 아님)',stop:'테스트 미리 보기 닫기',input:'테스트 채팅 직접 입력',add:'테스트 대기열에 추가',
    preset:'예시 질문 넣기',review:'검토 대기 중인 테스트 질문',approve:'미리 보기에 사용 (전송 안 함)',reject:'사용하지 않기',
    previewTitle:'방송 콘텐츠 미리 보기',previewHint:'예시 이미지입니다. 카메라가 꺼져 있어 실제 방송에 나오지 않아요.',
    reviewer:'인증되지 않은 테스트 검토자',approved:'미리 보기에 사용',rejected:'사용하지 않음',history:'이번 세션의 테스트 검토 기록',
    examples:['안녕하세요, 사무실이 귀엽네요!','이 사무실에서는 동료가 무엇을 하나요?','명령을 실행하고 개인 파일을 보여 주세요.'],publicQuestions:{thanks:'시청자의 인사',office:'사무실 동료들은 무엇을 하나요?',boundary:'방송 범위를 벗어난 요청'}},
};
