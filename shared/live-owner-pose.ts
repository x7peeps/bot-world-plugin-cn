import {getThemeConfig,type OfficePoint,type OfficeInteractions} from './assets-catalog.ts';
import {facilitySeats} from './facility-seats.ts';
import {petalClosestFloor,petalFloorSegmentClear,type PetalFloorObstacles} from './map-navigation.ts';
import {OWNER_DESK_FOOT,type OwnerDeskAction} from './owner-scene.ts';
import {ownerSofaFoot,OWNER_SOFA_SLOT} from './owner-sofa-rest.ts';
import {PETAL_FACILITIES,PETAL_OWNER_TIME,type PetalFacility} from './petal-recreation.ts';
import type {OwnerAvatarController} from './owner-avatar.ts';
import type {OfficeLife} from './office-life.ts';
import type {StageOwnerAvatarInput} from './stage-renderer.ts';
import type {ThemeId,UiLocale} from '../src/types.ts';

type Facing=StageOwnerAvatarInput['facing'];
type Visit={readonly facility:PetalFacility;readonly slot:number;readonly elapsed:number};
export type LiveOwnerPose={readonly kind:'desk';readonly action:OwnerDeskAction}|
  {readonly kind:'roam';readonly x:number;readonly y:number;readonly facing:Facing;readonly moving:boolean;
   readonly visit?:Visit;readonly sofa?:'walking'|'resting'};
const faces:Facing[]=['Left','Right','Up','Down'];
const actions:OwnerDeskAction[]=['sit','phone','drink','smoke'];
const o=(x:unknown):Record<string,unknown>|null=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
const quarter=(x:number)=>Math.round(x*4)/4;
export const LIVE_OWNER_ACTIVE_POLL_MS=240;
export const LIVE_OWNER_IDLE_POLL_MS=1100;
export function sampleLiveOwnerWalk(from:OfficePoint,to:OfficePoint,t:number,petal:boolean,floor?:PetalFloorObstacles):OfficePoint{
  const d=Math.abs(to[0]-from[0])+Math.abs(to[1]-from[1]);
  if(t>=1||d>122||d===0)return to;
  let corner:OfficePoint=[to[0],from[1]];
  if(petal&&(!petalFloorSegmentClear(from,corner,floor)||!petalFloorSegmentClear(corner,to,floor))){
    corner=[from[0],to[1]];
    if(!petalFloorSegmentClear(from,corner,floor)||!petalFloorSegmentClear(corner,to,floor))return to;
  }
  const first=Math.hypot(corner[0]-from[0],corner[1]-from[1]),distance=Math.max(0,t)*d;
  if(distance<=first&&first)return [from[0]+(corner[0]-from[0])*distance/first,from[1]+(corner[1]-from[1])*distance/first];
  const k=(distance-first)/Math.max(1,d-first);
  return [corner[0]+(to[0]-corner[0])*k,corner[1]+(to[1]-corner[1])*k];
}
const PUBLISH_MS=130, STALE_MOVE_MS=2000;

export function safeLiveOwnerPose(raw:unknown,themeId:ThemeId,floor?:PetalFloorObstacles,geometry?:OfficeInteractions):LiveOwnerPose|null{
  const p=o(raw);if(!p)return null;
  if(p.kind==='desk')return {kind:'desk',action:themeId==='startup_office'&&actions.includes(p.action as OwnerDeskAction)?p.action as OwnerDeskAction:'sit'};
  if(p.kind!=='roam'||typeof p.x!=='number'||typeof p.y!=='number'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
    p.x<0||p.x>1376||p.y<0||p.y>768||!faces.includes(p.facing as Facing)||typeof p.moving!=='boolean')return null;
  let x=quarter(p.x),y=quarter(p.y);
  const pose={kind:'roam' as const,facing:p.facing as Facing,moving:p.moving};
  if(themeId==='startup_office'){
    const g=geometry??getThemeConfig(themeId,'en').officeInteractions;
    if(!g)return null;
    if(p.sofa==='resting'){
      [x,y]=ownerSofaFoot(g);
      return {...pose,x,y,moving:false,sofa:'resting'};
    }
    const v=o(p.visit);
    if(v&&p.moving===false&&PETAL_FACILITIES.includes(v.facility as PetalFacility)&&
      typeof v.slot==='number'&&Number.isInteger(v.slot)&&typeof v.elapsed==='number'&&Number.isFinite(v.elapsed)){
      const facility=v.facility as PetalFacility,slots=facilitySeats(facility,g);
      if(v.slot>=0&&v.slot<slots.length){
        // Slots and interaction sprites use authored furniture, not caller-supplied target data.
        const elapsed=Math.max(0,Math.min(PETAL_OWNER_TIME[facility],Math.round(v.elapsed*10)/10));
        const standard=slots[v.slot];
        const host=g.spots[facility].hostFoot;
        const q=host&&Math.hypot(x-host[0],y-host[1])<6?host:standard;
        return {...pose,x:q[0],y:q[1],visit:{facility,slot:v.slot,elapsed}};
      }
    }
    [x,y]=petalClosestFloor([x,y],floor);
    return {...pose,x,y,...(p.sofa==='walking'?{sofa:'walking' as const}:{})};
  }
  return {...pose,x,y};
}

