import {AUTO_VOICE_ID,AUTO_VOICE_SCOPE,type AutoVoiceKind} from './auto-owner-voice.ts';
import {OWNER_VOICE_CHUNK,ROOM_VOICE_MAX_BYTES} from './room-owner-voice.ts';
import {isDaluWav} from './live-wav.ts';
import {AUTO_OWNER_VOICE_COPY} from './i18n-owner-voice.ts';
import type {AutoVoiceCommand,AutoVoiceReply} from '../src/auto-owner-voice-service.ts';
import type {UiLocale} from '../src/types.ts';

export type AutoOwnerVoiceClient=(cmd:AutoVoiceCommand)=>Promise<AutoVoiceReply>;
export type AutoVoicePlayer={arm():Promise<boolean>;play(wave:Uint8Array,signal:AbortSignal):Promise<boolean>;close():void};
const silent={status:'silent'} as const;
const e=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);

export async function pullAutomaticWave(client:AutoOwnerVoiceClient,controlId:string,signal:AbortSignal,active:()=>boolean,
 play:(wav:Uint8Array,signal:AbortSignal)=>Promise<boolean>):Promise<boolean>{
 const live=()=>!signal.aborted&&active();
 if(!live())return false;
 let handle:string|null=null;
 try{
  const wave=await client({op:'autoNext',controlId});
  if(wave.status!=='wave'||!AUTO_VOICE_ID.test(wave.handle))return false;
  handle=wave.handle;
  if(!live()||!Number.isSafeInteger(wave.size)||wave.size<44||wave.size>ROOM_VOICE_MAX_BYTES)return false;
  const bytes=new Uint8Array(wave.size);
  for(let offset=0;offset<bytes.length;){
   if(!live())return false;
   const part=await client({op:'autoPart',controlId,handle,offset});
   const size=Math.min(OWNER_VOICE_CHUNK,bytes.length-offset);
   if(!live()||part.status!=='part'||part.offset!==offset||part.done!==(offset+size===bytes.length)||
    part.data.length!==4*Math.ceil(size/3)||!/^[A-Za-z0-9+/]+={0,2}$/u.test(part.data))return false;
   const raw=atob(part.data);if(raw.length!==size)return false;
   for(let i=0;i<size;i++)bytes[offset+i]=raw.charCodeAt(i);
   offset+=size;
  }
  return live()&&isDaluWav(bytes)&&await play(bytes,signal)&&live();
 }catch{return false;}
 finally{if(handle)void client({op:'autoDone',controlId,handle}).catch(()=>{});}
}

/** Unlock without playing anything, during the owner’s actual gesture. This
 * local speaker is deliberately absent from the 18767 display. */
export class ArmedLocalVoice implements AutoVoicePlayer{
 private context:AudioContext|null=null;
 private playing:AbortController|null=null;
 async arm(){
  try{
   const c=this.context??new AudioContext();
   this.context=c;await c.resume();
   return c===this.context&&c.state==='running';
  }catch{return false;}
 }
 close(){
  this.playing?.abort();
  const c=this.context;this.context=null;
  if(c)void c.close().catch(()=>{});
 }
 async play(wave:Uint8Array,signal:AbortSignal){
  const ctx=this.context;
  if(!ctx||ctx.state!=='running'||signal.aborted||document.hidden||this.playing||!isDaluWav(wave))return false;
  const pending=new AbortController();this.playing=pending;
  const combined=AbortSignal.any([signal,pending.signal]),buffer=new ArrayBuffer(wave.length);
  new Uint8Array(buffer).set(wave);
  try{
   const decoded=await ctx.decodeAudioData(buffer);
   if(combined.aborted||document.hidden||ctx!==this.context||ctx.state!=='running')return false;
   const player=ctx.createBufferSource();
   return await new Promise<boolean>(resolve=>{
    let ended=false,timer:ReturnType<typeof setTimeout>|undefined;
    const finish=(ok:boolean)=>{
     if(ended)return;ended=true;if(timer)clearTimeout(timer);
     combined.removeEventListener('abort',cancel);player.onended=null;
     try{player.stop();}catch{}player.disconnect();resolve(ok);
    };
    const cancel=()=>finish(false);
    combined.addEventListener('abort',cancel,{once:true});
    if(combined.aborted||document.hidden){cancel();return;}
    try{
     player.buffer=decoded;player.onended=()=>finish(!combined.aborted);
     player.connect(ctx.destination);timer=setTimeout(cancel,12_000);player.start();
    }catch{cancel();}
   });
  }catch{return false;}
  finally{if(this.playing===pending)this.playing=null;}
 }
}

