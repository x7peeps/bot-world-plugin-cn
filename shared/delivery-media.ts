/** Exact inert, approved raster contract (no file, URL, image decoder,
 * executable markup, audio or original media). */
export const ARTIFACT_MEDIA_SOURCE='approved-deliverables-v3';
export const ARTIFACT_METADATA_MAX=56*1024;
export const ARTIFACT_MEDIA_MAX=720000;
// One exact bounded private IPC payload per part. 144KiB raw becomes
// 192KiB base64 plus a small envelope (<220KiB). A full video needs five
// serial requests rather than 15, preserving the real paint startup runway.
export const ARTIFACT_MEDIA_PART=147456;
export const ARTIFACT_VISIBLE_MS=5000;
// The local worker waits for bytes first. At most 3s of handoff/placement
// runway lets each actual visible renderer start its own real five seconds;
// revocation, expiry or a very late/unplaceable cue still clears safely.
export const ARTIFACT_MEDIA_WINDOW_MS=8000;
export const ARTIFACT_CAPTURE_ROUTE='/capture-artifact-media/';
export const ARTIFACT_PRODUCER_ROUTE='/artifact-media/';
export type ArtifactMediaId=string;
export type ArtifactMediaRef=Readonly<{id:ArtifactMediaId;codec:'rgb565-le-v1'|'rgb565-le-frames-v1';w:number;h:number;frameCount:number;fps:number;durationMs:number;bytes:number;sha256:string}>;
export type ArtifactMediaBytes=Readonly<{ref:ArtifactMediaRef;bytes:Uint8Array}>;
export const isArtifactMediaId=(x:unknown):x is ArtifactMediaId=>typeof x==='string'&&/^[a-f0-9]{32}$/u.test(x);
const obj=(v:unknown)=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function readArtifactMediaRef(v:unknown,kind?:unknown):ArtifactMediaRef|null{
 const r=obj(v);if(!r||Object.keys(r).length!==9||!isArtifactMediaId(r.id)||typeof r.sha256!=='string'||!/^[a-f0-9]{64}$/u.test(r.sha256))return null;
 const still=r.codec==='rgb565-le-v1'&&r.w===320&&r.h===180&&r.frameCount===1&&r.fps===0&&r.durationMs===0&&r.bytes===115200;
 const video=r.codec==='rgb565-le-frames-v1'&&r.w===160&&r.h===90&&typeof r.frameCount==='number'&&Number.isSafeInteger(r.frameCount)&&r.frameCount>=1&&r.frameCount<=25&&
   r.fps===5&&r.durationMs===r.frameCount*200&&r.bytes===r.frameCount*28800;
 if(!still&&!video||kind!==undefined&&(video?kind!=='video':kind!=='image'&&kind!=='file'))return null;
 return {id:r.id,codec:r.codec,w:r.w,h:r.h,frameCount:r.frameCount,fps:r.fps,durationMs:r.durationMs,bytes:r.bytes,sha256:r.sha256} as ArtifactMediaRef;
}
export const artifactMediaKey=(m:ArtifactMediaRef)=>JSON.stringify(m);
export function sameArtifactMedia(a:ArtifactMediaRef|undefined|null,b:ArtifactMediaRef|undefined|null){return !!a&&!!b&&artifactMediaKey(a)===artifactMediaKey(b);}
export function artifactFrameIndex(m:ArtifactMediaRef,elapsedMs:number,reduced=false){
 return reduced||m.codec==='rgb565-le-v1'?0:Math.max(0,Math.min(m.frameCount-1,Math.floor(Math.max(0,elapsedMs)/200)));
}
/** Exact bounded body. No redirects, content encoding, surplus bytes, URLs,
 * MIME sniffing, or unbounded arrayBuffer on a hostile loopback producer. */
export async function readArtifactMediaBody(response:Response,ref:ArtifactMediaRef,signal:AbortSignal,expectedUrl?:string):Promise<Uint8Array|null>{
 if(signal.aborted||!response.ok||response.status!==200||response.redirected||
   expectedUrl&&response.url&&response.url!==expectedUrl||response.headers.get('content-type')!=='application/octet-stream'||
   response.headers.get('content-encoding')!==null||
   response.headers.get('content-length')!==String(ref.bytes)||!response.body||ref.bytes>ARTIFACT_MEDIA_MAX)return null;
 const stream=response.body.getReader(),out=new Uint8Array(ref.bytes);let n=0;
 try{
  for(;;){const part=await stream.read();if(signal.aborted)return null;if(part.done)break;
   if(!part.value||n+part.value.length>out.length)return null;out.set(part.value,n);n+=part.value.length;}
  return n===out.length&&!signal.aborted?out:null;
 }catch{return null;}finally{void stream.cancel().catch(()=>{});stream.releaseLock();}
}
export function readArtifactPartRequest(raw:unknown):{id:string;part:number}|null{
 const r=obj(raw);return r&&Object.keys(r).length===2&&isArtifactMediaId(r.id)&&typeof r.part==='number'&&Number.isSafeInteger(r.part)&&r.part>=0&&r.part<Math.ceil(ARTIFACT_MEDIA_MAX/ARTIFACT_MEDIA_PART)?{id:r.id,part:r.part}:null;
}
export function artifactPartCount(ref:ArtifactMediaRef){return Math.ceil(ref.bytes/ARTIFACT_MEDIA_PART);}
export function artifactPartSize(ref:ArtifactMediaRef,part:number){return part>=0&&part<artifactPartCount(ref)?Math.min(ARTIFACT_MEDIA_PART,ref.bytes-part*ARTIFACT_MEDIA_PART):0;}

type DisplayCue=Readonly<{startsAt:number;until:number;key:string}>;
/** No download, registry arrival, off-screen placement or rejected frame
 * starts the visible timer. A cue can commit once and never replay. */
export class ArtifactDisplayClock{
 private key:string|null=null;
 private first:number|null=null;
 private cancelled=false;
 private id(cue:DisplayCue){return JSON.stringify([cue.startsAt,cue.until,cue.key]);}
 private see(cue:DisplayCue){
  const key=this.id(cue);
  if(key!==this.key){this.key=key;this.first=null;this.cancelled=false;}
 }
 clear(){if(this.key)this.cancelled=true;}
 effect(cue:DisplayCue,now:number,ready:boolean,reduced:boolean){
  this.see(cue);
  if(this.cancelled||!ready||now<cue.startsAt||now>=cue.until||
     this.first===null&&now+ARTIFACT_VISIBLE_MS>cue.until||
     this.first!==null&&now>=this.first+ARTIFACT_VISIBLE_MS)return null;
  if(reduced)return {rise:0,alpha:1};
  const p=this.elapsed(cue,now)/ARTIFACT_VISIBLE_MS;
  return {rise:18*p,alpha:Math.min(1,.35+p*14,Math.max(0,(1-p)/.42))};
 }
 painted(cue:DisplayCue,now:number){
  this.see(cue);
  if(!this.cancelled&&this.first===null&&now>=cue.startsAt&&now+ARTIFACT_VISIBLE_MS<=cue.until)this.first=now;
 }
 elapsed(cue:DisplayCue,now:number){return this.key===this.id(cue)&&this.first!==null?Math.max(0,now-this.first):0;}
}
