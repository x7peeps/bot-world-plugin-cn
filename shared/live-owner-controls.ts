import type {OfficePoint,ThemeConfig} from './assets-catalog.ts';
import type {WorldSnapshot} from '../src/types.ts';
import type {MotionDirector} from './motion.ts';
import {OwnerAvatarController,mapKeyToOwnerMoveDir} from './owner-avatar.ts';
import {petalFacilityAt,requestOfficeFacility} from './petal-recreation.ts';
import {petalFloorSegmentClear,petalClosestFloor} from './map-navigation.ts';

type Host=Readonly<{
 allowed:()=>boolean; theme:()=>ThemeConfig; snapshot:()=>WorldSnapshot;owner:OwnerAvatarController;motion:MotionDirector;
 update:()=>void; openSofa:()=>void; sofaBusy:()=>boolean; endSofa:()=>void;
}>;

/** Pure operator input binding. Never called by a source window or integration text. */
export function liveOwnerControls(host:Host){
 const enable=()=>{
  const g=host.theme(),[w,h]=g.designSize;
  host.owner.configurePetalFloor(g.officeInteractions?g.designSize:undefined,g.officeNavigation?.floorObstacles);
  if(!host.owner.roaming)host.owner.setRoaming(true,[g.bossDesk.x/w,g.bossDesk.y/h]);
  return g;
 };
 return {
  floor(nx:number,ny:number){
   if(!host.allowed()||!Number.isFinite(nx)||!Number.isFinite(ny)||nx<=0||nx>=1||ny<=0||ny>=1)return;
   const g=host.theme(),size=g.designSize,where:OfficePoint=[nx*size[0],ny*size[1]];
   const kind=g.officeInteractions?petalFacilityAt(where[0],where[1],g.officeInteractions):undefined;
   if(kind==='sofa'){host.owner.clearKeys();host.openSofa();return;}
   if(host.sofaBusy()||host.owner.longSofa&&!kind)return;
   enable();
   if(kind&&g.officeInteractions){
    const previous=host.owner.longSofa;
    const result=requestOfficeFacility(host.owner,host.motion,host.snapshot(),g.officeInteractions,kind,true);
    if(result==='started'&&previous)host.endSofa();
   }else{
    // Clicking clipped furniture does not pull the owner through it: the same
    // authored walk-floor graph picks and routes to an accessible edge.
    const floor=g.officeNavigation?.floorObstacles;
    const to=g.officeInteractions&&!petalFloorSegmentClear(where,where,floor)?petalClosestFloor(where,floor):where;
    host.owner.walkToNormalized(to[0]/size[0],to[1]/size[1]);
   }
   host.update();
  },
  key(key:string,down:boolean){
   if(!mapKeyToOwnerMoveDir(key))return false;
   if(!host.allowed()){host.owner.clearKeys();return false;}
   if(down){if(host.owner.longSofa)return true;enable();}
   const ok=host.owner.setMoveKey(key,down);
   if(ok)host.update();
   return ok;
  },
  releaseKeys(){host.owner.clearKeys();}
 };
}
