import {deskActivity} from './office-breaks.ts';
import { clampDeskCoordinate,isSafeKey,type DeskCoordinate } from '../src/types.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';
import { deskPosition,type ThemeConfig } from './assets-catalog.ts';

import { petalFloorSegmentClear, PETAL_FLOOR_OBSTACLES,type PetalFloorObstacles } from './map-navigation.ts';
import { petalFacilityAt, PETAL_FACILITIES, type PetalFacility } from './petal-recreation.ts';

type Point=Readonly<DeskCoordinate>;

/** A visit never changes the persisted desk. Accept either the painted prop or its landing pad. */
export function petalFacilityDrop(theme:ThemeConfig, raw:Point):PetalFacility|null {
  const room = theme.officeInteractions;
  if (theme.id !== 'startup_office' || !room) return null;
  return petalFacilityAt(raw.x,raw.y,room) ?? PETAL_FACILITIES.find(kind => {
    const {foot,hostFoot} = room.spots[kind];
    return [foot,hostFoot].some(p => p && Math.hypot(raw.x-p[0],raw.y-p[1]) <= 22);
  }) ?? null;
}

/** Persistable coordinates occupy less space than the walkable floor. Project inside both. */
function freeFloor(raw:Point,floor:PetalFloorObstacles=PETAL_FLOOR_OBSTACLES):DeskCoordinate {
  const p = clampDeskCoordinate(raw);
  const safe = ({x,y}:Point) => petalFloorSegmentClear([x,y],[x,y],floor);
  if (safe(p)) return p;
  const candidates = floor.flatMap(([l,t,r,b]) =>
    [{x:l-6,y:p.y},{x:r+6,y:p.y},{x:p.x,y:t-6},{x:p.x,y:b+6}]);
  const distance = ({x,y}:Point) => Math.hypot(x-p.x,y-p.y);
  return candidates.map(clampDeskCoordinate).filter(safe).sort((a,b)=>distance(a)-distance(b))[0] ?? {x:909,y:320};
}

export type PetalSeat=Point&{slot:number;workerOffset:[number,number];facing:'left'|'right'};
export type PetalDeskBinding={position:Point;seat?:PetalSeat};
export const PETAL_SEAT_SNAP_RADIUS=20;

export function petalAuthoredSeats(theme:ThemeConfig):PetalSeat[]{
  if(theme.id!=='startup_office'||!theme.officeInteractions)return [];
  return theme.officeInteractions.screens.map((_,slot)=>{
    const [x,y,workerOffset]=deskPosition(theme,slot);
    return {slot,x,y,workerOffset,facing:theme.botDesks[slot]?.facing??'right'};
  });
}

function pickSeat(seats:readonly PetalSeat[],point:Point,radius=PETAL_SEAT_SNAP_RADIUS):PetalSeat|undefined {
  let best:PetalSeat|undefined,distance=radius;
  for(const seat of seats){
    const d=Math.hypot(seat.x-point.x,seat.y-point.y);
    if(d<=distance&&(d<distance||!best)){best=seat;distance=d;}
  }
  return best;
}

