import type {OfficePoint} from './assets-catalog.ts';
import {PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear} from './map-navigation.ts';
import {CHRISTMAS_GIFT_SPOTS,CHRISTMAS_TREE} from './studio-christmas.ts';
import {startupRoomObjects as room,isRoomDecorationId} from './office-layout.ts';
import {ARCHITECTURE_FLOOR,ROOM_DOOR_CLEAR,SEASONAL_TREE_FOOT} from './room-physical.ts';

export type OfficePropRect=readonly [number,number,number,number];
type Prop=Readonly<{id:string;body:OfficePropRect;foot:OfficePropRect}>;
const assertGap=(a:OfficePropRect,b:OfficePropRect,pad=0)=>
  a[0]>=b[2]+pad||a[2]+pad<=b[0]||a[1]>=b[3]+pad||a[3]+pad<=b[1];
export const STATIC_OFFICE_PROPS={
  tokenBoard:{id:room['token-board'].id,body:room['token-board'].depth,foot:room['token-board'].footprint},
  versionBoard:{id:room['version-board'].id,body:room['version-board'].depth,foot:room['version-board'].footprint},
  'movie.owner':{id:room['movie.owner'].id,body:room['movie.owner'].depth,foot:room['movie.owner'].footprint},
  'movie.cinema':{id:room['movie.cinema'].id,body:room['movie.cinema'].depth,foot:room['movie.cinema'].footprint},
} as const satisfies Readonly<Record<string,Prop>>;
const shift=([x,y]:OfficePoint,[l,t,r,b]:OfficePropRect):OfficePropRect=>[l+x,t+y,r+x,b+y];
export const officePropBody=(prop:Prop,point:OfficePoint)=>shift(point,prop.body);
export const officePropFoot=(prop:Prop,point:OfficePoint)=>shift(point,prop.foot);

const PROTECTED_OFFICE_FLOOR:readonly OfficePropRect[]=[
 [32,178,1337,200],             // shared northern crosswalk beneath windows
 [611,196,651,699],            // north-south inner spine
 [897,179,937,703],            // outer spine
 [637,661,943,687],            // common south junction and assistant routes
 [1255,593,1338,728],          // doorway and welcome strip
 [943,642,1034,744],           // record player and space to place/work around it
 [1037,618,1246,742],          // sofa, owner and both visitor seats
 [920,187,1301,357],           // shared fitness approach & equipment
 [636,227,852,389],            // library side and shelving approach
 [704,605,839,722],            // Christmas tree/warm lights and full parcel footprint
 [968,738,1329,767],           // visual reservation for the approved caption HUD
];

export function officePropClear(prop:Prop,point:OfficePoint,reserved:readonly OfficePropRect[]=[]):boolean {
  const [x,y]=point;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<77||x>1290||y<155||y>738)return false;
  const body=officePropBody(prop,point),foot=officePropFoot(prop,point);
  if(body[0]<35||body[2]>1335||body[3]>744)return false;
  if(!petalFloorSegmentClear([foot[0],y],[foot[2],y])||!petalFloorSegmentClear([foot[0],foot[1]],[foot[2],foot[1]]))return false;
  if(PETAL_FLOOR_OBSTACLES.some(o=>!assertGap(body,o))||PROTECTED_OFFICE_FLOOR.some(o=>!assertGap(foot,o)))return false;
  if(!assertGap(body,[CHRISTMAS_TREE.x-42,CHRISTMAS_TREE.y-82,CHRISTMAS_TREE.x+47,CHRISTMAS_TREE.y+26]))return false;
  return CHRISTMAS_GIFT_SPOTS.every(p=>assertGap(body,[p.x-14,p.y-15,p.x+14,p.y+10]))&&
    reserved.every(other=>assertGap(body,other,4));
}

/** Modern drag/inventory validation. The historical token/movie bay codecs
 * still call officePropClear to read their old exact coordinates. Inventory
 * can use any actual empty floor: current movable bodies are passed by the
 * renderer, so the old footprint of something moved away is not a keepout. */
export function inventoryPropClear(prop:Prop,point:OfficePoint,reserved:readonly OfficePropRect[]=[]):boolean{
  const [x,y]=point;if(!Number.isFinite(x)||!Number.isFinite(y))return false;
  const body=officePropBody(prop,point),foot=officePropFoot(prop,point);
  if(body[0]<35||body[2]>1335||body[1]<35||body[3]>744||foot[0]<35||foot[2]>1335||foot[1]<108||foot[3]>744)return false;
  // The original perspective layers above a freestanding prop's own contact
  // (e.g. a table's plant before the counter) are legal only in its authored
  // home. Any new position checks the actual body against fixed structure.
  const authored=isRoomDecorationId(prop.id)&&room[prop.id].anchor[0]===x&&room[prop.id].anchor[1]===y;
  if(ARCHITECTURE_FLOOR.some(o=>!assertGap(authored?foot:body,o))||!assertGap(foot,ROOM_DOOR_CLEAR))return false;
  return reserved.every(other=>assertGap(authored?foot:body,other,authored?0:1));
}

const version=STATIC_OFFICE_PROPS.versionBoard,token=STATIC_OFFICE_PROPS.tokenBoard;
export const VERSION_BOARD_HOME=room['version-board'].anchor;
export const VERSION_BOARD_ALT=[400,728] as const;
export const VERSION_BOARD_GRID=8;
export const releaseBoardBody=(point:OfficePoint)=>officePropBody(version,point);
function versionClear(point:OfficePoint,tokenPoint?:OfficePoint,other:readonly OfficePropRect[]=[]){
  return releaseBoardBody(point)[1]>=108&&officePropClear(version,point,tokenPoint?[...other,officePropBody(token,tokenPoint)]:other);
}
const stock=(p:OfficePoint)=>[VERSION_BOARD_HOME,VERSION_BOARD_ALT].some(a=>a[0]===p[0]&&a[1]===p[1]);
export function exactVersionBoard(value:unknown,tokenPoint?:OfficePoint,other:readonly OfficePropRect[]=[]):OfficePoint|null {
  if(!Array.isArray(value)||value.length!==2||!value.every(Number.isSafeInteger))return null;
  const p:OfficePoint=[value[0],value[1]];
  if(!stock(p)&&p.some(n=>n%VERSION_BOARD_GRID!==0))return null;
  return versionClear(p,tokenPoint,other)?p:null;
}
export function snapVersionBoard([x,y]:OfficePoint,tokenPoint?:OfficePoint,other:readonly OfficePropRect[]=[]):OfficePoint|null {
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const p:OfficePoint=[Math.round(x/VERSION_BOARD_GRID)*VERSION_BOARD_GRID,Math.round(y/VERSION_BOARD_GRID)*VERSION_BOARD_GRID];
  return exactVersionBoard(p,tokenPoint,other);
}
export function releaseBoardPart([x,y]:OfficePoint,[px,py]:OfficePoint):'grab'|'reset'|null {
  const dx=px-x,dy=py-y;
  if(dx>=-53&&dx<=-35&&dy>=-61&&dy<=-41)return 'grab';
  if(dx>=34&&dx<=55&&dy>=-9&&dy<=5)return 'reset';
  return null;
}
