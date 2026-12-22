import {qqReadUrl} from '../shared/local-integration-settings.ts';
const BRIDGE_MAX=4096;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;

/** Only the explicitly configured loopback `/nowplaying` reader. No file,
 * fallback URL, discovery, redirects, credentials, media, or command access. */
export async function readQqMusicBridge(configured:unknown,signal?:AbortSignal,transport:Fetch=fetch):Promise<unknown>{
  const endpoint=qqReadUrl(configured);
  if(!endpoint||signal?.aborted)return null;
  try{
    const r=await transport(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
      headers:{Accept:'application/json'},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(1800)]):AbortSignal.timeout(1800)});
    if(!r.ok||(r.url&&r.url!==endpoint)||!r.body||r.redirected||!/^application\/json(?:;|$)/iu.test(r.headers.get('content-type')??''))return null;
    const len=r.headers.get('content-length'),reader=r.body.getReader();
    try{
      if(len!==null&&(!/^\d{1,5}$/u.test(len)||Number(len)<1||Number(len)>BRIDGE_MAX))return null;
      const out=new Uint8Array(BRIDGE_MAX);let n=0;
      for(;;){
        const piece=await reader.read();if(piece.done)break;
        if(!piece.value||n+piece.value.length>out.length)return null;
        out.set(piece.value,n);n+=piece.value.length;
      }
      if(signal?.aborted||!n||len&&n!==Number(len))return null;
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,n)));
    }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  }catch{return null;}
}
