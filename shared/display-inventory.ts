import {startupRoomObjects,officeObjectGeometry,type LayoutPoint,type LayoutRect} from './office-layout.ts';
import {inventoryPropClear} from './office-prop-placement.ts';
export const DISPLAY_IDS=['token-board','version-board','movie.owner','movie.cinema','showcase-board','display-rack','whiteboard'] as const;
export type DisplayId=typeof DISPLAY_IDS[number];
export type DisplayInventory=Readonly<{schema:1;stowed:readonly DisplayId[];positions:Readonly<Partial<Record<DisplayId,LayoutPoint>>>}>;
const optional=['display-rack','whiteboard'] as const;
export const DEFAULT_DISPLAY_INVENTORY:DisplayInventory=Object.freeze({schema:1,stowed:Object.freeze([...optional]),positions:Object.freeze({})});
// An unsaved auto-placement may yield to an explicit restored legacy bay.
export const displayHasImplicitAnchor=(v:DisplayInventory,id:DisplayId)=>['showcase-board','display-rack','whiteboard'].includes(id)&&!v.positions[id];
export const isDisplayId=(v:unknown):v is DisplayId=>typeof v==='string'&&(DISPLAY_IDS as readonly string[]).includes(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validPoint=(v:unknown):v is LayoutPoint=>Array.isArray(v)&&v.length===2&&v.every(Number.isSafeInteger);
function prop(id:DisplayId){const d=startupRoomObjects[id];return {id,body:d.depth,foot:d.footprint};}
export function displayVisible(v:DisplayInventory|undefined|null,id:DisplayId){return !(v??DEFAULT_DISPLAY_INVENTORY).stowed.includes(id);}
export function displayAnchor(v:DisplayInventory|undefined|null,id:DisplayId,fallback:LayoutPoint=startupRoomObjects[id].anchor):LayoutPoint{return v?.positions[id]??fallback;}
export function displayObjectBody(v:DisplayInventory|undefined|null,id:DisplayId,fallback?:LayoutPoint):LayoutRect|null{
 return displayVisible(v,id)?officeObjectGeometry(startupRoomObjects[id],displayAnchor(v,id,fallback)).depth:null;
}
const legacyToken=[[514,730],[400,728],[285,728],[169,726],[76,724],[887,735],[270,161],[393,164],[499,164]] as const;
const legacyMovie=[[77,732],[156,732],[250,732],[323,732],[403,732],[477,732],[551,732]] as const;
const acceptedGrid=(id:DisplayId,p:LayoutPoint)=>p.every(n=>n%8===0)||p.every((n,i)=>n===startupRoomObjects[id].anchor[i])||
  (id==='token-board'?legacyToken:id==='movie.owner'||id==='movie.cinema'?legacyMovie:[]).some(q=>p.every((n,i)=>n===q[i]));
export function readDisplayInventory(raw:unknown):DisplayInventory|null{
 if(!record(raw)||Object.keys(raw).length!==3||raw.schema!==1||!Array.isArray(raw.stowed)||
   raw.stowed.length>DISPLAY_IDS.length||!raw.stowed.every(isDisplayId)||new Set(raw.stowed).size!==raw.stowed.length||!record(raw.positions)||
   Object.keys(raw.positions).length>DISPLAY_IDS.length)return null;
 const positions:Partial<Record<DisplayId,LayoutPoint>>={};
 for(const [id,p] of Object.entries(raw.positions)){
  if(!isDisplayId(id)||!validPoint(p)||!acceptedGrid(id,p)||!inventoryPropClear(prop(id),p))return null;
  positions[id]=[...p];
 }
 // Reject overlapping visible explicit anchors. Other legacy anchors are
 // checked by the editor together with the current floor plan at commit time.
 const rawStowed=raw.stowed as DisplayId[];
 const stowed=DISPLAY_IDS.filter(id=>rawStowed.includes(id));
 const occupied:LayoutRect[]=[];
 for(const id of DISPLAY_IDS){
  const p=positions[id];if(!p||stowed.includes(id))continue;
  if(!inventoryPropClear(prop(id),p,occupied))return null;
  occupied.push(officeObjectGeometry(startupRoomObjects[id],p).depth);
 }
 return {schema:1,stowed,positions};
}
export function storeDisplay(v:DisplayInventory,id:DisplayId,at?:LayoutPoint):DisplayInventory{
 if(!isDisplayId(id))return v;
 const keep=at&&validPoint(at)&&acceptedGrid(id,at)&&inventoryPropClear(prop(id),at)?{...v.positions,[id]:at}:v.positions;
 return {schema:1,stowed:DISPLAY_IDS.filter(k=>k===id||v.stowed.includes(k)),positions:keep};
}
export function placeDisplay(v:DisplayInventory,id:DisplayId,p:LayoutPoint,reserved:readonly LayoutRect[]):DisplayInventory|null{
 if(!isDisplayId(id)||!validPoint(p)||!acceptedGrid(id,p)||!inventoryPropClear(prop(id),p,reserved))return null;
 return readDisplayInventory({schema:1,stowed:v.stowed.filter(k=>k!==id),positions:{...v.positions,[id]:p}});
}
export function snapDisplayPoint(id:DisplayId,p:LayoutPoint,exact=false):LayoutPoint{
 return exact||p.every((n,i)=>n===startupRoomObjects[id].anchor[i])?p:[Math.round(p[0]/8)*8,Math.round(p[1]/8)*8];
}
/** Reuse the last position if possible, otherwise suggest a nearby legally
 * validated empty grid tile. No changes occur until a single accepted edit. */
export function findDisplayPlacement(v:DisplayInventory,id:DisplayId,preferred:LayoutPoint,reserved:readonly LayoutRect[]):DisplayInventory|null{
 const direct=placeDisplay(v,id,preferred,reserved);if(direct)return direct;
 // Historical home bays may not lie on the eight-pixel grid. The search
 // must start on the grid, while the direct check above preserves a legal old bay.
 const [x,y]=preferred.map(n=>Math.round(n/8)*8);
 for(let r=8;r<=240;r+=8)for(let dx=-r;dx<=r;dx+=8)for(const dy of dx===-r||dx===r?Array.from({length:r/4+1},(_,i)=>i*8-r):[-r,r]){
  const found=placeDisplay(v,id,[x+dx,y+dy],reserved);if(found)return found;
 }
 // The nearest old bay may be surrounded by moved boards. Search every
 // remaining legal tile in the room once, nearest first, instead of failing
 // when a valid empty place exists elsewhere. Bounded to ~11k points.
 const candidates:LayoutPoint[]=[];
 for(let yy=112;yy<=736;yy+=8)for(let xx=40;xx<=1336;xx+=8)
  if(Math.max(Math.abs(xx-x),Math.abs(yy-y))>240)candidates.push([xx,yy]);
 candidates.sort((a,b)=>Math.abs(a[0]-x)+Math.abs(a[1]-y)-Math.abs(b[0]-x)-Math.abs(b[1]-y));
 for(const candidate of candidates){const found=placeDisplay(v,id,candidate,reserved);if(found)return found;}
 return null;
}
