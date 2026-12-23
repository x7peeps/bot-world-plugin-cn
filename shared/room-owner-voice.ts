import {LOCAL_REACTION_LINES} from './i18n-local-reactions.ts';
import {safeOperatorReaction,safeRoomAnswer} from './local-reaction-policy.ts';
import {isDaluWav} from './live-wav.ts';
import type {UiLocale} from '../src/types.ts';

/** Limit serialized bytes below the panel bridge budget even after base64. */
export const ROOM_VOICE_MAX_BYTES=480_044;
export const OWNER_VOICE_CHUNK=48*1024;
export const ROOM_VOICE_COOLDOWN_MS=12_000;
export const ROOM_VOICE_REVIEW_MS=20_000;
export type RoomVoiceLine=Readonly<{kind:'gift'|'answer';text:string}>;
export type RoomVoiceOffer=RoomVoiceLine&Readonly<{id:number;expiresAt:number}>;

/**
 * No default transport/player: the host must supply an approved local WAV
 * transport and an operator-only playback surface. Reject overlapping
 * requests, never enqueue viewers, and never retry after an uncertain request.
 */
export class ConfirmedOwnerVoice {
 private enabled=false;
 private current:RoomVoiceOffer|null=null;
 private pending:AbortController|null=null;
 private lastAllowedAt=-Infinity;
 private watermark=-Infinity;
 constructor(
  private readonly getWav:(line:RoomVoiceLine,signal:AbortSignal)=>Promise<Uint8Array|null>,
  private readonly playLocal:(wave:Uint8Array,signal:AbortSignal)=>Promise<boolean>,
  private readonly allowed:()=>boolean,
  private readonly now:()=>number=Date.now,
 ) {}
 setEnabled(enabled:boolean){
  if(enabled!==true)this.pause();
  this.enabled=enabled===true;
 }
 inspect(){return this.current&&this.current.expiresAt>this.now()&&this.enabled&&this.allowed()?this.current:null;}
 offer(raw:unknown,locale:UiLocale):RoomVoiceOffer|null{
  if(!this.enabled||!this.allowed())return null;
  const now=this.now(),cue=safeOperatorReaction(raw,now);
  if(!cue||cue.scope!=='live'||cue.startsAt<=this.watermark)return this.inspect();
  this.watermark=cue.startsAt;
  if(cue.kind!=='gift'&&cue.kind!=='answer')return this.inspect();
  const text=safeRoomAnswer(cue.kind==='gift'?LOCAL_REACTION_LINES[locale].gift:cue.answer);
  if(!text)return null;
  this.current={id:cue.startsAt,kind:cue.kind,text,expiresAt:cue.startsAt+ROOM_VOICE_REVIEW_MS};
  return this.inspect();
 }
 pause(){
  this.current=null;this.pending?.abort();
  // Leave the slot held until the prior request actually settles. Pausing and
  // rearming must never permit a second synthesis while the first is pending.
 }
 async approve(id:unknown,confirmed:boolean):Promise<boolean>{
  const offer=this.inspect(),now=this.now();
  if(confirmed!==true||!offer||id!==offer.id||this.pending||now-this.lastAllowedAt<ROOM_VOICE_COOLDOWN_MS)return false;
  this.current=null;this.lastAllowedAt=now;
  const request=new AbortController();this.pending=request;
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(20_000)]);
  try{
   const wave=await this.getWav({kind:offer.kind,text:offer.text},signal);
   if(signal.aborted||!this.allowed()||!this.enabled||!(wave instanceof Uint8Array)||
      wave.byteLength>ROOM_VOICE_MAX_BYTES||!isDaluWav(wave))return false;
   const heard=await this.playLocal(wave,signal);
   return heard===true&&!signal.aborted&&this.enabled&&this.allowed();
  }catch{return false;}
  finally{if(this.pending===request)this.pending=null;}
 }
}
