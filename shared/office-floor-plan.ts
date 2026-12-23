import type {ThemeConfig,OfficePoint} from './assets-catalog.ts';
import {officeObjectGeometry,type OfficeLayout} from './office-layout.ts';
import {PETAL_DEPTH_MASKS,type PetalDepthMask} from './petal-depth.ts';
import {type PetalFloorObstacles,petalWalkRoute} from './map-navigation.ts';
import {PHOTO_BAKED_DEPTH,PHOTO_FLOOR_FIXED,PHOTO_LAYOUT_REGISTRY,PHOTO_OBJECT,safePhotoLayout} from './photo-layout-contract.ts';
export {PHOTO_LAYOUT_REGISTRY};

type Geometry=ReturnType<typeof officeObjectGeometry>;
export type PhotoOfficeFloorPlan=Readonly<{
  placement:OfficeLayout;
  floor:PetalFloorObstacles;
  masks:readonly PetalDepthMask[];
  photo:Readonly<{footprint:Geometry['footprint'];depth:Geometry['depth'];seats:readonly OfficePoint[];access:readonly OfficePoint[];card?:OfficePoint}>;
  visitorRoute:(from:OfficePoint,seat:0|1|2)=>ReturnType<typeof petalWalkRoute>;
}>;
const derived=new WeakMap<OfficeLayout,PhotoOfficeFloorPlan>();
const filteredMasks=()=>PETAL_DEPTH_MASKS.filter(mask=>!mask.every((n,i)=>n===PHOTO_BAKED_DEPTH[i]));
export function photoOfficeFloorPlan(raw:unknown):PhotoOfficeFloorPlan|null{
  const placement=safePhotoLayout(raw);
  if(!placement)return null;
  const cached=derived.get(placement);if(cached)return cached;
  const geo=officeObjectGeometry(PHOTO_OBJECT,placement.positions['photo-corner']);
  const photo=Object.freeze({
    footprint:Object.freeze(geo.footprint),depth:Object.freeze(geo.depth),
    seats:Object.freeze(geo.seats.map(p=>Object.freeze(p))),access:Object.freeze(geo.access.map(p=>Object.freeze(p))),
    ...(geo.card?{card:Object.freeze(geo.card)}:{}),
  });
  const floor=Object.freeze([...PHOTO_FLOOR_FIXED,photo.footprint].map(box=>Object.freeze([...box] as const)));
  const masks=Object.freeze([...filteredMasks(),photo.depth].map(box=>Object.freeze([...box] as const)));
  const out:PhotoOfficeFloorPlan=Object.freeze({
    placement,floor,masks,photo,visitorRoute(from,seat){
      const gate=photo.access[0],foot=photo.seats[seat];
      const approach=petalWalkRoute(from,gate,floor),into=petalWalkRoute(gate,foot,floor);
      return approach&&into?[...approach,...into.slice(1)]:null;
    },
  });
  derived.set(placement,out);return out;
}
const themes=new WeakMap<ThemeConfig,WeakMap<PhotoOfficeFloorPlan,ThemeConfig>>();
export function officeThemeWithLayout(theme:ThemeConfig,floor:PhotoOfficeFloorPlan|null):ThemeConfig{
  if(theme.id!=='startup_office'||!theme.officeNavigation?.storageDivider||!floor)return theme;
  let cache=themes.get(theme);if(!cache){cache=new WeakMap();themes.set(theme,cache);}
  const ready=cache.get(floor);if(ready)return ready;
  const next=Object.freeze({...theme,officeNavigation:Object.freeze({...theme.officeNavigation,floorObstacles:floor.floor})});
  cache.set(floor,next);return next;
}
