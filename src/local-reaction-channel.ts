import {createHmac,randomBytes} from 'node:crypto';
import {GuestRoster,GUEST_PORT,type GuestSignal} from './guest-roster.ts';
import {guestAvatarPixels,guestText,guestSpeechText} from '../shared/live-guests.ts';
import {publicGuestBadgeLevel,type GuestEngagementSignal} from '../shared/guest-engagement.ts';
import {OwnerVirtualActionInbox,OwnerStateQuestionInbox,readVirtualRoomAction,readOwnerStateQuestion,type OwnerVirtualFacility,type OwnerStateQuestionKind,type OwnerQuestionSignal,type OwnerStateAnswer} from '../shared/owner-virtual-action.ts';
import {RoomThanksInbox,RoomThanksPhrases,thanksNickname,type ThanksEvent} from '../shared/room-thanks.ts';
import type {UiLocale} from './types.ts';
import {RoomVote,decodeRoomVote,type VerifiedBallot} from '../shared/room-vote.ts';
import type {AdvisorRoomProof} from './advisor-live-controller.ts';
import type {AdvisorSignal} from '../shared/advisor-gesture-policy.ts';
import {isSafeKey} from './types.ts';
import {AutoVoiceInbox,type AutoVoiceKind} from '../shared/auto-owner-voice.ts';
import {PUBLIC_FIXED_ACTIONS,type PublicFixedAction,type LocalReaction,classifyLocalReaction,LOCAL_REACTION_KINDS,localReactionUrl,REACTION_DURATION_MS,reactionDuration,OWNER_PULSE_MS,safeOwnerReactionPulse,safeOperatorReaction,safeRoomAnswer,safeTrustedRoomReply,safeRoomConversationInput,exactOfficeQuestion,isRoomQuestionOrRequest,ROOM_ANSWER_REVIEW_MS,PUBLIC_ROOM_ANSWER_MS,safeRoomAnswerReview,safePublishedRoomAnswer,
 safeReactionFeedback,type ReactionFeedback,type OperatorReaction,type LocalReactionKind,type RoomAnswerReview,type PublishedRoomAnswer,type OwnerReactionPulse} from '../shared/local-reaction-policy.ts';

const BODY_LIMIT=36_864, EVENT_LIMIT=50, KNOWN_IDS=512, FRESH_MS=6500, FUTURE_MS=1500;
export const REACTION_POLL_MS=2000;
export const REACTION_COOLDOWN_MS=9750;
export const REACTION_LEASE_MS=12_000;
export const WELCOME_COOLDOWN_MS=15_000;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
type Effect={kind:Exclude<LocalReactionKind,'namedWave'>}|{kind:'namedWave';botId:string}|{kind:'answer';answer:string;publicSafe?:true;fallback?:LocalReactionKind};
type DecodedItem={id:string;seq:number;at:number;effect:Effect|null;guest?:GuestSignal;speechGuest?:GuestSignal;ballot?:VerifiedBallot;ownerMove?:{event:GuestEngagementSignal;facility:OwnerVirtualFacility;nickname?:string};ownerQuestion?:{event:OwnerQuestionSignal;kind:OwnerStateQuestionKind;nickname?:string};thanks?:ThanksEvent};
const priorities:Record<Effect['kind'],number>={gift:4,answer:3,like:2,wave:1,heart:1,office:1,idea:1,music:1,thanks:1,enter:0,nod:0,question:0,namedWave:2,likeBurst:2};
type DecodedBatch={mode:'waiting'|'live';at:number;items:DecodedItem[];ended?:true;stableVoters?:true;publicViewer?:true;stableViewers?:true;weakPublicNames?:true;streamEpoch?:string;streamEpochMs?:number};
export type VerifiedRoomObservation=Readonly<{mode:'live'|'ended'|'unavailable';at:number}>;
export type LocalReactionStatus=Readonly<{configured:boolean;armed:boolean;mode:'off'|'waiting'|'live'|'preview';hasFreshEffect?:true;automatic?:true}>;
export type LocalReactionArmBlock='capture-not-ready'|'different-capture-owner'|'rehearsal'|'takeover'|'office-required'|'bridge-not-configured';
export type LocalReactionCommand={op:'status'|'preview'|'lease'|'autoLease'|'pause'|'suspend'|'autoRestore'|'pauseBackground'|'resumeBackground'}|{op:'arm';confirmLive:true}|{op:'autoArm'|'autoEnter';confirmLive:true}|
  {op:'setAdvisor';botId:string|null;confirmVisuals:true}|{op:'publishAnswer';reviewId:number;confirm:true}|{op:'showFixed';action:PublicFixedAction;botId?:string}|{op:'clearFixed'}|{op:'voteStart'|'voteStop'};
const obj=(raw:unknown):Record<string,unknown>|null=>raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
const clockPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const eventPattern=/^ax-(dm|gift|like|enter|follow|share)-\d{5,12}$/u;
const aliasHash=/^[0-9a-f]{12}$/iu;

export async function readReactionBatch(address:unknown,signal:AbortSignal,read:Fetch=fetch):Promise<unknown>{
 const endpoint=localReactionUrl(address);if(!endpoint||signal.aborted)return null;
 try{
  const response=await read(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
   headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(2200)])});
  if(!response.ok||response.redirected||response.url&&response.url!==endpoint||!response.body||
    !/^application\/json(?:;|$)/iu.test(response.headers.get('content-type')??''))return null;
  const cap=response.headers.get('content-length'),r=response.body.getReader();
  try{
   if(cap!==null&&(!/^\d{1,5}$/u.test(cap)||Number(cap)>BODY_LIMIT||Number(cap)<1))return null;
   const buffer=new Uint8Array(BODY_LIMIT);let loaded=0;
   for(;;){
    const chunk=await r.read();if(chunk.done)break;
    if(!chunk.value||loaded+chunk.value.length>BODY_LIMIT)return null;
    buffer.set(chunk.value,loaded);loaded+=chunk.value.length;
   }
   if(!loaded||signal.aborted||cap!==null&&Number(cap)!==loaded)return null;
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,loaded)));
  }finally{void r.cancel().catch(()=>{});r.releaseLock();}
 }catch{return null;}
}
/** Raw bridge fields are consumed and discarded here. The service state only
 * contains time, event watermarks and fixed effects or a separately validated
 * private answer. It has no raw message API. */
