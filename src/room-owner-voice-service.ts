import {adjustAuthorizedVoiceWave,DEFAULT_VOICE_LEVEL,readVoiceLevel} from '../shared/live-voice-gain.ts';
import {randomUUID} from 'node:crypto';
import {isDaluWav} from '../shared/live-wav.ts';
import {ROOM_VOICE_MAX_BYTES,ROOM_VOICE_COOLDOWN_MS,OWNER_VOICE_CHUNK} from '../shared/room-owner-voice.ts';
import {safeCompanionSecret,OWNER_VOICE_SECRET} from '../shared/local-integration-settings.ts';
import {safeRoomAnswer} from '../shared/local-reaction-policy.ts';
import {LOCAL_REACTION_LINES} from '../shared/i18n-local-reactions.ts';
import {OWNER_VOICE_COPY} from '../shared/i18n-owner-voice.ts';
import type {OrcaWorkerApi} from 'orca/worker';

const OFFER_MS=9000,WAVE_MS=15000,HTTP_MS=20_000;
type Host=Pick<OrcaWorkerApi,'host'|'secrets'|'grantedCapabilities'>;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
export type OwnerVoiceKind='gift'|'answer'|'manual';
export type OwnerVoiceLine=Readonly<{kind:OwnerVoiceKind;text:string}>;
type Offer=OwnerVoiceLine&Readonly<{ticket:string;expiresAt:number}>;
export type OwnerVoiceCommand={op:'status'|'cancel'}|{op:'prepare';kind:'room';at:number}|{op:'prepare';kind:'manual';offAir:true}|
 {op:'commit';ticket:string;confirm:true}|{op:'part';handle:string;offset:number};
export type OwnerVoiceReply={status:'status';configured:boolean;canManual:boolean;canRoom:boolean}|{status:'prepared';offer:Offer}|
 {status:'wave';handle:string;size:number}|{status:'part';offset:number;data:string;done:boolean}|{status:'silent'};
const silent={status:'silent'} as const;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function obj(raw:unknown){return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;}
export function ownerVoiceEndpoint(raw:unknown):string|null{
 if(typeof raw!=='string'||raw.length>55)return null;
 const m=/^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})\/v1\/owner-voice$/u.exec(raw),port=Number(m?.[1]);
 return m&&m[0]===raw&&port>=1024&&port<=65535&&port!==18767?raw:null;
}
function isVoiceKind(raw:unknown):raw is OwnerVoiceKind{return raw==='gift'||raw==='answer'||raw==='manual';}
export function validOwnerVoiceLine(raw:unknown):OwnerVoiceLine|null{
 const row=obj(raw),text=safeRoomAnswer(row?.text),kind=row?.kind;
 if(!text||!isVoiceKind(kind))return null;
 if(kind==='gift'&&!Object.values(LOCAL_REACTION_LINES).some(l=>l.gift===text))return null;
 if(kind==='manual'&&!Object.values(OWNER_VOICE_COPY).some(l=>l.line===text))return null;
 return {kind,text};
}
export function readOwnerVoiceCommand(raw:unknown):OwnerVoiceCommand|null{
 const row=obj(raw);if(!row||!Object.hasOwn(row,'op'))return null;
 const fields=Object.keys(row).length;
 if(fields===1&&(row.op==='status'||row.op==='cancel'))return {op:row.op};
 if(row.op==='prepare'&&fields===3){
  if(row.kind==='room'&&typeof row.at==='number'&&Number.isSafeInteger(row.at)&&row.at>0)return {op:'prepare',kind:'room',at:row.at};
  if(row.kind==='manual'&&row.offAir===true)return {op:'prepare',kind:'manual',offAir:true};
 }
 if(row.op==='commit'&&fields===3&&row.confirm===true&&typeof row.ticket==='string'&&uuid.test(row.ticket))return {op:'commit',ticket:row.ticket,confirm:true};
 if(row.op==='part'&&fields===3&&typeof row.handle==='string'&&uuid.test(row.handle)&&typeof row.offset==='number'&&
    Number.isSafeInteger(row.offset)&&row.offset>=0&&row.offset<ROOM_VOICE_MAX_BYTES)return {op:'part',handle:row.handle,offset:row.offset};
 return null;
}
export async function readBoundedWave(r:Response,signal:AbortSignal):Promise<Uint8Array|null>{
 const length=r.headers.get('content-length');
 if(r.status!==200||!/^audio\/wav(?:;|$)/iu.test(r.headers.get('content-type')??'')||!r.body||signal.aborted||
    length!==null&&(!/^\d{1,6}$/u.test(length)||Number(length)>ROOM_VOICE_MAX_BYTES)){
  await r.body?.cancel().catch(()=>{});return null;
 }
 const reader=r.body.getReader();let n=0;
 const buffer=new Uint8Array(ROOM_VOICE_MAX_BYTES);
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   if(!value||signal.aborted||n+value.length>buffer.length)return null;
   buffer.set(value,n);n+=value.length;
  }
  if(signal.aborted||length!==null&&Number(length)!==n)return null;
  const wave=buffer.subarray(0,n);return isDaluWav(wave)?wave:null;
 }finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
}

/** One bounded wave slot tied to the requesting operator and exact consent.
 * The token/URL are never returned. Caller supplies the current host gates. */
