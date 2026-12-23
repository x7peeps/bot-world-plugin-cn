import {isSafeLiveDisplayText} from './live-reply-policy.ts';
export const MOVIE_POSTER_STORE='bot-world:movie-posters:v1';
export const MOVIE_POSTER_VIEW_W=44,MOVIE_POSTER_VIEW_H=50;
export const MOVIE_POSTER_W=MOVIE_POSTER_VIEW_W*2,MOVIE_POSTER_H=MOVIE_POSTER_VIEW_H*2;
const PIXEL_BYTES=MOVIE_POSTER_W*MOVIE_POSTER_H*2;
export const MOVIE_POSTER_PACKED_LENGTH=Math.ceil(PIXEL_BYTES/3)*4;
export const MOVIE_POSTER_TITLE_MAX=24;
export const MOVIE_POSTER_SLOTS=['owner','cinema'] as const;
export type MoviePosterSlot=typeof MOVIE_POSTER_SLOTS[number];
export type MoviePosterFrame=Readonly<{approved:true;pixels:string}>;
export type ApprovedMoviePoster=MoviePosterFrame&Readonly<{title:string}>;
export type PublicMoviePosters=Readonly<Partial<Record<MoviePosterSlot,MoviePosterFrame|false>>>;
export type MoviePosterDisplay=Readonly<Partial<Record<MoviePosterSlot,ApprovedMoviePoster|false>>>;
type Slot=Readonly<{enabled:boolean;current:ApprovedMoviePoster|null;default:ApprovedMoviePoster|null}>;
export type MoviePosterStore=Readonly<{version:1;owner:Slot;cinema:Slot}>;
const record=(v:unknown)=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const isSlot=(v:unknown):v is MoviePosterSlot=>v==='owner'||v==='cinema';
const blank=():Slot=>({enabled:true,current:null,default:null});
export function posterTitle(v:unknown):v is string{
  return typeof v==='string'&&v===v.trim()&&!/[\\/]/u.test(v)&&(v===''||isSafeLiveDisplayText(v,MOVIE_POSTER_TITLE_MAX));
}
function readMoviePosterFrame(v:ReturnType<typeof record>):MoviePosterFrame|null{
  return v?.approved===true&&typeof v.pixels==='string'&&v.pixels.length===MOVIE_POSTER_PACKED_LENGTH&&/^[A-Za-z0-9+/]+=$/u.test(v.pixels)?
    {approved:true,pixels:v.pixels}:null;
}
export function readApprovedMoviePoster(input:unknown):ApprovedMoviePoster|null{
  const v=record(input),frame=readMoviePosterFrame(v);
  return frame&&posterTitle(v?.title)?{...frame,title:v.title}:null;
}
/** An approved map image contains artwork only, even when the old local store still has a title. */
export function readPublicMoviePosters(input:unknown):PublicMoviePosters|null{
  const v=record(input),out:Partial<Record<MoviePosterSlot,MoviePosterFrame|false>>={};
  for(const s of MOVIE_POSTER_SLOTS){
    if(v?.[s]===false){out[s]=false;continue;}
    const row=record(v?.[s]);
    if(row&&Object.hasOwn(row,'title')&&!posterTitle(row.title))continue;
    const frame=readMoviePosterFrame(row);
    if(frame)out[s]=frame;
  }
  return Object.keys(out).length?out:null;
}
export function readMoviePosterStore(input:unknown):MoviePosterStore{
  const row=record(input),out={version:1 as const,owner:blank(),cinema:blank()};
  if(row?.version!==1)return out;
  for(const s of MOVIE_POSTER_SLOTS){
    const v=record(row[s]);
    if(v)out[s]={enabled:v.enabled!==false,current:readApprovedMoviePoster(v.current),default:readApprovedMoviePoster(v.default)};
  }
  return out;
}
export function moviePosterDisplay(store:MoviePosterStore):MoviePosterDisplay|null{
  const out:Partial<Record<MoviePosterSlot,ApprovedMoviePoster|false>>={};
  for(const s of MOVIE_POSTER_SLOTS){const slot=store[s];if(!slot.enabled)out[s]=false;else if(slot.current)out[s]=slot.current;}
  return Object.keys(out).length?out:null;
}
export type MoviePosterCommand=Readonly<{op:'import';slot:MoviePosterSlot;poster:ApprovedMoviePoster;makeDefault:boolean}|{op:'rename';slot:MoviePosterSlot;title:string}|{op:'restore';slot:MoviePosterSlot}|{op:'clear';slot:MoviePosterSlot}|{op:'visibility';slot:MoviePosterSlot;enabled:boolean}>;
export function readMoviePosterCommand(input:unknown):MoviePosterCommand|null{
  const v=record(input);if(!v||!isSlot(v.slot))return null;
  const slot=v.slot;
  if(v.op==='import'&&Object.keys(v).length===4&&typeof v.makeDefault==='boolean'){
    const poster=readApprovedMoviePoster(v.poster);return poster?{op:'import',slot,poster,makeDefault:v.makeDefault}:null;
  }
  if(v.op==='rename'&&Object.keys(v).length===3&&posterTitle(v.title))return {op:'rename',slot,title:v.title};
  if((v.op==='restore'||v.op==='clear')&&Object.keys(v).length===2)return {op:v.op,slot};
  if(v.op==='visibility'&&Object.keys(v).length===3&&typeof v.enabled==='boolean')return {op:'visibility',slot,enabled:v.enabled};
  return null;
}
export function applyMoviePosterCommand(store:MoviePosterStore,cmd:MoviePosterCommand):MoviePosterStore{
  const before=store[cmd.slot];let next:Slot;
  if(cmd.op==='import')next={enabled:true,current:cmd.poster,default:cmd.makeDefault||!before.default?cmd.poster:before.default};
  else if(cmd.op==='rename')next=before.current?{...before,current:{...before.current,title:cmd.title}}:before;
  else if(cmd.op==='restore')next={...before,enabled:true,current:before.default};
  else if(cmd.op==='clear')next={...before,current:null,default:null};
  else next={...before,enabled:cmd.enabled};
  return {...store,[cmd.slot]:next};
}
/** Letterbox instead of stretching a poster. Pixel dimensions remain fixed in the wire format. */
export function moviePosterContain(w:number,h:number):readonly [number,number,number,number]|null{
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>16_777_216)return null;
  const scale=Math.min(MOVIE_POSTER_W/w,MOVIE_POSTER_H/h);
  const dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale));
  return [Math.floor((MOVIE_POSTER_W-dw)/2),Math.floor((MOVIE_POSTER_H-dh)/2),dw,dh];
}
export function encodeMoviePosterPixels(data:Uint8ClampedArray):string|null{
  if(data.length!==MOVIE_POSTER_W*MOVIE_POSTER_H*4)return null;
  const packed=new Uint8Array(PIXEL_BYTES);
  for(let i=0,p=0;i<data.length;i+=4,p+=2){
    const n=((data[i]>>3)<<11)|((data[i+1]>>2)<<5)|(data[i+2]>>3);
    packed[p]=n>>8;packed[p+1]=n&255;
  }
  return btoa(String.fromCharCode(...packed));
}
export function decodeMoviePosterPixels(pixels:string):Uint8ClampedArray{
  const out=new Uint8ClampedArray(MOVIE_POSTER_W*MOVIE_POSTER_H*4);
  const packed=atob(pixels);
  if(packed.length!==PIXEL_BYTES)return out;
  for(let p=0,o=0;p<packed.length&&o<out.length;p+=2,o+=4){
    const n=(packed.charCodeAt(p)<<8)|packed.charCodeAt(p+1);
    out[o]=Math.round(((n>>11)&31)*255/31);out[o+1]=Math.round(((n>>5)&63)*255/63);out[o+2]=Math.round((n&31)*255/31);out[o+3]=255;
  }
  return out;
}
