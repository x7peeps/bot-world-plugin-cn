import type {OfficeInteractionSpot,ThemeConfig,OfficePoint} from './assets-catalog.ts';
import {officeObjectGeometry,startupRoomObjects as room,isRoomDecorationId,type OfficeLayout,type LayoutRect,type RoomDecorationId} from './office-layout.ts';
import {PETAL_DEPTH_MASKS,type PetalDepthMask} from './petal-depth.ts';
import {type PetalFloorObstacles,petalWalkRoute} from './map-navigation.ts';
import {PHOTO_BAKED_DEPTH,PHOTO_LAYOUT_REGISTRY,PHOTO_OBJECT,safePhotoLayout} from './photo-layout-contract.ts';
import {DEFAULT_OFFICE_FIXTURES,OFFICE_FIXTURES,fixtureAt,fixtureDelta,fixtureMoved,fixtureShift,fixtureSnap,
  isOfficeFixtureId,overlapsRect,safeOfficeFixturePlacements,shiftRect,withinRect,type OfficeFixtureId,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import {ARCHITECTURE_FLOOR,FIXTURE_FLOOR_CONTACTS,ROOM_DOOR_CLEAR} from './room-physical.ts';
import {displayVisible,DISPLAY_IDS,readDisplayInventory,DEFAULT_DISPLAY_INVENTORY,visibleDecorations,decorationKey,decorationsOnly,inventoryTreeAnchor,type DisplayInventory} from './display-inventory.ts';
import {photoOcclusionMasks} from './photo-studio-depth.ts';
import {decorationOcclusionMasks} from './office-decor-backdrop.ts';
export {PHOTO_LAYOUT_REGISTRY,safeOfficeFixturePlacements};

type Geometry=ReturnType<typeof officeObjectGeometry>;
export type PhotoOfficeFloorPlan=Readonly<{
  placement:OfficeLayout;
  fixtures:OfficeFixturePlacements;
  floor:PetalFloorObstacles;
  decorStock:DisplayInventory;treeAnchor:OfficePoint|null;
  masks:readonly PetalDepthMask[];
  photo:Readonly<{footprint:Geometry['footprint'];depth:Geometry['depth'];seats:readonly OfficePoint[];access:readonly OfficePoint[];card?:OfficePoint}>;
  visitorRoute:(from:OfficePoint,seat:0|1|2)=>ReturnType<typeof petalWalkRoute>;
}>;
const derived=new WeakMap<OfficeLayout,WeakMap<OfficeFixturePlacements,Map<string,PhotoOfficeFloorPlan|null>>>();
const filteredMasks=(f:OfficeFixturePlacements)=>PETAL_DEPTH_MASKS.filter(mask=>!(mask.length===4&&mask.every((n,i)=>n===PHOTO_BAKED_DEPTH[i]))&&
  !(fixtureMoved(f,'books')&&mask[0]===658&&mask[1]===257));
// These floor-contact boxes already described the separately rendered fixtures
// in the authored map. Offset just these, never architectural or desk boxes.
const DEFAULT_FEET=FIXTURE_FLOOR_CONTACTS;
const FIXED_CLEAR:readonly LayoutRect[]=[ROOM_DOOR_CLEAR];
const LIMIT:[number,number,number,number]=[39,108,1327,744];
const MAIN_ROUTE=[1290,630] as const;
const ARCHITECTURAL_FLOOR=ARCHITECTURE_FLOOR;
const floorArray=(photo:Geometry,fixture:OfficeFixturePlacements,stock:DisplayInventory):PetalFloorObstacles=>{
  return [...ARCHITECTURAL_FLOOR,...OFFICE_FIXTURES.flatMap(id=>{
    const offset=fixtureDelta(id,fixtureAt(fixture,id));
    return DEFAULT_FEET[id].map(r=>shiftRect(r,offset));
  }),...visibleDecorations(stock).map(d=>d.geometry.footprint),photo.footprint];
};
type VisibleDecor=ReturnType<typeof visibleDecorations>[number];
const atAuthoredHome=(d:VisibleDecor)=>d.at[0]===room[d.id].anchor[0]&&d.at[1]===room[d.id].anchor[1];
const historicalContact=(d:VisibleDecor)=>atAuthoredHome(d)?d.geometry.footprint:d.geometry.depth;
export function decorationBodies(plan:PhotoOfficeFloorPlan|null,skip?:RoomDecorationId,authoredDepth=false):LayoutRect[]{
 return plan?visibleDecorations(plan.decorStock,skip).map(d=>authoredDepth?historicalContact(d):d.geometry.depth):[];
}
export function floorWithoutDecoration(plan:PhotoOfficeFloorPlan,id:string):PetalFloorObstacles{
 const previous=visibleDecorations(plan.decorStock).find(d=>d.id===id)?.geometry.footprint;
 return previous?plan.floor.filter(r=>!r.every((n,i)=>n===previous[i])):plan.floor;
}
const cachedGeometry=(id:OfficeFixtureId,f:OfficeFixturePlacements)=>officeObjectGeometry(room[id],fixtureAt(f,id));
export const allFixtureBodies=(p:PhotoOfficeFloorPlan|null,skip?:OfficeFixtureId):LayoutRect[]=>p?OFFICE_FIXTURES.filter(id=>id!==skip).map(id=>cachedGeometry(id,p.fixtures).depth):[];
export const movedFixtureBodies=(p:PhotoOfficeFloorPlan|null,skip?:OfficeFixtureId):LayoutRect[]=>p?
  OFFICE_FIXTURES.filter(id=>id!==skip&&fixtureMoved(p.fixtures,id)).map(id=>cachedGeometry(id,p.fixtures).depth):[];
const inBounds=(b:LayoutRect)=>b[0]>=LIMIT[0]&&b[1]>=LIMIT[1]&&b[2]<=LIMIT[2]&&b[3]<=LIMIT[3];

function validFixtureFloor(photo:Geometry,f:OfficeFixturePlacements,floor:PetalFloorObstacles,stock:DisplayInventory):boolean{
  const photoAtDefault=photo.footprint[0]===room['photo-corner'].anchor[0]+room['photo-corner'].footprint[0]&&photo.footprint[1]===room['photo-corner'].anchor[1]+room['photo-corner'].footprint[1];
  const decor=visibleDecorations(stock),unchanged=decorationKey(stock)===decorationKey(DEFAULT_DISPLAY_INVENTORY);
  if(f===DEFAULT_OFFICE_FIXTURES&&photoAtDefault&&unchanged)return true;
  const placed=OFFICE_FIXTURES.map(id=>({id,geo:cachedGeometry(id,f),moved:fixtureMoved(f,id)}));
  if(!photoAtDefault&&(placed.some(o=>overlapsRect(o.geo.depth,photo.depth,1))||decor.some(d=>overlapsRect(historicalContact(d),photo.depth,1))||FIXED_CLEAR.some(r=>overlapsRect(photo.footprint,r))))return false;
  for(const d of decor){
    const home=room[d.id].anchor;if(d.at[0]===home[0]&&d.at[1]===home[1])continue;
    if(overlapsRect(d.geometry.depth,photo.depth,1)||placed.some(o=>overlapsRect(o.geo.depth,d.geometry.depth,1)))return false;
    if(d.id==='decor.tree'&&!d.geometry.access.some(p=>petalWalkRoute(MAIN_ROUTE,p,floor)))return false;
  }
  for(const {id,geo,moved} of placed){
    if(!moved)continue;
    if(!inBounds(geo.depth)||!inBounds(geo.footprint)||overlapsRect(geo.depth,photo.depth,1)||
      ARCHITECTURAL_FLOOR.some(r=>overlapsRect(geo.depth,r,1))||
      FIXED_CLEAR.some(r=>overlapsRect(geo.footprint,r))||decor.some(d=>overlapsRect(historicalContact(d),geo.depth,1))||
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

export function photoOfficeFloorPlan(raw:unknown,fixtures?:unknown,inventory?:unknown):PhotoOfficeFloorPlan|null{
  const placement=safePhotoLayout(raw);
  if(!placement)return null;
  const chosen=safeOfficeFixturePlacements(fixtures)??DEFAULT_OFFICE_FIXTURES;
  const stock=decorationsOnly(readDisplayInventory(inventory)??DEFAULT_DISPLAY_INVENTORY),key=decorationKey(stock);
  let variants=derived.get(placement);if(!variants){variants=new WeakMap();derived.set(placement,variants);}
  let byDecor=variants.get(chosen);if(!byDecor){byDecor=new Map();variants.set(chosen,byDecor);}
  if(byDecor.has(key))return byDecor.get(key)??null;
  const remember=(value:PhotoOfficeFloorPlan|null)=>{if(byDecor!.size>=24)byDecor!.delete(byDecor!.keys().next().value!);byDecor!.set(key,value);return value;};
  const geo=officeObjectGeometry(PHOTO_OBJECT,placement.positions['photo-corner']);
  const floor=Object.freeze(floorArray(geo,chosen,stock).map(box=>Object.freeze([...box] as const)));
  if(!validFixtureFloor(geo,chosen,floor,stock)){
    if(chosen===DEFAULT_OFFICE_FIXTURES)return remember(null);
    const fallback=photoOfficeFloorPlan(placement,DEFAULT_OFFICE_FIXTURES,stock);
    return remember(fallback);
  }
  const photo=Object.freeze({
    footprint:Object.freeze(geo.footprint),depth:Object.freeze(geo.depth),
    seats:Object.freeze(geo.seats.map(p=>Object.freeze(p))),access:Object.freeze(geo.access.map(p=>Object.freeze(p))),
    ...(geo.card?{card:Object.freeze(geo.card)}:{}),
  });
  const masks=Object.freeze([...filteredMasks(chosen),...OFFICE_FIXTURES.filter(id=>id!=='yoga'&&id!=='stretch'&&fixtureMoved(chosen,id))
    .map(id=>cachedGeometry(id,chosen).depth),...photoOcclusionMasks(placement.positions['photo-corner']),...decorationOcclusionMasks(stock)]
    .map(box=>Object.freeze([...box] as const)));
  const out:PhotoOfficeFloorPlan=Object.freeze({placement,fixtures:chosen,floor,masks,photo,decorStock:stock,treeAnchor:inventoryTreeAnchor(stock),visitorRoute(from,seat){
      const gate=photo.access[0],foot=photo.seats[seat];
      const approach=petalWalkRoute(from,gate,floor),into=petalWalkRoute(gate,foot,floor);
      return approach&&into?[...approach,...into.slice(1)]:null;
  }});
  return remember(out);
}

const inventoryFloors=new WeakMap<PhotoOfficeFloorPlan,Map<string,PhotoOfficeFloorPlan>>();
export function placedInventoryFeet(value:unknown,skip?:string):LayoutRect[]{
  const stock=readDisplayInventory(value);if(!stock)return [];
  return DISPLAY_IDS.flatMap(id=>!isRoomDecorationId(id)&&id!==skip&&displayVisible(stock,id)&&stock.positions[id]?
    [officeObjectGeometry(room[id],stock.positions[id]!).footprint]:[]);
}
export function withInventoryFloor(plan:PhotoOfficeFloorPlan|null,value:unknown):PhotoOfficeFloorPlan|null{
  if(!plan)return null;
  const stock=readDisplayInventory(value)??DEFAULT_DISPLAY_INVENTORY;
  if(decorationKey(plan.decorStock)!==decorationKey(stock))plan=photoOfficeFloorPlan(plan.placement,plan.fixtures,stock);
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
  const out=photoOfficeFloorPlan(plan.placement,after,plan.decorStock);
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
  if(officeInteractions)officeInteractions=Object.freeze({...officeInteractions,treeAnchor:floor.treeAnchor});
  const next=Object.freeze({...theme,...(officeInteractions?{officeInteractions}:{}),
    officeNavigation:Object.freeze({...theme.officeNavigation,floorObstacles:floor.floor})});
  cache.set(floor,next);return next;
}
