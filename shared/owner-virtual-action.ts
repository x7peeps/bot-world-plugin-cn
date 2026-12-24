import {guestText} from './live-guests.ts';
import {thanksNickname} from './room-thanks.ts';
import {safeRoomAnswer} from './local-reaction-policy.ts';
import type {OwnerVirtualStatus,VirtualMoveResult} from './live-owner-pose.ts';
import type {UiLocale} from '../src/types.ts';
import {readGuestFacilityIntent,type GuestEngagementSignal,type GuestFacilityAction} from './guest-engagement.ts';
import {OWNER_DESK_ACTION_ALIASES,OWNER_VIRTUAL_ACTION_PHRASES,OWNER_COMMAND_ALIASES,OWNER_PREFIX_COPY,OWNER_STATE_QUESTION_PREFIX,OWNER_STATE_QUESTIONS,OWNER_STATE_COPY} from './i18n-owner-virtual-action.ts';

export type OwnerVirtualFacility=keyof typeof OWNER_VIRTUAL_ACTION_PHRASES['zh-CN'];
export type OwnerVirtualMove=Readonly<{facility:OwnerVirtualFacility;at:number;nickname?:string}>;
export type VirtualRoomAction=Readonly<{target:'owner';facility:OwnerVirtualFacility}|{target:'self';facility:GuestFacilityAction}>;
export function readVirtualRoomAction(raw:unknown):VirtualRoomAction|null{
 const phrase=guestText(raw,50);if(!phrase)return null;
 const self=readGuestFacilityIntent(phrase);if(self)return {target:'self',facility:self};
 for(const locale of Object.keys(OWNER_COMMAND_ALIASES) as UiLocale[])for(const [facility,aliases] of Object.entries(OWNER_COMMAND_ALIASES[locale]))
  if(['',...Object.values(OWNER_PREFIX_COPY[locale])].some(prefix=>(aliases as readonly string[]).some(alias=>phrase===prefix+alias)))return {target:'owner',facility:facility as OwnerVirtualFacility};
 for(const locale of Object.values(OWNER_VIRTUAL_ACTION_PHRASES))for(const [facility,phrases] of Object.entries(locale))
  if((phrases as readonly string[]).includes(phrase))return {target:'owner',facility:facility as OwnerVirtualFacility};
 for(const locale of Object.values(OWNER_DESK_ACTION_ALIASES))if((locale.desk as readonly string[]).includes(phrase))return {target:'owner',facility:'desk'};
 return null;
}
/** Only a private in-memory one-use pixel movement request, on real
 * fresh stable viewer danmu in a verified selected live room. No viewer
 * identity, raw message, system command, or tool action leaves this inbox. */
export class OwnerVirtualActionInbox{
 private armed=Infinity;
 private pending:OwnerVirtualMove|null=null;
 private last=-Infinity;
 private viewers=new Map<string,number>();
 private events=new Map<string,number>();
 start(at:number){this.stop();if(Number.isSafeInteger(at))this.armed=at;}
 stop(){this.armed=Infinity;this.pending=null;this.last=-Infinity;this.viewers.clear();this.events.clear();}
 rebase(at:number){this.armed=at;this.pending=null;this.events.clear();}
 offer(e:GuestEngagementSignal,raw:unknown,now:number){
  const action=readVirtualRoomAction(raw);return action?.target==='owner'&&this.offerFacility(e,action.facility,now);
 }
 offerFacility(e:GuestEngagementSignal,facility:OwnerVirtualFacility,now:number,nickname?:string){
  if(!Object.hasOwn(OWNER_VIRTUAL_ACTION_PHRASES['zh-CN'],facility)||this.armed===Infinity||e.kind!=='danmu'||e.stableViewer!==true||
   typeof e.viewerAlias!=='string'||!/^[0-9a-f]{16,64}$/u.test(e.viewerAlias)||
   !/^ax-dm-\d{5,12}$/u.test(e.eventId)||!Number.isSafeInteger(e.at)||!Number.isSafeInteger(now)||
   e.at<=this.armed||e.at>now+250||now-e.at>5000||this.events.has(e.eventId))return false;
  for(const [id,at] of this.events)if(now-at>60000)this.events.delete(id);
  for(const [key,at] of this.viewers)if(now-at>=60000)this.viewers.delete(key);
  if(this.events.size>=2048)return false;this.events.set(e.eventId,e.at);
  if(this.pending&&now-this.pending.at>8500)this.pending=null;
  if(this.pending||now-this.last<25000||this.viewers.has(e.viewerAlias)||this.viewers.size>=256)return false;
  this.last=now;this.viewers.set(e.viewerAlias,now);const name=thanksNickname(nickname)?.display;this.pending={facility,at:e.at,...(name?{nickname:name}:{})};return true;
 }
 anonymize(){if(this.pending){const {nickname:_nickname,...move}=this.pending;this.pending=move;}}
 take(now:number):OwnerVirtualMove|null{
  const move=this.pending;this.pending=null;return move&&this.armed!==Infinity&&now-move.at<=5000?move:null;
 }
}

