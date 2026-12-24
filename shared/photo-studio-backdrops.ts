/** Local pixel backdrops; no filenames, URLs, accounts, devices or camera feeds. */
export const PHOTO_STUDIO_SCENES=['sunset','garden','city','snow'] as const;
export const PHOTO_STUDIO_CUSTOM=['custom-1','custom-2','custom-3','custom-4'] as const;
export type PhotoStudioScene=typeof PHOTO_STUDIO_SCENES[number];
export type StudioCustomScene=typeof PHOTO_STUDIO_CUSTOM[number];
export type PhotoStudioRef=PhotoStudioScene|StudioCustomScene;
type Playlist=Readonly<{intervalSec?:number;playlist?:readonly PhotoStudioRef[]}>;
export type PhotoStudioSetting=Readonly<({mode:'auto'}|{mode:'fixed'|'paused';scene:PhotoStudioRef})&Playlist>;
export const DEFAULT_PHOTO_STUDIO:PhotoStudioSetting=Object.freeze({mode:'auto'});
export const PHOTO_STUDIO_ROTATE_MS=45_000;
export const PHOTO_STUDIO_FADE_MS=1400;
export const STUDIO_MIN_INTERVAL=10,STUDIO_MAX_INTERVAL=300;
export const STUDIO_PIXELS_W=60,STUDIO_PIXELS_H=30,STUDIO_PIXELS_BASE64=STUDIO_PIXELS_W*STUDIO_PIXELS_H*4/3;
export type StudioArtwork=Readonly<{approved:true;pixels:string}>;
export type StudioArt=Readonly<Partial<Record<StudioCustomScene,StudioArtwork>>>;

