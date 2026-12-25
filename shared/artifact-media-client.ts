import {ARTIFACT_CAPTURE_ROUTE,ARTIFACT_MEDIA_PART,artifactPartCount,artifactPartSize,artifactMediaKey,readArtifactMediaBody,sameArtifactMedia,
 type ArtifactMediaRef,type ArtifactMediaBytes} from './delivery-media.ts';
import type {PreviewVisual} from './delivery-preview.ts';

export type ArtifactMediaReader=(ref:ArtifactMediaRef,signal:AbortSignal)=>Promise<Uint8Array|null>;
type PartReader=(id:string,part:number)=>Promise<unknown>;
const record=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
/** Private Orca IPC cannot carry a whole video. Read only exact, bounded
 * current-cue pieces, one at a time; the whole body is verified before paint. */
export async function readPrivateArtifactMedia(ref:ArtifactMediaRef,request:PartReader,signal:AbortSignal,maxParallel:1|2=1):Promise<Uint8Array|null>{
 const parts=artifactPartCount(ref),out=new Uint8Array(ref.bytes),width=maxParallel===2?2:1;
 const readPart=async(part:number):Promise<string|null>=>{
  if(signal.aborted)return null;
  const r=record(await request(ref.id,part)),size=artifactPartSize(ref,part);
  if(signal.aborted||!r||Object.keys(r).length!==5||r.id!==ref.id||r.sha256!==ref.sha256||r.part!==part||r.parts!==parts||
    typeof r.data!=='string'||r.data.length!==Math.ceil(size/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/u.test(r.data))return null;
  const decoded=atob(r.data);return decoded.length===size&&btoa(decoded)===r.data?decoded:null;
 };
 try{
  // Only the foreground trusted operator opts into two parts of the same
  // approved body. Await the entire bounded group before asking for another.
  for(let start=0;start<parts;start+=width){
   if(signal.aborted)return null;
   const decoded=await Promise.all(Array.from({length:Math.min(width,parts-start)},(_,i)=>readPart(start+i)));
   if(signal.aborted||decoded.some(v=>v===null))return null;
   for(let index=0;index<decoded.length;index++){
    const value=decoded[index]!;for(let i=0;i<value.length;i++)out[(start+index)*ARTIFACT_MEDIA_PART+i]=value.charCodeAt(i);
   }
  }
  return signal.aborted?null:out;
 }catch{return null;}
}
/** Capture sends the same existing bearer to the fixed same-origin path.
 * It never passes a producer address, filename, credentials in a URL or
 * requests other IDs than the current scene's validated opaque reference. */
export async function readCaptureArtifactMedia(ref:ArtifactMediaRef,key:string,signal:AbortSignal,fetcher:typeof fetch=globalThis.fetch.bind(globalThis)):Promise<Uint8Array|null>{
 if(!/^[a-f0-9]{48}$/u.test(key)||signal.aborted)return null;
 try{
  const path=ARTIFACT_CAPTURE_ROUTE+ref.id;
  const response=await fetcher(path,{method:'GET',headers:{Authorization:'Bearer '+key,Accept:'application/octet-stream'},redirect:'error',credentials:'same-origin',cache:'no-store',signal});
  return await readArtifactMediaBody(response,ref,signal,typeof location!=='undefined'?new URL(path,location.href).href:undefined);
 }catch{return null;}
}
async function exactDigest(bytes:Uint8Array,ref:ArtifactMediaRef){
 if(bytes.length!==ref.bytes||!globalThis.crypto?.subtle)return false;
 try{
  const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new Uint8Array(bytes)));
  return Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===ref.sha256;
 }catch{return false;}
}
/** One current visible group and one request at a time. There is no disk,
 * file enumeration, replay, media element, audio or new permission. */
export class ArtifactMediaClient{
 private key:string|null=null;
 private until=0;
 private ready=false;
 private token:AbortController|null=null;
 private frames=new Map<string,ArtifactMediaBytes>();
 constructor(private readonly read:ArtifactMediaReader|undefined,private readonly changed:()=>void,private readonly clock=Date.now){}
 clear(){this.token?.abort();this.token=null;this.key=null;this.until=0;this.ready=false;this.frames.clear();}
 observe(cue:PreviewVisual|null):boolean{
  const now=this.clock();
  if(cue?.format!=='media-v3'||cue.until<=now){if(this.key)this.clear();return false;}
  const refs=cue.cards?.flatMap(c=>c.media?[c.media]:[])??[];
  const key=JSON.stringify([cue.startsAt,cue.until,refs.map(artifactMediaKey)]);
  if(this.key===key)return this.ready;
  this.clear();this.key=key;this.until=cue.until;
  if(!refs.length||!this.read){this.ready=true;return true;}
  const control=new AbortController();this.token=control;
  const signal=AbortSignal.any([control.signal,AbortSignal.timeout(Math.max(1,Math.min(2600,cue.until-now)))]);
  void this.load(refs,control,signal);
  return false;
 }
 private async load(refs:readonly ArtifactMediaRef[],control:AbortController,signal:AbortSignal){
  const allowed=()=>this.token===control&&!control.signal.aborted&&this.clock()<this.until;
  for(const ref of refs){
   if(!allowed()||signal.aborted)break;
   try{
    const bytes=await this.read!(ref,signal);
    if(!allowed())return;
    if(bytes&&!signal.aborted&&await exactDigest(bytes,ref)&&allowed()&&!signal.aborted)this.frames.set(ref.id,{ref,bytes});
   }catch{}
  }
  if(!allowed())return;
  this.token=null;this.ready=true;this.changed();
 }
 bytesFor(ref:ArtifactMediaRef|undefined):ArtifactMediaBytes|null{
  if(!ref||this.clock()>=this.until||!this.ready)return null;
  const value=this.frames.get(ref.id);
  return value&&sameArtifactMedia(ref,value.ref)?value:null;
 }
}
