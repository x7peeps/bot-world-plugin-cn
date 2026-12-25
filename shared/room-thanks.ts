import {guestText,guestGraphemes} from './live-guests.ts';
import {safeRoomAnswer} from './local-reaction-policy.ts';
import {ROOM_THANKS_ROWS,THANKS_TEMPLATE_REVISION,ZH_THANKS_GENERIC,zhThanksCountCaption,type Row} from './i18n-room-thanks.ts';
export {ROOM_THANKS_ROWS,THANKS_TEMPLATE_REVISION};

export const THANKS_KINDS=['enter','like','gift','danmu','follow','share'] as const;
export type ThanksKind=typeof THANKS_KINDS[number];
export type ThanksEvent=Readonly<{kind:ThanksKind;eventId:string;at:number;stableViewer?:true;viewerAlias?:string;
 verifiedCount?:number;nicknameApproved?:boolean;nickname?:string;returning?:true;supportive?:true;replyTrusted?:true;replyText?:string}>;
export type ThanksBatch=Readonly<{kind:ThanksKind;kinds:readonly ThanksKind[];at:number;likeCount?:number;
 nickname?:string;spokenNickname?:string;cacheSubject?:string;returning?:true;supportive?:true;multipleLikes?:true;answer?:string}>;
type Pending={kinds:Set<ThanksKind>;at:number;likes:number;exact:boolean;likeEvents:number;nickname?:string;returning?:true;supportive?:true;answer?:string};
const FRESH=18_000,MERGE=1200,WINDOW=60_000,ANONYMOUS_ANSWER_WINDOW=12_000,MAX_PENDING=12,MAX_VIEWERS=256,MAX_IDS=2048;
const rank:Record<ThanksKind,number>={gift:6,enter:5,follow:4,share:3,like:2,danmu:1};
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1&&v<=10000?v:null;
/** Never truncate a sensitive original into a permissible name. The optional
 * spoken name is only a candidate for the exact gateway template validator,
 * never permission to send arbitrary viewer text to speech. */
export function thanksNickname(raw:unknown):Readonly<{display:string;spoken?:string}>|null{
 const display=guestText(raw,16);
 if(!display)return null;
 const compact=guestGraphemes(display).filter(g=>/^[\p{L}\p{N}]+$/u.test(g)).join('');
 return {display,...(compact&&guestGraphemes(compact).length<=8&&compact.length<=16&&guestText(compact,16)?{spoken:compact}:{})};
}
function validEvent(e:ThanksEvent,now:number,armed:number){
 if(!THANKS_KINDS.includes(e.kind)||!Number.isSafeInteger(now)||!Number.isSafeInteger(e.at)||e.at<=armed||e.at>now+250||now-e.at>=FRESH)return false;
 const prefix=e.kind==='danmu'?'dm':e.kind;
 return typeof e.eventId==='string'&&new RegExp('^ax-'+prefix+'-\\d{5,12}$','u').test(e.eventId);
}
export type ThanksOffer='queued'|'merged'|'cooldown'|'duplicate'|'rejected';
/** In-memory, bounded per-room coalescer. Only the trusted live bridge
 * decoder can supply the stableViewer and verifiedCount markers. Legacy
 * nickname-derived hashes never become an exact person or exact like count. */
