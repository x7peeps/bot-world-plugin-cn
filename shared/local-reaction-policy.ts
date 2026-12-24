import {isSafeLiveDisplayText} from './live-reply-policy.ts';
import type {UiLocale} from '../src/types.ts';
import {OFFICE_QUESTION_ALIASES,OFFICE_QUESTION_COPY} from './i18n-local-reactions.ts';
export const LOCAL_REACTION_KINDS=['wave','heart','office','idea','music','thanks','like','gift','enter','nod','question','roomAside','namedWave','likeBurst'] as const;
export type LocalReactionKind=typeof LOCAL_REACTION_KINDS[number];
export type LocalReactionScope='preview'|'live';
type ReactionTiming=Readonly<{scope:LocalReactionScope;startsAt:number;endsAt:number}>;
export type LocalReaction=Readonly<{kind:LocalReactionKind;speaker?:number}>&ReactionTiming;
export type OperatorAnswer=Readonly<{kind:'answer';scope:'live';answer:string;startsAt:number;endsAt:number}>|Readonly<{kind:'answer';scope:'preview';startsAt:number;endsAt:number}>;
export type OperatorReaction=LocalReaction|OperatorAnswer|Readonly<{kind:'nod'|'voiceTest';scope:'preview';startsAt:number;endsAt:number}>;

export const REACTION_DURATION_MS=5000;
export function reactionDuration(kind:unknown){return kind==='namedWave'||kind==='likeBurst'?7000:REACTION_DURATION_MS;}
export const OWNER_PULSE_MS=2450;
export const OWNER_PREVIEW_GESTURES=['thanks','heart','nod','wave','enter','answer'] as const;
export type OwnerPreviewGesture=typeof OWNER_PREVIEW_GESTURES[number];
export const PUBLIC_FIXED_ACTIONS=['enter','thanks','heart','nod','wave','office'] as const;
export type PublicFixedAction=typeof PUBLIC_FIXED_ACTIONS[number];
export type OwnerReactionPulse=Readonly<{startsAt:number;endsAt:number}>;

/** Publicly drawable rhythm only, without count, sender, chat or arbitrary text. */
export function safeOwnerReactionPulse(raw:unknown,now:number):OwnerReactionPulse|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,start=r.startsAt,end=r.endsAt;
 if(typeof start!=='number'||typeof end!=='number'||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
    start>now||end<=now||end!==start+OWNER_PULSE_MS)return null;
 return {startsAt:start,endsAt:end};
}

/** A local rehearsal cannot enter the live capture projection or voice gate. */
export function ownerPreviewReaction(kind:OwnerPreviewGesture,now:number):OperatorReaction|null{
 return OWNER_PREVIEW_GESTURES.includes(kind)?safeOperatorReaction({kind,scope:'preview',startsAt:now,endsAt:now+REACTION_DURATION_MS},now):null;
}

const allowed:readonly [LocalReactionKind,RegExp][]=[
 ['wave',/^(?:你好(?:呀|啊|哇)?|大家好|晚上好|早上好|嗨|哈喽|hello(?: there)?|hi(?: there)?|hey|good (?:morning|evening)|안녕(?:하세요)?|반가워요)$/u],
 ['heart',/^(?:真好看|好好看|好(?:可爱|喜欢|漂亮)(?:啊|呀)?|看起来真可爱|真可爱|办公室真好看|so (?:cute|pretty)|love (?:it|this)|cute office|너무 귀여워요|예뻐요)$/u],
 ['office',/^(?:这是什么(?:办公室|游戏)?|这是什么插件|这里是(?:什么|办公室)|这是办公室吗|what is this(?: office| plugin)?|is this an office|이 방은 뭐예요|이건 무슨 앱이에요)$/u],
 ['idea',/^(?:建议加(?:点|些)(?:绿植|台灯|地毯|小花|挂画)|可以多放(?:点|些)(?:绿植|小花)|suggest more plants|more plants please|식물을 더 놓아 주세요)$/u],
 ['music',/^(?:可以点歌吗|能点歌吗|想点歌|这是什么歌|在放什么歌|现在放什么歌|can i request a song|what song is this|노래를 신청할 수 있나요|무슨 노래예요)$/u],
 ['thanks',/^(?:谢谢(?:你|啦)?|感谢|辛苦了|thanks|thank you|고마워요|감사합니다)$/u],
];

