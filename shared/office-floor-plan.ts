import type {OfficeInteractionSpot,ThemeConfig,OfficePoint} from './assets-catalog.ts';
import {officeObjectGeometry,startupRoomObjects as room,type OfficeLayout,type LayoutRect} from './office-layout.ts';
import {PETAL_DEPTH_MASKS,type PetalDepthMask} from './petal-depth.ts';
import {type PetalFloorObstacles,petalWalkRoute} from './map-navigation.ts';
import {PHOTO_BAKED_DEPTH,PHOTO_FLOOR_FIXED,PHOTO_LAYOUT_REGISTRY,PHOTO_OBJECT,safePhotoLayout} from './photo-layout-contract.ts';
import {DEFAULT_OFFICE_FIXTURES,OFFICE_FIXTURES,fixtureAt,fixtureDelta,fixtureMoved,fixtureShift,fixtureSnap,
  isOfficeFixtureId,overlapsRect,safeOfficeFixturePlacements,shiftRect,withinRect,type OfficeFixtureId,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import {ARCHITECTURE_FLOOR,FIXTURE_FLOOR_CONTACTS,ROOM_DOOR_CLEAR,SEASONAL_TREE_FOOT} from './room-physical.ts';
import {displayVisible,DISPLAY_IDS,readDisplayInventory} from './display-inventory.ts';
import {photoOcclusionMasks} from './photo-studio-depth.ts';
export {PHOTO_LAYOUT_REGISTRY,safeOfficeFixturePlacements};

type Geometry=ReturnType<typeof officeObjectGeometry>;
export type PhotoOfficeFloorPlan=Readonly<{
  placement:OfficeLayout;
  fixtures:OfficeFixturePlacements;
  floor:PetalFloorObstacles;
  masks:readonly PetalDepthMask[];
  photo:Readonly<{footprint:Geometry['footprint'];depth:Geometry['depth'];seats:readonly OfficePoint[];access:readonly OfficePoint[];card?:OfficePoint}>;
  visitorRoute:(from:OfficePoint,seat:0|1|2)=>ReturnType<typeof petalWalkRoute>;
}>;
const derived=new WeakMap<OfficeLayout,WeakMap<OfficeFixturePlacements,PhotoOfficeFloorPlan|null>>();
const filteredMasks=(f:OfficeFixturePlacements)=>PETAL_DEPTH_MASKS.filter(mask=>!(mask.length===4&&mask.every((n,i)=>n===PHOTO_BAKED_DEPTH[i]))&&
  !(fixtureMoved(f,'books')&&mask[0]===658&&mask[1]===257));
// These floor-contact boxes already described the separately rendered fixtures
// in the authored map. Offset just these, never architectural or desk boxes.
const DEFAULT_FEET=FIXTURE_FLOOR_CONTACTS;
const FIXED_CLEAR:readonly LayoutRect[]=[ROOM_DOOR_CLEAR,SEASONAL_TREE_FOOT];
const LIMIT:[number,number,number,number]=[39,108,1327,744];
const MAIN_ROUTE=[1290,630] as const;
const ARCHITECTURAL_FLOOR=ARCHITECTURE_FLOOR;
const floorArray=(photo:Geometry,fixture:OfficeFixturePlacements):PetalFloorObstacles=>{
  if(fixture===DEFAULT_OFFICE_FIXTURES)return [...PHOTO_FLOOR_FIXED,photo.footprint];
  return [...ARCHITECTURAL_FLOOR,...OFFICE_FIXTURES.flatMap(id=>{
    const offset=fixtureDelta(id,fixtureAt(fixture,id));
    return DEFAULT_FEET[id].map(r=>shiftRect(r,offset));
  }),photo.footprint];
};
const cachedGeometry=(id:OfficeFixtureId,f:OfficeFixturePlacements)=>officeObjectGeometry(room[id],fixtureAt(f,id));
export const allFixtureBodies=(p:PhotoOfficeFloorPlan|null,skip?:OfficeFixtureId):LayoutRect[]=>p?OFFICE_FIXTURES.filter(id=>id!==skip).map(id=>cachedGeometry(id,p.fixtures).depth):[];
export const movedFixtureBodies=(p:PhotoOfficeFloorPlan|null,skip?:OfficeFixtureId):LayoutRect[]=>p?
  OFFICE_FIXTURES.filter(id=>id!==skip&&fixtureMoved(p.fixtures,id)).map(id=>cachedGeometry(id,p.fixtures).depth):[];
const inBounds=(b:LayoutRect)=>b[0]>=LIMIT[0]&&b[1]>=LIMIT[1]&&b[2]<=LIMIT[2]&&b[3]<=LIMIT[3];

function validFixtureFloor(photo:Geometry,f:OfficeFixturePlacements,floor:PetalFloorObstacles):boolean{
  const photoAtDefault=photo.footprint[0]===room['photo-corner'].anchor[0]+room['photo-corner'].footprint[0]&&photo.footprint[1]===room['photo-corner'].anchor[1]+room['photo-corner'].footprint[1];
  if(f===DEFAULT_OFFICE_FIXTURES&&photoAtDefault)return true;
  const placed=OFFICE_FIXTURES.map(id=>({id,geo:cachedGeometry(id,f),moved:fixtureMoved(f,id)}));
  if(!photoAtDefault&&(placed.some(o=>overlapsRect(o.geo.depth,photo.depth,1))||FIXED_CLEAR.some(r=>overlapsRect(photo.footprint,r))))return false;
  for(const {id,geo,moved} of placed){
    if(!moved)continue;
    if(!inBounds(geo.depth)||!inBounds(geo.footprint)||overlapsRect(geo.depth,photo.depth,1)||
      ARCHITECTURAL_FLOOR.some(r=>overlapsRect(geo.depth,r,1))||
      FIXED_CLEAR.some(r=>overlapsRect(geo.footprint,r))||
      placed.some(other=>other.id!==id&&overlapsRect(other.geo.depth,geo.depth,1)))return false;
    // Exclude the actor's seat from the rectangular artwork bounds where a
    // mat is laid flat. Access still has to be reachable along the real floor.
    for(const p of [...geo.seats,...geo.access]){
      if(!withinRect(LIMIT,p)||floor.some(r=>withinRect(r,p))||!petalWalkRoute(MAIN_ROUTE,p,floor))return false;
    }
  }
  return ([ [173,313],[658,186],...photo.access ] as OfficePoint[])
    .every(p=>!!petalWalkRoute(MAIN_ROUTE,p,floor));
}

export function photoOfficeFloorPlan(raw:unknown,fixtures?:unknown):PhotoOfficeFloorPlan|null{
  const placement=safePhotoLayout(raw);
  if(!placement)return null;
  const chosen=safeOfficeFixturePlacements(fixtures)??DEFAULT_OFFICE_FIXTURES;
  let variants=derived.get(placement);if(!variants){variants=new WeakMap();derived.set(placement,variants);}
  if(variants.has(chosen))return variants.get(chosen)??null;
  const geo=officeObjectGeometry(PHOTO_OBJECT,placement.positions['photo-corner']);
  const floor=Object.freeze(floorArray(geo,chosen).map(box=>Object.freeze([...box] as const)));
  if(!validFixtureFloor(geo,chosen,floor)){
    if(chosen===DEFAULT_OFFICE_FIXTURES){variants.set(chosen,null);return null;}
    const fallback=photoOfficeFloorPlan(placement,DEFAULT_OFFICE_FIXTURES);
    variants.set(chosen,fallback);return fallback;
  }
  const photo=Object.freeze({
    footprint:Object.freeze(geo.footprint),depth:Object.freeze(geo.depth),
    seats:Object.freeze(geo.seats.map(p=>Object.freeze(p))),access:Object.freeze(geo.access.map(p=>Object.freeze(p))),
    ...(geo.card?{card:Object.freeze(geo.card)}:{}),
  });
  const masks=Object.freeze([...filteredMasks(chosen),...OFFICE_FIXTURES.filter(id=>id!=='yoga'&&id!=='stretch'&&fixtureMoved(chosen,id))
    .map(id=>cachedGeometry(id,chosen).depth),...photoOcclusionMasks(placement.positions['photo-corner'])]
    .map(box=>Object.freeze([...box] as const)));
  const out:PhotoOfficeFloorPlan=Object.freeze({placement,fixtures:chosen,floor,masks,photo,visitorRoute(from,seat){
      const gate=photo.access[0],foot=photo.seats[seat];
      const approach=petalWalkRoute(from,gate,floor),into=petalWalkRoute(gate,foot,floor);
      return approach&&into?[...approach,...into.slice(1)]:null;
  }});
  variants.set(chosen,out);return out;
}

const inventoryFloors=new WeakMap<PhotoOfficeFloorPlan,Map<string,PhotoOfficeFloorPlan>>();
export function placedInventoryFeet(value:unknown,skip?:string):LayoutRect[]{
  const stock=readDisplayInventory(value);if(!stock)return [];
  return DISPLAY_IDS.flatMap(id=>id!==skip&&displayVisible(stock,id)&&stock.positions[id]?
    [officeObjectGeometry(room[id],stock.positions[id]!).footprint]:[]);
}
export function withInventoryFloor(plan:PhotoOfficeFloorPlan|null,value:unknown):PhotoOfficeFloorPlan|null{
  if(!plan)return null;
  const feet=placedInventoryFeet(value);if(!feet.length)return plan;
  const key=JSON.stringify(feet);let variants=inventoryFloors.get(plan);
  if(!variants){variants=new Map();inventoryFloors.set(plan,variants);}
  const existing=variants.get(key);if(existing)return existing;
  const floor=Object.freeze([...plan.floor,...feet]);
  const next=Object.freeze({...plan,floor,visitorRoute(from:OfficePoint,seat:0|1|2){
    const gate=plan.photo.access[0],foot=plan.photo.seats[seat];
    const approach=petalWalkRoute(from,gate,floor),into=petalWalkRoute(gate,foot,floor);
    return approach&&into?[...approach,...into.slice(1)]:null;
  }});
  if(variants.size>=24)variants.delete(variants.keys().next().value!);
  variants.set(key,next);return next;
}

/** Candidate preview and commit use exactly the same geometry. A transaction
 * cannot displace other objects or a worker currently occupying the new base. */
export function moveOfficeFixture(current:unknown,id:string,next:OfficePoint|null,plan:PhotoOfficeFloorPlan|null,
    props:readonly LayoutRect[]=[],actors:readonly OfficePoint[]=[]):OfficeFixturePlacements|null{
  if(!plan||!isOfficeFixtureId(id)||next?.some(v=>!Number.isFinite(v)))return null;
  const before=safeOfficeFixturePlacements(current)??DEFAULT_OFFICE_FIXTURES;
  const p=next?fixtureSnap(id,next):room[id].anchor;
  const geo=officeObjectGeometry(room[id],p);
  if(props.some(r=>overlapsRect(geo.depth,r,4))||actors.some(a=>withinRect(geo.footprint,a,8)))return null;
  const positions={...before.positions};
  if(next===null)delete positions[id];else positions[id]=p;
  const after=safeOfficeFixturePlacements({schema:1,positions});if(!after)return null;
  const out=photoOfficeFloorPlan(plan.placement,after);
  return out?.fixtures===after?after:null;
}

const themes=new WeakMap<ThemeConfig,WeakMap<PhotoOfficeFloorPlan,ThemeConfig>>();
export function officeThemeWithLayout(theme:ThemeConfig,floor:PhotoOfficeFloorPlan|null):ThemeConfig{
  if(theme.id!=='startup_office'||!theme.officeNavigation?.storageDivider||!floor)return theme;
  let cache=themes.get(theme);if(!cache){cache=new WeakMap();themes.set(theme,cache);}
  const ready=cache.get(floor);if(ready)return ready;
  const base=theme.officeInteractions;
  let officeInteractions=base;
  if(base&&floor.fixtures!==DEFAULT_OFFICE_FIXTURES){
    const spots={...base.spots};
    for(const id of OFFICE_FIXTURES){
      if(id==='records'||!fixtureMoved(floor.fixtures,id))continue;
      const p=base.spots[id],offset=fixtureDelta(id,fixtureAt(floor.fixtures,id));
      const spot:OfficeInteractionSpot={foot:fixtureShift(p.foot,offset),prop:fixtureShift(p.prop,offset),detail:fixtureShift(p.detail,offset),
        ...(p.hostFoot?{hostFoot:fixtureShift(p.hostFoot,offset)}:{}),...(p.laneY!==undefined?{laneY:p.laneY+offset[1]}:{})};
      spots[id]=Object.freeze(spot);
    }
    officeInteractions=Object.freeze({...base,spots:Object.freeze(spots),fixtures:floor.fixtures});
  }
  const next=Object.freeze({...theme,...(officeInteractions?{officeInteractions}:{}),
    officeNavigation:Object.freeze({...theme.officeNavigation,floorObstacles:floor.floor})});
  cache.set(floor,next);return next;
}
