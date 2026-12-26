import type {OfficePoint} from './assets-catalog.ts';
import {petalFloorSegmentClear,petalWalkRoute,type PetalFloorObstacles} from './map-navigation.ts';
import {VERSION_BOARD_SWAP_MS,type VersionBoardSwap} from './version-board.ts';
export {VERSION_BOARD_SWAP_MS};
type Journey=Readonly<{route:readonly OfficePoint[];distance:number;target:OfficePoint}>;
export type BoardSwapPose=Readonly<{point:OfficePoint;panel:'old'|'none'|'new';lift:number;carry:'old'|'new'|null;step:number;facing:1|-1;alpha:number}>;
const taxi=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const bodyKeepouts=(feet:readonly OfficePoint[]):PetalFloorObstacles=>feet.map(([x,y])=>[x-18,y-12,x+18,y+12] as const);
const expand=(floor:PetalFloorObstacles):PetalFloorObstacles=>floor.map(([l,t,r,b])=>[l-11,t-3,r+11,b+3] as const);
function routeFor(board:OfficePoint,floor:PetalFloorObstacles):Journey|null{
 const [x,y]=board;
 // Stay beside the complete sign, not on its plinth or the owner's work area.
 // No invented far-away spawn: a short local maintenance visit, or no visit.
 for(const direction of [1,-1] as const){
  const target:OfficePoint=[x+direction*72,y-3];
  if(!petalFloorSegmentClear(target,target,floor))continue;
  for(const [dx,dy] of [[112,0],[92,-40],[92,36],[72,-64],[72,48]]){
   const start:OfficePoint=[x+direction*dx,y+dy];
   if(!petalFloorSegmentClear(start,start,floor))continue;
   const route=petalWalkRoute(start,target,floor);
   if(!route)continue;
   const distance=route.reduce((sum,p,i)=>sum+(i?taxi(route[i-1],p):0),0);
   if(distance>=24&&distance<=145)return {route,distance,target};
  }
 }
 return null;
}
function sample(j:Journey,q:number):OfficePoint{
 let d=j.distance*Math.max(0,Math.min(1,q));
 for(let i=1;i<j.route.length;i++){
  const a=j.route[i-1],b=j.route[i],len=taxi(a,b);
  if(d<len)return [a[0]+(b[0]-a[0])*d/len,a[1]+(b[1]-a[1])*d/len];
  d-=len;
 }
 return j.target;
}
/** Pure paint-only maintenance mascot; does not reserve or duplicate a real
 * coworker, modify furniture coordinates, pathing, tasks, IPC or audio.
 * Cache one safe local journey and cancel rather than jump across moving props. */
export class BoardSwapJourney{
 private state:{cue:string;anchor:string;floor:PetalFloorObstacles;journey:Journey|null}|null=null;
 pose(cue:VersionBoardSwap,anchor:OfficePoint,rawFloor:PetalFloorObstacles,feet:readonly OfficePoint[],now:number,reduced:boolean):BoardSwapPose|null{
  const cueKey=cue.from+':'+cue.startsAt,anchorKey=anchor.join(','),age=Math.max(0,now-cue.startsAt);
  if(now>=cue.until||age>=VERSION_BOARD_SWAP_MS)return null;
  const floor=expand(rawFloor),actors=bodyKeepouts(feet);
  if(!this.state||this.state.cue!==cueKey){
   this.state={cue:cueKey,anchor:anchorKey,floor:rawFloor,journey:reduced?null:routeFor(anchor,[...floor,...actors])};
  }
  const s=this.state;
  if(reduced||s.anchor!==anchorKey||!s.journey){s.journey=null;return null;}
  if(rawFloor!==s.floor){
   if(s.journey.route.some((point,i)=>!petalFloorSegmentClear(s.journey!.route[Math.max(0,i-1)],point,floor))){s.journey=null;return null;}
   s.floor=rawFloor;
  }
  const progress=age<1450?age/1450:age>=3700?Math.max(0,1-(age-3700)/(VERSION_BOARD_SWAP_MS-3700)):1;
  const point=sample(s.journey,progress);
  if(!petalFloorSegmentClear(point,point,[...floor,...actors])){s.journey=null;return null;}
  const panel=age<2250?'old':age<2700?'none':'new';
  const lift=age<1450?0:age<2250?Math.min(10,Math.round((age-1450)/800*10)):age<2700?0:age<3700?Math.max(0,Math.round(10*(1-(age-2700)/1000))):0;
  const carry=age>=2250&&age<2480?'old':age>=2480&&age<2700?'new':null;
  const faceToward=anchor[0]<point[0]?-1:1;
  return {point,panel,lift,carry,step:age<1450||age>=3700?Math.round(Math.sin(age/85)*2):0,
   facing:(age>=3700?-faceToward:faceToward) as 1|-1,alpha:Math.min(1,age/240,(VERSION_BOARD_SWAP_MS-age)/400)};
 }
}
