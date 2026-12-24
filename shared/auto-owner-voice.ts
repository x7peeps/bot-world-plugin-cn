import {LOCAL_REACTION_LINES} from './i18n-local-reactions.ts';
import {safeRoomAnswer} from './local-reaction-policy.ts';
import type {ThanksPhrase,ThanksBatch} from './room-thanks.ts';
import type {UiLocale} from '../src/types.ts';

export const AUTO_VOICE_SCOPE=['gift','answer','welcome','like'] as const;
export const AUTO_VOICE_ALL_SCOPE=[...AUTO_VOICE_SCOPE,'danmuThanks','follow','share'] as const;
export type AutoVoiceKind=typeof AUTO_VOICE_ALL_SCOPE[number];
export type AutoVoiceLine=Readonly<{kind:AutoVoiceKind;text:string;thanks?:Readonly<{phrase:ThanksPhrase;batch:ThanksBatch}>}>;
export type AutoVoiceEvent=Readonly<{kind:AutoVoiceKind;at:number;text?:string;thanks?:AutoVoiceLine['thanks']}>;
export const AUTO_VOICE_EVENT_TTL_MS=18_000;
export const AUTO_VOICE_SESSION_TTL_SEC=30;
export const AUTO_VOICE_WELCOME_COPY={
 'zh-CN':LOCAL_REACTION_LINES['zh-CN'].enter,
 en:LOCAL_REACTION_LINES.en.enter,
 ko:LOCAL_REACTION_LINES.ko.enter,
} as const;
export const AUTO_VOICE_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

export function autoVoiceScope(raw:unknown):AutoVoiceKind[]|null{
 if(!Array.isArray(raw)||raw.length<1||raw.length>AUTO_VOICE_ALL_SCOPE.length)return null;
 const s=AUTO_VOICE_ALL_SCOPE.filter(kind=>raw.includes(kind));
 return s.length===raw.length?s:null;
}
export function autoVoiceLine(event:AutoVoiceEvent,locale:UiLocale):AutoVoiceLine|null{
 const {kind}=event,p=LOCAL_REACTION_LINES[locale];
 const text=safeRoomAnswer(kind==='welcome'?AUTO_VOICE_WELCOME_COPY[locale]:
  kind==='answer'?(event.text??p.question):kind==='gift'?p.gift:kind==='like'?p.like:locale==='zh-CN'?event.thanks?.phrase.speech:null);
 return text&&Array.from(text).length<=49&&text.length<=49?{kind,text,...(locale==='zh-CN'&&event.thanks?{thanks:event.thanks}:{})}:null;
}
export function checkAutoVoiceLine(line:AutoVoiceLine):AutoVoiceLine|null{
 const {kind,text}=line;
 if(!(AUTO_VOICE_SCOPE as readonly AutoVoiceKind[]).includes(kind)||!safeRoomAnswer(text)||text.length>49||Array.from(text).length>49)return null;
 if(kind!=='answer'&&!(['zh-CN','en','ko'] as const).some(locale=>autoVoiceLine({kind,at:0},locale)?.text===text))return null;
 return {kind,text};
}

/** Only fed by the existing verified live reaction worker, never by a panel or
 * capture HTTP command. A non-authorized or late event cannot survive a session. */
export class AutoVoiceInbox{
 private scope:readonly AutoVoiceKind[]=[];
 private armedAt=Infinity;
 private previous=new Map<AutoVoiceKind,number>();
 private list:AutoVoiceEvent[]=[];
 start(scope:readonly AutoVoiceKind[],now:number){
  this.clear();this.scope=[...scope];this.armedAt=now;
 }
 hasScope(kind:AutoVoiceKind){return this.scope.includes(kind);}
 clear(){this.armedAt=Infinity;this.scope=[];this.list=[];}
 /** A live transport may restart without ending its separately authorized room. */
 rebase(now:number){this.list=[];if(this.scope.length)this.armedAt=now;}
 discardNamed(){this.list=this.list.filter(e=>!e.thanks?.batch.nickname&&!(e.kind==='answer'&&e.text));}
 discardPendingThanks(){this.list=this.list.filter(e=>!e.thanks);}
 private expire(now:number){this.list=this.list.filter(e=>e.at<=now&&now-e.at<AUTO_VOICE_EVENT_TTL_MS);}
 offer(event:AutoVoiceEvent,now:number){
  this.expire(now);
  const {at,kind,text,thanks}=event;
  if(at<=this.armedAt||at!==now||!this.scope.includes(kind)||kind==='answer'&&text!==undefined&&!safeRoomAnswer(text))return false;
  const cooldown=kind==='welcome'?15_000:kind==='like'?45_000:9000;
  if(at-(this.previous.get(kind)??-Infinity)<cooldown||this.list.some(e=>e.kind===kind))return false;
  // Preserve FIFO but make room for a gift/answer before cosmetic extras.
  if(this.list.length>=2){
   if(kind==='welcome'||kind==='like')return false;
   const low=this.list.findIndex(e=>e.kind==='like');
   if(low<0)return false;
   this.list.splice(low,1);
  }
  this.previous.set(kind,at);this.list.push({kind,at,...(kind==='answer'&&text?{text}:{}),...(thanks?{thanks}:{})});return true;
 }
 /** Worker calls this only after durable real-room entry claim and fresh authorization. */
 welcomeOwner(now:number){
  this.expire(now);
  if(!this.scope.includes('welcome')||now<this.armedAt||
    now-(this.previous.get('welcome')??-Infinity)<15_000||this.list.some(e=>e.kind==='welcome')||this.list.length>=2)return false;
  this.previous.set('welcome',now);this.list.push({kind:'welcome',at:now});return true;
 }
 take(now:number){this.expire(now);return this.list.shift()??null;}
}
