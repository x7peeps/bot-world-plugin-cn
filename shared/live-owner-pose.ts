import {getThemeConfig,type OfficePoint,type OfficeInteractions} from './assets-catalog.ts';
import {facilitySeats} from './facility-seats.ts';
import {petalClosestFloor,petalFloorSegmentClear,petalWalkRoute,type PetalFloorObstacles} from './map-navigation.ts';
import {OWNER_DESK_FOOT,type OwnerDeskAction} from './owner-scene.ts';
import {ownerSofaFoot,OWNER_SOFA_SLOT} from './owner-sofa-rest.ts';
import {PETAL_FACILITIES,PETAL_OWNER_TIME,type PetalFacility} from './petal-recreation.ts';
import type {OwnerAvatarController} from './owner-avatar.ts';
import type {OfficeLife} from './office-life.ts';
import type {StageOwnerAvatarInput} from './stage-renderer.ts';
import type {ThemeId,UiLocale} from '../src/types.ts';
import type {OwnerVirtualFacility} from './owner-virtual-action.ts';
import {CHRISTMAS_TREE} from './studio-christmas.ts';
import {officeObjectGeometry,startupRoomObjects} from './office-layout.ts';
import {ownerIdleRoute} from './owner-idle-roam.ts';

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

type VirtualTravel=Readonly<{theme:ThemeId;target:OwnerVirtualFacility;at:number;arrival:number;path:readonly OfficePoint[];final:LiveOwnerPose}>;
export type OwnerVirtualStatus=Readonly<{state:'unknown'|'walking'|'roaming'|Exclude<OwnerVirtualFacility,'stay'|'wander'>;target?:OwnerVirtualFacility}>;
export type VirtualMoveResult='walking'|'already'|'stayed'|'protected'|'unreachable';
const MANUAL_GUARD=30000;
function virtualFacility(target:OwnerVirtualFacility):PetalFacility|undefined{
 return target==='coffee'?'tea':target==='sleep'?'sofa':target==='sofa'||target==='yoga'||target==='cycle'||target==='books'?target:undefined;
}
function actualOwnerState(p:LiveOwnerPose|null):OwnerVirtualStatus['state']{
 if(!p||p.kind==='desk')return 'desk';
 if(p.sofa==='resting')return 'sleep';
 if(p.moving)return 'walking';
 if(p.visit)return p.visit.facility==='tea'?'coffee':
   p.visit.facility==='sofa'||p.visit.facility==='yoga'||p.visit.facility==='cycle'||p.visit.facility==='books'?p.visit.facility:'roaming';
 return 'roaming';
}
const distance=(a:OfficePoint,b:OfficePoint)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function virtualTravelPose(v:VirtualTravel,now:number):LiveOwnerPose{
 if(now>=v.arrival){
  const p=v.final;
  if(p.kind==='roam'&&p.visit)return {...p,visit:{...p.visit,elapsed:Math.min(PETAL_OWNER_TIME[p.visit.facility],Math.max(0,(now-v.arrival)/1000))}};
  return p;
 }
 const length=v.path.slice(1).reduce((n,b,i)=>n+distance(v.path[i],b),0);
 let remaining=Math.max(0,(now-v.at)/Math.max(1,v.arrival-v.at))*length;
 for(let i=1;i<v.path.length;i++){
  const a=v.path[i-1],b=v.path[i],d=distance(a,b);
  if(d&&remaining<=d){
   const facing:Facing=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?(b[0]>=a[0]?'Right':'Left'):(b[1]>=a[1]?'Down':'Up');
   const t=remaining/d;return {kind:'roam',x:quarter(a[0]+(b[0]-a[0])*t),y:quarter(a[1]+(b[1]-a[1])*t),facing,moving:true};
  }
  remaining-=d;
 }
 return v.final;
}

/** Session-bound latest visual only. Audience input can propose an explicit
 * fenced virtual move, never persistent manual rest, system activity, or an
 * arbitrary coordinate. A real operator publication cancels it immediately. */
