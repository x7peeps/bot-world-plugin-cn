type MusicElement=Pick<HTMLMediaElement,'volume'|'muted'|'paused'>;
type Scheduler=(callback:()=>void,ms:number)=>()=>void;
const timed:Scheduler=(callback,ms)=>{const id=setTimeout(callback,ms);return ()=>clearTimeout(id);};
const noop=()=>{};
/** Acts only on the explicitly attached private player. Never changes mute,
 * starts playback, controls other applications, or calls the global TTS stop. */
export class LocalMusicDucking{
  private player:{session:object;music:MusicElement}|null=null;
  private state:{starting:number;reduced:number;muted:boolean;leases:number;cancel:(()=>void)|null}|null=null;
  constructor(private readonly schedule:Scheduler=timed){}
  attach(session:object,music:MusicElement){
    if(this.player)return false;
    this.player={session,music};return true;
  }
  detach(session:object){
    if(this.player?.session!==session)return;
    this.state?.cancel?.();
    this.state=null;this.player=null;
  }
  duck(session:object):()=>void{
    const player=this.player;
    if(!player||player.session!==session||player.music.paused)return noop;
    const music=player.music;
    if(!Number.isFinite(music.volume)||music.volume<0||music.volume>1)return noop;
    const old=this.state;
    if(old?.cancel){old.cancel();old.cancel=null;}
    if(!old||Math.abs(music.volume-old.reduced)>1e-6||music.muted!==old.muted){
      const starting=music.volume,reduced=starting*.125; // -18.06 dB
      music.volume=reduced;
      this.state={starting,reduced,muted:music.muted,leases:0,cancel:null};
    }
    const state=this.state!;
    state.leases++;let finished=false;
    return ()=>{
      if(finished)return;finished=true;
      if(this.state!==state||this.player!==player||--state.leases>0)return;
      state.cancel=this.schedule(()=>{
        if(this.state!==state||this.player!==player||state.leases!==0)return;
        this.state=null;
        // Respect a new owner volume/mute selection rather than restoring an old one.
        if(Math.abs(music.volume-state.reduced)<1e-6&&music.muted===state.muted)music.volume=state.starting;
      },400);
    };
  }
}