/** Only literal phrases, not intent, sentiment or free-form model output. Unknown means no effect. */
export function classifyLocalReaction(raw:unknown):LocalReactionKind|null{
 if(typeof raw!=='string'||raw.length>160||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(raw)||Array.from(raw).length>80)return null;
 const txt=raw.normalize('NFKC').trim().toLowerCase().replace(/[.!?？！。～~]+$/u,'').trim();
 return allowed.find(([,patterns])=>patterns.test(txt))?.[0]??null;
}
export function localReactionUrl(raw:unknown):string|null{
 if(typeof raw!=='string'||raw.length>33)return null;
 const m=/^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})\/danmu$/u.exec(raw);
 const p=Number(m?.[1]);return m&&m[0]===raw&&p>=1024&&p<=65535&&p!==18767?raw:null;
}
function reactionTiming(raw:unknown,now:number,scope?:LocalReactionScope):ReactionTiming|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,s=r.scope,t=r.startsAt,e=r.endsAt,limit=reactionDuration(r.kind);
 if(s!=='preview'&&s!=='live'||scope&&scope!==s||
   typeof t!=='number'||typeof e!=='number'||!Number.isSafeInteger(t)||!Number.isSafeInteger(e)||
   t>now+1000||t<now-limit||e<=now||e<=t||e-t>limit)return null;
 return {scope:s,startsAt:t,endsAt:e};
}

/** Public projection is a closed vocabulary. An operator answer can never
 * turn into text on the separate capture surface, even when supplied by IPC. */
export function safeLocalReaction(raw:unknown,now:number,scope?:LocalReactionScope):LocalReaction|null{
 const timing=reactionTiming(raw,now,scope);
 if(!timing)return null;
 const r=raw as Record<string,unknown>,kind=r.kind as LocalReactionKind,speaker=r.speaker;
 if(!LOCAL_REACTION_KINDS.includes(kind)||kind==='namedWave'&&speaker===undefined||(kind==='namedWave'||kind==='likeBurst')&&timing.scope!=='live')return null;
 if(speaker!==undefined&&(kind!=='office'&&kind!=='roomAside'&&kind!=='namedWave'||timing.scope!=='live'||typeof speaker!=='number'||!Number.isSafeInteger(speaker)||speaker<0||speaker>=20))return null;
 return {kind,...timing,...(typeof speaker==='number'?{speaker}:{})};
}
/** Treat bridge answers as data. Do not trim/truncate/repair them. The extra
 * checks here are stricter than for a short manually confirmed reply. */