export type OwnerStateQuestionKind=keyof typeof OWNER_STATE_QUESTIONS['zh-CN'];
export type OwnerStateQuestion=Readonly<{kind:OwnerStateQuestionKind;at:number;nickname?:string}>;
export function readOwnerStateQuestion(raw:unknown):OwnerStateQuestionKind|null{
 const safe=guestText(raw,50);if(!safe)return null;
 const phrase=safe.normalize('NFKC').toLowerCase().replace(/[?？。！!]$/u,'');
 for(const [locale,slots] of Object.entries(OWNER_STATE_QUESTIONS))for(const [kind,words] of Object.entries(slots)){
  const prefixes=['',...Object.values(OWNER_PREFIX_COPY[locale as UiLocale]),...Object.values(OWNER_STATE_QUESTION_PREFIX[locale as UiLocale])];
  if(prefixes.some(prefix=>(words as readonly string[]).some(word=>phrase===prefix+word)))return kind as OwnerStateQuestionKind;
 }
 return null;
}
export type OwnerQuestionSignal=Readonly<{kind:string;eventId:string;at:number;stableViewer?:true;viewerAlias?:string}>;
/** A question reads one current virtual pose. No stable identity is invented for
 * a legacy anonymous viewer; such questions additionally share a global cooldown. */
export class OwnerStateQuestionInbox{
 private armed=Infinity;private pending:OwnerStateQuestion|null=null;private last=-Infinity;
 private events=new Set<string>();private viewers=new Map<string,number>();
 start(at:number){this.stop();if(Number.isSafeInteger(at))this.armed=at;}
 stop(){this.armed=Infinity;this.pending=null;this.last=-Infinity;this.events.clear();this.viewers.clear();}
 rebase(at:number){this.armed=at;this.pending=null;this.events.clear();}
 anonymize(){if(this.pending){const {nickname:_nickname,...question}=this.pending;this.pending=question;}}
 offer(e:OwnerQuestionSignal,kind:OwnerStateQuestionKind,now:number,nickname?:string){
  if(!Object.hasOwn(OWNER_STATE_QUESTIONS['zh-CN'],kind)||this.armed===Infinity||e.kind!=='danmu'||!/^ax-dm-\d{5,12}$/u.test(e.eventId)||
   !Number.isSafeInteger(e.at)||!Number.isSafeInteger(now)||e.at<=this.armed||e.at>now+250||now-e.at>5000||this.events.has(e.eventId))return false;
  this.events.add(e.eventId);if(this.events.size>512)this.events.delete(this.events.values().next().value!);
  for(const [key,at] of this.viewers)if(now-at>=60000)this.viewers.delete(key);
  const stable=e.stableViewer===true&&typeof e.viewerAlias==='string'&&/^[0-9a-f]{16,64}$/u.test(e.viewerAlias)?e.viewerAlias:null;
  if(this.pending&&now-this.pending.at>8500)this.pending=null;
  if(this.pending||now-this.last<25000||stable&&this.viewers.has(stable)||this.viewers.size>=256)return false;
  if(stable)this.viewers.set(stable,now);this.last=now;
  const name=stable?thanksNickname(nickname)?.display:undefined;
  this.pending={kind,at:e.at,...(name?{nickname:name}:{})};return true;
 }
 take(now:number):OwnerStateQuestion|null{const q=this.pending;this.pending=null;return q&&this.armed!==Infinity&&now-q.at<=8500?q:null;}
}
export type OwnerStateAnswer=Readonly<{display:string;speech:string}>;
function namedLine(line:string,locale:UiLocale,raw:unknown):OwnerStateAnswer|null{
 const copy=OWNER_STATE_COPY[locale],name=thanksNickname(raw),compose=(n:string)=>n+copy.join+line;
 const neutral=compose(copy.generic);
 const display=safeRoomAnswer(compose(name?.display??copy.generic))??safeRoomAnswer(neutral);
 const speech=safeRoomAnswer(compose(name?.spoken??copy.generic))??safeRoomAnswer(neutral);
 return display&&speech?{display,speech}:null;
}
export function formatOwnerStateAnswer(state:OwnerVirtualStatus,locale:UiLocale,name?:string):OwnerStateAnswer|null{
 const states=OWNER_STATE_COPY[locale].states;
 return namedLine(states[state.state]??states.unknown,locale,name);
}
export function formatOwnerMoveAnswer(result:VirtualMoveResult,facility:OwnerVirtualFacility,state:OwnerVirtualStatus,locale:UiLocale,name?:string):OwnerStateAnswer|null{
 if(result==='already')return formatOwnerStateAnswer(state,locale,name);
 const c=OWNER_STATE_COPY[locale];
 const line=result==='walking'?c.go.replace('{target}',c.targets[facility]):result==='stayed'?c.stay:result==='unreachable'?c.unreachable:c.protected;
 return namedLine(line,locale,name);
}