export class LiveOwnerChannel {
  private copy:{theme:ThemeId;state:LiveOwnerPose|null;at:number}|null=null;
  private manualAt=-Infinity;
  private virtual:VirtualTravel|null=null;
  clear(){this.copy=null;this.virtual=null;this.manualAt=-Infinity;}
  get virtualActive(){return this.virtual!==null;}
  noteManual(now:number){this.cancelVirtual(now);this.manualAt=now;}
  cancelVirtual(now:number){
    const v=this.virtual;if(!v)return false;
    const p=virtualTravelPose(v,now);
    this.copy={theme:v.theme,state:p.kind==='roam'?{...p,moving:false}:p,at:now};this.virtual=null;return true;
  }
  publish(raw:unknown,theme:ThemeId,now:number,floor?:PetalFloorObstacles,geometry?:OfficeInteractions){
    if(raw===null){this.clear();this.manualAt=now;return true;}
    const state=safeLiveOwnerPose(raw,theme,floor,geometry);if(!state)return false;
    const wasVirtual=!!this.virtual;this.virtual=null;this.manualAt=now;
    if(!wasVirtual&&this.copy&&now-this.copy.at<90)return true;
    this.copy={theme,state,at:now};return true;
  }
  requestVirtualMove(target:OwnerVirtualFacility,theme:ThemeId,now:number,floor?:PetalFloorObstacles,geometry?:OfficeInteractions,persistentSofa=false):VirtualMoveResult{
    if(theme!=='startup_office'||!Number.isSafeInteger(now)||persistentSofa||now-this.manualAt<MANUAL_GUARD)return 'protected';
    if(target==='tree'&&geometry?.treeAnchor===null)return 'unreachable';
    const current=this.get(theme,now);
    if(target==='stay'){
      if(current?.kind==='roam'&&(current.sofa||current.moving)&&!this.virtual)return 'protected';
      this.cancelVirtual(now);return 'stayed';
    }
    if(current?.kind==='roam'&&(current.sofa||current.moving))return 'protected';
    const actual=this.virtualStatus(theme,now,persistentSofa);
    if(actual.state===target||target==='sleep'&&actual.state==='sofa')return 'already';
    const g=geometry??getThemeConfig(theme,'en').officeInteractions;if(!g)return 'unreachable';
    const rawFrom:OfficePoint=current?.kind==='roam'?[current.x,current.y]:OWNER_DESK_FOOT;
    const from=petalClosestFloor(rawFrom,floor);
    if(distance(rawFrom,from)>80||!petalFloorSegmentClear(from,from,floor))return 'unreachable';
    const facility=virtualFacility(target);
    let candidate:{point:OfficePoint;final:LiveOwnerPose}[]=[];
    if(target==='wander'){
      const route=ownerIdleRoute(from,((now%997)+997)%997/997,{persons:[],floor});
      if(!route||route.length<2)return 'unreachable';
      const point=route[route.length-1];
      candidate=[{point,final:{kind:'roam',x:point[0],y:point[1],facing:'Down',moving:false}}];
    }else if(facility){
      const seats=facilitySeats(facility,g);
      candidate=seats.map((point,slot):{point:OfficePoint;final:LiveOwnerPose}=>({point,final:{kind:'roam',x:point[0],y:point[1],facing:'Left',moving:false,visit:{facility,slot,elapsed:0}}}));
    }else{
      const hints:Partial<Record<OwnerVirtualFacility,readonly OfficePoint[]>>={
        desk:[OWNER_DESK_FOOT],door:[[1240,621]],tree:officeObjectGeometry(startupRoomObjects['decor.tree'],g.treeAnchor??[CHRISTMAS_TREE.x,CHRISTMAS_TREE.y]).access,
      };
      candidate=(hints[target]??[]).flatMap(hint=>{
        const point=petalClosestFloor(hint,floor);if(distance(hint,point)>72)return [];
        const final:LiveOwnerPose=target==='desk'?{kind:'desk',action:'sit'}:{kind:'roam',x:point[0],y:point[1],facing:'Down',moving:false};
        return [{point,final}];
      });
    }
    for(const c of candidate){
      const route=petalWalkRoute(from,c.point,floor);
      if(!route||!route.length||route.some((point,i)=>i>0&&!petalFloorSegmentClear(route[i-1],point,floor)))continue;
      const length=route.slice(1).reduce((n,b,i)=>n+distance(route[i],b),0);
      const duration=Math.max(700,Math.min(12000,Math.round(length/.13)));
      this.virtual={theme,target,at:now,arrival:now+duration,path:route,final:c.final};return 'walking';
    }
    return 'unreachable';
  }
  virtualStatus(theme:ThemeId,now:number,persistentSofa:boolean):OwnerVirtualStatus{
    if(theme!=='startup_office')return {state:'unknown'};
    if(persistentSofa)return {state:'sleep'};
    const v=this.virtual;
    if(v?.theme===theme){
      if(now<v.arrival)return {state:'walking',target:v.target};
      return {state:v.target==='sleep'?'sofa':v.target==='wander'?'roaming':v.target==='stay'?'roaming':v.target};
    }
    return {state:actualOwnerState(this.get(theme,now))};
  }
  get(theme:ThemeId,now:number):LiveOwnerPose|null{
    const v=this.virtual;if(v?.theme===theme)return virtualTravelPose(v,now);
    const r=this.copy;if(!r||r.theme!==theme)return null;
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
