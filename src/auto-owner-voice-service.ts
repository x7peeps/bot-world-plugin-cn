import {randomUUID,createHash} from 'node:crypto';
import type {OrcaWorkerApi} from 'orca/worker';
import {OWNER_VOICE_SECRET,safeCompanionSecret} from '../shared/local-integration-settings.ts';
import {AUTO_VOICE_ID,AUTO_VOICE_SESSION_TTL_SEC,autoVoiceScope,checkAutoVoiceLine,type AutoVoiceKind,type AutoVoiceLine} from '../shared/auto-owner-voice.ts';
import {OWNER_VOICE_CHUNK,ROOM_VOICE_COOLDOWN_MS,ROOM_VOICE_MAX_BYTES} from '../shared/room-owner-voice.ts';
import {readBoundedWave} from './room-owner-voice-service.ts';
import {adjustAuthorizedVoiceWave,DEFAULT_VOICE_LEVEL,readVoiceLevel} from '../shared/live-voice-gain.ts';
import {thanksGatewayRequest,roomThanksSpeech} from '../shared/room-thanks.ts';
import {AuthorizedNamedVoiceCache,namedVoiceCacheKey} from './auto-owner-voice-cache.ts';

type Host=Pick<OrcaWorkerApi,'host'|'secrets'|'grantedCapabilities'>;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
type DaluProof=Readonly<{engine:'dalu-8771';voiceId:string;referenceId?:string;paramsId?:string}>;
type Receipt=Readonly<{sessionId:string;captureEpoch:string;scope:readonly AutoVoiceKind[];expiresAtMs:number;thanksTemplates?:unknown;audioEngine?:DaluProof}>;
type Session={owner:string;controlId:string;endpoint:string;key:string;receipt:Receipt;abort:AbortController};
type Wave={owner:string;controlId:string;session:Session;bytes:Uint8Array;handle:string;next:number;until:number};
const API_MS=3500,WAV_HTTP_MS=20_000,LEASE_RENEW_MS=12000,WAVE_MS=15_000,JSON_LIMIT=1024;
const token=/^[A-Za-z0-9_-]{32,96}$/u;
const asObject=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export const autoSilent={status:'silent'} as const;
export type AutoVoiceCommand=
 |{op:'status'|'pauseDefault'|'forgetDefault'}
 |{op:'enrollEntry'|'resumeDefault';confirmAudible:true}
 |{op:'saveDefault';scope:AutoVoiceKind[];confirmAudible:true}
 |{op:'autoPing'|'autoNext'|'autoStop'|'autoResume';controlId:string}
 |{op:'autoStart';controlId:string;scope:AutoVoiceKind[];confirmAudible:true}
 |{op:'autoPart';controlId:string;handle:string;offset:number}
 |{op:'autoDone';controlId:string;handle:string};
import type {CaptureGate,VoiceFailure} from '../shared/live-interaction-status.ts';
export type AutoVoiceReply=
 |{status:'autoStatus';configured:boolean;eligible:boolean;active:boolean;defaultScope?:readonly AutoVoiceKind[];pausedForRoom?:boolean;resumeReady?:boolean;canEnrollEntry?:boolean;captureGate?:CaptureGate}
 |{status:'saved'}
 |{status:'active'}
 |{status:'wave';handle:string;size:number}
 |{status:'part';offset:number;data:string;done:boolean}
 |{status:'silent';reason?:VoiceFailure};

