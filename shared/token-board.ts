import {TOKEN_BOARD_COPY} from './i18n-token-board.ts';
import type {OfficePoint} from './assets-catalog.ts';
import {startupRoomObjects as room} from './office-layout.ts';
import type {UiLocale} from '../src/types.ts';
import {officePropBody,officePropClear,officePropFoot,STATIC_OFFICE_PROPS,VERSION_BOARD_GRID} from './office-prop-placement.ts';

export const TOKEN_BOARD_WIDTH=87;
export const TOKEN_BOARD_HEIGHT=56;
export const TOKEN_BOARD_STORE='botWorld.tokenBoardPoint.v1';
export const TOKEN_BOARD_DEFAULT=room['token-board'].anchor;
export const TOKEN_BOARD_SNAP_PX=12;
type Rect=readonly [number,number,number,number];

/** Historical saved points still round-trip; other legal floor points snap to the common grid. */
const BAY_LAYOUT:readonly OfficePoint[]=[
 TOKEN_BOARD_DEFAULT,[514,730],[400,728],[285,728],[169,726],[76,724],
 [887,735],[270,161],[393,164],[499,164],
];
export const boardBody=(point:OfficePoint):Rect=>officePropBody(STATIC_OFFICE_PROPS.tokenBoard,point);
export const boardFoot=(point:OfficePoint):Rect=>officePropFoot(STATIC_OFFICE_PROPS.tokenBoard,point);
export function tokenBoardClear(point:OfficePoint):boolean{return officePropClear(STATIC_OFFICE_PROPS.tokenBoard,point);}
export const TOKEN_BOARD_BAYS:readonly OfficePoint[]=BAY_LAYOUT.filter(tokenBoardClear);
const object=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function snapTokenBoard([x,y]:OfficePoint):OfficePoint|null{
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<45||x>1335||y<108||y>744)return null;
 let best:OfficePoint|null=null,min=TOKEN_BOARD_SNAP_PX+1;
 for(const q of TOKEN_BOARD_BAYS){
  const d=Math.hypot(q[0]-x,q[1]-y);
  if(d<min&&d<=TOKEN_BOARD_SNAP_PX){min=d;best=q;}
 }
 return best??exactTokenBoard([Math.round(x/VERSION_BOARD_GRID)*VERSION_BOARD_GRID,Math.round(y/VERSION_BOARD_GRID)*VERSION_BOARD_GRID]);
}
/** Preserve legacy points, otherwise accept only exact, validated grid points. */
export function exactTokenBoard(raw:unknown):OfficePoint|null{
 if(!Array.isArray(raw)||raw.length!==2||!raw.every(Number.isSafeInteger))return null;
 const legacy=TOKEN_BOARD_BAYS.find(q=>raw[0]===q[0]&&raw[1]===q[1]);
 const point:OfficePoint=[raw[0],raw[1]];
 return legacy??(point.every(v=>v%VERSION_BOARD_GRID===0)&&tokenBoardClear(point)?point:null);
}
export function tokenBoardPoint(raw:unknown):OfficePoint{
 return exactTokenBoard(raw)??TOKEN_BOARD_DEFAULT;
}

export type UsageReadout=Readonly<{today:number;total:number;costUsd?:number;asOf:number;date?:string;through?:string;timezone?:string;
 rank?:number;rankPeriod?:'total';rankAsOf?:number;rankFetchedAt?:number;rankStale?:false}>;
