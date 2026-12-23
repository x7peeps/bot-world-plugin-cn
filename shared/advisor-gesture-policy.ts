import type {UiLocale} from '../src/types.ts';
import {ADVISOR_REMINDERS,type AdvisorReminder} from './i18n-local-reactions.ts';
export {ADVISOR_REMINDERS,type AdvisorReminder} from './i18n-local-reactions.ts';

/** Trusted adapter boundary. Do not construct these from IPC, a viewer payload,
 * guessed role name, process presence or a locally inferred wall-clock timer.
 * This module owns no I/O; the production adapter is deliberately not wired. */
export type AdvisorSignalKind='gift'|'like'|'enter'|'lag_report'|'office_question'|'connect_request';
export type AdvisorSignal=Readonly<{kind:AdvisorSignalKind;seq:number;occurredAt:number}>;
export type AdvisorRoomSample=Readonly<{
  now:number;
  scope:'live'|'fixture';
  roomEpoch:number;
  bridgeEpoch:number;
  optIn:boolean;
  ownerApproved:boolean;
  captureOwned:boolean;
  publicMotionAllowed:boolean;
  officeLive:boolean;
  operatorLease:boolean;
  paused:boolean;
  takeover:boolean;
  leaseUntil:number;
  bridgeHealthy:boolean;
  bridgeSampleAt:number;
  advisor:Readonly<{role:'advisor';slot:number;dedicated:boolean;observing:boolean;sampledAt:number;work:'idle'|'working'|'unknown'}>|null;
  occupancy:Readonly<{owner:boolean;voice:boolean;report:boolean;artifact:boolean}>;
  eventSeq:number;
  signals:readonly AdvisorSignal[];
  milestones?:Readonly<{verified:boolean;sampledAt:number;elapsedMs?:number;totalLikes?:number}>;
  quiet?:Readonly<{verified:boolean;sampledAt:number;since:number;messageSeq:number}>;
  reducedMotion:boolean;
}>;

export const ADVISOR_IDLE_GAP_MS=8*60_000;
export const ADVISOR_QUIET_GAP_MS=20*60_000;
export const ADVISOR_MILESTONE_GAP_MS=10*60_000;
const ROOM_FRESH_MS=12_000,MAX_LEASE_MS=15_000,MAX_SIGNALS=24;
const HOUR_MS=60*60_000,MAX_ELAPSED_MS=7*24*HOUR_MS,MAX_LIKES=1_000_000_000;
const SLOTS=20;

const CUES={
 'idle.look':{motion:'look-board',duration:4800,cooldown:ADVISOR_IDLE_GAP_MS,priority:9},
 'idle.note':{motion:'note',duration:4800,cooldown:ADVISOR_IDLE_GAP_MS,priority:9},
 'idle.think':{motion:'think',duration:4800,cooldown:ADVISOR_IDLE_GAP_MS,priority:9},
 'idle.back':{motion:'return-desk',duration:4800,cooldown:ADVISOR_IDLE_GAP_MS,priority:9},
 'idle.stretch':{motion:'stretch',duration:4800,cooldown:ADVISOR_IDLE_GAP_MS,priority:9},
 'ev.gift':{motion:'thanks',duration:4700,cooldown:ADVISOR_IDLE_GAP_MS,priority:4},
 'ev.like':{motion:'wave',duration:4700,cooldown:ADVISOR_IDLE_GAP_MS,priority:6},
 'ev.enter':{motion:'look-up',duration:4700,cooldown:ADVISOR_IDLE_GAP_MS,priority:5},
 'ev.lag':{motion:'raise-card',duration:4200,cooldown:ADVISOR_IDLE_GAP_MS,priority:1,reminder:'lag'},
 'ev.ask':{motion:'raise-card',duration:4200,cooldown:ADVISOR_IDLE_GAP_MS,priority:2,reminder:'office'},
 'ev.connect':{motion:'raise-card',duration:4200,cooldown:ADVISOR_IDLE_GAP_MS,priority:2,reminder:'connect'},
 'ev.quiet':{motion:'raise-card',duration:4200,cooldown:ADVISOR_MILESTONE_GAP_MS,priority:3,reminder:'quiet'},
 'ms.hour':{motion:'celebrate',duration:2850,cooldown:ADVISOR_MILESTONE_GAP_MS,priority:8},
 'ms.like1k':{motion:'celebrate',duration:2850,cooldown:ADVISOR_MILESTONE_GAP_MS,priority:8},
} as const satisfies Record<string,{motion:string;duration:number;cooldown:number;priority:number;reminder?:AdvisorReminder}>;
export type AdvisorCueId=keyof typeof CUES;
export type AdvisorMotion=typeof CUES[AdvisorCueId]['motion'];
type AdvisorVisual=Readonly<{slot:number;motion:AdvisorMotion;startsAt:number;endsAt:number;reducedMotion:boolean}>;
/** Public data has no reason, event/room ID, counter, title, spoken text or task data. */
export type AdvisorPublicVisual=Readonly<{scope:'live'}>&AdvisorVisual;
export type AdvisorGestureFrame=Readonly<{
  privateVisual:Readonly<{scope:'live'|'fixture';id:AdvisorCueId}>&AdvisorVisual;
  publicVisual:AdvisorPublicVisual|null;
  privateReminder:AdvisorReminder|null;
}>;