export function autoVoiceEndpoint(raw:unknown):string|null{
 if(typeof raw!=='string'||raw.length>50)return null;
 const m=/^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})\/v2\/owner-voice$/u.exec(raw),port=Number(m?.[1]);
 return m&&m[0]===raw&&port>=1024&&port<=65535&&port!==18767?raw:null;
}
export function readAutoVoiceCommand(raw:unknown):AutoVoiceCommand|null{
 const r=asObject(raw);if(!r||!Object.hasOwn(r,'op'))return null;
 const fields=Object.keys(r).length;
 if(fields===1&&(r.op==='status'||r.op==='pauseDefault'||r.op==='forgetDefault'))return {op:r.op};
 if((r.op==='enrollEntry'||r.op==='resumeDefault')&&fields===2&&r.confirmAudible===true)return {op:r.op,confirmAudible:true};
 if(r.op==='saveDefault'&&fields===3&&r.confirmAudible===true){
  const scope=autoVoiceScope(r.scope);return scope?{op:r.op,scope,confirmAudible:true}:null;
 }
 const controlId=r.controlId;
 if(typeof controlId!=='string'||!AUTO_VOICE_ID.test(controlId))return null;
 if(fields===2&&(r.op==='autoPing'||r.op==='autoNext'||r.op==='autoStop'||r.op==='autoResume'))return {op:r.op,controlId};
 if(r.op==='autoStart'&&fields===4&&r.confirmAudible===true){
  const scope=autoVoiceScope(r.scope);return scope?{op:r.op,controlId,scope,confirmAudible:true}:null;
 }
 if(typeof r.handle==='string'&&AUTO_VOICE_ID.test(r.handle)){
  if(fields===3&&r.op==='autoDone')return {op:r.op,controlId,handle:r.handle};
  if(fields===4&&r.op==='autoPart'&&typeof r.offset==='number'&&Number.isSafeInteger(r.offset)&&r.offset>=0&&r.offset<ROOM_VOICE_MAX_BYTES)
   return {op:r.op,controlId,handle:r.handle,offset:r.offset};
 }
 return null;
}
function daluProof(raw:unknown):DaluProof|null{
 const p=asObject(raw),code=/^[A-Za-z0-9._:-]{1,160}$/u;
 if(p?.engine!=='dalu-8771'||typeof p.voiceId!=='string'||!code.test(p.voiceId)||
   p.referenceId!==undefined&&(typeof p.referenceId!=='string'||!code.test(p.referenceId))||
   p.paramsId!==undefined&&(typeof p.paramsId!=='string'||!code.test(p.paramsId)))return null;
 return {engine:'dalu-8771',voiceId:p.voiceId,...(typeof p.referenceId==='string'?{referenceId:p.referenceId}:{}),...(typeof p.paramsId==='string'?{paramsId:p.paramsId}:{})};
}
function receipt(value:unknown,epoch:string,scope:readonly AutoVoiceKind[],now:number,expectedId?:string):Receipt|null{
 const r=asObject(value),actual=autoVoiceScope(r?.scope);
 if(!r||typeof r.sessionId!=='string'||!token.test(r.sessionId)||expectedId&&expectedId!==r.sessionId||
   r.captureEpoch!==epoch||!actual||actual.length!==scope.length||!actual.every(k=>scope.includes(k))||
   typeof r.expiresAtMs!=='number'||!Number.isSafeInteger(r.expiresAtMs)||r.expiresAtMs<now+4000||
   r.expiresAtMs>now+AUTO_VOICE_SESSION_TTL_SEC*1000+2000)return null;
 const audioEngine=daluProof(r.audioEngine);
 // An explicitly declared different engine cannot masquerade as Dalu; older
 // receipts may keep legacy four-kind compatibility but not the new cache.
 if(r.audioEngine!==undefined&&!audioEngine)return null;
 return {sessionId:r.sessionId,captureEpoch:epoch,scope:actual,expiresAtMs:r.expiresAtMs,...(audioEngine?{audioEngine,thanksTemplates:r.thanksTemplates}:{})};
}
async function boundedJson(r:Response,signal:AbortSignal):Promise<unknown>{
 if(r.status!==200||!/^application\/json(?:;|$)/iu.test(r.headers.get('content-type')??'')||!r.body){
  await r.body?.cancel().catch(()=>{});return null;
 }
 const rd=r.body.getReader();
 const buf=new Uint8Array(JSON_LIMIT);let n=0;
 try{
  for(;;){const q=await rd.read();if(q.done)break;
   if(!q.value||signal.aborted||n+q.value.length>buf.length)return null;
   buf.set(q.value,n);n+=q.value.length;
  }
  return signal.aborted?null:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
 }catch{return null;}finally{void rd.cancel().catch(()=>{});rd.releaseLock();}
}

