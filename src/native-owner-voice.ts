import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isDaluWav} from '../shared/live-wav.ts';
import {ROOM_VOICE_MAX_BYTES} from '../shared/room-owner-voice.ts';

/** Only the worker's previously authorized, bounded local WAV. Never a text,
 * filename, arbitrary command, browser audio route or another service's key.
 * The private temporary audio is removed on completion and cancellation. */
export class NativeOwnerVoicePlayer{
 private task:AbortController|null=null;
 get available(){return process.platform==='darwin';}
 get active(){return !!this.task;}
 stop(){this.task?.abort();}
 async play(bytes:Uint8Array,signal:AbortSignal,allowed:()=>boolean):Promise<boolean>{
  if(!this.available||this.task||signal.aborted||!allowed()||bytes.length>ROOM_VOICE_MAX_BYTES||!isDaluWav(bytes))return false;
  const own=new AbortController();this.task=own;
  const combined=AbortSignal.any([signal,own.signal,AbortSignal.timeout(12_000)]);
  let directory:string|undefined;
  try{
   directory=await mkdtemp(join(tmpdir(),'bot-world-voice-'));
   const file=join(directory,'line.wav');
   if(combined.aborted||!allowed())return false;
   await writeFile(file,bytes,{mode:0o600,flag:'wx',signal:combined});
   if(combined.aborted||!allowed())return false;
   return await new Promise<boolean>(resolve=>{
    // A fixed platform executable, no shell, no user-controlled arguments
    // other than this newly generated private path. Default system output
    // only; never change volume, routing or QQ Music.
    const child=spawn('/usr/bin/afplay',[file],{shell:false,stdio:'ignore',signal:combined});
    const watchdog=setInterval(()=>{if(!allowed())own.abort();},200);
    watchdog.unref?.();
    let failed=false,kill:ReturnType<typeof setTimeout>|undefined;
    const forceStop=()=>{kill=setTimeout(()=>{if(child.exitCode===null)child.kill('SIGKILL');},900);kill.unref?.();};
    combined.addEventListener('abort',forceStop,{once:true});
    if(combined.aborted)forceStop();
    child.once('error',()=>{failed=true;});
    child.once('close',code=>{clearInterval(watchdog);if(kill)clearTimeout(kill);combined.removeEventListener('abort',forceStop);resolve(!failed&&!combined.aborted&&code===0&&allowed());});
   });
  }catch{return false;}
  finally{
   if(directory)await rm(directory,{recursive:true,force:true}).catch(()=>{});
   if(this.task===own)this.task=null;
  }
 }
}