export class RoomOwnerVoiceService{
 private endpoint:string|null=null;
 private level=DEFAULT_VOICE_LEVEL;
 private prepared:{owner:string;offer:Offer}|null=null;
 private downloading:{owner:string;cancel:AbortController}|null=null;
 private wave:{owner:string;kind:OwnerVoiceKind;handle:string;until:number;bytes:Uint8Array;next:number}|null=null;
 private expires:ReturnType<typeof setTimeout>|null=null;
 private last=-Infinity;
 constructor(private readonly host:Host,private readonly transport:Fetch=fetch,private readonly now:()=>number=Date.now){}
 get busy(){return !!this.downloading||!!this.wave||!!(this.prepared&&this.prepared.offer.expiresAt>this.now());}
 get configured(){return !!this.endpoint&&!!this.host.grantedCapabilities?.includes('secrets:own')&&
   this.host.host?.has('secrets.protection')&&this.host.host?.has('secrets.get');}
 configure(raw:unknown){
  const row=obj(raw),next=row?.ownerRoomVoiceEnabled===true?ownerVoiceEndpoint(row.ownerRoomVoiceUrl):null;
  const level=readVoiceLevel(row);
  if(next!==this.endpoint||level.gainDb!==this.level.gainDb||level.volumePercent!==this.level.volumePercent)this.cancel();this.endpoint=next;this.level=level;
 }
 private clearWave(){this.wave=null;if(this.expires!==null)clearTimeout(this.expires);this.expires=null;}
 cancel(owner?:string){
  if(!owner||this.prepared?.owner===owner)this.prepared=null;
  if(!owner||this.wave?.owner===owner)this.clearWave();
  if(!owner||this.downloading?.owner===owner)this.downloading?.cancel.abort();
 }
 prepare(owner:string,line:OwnerVoiceLine,allow:(kind:OwnerVoiceKind)=>boolean):OwnerVoiceReply{
  const now=this.now(),checked=validOwnerVoiceLine(line);
  if(!this.configured||this.level.volumePercent===0||!owner||!checked||!allow(checked.kind)||this.downloading||now-this.last<ROOM_VOICE_COOLDOWN_MS||
     this.prepared&&this.prepared.owner!==owner&&this.prepared.offer.expiresAt>now)return silent;
  this.clearWave();
  const offer={...checked,ticket:randomUUID(),expiresAt:now+OFFER_MS};this.prepared={owner,offer};
  return {status:'prepared',offer};
 }
 async commit(owner:string,ticket:string,signal:AbortSignal,allow:(kind:OwnerVoiceKind)=>boolean):Promise<OwnerVoiceReply>{
  const endpoint=this.endpoint,slot=this.prepared,now=this.now();
  if(!this.configured||!endpoint||!slot||slot.owner!==owner||slot.offer.ticket!==ticket||slot.offer.expiresAt<=now||
     this.downloading||now-this.last<ROOM_VOICE_COOLDOWN_MS||signal.aborted||!allow(slot.offer.kind))return silent;
  this.prepared=null;this.last=now;
  const cancel=new AbortController(),job={owner,cancel};this.downloading=job;
  const combined=AbortSignal.any([signal,cancel.signal,AbortSignal.timeout(HTTP_MS)]);
  const eligible=()=>!combined.aborted&&this.endpoint===endpoint&&allow(slot.offer.kind);
  try{
   const protection=await this.host.host.call('secrets.protection',undefined,{signal:combined});
   if(protection.status!=='os-keyring'||!eligible())return silent;
   const key=safeCompanionSecret(await this.host.secrets.get(OWNER_VOICE_SECRET));
   if(!key||!eligible())return silent;
   const response=await this.transport(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:combined,
     headers:{'X-Local-Token':key,'Idempotency-Key':randomUUID(),'Content-Type':'application/json','Accept':'audio/wav'},
     body:JSON.stringify({kind:slot.offer.kind,text:slot.offer.text,confirmedAtMs:now})});
   if(!eligible()||response.redirected||response.url&&response.url!==endpoint){await response.body?.cancel().catch(()=>{});return silent;}
   const engine=response.headers.get('X-Owner-Voice-Engine');
   if(engine!==null&&engine!=='dalu-8771'){await response.body?.cancel().catch(()=>{});return silent;}
   const raw=await readBoundedWave(response,combined);
   const bytes=raw&&eligible()?adjustAuthorizedVoiceWave(raw,this.level):null;
   if(!bytes||!eligible())return silent;
   this.last=Math.max(this.last,this.now()); // The cooldown also covers local playback after a slow synthesis.
   const handle=randomUUID();this.wave={owner,kind:slot.offer.kind,handle,until:this.now()+WAVE_MS,bytes,next:0};
   this.expires=setTimeout(()=>this.clearWave(),WAVE_MS);return {status:'wave',handle,size:bytes.length};
  }catch{return silent;}finally{if(this.downloading===job)this.downloading=null;}
 }
 part(owner:string,handle:string,offset:number,allow:(kind:OwnerVoiceKind)=>boolean):OwnerVoiceReply{
  const wave=this.wave;
  if(!wave||wave.owner!==owner||wave.handle!==handle||wave.next!==offset||!allow(wave.kind)||wave.until<=this.now())return silent;
  const end=Math.min(offset+OWNER_VOICE_CHUNK,wave.bytes.length),done=end===wave.bytes.length;
  const data=Buffer.from(wave.bytes.subarray(offset,end)).toString('base64');wave.next=end;if(done)this.clearWave();
  return {status:'part',offset,data,done};
 }
 dispose(){this.cancel();this.endpoint=null;}
}
