import type {OfficePoint} from './assets-catalog.ts';
import {boardBody} from './token-board.ts';
import {versionBoardBody} from './version-board.ts';
import {officePropBody,officePropClear,STATIC_OFFICE_PROPS,VERSION_BOARD_GRID,type OfficePropRect} from './office-prop-placement.ts';

/** Stable roles. A reset restores that role's authored base, not whichever
 * poster happens to be leftmost after the latest edit. */
export const MOVIE_BOARD_IDS=['movie.owner','movie.cinema'] as const;
export type MovieBoardId=typeof MOVIE_BOARD_IDS[number];
export type MovieBoardPlacements=Readonly<Partial<Record<MovieBoardId,OfficePoint>>>;
const DISPLAY_BAYS:readonly OfficePoint[]=[[77,732],[156,732],[250,732],[323,732],[403,732],[477,732],[551,732]];
const PAIR_CACHE=new Map<string,readonly OfficePoint[]>();
export function movieBillboardBody(point:OfficePoint){return officePropBody(STATIC_OFFICE_PROPS['movie.owner'],point);}

function exactMovieBoard(id:MovieBoardId,value:unknown,reserved:readonly OfficePropRect[]):OfficePoint|null{
  if(!Array.isArray(value)||value.length!==2||!value.every(Number.isSafeInteger))return null;
  const point:OfficePoint=[value[0],value[1]];
  const c=DISPLAY_BAYS.some(p=>p[0]===point[0]&&p[1]===point[1]);
  if(!c&&point.some(n=>n%VERSION_BOARD_GRID!==0))return null;
  return movieBillboardBody(point)[1]>=108&&officePropClear(STATIC_OFFICE_PROPS[id],point,reserved)?point:null;
}
function fixedBounds(token?:OfficePoint,version?:OfficePoint):OfficePropRect[]{
  return [...(token?[boardBody(token)]:[]),...(version?[versionBoardBody(version)]:[])];
}
export function safeMovieBoardPlacements(raw:unknown,token?:OfficePoint,version?:OfficePoint):MovieBoardPlacements|null{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const input=raw as Record<string,unknown>,out:Partial<Record<MovieBoardId,OfficePoint>>={},reserved=fixedBounds(token,version);
  for(const id of MOVIE_BOARD_IDS){
    const p=Object.hasOwn(input,id)?exactMovieBoard(id,input[id],reserved):null;
    if(p){out[id]=p;reserved.push(movieBillboardBody(p));}
  }
  return Object.keys(out).length?out:null;
}
export function snapMovieBoard(id:MovieBoardId,[x,y]:OfficePoint,token?:OfficePoint,version?:OfficePoint,pair:readonly OfficePoint[]=[],extra:readonly OfficePropRect[]=[]):OfficePoint|null{
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const point:OfficePoint=[Math.round(x/VERSION_BOARD_GRID)*VERSION_BOARD_GRID,Math.round(y/VERSION_BOARD_GRID)*VERSION_BOARD_GRID];
  const other=pair[1-MOVIE_BOARD_IDS.indexOf(id)];
  return exactMovieBoard(id,point,[...fixedBounds(token,version),...(other?[movieBillboardBody(other)]:[]),...extra]);
}

/** Committed roles always render in owner/cinema order. Unavailable stock
 * locations use alternate legal floor points without changing saved values. */
export function movieBillboardPositions(token?:OfficePoint,version?:OfficePoint,preferred?:MovieBoardPlacements|null):readonly OfficePoint[]{
  const savedKey=[token,version,preferred?.['movie.owner'],preferred?.['movie.cinema']].map(p=>p?p[0]+','+p[1]:'-').join(':');
  const found=PAIR_CACHE.get(savedKey);if(found)return found;
  const saved=safeMovieBoardPlacements(preferred,token,version),reserved=fixedBounds(token,version);
  const points=MOVIE_BOARD_IDS.map(id=>saved?.[id]??null);
  for(const p of points)if(p)reserved.push(movieBillboardBody(p));
  for(const [i,id] of MOVIE_BOARD_IDS.entries()){
    if(points[i])continue;
    const stock=[DISPLAY_BAYS[i],...DISPLAY_BAYS.slice(2),...DISPLAY_BAYS];
    const point=stock.find(p=>exactMovieBoard(id,p,reserved));
    if(point){points[i]=point;reserved.push(movieBillboardBody(point));}
  }
  const result=Object.freeze(points.every((p):p is OfficePoint=>p!==null)?points.map(p=>Object.freeze([...p] as const)):[]);
  if(PAIR_CACHE.size>=12)PAIR_CACHE.delete(PAIR_CACHE.keys().next().value!);
  PAIR_CACHE.set(savedKey,result);return result;
}
export function movieBoardPart([x,y]:OfficePoint,[px,py]:OfficePoint):'grab'|'reset'|null {
  const dx=px-x,dy=py-y;
  if(dx>=-27&&dx<=-13&&dy>=-77&&dy<=-59)return 'grab';
  if(dx>=14&&dx<=27&&dy>=-9&&dy<=4)return 'reset';
  return null;
}



/** Control ink owned by the ordinary editor, independent of the poster renderer. */
export function paintMovieBoardGrip(ctx:CanvasRenderingContext2D,point:OfficePoint,guide?:'valid'|'invalid'){
  ctx.save();ctx.translate(...point);
  ctx.fillStyle='#f1d29b';for(const x of [-23,-20])for(const y of [-75,-72])ctx.fillRect(x,y,1.8,1.8);
  ctx.fillStyle='#52382d';ctx.fillRect(14,-8,13,12);
  ctx.fillStyle='#deba88';ctx.fillRect(17,-5,7,1.5);ctx.fillRect(17,-5,1.5,6);ctx.fillRect(18,0,6,1.5);
  if(guide){ctx.strokeStyle=guide==='valid'?'#acd68d':'#ef8f85';ctx.lineWidth=1.5;ctx.strokeRect(-28,-78,56,82);}
  ctx.restore();
}
