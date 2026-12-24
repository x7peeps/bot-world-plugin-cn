import {PETAL_FLOOR_OBSTACLES,petalWalkRoute,type PetalFloorObstacles} from './map-navigation.ts';
import {ROOM_DECORATION_IDS,officeObjectGeometry,startupRoomObjects,type LayoutPoint,type LayoutRect} from './office-layout.ts';
import type {OfficeFixtureId} from './office-fixture-placement.ts';

// Only measured architecture remains fixed. Moving a fixture frees its
// previous floor contact. These are the actual baked/special prop contacts,
// not the bounding rectangle of a room or an invented preferred bay.
export const FIXTURE_FLOOR_CONTACTS:Readonly<Record<OfficeFixtureId,readonly LayoutRect[]>>={
  arcade:[[1155,549,1211,587]],records:[[964,681,1018,694]],
  cycle:[[1232,265,1282,305],[1163,226,1215,260],[1227,230,1278,238]],
  sofa:[[1047,635,1183,708]],books:[[659,256,832,384]],dumbbell:[[1167,126,1233,187]],
  yoga:[],stretch:[],
};
export const PHOTO_OLD_CONTACT=[664,507,842,635] as const;
const same=(a:LayoutRect,b:LayoutRect)=>a.every((n,i)=>n===b[i]);
export const DECOR_HOME_CONTACTS=ROOM_DECORATION_IDS.map(id=>officeObjectGeometry(startupRoomObjects[id],startupRoomObjects[id].anchor).footprint);
const movable=[PHOTO_OLD_CONTACT,...Object.values(FIXTURE_FLOOR_CONTACTS).flat(),...DECOR_HOME_CONTACTS];
export const ARCHITECTURE_FLOOR=PETAL_FLOOR_OBSTACLES.filter(r=>!movable.some(m=>same(r,m)));
// The door must remain usable, including the approach on the left of its
// threshold. The north/south and two spine rectangles are no longer banned.
export const ROOM_DOOR_CLEAR:LayoutRect=[1258,598,1335,716];
export const SEASONAL_TREE_FOOT:LayoutRect=[733,675,817,722];
export const ROOM_BOUNDS:LayoutRect=[35,108,1335,744];
export const intersectsRoomRect=(a:LayoutRect,b:LayoutRect,pad=0)=>a[0]<b[2]+pad&&a[2]+pad>b[0]&&a[1]<b[3]+pad&&a[3]+pad>b[1];

/** Only preserve real access: if a seat/door was reachable before, the new
 * foot may not isolate it. Existing unreachable historical endpoints never
 * become new, artificial reserved zones. Fast-pass routes unaffected by the
 * added footprint; inspect alternate routes only when necessary. */
export const OFFICE_ROUTE_ROOT:LayoutPoint=[1290,630];
export const roomAccessPaths=(floor:PetalFloorObstacles,targets:readonly LayoutPoint[])=>targets.map(target=>petalWalkRoute(OFFICE_ROUTE_ROOT,target,floor));
export function preservesRoomAccess(floor:PetalFloorObstacles,foot:LayoutRect,targets:readonly LayoutPoint[],paths=roomAccessPaths(floor,targets)):boolean{
  const root=OFFICE_ROUTE_ROOT,next=[...floor,foot];
  for(const [i,target] of targets.entries()){
    const old=paths[i];
    if(!old)continue;
    const partHits=old.some((p,i)=>i===0?intersectsRoomRect([p[0]-.1,p[1]-.1,p[0]+.1,p[1]+.1],foot):
      intersectsRoomRect([Math.min(p[0],old[i-1][0])-.1,Math.min(p[1],old[i-1][1])-.1,
        Math.max(p[0],old[i-1][0])+.1,Math.max(p[1],old[i-1][1])+.1],foot));
    if(partHits&&!petalWalkRoute(root,target,next))return false;
  }
  return true;
}