export function bindPetalDesks(theme:ThemeConfig,ids:readonly string[],
    custom:Readonly<Record<string,Point>>|undefined):Map<string,PetalDeskBinding>{
  const found=new Map<string,PetalDeskBinding>();
  const seats=petalAuthoredSeats(theme);
  if(!seats.length)return found;
  const reserved=new Set<number>();
  const alternatives:Array<{id:string;home:number;seat:PetalSeat}>=[];
  for(const [home,id] of ids.entries()){
    const record=custom&&isSafeKey(id)&&Object.hasOwn(custom,id)?custom[id]:undefined;
    const override=record&&Number.isFinite(record.x)&&Number.isFinite(record.y)?clampDeskCoordinate(record):undefined;
    if(!override){
      if(seats[home]) {found.set(id,{position:seats[home],seat:seats[home]});reserved.add(home);}
      else {
        const [x,y]=deskPosition(theme,home);
        found.set(id,{position:freeFloor({x,y},theme.officeNavigation?.floorObstacles)});
      }
      continue;
    }
    const near=pickSeat(seats,override);
    if(!near)found.set(id,{position:freeFloor(override,theme.officeNavigation?.floorObstacles)});
    else if(near.slot===home){found.set(id,{position:near,seat:near});reserved.add(home);}
    else alternatives.push({id,home,seat:near});
  }
  // Actual home occupants take precedence over a stale or competing override in the document.
  for(const request of alternatives){
    if(reserved.has(request.seat.slot))continue;
    found.set(request.id,{position:request.seat,seat:request.seat});reserved.add(request.seat.slot);
  }
  for(const {id,home} of alternatives){
    if(found.has(id))continue;
    const seat=seats[home]&&!reserved.has(home)?seats[home]:
      seats.find(seat=>!reserved.has(seat.slot));
    if(seat){found.set(id,{position:seat,seat});reserved.add(seat.slot);}
    else {
      // All authored seats are occupied. Legacy overlapping preferences must not claim a
      // physical screen; put this one in its non-authored overflow seat instead.
      const synthetic=Math.max(home,seats.length)+alternatives.findIndex(r=>r.id===id);
      const [x,y]=deskPosition(theme,synthetic);
      found.set(id,{position:freeFloor({x,y},theme.officeNavigation?.floorObstacles)});
    }
  }
  return found;
}

export type SeatExchange={id:string;at:DeskCoordinate;clearOverride:boolean};
export type DeskPlacement={at:DeskCoordinate;clearOverride:boolean;swap?:SeatExchange};

/** Only an away visitor can exchange chairs. Seated desk breaks still occupy their chair. */
export function resolvePetalDrop(theme:ThemeConfig,desks:ReadonlyMap<string,{slot:number;homeSlot?:number;screen?:unknown}>,
    botId:string,raw:Point,returnToSeat=false,pointer?:Point,visits:readonly OfficeBreakVisual[]=[]):DeskPlacement|null {
  const seats=petalAuthoredSeats(theme);
  const at=seats.length ? freeFloor(raw,theme.officeNavigation?.floorObstacles) : clampDeskCoordinate(raw);
  const current=desks.get(botId);
  const occupied=new Map<number,string>();
  for (const [id,d] of desks) if (id!==botId && d.screen) occupied.set(d.slot,id);
  let seat=(pointer && pickSeat(seats,pointer)) ?? pickSeat(seats,clampDeskCoordinate(raw)) ??
    (returnToSeat ? undefined : pickSeat(seats,at));
  let swap:SeatExchange|undefined;
  const occupant=seat && occupied.get(seat.slot);
  if (occupant && current?.screen && seats[current.slot] &&
      visits.some(v=>v.botId===occupant && !deskActivity(v.kind))) {
    const {x,y}=seats[current.slot];
    swap={id:occupant,at:{x,y},clearOverride:desks.get(occupant)?.homeSlot===current.slot};
  } else if (occupant) {
    seat=undefined;
    if(!returnToSeat)return null;
  }
  if (returnToSeat && seats.length && !seat) {
    // No document change for a stray drop. Repair old floor overrides if a chair is free.
    if (current?.screen) return null;
    seat=seats.find(s=>s.slot===current?.homeSlot && !occupied.has(s.slot)) ?? seats.find(s=>!occupied.has(s.slot));
    if (!seat) return null;
  }
  if(!seat)return {at,clearOverride:false};
  return {at:{x:seat.x,y:seat.y},clearOverride:(current?.homeSlot??current?.slot)===seat.slot,...(swap?{swap}:{})};
}

/** Commit both sides in one preference update, so no observer sees duplicate desk owners. */
export function deskPreferencesAfterDrop(current:Readonly<Record<string,DeskCoordinate>>,id:string,pos:DeskCoordinate,
    clearOverride:boolean,swap?:SeatExchange):Record<string,DeskCoordinate>{
  const next={...current};
  if(!isSafeKey(id) || (swap && (!isSafeKey(swap.id) || swap.id===id)))return next;
  function assign(key:string,at:DeskCoordinate,clear:boolean) {
    if(clear)delete next[key];
    else Object.defineProperty(next,key,{value:at,enumerable:true,writable:true,configurable:true});
  }
  assign(id,pos,clearOverride);
  if(swap)assign(swap.id,swap.at,swap.clearOverride);
  return next;
}
