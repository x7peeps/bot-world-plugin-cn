import type {OfficePoint} from './assets-catalog.ts';
import type {WorldSnapshot} from '../src/types.ts';
import {petalFloorSegmentClear,petalWalkRoute} from './map-navigation.ts';
import {idleForOfficeBreak,officeWorkItemOwners} from './office-breaks.ts';
import {walkFacing,type WalkFacing} from './walk-facing.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';

export const PHOTO_FIRST_VISIT_MS=180_000;
const REST=360_000,PERSON_REST=900_000,DWELL=14_000,OUT_MAX=25_000,
  FRAME_TTL=1800,MAX_TRACE=32,SPEED=.175,WAKE_SPEED=.25;
type Seat=0|1|2;
type Phase='out'|'return';
export type PhotoVisitTrace=Readonly<{slot:number;seat:Seat;start:number;path:readonly OfficePoint[];phase:Phase}>;
export type OfficePhotoFrame=Readonly<{at:number;anchor:OfficePoint;traces:readonly PhotoVisitTrace[];cardSlot?:number;productIndex?:number}>;
export type PhotoStageActor=Readonly<{
  id:string;slot:number;foot:OfficePoint;
  sleeping?:boolean;reserved?:boolean;
}>;
type Track={id:string;origin:OfficePoint;trace:PhotoVisitTrace;arrived?:number};
type Input=Readonly<{
  snapshot:WorldSnapshot;actors:readonly PhotoStageActor[];now:number;plan:PhotoOfficeFloorPlan;
  /** Acknowledgement from the actual ordinary editor renderer at the seat. */
  arrived:readonly number[];enabled:boolean;
}>;
const row=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const position=(v:unknown):OfficePoint|null=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)?[v[0],v[1]]:null;
const same=(a:OfficePoint,b:OfficePoint)=>a[0]===b[0]&&a[1]===b[1];
const taxi=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const pathLength=(route:readonly OfficePoint[])=>route.reduce((sum,p,i)=>i?sum+taxi(p,route[i-1]):sum,0);
const end=(trace:PhotoVisitTrace)=>trace.start+pathLength(trace.path)/(trace.phase==='out'?SPEED:WAKE_SPEED);
const validSlot=(n:unknown):n is number=>Number.isSafeInteger(n)&&Number(n)>=1&&Number(n)<=20;
function ready(trace:PhotoVisitTrace,now:number){return trace.phase==='out'&&now>=end(trace);}
function pathClear(path:readonly OfficePoint[],plan:PhotoOfficeFloorPlan){
  return path.length>=2&&path.length<=MAX_TRACE&&path.every((p,i)=>petalFloorSegmentClear(path[i?i-1:0],p,plan.floor));
}

