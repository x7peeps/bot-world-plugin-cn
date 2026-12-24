import {isDaluWav} from './live-wav.ts';
import {ROOM_VOICE_MAX_BYTES} from './room-owner-voice.ts';

export type VoiceLevel=Readonly<{gainDb:number;volumePercent:number}>;
export const DEFAULT_VOICE_LEVEL:VoiceLevel=Object.freeze({gainDb:8,volumePercent:100});
export const VOICE_PEAK_LIMIT=Math.floor(32767*10**(-1/20));
function integer(raw:unknown,min:number,max:number,fallback:number):number{
 return typeof raw==='number'&&Number.isSafeInteger(raw)&&raw>=min&&raw<=max?raw:fallback;
}
/** These controls affect only Bot World's own authorized voice, not device
 * volume, other applications, a recording input or a shared audio mix. */
export function readVoiceLevel(raw:unknown):VoiceLevel{
 const r=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 return {gainDb:integer(r.ownerRoomAutoVoiceGainDb,0,10,8),
  volumePercent:r.ownerRoomAutoVoiceVolumePercent===undefined?100:integer(r.ownerRoomAutoVoiceVolumePercent,0,100,0)};
}
/** Process the existing validated PCM once at the worker's single wave slot.
 * Preserve RIFF structure and the source buffer. Smooth saturating knee below
 * -1dBFS prevents integer overflow/hard clipping. Volume acts after limiting.
 * This is not LUFS normalization and does not touch external music. */
export function adjustAuthorizedVoiceWave(wave:Uint8Array,level:VoiceLevel):Uint8Array|null{
 if(wave.byteLength>ROOM_VOICE_MAX_BYTES||!isDaluWav(wave)||
    integer(level.gainDb,0,10,-1)<0||integer(level.volumePercent,0,100,-1)<0)return null;
 const copy=wave.slice(),v=new DataView(copy.buffer,copy.byteOffset,copy.byteLength);
 const gain=10**(level.gainDb/20),volume=level.volumePercent/100;
 const ceiling=VOICE_PEAK_LIMIT,knee=.78*ceiling,range=ceiling-knee;
 for(let p=12;p+8<=copy.byteLength;){
  const n=v.getUint32(p+4,true),start=p+8;
  if(copy[p]===100&&copy[p+1]===97&&copy[p+2]===116&&copy[p+3]===97){
   for(let i=start;i<start+n;i+=2){
    const value=v.getInt16(i,true),a=Math.abs(value)*gain;
    const limited=a<=knee?a:knee+range*(-Math.expm1(-(a-knee)/range));
    v.setInt16(i,Math.sign(value)*Math.min(ceiling,Math.round(limited*volume)),true);
   }
   return copy;
  }
  p=start+n+(n%2);
 }
 return null;
}