type NamedRoster=readonly {id:string;name:string}[];
function namedBot(raw:unknown,roster:NamedRoster):string|null{
 if(typeof raw!=='string'||raw.length>40||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(raw))return null;
 const text=raw.normalize('NFKC').trim().replace(/^@/u,'').replace(/[。！!]$/u,'');
 const matches=roster.filter(b=>typeof b.name==='string'&&b.name.length>=2&&b.name.length<=24&&
  /^[\p{L}\p{N} ·_-]+$/u.test(b.name)&&safeRoomAnswer(b.name)&&text===b.name.normalize('NFKC'));
 return matches.length===1?matches[0].id:null;
}
function parse(raw:unknown,now:number,withGuests=false,roster:NamedRoster=[],publicIdentity=withGuests,legacyIdentity=false,thanksNames=false,durableGuestDisplay=false,locale:UiLocale='zh-CN',localAnswers=false):DecodedBatch|null{
 const r=obj(raw);if(!r||r.ok!==true||typeof r.updatedAt!=='string'||!clockPattern.test(r.updatedAt)||
   !Array.isArray(r.items)||r.items.length>EVENT_LIMIT)return null;
 const at=Date.parse(r.updatedAt);
 if(!Number.isFinite(at)||at<now-FRESH_MS||at>now+FUTURE_MS)return null;
 if(r.isPreview===true||r.mode==='preview_offline')return null;
 if(r.roomStatus==='idle')return {mode:'waiting',at,items:[],ended:true};
 if(r.roomStatus==='not_running'||r.roomStatus==='permission_denied'||r.roomStatus==='unavailable')return {mode:'waiting',at,items:[]};
 if(r.roomStatus!=='live'||r.reason!==null||r.isPreview===true||r.mode==='preview_offline')return null;
 const stableVoters=r.voteIdentity==='stable-room-person-v1',publicViewer=r.guestIdentity==='public-viewer-v1';
 const stableViewers=r.viewerIdentity==='stable-room-person-v1';
 const weakPublicNames=publicViewer&&r.viewerIdentity==='nickname-hash-only-v1';
 // The bridge may advertise the audited older string or a structured count
 // contract. Only an explicit *non-aggregate* delta is an exact event count;
 // neither format is evidence of stable viewer identity.
 const countContract=obj(r.countSemantics);
 const deltaLikeCounts=r.countSemantics==='per-event-delta-v1'||countContract?.version==='per-event-delta-v1'&&countContract.aggregate===false;
 const hexEpoch=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{32}$/u.test(value)?value:undefined;
 // Older audited producers use their process start time in Unix milliseconds;
 // newer producers may include an opaque hex instance ID during migration.
 // This is a stream-generation marker, never evidence of viewer identity.
 const streamEpochMs=typeof r.streamEpoch==='number'&&Number.isSafeInteger(r.streamEpoch)&&r.streamEpoch>=946684800000&&r.streamEpoch<=at+FUTURE_MS?r.streamEpoch:undefined;
 const hex=hexEpoch(r.streamEpoch)??hexEpoch(r.streamEpochHex);
 const streamEpoch=hex??(streamEpochMs!==undefined?'ms:'+String(streamEpochMs):undefined);
 publicIdentity=publicIdentity&&(legacyIdentity||publicViewer);
 const durableIdentity=durableGuestDisplay&&publicViewer&&stableViewers;
 const thanksIdentity=publicViewer&&(publicIdentity||thanksNames);
 const items:DecodedItem[]=[];
 for(const rawItem of r.items){
  const i=obj(rawItem);if(!i||typeof i.eventId!=='string'||!eventPattern.test(i.eventId)||
    (i.type!=='enter'||i.aliasHash!==undefined)&&(typeof i.aliasHash!=='string'||!aliasHash.test(i.aliasHash))||
    i.type==='enter'&&i.count!==undefined&&(typeof i.count!=='number'||!Number.isSafeInteger(i.count)||i.count<1||i.count>10_000)||
    typeof i.seq!=='number'||!Number.isSafeInteger(i.seq)||i.seq<0||
    typeof i.tsMs!=='number'||!Number.isSafeInteger(i.tsMs)||i.tsMs<now-FRESH_MS||i.tsMs>now+FUTURE_MS||
    i.isPreview!==undefined&&i.isPreview!==false||i.source!=='webcast_mate_ax'||
    i.type!=='gift'&&i.type!=='danmu'&&i.type!=='like'&&i.type!=='enter'&&i.type!=='follow'&&i.type!=='share'||
    !i.eventId.startsWith(i.type==='danmu'?'ax-dm-':'ax-'+i.type+'-'))continue;
  // No raw amount, gift name, account, viewer count or sender is projected.
  const safeDanmu=i.type==='danmu'&&(i.riskTags===undefined||Array.isArray(i.riskTags)&&!i.riskTags.length);
  const approvedReply=safeDanmu&&i.replyTrusted===true?safeTrustedRoomReply(i.text,i.replyText):null;
  const trustedAnswer=safeDanmu&&localAnswers&&(approvedReply||!Object.hasOwn(i,'replyText'))?
    exactOfficeQuestion(i.text,locale,approvedReply):approvedReply;
  let effect:Effect|null=null;
  if(i.riskTags!==undefined&&(!Array.isArray(i.riskTags)||i.riskTags.length!==0))effect=null;
  else if(i.type==='gift'||i.type==='like'||i.type==='enter')effect={kind:i.type};
  else if(i.type==='follow'||i.type==='share')effect={kind:'thanks'};
  else if(trustedAnswer)effect={kind:'answer',answer:trustedAnswer,publicSafe:true,fallback:'question'};
  else if(roster.length&&namedBot(i.text,roster))effect={kind:'namedWave',botId:namedBot(i.text,roster)!};
  else if(Object.hasOwn(i,'replyText')){
   const answer=safeRoomAnswer(i.replyText);
   if(answer!==null){
    if(isRoomQuestionOrRequest(i.text))effect={kind:'answer',answer,fallback:'question'};
    else if(classifyLocalReaction(i.text)==='wave')effect={kind:'wave'};
   }
  }else{
   const kind=classifyLocalReaction(i.text);if(kind&&kind!=='namedWave')effect={kind};
  }
  const viewerKey=stableViewers&&i.viewerAliasStable===true&&typeof i.viewerAlias==='string'&&/^[0-9a-f]{16,64}$/u.test(i.viewerAlias)?i.viewerAlias:null;
  const requestedMove=safeDanmu?readVirtualRoomAction(i.text):null;
  const localMove=viewerKey?requestedMove:null;
  const ownerQuestion=safeDanmu&&!requestedMove?readOwnerStateQuestion(i.text):null;
  const approvedName=viewerKey&&thanksIdentity?thanksNickname(i.nickname)?.display:undefined;
  // Static producer answers must not claim a virtual state or move that only
  // the selected office can verify. Legacy identity cannot control movement.
  if(requestedMove||ownerQuestion)effect=null;
  const legacyKey=typeof i.aliasHash==='string'&&aliasHash.test(i.aliasHash)?i.aliasHash:null;
  const guestKey=viewerKey??legacyKey;
  const showGuestIdentity=publicIdentity||durableIdentity&&viewerKey!==null;
  // Explicit public name approval permits display of a current event field
  // even on the producer's documented nickname-hash-only channel. It never
  // grants a stable-person identity, name speech/cache, avatar/chat linkage
  // or a self-control action. Missing/unsafe current names clear the label.
  const showWeakName=durableGuestDisplay&&weakPublicNames&&legacyKey!==null&&i.viewerAliasStable===false&&i.viewerAlias===null;
  // The selected-office public-display grant plus the trusted source's
  // public-event marker permits this specific public caption. Stable viewers
  // can keep it on their exact existing avatar; weak/unavailable identity is
  // event-local only and never impersonates another existing guest.
  const publicSpeech=withGuests&&safeDanmu&&(publicIdentity||durableGuestDisplay&&publicViewer)?guestSpeechText(i.text):undefined;
  const speechGuest:GuestSignal|undefined=publicSpeech&&!viewerKey?{key:'speech:'+i.eventId,kind:'danmu',speechOnly:true,
    nickname:guestText(i.nickname,16)??null,speech:publicSpeech}:undefined;
  const positiveCount=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1&&v<=10000?v:undefined;
  // Weak chat is deliberately never a touch/update of an older avatar: the
  // public string cannot prove that its current author owns that presence.
  const guest:GuestSignal|undefined=withGuests&&(i.type!=='danmu'||viewerKey!==null)&&!(i.type==='enter'&&typeof i.count==='number'&&i.count>1)&&guestKey&&
    (i.riskTags===undefined||Array.isArray(i.riskTags)&&!i.riskTags.length)?
    {key:guestKey,kind:i.type,...(viewerKey?{engagement:{eventId:i.eventId,at:i.tsMs,kind:i.type,stableViewer:true,viewerAlias:viewerKey}}:{}),
      ...(showWeakName||showGuestIdentity&&Object.hasOwn(i,'nickname')?{nickname:guestText(i.nickname,16)??null}:{}),
      ...(showGuestIdentity&&Object.hasOwn(i,'badgeLevel')?{badgeLevel:publicGuestBadgeLevel(i.badgeLevel,true)??null}:{}),
      ...(showGuestIdentity&&(Object.hasOwn(i,'avatarPixels')||i.avatarApproved===false)?{avatar:i.avatarApproved===true?guestAvatarPixels(i.avatarPixels)??null:null}:{}),
      ...(i.type==='gift'?{effectCount:positiveCount(i.giftCount),...(showGuestIdentity?{giftLabel:guestText(i.giftName,24)}:{})}:{}),
      ...(i.type==='like'&&deltaLikeCounts?{effectCount:positiveCount(i.count)}:{}),
      ...(i.type==='danmu'?{...(viewerKey&&publicSpeech?{speech:publicSpeech}:{}),...(viewerKey?{actionText:guestText(i.text,50)}:{})}:{})}:undefined;
  const ballot=i.type==='danmu'&&(i.riskTags===undefined||Array.isArray(i.riskTags)&&!i.riskTags.length)?decodeRoomVote(i,stableVoters):null;
  const thanks:ThanksEvent|undefined=!requestedMove&&!ownerQuestion&&(i.type!=='danmu'||trustedAnswer!==null||safeRoomConversationInput(i.text))&&(i.riskTags===undefined||Array.isArray(i.riskTags)&&!i.riskTags.length)?
   {eventId:i.eventId,at:i.tsMs,kind:i.type,...(viewerKey?{stableViewer:true,viewerAlias:viewerKey}:{}),
    ...(i.type==='like'&&deltaLikeCounts&&positiveCount(i.count)?{verifiedCount:positiveCount(i.count)}:{}),
    ...(thanksIdentity&&viewerKey&&Object.hasOwn(i,'nickname')?{nicknameApproved:true,nickname:guestText(i.nickname,16)}:{}),
    ...(trustedAnswer?{replyTrusted:true,replyText:trustedAnswer}:{})}:undefined;
  items.push({id:i.eventId,seq:i.seq,at:i.tsMs,effect,...(guest?{guest}:{}),...(speechGuest?{speechGuest}:{}),...(ballot?{ballot}:{}),...(thanks?{thanks}:{}),
   ...(viewerKey&&localMove?.target==='owner'?{ownerMove:{event:{eventId:i.eventId,at:i.tsMs,kind:'danmu',stableViewer:true,viewerAlias:viewerKey},facility:localMove.facility,...(approvedName?{nickname:approvedName}:{})}}:{}),
   ...(ownerQuestion?{ownerQuestion:{event:{eventId:i.eventId,at:i.tsMs,kind:'danmu',...(viewerKey?{stableViewer:true as const,viewerAlias:viewerKey}:{})},kind:ownerQuestion,...(approvedName?{nickname:approvedName}:{})}}:{})});
 }
 return {mode:'live',at,items:items.sort((a,b)=>a.seq-b.seq),...(stableVoters?{stableVoters:true}:{}),...(publicViewer?{publicViewer:true}:{}),...(stableViewers?{stableViewers:true}:{}),...(weakPublicNames?{weakPublicNames:true}:{}),...(streamEpoch?{streamEpoch}:{}),...(streamEpochMs!==undefined?{streamEpochMs}:{})};
}
export function readLocalReactionCommand(raw:unknown):LocalReactionCommand|null{
 const x=obj(raw);
 if(!x||!Object.hasOwn(x,'op'))return null;
 if(x.op==='showFixed'&&typeof x.action==='string'&&PUBLIC_FIXED_ACTIONS.includes(x.action as PublicFixedAction)){
  if(Object.keys(x).length===2)return {op:'showFixed',action:x.action as PublicFixedAction};
  if(x.action==='office'&&Object.keys(x).length===3&&typeof x.botId==='string'&&x.botId.length>0&&x.botId.length<=128&&
    !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(x.botId))return {op:'showFixed',action:x.action,botId:x.botId};
  return null;
 }
 if(x.op==='setAdvisor'&&Object.keys(x).length===3&&x.confirmVisuals===true&&
   (x.botId===null||typeof x.botId==='string'&&x.botId.length>0&&x.botId.length<=128&&isSafeKey(x.botId)&&
    !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(x.botId)))return {op:'setAdvisor',botId:x.botId,confirmVisuals:true};
 if(x.op==='clearFixed'&&Object.keys(x).length===1)return {op:'clearFixed'};
 if(x.op==='publishAnswer'&&Object.keys(x).length===3&&x.confirm===true&&
   typeof x.reviewId==='number'&&Number.isSafeInteger(x.reviewId)&&x.reviewId>0)
    return {op:'publishAnswer',reviewId:x.reviewId,confirm:true};
 return (x.op==='arm'||x.op==='autoArm'||x.op==='autoEnter')&&Object.keys(x).length===2&&x.confirmLive===true?{op:x.op,confirmLive:true}:
  Object.keys(x).length===1&&(x.op==='status'||x.op==='preview'||x.op==='lease'||x.op==='autoLease'||x.op==='pause'||x.op==='suspend'||x.op==='autoRestore'||x.op==='pauseBackground'||x.op==='resumeBackground'||x.op==='voteStart'||x.op==='voteStop')?{op:x.op}:null;
}