export class RoomThanksInbox{
 private armed=Infinity;
 private pending=new Map<string,Pending>();
 private sent=new Map<string,number>();
 private seen=new Map<string,number>();
 private names=new Map<string,{at:number;display:string}>();
 constructor(private readonly identityTag?:(stableAlias:string)=>string|undefined){}
 start(at:number){this.stop();if(Number.isSafeInteger(at))this.armed=at;}
 stop(){this.armed=Infinity;this.pending.clear();this.sent.clear();this.seen.clear();this.anonymize();}
 rebase(at:number){this.armed=at;this.pending.clear();this.seen.clear();this.anonymize();}
 /** Revoke room identity display immediately; a new explicit approved record may establish it later. */
 anonymize(){this.names.clear();for(const p of this.pending.values()){delete p.nickname;delete p.answer;}}
 private prune(now:number){
  for(const [key,p] of this.pending)if(now-p.at>=FRESH)this.pending.delete(key);
  for(const [key,at] of this.sent)if(now-at>=(key==='category:answer'?ANONYMOUS_ANSWER_WINDOW:WINDOW))this.sent.delete(key);
  for(const [id,at] of this.seen)if(now-at>=FRESH)this.seen.delete(id);
  for(const [key,name] of this.names)if(now-name.at>=360000)this.names.delete(key);
 }
 offer(e:ThanksEvent,now:number):ThanksOffer{
  if(!validEvent(e,now,this.armed))return 'rejected';
  this.prune(now);
  if(this.seen.has(e.eventId))return 'duplicate';
  if(this.seen.size>=MAX_IDS)return 'rejected';
  this.seen.set(e.eventId,e.at);
  const stable=e.stableViewer===true&&typeof e.viewerAlias==='string'&&/^[0-9a-f]{16,64}$/u.test(e.viewerAlias);
  const approvedAnswer=e.kind==='danmu'&&e.replyTrusted===true?safeRoomAnswer(e.replyText):null;
  // A legacy nickname hash cannot identify a person. Separate globally
  // throttled trusted answers from cosmetic thanks rather than pretending
  // every anonymous commenter is the same viewer for an entire minute.
  const key=stable?'viewer:'+e.viewerAlias:approvedAnswer?'category:answer':'category:'+e.kind;
  const p=this.pending.get(key);
  if(stable&&(e.nicknameApproved!==undefined||e.nickname!==undefined)){
   const name=e.nicknameApproved===true?thanksNickname(e.nickname):null;
   if(name&&(this.names.has(key)||this.names.size<MAX_VIEWERS))this.names.set(key,{at:now,display:name.display});
   else this.names.delete(key);
   if(p){const approved=this.names.get(key);if(approved)p.nickname=approved.display;else delete p.nickname;}
  }
  if(this.sent.has(key))return 'cooldown';
  const approved=stable?this.names.get(key):undefined;
  if(!p&&(this.pending.size>=MAX_PENDING||this.sent.size+this.pending.size>=MAX_VIEWERS))return 'rejected';
  const next:Pending=p??{kinds:new Set<ThanksKind>(),at:e.at,likes:0,exact:stable,likeEvents:0};
  next.kinds.add(e.kind);
  if(e.kind==='like'){
   const v=count(e.verifiedCount);
   next.likeEvents++;
   // The producer may prove a single real delta without proving a
   // person. Preserve that one event's count only; never sum a second
   // weak/anonymous event into a purported same-viewer total.
   if(v===null||next.likes+v>10000||!stable&&next.likeEvents>1)next.exact=false;
   else{next.likes+=v;if(!stable&&next.likeEvents===1)next.exact=true;}
  }
  if(approved)next.nickname=approved.display;else delete next.nickname;
  if(stable&&e.returning===true)next.returning=true;
  if(e.kind==='danmu'&&e.supportive===true)next.supportive=true;
  if(approvedAnswer)next.answer=approvedAnswer;
  this.pending.set(key,next);
  return p?'merged':'queued';
 }
 take(now:number,answerOnly=false):ThanksBatch|null{
  if(!Number.isSafeInteger(now)||this.armed===Infinity)return null;
  this.prune(now);
  for(const [key,p] of [...this.pending].sort((a,b)=>Number(!!b[1].answer)-Number(!!a[1].answer))){
   if(now-p.at<MERGE||answerOnly&&!p.answer)continue;
   this.pending.delete(key);this.sent.set(key,now);
   const kinds=[...p.kinds].sort((a,b)=>rank[b]-rank[a]);
   const name=thanksNickname(p.nickname);
   const tag=name?.spoken&&key.startsWith('viewer:')?this.identityTag?.(key.slice(7)):undefined;
   return {kind:kinds[0],kinds,at:p.at,...(p.exact&&p.likes>0?{likeCount:p.likes}:{}),
    ...(key.startsWith('viewer:')&&(p.likeEvents>=2||p.exact&&p.likes>=2)?{multipleLikes:true}:{}),
    ...(name?{nickname:name.display,...(name.spoken?{spokenNickname:name.spoken}:{})}:{}),
    ...(typeof tag==='string'&&/^[a-f0-9]{64}$/u.test(tag)?{cacheSubject:tag}:{}),
    ...(p.returning?{returning:true}:{}),...(p.supportive?{supportive:true}:{}),...(p.answer?{answer:p.answer}:{})};
  }
  return null;
 }
}