/** Scoped v2 credential and server receipt never leave this worker. No v1 calls. */
export class AutoRoomVoiceService{
 private endpoint:string|null=null;
 private level=DEFAULT_VOICE_LEVEL;
 private session:Session|null=null;
 private starting:{owner:string;controlId:string;abort:AbortController}|null=null;
 private renewal:{session:Session;work:Promise<boolean>}|null=null;
 private pending:{owner:string;controlId:string;abort:AbortController}|null=null;
 private wave:Wave|null=null;
 private readonly consumedControls=new Set<string>();
 private last=-Infinity;
 private readonly namedCache=new AuthorizedNamedVoiceCache();
 constructor(private readonly host:Host,private readonly transport:Fetch=fetch,private readonly now=Date.now){}
 get configured(){return !!this.endpoint&&!!this.host.grantedCapabilities?.includes('secrets:own')&&
  !!this.host.host?.has('secrets.protection')&&!!this.host.host?.has('secrets.get');}
 get busy(){return !!(this.session||this.starting||this.pending||this.wave);}
 get audioInFlight(){return !!(this.pending||this.wave);}
 /** Setup verifies the scoped OS credential without contacting or playing the service. */
 async canRemember(signal:AbortSignal):Promise<boolean>{
  const endpoint=this.endpoint;
  if(!this.configured||!endpoint||signal.aborted)return false;
  try{
   const state=await this.host.host.call('secrets.protection',undefined,{signal});
   return !signal.aborted&&state.status==='os-keyring'&&!!safeCompanionSecret(await this.host.secrets.get(OWNER_VOICE_SECRET))&&!signal.aborted&&endpoint===this.endpoint;
  }catch{return false;}
 }
 configure(raw:unknown){
  const r=asObject(raw),next=r?.ownerRoomAutoVoiceEnabled===true?autoVoiceEndpoint(r.ownerRoomAutoVoiceUrl):null;
  const level=readVoiceLevel(r);
  if(next!==this.endpoint||level.gainDb!==this.level.gainDb||level.volumePercent!==this.level.volumePercent)this.stop();
  this.endpoint=next;this.level=level;
 }
 active(owner:string,epoch:string|null,controlId?:string){
  const s=this.session;return !!s&&s.owner===owner&&s.receipt.captureEpoch===epoch&&
   (controlId===undefined||controlId===s.controlId)&&this.valid(s);
 }
 private valid(s:Session){return this.session===s&&!s.abort.signal.aborted&&this.endpoint===s.endpoint&&s.receipt.expiresAtMs>this.now();}
 private async send(endpoint:string,path:string,key:string,body:unknown,signal:AbortSignal,accept='application/json',idempotency?:string){
  const url=endpoint+path,r=await this.transport(url,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal,
   headers:{'X-Local-Token':key,'Content-Type':'application/json',Accept:accept,...(idempotency?{'Idempotency-Key':idempotency}:{})},
   body:JSON.stringify(body)});
  if(!r.redirected&&(!r.url||r.url===url))return r;
  await r.body?.cancel().catch(()=>{});return null;
 }
 private revoke(s:Session){
  const {sessionId,captureEpoch}=s.receipt;
  this.revokeId(s.endpoint,s.key,sessionId,captureEpoch);
 }
 private revokeId(endpoint:string,key:string,sessionId:string,captureEpoch:string){
  const signal=AbortSignal.timeout(API_MS);
  void this.send(endpoint,'/session/revoke',key,{sessionId,captureEpoch},signal).then(r=>r?.body?.cancel()).catch(()=>{});
 }
 private mark(owner:string,controlId:string){
  const key=owner+'\0'+controlId;
  if(this.consumedControls.has(key))return false;
  if(this.consumedControls.size>=128)this.consumedControls.delete(this.consumedControls.values().next().value!);
  this.consumedControls.add(key);return true;
 }
 stop(owner?:string,controlId?:string){
  if(owner&&controlId)this.mark(owner,controlId);
  const matches=(value:{owner:string;controlId:string}|null)=>value&&
   (owner===undefined||value.owner===owner)&&(controlId===undefined||value.controlId===controlId);
  if(matches(this.starting))this.starting?.abort.abort();
  if(matches(this.pending))this.pending?.abort.abort();
  if(matches(this.wave))this.wave=null;
  const s=this.session;
  if(s&&matches(s)){this.namedCache.clear();this.session=null;s.abort.abort();this.revoke(s);}
  if(owner===undefined)this.namedCache.clear();
 }
 async start(owner:string,epoch:string,controlId:string,scope:readonly AutoVoiceKind[],signal:AbortSignal,allowed:()=>boolean):Promise<boolean>{
  const expired=this.session;if(expired&&!this.valid(expired))this.stop(expired.owner,expired.controlId);
  const base=this.endpoint;
  // A fresh grant may be made after revoking the old one; no new synthesis
  // claims its slot until any cancelled old request has really settled.
  if(!owner||!AUTO_VOICE_ID.test(epoch)||!AUTO_VOICE_ID.test(controlId)||!autoVoiceScope(scope)||!this.configured||!base||
   this.starting||this.session||this.wave||!allowed()||signal.aborted||!this.mark(owner,controlId))return false;
  const launch={owner,controlId,abort:new AbortController()};this.starting=launch;
  const combined=AbortSignal.any([signal,launch.abort.signal,AbortSignal.timeout(API_MS)]);
  const canOpen=()=>!combined.aborted&&this.starting===launch&&this.endpoint===base&&allowed();
  try{
   const state=await this.host.host.call('secrets.protection',undefined,{signal:combined});
   if(state.status!=='os-keyring'||!canOpen())return false;
   const key=safeCompanionSecret(await this.host.secrets.get(OWNER_VOICE_SECRET));
   if(!key||!canOpen())return false;
   const r=await this.send(base,'/session',key,{captureEpoch:epoch,scope,ttlSec:AUTO_VOICE_SESSION_TTL_SEC},combined);
   const raw=r?await boundedJson(r,combined):null,grant=receipt(raw,epoch,scope,this.now());
   if(!grant){
    const known=asObject(raw);
    if(known?.captureEpoch===epoch&&typeof known.sessionId==='string'&&token.test(known.sessionId))
     this.revokeId(base,key,known.sessionId,epoch);
    return false;
   }
   const s={owner,controlId,endpoint:base,key,receipt:grant,abort:new AbortController()};
   if(!canOpen()){this.revoke(s);return false;}
   this.session=s;return true;
  }catch{return false;}
  finally{if(this.starting===launch)this.starting=null;}
 }
 async ping(owner:string,epoch:string,controlId:string,allowed:()=>boolean){
  const s=this.session;
  if(!s||s.owner!==owner||s.controlId!==controlId||s.receipt.captureEpoch!==epoch)return false;
  if(!this.valid(s)||!allowed()){this.stop(owner,controlId);return false;}
  if(s.receipt.expiresAtMs-this.now()>LEASE_RENEW_MS)return true;
  if(this.renewal?.session===s)return this.renewal.work;
  const p=(async()=>{
   const {sessionId,captureEpoch,scope}=s.receipt,signal=AbortSignal.any([s.abort.signal,AbortSignal.timeout(API_MS)]);
   try{
    const r=await this.send(s.endpoint,'/session/renew',s.key,{sessionId,captureEpoch,ttlSec:AUTO_VOICE_SESSION_TTL_SEC},signal);
    const next=receipt(r?await boundedJson(r,signal):null,captureEpoch,scope,this.now(),sessionId);
    if(!this.valid(s)||!allowed()||!next||next.audioEngine?.voiceId!==s.receipt.audioEngine?.voiceId||next.audioEngine?.referenceId!==s.receipt.audioEngine?.referenceId||next.audioEngine?.paramsId!==s.receipt.audioEngine?.paramsId){if(this.session===s)this.stop(owner,controlId);return false;}
    s.receipt=next;return true;
   }catch{if(this.session===s)this.stop(owner,controlId);return false;}
  })();
  const renewal={session:s,work:p};this.renewal=renewal;
  try{return await p;}finally{if(this.renewal===renewal)this.renewal=null;}
 }
 async next(owner:string,epoch:string,controlId:string,claim:()=>AutoVoiceLine|null,signal:AbortSignal,allowed:()=>boolean):Promise<AutoVoiceReply>{
  const s=this.session,now=this.now();
  if(this.wave&&this.wave.until<=now)this.wave=null;
  if(!s||this.level.volumePercent===0||!this.active(owner,epoch,controlId)||this.pending||this.wave||signal.aborted||!allowed()||now-this.last<ROOM_VOICE_COOLDOWN_MS)return autoSilent;
  const offered=claim(),legacy=offered?checkAutoVoiceLine(offered):null;
  const thanks=offered?.thanks?thanksGatewayRequest(offered.thanks.phrase,offered.thanks.batch,s.receipt.thanksTemplates):null;
  const line=offered&&thanks?.kind===offered.kind?{kind:offered.kind,text:thanks.text}:legacy;
  if(!line||!s.receipt.scope.includes(line.kind))return autoSilent;
  const scopedThanks=thanks&&thanks.kind===line.kind?thanks:null;
  const proof=s.receipt.audioEngine,subject=offered?.thanks?.batch.cacheSubject;
  const cacheId=scopedThanks?.name&&subject&&proof?.paramsId&&proof.referenceId?namedVoiceCacheKey({
   subject,epoch:s.receipt.captureEpoch,scope:s.receipt.scope,revision:scopedThanks.templateRevision,phraseId:scopedThanks.phraseId,
   kind:line.kind,text:scopedThanks.text,voiceId:proof.voiceId,referenceId:proof.referenceId,paramsId:proof.paramsId,
  }):null;
  const job={owner,controlId,abort:new AbortController()};this.pending=job;this.last=now;
  const combined=AbortSignal.any([signal,s.abort.signal,job.abort.signal,AbortSignal.timeout(WAV_HTTP_MS)]);
  const eligible=()=>this.valid(s)&&allowed()&&!combined.aborted&&this.pending===job;
  try{
   // The cache is checked only after a bona fide fresh authorized offer and
   // the same exclusive worker/cooldown gate. It is never a retry after 429.
   const cached=this.namedCache.get(cacheId,now);
   if(cached&&eligible()){
    const bytes=adjustAuthorizedVoiceWave(cached,this.level);
    if(bytes){this.last=this.now();const handle=randomUUID();this.wave={owner,controlId,session:s,bytes,handle,next:0,until:this.now()+WAVE_MS};
     return {status:'wave',handle,size:bytes.length};}
   }
   const id=randomUUID(),{sessionId,captureEpoch}=s.receipt;
   const r=await this.send(s.endpoint,'/synthesize',s.key,{sessionId,captureEpoch,eventId:id,kind:line.kind,text:scopedThanks?.text??line.text,...(scopedThanks?{templateRevision:scopedThanks.templateRevision,phraseId:scopedThanks.phraseId,...(scopedThanks.name?{name:scopedThanks.name}:{})}:{})},combined,'audio/wav',id);
   if(!eligible()||!r){await r?.body?.cancel().catch(()=>{});return eligible()?{status:'silent',reason:'service-unavailable'}:autoSilent;}
   if(!r.ok){
    await r.body?.cancel().catch(()=>{});
    return eligible()?{status:'silent',reason:r.status===429?'service-busy':r.status===504?'service-timeout':'service-rejected'}:autoSilent;
   }
   const engine=r.headers.get('X-Owner-Voice-Engine'),voice=r.headers.get('X-Owner-Voice-Id'),params=r.headers.get('X-Owner-Voice-Params');
   const reference=r.headers.get('X-Owner-Voice-Reference-Id'),referenceAlias=r.headers.get('X-Owner-Voice-Reference');
   if(engine!==null&&engine!=='dalu-8771'||reference!==null&&referenceAlias!==null&&reference!==referenceAlias||
     proof&&(engine!==proof.engine||voice!==proof.voiceId||proof.referenceId!==undefined&&(reference??referenceAlias)!==proof.referenceId||proof.paramsId!==undefined&&params!==proof.paramsId)){
    await r.body?.cancel().catch(()=>{});return {status:'silent',reason:'service-rejected'};
   }
   const mode=r.headers.get('X-Owner-Voice-Mode'),digest=r.headers.get('X-Owner-Voice-Text-Sha256');
   const hash=(text:string)=>createHash('sha256').update(text,'utf8').digest('hex');
   const exactHash=hash(scopedThanks?.text??line.text);
   const exactContent=mode==='exact'&&digest===exactHash;
   // The service may perform one same-event/same-template anonymous fallback.
   // A successful but unmarked compatible legacy WAV is never named-cache evidence.
   // A declared mode or digest must match the precise approved alternative.
   if(mode==='generic-fallback'){
    const batch=offered?.thanks?.batch;
    const generic=scopedThanks&&batch&&offered?.thanks?roomThanksSpeech(offered.thanks.phrase.baseId,
      {kind:batch.kind,likes:batch.likeCount,multipleLikes:batch.multipleLikes}):null;
    if(!generic||digest!==hash(generic.speech)){
      await r.body?.cancel().catch(()=>{});return {status:'silent',reason:'service-rejected'};
    }
   }else if(mode!==null&&mode!=='exact'||mode==='exact'&&!exactContent||digest!==null&&digest!==exactHash){
    await r.body?.cancel().catch(()=>{});return {status:'silent',reason:'service-rejected'};
   }
   const raw=await readBoundedWave(r,combined);
   const bytes=raw&&eligible()?adjustAuthorizedVoiceWave(raw,this.level):null;
   if(!eligible())return this.valid(s)&&allowed()&&!signal.aborted&&!s.abort.signal.aborted&&!job.abort.signal.aborted&&combined.aborted?{status:'silent',reason:'service-timeout'}:autoSilent;
   if(!bytes)return {status:'silent',reason:'wave-invalid'};
   if(raw&&cacheId&&exactContent)this.namedCache.put(cacheId,raw,this.now());
   this.last=this.now(); // Cover playback even after slow synthesis.
   const handle=randomUUID();this.wave={owner,controlId,session:s,bytes,handle,next:0,until:this.now()+WAVE_MS};
   return {status:'wave',handle,size:bytes.length};
  }catch{return this.valid(s)&&allowed()&&!signal.aborted?{status:'silent',reason:combined.aborted?'service-timeout':'service-unavailable'}:autoSilent;}
  finally{if(this.pending===job)this.pending=null;}
 }
 /** In-process only: one validated WAV may be taken by the worker's
  * exclusive native player. This method is not a panel or HTTP command. */
 takeNativeWave(owner:string,controlId:string,handle:string,allowed:()=>boolean):Uint8Array|null{
  const w=this.wave;
  if(!w||w.owner!==owner||w.controlId!==controlId||w.handle!==handle||w.next!==0||w.until<=this.now()||!this.valid(w.session)||!allowed())return null;
  w.next=w.bytes.length;return w.bytes;
 }
 part(owner:string,controlId:string,handle:string,offset:number,allowed:()=>boolean):AutoVoiceReply{
  const w=this.wave;
  if(!w||w.owner!==owner||w.controlId!==controlId||w.handle!==handle||w.next!==offset||offset>=w.bytes.length||w.until<=this.now()||!this.valid(w.session)||!allowed())return autoSilent;
  const end=Math.min(offset+OWNER_VOICE_CHUNK,w.bytes.length),data=Buffer.from(w.bytes.subarray(offset,end)).toString('base64');
  w.next=end;return {status:'part',offset,data,done:end===w.bytes.length};
 }
 done(owner:string,controlId:string,handle:string){if(this.wave?.owner===owner&&this.wave.controlId===controlId&&this.wave.handle===handle)this.wave=null;}
 dispose(){this.stop();this.endpoint=null;}
}