export class AutoOwnerVoiceControls{
 readonly root=e('section');
 private readonly title=e('strong');
 private readonly note=e('p');
 private readonly state=e('p');
 private readonly start=e('button');
 private readonly stopButton=e('button');
 private readonly options=AUTO_VOICE_SCOPE.map(kind=>({kind,root:e('label'),input:e('input'),caption:e('span')}));
 private locale:UiLocale='zh-CN';
 private eligible=false;
 private shown=false;
 private configured=false;
 private checking=false;
 private pending=false;
 private active=false;
 private controlId:string|null=null;
 private unavailable=false;
 private generation=0;
 private timer:ReturnType<typeof setTimeout>|null=null;
 private audioRun:AbortController|null=null;
 constructor(private readonly client:AutoOwnerVoiceClient,private readonly player:AutoVoicePlayer=new ArmedLocalVoice(),
  private readonly beforeStart:()=>void=()=>{}){
  this.root.className='bw-local-reactions';
  this.state.setAttribute('role','status');
  this.start.type=this.stopButton.type='button';
  for(const o of this.options){o.input.type='checkbox';o.root.append(o.input,o.caption);}
  this.root.append(this.title,this.note,this.state,...this.options.map(o=>o.root),this.start,this.stopButton);
  this.start.addEventListener('click',event=>void this.allow(event));
  this.stopButton.addEventListener('click',event=>{if(event.isTrusted)this.stop();});
  this.paint();
 }
 context(locale:UiLocale,eligible:boolean,shown:boolean){
  const had=this.eligible,opened=this.shown;
  this.locale=locale;this.eligible=eligible;this.shown=shown;
  if(had&&!eligible)this.stop();
  if(eligible&&shown&&(!had||!opened))void this.refresh();
  this.paint();
 }
 get running(){return this.active||this.pending;}
 invalidate(){this.stop();}
 // Focus belongs to new consent, not an existing visible live session.
 private visibleOperator(){return this.eligible&&!document.hidden;}
 private async refresh(){
  if(this.checking||!this.visibleOperator())return;
  this.checking=true;const generation=this.generation;
  try{
   const state=await this.client({op:'status'});
   if(generation!==this.generation||!this.visibleOperator())return;
   this.configured=state.status==='autoStatus'&&state.configured&&state.eligible;
  }catch{this.configured=false;}
  finally{this.checking=false;this.paint();}
 }
 private async allow(event:MouseEvent){
  const scope=this.options.filter(o=>o.input.checked).map(o=>o.kind);
  if(!event.isTrusted||!document.hasFocus()||!scope.length||!this.shown||!this.visibleOperator()||!this.configured||this.pending||this.active)return;
  const controlId=globalThis.crypto?.randomUUID?.();
  if(!controlId){this.unavailable=true;this.paint();return;}
  this.beforeStart();this.controlId=controlId;
  const gen=++this.generation;this.pending=true;this.unavailable=false;this.paint();
  // Called in the click stack. There is no unlock tone or source playback.
  const unlocked=await this.player.arm();
  if(gen!==this.generation)return;
  if(!this.visibleOperator()){this.stop();return;}
  if(!unlocked){this.pending=false;this.controlId=null;this.unavailable=true;this.player.close();this.paint();return;}
  const result=await this.client({op:'autoStart',controlId,scope,confirmAudible:true}).catch(()=>silent);
  if(gen!==this.generation)return;
  if(!this.visibleOperator()){this.stop();return;}
  this.pending=false;this.active=result.status==='active';this.unavailable=!this.active;
  if(!this.active){this.controlId=null;this.player.close();}
  this.paint();
  if(this.active)void this.pulse();
 }
 private stop(){
  const controlId=this.controlId;this.controlId=null;
  this.generation++;this.active=false;this.pending=false;
  if(this.timer!==null)clearTimeout(this.timer);this.timer=null;
  this.audioRun?.abort();this.audioRun=null;this.player.close();
  for(const o of this.options)o.input.checked=false;
  if(controlId)void this.client({op:'autoStop',controlId}).catch(()=>{});
  this.paint();
 }
 private async pulse(){
  this.timer=null;
  const controlId=this.controlId;
  if(!controlId||!this.active||!this.visibleOperator()){this.stop();return;}
  const gen=this.generation;
  let deadline:ReturnType<typeof setTimeout>|undefined;
  const failed=new Promise<AutoVoiceReply>(ok=>{deadline=setTimeout(()=>ok(silent),5500);});
  const state=await Promise.race([this.client({op:'autoPing',controlId}).catch(()=>silent),failed]);
  if(deadline!==undefined)clearTimeout(deadline);
  if(gen!==this.generation)return;
  if(state.status!=='active'||!this.visibleOperator()){this.unavailable=true;this.stop();return;}
  if(!this.audioRun){
   const run=new AbortController();this.audioRun=run;
   const signal=AbortSignal.any([run.signal,AbortSignal.timeout(35_000)]);
   void pullAutomaticWave(this.client,controlId,signal,()=>this.generation===gen&&this.active&&this.visibleOperator(),
    (wave,flight)=>this.player.play(wave,flight)).finally(()=>{if(this.audioRun===run)this.audioRun=null;});
  }
  this.timer=setTimeout(()=>void this.pulse(),1800);
 }
 private paint(){
  const c=AUTO_OWNER_VOICE_COPY[this.locale];
  this.root.hidden=!this.eligible;
  this.title.textContent=c.title;this.note.textContent=c.warning;
  this.start.textContent=c.enable;this.start.hidden=this.active;
  this.start.disabled=!this.configured||this.pending;this.stopButton.textContent=c.stop;this.stopButton.hidden=!this.active;
  this.state.textContent=this.active?c.active:this.pending?c.starting:this.unavailable?c.failed:!this.configured?c.configure:'';
  for(const o of this.options){o.caption.textContent=c[o.kind];o.input.disabled=this.active||this.pending;}
 }
}
