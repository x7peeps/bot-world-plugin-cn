import { clampDeskCoordinate,isSafeKey,type DeskCoordinate } from '../src/types.ts';
import { deskPosition,type ThemeConfig } from './assets-catalog.ts';

type Point=Readonly<DeskCoordinate>;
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
      continue;
    }
    const near=pickSeat(seats,override);
    if(!near)found.set(id,{position:override});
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
      found.set(id,{position:{x,y}});
    }
  }
  return found;
}

export type DeskPlacement={at:DeskCoordinate;clearOverride:boolean};

/** A pointer drop claims a vacant physical desk. An occupied chair never gets a second pet. */
export function resolvePetalDrop(theme:ThemeConfig,desks:ReadonlyMap<string,{slot:number;homeSlot?:number;screen?:unknown}>,
    botId:string,raw:Point):DeskPlacement|null {
  const at=clampDeskCoordinate(raw), seat=pickSeat(petalAuthoredSeats(theme),at);
  if(!seat)return {at,clearOverride:false};
  for(const [id,current] of desks){
    if(id!==botId&&current.screen&&current.slot===seat.slot)return null;
  }
  const current=desks.get(botId);
  return {at:{x:seat.x,y:seat.y},clearOverride:(current?.homeSlot??current?.slot)===seat.slot};
}

/** Reused by the editor and the real-pointer Canvas fixture; returning home is not a custom override. */
export function deskPreferencesAfterDrop(current:Readonly<Record<string,DeskCoordinate>>,id:string,pos:DeskCoordinate,
    clearOverride:boolean):Record<string,DeskCoordinate>{
  const next={...current};
  if(!isSafeKey(id))return next;
  if(clearOverride)delete next[id];
  else Object.defineProperty(next,id,{value:pos,enumerable:true,writable:true,configurable:true});
  return next;
}
