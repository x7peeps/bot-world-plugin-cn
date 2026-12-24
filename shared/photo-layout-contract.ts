import type {OfficePoint} from './assets-catalog.ts';
import {PETAL_FLOOR_OBSTACLES} from './map-navigation.ts';
import {ARCHITECTURE_FLOOR,FIXTURE_FLOOR_CONTACTS,ROOM_DOOR_CLEAR} from './room-physical.ts';
import {visibleDecorations,readDisplayInventory,DEFAULT_DISPLAY_INVENTORY} from './display-inventory.ts';
import {DEFAULT_OFFICE_FIXTURES,OFFICE_FIXTURES,fixtureAt,fixtureDelta,shiftRect,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import {applyOfficeMove,defaultOfficeLayout,resetOfficeLayout,officeObjectGeometry,officeLayoutProjection,startupRoomObjects,type OfficeLayout,type OfficeLayoutRegistry,type OfficeObject} from './office-layout.ts';

export const PHOTO_HOME:OfficePoint=startupRoomObjects['photo-corner'].anchor;
export const PHOTO_BAKED_FLOOR=[664,507,842,635] as const;
export const PHOTO_BAKED_DEPTH=[665,529,839,635] as const;
const keep=(r:OfficeObject['footprint'])=>!r.every((n,i)=>n===PHOTO_BAKED_FLOOR[i]);
export const PHOTO_FLOOR_FIXED=PETAL_FLOOR_OBSTACLES.filter(keep);
export const PHOTO_OBJECT:OfficeObject=startupRoomObjects['photo-corner'];
export const PHOTO_LAYOUT_REGISTRY:OfficeLayoutRegistry={
  theme:'startup_office',grid:8,placementGrid:1,clearance:8,floor:[35,108,1335,744],fixedFloor:PHOTO_FLOOR_FIXED,
  placementKeepouts:[ROOM_DOOR_CLEAR],
  routeRoot:[1290,630],mustReach:[[173,313],[658,186]],
  objects:{'photo-corner':PHOTO_OBJECT},
};
const readRegistry:OfficeLayoutRegistry={...PHOTO_LAYOUT_REGISTRY,fixedFloor:ARCHITECTURE_FLOOR};
function registryFor(fixtures:OfficeFixturePlacements=DEFAULT_OFFICE_FIXTURES,inventory?:unknown):OfficeLayoutRegistry{
  const stock=readDisplayInventory(inventory)??DEFAULT_DISPLAY_INVENTORY;
  return {...PHOTO_LAYOUT_REGISTRY,fixedFloor:[...ARCHITECTURE_FLOOR,...OFFICE_FIXTURES.flatMap(id=>FIXTURE_FLOOR_CONTACTS[id].map(r=>shiftRect(r,fixtureDelta(id,fixtureAt(fixtures,id))))),...visibleDecorations(stock).map(d=>d.geometry.footprint)]};
}
const bounded=new Map<string,OfficeLayout|null>();
export function safePhotoLayout(raw:unknown):OfficeLayout|null{
  if(raw===null||typeof raw!=='object'||Array.isArray(raw))return null;
  const p=raw as Partial<OfficeLayout>,positions=p.positions;
  if(p.version!==1||p.theme!=='startup_office'||!Number.isSafeInteger(p.revision)||!positions||
    typeof positions!=='object'||Array.isArray(positions)||Object.keys(positions).length!==1||
    !Object.hasOwn(positions,'photo-corner'))return null;
  const at=positions['photo-corner'];
  if(!Array.isArray(at)||at.length!==2||!at.every(Number.isSafeInteger))return null;
  const key=p.revision+':'+at[0]+','+at[1];
  if(bounded.has(key))return bounded.get(key)??null;
  const checked=officeLayoutProjection(readRegistry,raw);
  if(checked){Object.freeze(checked.positions['photo-corner']);Object.freeze(checked.positions);Object.freeze(checked);}
  if(bounded.size>=16)bounded.delete(bounded.keys().next().value!);
  bounded.set(key,checked);return checked;
}

export const DEFAULT_PHOTO_LAYOUT=Object.freeze(defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY));
type Box=OfficeObject['footprint'];
const overlaps=([l,t,r,b]:Box,[x,y,u,v]:Box,gap:number)=>l<u+gap&&r+gap>x&&t<v+gap&&b+gap>y;
/** Only commit a legal point. Move handles call the same gate at preview and
 * pointer-up, after recalculating actor positions and other object boxes. */
export function photoMovePlacement(current:unknown,next:OfficePoint|null,props:readonly Box[]=[],actors:readonly OfficePoint[]=[],fixtures?:OfficeFixturePlacements,inventory?:unknown):OfficeLayout|null{
  const base=safePhotoLayout(current)??DEFAULT_PHOTO_LAYOUT,at=base.positions['photo-corner'];
  const registry=registryFor(fixtures,inventory);
  const moved=next===null?resetOfficeLayout(registry,base,base.revision):
    applyOfficeMove(registry,base,base.revision,['photo-corner'],[next[0]-at[0],next[1]-at[1]]);
  if(!moved.ok)return null;
  const anchor=moved.layout.positions['photo-corner'],geo=officeObjectGeometry(PHOTO_OBJECT,anchor);
  if(props.some(box=>overlaps(geo.depth,box,1)))return null;
  if(actors.some(([x,y])=>overlaps(geo.footprint,[x-12,y-7,x+12,y+7],2)))return null;
  if(anchor[0]===at[0]&&anchor[1]===at[1]&&next!==null)return base;
  return safePhotoLayout(moved.layout);
}
