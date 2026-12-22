import type {UiLocale} from '../src/types.ts';
export const LOCAL_REACTION_KINDS=['wave','heart','office','idea','music','thanks'] as const;
export type LocalReactionKind=typeof LOCAL_REACTION_KINDS[number];
export type LocalReactionScope='preview'|'live';
export type LocalReaction=Readonly<{kind:LocalReactionKind;scope:LocalReactionScope;startsAt:number;endsAt:number}>;
export const REACTION_DURATION_MS=5000;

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
export function safeLocalReaction(raw:unknown,now:number,scope?:LocalReactionScope):LocalReaction|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>,s=r.scope,t=r.startsAt,e=r.endsAt;
 if(!LOCAL_REACTION_KINDS.includes(r.kind as LocalReactionKind)||s!=='preview'&&s!=='live'||scope&&scope!==s||
   typeof t!=='number'||typeof e!=='number'||!Number.isSafeInteger(t)||!Number.isSafeInteger(e)||
   t>now+1000||t<now-REACTION_DURATION_MS||e<=now||e<=t||e-t>REACTION_DURATION_MS)return null;
 return {kind:r.kind as LocalReactionKind,scope:s,startsAt:t,endsAt:e};
}