export const PHOTO_STUDIO_GEOMETRY=Object.freeze({
  backdrop:[16,26,124,80] as const,
  gallery:[137,18,196,61] as const,
  camera:[141,124,189,164] as const,
});
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function isPhotoStudioScene(v:unknown):v is PhotoStudioScene{
  return typeof v==='string'&&(PHOTO_STUDIO_SCENES as readonly string[]).includes(v);
}
export function isStudioCustomScene(v:unknown):v is StudioCustomScene{
  return typeof v==='string'&&(PHOTO_STUDIO_CUSTOM as readonly string[]).includes(v);
}
export const isPhotoStudioRef=(v:unknown):v is PhotoStudioRef=>isPhotoStudioScene(v)||isStudioCustomScene(v);
export const studioIntervalValid=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=STUDIO_MIN_INTERVAL&&v<=STUDIO_MAX_INTERVAL;
export function readPhotoStudioSetting(v:unknown):PhotoStudioSetting|null{
  const r=record(v);
  if(!r||!Object.hasOwn(r,'mode')||r.mode!=='auto'&&r.mode!=='fixed'&&r.mode!=='paused')return null;
  const auto=r.mode==='auto';
  if(Object.keys(r).some(k=>k!=='mode'&&k!=='intervalSec'&&k!=='playlist'&&(auto||k!=='scene')))return null;
  if(!auto&&!isPhotoStudioRef(r.scene))return null;
  if(Object.hasOwn(r,'intervalSec')&&!studioIntervalValid(r.intervalSec))return null;
  if(Object.hasOwn(r,'playlist')&&(!Array.isArray(r.playlist)||r.playlist.length<1||r.playlist.length>8||
    !r.playlist.every(isPhotoStudioRef)||new Set(r.playlist).size!==r.playlist.length))return null;
  const options={...(studioIntervalValid(r.intervalSec)?{intervalSec:r.intervalSec}:{}),
    ...(Array.isArray(r.playlist)?{playlist:[...r.playlist] as PhotoStudioRef[]}:{} )};
  return auto?{mode:'auto',...options}:{mode:r.mode as 'fixed'|'paused',scene:r.scene as PhotoStudioRef,...options};
}
export const studioPlaylist=(p:PhotoStudioSetting):readonly PhotoStudioRef[]=>p.playlist??PHOTO_STUDIO_SCENES;
export const studioInterval=(p:PhotoStudioSetting):number=>p.intervalSec??PHOTO_STUDIO_ROTATE_MS/1000;
export function readStudioArtwork(v:unknown):StudioArtwork|null{
  const r=record(v);
  return r&&Object.keys(r).length===2&&r.approved===true&&typeof r.pixels==='string'&&r.pixels.length===STUDIO_PIXELS_BASE64&&/^[A-Za-z0-9+/]+$/u.test(r.pixels)?{approved:true,pixels:r.pixels}:null;
}
export function readStudioArt(v:unknown,max=PHOTO_STUDIO_CUSTOM.length):StudioArt|undefined{
  const r=record(v),out:Partial<Record<StudioCustomScene,StudioArtwork>>={};
  if(r)for(const key of PHOTO_STUDIO_CUSTOM){
    if(Object.keys(out).length>=max||!Object.hasOwn(r,key))continue;
    const art=readStudioArtwork(r[key]);if(art)out[key]=art;
  }
  return Object.keys(out).length?out:undefined;
}
/** Normalize old/corrupt or deleted scene refs. No user image survives a missing approval. */
export function studioWithAvailable(raw:PhotoStudioSetting,art:StudioArt|undefined):PhotoStudioSetting{
  const available=(ref:PhotoStudioRef)=>isPhotoStudioScene(ref)||!!art?.[ref];
  const list=studioPlaylist(raw).filter(available);
  const {playlist:_ignored,...rest}=raw;
  const options={...(raw.intervalSec!==undefined?{intervalSec:raw.intervalSec}:{}),
    ...(raw.playlist&&list.length?{playlist:list}:{} )};
  if(rest.mode==='auto')return {mode:'auto',...options};
  return available(rest.scene)?{mode:rest.mode,scene:rest.scene,...options}:{mode:'auto',...options};
}
export type PhotoStudioFrame=Readonly<{
  scene:PhotoStudioRef;next?:PhotoStudioRef;mix:number;animating:boolean;nextWakeAt:number;
}>;
function timed(raw:unknown,now:number){
  const setting=readPhotoStudioSetting(raw)??DEFAULT_PHOTO_STUDIO;
  const list=studioPlaylist(setting),span=studioInterval(setting)*1000;
  const clock=Number.isFinite(now)&&now>=0&&now<=Number.MAX_SAFE_INTEGER-span?now:0;
  const slot=Math.floor(clock/span),display=slot%list.length,end=(slot+1)*span;
  return {setting,list,clock,display,end};
}
export function studioVisibleRefs(raw:unknown,now:number):readonly PhotoStudioRef[]{
  const {setting,list,display}=timed(raw,now);
  if(setting.mode!=='auto')return [setting.scene];
  return list.length===1?[list[0]]:[list[display],list[(display+1)%list.length]];
}
/** Local absolute time synchronizes every surface, including late join/reconnect. */
export function photoStudioFrame(raw:unknown,now:number,reduced:boolean):PhotoStudioFrame{
  const {setting,list,clock,display,end}=timed(raw,now);
  if(setting.mode!=='auto'||list.length===1)return {scene:setting.mode==='auto'?list[0]:setting.scene,mix:0,animating:false,nextWakeAt:Infinity};
  const scene=list[display],start=end-PHOTO_STUDIO_FADE_MS;
  if(reduced||clock<start)return {scene,mix:0,animating:false,nextWakeAt:reduced?end:start};
  const amount=Math.min(1,Math.max(0,(clock-start)/PHOTO_STUDIO_FADE_MS));
  return {scene,next:list[(display+1)%list.length],mix:amount*amount*(3-2*amount),animating:true,nextWakeAt:end};
}
export function freezePhotoStudio(raw:unknown,now:number):PhotoStudioSetting{
  const setting=readPhotoStudioSetting(raw)??DEFAULT_PHOTO_STUDIO,f=photoStudioFrame(setting,now,false);
  return {mode:'paused',scene:f.next&&f.mix>=.5?f.next:f.scene,...(setting.intervalSec!==undefined?{intervalSec:setting.intervalSec}:{}),...(setting.playlist?{playlist:setting.playlist}:{})};
}
export function studioStillContain(w:number,h:number):readonly [number,number,number,number]|null{
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>16_777_216)return null;
  const scale=Math.min(STUDIO_PIXELS_W/w,STUDIO_PIXELS_H/h),dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale));
  return [Math.floor((STUDIO_PIXELS_W-dw)/2),Math.floor((STUDIO_PIXELS_H-dh)/2),dw,dh];
}
export function encodeStudioPixels(rgba:Uint8ClampedArray):string|null{
  if(rgba.length!==STUDIO_PIXELS_W*STUDIO_PIXELS_H*4)return null;
  const out=new Uint8Array(STUDIO_PIXELS_W*STUDIO_PIXELS_H);
  for(let i=0,p=0;i<rgba.length;i+=4,p++)out[p]=(rgba[i]&0xe0)|((rgba[i+1]&0xe0)>>3)|(rgba[i+2]>>6);
  return btoa(String.fromCharCode(...out));
}
export function decodeStudioPixels(data:unknown):Uint8ClampedArray|null{
  if(typeof data!=='string'||data.length!==STUDIO_PIXELS_BASE64||!/^[A-Za-z0-9+/]+$/u.test(data))return null;
  const src=atob(data),rgba=new Uint8ClampedArray(src.length*4);
  for(let i=0,p=0;i<src.length;i++,p+=4){const b=src.charCodeAt(i);rgba[p]=Math.round((b>>5)*255/7);rgba[p+1]=Math.round(((b>>2)&7)*255/7);rgba[p+2]=(b&3)*85;rgba[p+3]=255;}
  return rgba;
}
