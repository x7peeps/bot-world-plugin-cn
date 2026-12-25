/** Explicit owner-approved local photo-album transfer. The capture wire contains
 * only a short-lived current marker, never source names, metadata or paths. */
export const STUDIO_ALBUM_INTERVAL_MS=5000;
export const STUDIO_ALBUM_FADE_MS=250;
export const STUDIO_ALBUM_MANIFEST_AGE_MS=600_000;
export const STUDIO_ALBUM_FRAME_LEASE_MS=30_000;
export const STUDIO_ALBUM_MAX_ENTRIES=1024;
export const STUDIO_ALBUM_MANIFEST_MAX=180*1024;
export const STUDIO_ALBUM_JPEG_MAX=48*1024;
export const STUDIO_ALBUM_SIDE_MAX=480;
const idPattern=/^[a-f0-9]{64}$/u,albumPattern=/^[a-f0-9]{32}$/u;
export const isStudioAlbumId=(v:unknown):v is string=>typeof v==='string'&&idPattern.test(v);
export const isStudioAlbumIdentity=(v:unknown):v is string=>typeof v==='string'&&albumPattern.test(v);
const rec=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const integer=(n:unknown,lo:number,hi:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const dimensions=(w:unknown,h:unknown)=>integer(w,2,STUDIO_ALBUM_SIDE_MAX)&&integer(h,1,STUDIO_ALBUM_SIDE_MAX-1)&&w>h;
const keys=(r:Record<string,unknown>,allowed:readonly string[])=>Object.keys(r).every(k=>allowed.includes(k));
export type StudioAlbumEntry=Readonly<{id:string;width:number;height:number;bytes:number}>;
export type StudioAlbumManifest=Readonly<{source:'owner-approved-photo-album-v1';approved:true;album:string;updatedAt:number;state:'ready'|'offline';entries:readonly StudioAlbumEntry[]}>;
export type StudioAlbumPreference=Readonly<{mode:'auto'|'paused'|'manual';pin?:{album:string;id:string}}>;
export type StudioAlbumMarker=Readonly<{kind:'ready'|'paused';approved:true;id:string;width:number;height:number;expiresAt:number}>;
export type StudioAlbumImage=StudioAlbumMarker&Readonly<{jpeg:string}>;
export type StudioAlbumView=StudioAlbumMarker|StudioAlbumImage|Readonly<{kind:'waiting'|'offline'}>;
export const DEFAULT_STUDIO_ALBUM_PREFERENCE:StudioAlbumPreference=Object.freeze({mode:'auto'});
export function readStudioAlbumPreference(v:unknown):StudioAlbumPreference|null{
  const r=rec(v);
  if(!r||!keys(r,['mode','pin'])||r.mode!=='auto'&&r.mode!=='paused'&&r.mode!=='manual')return null;
  if(!Object.hasOwn(r,'pin'))return {mode:r.mode};
  const p=rec(r.pin);
  if(r.mode!=='paused'||!p||Object.keys(p).length!==2||!isStudioAlbumIdentity(p.album)||!isStudioAlbumId(p.id))return null;
  return {mode:'paused',pin:{album:p.album,id:p.id}};
}
export function readStudioAlbumManifest(v:unknown,now:number):StudioAlbumManifest|null{
  const r=rec(v);
  if(!r||Object.keys(r).length!==6||r.source!=='owner-approved-photo-album-v1'||r.approved!==true||!isStudioAlbumIdentity(r.album)||
    !integer(now,0,Number.MAX_SAFE_INTEGER-STUDIO_ALBUM_FRAME_LEASE_MS)||!integer(r.updatedAt,Math.max(0,now-STUDIO_ALBUM_MANIFEST_AGE_MS),now+2000)||
    r.state!=='ready'&&r.state!=='offline'||!Array.isArray(r.entries)||r.entries.length>STUDIO_ALBUM_MAX_ENTRIES||
    r.state==='offline'&&r.entries.length)return null;
  const entries:StudioAlbumEntry[]=[],ids=new Set<string>();
  for(const value of r.entries){
    const e=rec(value);
    if(!e||Object.keys(e).length!==4||!isStudioAlbumId(e.id)||ids.has(e.id)||!dimensions(e.width,e.height)||!integer(e.bytes,32,STUDIO_ALBUM_JPEG_MAX))return null;
    ids.add(e.id);entries.push({id:e.id,width:e.width as number,height:e.height as number,bytes:e.bytes});
  }
  return {source:'owner-approved-photo-album-v1',approved:true,album:r.album,updatedAt:r.updatedAt,state:r.state,entries};
}

/** Accept only small complete 8-bit JPEGs, stripping none at the consumer.
 * Producer must remove EXIF/GPS/XMP/comments/embedded thumbs first. The only
 * APP segment allowed is the fixed, thumbnail-free JFIF header. */
export function studioJpegSize(data:Uint8Array):readonly [number,number]|null{
  if(data.length<32||data.length>STUDIO_ALBUM_JPEG_MAX||data[0]!==0xff||data[1]!==0xd8)return null;
  let pos=2,scanning=false,scanCount=0,segments=0,size:readonly [number,number]|null=null;
  while(pos<data.length&&segments<512){
    if(scanning){
      while(pos<data.length&&data[pos]!==0xff)pos++;
      if(pos===data.length)return null;
      const start=pos;while(pos<data.length&&data[pos]===0xff)pos++;
      if(pos===data.length)return null;
      const mark=data[pos];
      if(mark===0||mark>=0xd0&&mark<=0xd7){pos++;continue;}
      pos=start;scanning=false;
    }
    if(data[pos++]!==0xff)return null;
    while(pos<data.length&&data[pos]===0xff)pos++;
    const mark=data[pos++];segments++;
    if(mark===0xd9)return size&&scanCount>0&&pos===data.length?size:null;
    if(![0xc0,0xc2,0xc4,0xdb,0xdd,0xda,0xe0].includes(mark)||pos+2>data.length)return null;
    const len=data[pos]*256+data[pos+1],start=pos+2,end=pos+len;
    if(len<2||end>data.length)return null;
    if(mark===0xe0){
      if(len!==16||data[start]!==0x4a||data[start+1]!==0x46||data[start+2]!==0x49||data[start+3]!==0x46||data[start+4]!==0||
        data[end-2]!==0||data[end-1]!==0)return null;
    }
    if(mark===0xc0||mark===0xc2){
      if(size||len<11||data[start]!==8)return null;
      const h=data[start+1]*256+data[start+2],w=data[start+3]*256+data[start+4],n=data[start+5];
      if(!dimensions(w,h)||n!==1&&n!==3||len!==8+3*n)return null;
      size=[w,h];
    }
    if(mark===0xda){if(!size||len<6||++scanCount>32)return null;scanning=true;}
    pos=end;
  }
  return null;
}
export function decodeStudioAlbumJpeg(jpeg:unknown):Uint8Array|null{
  if(typeof jpeg!=='string'||jpeg.length<40||jpeg.length>Math.ceil(STUDIO_ALBUM_JPEG_MAX/3)*4||jpeg.length%4!==0||
    !/^[A-Za-z0-9+/]+={0,2}$/u.test(jpeg))return null;
  try{
    const decoded=atob(jpeg);if(decoded.length>STUDIO_ALBUM_JPEG_MAX||btoa(decoded)!==jpeg)return null;
    const bytes=Uint8Array.from(decoded,ch=>ch.charCodeAt(0));return studioJpegSize(bytes)?bytes:null;
  }catch{return null;}
}
export function encodeStudioAlbumJpeg(bytes:Uint8Array):string|null{
  if(!studioJpegSize(bytes))return null;
  let result='';for(const b of bytes)result+=String.fromCharCode(b);
  return btoa(result);
}
export function readStudioAlbumView(raw:unknown,now=Date.now()):StudioAlbumView|null{
  const r=rec(raw);
  if(!r)return null;
  if(r.kind==='waiting'||r.kind==='offline')return Object.keys(r).length===1?{kind:r.kind}:null;
  if(r.kind!=='ready'&&r.kind!=='paused'||r.approved!==true||!keys(r,['kind','approved','id','width','height','expiresAt','jpeg'])||
    !isStudioAlbumId(r.id)||!dimensions(r.width,r.height)||!integer(now,0,Number.MAX_SAFE_INTEGER-STUDIO_ALBUM_FRAME_LEASE_MS)||
    !integer(r.expiresAt,now+1,now+STUDIO_ALBUM_FRAME_LEASE_MS))return null;
  const frame:StudioAlbumMarker={kind:r.kind,approved:true,id:r.id,width:r.width as number,height:r.height as number,expiresAt:r.expiresAt};
  if(!Object.hasOwn(r,'jpeg'))return frame;
  const bytes=decodeStudioAlbumJpeg(r.jpeg),size=bytes?studioJpegSize(bytes):null;
  return size&&size[0]===frame.width&&size[1]===frame.height?{...frame,jpeg:r.jpeg as string}:null;
}
export function hasStudioAlbumImage(v:StudioAlbumView|null|undefined):v is StudioAlbumImage{
  return !!v&&(v.kind==='ready'||v.kind==='paused')&&'jpeg'in v;
}
export function studioAlbumMarker(raw:unknown,now=Date.now()):StudioAlbumView|null{
  const v=readStudioAlbumView(raw,now);
  if(!hasStudioAlbumImage(v))return v;
  const {jpeg:_privateBytes,...marker}=v;return marker;
}
/** Private operator RPC can request only its currently advertised image
 * digest. No path, list, general file access or previous-image capability. */
export function privateStudioAlbumFrame(input:unknown,current:unknown,now=Date.now()):StudioAlbumImage|null{
 const r=rec(input);if(!r||Object.keys(r).length!==1||!isStudioAlbumId(r.id))return null;
 const view=readStudioAlbumView(current,now);
 return hasStudioAlbumImage(view)&&view.id===r.id?view:null;
}
export function studioAlbumContain(w:number,h:number,boxW:number,boxH:number):readonly [number,number,number,number]|null{
  if([w,h,boxW,boxH].some(x=>!Number.isFinite(x)||x<=0))return null;
  const dw=w/h>=boxW/boxH?boxW:boxH*w/h,dh=w/h>=boxW/boxH?boxW*h/w:boxH;
  return [(boxW-dw)/2,(boxH-dh)/2,dw,dh];
}
/** Owner-approved album pictures cover the existing clipped LED face,
 * centered with an equal-aspect crop instead of an artificial stretch. */
export function studioAlbumCover(w:number,h:number,boxW:number,boxH:number):readonly [number,number,number,number]|null{
  if([w,h,boxW,boxH].some(x=>!Number.isFinite(x)||x<=0))return null;
  const dw=w/h>=boxW/boxH?boxH*w/h:boxW,dh=w/h>=boxW/boxH?boxH:boxW*h/w;
  return [(boxW-dw)/2,(boxH-dh)/2,dw,dh];
}
/** Real photos are visited in a shuffled cycle, with no repeated neighbor even
 * across cycles or a changed manifest. An album of one may remain fixed. */
export class StudioAlbumShuffle{
  private queue:string[]=[];
  private key='';
  constructor(private readonly random:()=>number=Math.random){}
  reset(){this.queue=[];this.key='';}
  take(ids:readonly string[],previous:string|null):string|null{
    const available=[...new Set(ids)];
    if(!available.length){this.reset();return null;}
    const key=[...available].sort().join(':');
    if(this.key!==key||!this.queue.length){
      this.key=key;const next=[...available];
      for(let i=next.length-1;i>0;i--){const r=this.random(),j=Math.floor((Number.isFinite(r)?Math.max(0,Math.min(0.999999999,r)):0)*(i+1));[next[i],next[j]]=[next[j],next[i]];}
      this.queue=next;
    }
    if(this.queue[0]===previous&&available.length>1){
      const j=this.queue.findIndex(x=>x!==previous);
      if(j>0)[this.queue[0],this.queue[j]]=[this.queue[j],this.queue[0]];
      else {this.queue=[];return this.take(ids,previous);}
    }
    return this.queue.shift()??null;
  }
}
