export const DALU_WAV_MAX=960_044;
/** The service contract only permits this audio format, never active content or streamed URLs. */
export function isDaluWav(bytes:Uint8Array):boolean{
  if(bytes.length<44||bytes.length>DALU_WAV_MAX)return false;
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const tag=(pos:number,word:string)=>pos+word.length<=bytes.length&&[...word].every((c,i)=>bytes[pos+i]===c.charCodeAt(0));
  if(!tag(0,'RIFF')||!tag(8,'WAVE')||v.getUint32(4,true)+8!==bytes.length)return false;
  let format=false,payload=false,p=12;
  for(;p+8<=bytes.length;){
    const n=v.getUint32(p+4,true),i=p+8;
    if(n>bytes.length-i)return false;
    if(tag(p,'fmt ')){
      if(format||n<16||v.getUint16(i,true)!==1||v.getUint16(i+2,true)!==1||v.getUint32(i+4,true)!==24000||
        v.getUint32(i+8,true)!==48000||v.getUint16(i+12,true)!==2||v.getUint16(i+14,true)!==16)return false;
      format=true;
    }else if(tag(p,'data')){
      if(payload||!format||n<240||n%2!==0)return false;
      payload=true;
    }
    p=i+n+(n%2);
  }
  return format&&payload&&p===bytes.length;
}