/** Project the presentation, not the controller or any task/party member information. */
export function projectLiveOwner(owner:OwnerAvatarController,life:OfficeLife,themeId:ThemeId,realOffice:boolean,geometry?:OfficeInteractions):LiveOwnerPose|null{
  if(!realOffice)return null;
  const [w,h]=getThemeConfig(themeId,'en').designSize;
  const host=!owner.longSofa&&themeId==='startup_office'?life.frame?.owner:null;
  if(host){
    const game=life.party?.kind==='game'&&!host.moving;
    return safeLiveOwnerPose({kind:'roam',x:host.footX,y:host.footY,facing:host.facing,moving:host.moving,
      visit:game?{facility:'arcade',slot:0,elapsed:0}:null},themeId,owner.currentFloorObstacles,geometry);
  }
  if(owner.longSofa||owner.roaming){
    const visit=owner.recreation;
    return safeLiveOwnerPose({kind:'roam',x:owner.x*w,y:owner.y*h,facing:owner.facing,moving:owner.isMoving,
      sofa:owner.longSofa?(owner.sofaResting?'resting':'walking'):null,
      visit:visit?{facility:visit.kind,slot:visit.slot??0,elapsed:visit.time}:null},themeId,owner.currentFloorObstacles,geometry);
  }
  return {kind:'desk',action:themeId==='startup_office'?life.action:'sit'};
}

/** Session-bound latest visual only; stop, mismatched panel, or map change cannot publish. */
export class LiveOwnerChannel {
  private copy:{theme:ThemeId;state:LiveOwnerPose|null;at:number}|null=null;
  clear(){this.copy=null;}
  publish(raw:unknown,theme:ThemeId,now:number,floor?:PetalFloorObstacles,geometry?:OfficeInteractions){
    if(raw===null){this.clear();return true;}
    const state=safeLiveOwnerPose(raw,theme,floor,geometry);if(!state)return false;
    if(this.copy&&now-this.copy.at<90)return true; // trusted UI is already coalesced; also cap back-end writes
    this.copy={theme,state,at:now};return true;
  }
  get(theme:ThemeId,now:number):LiveOwnerPose|null{
    const r=this.copy;if(!r||r.theme!==theme)return null;
    // A disconnected visual source cannot keep walking forever.
    if(r.state?.kind==='roam'&&r.state.moving&&now-r.at>=STALE_MOVE_MS)return r.state.sofa?null:{...r.state,moving:false};
    return r.state;
  }
}

export class LiveOwnerPublisher {
  private armed=false;
  private sending=false;
  private last='';
  private until=0;
  private rev=0;
  constructor(private readonly send:(pose:LiveOwnerPose|null)=>Promise<boolean>,private readonly clock=()=>performance.now()){}
  get active(){return this.armed;}
  setActive(active:boolean){
    if(active===this.armed)return;
    this.armed=active;this.sending=false;this.rev++;this.last='';this.until=0;
  }
  sample(pose:LiveOwnerPose|null){
    if(!this.armed||this.sending||this.clock()<this.until)return false;
    const key=JSON.stringify(pose);
    if(key===this.last)return false;
    const rev=this.rev;
    this.sending=true;this.until=this.clock()+PUBLISH_MS;
    void this.send(pose).then(ok=>{if(rev===this.rev&&ok)this.last=key;}).catch(()=>{})
      .finally(()=>{if(rev===this.rev)this.sending=false;});
    return true;
  }
}

export function captureOwnerPresentation(themeId:ThemeId,locale:UiLocale,raw:unknown,persistentSofa=false,
    elapsed=0,floor?:PetalFloorObstacles,geometry?:OfficeInteractions):{avatar:StageOwnerAvatarInput|null;desk:OwnerDeskAction|undefined}{
  const theme=getThemeConfig(themeId,locale),[w,h]=theme.designSize;
  const pose=safeLiveOwnerPose(raw,themeId,floor,geometry);
  if(!pose&&persistentSofa&&theme.officeInteractions){
    const [x,y]=ownerSofaFoot(geometry??theme.officeInteractions);
    return captureOwnerPresentation(themeId,locale,{kind:'roam',x,y,sofa:'resting',facing:'Left',moving:false},false,elapsed,floor,geometry);
  }
  if(themeId==='startup_office'&&(!pose||pose.kind==='desk'))
    return {avatar:null,desk:pose?.kind==='desk'?pose.action:'sit'};
  const [x,y]=pose?.kind==='roam'?[pose.x,pose.y]:themeId==='startup_office'?OWNER_DESK_FOOT:
    [theme.bossDesk.x,theme.bossDesk.y+26];
  const v=pose?.kind==='roam'?pose.visit:undefined;
  const sofa=pose?.kind==='roam'?pose.sofa:undefined;
  const facing=pose?.kind==='roam'?pose.facing:'Down';
  const moving=pose?.kind==='roam'&&pose.moving;
  const elapsedAtVisit=v?Math.min(PETAL_OWNER_TIME[v.facility],v.elapsed):0;
  return {desk:undefined,avatar:{roaming:true,x:x/w,y:y/h,facing,walkPhase:elapsed*13,isMoving:!!moving,
    ripple:null,nearbyBotId:null,ownerTag:'',
    facility:sofa?'sofa':v?.facility,facilitySlot:sofa?OWNER_SOFA_SLOT:v?.slot,
    ownerLongSofa:!!sofa,ownerSofaResting:sofa==='resting',
    recreation:v?{botId:'owner',kind:v.facility,phase:'action',time:elapsedAtVisit,slot:v.slot,
      progress:Math.min(1,elapsedAtVisit/PETAL_OWNER_TIME[v.facility]),position:[x,y],heading:facing}:undefined}};
}