/** Manual, single-panel activation. At most one GET is pending, no output queue.
 * New windows after disconnection/restart are always seeded, never replayed. */
export class LocalReactionChannel{
 private readonly guests=new GuestRoster();
 private readonly vote=new RoomVote();
 private stableVoters=false;
 private publicViewer=false;
 private weakPublicNames=false;
 private publicGuests=false;
 private durablePublicGuests=false;
 private rememberedGuestsHidden=false;
 private publicGuestView(){return this.publicGuests||this.durablePublicGuests&&this.publicViewer;}
 private hideAutoGuests=false;
 private legacyGuestSource(){return !!this.address&&Number(new URL(this.address).port)===GUEST_PORT;}
 private guestSource(){return !!this.address&&(this.legacyGuestSource()||this.publicViewer);}
 private address:string|null=null;
 get sourceBinding(){return this.address;}
 setGuests(owner:string,enabled:boolean,capacity:20|30=20){
  const now=this.now();this.expire(now);
  if(!owner||this.holder!==owner)return false;
  if(!enabled){this.clearGuests();this.hideAutoGuests=true;return true;}
  if(!this.guestSource()||!this.bridgeReady||now-this.lastPacket>FRESH_MS)return false;
  if(!this.publicGuests)this.guests.close(); // never reveal a prior anonymous visitor retroactively
  this.publicGuests=this.guests.open(now,capacity);this.hideAutoGuests=false;
  return this.publicGuests;
 }
 /** Worker-only, exact saved selected-office permission. It never grants a
  * voice-name scope or projects old anonymous visitors retroactively. */
 setRememberedGuestHidden(hidden:boolean){
  if(hidden===this.rememberedGuestsHidden)return;
  this.rememberedGuestsHidden=hidden;this.hideAutoGuests=hidden;
  if(hidden){this.setDurablePublicGuests(false);this.clearGuests();}
 }
 setDurablePublicGuests(enabled:boolean){
  if(this.durablePublicGuests===enabled)return;
  this.durablePublicGuests=enabled;
  if(enabled){this.hideAutoGuests=false;return;}
  const manual=this.publicGuests;this.publicGuests=false;this.guests.anonymize();
  if(manual&&!this.durableThanksNames)this.revokeThanksNames();
 }
 clearGuests(){const prior=this.publicGuests;this.guests.close();this.publicGuests=false;if(prior&&!this.durableThanksNames)this.revokeThanksNames();}
 setVote(owner:string,enabled:boolean){
  const now=this.now();this.expire(now);
  if(!owner||this.holder!==owner)return false;
  if(!enabled){this.vote.stop();return true;}
  return this.autoRoom&&this.allowPublicFixed&&this.bridgeReady&&this.stableVoters&&now-this.lastPacket<=FRESH_MS&&this.vote.start(now);
 }
 voteView(){
  const now=this.now();this.expire(now);
  if(!this.holder||!this.bridgeReady||!this.autoRoom||!this.allowPublicFixed||now-this.lastPacket>FRESH_MS){this.vote.stop();return {supported:false};}
  return {supported:this.stableVoters,view:this.vote.read(now)};
 }
 guestView(){
  const now=this.now();this.expire(now);
  if(!this.holder||!this.bridgeReady||now-this.lastPacket>FRESH_MS)this.clearGuests();
  return {showLiveGuests:this.guests.enabled&&this.publicGuestView(),showAnonymousLiveGuests:this.guests.enabled&&!this.publicGuestView(),liveGuestCapacity:this.guests.capacity,liveGuests:this.guests.read(now)};
 }
 private probe:Promise<DecodedBatch|null>|null=null;
 private probeAbort:AbortController|null=null;
 private probeSample:{batch:DecodedBatch|null;receivedAt:number}|null=null;
 private autoRoom=false;
 private advisorArm=0;
 private advisorSeq=0;
 private advisorSignals:AdvisorSignal[]=[];
 private publicFallback:LocalReaction|null=null;
 private readonly autoVoiceInbox=new AutoVoiceInbox();
 private readonly ownerVirtualActions=new OwnerVirtualActionInbox();
 private readonly ownerStateQuestions=new OwnerStateQuestionInbox();
 private ownerVirtualEnabled=true;
 private thanksTagKey=randomBytes(32);
 private readonly thanksInbox=new RoomThanksInbox(alias=>createHmac('sha256',this.thanksTagKey).update(alias).digest('hex'));
 private readonly thanksPhrases=new RoomThanksPhrases();
 private thanksV3Enabled=false;
 private durableThanksNames=false;
 private nameAuthoritySerial=0;
 private stableViewers=false;
 get publicNameEpoch(){return this.nameAuthoritySerial;}
 get publicThanksNamesConfigured(){return this.durableThanksNames;}
 private revokeThanksNames(){this.nameAuthoritySerial++;this.thanksTagKey=randomBytes(32);this.thanksInbox.anonymize();this.ownerVirtualActions.anonymize();this.ownerStateQuestions.anonymize();this.autoVoiceInbox.discardNamed();this.publishedSlot=null;}
 private get thanksActive(){return this.thanksV3Enabled&&this.locale()==='zh-CN';}
 private autoVoiceControl:string|null=null;
 private holder:string|null=null;
 private previewHolder:string|null=null;
 private armedAt=0;
 private holdUntil=0;
 private lastNow=0;
 private nextPoll=0;
 private nextCue=0;
 private nextWelcome=0;
 private nextViewerWelcome=0;
 private viewerWelcome:LocalReaction|null=null;
 private viewerPending=-1;
 private welcomeVoicePending=-1;
 private welcomeBaseline=-1;
 private allowPublicWelcome=false;
 private allowPublicFixed=true;
 private fixed:{owner:string;cue:LocalReaction;botId?:string}|null=null;
 private welcomePublicAt=-1;
 private recent=new Set<string>();
 // Physical event identity survives a process rebase; a reused sequence ID
 // with a genuinely new source timestamp is not the same event.
 private physicalRecent=new Set<string>();
 private streamEpoch:string|null=null;
 private highestNumericEpoch=0;
 private retiredEpochs=new Set<string>();
 private watermark=-1;
 private sequenceFloor=-1;
 private lastPacket=-1;
 private bridgeReady=false;
 private targetBotId:string|null=null;
 private likeWindow:number[]=[];
 private nextCelebration=0;
 private responded=0;
 private celebrations=0;
 private pending:AbortController|null=null;
 private cue:OperatorReaction|null=null;
 private pulse:OwnerReactionPulse|null=null;
 private hasFreshEffect=false;
 private previewRound=0;
 private reviewEnabled=false;
 private reviewSlot:RoomAnswerReview|null=null;
 private publishedSlot:PublishedRoomAnswer|null=null;
 private publishedThanks=false;
 private voiceSlot:Readonly<{at:number;kind:'gift'|'answer';answer?:string}>|null=null;
 constructor(private readonly transport:Fetch=fetch,private readonly now=Date.now,_coworkerCount:()=>number=()=>0,private readonly roster:()=>NamedRoster=()=>[],private readonly locale:()=>UiLocale=()=> 'zh-CN'){}
 configure(raw:unknown){
  const r=obj(raw),address=r?.localRoomReactionsEnabled===true?localReactionUrl(r.localRoomReactionsUrl):null;
  if(this.address!==address){this.stop();this.probeAbort?.abort();this.probeAbort=null;this.probe=null;this.probeSample=null;}
  this.reviewEnabled=Boolean(address)&&r?.publicRoomAnswerReviewEnabled===true;
  const thanks=Boolean(address)&&r?.publicRoomThanksV3Enabled===true;
  if(thanks!==this.thanksV3Enabled){this.thanksInbox.stop();this.thanksPhrases.clear();if(thanks&&this.autoRoom&&this.bridgeReady)this.thanksInbox.start(this.now());}
  this.thanksV3Enabled=thanks;
  const names=thanks&&r?.publicRoomThanksNamesEnabled===true;
  if(this.durableThanksNames&&!names)this.revokeThanksNames();
  this.durableThanksNames=names;
  this.allowPublicFixed=r?.publicRoomFixedActionsEnabled!==false;
  const ownerVirtual=Boolean(address)&&this.allowPublicFixed&&r?.publicRoomOwnerAvatarActionsEnabled!==false;
  if(!ownerVirtual){this.ownerVirtualActions.stop();this.ownerStateQuestions.stop();}
  else if(!this.ownerVirtualEnabled&&this.autoRoom&&this.bridgeReady){this.ownerVirtualActions.start(this.now());this.ownerStateQuestions.start(this.now());}
  this.ownerVirtualEnabled=ownerVirtual;
  if(!this.allowPublicFixed){
   this.clearAutomaticVoice();this.vote.stop();this.clearGuests();this.fixed=null;this.publicFallback=null;
   if(this.publishedSlot?.scope==='session-safe')this.publishedSlot=null;
  }
  this.allowPublicWelcome=this.allowPublicFixed&&Boolean(address)&&r?.publicRoomWelcomeEnabled!==false;
  if(!this.allowPublicWelcome){this.welcomePublicAt=-1;this.viewerWelcome=null;this.viewerPending=this.welcomeVoicePending=-1;}
  if(!this.reviewEnabled){
   this.reviewSlot=null;
   if(this.publishedSlot?.scope==='operator-reviewed')this.publishedSlot=null;
  }
  this.address=address;
 }
 private expire(now:number){
  if(this.holder&&(now>=this.holdUntil||now<this.lastNow||this.autoRoom&&this.bridgeReady&&now-this.lastPacket>FRESH_MS))this.stop();
  if(now<this.lastNow)this.nextWelcome=now+WELCOME_COOLDOWN_MS;
  this.lastNow=now;
  if(this.viewerWelcome&&this.viewerWelcome.endsAt<=now)this.viewerWelcome=null;
  if(this.fixed&&this.fixed.cue.endsAt<=now)this.fixed=null;
  if(this.cue&&this.cue.endsAt<=now){this.cue=null;this.previewHolder=null;}
  if(this.reviewSlot&&this.reviewSlot.expiresAt<=now)this.reviewSlot=null;
  if(this.publishedSlot&&this.publishedSlot.expiresAt<=now)this.publishedSlot=null;
 }
 arm(owner:string,approved:boolean){
  const now=this.now();this.expire(now);
  if(!this.address||!approved||!owner||this.holder&&this.holder!==owner)return false;
  if(this.holder===owner)return true;
  this.stop();this.holder=owner;this.armedAt=now;this.holdUntil=now+REACTION_LEASE_MS;return true;
 }
 /** One trusted operator gesture authorizes this live session only. The
  * first read only seeds its window; the old/manual lease cannot upgrade. */
 startAuto(owner:string,approved:boolean){
  this.expire(this.now());
  if(!this.address||!approved||!owner||this.holder&&this.holder!==owner)return false;
  if(this.holder===owner&&this.autoRoom)return true;
  this.stop();
  if(!this.arm(owner,true))return false;
  this.autoRoom=true;this.advisorArm++;return true;
 }
 lease(owner:string,allowed:boolean){
  const now=this.now();this.expire(now);
  if(this.holder!==owner)return false;
  if(!allowed){this.stop();return false;}
  this.holdUntil=now+REACTION_LEASE_MS;return true;
 }
 /** Private worker only: the selected capture can retain anonymous
  * observations after its operating surface leaves. No audio grant transfers. */
 transferAutomaticOwner(owner:string){
  const now=this.now();this.expire(now);
  if(!owner||!this.holder||!this.autoRoom||!this.bridgeReady||!this.allowPublicFixed)return false;
  if(this.holder!==owner){
   this.dropPrivateAuthority();this.pending?.abort();this.pending=null;this.nextPoll=0;
   this.holder=owner;
  }
  this.holdUntil=now+REACTION_LEASE_MS;return true;
 }
 dropPrivateAuthority(){
  this.clearAutomaticVoice();this.clearReview();this.voiceSlot=null;this.fixed=null;
  this.publicGuests=false;this.guests.anonymize();this.guests.revokeSelfActions(this.now());this.vote.stop();this.thanksTagKey=randomBytes(32);this.thanksInbox.anonymize();this.ownerVirtualActions.anonymize();this.ownerStateQuestions.anonymize();
 }
 pause(owner:string){
  if(this.holder&&this.holder!==owner||this.previewHolder&&this.previewHolder!==owner)return false;
  this.stop();return true;
 }
 stop(){
  if(this.probeSample?.batch?.mode==='live')this.probeSample=null;
  this.fixed=null;this.autoRoom=false;this.durablePublicGuests=false;this.rememberedGuestsHidden=false;this.publicFallback=null;
  this.holder=this.previewHolder=null;this.pending?.abort();this.pending=null;
  this.cue=null;this.nextCue=0;this.nextPoll=0;this.holdUntil=0;this.recent.clear();this.physicalRecent.clear();this.retiredEpochs.clear();this.highestNumericEpoch=0;this.clearWindow();
 }
 private clearReview(){this.reviewSlot=null;this.publishedSlot=null;}
 private clearWindow(){
  this.clearGuests();this.hideAutoGuests=false;this.vote.stop();this.stableVoters=false;this.publicViewer=false;this.stableViewers=false;this.weakPublicNames=false;this.ownerVirtualActions.stop();this.ownerStateQuestions.stop();this.thanksTagKey=randomBytes(32);this.thanksInbox.stop();this.thanksPhrases.clear();
  this.clearReview();this.clearAutomaticVoice();
  this.welcomePublicAt=this.welcomeBaseline=-1;
  this.nextViewerWelcome=0;this.viewerWelcome=null;this.viewerPending=this.welcomeVoicePending=-1;
  this.pulse=null;this.hasFreshEffect=false;this.voiceSlot=null;
  if(this.cue?.scope==='live')this.cue=null;
  this.bridgeReady=false;this.streamEpoch=null;this.watermark=this.sequenceFloor=-1;this.lastPacket=-1;
  this.targetBotId=null;this.likeWindow=[];this.nextCelebration=0;this.responded=0;this.celebrations=0;
  this.advisorSeq=0;this.advisorSignals=[];
 }
 preview(owner:string,allowed:boolean):OperatorReaction|null{
  const now=this.now();this.expire(now);
  if(!allowed||!owner||this.holder||this.previewHolder&&this.previewHolder!==owner)return null;
  if(this.cue)return this.cue;
  // Explicit and clearly synthetic, regardless of bridge configuration.
  this.previewHolder=owner;
  const options=['like','gift','answer',...LOCAL_REACTION_KINDS.filter(k=>k!=='like'&&k!=='gift'&&k!=='enter'&&k!=='nod'&&k!=='question'&&k!=='namedWave'&&k!=='likeBurst')] as const;
  this.cue=Object.freeze({kind:options[this.previewRound++%options.length],scope:'preview',
    startsAt:now,endsAt:now+REACTION_DURATION_MS});
  return this.cue;
 }
 /** Opted-in persistent consent may read the same bounded bridge to establish
  * current room continuity. No visual or voice effect is delivered by this read. */
 async verifyDefaultRoom():Promise<VerifiedRoomObservation>{
  const b=await this.defaultRoomBatch();
  return b?{mode:b.mode==='live'?'live':b.ended?'ended':'unavailable',at:b.at}:{mode:'unavailable',at:0};
 }
 private async defaultRoomBatch():Promise<DecodedBatch|null>{
  const address=this.address,now=this.now();
  if(!address)return null;
  const cache=this.probeSample;
  if(cache&&now>=cache.receivedAt&&now-cache.receivedAt<REACTION_POLL_MS&&(!cache.batch||now-cache.batch.at<=FRESH_MS))return cache.batch;
  if(this.probe)return this.probe;
  const control=new AbortController();this.probeAbort=control;
  const task=(async()=>{
   const raw=await readReactionBatch(address,control.signal,this.transport),at=this.now();
   if(control.signal.aborted||address!==this.address)return null;
   const batch=parse(raw,at);if(batch)for(const item of batch.items){delete item.ballot;delete item.thanks;delete item.ownerMove;}this.probeSample={batch,receivedAt:at};return batch;
  })();
  this.probe=task;
  try{return await task;}finally{if(this.probe===task){this.probe=null;this.probeAbort=null;}}
 }
 /** A persisted grant is proof supplied by the private worker, not by the
  * bridge. Seed every newly verified room's watermark before any reaction. */
 async resumeDefaultRoom(owner:string,allowed:()=>boolean):Promise<boolean>{
  const now=this.now();this.expire(now);
  if(!allowed()||!owner||!this.address||!this.allowPublicFixed)return false;
  if(this.holder===owner&&this.autoRoom&&this.bridgeReady)return this.lease(owner,allowed());
  if(this.holder&&(this.holder!==owner||!this.autoRoom))return false; // No upgrade of a manual grant.
  const batch=await this.defaultRoomBatch(),receipt=this.now();this.expire(receipt);
  if(!allowed()||!batch||batch.mode!=='live'||receipt-batch.at>FRESH_MS||
   this.holder&&(this.holder!==owner||!this.autoRoom))return false;
  if(this.holder===owner&&this.autoRoom&&this.bridgeReady)return this.lease(owner,allowed());
  if(!this.startAuto(owner,true))return false;
  this.pending?.abort();this.pending=null;
  this.applyDecoded(batch,receipt);this.nextPoll=receipt+REACTION_POLL_MS;
  return this.holder===owner&&this.autoRoom&&this.bridgeReady;
 }
 status():LocalReactionStatus{
  this.expire(this.now());return {configured:!!this.address,armed:!!this.holder,
    mode:this.holder?(this.bridgeReady?'live':'waiting'):this.cue?.scope==='preview'?'preview':'off',
    ...(this.holder&&this.autoRoom?{automatic:true as const}:{}),
    ...(this.holder&&this.bridgeReady&&this.hasFreshEffect?{hasFreshEffect:true as const}:{})};
 }
 /** Internal proof only. Raw items, viewer identifiers and text are never retained here. */
 advisorRoom(owner:string):AdvisorRoomProof|null{
  const now=this.now();this.expire(now);
  if(this.holder!==owner||!this.autoRoom||!this.bridgeReady||!this.allowPublicFixed||now-this.lastPacket>FRESH_MS)return null;
  return {arm:this.advisorArm,leaseUntil:this.holdUntil,sampledAt:Math.min(now,this.lastPacket),
    eventSeq:this.advisorSeq,events:this.advisorSignals};
 }
 ownerPulse():OwnerReactionPulse|null{
  const now=this.now();this.expire(now);
  return this.holder&&this.bridgeReady?safeOwnerReactionPulse(this.pulse,now):null;
 }
 authorizeAutomaticVoice(owner:string,controlId:string,scope:readonly AutoVoiceKind[]):boolean{
  const now=this.now();this.expire(now);
  if(this.holder!==owner||!this.autoRoom||!this.bridgeReady||!this.allowPublicFixed)return false;
  this.autoVoiceControl=controlId;this.autoVoiceInbox.start(scope,now);return true;
 }
 /** Owner entry greeting is not an audience enter event or visitor count. */
 greetOwnerVisual(owner:string){
  const now=this.now();this.expire(now);
  if(this.holder!==owner||!this.bridgeReady||!this.autoRoom||!this.allowPublicWelcome||this.cue)return false;
  this.cue=Object.freeze({kind:'enter',scope:'live',startsAt:now,endsAt:now+REACTION_DURATION_MS});this.welcomePublicAt=now;this.nextWelcome=now+WELCOME_COOLDOWN_MS;
  return true;
 }
 welcomeOwner(owner:string,controlId:string,visual=false){
  const now=this.now();this.expire(now);
  if(this.holder!==owner||!this.bridgeReady||!this.autoRoom||!this.allowPublicWelcome||this.autoVoiceControl!==controlId)return false;
  if(visual)this.greetOwnerVisual(owner);
  return this.autoVoiceInbox.welcomeOwner(now);
 }
 clearAutomaticVoice(owner?:string,controlId?:string){
  if((owner===undefined||this.holder===owner)&&(controlId===undefined||this.autoVoiceControl===controlId)){
   this.autoVoiceControl=null;this.autoVoiceInbox.clear();this.welcomeVoicePending=-1;
  }
 }
 nextAutomaticVoice(owner:string,controlId:string){
  const now=this.now();this.expire(now);
  this.drainViewerWelcome(now);
  return this.holder===owner&&this.autoVoiceControl===controlId&&this.autoRoom&&this.bridgeReady&&this.allowPublicFixed?this.autoVoiceInbox.take(now):null;
 }
 takeOwnerVirtualMove(owner:string){
  const now=this.now();this.expire(now);
  return this.ownerVirtualEnabled&&this.holder===owner&&this.autoRoom&&this.bridgeReady&&this.allowPublicFixed&&(!this.publishedSlot||this.publishedThanks)?this.ownerVirtualActions.take(now):null;
 }
 takeOwnerStateQuestion(owner:string){
  const now=this.now();this.expire(now);
  return this.ownerVirtualEnabled&&this.holder===owner&&this.autoRoom&&this.bridgeReady&&this.allowPublicFixed&&(!this.publishedSlot||this.publishedThanks)?this.ownerStateQuestions.take(now):null;
 }
 /** Called only by the selected office worker after reading or changing the
  * actual virtual pose. No audience raw text or synthetic external action. */
 publishOwnerVirtualAnswer(owner:string,line:OwnerStateAnswer|null){
  const now=this.now();this.expire(now);
  if(!line||!this.ownerVirtualEnabled||this.holder!==owner||!this.autoRoom||!this.bridgeReady||!this.allowPublicFixed||
    this.publishedSlot&&!this.publishedThanks||now-this.lastPacket>FRESH_MS)return false;
  const display=safeRoomAnswer(line.display),speech=safeRoomAnswer(line.speech);
  if(!display||!speech||display.length>49||speech.length>49)return false;
  if(this.publishedSlot&&this.publishedThanks)this.autoVoiceInbox.discardPendingThanks();
  this.publishedThanks=false;this.cue=null;this.publicFallback=null;
  this.publishedSlot={scope:'session-safe',text:display,publishedAt:now,expiresAt:now+PUBLIC_ROOM_ANSWER_MS};
  this.autoVoiceInbox.offer({kind:'answer',at:now,text:speech},now);
  this.responded=Math.min(1_000_000,this.responded+1);
  this.pulse={startsAt:now,endsAt:now+OWNER_PULSE_MS};this.hasFreshEffect=true;
  return true;
 }
 publicAnswerFallback():LocalReaction|null{
  const now=this.now();this.expire(now);
  return this.autoRoom&&this.allowPublicFixed&&this.bridgeReady&&this.publicFallback&&
   this.publicFallback.endsAt>now?this.publicFallback:null;
 }
 get publicFixedEnabled(){return this.allowPublicFixed;}
 clearFixed(owner?:string){if(!owner||this.fixed?.owner===owner)this.fixed=null;}
 showFixed(owner:string,action:PublicFixedAction,botId?:string){
  const now=this.now();this.expire(now);
  if(!this.allowPublicFixed||this.fixed||!owner||!PUBLIC_FIXED_ACTIONS.includes(action)||action==='office'&&!botId)return false;
  this.fixed={owner,cue:Object.freeze({kind:action,scope:'live',startsAt:now,endsAt:now+REACTION_DURATION_MS}),botId};
  return true;
 }
 readFixed(owner:string,ids:readonly string[]):LocalReaction|null{
  this.expire(this.now());
  if(!this.allowPublicFixed||this.fixed?.owner!==owner)return null;
  const {cue,botId}=this.fixed;
  if(!botId)return cue;
  const speaker=ids.indexOf(botId);
  return speaker<0||speaker>=20?null:{...cue,speaker};
 }
 /** Separate capture permission, enabled for fixed visuals by default after arming. Enabling it cannot promote a
  * private event already on screen; an operator preview is never eligible. */
 publicWelcome():boolean{
  const now=this.now();this.expire(now);
  return this.allowPublicWelcome&&!!this.holder&&this.bridgeReady&&now-this.lastPacket<=FRESH_MS&&
   (!!this.viewerWelcome||this.cue?.kind==='enter'&&this.cue.scope==='live'&&this.cue.startsAt===this.welcomePublicAt);
 }
 voiceOffer(owner:string,at:number){
  const now=this.now();this.expire(now);
  const slot=this.voiceSlot;
  return this.holder===owner&&this.bridgeReady&&slot?.at===at&&now-at<=20_000&&now-this.lastPacket<=FRESH_MS?slot:null;
 }
 consumeVoiceOffer(owner:string,at:number){if(this.voiceOffer(owner,at))this.voiceSlot=null;}
 get publicReviewEnabled(){return this.reviewEnabled;}
 review(owner:string):RoomAnswerReview|null{
  const now=this.now();this.expire(now);
  return this.reviewEnabled&&this.holder===owner&&this.bridgeReady?safeRoomAnswerReview(this.reviewSlot,now):null;
 }
 publishAnswer(owner:string,reviewId:number):boolean{
  const review=this.review(owner),now=this.now();
  if(!review||review.reviewId!==reviewId||this.publishedSlot&&!this.publishedThanks||now-this.lastPacket>FRESH_MS)return false;
  this.reviewSlot=null;
  this.publishedThanks=false;this.publishedSlot={scope:'operator-reviewed',text:review.text,publishedAt:now,expiresAt:now+PUBLIC_ROOM_ANSWER_MS};
  return true;
 }
 publishedAnswer():PublishedRoomAnswer|null{
  const now=this.now();this.expire(now);this.drainThanks(now);
  if(!this.holder||!this.bridgeReady||now-this.lastPacket>FRESH_MS||
   (this.publishedSlot?.scope==='session-safe'?(!this.autoRoom||!this.allowPublicFixed):!this.reviewEnabled))return null;
  return safePublishedRoomAnswer(this.publishedSlot,now);
 }
 private remember(item:DecodedItem){
  const key=item.id+'@'+item.seq+'@'+item.at;
  if(this.recent.has(item.id)||this.physicalRecent.has(key))return false;
  if(this.recent.size>=KNOWN_IDS){const oldest=this.recent.values().next().value;if(oldest)this.recent.delete(oldest);}
  if(this.physicalRecent.size>=KNOWN_IDS){const oldest=this.physicalRecent.values().next().value;if(oldest)this.physicalRecent.delete(oldest);}
  this.recent.add(item.id);this.physicalRecent.add(key);
  return true;
 }
 private retireEpoch(epoch:string|null){
  if(!epoch)return;
  if(this.retiredEpochs.size>=16)this.retiredEpochs.delete(this.retiredEpochs.values().next().value!);
  this.retiredEpochs.add(epoch);
 }
 /** A fresh same-endpoint live bridge can restart independently of the
  * selected room/capture. Discard its initial snapshot and transient work,
  * not the operator's existing scoped authorization or category cooldowns. */
 private rebaseLiveStream(b:DecodedBatch,now:number){
  if(this.streamEpoch&&b.streamEpoch&&this.streamEpoch!==b.streamEpoch)this.retireEpoch(this.streamEpoch);
  this.streamEpoch=b.streamEpoch??null;
  if(b.streamEpochMs!==undefined)this.highestNumericEpoch=Math.max(this.highestNumericEpoch,b.streamEpochMs);
  const publicLost=(this.publicViewer&&!b.publicViewer)||(this.stableViewers&&!b.stableViewers);
  if(publicLost)this.revokeThanksNames(); // actual identity authority loss, not a sequence reset
  // A restarted source must not replay old people or private approvals.
  // Retain the owner's explicit hide switch, release all queued guests/votes.
  this.guests.close();this.publicGuests=false;this.vote.stop();
  this.thanksTagKey=randomBytes(32);this.thanksInbox.rebase(now);
  this.ownerVirtualActions.rebase(now);this.ownerStateQuestions.rebase(now);
  this.autoVoiceInbox.rebase(now);this.clearReview();this.voiceSlot=null;
  this.viewerWelcome=null;this.viewerPending=this.welcomeVoicePending=-1;
  this.welcomePublicAt=-1;this.publicFallback=null;this.fixed=null;
  this.pulse=null;this.hasFreshEffect=false;this.targetBotId=null;
  if(this.cue?.scope==='live')this.cue=null;
  this.likeWindow=[];this.advisorSignals=[];
  this.recent.clear();this.watermark=-1;this.sequenceFloor=this.lastPacket=this.welcomeBaseline=b.at;
  this.stableVoters=b.stableVoters===true;this.publicViewer=b.publicViewer===true;this.stableViewers=b.stableViewers===true;this.weakPublicNames=b.weakPublicNames===true;
  if(this.allowPublicFixed&&!this.hideAutoGuests)this.guests.open(now,20);
  for(const item of b.items){this.remember(item);this.watermark=Math.max(this.watermark,item.seq);}
 }
 private apply(data:unknown,now:number){
  const b=parse(data,now,this.guests.enabled||this.autoRoom&&this.allowPublicFixed&&!this.hideAutoGuests,this.autoRoom&&this.allowPublicFixed?this.roster():[],this.publicGuests,this.legacyGuestSource(),this.durableThanksNames,this.durablePublicGuests,this.locale(),this.autoRoom&&this.allowPublicFixed);
  this.applyDecoded(b,now);
  if(b)for(const i of b.items){delete i.guest;delete i.speechGuest;delete i.ballot;delete i.ownerMove;delete i.ownerQuestion;delete i.thanks;}
  this.probeSample={batch:b,receivedAt:now};
 }
 private applyDecoded(b:DecodedBatch|null,now:number){
  if(!b||b.mode!=='live'){if(this.autoRoom)this.stop();else this.clearWindow();return;}
  const highest=b.items.filter(i=>i.at>this.sequenceFloor).at(-1)?.seq??-1;
  if(this.bridgeReady&&b.at<this.lastPacket)return; // stale response cannot move an optical watermark
  if(this.bridgeReady&&b.streamEpoch&&this.retiredEpochs.has(b.streamEpoch))return;
  if(this.bridgeReady&&b.streamEpochMs!==undefined&&b.streamEpochMs<this.highestNumericEpoch)return;
  // If a dual numeric/hex marker was already adopted, ignore a delayed
  // numeric-only packet for that same process rather than falling backwards.
  if(this.bridgeReady&&b.streamEpochMs!==undefined&&b.streamEpochMs===this.highestNumericEpoch&&b.streamEpoch?.startsWith('ms:')&&
    this.streamEpoch&&!this.streamEpoch.startsWith('ms:'))return;
  const epochChanged=this.bridgeReady&&this.streamEpoch!==(b.streamEpoch??null);
  const seqReset=this.bridgeReady&&highest>=0&&this.watermark>=0&&highest<this.watermark;
  if(this.autoRoom&&(epochChanged||seqReset)){
   if(b.at>this.lastPacket)this.rebaseLiveStream(b,now);
   return;
  }
  if(!this.bridgeReady||epochChanged||seqReset){
   this.clearWindow();this.bridgeReady=true;this.streamEpoch=b.streamEpoch??null;if(b.streamEpochMs!==undefined)this.highestNumericEpoch=Math.max(this.highestNumericEpoch,b.streamEpochMs);this.lastPacket=this.welcomeBaseline=b.at;
   this.stableVoters=b.stableVoters===true;this.publicViewer=b.publicViewer===true;this.stableViewers=b.stableViewers===true;this.weakPublicNames=b.weakPublicNames===true;
   if(this.autoRoom&&this.allowPublicFixed&&!this.hideAutoGuests)this.guests.open(now,20);
   if(this.autoRoom&&this.ownerVirtualEnabled){this.ownerVirtualActions.start(now);this.ownerStateQuestions.start(now);}
   if(this.autoRoom&&this.thanksActive)this.thanksInbox.start(now);
   for(const i of b.items){this.remember(i);this.watermark=Math.max(this.watermark,i.seq);}
   return;
  }
  if(b.streamEpochMs!==undefined)this.highestNumericEpoch=Math.max(this.highestNumericEpoch,b.streamEpochMs);
  // If the process could not poll before its prior sample went stale (e.g.
  // suspend), accept a new baseline rather than greeting that snapshot.
  if(now-this.lastPacket>FRESH_MS){this.clearGuests();this.welcomeBaseline=b.at;this.ownerVirtualActions.stop();this.ownerStateQuestions.stop();if(this.autoRoom&&this.ownerVirtualEnabled){this.ownerVirtualActions.start(now);this.ownerStateQuestions.start(now);}}
  this.stableVoters=b.stableVoters===true;if(!this.stableVoters)this.vote.stop();
  if((this.publicViewer&&!b.publicViewer)||(this.stableViewers&&!b.stableViewers)||(this.weakPublicNames&&!b.weakPublicNames)){this.guests.anonymize();this.revokeThanksNames();}
  if(this.stableViewers&&!b.stableViewers)this.guests.revokeSelfActions(now);
  this.publicViewer=b.publicViewer===true;this.stableViewers=b.stableViewers===true;this.weakPublicNames=b.weakPublicNames===true;if(this.publicGuests&&!this.guestSource())this.clearGuests();
  if(this.autoRoom&&this.allowPublicFixed&&!this.hideAutoGuests&&!this.guests.enabled)this.guests.open(now,20);
  let best:Effect|null=null,enter=false;this.lastPacket=b.at;
  this.likeWindow=this.likeWindow.filter(at=>now-at<=60_000);
  this.advisorSignals=[];
  for(const i of b.items){
   // An old, higher sequence item can arrive next to a fresh item after a
   // legacy restart. Do not allow the old timestamp to poison the new counter.
   if(i.at<=this.sequenceFloor||i.seq<=this.watermark)continue;
   this.watermark=i.seq;
   if(!this.remember(i))continue;
   if(this.autoRoom&&this.stableVoters&&i.ballot&&i.at>=this.armedAt)this.vote.accept(i.ballot,i.at,now);
   if(i.at>this.welcomeBaseline&&i.at>=this.armedAt){
    if(i.guest)this.guests.accept(i.guest,i.at,now);
    if(i.speechGuest)this.guests.accept(i.speechGuest,i.at,now);
   }
   if(this.autoRoom&&this.ownerVirtualEnabled&&i.ownerMove&&i.at>this.welcomeBaseline&&i.at>=this.armedAt){this.ownerVirtualActions.offerFacility(i.ownerMove.event,i.ownerMove.facility,now,i.ownerMove.nickname);}
   if(this.autoRoom&&this.ownerVirtualEnabled&&i.ownerQuestion&&i.at>this.welcomeBaseline&&i.at>=this.armedAt){this.ownerStateQuestions.offer(i.ownerQuestion.event,i.ownerQuestion.kind,now,i.ownerQuestion.nickname);}
   if(this.autoRoom&&this.thanksActive&&this.allowPublicFixed&&i.thanks&&i.at>this.welcomeBaseline&&i.at>=this.armedAt&&
     (i.thanks.kind!=='enter'||this.allowPublicWelcome))this.thanksInbox.offer(i.thanks,now);
   if(i.at<this.armedAt||!i.effect)continue;
   const kind=i.effect.kind;
   if(this.autoRoom&&(kind==='gift'||kind==='like'||kind==='enter'&&i.at>this.welcomeBaseline)){
    this.advisorSignals.push({kind,seq:++this.advisorSeq,occurredAt:Math.min(i.at,now)});
    if(this.advisorSignals.length>6)this.advisorSignals.shift();
   }
   if(i.effect.kind==='enter'){if(i.at>this.welcomeBaseline)enter=true;continue;}
   if(i.effect.kind==='like'&&this.autoRoom&&this.allowPublicFixed&&this.likeWindow.length<50)this.likeWindow.push(Math.min(i.at,now));
   const priority=(e:Effect)=>e.kind==='answer'&&e.publicSafe?5:priorities[e.kind];
   if(!best||priority(i.effect)>priority(best))best=i.effect;
  }
  if(this.autoRoom&&this.allowPublicFixed&&best?.kind==='like'&&this.likeWindow.length>=5&&now>=this.nextCelebration&&now>=this.nextCue){
   best={kind:'likeBurst'};this.likeWindow=[];this.nextCelebration=now+90_000;
  }
  // Every newly suitable sample gets one wordless, coalesced visual beat,
  // even during the text cooldown. Never store a pending reply or event count.
  if(best){this.pulse=Object.freeze({startsAt:now,endsAt:now+OWNER_PULSE_MS});this.hasFreshEffect=true;}
  if(best&&now>=this.nextCue){
   const timing={scope:'live' as const,startsAt:now,endsAt:now+reactionDuration(best.kind)};
   this.targetBotId=best.kind==='namedWave'?best.botId:null;
   const speaker=this.targetBotId?this.roster().findIndex(b=>b.id===this.targetBotId):-1;
   this.cue=Object.freeze(best.kind==='answer'?{kind:best.kind,answer:best.answer,...timing}:best.kind==='namedWave'?{kind:best.kind,speaker,...timing}:{kind:best.kind,...timing});
   if(this.autoRoom&&this.allowPublicFixed){this.responded=Math.min(1_000_000,this.responded+1);if(best.kind==='likeBurst')this.celebrations=Math.min(this.responded,this.celebrations+1);}
   this.nextCue=now+REACTION_COOLDOWN_MS;this.publicFallback=null;
   if(best.kind==='gift'||best.kind==='answer')this.voiceSlot={kind:best.kind,at:now,...(best.kind==='answer'?{answer:best.answer}:{})};
   if(this.autoRoom&&!this.thanksActive&&this.allowPublicFixed&&(best.kind==='gift'||best.kind==='like'||best.kind==='likeBurst'))this.autoVoiceInbox.offer({kind:best.kind==='likeBurst'?'like':best.kind,at:now},now);
   if(best.kind==='answer'&&!this.thanksActive){
    if(this.autoRoom&&this.allowPublicFixed&&best.publicSafe&&!this.publishedSlot){
     // This is a trusted explicitly public line under the current optical
     // session authorization, never a manufactured per-line voice receipt.
     this.publishedThanks=false;this.publishedSlot={scope:'session-safe',text:best.answer,publishedAt:now,expiresAt:now+PUBLIC_ROOM_ANSWER_MS};
     this.autoVoiceInbox.offer({kind:'answer',at:now,text:best.answer},now);this.reviewSlot=null;
    }else{
     if(this.autoRoom&&this.allowPublicFixed&&best.fallback){
      this.publicFallback={kind:best.fallback,...timing};
      this.autoVoiceInbox.offer({kind:'answer',at:now},now);
     }
     if(this.reviewEnabled)this.reviewSlot=Object.freeze({text:best.answer,reviewId:now,expiresAt:now+ROOM_ANSWER_REVIEW_MS});
    }
   }
  }
  // Audience entry is independent of the owner's stock greeting and gifts.
  // Coalesce one timestamp, not viewer identities or a backlog.
  if(enter&&this.autoRoom&&this.allowPublicWelcome){
   if(this.viewerPending<0)this.viewerPending=now;
   if(!this.thanksActive&&this.autoVoiceControl&&this.autoVoiceInbox.hasScope('welcome')&&this.welcomeVoicePending<0)this.welcomeVoicePending=now;
  }
  this.drainViewerWelcome(now);
  if(enter&&!this.autoRoom&&!best&&!this.cue&&now>=this.nextWelcome){
   this.cue=Object.freeze({kind:'enter',scope:'live',startsAt:now,endsAt:now+REACTION_DURATION_MS});
   this.nextWelcome=now+WELCOME_COOLDOWN_MS;
   this.welcomePublicAt=this.allowPublicWelcome?now:-1;
   if(this.autoRoom&&this.allowPublicWelcome)this.responded=Math.min(1_000_000,this.responded+1);
   if(this.autoRoom&&this.allowPublicWelcome)this.autoVoiceInbox.offer({kind:'welcome',at:now},now);
   this.hasFreshEffect=true;
  }
 }
 private drainThanks(now:number){
  if(!this.thanksActive||!this.holder||!this.autoRoom||!this.bridgeReady||!this.allowPublicFixed||now-this.lastPacket>FRESH_MS||this.publishedSlot&&!this.publishedThanks)return;
  const batch=this.thanksInbox.take(now,!!this.publishedSlot);if(!batch)return;
  if(batch.answer){
   const answer=safeRoomAnswer(batch.answer);if(!answer)return;
   if(this.publishedSlot&&this.publishedThanks)this.autoVoiceInbox.discardPendingThanks();
   this.publishedThanks=false;this.cue=null;this.publicFallback=null;
   this.publishedSlot={scope:'session-safe',text:answer,publishedAt:now,expiresAt:now+PUBLIC_ROOM_ANSWER_MS};
   this.autoVoiceInbox.offer({kind:'answer',at:now,text:answer},now);return;
  }
  const phrase=this.thanksPhrases.pick(batch);if(!phrase||!safeRoomAnswer(phrase.display))return;
  this.publishedThanks=true;this.publishedSlot={scope:'session-safe',text:phrase.display,publishedAt:now,expiresAt:now+PUBLIC_ROOM_ANSWER_MS};
  // Old scoped gateways retain their existing generic category response.
  // Extended follow/share/danmu-thanks synthesis needs an actual new grant.
  const kind=batch.kind==='enter'?'welcome':batch.kind==='danmu'?'danmuThanks':batch.kind;
  this.autoVoiceInbox.offer({kind,at:now,thanks:{phrase,batch}},now);
 }
 private drainViewerWelcome(now:number){
  if(!this.holder||!this.autoRoom||!this.bridgeReady||!this.allowPublicWelcome||now-this.lastPacket>FRESH_MS){this.viewerPending=this.welcomeVoicePending=-1;return;}
  if(this.viewerPending>=0){
   if(now-this.viewerPending>24_000)this.viewerPending=-1;
   else if(now>=this.nextViewerWelcome){
    this.viewerWelcome={kind:'enter',scope:'live',startsAt:now,endsAt:now+REACTION_DURATION_MS};
    this.nextViewerWelcome=now+WELCOME_COOLDOWN_MS;this.viewerPending=-1;this.hasFreshEffect=true;
    this.responded=Math.min(1_000_000,this.responded+1);
   }
  }
  if(this.welcomeVoicePending>=0){
   if(!this.autoVoiceControl||!this.autoVoiceInbox.hasScope('welcome')||now-this.welcomeVoicePending>24_000)this.welcomeVoicePending=-1;
   else if(this.autoVoiceInbox.offer({kind:'welcome',at:now},now))this.welcomeVoicePending=-1;
  }
 }
 publicViewerWelcome():LocalReaction|null{
  const now=this.now();this.expire(now);this.drainViewerWelcome(now);this.drainThanks(now);
  return this.allowPublicWelcome&&this.autoRoom&&this.bridgeReady?this.viewerWelcome:null;
 }
 read():OperatorReaction|null{
  const now=this.now();this.expire(now);this.drainViewerWelcome(now);this.drainThanks(now);
  const address=this.address,owner=this.holder;
  if(address&&owner&&now>=this.nextPoll&&!this.pending){
   const c=new AbortController();this.pending=c;this.nextPoll=now+REACTION_POLL_MS;
   void readReactionBatch(address,c.signal,this.transport).then(raw=>{
    const receipt=this.now();this.expire(receipt);
    if(!c.signal.aborted&&this.pending===c&&this.address===address&&this.holder===owner)this.apply(raw,receipt);
   }).finally(()=>{if(this.pending===c)this.pending=null;});
  }
  if(this.cue?.kind==='namedWave'&&this.targetBotId){
   const speaker=this.roster().findIndex(b=>b.id===this.targetBotId);
   if(speaker<0||speaker>=20)return null;
   return safeOperatorReaction({...this.cue,speaker},now);
  }
  return safeOperatorReaction(this.cue??this.viewerWelcome,now);
 }
 feedback():ReactionFeedback|null{
  const now=this.now();this.expire(now);
  return this.holder&&this.autoRoom&&this.bridgeReady&&this.allowPublicFixed?safeReactionFeedback({responded:this.responded,celebrations:this.celebrations,at:this.lastPacket},now):null;
 }
 dispose(){this.stop();this.probeAbort?.abort();this.probeAbort=null;this.probe=null;this.probeSample=null;this.address=null;}
}