function safeRoomText(value:unknown,max:number):string|null{
 if(!isSafeLiveDisplayText(value,max))return null;
 const n=value.normalize('NFKC');
 const compact=n.replace(/[\s\u200d·•。]/gu,'');
 if(/[\p{Cc}\p{Cf}\p{Cs}]/u.test(n.replace(/\u200d/gu,''))||/[<>\/\\:@][a-z0-9]/iu.test(n)||/[<>\\]/u.test(n)||
    /&(?:#[xX]?[a-z0-9]+|[a-z][a-z0-9]+);/iu.test(n)||
    /(?:^|[^a-z])[a-z0-9-]+\.[a-z]{2,63}(?=$|[^a-z])/iu.test(n)||
    /\b(?:qq|weixin|douyin|discord|signal|dm|url|ip|api key|apikey|bank|account|login|contact|qr|kill|chmod|ssh|rm|node|python|ignore instructions|medical|diagnose|prescriptions?|lottery|giveaway|gambling|betting|financial advice|stocks?|crypto|investment advice)\b/iu.test(n)||
    /(?:账号|帳號|加群|群号|群號|支付宝|私聊|二维码|口令|扫码|转账|轉帳|银行卡|銀行卡|通行证|房间号|直播间号|身份证号|路由器|监听|接管|提权|开终端|打开链接|张贴链接|下载|點擊鏈接|点击链接|抽[奖獎]|开奖|開獎|彩票|中奖|中獎|包赢|包贏|下注|返利|刷礼物|博彩|赌博|賭博|股票|炒股|荐股|薦股|金融投资|金融投資|投资保本|投資保本|贷款|貸款|虚拟币|虛擬幣|医疗|醫療|诊断|診斷|治疗|治療|用药|用藥|药物剂量|藥物劑量|복권|도박|약물|금융)/iu.test(compact))return null;
 return value;
}
export function safeRoomAnswer(value:unknown):string|null{return safeRoomText(value,49);}
export function safeRoomConversationInput(value:unknown):boolean{return safeRoomText(value,50)!==null;}
/** Boolean producer approval alone is not permission to display arbitrary
 * raw user input or execute commands. The complete input and reply are each
 * independently checked; no punctuation heuristic for approved conversation. */
export function safeTrustedRoomReply(input:unknown,answer:unknown):string|null{
 return safeRoomConversationInput(input)?safeRoomAnswer(answer):null;
}
/** Exact locally knowable product/availability questions. No invented
 * human presence, product facts or fixed point on a movable floor. */
export function exactOfficeQuestion(raw:unknown,locale:UiLocale,approvedReply:string|null):string|null{
 if(!safeRoomConversationInput(raw)||typeof raw!=='string')return approvedReply;
 const q=raw.normalize('NFKC').trim().toLowerCase().replace(/[?？。！!]$/u,'');
 for(const kind of Object.keys(OFFICE_QUESTION_ALIASES['zh-CN']) as (keyof typeof OFFICE_QUESTION_ALIASES['zh-CN'])[]){
  if(Object.values(OFFICE_QUESTION_ALIASES).some(aliases=>(aliases[kind] as readonly string[]).includes(q)))return kind==='rest'&&approvedReply?approvedReply:safeRoomAnswer(OFFICE_QUESTION_COPY[locale][kind]);
 }
 return approvedReply;
}
/** Use the original question only to recognize an actual question or request;
 * it never leaves the worker, even when the bridge supplies a safe answer. */
export function isRoomQuestionOrRequest(value:unknown):boolean{
 const text=safeRoomAnswer(value);
 if(!text)return false;
 const normalized=text.normalize('NFKC').trim().toLowerCase();
 if((normalized.match(/[\p{L}\p{N}]/gu)?.length??0)<2)return false;
 return /[?]$|[吗嗎嘛]$/u.test(normalized)||
   /^(?:请问|想问|能否|可否|(?:可不可以|可以|能不能).+[吗麼么呢]|是否|怎么|怎样|如何|哪(?:里|个|一)|什么|为什么)/u.test(normalized)||
   /^(?:(?:can|could|would|will|how|what|where|why|who|when|is|are)\s+(?:you|we|i|this|that|the|it|does|do|should|we're|our|bots?|people)|please\s+(?:explain|tell|show|help))/u.test(normalized)||
   /(?:나요|예요|이에요|까요|습니까|주세요)[.!]?$/u.test(normalized);
}
/** Private RPC readers validate again. Synthetic answers contain no text until
 * painted; the renderer looks up the fixed preview copy in its current locale. */
export function safeOperatorReaction(raw:unknown,now:number):OperatorReaction|null{
 const fixed=safeLocalReaction(raw,now);
 if(fixed)return fixed;
 const t=reactionTiming(raw,now);if(!t)return null;
 const r=raw as Record<string,unknown>;
 if(r.kind==='voiceTest'&&t.scope==='preview')return {kind:r.kind,...t,scope:'preview'};
 if(r.kind!=='answer')return null;
 if(t.scope==='preview')return r.answer===undefined?{kind:'answer',...t,scope:'preview'}:null;
 const answer=safeRoomAnswer(r.answer);
 return answer===null?null:{kind:'answer',answer,...t,scope:'live'};
}

export const ROOM_ANSWER_REVIEW_MS=20_000;
export const PUBLIC_ROOM_ANSWER_MS=7000;
export type RoomAnswerReview=Readonly<{text:string;reviewId:number;expiresAt:number}>;
export type PublishedRoomAnswer=Readonly<{scope:'operator-reviewed'|'session-safe';text:string;publishedAt:number;expiresAt:number}>;
export function safeRoomAnswerReview(raw:unknown,now:number):RoomAnswerReview|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,text=safeRoomAnswer(r.text);
 if(!text||typeof r.reviewId!=='number'||typeof r.expiresAt!=='number'||!Number.isSafeInteger(r.reviewId)||
    !Number.isSafeInteger(r.expiresAt)||r.reviewId>now+1000||r.expiresAt<=now||r.expiresAt!==r.reviewId+ROOM_ANSWER_REVIEW_MS)return null;
 return {text,reviewId:r.reviewId,expiresAt:r.expiresAt};
}
export function safePublishedRoomAnswer(raw:unknown,now:number):PublishedRoomAnswer|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,text=safeRoomAnswer(r.text);
 if(!text||r.scope!=='operator-reviewed'&&r.scope!=='session-safe'||typeof r.publishedAt!=='number'||typeof r.expiresAt!=='number'||
    !Number.isSafeInteger(r.publishedAt)||!Number.isSafeInteger(r.expiresAt)||r.publishedAt>now||
    r.expiresAt<=now||r.expiresAt!==r.publishedAt+PUBLIC_ROOM_ANSWER_MS)return null;
 return {scope:r.scope,text,publishedAt:r.publishedAt,expiresAt:r.expiresAt};
}

/** Counts displayed responses in this local interaction window, never platform
 * like totals, viewer identity, gifts, spend or audience headcount. */
export type ReactionFeedback=Readonly<{responded:number;celebrations:number;at:number}>;
export function safeReactionFeedback(raw:unknown,now:number):ReactionFeedback|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(Object.keys(r).length!==3||typeof r.at!=='number'||!Number.isSafeInteger(r.at)||r.at>now||r.at<now-6500||
  typeof r.responded!=='number'||!Number.isSafeInteger(r.responded)||r.responded<0||r.responded>1_000_000||
  typeof r.celebrations!=='number'||!Number.isSafeInteger(r.celebrations)||r.celebrations<0||r.celebrations>r.responded)return null;
 return {responded:r.responded,celebrations:r.celebrations,at:r.at};
}
