import {createHash} from 'node:crypto';
import {isDaluWav} from '../shared/live-wav.ts';
import {ROOM_VOICE_MAX_BYTES} from '../shared/room-owner-voice.ts';

export const NAMED_VOICE_TTL_MS=48*60*60*1000;
const MAX_COUNT=200,MAX_BYTES=16*1024*1024,opaque=/^[a-f0-9]{64}$/u,code=/^[A-Za-z0-9._:-]{1,160}$/u;
type KeyInput=Readonly<{subject:string;epoch:string;scope:readonly string[];revision:string;phraseId:string;kind:string;text:string;voiceId:string;referenceId:string;paramsId:string}>;
/** Only called with exact scoped approved template and current proof. Digest
 * contains no literal alias, name or text; raw source audio is never stored to disk. */
export function namedVoiceCacheKey(input:KeyInput):string|null{
 if(!opaque.test(input.subject)||!code.test(input.epoch)||!input.scope.includes(input.kind)||!code.test(input.revision)||
   !code.test(input.phraseId)||typeof input.voiceId!=='string'||typeof input.referenceId!=='string'||typeof input.paramsId!=='string'||!code.test(input.voiceId)||!code.test(input.referenceId)||!code.test(input.paramsId)||typeof input.text!=='string'||input.text.length>49)return null;
 const textHash=createHash('sha256').update(input.text).digest('hex');
 return createHash('sha256').update(JSON.stringify(['dalu-8771',input.subject,input.epoch,[...input.scope].sort(),input.revision,input.phraseId,input.kind,textHash,input.voiceId,input.referenceId,input.paramsId])).digest('hex');
}
/** A deliberately memory-only LRU: the existing app storage:own API has
 * no verified 0600/size contract for named voice WAVs. Never guess a directory.
 * Caller clears on scope revocation, room exit, or service/voice identity loss. */
export class AuthorizedNamedVoiceCache{
 private records=new Map<string,{bytes:Uint8Array;expires:number;at:number}>();
 private used=0;
 get bytes(){return this.used;}
 get size(){return this.records.size;}
 clear(){this.records.clear();this.used=0;}
 private remove(key:string){const x=this.records.get(key);if(x){this.used-=x.bytes.byteLength;this.records.delete(key);}}
 private prune(now:number){for(const [k,v] of this.records)if(v.expires<=now||v.at>now)this.remove(k);}
 get(key:string|null,now:number):Uint8Array|null{
  if(!key||!opaque.test(key)||!Number.isSafeInteger(now))return null;
  this.prune(now);const entry=this.records.get(key);if(!entry)return null;
  this.records.delete(key);this.records.set(key,entry);
  return entry.bytes.slice();
 }
 put(key:string|null,wave:Uint8Array,now:number){
  if(!key||!opaque.test(key)||!Number.isSafeInteger(now)||wave.byteLength>ROOM_VOICE_MAX_BYTES||!isDaluWav(wave))return false;
  this.prune(now);this.remove(key);
  while(this.records.size>=MAX_COUNT||this.used+wave.byteLength>MAX_BYTES){
   const oldest=this.records.keys().next().value;if(oldest===undefined)return false;this.remove(oldest);
  }
  const bytes=wave.slice();this.records.set(key,{bytes,expires:now+NAMED_VOICE_TTL_MS,at:now});this.used+=bytes.byteLength;return true;
 }
}