const ROTATION=['idle.look','idle.note','idle.think','idle.back','idle.stretch'] as const;
const SIGNAL_CUE={
  gift:'ev.gift',like:'ev.like',enter:'ev.enter',lag_report:'ev.lag',office_question:'ev.ask',connect_request:'ev.connect',
} as const satisfies Record<AdvisorSignalKind,AdvisorCueId>;
const MOTIONS=new Set(Object.values(CUES).map(c=>c.motion));
const ADVISOR_MAX_DURATION=4800;
const safeInt=(value:unknown,minimum=0,max=Number.MAX_SAFE_INTEGER):value is number=>
 typeof value==='number'&&Number.isSafeInteger(value)&&value>=minimum&&value<=max;
const validSlot=(value:unknown):value is number=>safeInt(value,0,SLOTS-1);
const fresh=(value:unknown,now:number)=>safeInt(value,1,now)&&now-value<=ROOM_FRESH_MS;

function accepted(frame:AdvisorRoomSample):boolean{
 const a=frame.advisor;
 return (frame.scope==='live'||frame.scope==='fixture')&&safeInt(frame.roomEpoch,1)&&safeInt(frame.bridgeEpoch,1)&&
   frame.optIn===true&&frame.ownerApproved===true&&frame.captureOwned===true&&frame.officeLive===true&&
   frame.operatorLease===true&&frame.paused===false&&frame.takeover===false&&
   safeInt(frame.leaseUntil,frame.now+1,frame.now+MAX_LEASE_MS)&&
   frame.bridgeHealthy===true&&fresh(frame.bridgeSampleAt,frame.now)&&safeInt(frame.eventSeq)&&
   !!a&&a.role==='advisor'&&a.dedicated===true&&a.observing===true&&a.work==='idle'&&validSlot(a.slot)&&fresh(a.sampledAt,frame.now);
}
function occluded(occupancy:AdvisorRoomSample['occupancy']):boolean{
 return !occupancy||occupancy.owner!==false||occupancy.voice!==false||occupancy.report!==false||occupancy.artifact!==false;
}

function cueFromSignal(raw:unknown,now:number,floor:number,previous:number,maximum:number):{id:AdvisorCueId;seq:number}|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 // Raw viewer text, aliases, gift types, amounts, arbitrary target IDs: none
 // belong to this adapter. Discard unexpected frames instead of repairing.
 if(Object.keys(r).length!==3||!Object.hasOwn(r,'kind')||!Object.hasOwn(r,'seq')||!Object.hasOwn(r,'occurredAt')||
    typeof r.kind!=='string'||!Object.hasOwn(SIGNAL_CUE,r.kind)||
    !safeInt(r.seq,previous+1,maximum)||!safeInt(r.occurredAt,floor+1,now)||!fresh(r.occurredAt,now))return null;
 return {id:SIGNAL_CUE[r.kind as AdvisorSignalKind],seq:r.seq};
}

type Counter=Readonly<{value:number;at:number}>;
type Active=Readonly<{id:AdvisorCueId;startsAt:number;endsAt:number}>;

/** Holds a single timed cue with zero backlog. Suppressed items are consumed,
 * not stored for a later surprise. Call on lease/reconnect or lifecycle changes
 * as well as render time to revoke the visible cue synchronously. */
export class AdvisorGestureDirector{
 private roomEpoch=0;
 private bridgeEpoch=0;
 private slot=-1;
 private scope:AdvisorRoomSample['scope']|null=null;
 private baselineAt=0;
 private eventWatermark=0;
 private quietWatermark=-1;
 private lastNow=0;
 private lastActionAt=0;
 private lastMilestoneAt=0;
 private idleIndex=0;
 private lastPlayed=new Map<AdvisorCueId,number>();
 private active:Active|null=null;
 private hours:Counter|null=null;
 private likes:Counter|null=null;
 private highHours=0;
 private highLikes=0;