export function photoVisitPose(trace:PhotoVisitTrace,now:number):{point:OfficePoint;moving:boolean;facing:WalkFacing} {
  let remaining=Math.max(0,now-trace.start)*(trace.phase==='out'?SPEED:WAKE_SPEED);
  let facing:WalkFacing='Down';
  for(let i=1;i<trace.path.length;i++){
    const a=trace.path[i-1],b=trace.path[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.abs(dx)+Math.abs(dy);
    if(!d)continue;
    facing=walkFacing(dx,dy);
    if(remaining<d)return {point:[a[0]+dx*remaining/d,a[1]+dy*remaining/d],moving:now>=trace.start,facing};
    remaining-=d;
  }
  // At the front of the set, pose toward the camera. Walk/return facing
  // remains derived from the validated route.
  return {point:trace.path.at(-1)!,moving:false,facing:trace.phase==='out'?'Down':facing};
}

export function safeOfficePhotoFrame(raw:unknown,plan:PhotoOfficeFloorPlan,now:number):OfficePhotoFrame|null {
  const value=row(raw),at=value?.at,anchor=position(value?.anchor);
  if(!value||typeof at!=='number'||!Number.isFinite(at)||at>now+250||at+FRAME_TTL<=now||!anchor||
    !same(anchor,plan.placement.positions['photo-corner'])||!Array.isArray(value.traces)||value.traces.length<1||value.traces.length>3)return null;
  const traces:PhotoVisitTrace[]=[],slots=new Set<number>(),seats=new Set<number>();
  for(const unknown of value.traces){
    const t=row(unknown),seat=t?.seat,start=t?.start;
    if(!t||!validSlot(t.slot)||slots.has(t.slot)||(seat!==0&&seat!==1&&seat!==2)||seats.has(seat)||
      (t.phase!=='out'&&t.phase!=='return')||typeof start!=='number'||!Number.isFinite(start)||start>now+OUT_MAX||start<now-OUT_MAX*2||
      !Array.isArray(t.path)||t.path.length<2||t.path.length>MAX_TRACE)continue;
    const path=t.path.map(position);
    if(!path.every((p):p is OfficePoint=>!!p)||!pathClear(path,plan)||pathLength(path)>OUT_MAX*SPEED||
       t.phase==='out'&&!same(path.at(-1)!,plan.photo.seats[seat]))continue;
    slots.add(t.slot);seats.add(seat);traces.push({slot:t.slot,seat,start,path,phase:t.phase});
  }
  if(!traces.length)return null;
  const card=traces.find(t=>t.slot===value.cardSlot&&ready(t,now));
  const productIndex=typeof value.productIndex==='number'&&Number.isInteger(value.productIndex)&&value.productIndex>=0&&value.productIndex<252?value.productIndex:0;
  return {at,anchor,traces,...(card?{cardSlot:card.slot,productIndex}:{})};
}

/** One actual editor may run this. A dedicated capture player only samples
 * already validated traces, never schedules, confirms arrival or plays audio. */
export class OfficePhotoVisitDirector {
  private tracks:Track[]=[];
  private due:number|null=null;
  private plan:PhotoOfficeFloorPlan|null=null;
  private last=-1;
  private productIndex=-1;
  private readonly cooldowns=new Map<string,number>();

  private sendHome(track:Track,input:Input,delay=0){
    const {point}=photoVisitPose(track.trace,input.now),path=petalWalkRoute(point,track.origin,input.plan.floor);
    if(!path||!pathClear(path,input.plan)||pathLength(path)>OUT_MAX*SPEED)return false;
    track.trace={...track.trace,phase:'return',start:input.now+delay,path};track.arrived=undefined;
    return true;
  }

  stop(){this.tracks=[];this.plan=null;this.due=null;this.last=-1;}

  tick(input:Input):OfficePhotoFrame|null{
    const {now,plan,snapshot}=input;
    if(!input.enabled||!snapshot.runtime.connected||!snapshot.initialSyncComplete||!Number.isFinite(now)||now<this.last){
      this.stop();return null;
    }
    this.last=now;
    if(this.due===null)this.due=now+PHOTO_FIRST_VISIT_MS;
    const changed=this.plan!==plan;this.plan=plan;
    if(changed&&this.tracks.length){
      this.tracks=this.tracks.sort((a,b)=>b.trace.seat-a.trace.seat).filter((t,i)=>this.sendHome(t,input,i*480));
      this.due=now+REST;
    }
    const busy=officeWorkItemOwners(snapshot),claimed=new Set<string>(),claimedSlots=new Set<number>();
    const actors=input.actors.slice(0,20).filter(a=>{
      if(!validSlot(a.slot)||claimed.has(a.id)||claimedSlots.has(a.slot)||!Object.hasOwn(snapshot.bots,a.id)||!petalFloorSegmentClear(a.foot,a.foot,plan.floor))return false;
      claimed.add(a.id);claimedSlots.add(a.slot);return true;
    });
    const eligible=(a:PhotoStageActor|undefined)=>!!a&&!a.sleeping&&!a.reserved&&idleForOfficeBreak(snapshot.bots[a.id],snapshot,busy);
    if(this.tracks.length){
      const departing=this.tracks.filter(t=>t.trace.phase==='out').sort((a,b)=>b.trace.seat-a.trace.seat);
      let wait=0;
      for(const t of departing){
        const a=actors.find(a=>a.id===t.id&&a.slot===t.trace.slot);
        if(!a||a.sleeping){this.tracks=this.tracks.filter(p=>t!==p);continue;}
        if(!eligible(a)||t.arrived!==undefined&&now-t.arrived>=DWELL||t.arrived===undefined&&now-t.trace.start>=OUT_MAX){
          if(!this.sendHome(t,input,wait))this.tracks=this.tracks.filter(p=>t!==p);
          else wait+=450;
        }else if(ready(t.trace,now)&&input.arrived.includes(t.trace.slot))t.arrived??=now;
      }
      this.tracks=this.tracks.filter(t=>actors.some(a=>a.id===t.id&&a.slot===t.trace.slot&&!a.sleeping)&&
        (t.trace.phase==='out'||now<end(t.trace)));
    }
    if(!this.tracks.length&&now>=this.due){
      this.due=now+REST;
      let gateUntil=now;
      for(const a of actors){
        if(this.tracks.length>=3)break;
        if(!eligible(a)||(this.cooldowns.get(a.id)??0)>now)continue;
        const seat=this.tracks.length as Seat,path=plan.visitorRoute(a.foot,seat);
        if(!path||!pathClear(path,plan)||pathLength(path)>OUT_MAX*SPEED)continue;
        const gate=path.findIndex(p=>same(p,plan.photo.access[0]));
        const head=gate>=0?pathLength(path.slice(0,gate+1))/SPEED:0;
        const start=Math.round(Math.max(now,gateUntil-head));
        const trace={slot:a.slot,seat,start,path,phase:'out' as const};
        if(end(trace)-now>OUT_MAX)continue;
        this.tracks.push({id:a.id,origin:a.foot,trace});
        gateUntil=start+head+850;
        if(this.cooldowns.size>=72)this.cooldowns.delete(this.cooldowns.keys().next().value!);
        this.cooldowns.set(a.id,now+PERSON_REST);
      }
      if(this.tracks.length)this.productIndex=(this.productIndex+1)%252;
    }
    const candidate=this.tracks.find(t=>t.trace.phase==='out'&&t.arrived!==undefined);
    return this.tracks.length?{at:now,anchor:plan.placement.positions['photo-corner'],traces:this.tracks.map(t=>t.trace),
      ...(candidate?{cardSlot:candidate.trace.slot,productIndex:this.productIndex}:{})}:null;
  }
}
