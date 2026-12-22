import {constants} from 'node:fs';
import {lstat,open,realpath} from 'node:fs/promises';
import {userInfo} from 'node:os';
import {join} from 'node:path';

const BRIDGE_MAX=4096;
const FALLBACK='http://127.0.0.1:18789/nowplaying';
const decode=(bytes:Uint8Array):unknown=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
function permissionDenied(e:unknown){return !!e&&typeof e==='object'&&'code' in e&&(e.code==='EACCES'||e.code==='EPERM');}

/** Operations owns the bridge. This plugin neither creates it nor calls it
 * except for this one read-only local source on a file permission denial. */
async function localFallback(signal?:AbortSignal){
  try{
    const r=await fetch(FALLBACK,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
      headers:{Accept:'application/json'},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(1800)]):AbortSignal.timeout(1800)});
    if(!r.ok||r.url!==FALLBACK||!r.body||r.redirected||!/^application\/json(?:;|$)/iu.test(r.headers.get('content-type')??''))return null;
    const len=r.headers.get('content-length'),reader=r.body.getReader();
    try{
      if(len!==null&&(!/^\d{1,5}$/u.test(len)||Number(len)<1||Number(len)>BRIDGE_MAX))return null;
      const out=new Uint8Array(BRIDGE_MAX);let n=0;
      for(;;){
        const piece=await reader.read();if(piece.done)break;
        if(!piece.value||n+piece.value.length>out.length)return null;
        out.set(piece.value,n);n+=piece.value.length;
      }
      return n&&(!len||n===Number(len))?decode(out.subarray(0,n)):null;
    }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  }catch{return null;}
}

export async function readQqMusicBridge(signal?:AbortSignal):Promise<unknown>{
  try{
    if(signal?.aborted)return null;
    const h=await realpath(userInfo().homedir);
    const path=join(h,'orca','qqmusic-bridge','runtime','qqmusic_nowplaying.json');
    const meta=await lstat(path);
    if(!meta.isFile()||meta.isSymbolicLink()||meta.nlink!==1||meta.uid!==process.getuid?.()||
      (meta.mode&0o7022)!==0||meta.size<1||meta.size>BRIDGE_MAX||await realpath(path)!==path)return null;
    const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const before=await f.stat();
      if(!before.isFile()||before.dev!==meta.dev||before.ino!==meta.ino||before.size!==meta.size||
        before.mtimeMs!==meta.mtimeMs||before.uid!==meta.uid||before.nlink!==1||(before.mode&0o7022)!==0)return null;
      const data=new Uint8Array(before.size);
      if((await f.read(data,0,data.length,0)).bytesRead!==data.length||signal?.aborted)return null;
      const last=await f.stat();
      if(last.size!==before.size||last.mtimeMs!==before.mtimeMs||last.ctimeMs!==before.ctimeMs||last.nlink!==1)return null;
      return decode(data);
    }finally{await f.close();}
  }catch(e){return permissionDenied(e)&&!signal?.aborted?await localFallback(signal):null;}
}
