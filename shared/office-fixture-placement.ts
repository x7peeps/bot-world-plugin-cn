import type {OfficePoint} from './assets-catalog.ts';
import {startupRoomObjects as room} from './office-layout.ts';
import type {LayoutRect} from './office-layout.ts';
import {officeObjectGeometry} from './office-layout.ts';

type Registry=typeof room;
export type OfficeFixtureId={[K in keyof Registry]:Registry[K]['type'] extends 'facility'? K : never}[keyof Registry];
export const OFFICE_FIXTURES=Object.keys(room).filter((id):id is OfficeFixtureId=>room[id as OfficeFixtureId]?.type==='facility');
export function isOfficeFixtureId(id:string):id is OfficeFixtureId{return (OFFICE_FIXTURES as readonly string[]).includes(id);}
export type OfficeFixturePlacements=Readonly<{schema:1;positions:Readonly<Partial<Record<OfficeFixtureId,OfficePoint>>>}>;
export const DEFAULT_OFFICE_FIXTURES:OfficeFixturePlacements=Object.freeze({schema:1,positions:Object.freeze({})});
const GRID=8;
export const fixtureShape=officeObjectGeometry;
export const fixtureAt=(setting:OfficeFixturePlacements,id:OfficeFixtureId):OfficePoint=>setting.positions[id]??room[id].anchor;
export const fixtureMoved=(setting:OfficeFixturePlacements,id:OfficeFixtureId)=>!!setting.positions[id];
export const fixtureDelta=(id:OfficeFixtureId,point:OfficePoint):OfficePoint=>[point[0]-room[id].anchor[0],point[1]-room[id].anchor[1]];
export const fixtureShift=([x,y]:OfficePoint,[dx,dy]:OfficePoint):OfficePoint=>[x+dx,y+dy];
export const shiftRect=([l,t,r,b]:LayoutRect,[dx,dy]:OfficePoint):LayoutRect=>[l+dx,t+dy,r+dx,b+dy];
export const fixtureSnap=(id:OfficeFixtureId,point:OfficePoint):OfficePoint=>{
  const [x,y]=room[id].anchor;
  return [x+Math.round((point[0]-x)/GRID)*GRID,y+Math.round((point[1]-y)/GRID)*GRID];
};
const bounded=(p:unknown):p is OfficePoint=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger)&&p[0]>=35&&p[0]<=1335&&p[1]>=108&&p[1]<=744;
const record=(r:unknown):r is Record<string,unknown>=>r!==null&&typeof r==='object'&&!Array.isArray(r);
const cache=new Map<string,OfficeFixturePlacements>();
/** Strict structural reader. A room floor plan additionally validates the
 * candidate against floor obstacles, seats, other objects and exits. */
export function safeOfficeFixturePlacements(input:unknown):OfficeFixturePlacements|null{
  if(!record(input)||input.schema!==1||!record(input.positions)||Object.keys(input).length!==2)return null;
  const keys=Object.keys(input.positions);
  if(keys.length>OFFICE_FIXTURES.length||keys.some(id=>!isOfficeFixtureId(id)))return null;
  const positions:Partial<Record<OfficeFixtureId,OfficePoint>>={};
  for(const id of OFFICE_FIXTURES){
    if(!Object.hasOwn(input.positions,id))continue;
    const value=input.positions[id];if(!bounded(value))return null;
    const snap=fixtureSnap(id,value);
    if(snap[0]!==value[0]||snap[1]!==value[1])return null;
    if(snap[0]===room[id].anchor[0]&&snap[1]===room[id].anchor[1])continue;
    positions[id]=Object.freeze(snap);
  }
  const key=JSON.stringify(positions);if(key==='{}')return DEFAULT_OFFICE_FIXTURES;
  const hit=cache.get(key);if(hit)return hit;
  const result=Object.freeze({schema:1 as const,positions:Object.freeze(positions)});
  if(cache.size>=24)cache.delete(cache.keys().next().value!);
  cache.set(key,result);return result;
}

export const overlapsRect=(a:LayoutRect,b:LayoutRect,pad=0)=>a[0]<b[2]+pad&&a[2]+pad>b[0]&&a[1]<b[3]+pad&&a[3]+pad>b[1];
export const withinRect=(a:LayoutRect,p:OfficePoint,pad=0)=>p[0]>=a[0]-pad&&p[0]<=a[2]+pad&&p[1]>=a[1]-pad&&p[1]<=a[3]+pad;
