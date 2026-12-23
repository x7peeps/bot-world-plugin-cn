import type {OfficePoint} from './assets-catalog.ts';
import {boardBody} from './token-board.ts';
import {versionBoardBody} from './version-board.ts';

const DISPLAY_BAYS:readonly OfficePoint[]=[[77,732],[156,732],[250,732],[323,732]];
type Box=readonly [number,number,number,number];
const hasGap=(a:Box,b:Box)=>a[2]+3<=b[0]||b[2]+3<=a[0]||a[3]+3<=b[1]||b[3]+3<=a[1];
export function movieBillboardBody([x,y]:OfficePoint){return [x-28,y-78,x+28,y+4] as const;}

/** The pair always yields to the Token and release boards; the authored pair is clear of main walk lanes. */
export function movieBillboardPositions(token?:OfficePoint,version?:OfficePoint):readonly OfficePoint[]{
  const reserved:Box[]=[];
  if(token)reserved.push(boardBody(token));
  if(version)reserved.push(versionBoardBody(version));
  const out:OfficePoint[]=[];
  for(const point of DISPLAY_BAYS){
    const candidate=movieBillboardBody(point);
    if(!reserved.every(r=>hasGap(r,candidate)))continue;
    reserved.push(candidate);out.push(point);
    if(out.length===2)break;
  }
  return out;
}
