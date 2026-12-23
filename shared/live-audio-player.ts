import {REPLY_LINES,approvedLivePreset} from './i18n-live-office.ts';
import type {LiveLocale,LiveVoiceBridge,ReplyKind} from './live-office-model.ts';
import {isDaluWav} from './live-wav.ts';

export type ApprovedVoiceTemplate=Readonly<{locale:LiveLocale;kind:ReplyKind}>;
export type LocalWaveSource=(approved:ApprovedVoiceTemplate,signal:AbortSignal)=>Promise<Uint8Array|null>;
export function matchApprovedVoice(body:string):ApprovedVoiceTemplate|null{
  for(const [locale,rows] of Object.entries(REPLY_LINES)){
    for(const [kind,text] of Object.entries(rows))if(text===body&&approvedLivePreset(locale,kind)===body)return {locale:locale as LiveLocale,kind:kind as ReplyKind};
  }
  return null;
}
type Player=Pick<HTMLAudioElement,'src'|'play'|'pause'|'removeAttribute'|'addEventListener'|'removeEventListener'|'load'>;
type Media={create:(b:Blob)=>string;revoke:(url:string)=>void;audio:()=>Player;hidden:()=>boolean};
const browserMedia:Media={create:b=>URL.createObjectURL(b),revoke:u=>URL.revokeObjectURL(u),audio:()=>new Audio(),hidden:()=>document.hidden};
/** Local, validated Wave only. No synthesis endpoint, network navigation, media capture or playback queue. */
export class LiveLocalAudio implements LiveVoiceBridge{
  private pending:AbortController|null=null;
  constructor(private readonly source:LocalWaveSource,private readonly media:Media=browserMedia,
    private readonly duckPrivateMusic?:()=>()=>void){}
  stop(){this.pending?.abort();this.pending=null;}
  async playApproved(body:string,signal:AbortSignal):Promise<boolean>{
    const template=matchApprovedVoice(body);
    return template?this.local(signal,s=>this.source(template,s)):false;
  }
  /** For the separate owner-voice confirmation gate to play a validated local buffer. */
  playWave(wave:Uint8Array,signal:AbortSignal):Promise<boolean>{
    return this.local(signal,async()=>wave);
  }
  private async local(signal:AbortSignal,source:(signal:AbortSignal)=>Promise<Uint8Array|null>):Promise<boolean>{
    if(this.media.hidden()||signal.aborted||this.pending)return false;
    const c=new AbortController();this.pending=c;
    const combined=AbortSignal.any([signal,c.signal]);
    try{
      const wave=await source(combined);
      if(!wave||combined.aborted||this.media.hidden()||!isDaluWav(wave))return false;
      const buffer=new ArrayBuffer(wave.byteLength);new Uint8Array(buffer).set(wave);
      const url=this.media.create(new Blob([buffer],{type:'audio/wav'}));
      const restore=this.duckPrivateMusic?.();
      try{
        const element=this.media.audio();
        return await new Promise<boolean>(resolve=>{
          let end=false,timer:ReturnType<typeof setTimeout>|undefined;
          const finish=(ok:boolean)=>{
            if(end)return;end=true;if(timer)clearTimeout(timer);
            combined.removeEventListener('abort',cancel);
            element.removeEventListener('ended',done);element.removeEventListener('error',cancel);
            element.pause();element.removeAttribute('src');element.load();
            resolve(ok);
          };
          const cancel=()=>finish(false),done=()=>finish(true);
          if(combined.aborted||this.media.hidden()){cancel();return;}
          combined.addEventListener('abort',cancel,{once:true});
          element.addEventListener('ended',done,{once:true});element.addEventListener('error',cancel,{once:true});
          timer=setTimeout(cancel,22_000);
          element.src=url;
          try{void element.play().catch(cancel);}catch{cancel();}
        });
      }finally{restore?.();this.media.revoke(url);}
    }catch{return false;}
    finally{if(this.pending===c)this.pending=null;}
  }
}