/** On the separate capture wire only the anonymous display number accompanies the aggregates. */
export type TokenBoardDisplay=Readonly<{point:OfficePoint;readout?:UsageReadout;rank?:number}>;
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
export const USAGE_STALE_MS=10*60_000;
export const USAGE_RANK_STALE_MS=25*60_000;
export const USAGE_RANK_MAX_SNAPSHOT_AGE_MS=48*60*60_000;
export const MAX_DISPLAYED_USAGE_RANK=9_999_999;
export function safeUsageRankNumber(value:unknown):value is number{
 return integer(value)&&value>0&&value<=MAX_DISPLAYED_USAGE_RANK;
}
export function freshUsageRank(rank:unknown,period:unknown,asOf:unknown,fetchedAt:unknown,stale:unknown,now:number):
 Readonly<{rank:number;rankPeriod:'total';rankAsOf:number;rankFetchedAt?:number;rankStale:false}>|null{
 if(!safeUsageRankNumber(rank)||(period!=='total'&&period!=='all_time'&&period!=='all-time')||stale!==false||
  !integer(asOf)||asOf<=0||asOf>now||now-asOf>=USAGE_RANK_MAX_SNAPSHOT_AGE_MS)return null;
 if(fetchedAt!==undefined&&(!integer(fetchedAt)||fetchedAt<asOf||fetchedAt>now+5000||now-fetchedAt>=USAGE_RANK_STALE_MS))return null;
 return {rank,rankPeriod:'total',rankAsOf:asOf,rankStale:false,...(typeof fetchedAt==='number'?{rankFetchedAt:fetchedAt}:{})};
}
export const USAGE_VISIBILITY_LIMIT_MS=7*24*60*60_000;
const datePattern=/^\d{4}-\d{2}-\d{2}$/u;
const zonePattern=/^[A-Za-z_]+(?:\/[A-Za-z_+-]+)+$/u;
const dates=new Map<string,Intl.DateTimeFormat>();
const dayCache=new Map<string,{minute:number;date:string}>();
export function isoLocalDay(time:number,z:string):string|null{
 if(!Number.isFinite(time)||z.length>60||!zonePattern.test(z))return null;
 const minute=Math.floor(time/60_000),cached=dayCache.get(z);
 if(cached?.minute===minute)return cached.date;
 try{
  let f=dates.get(z);
  if(!f){
   f=new Intl.DateTimeFormat('en',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'});
   if(dates.size>=16)dates.clear();dates.set(z,f);
  }
  const p=f.formatToParts(time),by=(kind:string)=>p.find(x=>x.type===kind)?.value??'';
  const date=[by('year'),by('month'),by('day')].join('-');
  if(dayCache.size>=16)dayCache.clear();dayCache.set(z,{minute,date});return date;
 }catch{return null;}
}
export function isUsageDate(raw:unknown):raw is string{
 return typeof raw==='string'&&datePattern.test(raw)&&Number.isFinite(Date.parse(raw+'T00:00:00Z'))&&
  new Date(raw+'T00:00:00Z').toISOString().startsWith(raw);
}

export function safeUsageReadout(raw:unknown,now:number):UsageReadout|null{
 const v=object(raw);
 if(!v||!integer(v.today)||!integer(v.total)||v.total<v.today||!integer(v.asOf)||v.asOf>now+5000||
    v.asOf<now-USAGE_VISIBILITY_LIMIT_MS)return null;
 if(Object.hasOwn(v,'date')||Object.hasOwn(v,'through')||Object.hasOwn(v,'timezone')){
   if(!isUsageDate(v.date)||!isUsageDate(v.through)||v.through>v.date||typeof v.timezone!=='string'||
     isoLocalDay(now,v.timezone)!==v.date||isoLocalDay(v.asOf,v.timezone)!==v.date)return null;
 }
 return {today:v.today,total:v.total,asOf:v.asOf,
   ...(typeof v.date==='string'&&typeof v.through==='string'&&typeof v.timezone==='string'?{date:v.date,through:v.through,timezone:v.timezone}:{}),
   ...(typeof v.costUsd==='number'&&Number.isFinite(v.costUsd)&&v.costUsd>=0&&v.costUsd<=100_000_000?{costUsd:v.costUsd}:{}),
   ...(now-v.asOf<USAGE_STALE_MS?freshUsageRank(v.rank,v.rankPeriod,v.rankAsOf,v.rankFetchedAt,v.rankStale,now):null)};
}
export function tokenBoardDisplay(raw:unknown,now:number,captureWire=false):TokenBoardDisplay|null{
 const v=object(raw);if(!v)return null;
 const point=exactTokenBoard(v.point);if(!point)return null;
 const readout=safeUsageReadout(v.readout,now);
 return {point,...(readout?{readout}:{}),
  ...(readout&&captureWire&&now-readout.asOf<USAGE_STALE_MS&&safeUsageRankNumber(v.rank)?{rank:v.rank}:{})};
}
/** Backend validates period and timestamp; only the number travels in the
 * authenticated camera frame. The capture client clears it on transport loss. */
export function toCaptureTokenBoard(board:TokenBoardDisplay|undefined):TokenBoardDisplay|undefined{
 if(!board?.readout)return board;
 const {rank,rankPeriod:_period,rankAsOf:_asOf,rankFetchedAt:_fetched,rankStale:_stale,...readout}=board.readout;
 const projected=board.rank??rank;
 return {point:board.point,readout,...(projected!==undefined?{rank:projected}:{})};
}
export function compactTokens(value:number,locale:UiLocale):string{
 if(!integer(value))return '–';
 if(!value)return '0';
 const units=TOKEN_BOARD_COPY[locale].units;
 const bands:readonly [number,string][]=locale==='zh-CN'
  ? [[1e12,units.t],[1e8,units.hundredMillion],[1e4,units.myriad],[1e3,units.k]]
  : [[1e12,units.t],[1e9,units.b],[1e6,units.m],[1e3,units.k]];
 const index=bands.findIndex(b=>value>=b[0]);
 if(index<0)return String(value);
 const [unit,label]=bands[index];
 const scaled=Number((value/unit).toPrecision(3));
 // Promote a rounded value at a unit boundary (e.g. 999,900 -> 1M,
 // not 1000K). The sign stays short even just before the next unit.
 const larger=bands[index-1];
 return larger&&scaled>=larger[0]/unit
   ?Number((scaled*unit/larger[0]).toPrecision(3)).toString()+larger[1]
   :scaled.toString()+label;
}
export function tokenUsd(cost:number,locale:UiLocale):string{
 return 'US$'+new Intl.NumberFormat(locale,{maximumFractionDigits:2,notation:cost>=1000?'compact':'standard'}).format(cost);
}