 private suspend():void{
  this.baselineAt=0;this.active=null;this.hours=null;this.likes=null;
 }
 private newRoom(roomEpoch:number,scope:AdvisorRoomSample['scope']):void{
  this.suspend();this.roomEpoch=roomEpoch;this.scope=scope;this.bridgeEpoch=0;this.slot=-1;
  this.eventWatermark=0;this.quietWatermark=-1;this.lastActionAt=0;this.lastMilestoneAt=0;
  this.idleIndex=0;this.highHours=0;this.highLikes=0;this.lastPlayed.clear();
 }
 private rebase(frame:AdvisorRoomSample):void{
  const newBridge=this.bridgeEpoch!==frame.bridgeEpoch;
  this.suspend();this.baselineAt=frame.now;this.bridgeEpoch=frame.bridgeEpoch;this.slot=frame.advisor!.slot;
  this.lastActionAt=frame.now;this.eventWatermark=newBridge?frame.eventSeq:Math.max(this.eventWatermark,frame.eventSeq);
  if(newBridge){
   const q=frame.quiet;
   this.quietWatermark=q&&q.verified===true&&safeInt(q.messageSeq,0,frame.eventSeq)?q.messageSeq-1:-1;
  }
  this.readMilestones(frame);
 }
 private readCounter(current:Counter|null,high:number,value:unknown,at:number,step:number,max:number):
   {sample:Counter|null;high:number;crossed:boolean}{
  if(!safeInt(value,0,max))return {sample:null,high,crossed:false};
  if(current&&at<=current.at)return {sample:current,high,crossed:false};
  const bucket=Math.floor(value/step);
  const crossed=!!current&&value>current.value&&bucket>Math.floor(current.value/step)&&bucket>high;
  const highBucket=Math.max(high,bucket);
  return {sample:{value,at},high:highBucket,crossed};
 }
 private readMilestones(frame:AdvisorRoomSample):AdvisorCueId[]{
  const data=frame.milestones;
  if(!data||data.verified!==true||!fresh(data.sampledAt,frame.now)){this.hours=null;this.likes=null;return [];}
  const hours=this.readCounter(this.hours,this.highHours,data.elapsedMs,data.sampledAt,HOUR_MS,MAX_ELAPSED_MS);
  const likes=this.readCounter(this.likes,this.highLikes,data.totalLikes,data.sampledAt,1000,MAX_LIKES);
  this.hours=hours.sample;this.highHours=hours.high;this.likes=likes.sample;this.highLikes=likes.high;
  return [...(hours.crossed?['ms.hour' as const]:[]),...(likes.crossed?['ms.like1k' as const]:[])];
 }
 private ready(id:AdvisorCueId,now:number):boolean{
  const last=this.lastPlayed.get(id);
  return (last===undefined||now-last>=CUES[id].cooldown)&&
    (!(id==='ms.hour'||id==='ms.like1k')||this.lastMilestoneAt===0||now-this.lastMilestoneAt>=ADVISOR_MILESTONE_GAP_MS);
 }
 private show(id:AdvisorCueId,now:number):void{
  const cue=CUES[id];
  this.active={id,startsAt:now,endsAt:now+cue.duration};
  this.lastPlayed.set(id,now);this.lastActionAt=now;
  if(id==='ms.hour'||id==='ms.like1k')this.lastMilestoneAt=now;
  if(id.startsWith('idle.'))this.idleIndex=(this.idleIndex+1)%ROTATION.length;
 }
 tick(frame:AdvisorRoomSample):AdvisorGestureFrame|null{
  if(!safeInt(frame.now,1,Number.MAX_SAFE_INTEGER-MAX_LEASE_MS)||frame.now<this.lastNow){
   this.suspend();return null;
  }
  this.lastNow=frame.now;
  if(frame.roomEpoch!==this.roomEpoch||frame.scope!==this.scope){
   if(!safeInt(frame.roomEpoch,1)||(frame.scope!=='live'&&frame.scope!=='fixture')||
      frame.scope===this.scope&&frame.roomEpoch<this.roomEpoch){this.suspend();return null;}
   this.newRoom(frame.roomEpoch,frame.scope);
  }
  if(!accepted(frame)){this.suspend();return null;}
  if(this.bridgeEpoch&&frame.bridgeEpoch<this.bridgeEpoch){this.suspend();return null;}
  if(!this.baselineAt||this.bridgeEpoch!==frame.bridgeEpoch||this.slot!==frame.advisor!.slot){
   this.rebase(frame);return null;
  }
  if(frame.eventSeq<this.eventWatermark){
   // Same bridge incarnation contradicted its monotonic sequence. Hold the
   // current high-water mark and require a trusted new bridge epoch to reset.
   this.active=null;this.hours=null;this.likes=null;return null;
  }
  if(this.active&&frame.now>=this.active.endsAt)this.active=null;
  const previous=this.eventWatermark;this.eventWatermark=frame.eventSeq;
  const milestones=this.readMilestones(frame);
  const q=frame.quiet;
  const eligibleQuiet=q&&q.verified===true&&fresh(q.sampledAt,frame.now)&&
      safeInt(q.since,1,frame.now)&&safeInt(q.messageSeq,0,frame.eventSeq)&&q.messageSeq>this.quietWatermark&&
      frame.now-Math.max(q.since,this.baselineAt)>=ADVISOR_QUIET_GAP_MS;
  if(eligibleQuiet)this.quietWatermark=q.messageSeq;
  const events:Array<{id:AdvisorCueId;seq:number}>=[];
  if(Array.isArray(frame.signals)&&frame.signals.length<=MAX_SIGNALS){
   const seen=new Map<number,{id:AdvisorCueId;seq:number}|null>();
   for(const item of frame.signals){
    const cue=cueFromSignal(item,frame.now,this.baselineAt,previous,frame.eventSeq);
    if(!cue)continue;
    if(seen.has(cue.seq)&&seen.get(cue.seq)?.id!==cue.id)seen.set(cue.seq,null);
    else seen.set(cue.seq,cue);
   }
   for(const item of seen.values())if(item)events.push(item);
  }
  if(occluded(frame.occupancy)){this.active=null;return null;}
  const ids=[...events.sort((a,b)=>a.seq-b.seq).map(x=>x.id),...(eligibleQuiet?['ev.quiet' as const]:[]),...milestones];
  // An ordinary like accompanying a newly crossed thousand is the milestone,
  // not a competing wave of higher priority.
  const adjusted=milestones.includes('ms.like1k')?ids.filter(id=>id!=='ev.like'):ids;
  const top=adjusted.filter(id=>this.ready(id,frame.now)).sort((a,b)=>CUES[a].priority-CUES[b].priority)[0];
  if(top&&(!this.active||CUES[top].priority<CUES[this.active.id].priority))this.show(top,frame.now);
  if(!this.active&&ids.length===0&&frame.now-this.lastActionAt>=ADVISOR_IDLE_GAP_MS)this.show(ROTATION[this.idleIndex],frame.now);
  if(!this.active)return null;
  const {id,startsAt,endsAt}=this.active,cue=CUES[id];
  const visual={slot:this.slot,motion:cue.motion,startsAt,endsAt,reducedMotion:frame.reducedMotion===true};
  return {privateVisual:{scope:frame.scope,id,...visual},
    publicVisual:frame.scope==='live'&&frame.publicMotionAllowed===true?{scope:'live',...visual}:null,
    privateReminder:'reminder' in cue?cue.reminder:null};
 }
}

/** Receiver-side revalidation for a future capture route, not an authority
 * check. The caller also must verify session and projected public slot. */
export function readAdvisorPublicVisual(data:unknown,now:number):AdvisorPublicVisual|null{
 if(!data||typeof data!=='object'||Array.isArray(data)||!safeInt(now,1))return null;
 const r=data as Record<string,unknown>;
 if(r.scope!=='live'||!validSlot(r.slot)||typeof r.reducedMotion!=='boolean'||typeof r.motion!=='string'||
    !MOTIONS.has(r.motion as AdvisorMotion)||!safeInt(r.startsAt,1,now)||!safeInt(r.endsAt,now+1)||
    r.endsAt-r.startsAt>ADVISOR_MAX_DURATION)return null;
 return {scope:'live',slot:r.slot,motion:r.motion as AdvisorMotion,startsAt:r.startsAt,endsAt:r.endsAt,
   reducedMotion:r.reducedMotion};
}

export function advisorReminderText(reminder:AdvisorReminder|null,locale:UiLocale):string|null{
 return reminder&&Object.hasOwn(ADVISOR_REMINDERS,locale)&&
  Object.hasOwn(ADVISOR_REMINDERS[locale],reminder)?ADVISOR_REMINDERS[locale][reminder]:null;
}