export type ThanksPhrase=Readonly<{baseId:string;phraseId:string;cooldownId:string;display:string;speech:string;spokenName?:string}>;
type ThanksCopyOptions=Readonly<{likes?:number;multipleLikes?:boolean;nickname?:string;kind?:ThanksKind}>;
const repeatIds=['thanks-07','thanks-08','thanks-09','thanks-10','thanks-28'];
const bounded=(s:string)=>s.length<=49&&Array.from(s).length<=49;
const voiceKind=(kind:ThanksKind)=>kind==='enter'?'welcome':kind==='danmu'?'danmuThanks':kind;
export function roomThanksSpeech(id:string,options:ThanksCopyOptions={}):ThanksPhrase|null{
 const p=ROOM_THANKS_ROWS.find(r=>r.id===id);if(!p)return null;
 const n=count(options.likes);
 if(id==='thanks-07'&&n!==2||id==='thanks-08'&&n!==3||id==='thanks-09'&&n!==5)return null;
 if((id==='thanks-10'||id==='thanks-28')&&!(n!==null&&n>=2||options.multipleLikes===true))return null;
 const name=thanksNickname(options.nickname);
 const generic=id==='thanks-01'?ZH_THANKS_GENERIC.other:options.kind==='enter'||p.kinds.length===1&&p.kinds[0]==='enter'?ZH_THANKS_GENERIC.enter:ZH_THANKS_GENERIC.other;
 let actual=name?.display;
 let display=p.text.replace('{name}',()=>actual??generic);
 if(!bounded(display)){actual=undefined;display=p.text.replace('{name}',()=>generic);}
 if(repeatIds.slice(0,4).includes(id)&&n!==null&&n>=2){
  const caption=zhThanksCountCaption(display,n);
  if(bounded(caption))display=caption;
 }
 let spokenName=actual?name?.spoken:undefined;
 let speech=p.text.replace('{name}',()=>spokenName??generic);
 if(!bounded(speech)){spokenName=undefined;speech=p.text.replace('{name}',()=>generic);}
 return bounded(display)&&bounded(speech)?{baseId:id,phraseId:id,cooldownId:repeatIds.includes(id)?'thanks-repeat':id,display,speech,...(spokenName?{spokenName}:{})}:null;
}
function eligible(p:Row,batch:ThanksBatch){
 return (batch.kinds.length===1?p.kinds.includes(batch.kind):p.general===true&&batch.kinds.every(k=>p.kinds.includes(k)))&&
  (p.context===undefined||p.context==='repeat'&&batch.kind==='like'&&(batch.multipleLikes===true||count(batch.likeCount)!==null&&batch.likeCount!>=2)||
   p.context==='return'&&batch.returning===true||p.context==='supportive'&&batch.supportive===true);
}
const fromBatch=(batch:ThanksBatch):ThanksCopyOptions=>({kind:batch.kind,likes:batch.likeCount,multipleLikes:batch.multipleLikes,nickname:batch.nickname});
export class RoomThanksPhrases{
 private recent:string[]=[];
 constructor(private readonly random:()=>number=Math.random){}
 clear(){this.recent=[];}
 pick(batch:ThanksBatch):ThanksPhrase|null{
  if(!THANKS_KINDS.includes(batch.kind)||!batch.kinds.length||batch.kinds.some(k=>!THANKS_KINDS.includes(k)))return null;
  const choices=ROOM_THANKS_ROWS.filter(p=>eligible(p,batch)).flatMap(p=>{
   const line=roomThanksSpeech(p.id,fromBatch(batch));
   return line&&!this.recent.includes(line.cooldownId)?[line]:[];
  });
  if(!choices.length)return null;
  const rand=this.random(),i=Number.isFinite(rand)?Math.min(choices.length-1,Math.max(0,Math.floor(rand*choices.length))):0;
  const line=choices[i];this.recent.push(line.cooldownId);if(this.recent.length>5)this.recent.shift();return line;
 }
}
/** Capability negotiation is intentionally fail-closed. No HTTP request is
 * made here: a future scoped gateway receipt must actually advertise v3
 * before the worker enables this exact fixed-template pathway. */
export function thanksGatewayRequest(phrase:ThanksPhrase,batch:ThanksBatch,capability:unknown):Readonly<{
 templateRevision:string;phraseId:string;kind:string;text:string;name?:string
}>|null{
 if(!capability||typeof capability!=='object'||Array.isArray(capability))return null;
 const c=capability as Record<string,unknown>,kind=voiceKind(batch.kind);
 if(c.revision!==THANKS_TEMPLATE_REVISION||!Array.isArray(c.kinds)||!c.kinds.includes(kind))return null;
 const p=ROOM_THANKS_ROWS.find(r=>r.id===phrase.baseId);
 if(!p||!eligible(p,batch))return null;
 const exact=roomThanksSpeech(p.id,fromBatch(batch));
 if(!exact||exact.display!==phrase.display||exact.speech!==phrase.speech||exact.phraseId!==phrase.phraseId||
    exact.spokenName!==phrase.spokenName||exact.spokenName&&c.named!==true)return null;
 return {templateRevision:THANKS_TEMPLATE_REVISION,phraseId:exact.phraseId,kind,text:exact.speech,...(exact.spokenName?{name:exact.spokenName}:{})};
}
