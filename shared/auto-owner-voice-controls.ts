import {AUTO_VOICE_ID,AUTO_VOICE_SCOPE,AUTO_VOICE_ALL_SCOPE,type AutoVoiceKind} from './auto-owner-voice.ts';
import {OWNER_VOICE_CHUNK,ROOM_VOICE_MAX_BYTES} from './room-owner-voice.ts';
import {isDaluWav} from './live-wav.ts';
import {type VoiceAttempt,type VoiceFailure,type VoiceDiagnostic,type CaptureGate} from './live-interaction-status.ts';
import {AUTO_OWNER_VOICE_COPY} from './i18n-owner-voice.ts';
import type {AutoVoiceCommand,AutoVoiceReply} from '../src/auto-owner-voice-service.ts';
import type {UiLocale} from '../src/types.ts';

export type AutoOwnerVoiceClient=(cmd:AutoVoiceCommand)=>Promise<AutoVoiceReply>;
export type AutoVoicePlayer={arm():Promise<boolean>;play(wave:Uint8Array,signal:AbortSignal):Promise<boolean>;close():void;failureReason?():VoiceFailure|null};
const silent={status:'silent'} as const;
const e=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);

export async function pullAutomaticWave(client:AutoOwnerVoiceClient,controlId:string,signal:AbortSignal,active:()=>boolean,
 play:(wav:Uint8Array,signal:AbortSignal)=>Promise<boolean>,observe:(stage:VoiceAttempt)=>void=()=>{},failure:()=>VoiceFailure|null=()=>null):Promise<boolean>{
 const live=()=>!signal.aborted&&active();
 const report=(stage:VoiceAttempt)=>{if(live())observe(stage);};
 const failed=(stage:VoiceAttempt)=>{report(stage);return false;};
 if(!live())return false;
 let handle:string|null=null,received=false;
 try{
  const wave=await client({op:'autoNext',controlId});
  if(wave.status!=='wave'){
   if(wave.status==='silent'&&wave.reason&&['service-busy','service-timeout','service-rejected','service-unavailable','wave-invalid'].includes(wave.reason))report(wave.reason);
   return false;
  }
  if(!AUTO_VOICE_ID.test(wave.handle))return failed('wave-invalid');
  handle=wave.handle;
  if(!live())return false;
  if(!Number.isSafeInteger(wave.size)||wave.size<44||wave.size>ROOM_VOICE_MAX_BYTES)return failed('wave-invalid');
  const bytes=new Uint8Array(wave.size);
  for(let offset=0;offset<bytes.length;){
   if(!live())return false;
   const part=await client({op:'autoPart',controlId,handle,offset});
   const size=Math.min(OWNER_VOICE_CHUNK,bytes.length-offset);
   if(!live())return false;
   if(part.status!=='part'||part.offset!==offset||part.done!==(offset+size===bytes.length)||
    part.data.length!==4*Math.ceil(size/3)||!/^[A-Za-z0-9+/]+={0,2}$/u.test(part.data))return failed('wave-incomplete');
   const raw=atob(part.data);if(raw.length!==size)return failed('wave-incomplete');
   for(let i=0;i<size;i++)bytes[offset+i]=raw.charCodeAt(i);
   offset+=size;
  }
  if(!live())return false;if(!isDaluWav(bytes))return failed('wave-invalid');
  received=true;report('received');
  const played=await play(bytes,signal);
  report(played?'played':failure()??'playback-failed');return played&&live();
 }catch{return failed(received?'playback-failed':handle?'wave-incomplete':'service-unavailable');}
 finally{if(handle)void client({op:'autoDone',controlId,handle}).catch(()=>{});}
}

/** Unlock without playing anything, during the owner’s actual gesture. This
 * local speaker is deliberately absent from the 18767 display. */
export class ArmedLocalVoice implements AutoVoicePlayer{
 private context:AudioContext|null=null;
 private playing:AbortController|null=null;
 private lastFailure:VoiceFailure|null=null;
 failureReason(){return this.lastFailure;}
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
  this.lastFailure=null;
  const ctx=this.context;
  if(!ctx||ctx.state!=='running'){this.lastFailure='context-stopped';return false;}
  if(signal.aborted||document.hidden||this.playing){this.lastFailure='playback-interrupted';return false;}
  if(!isDaluWav(wave)){this.lastFailure='wave-invalid';return false;}
  const pending=new AbortController();this.playing=pending;
  const combined=AbortSignal.any([signal,pending.signal]),buffer=new ArrayBuffer(wave.length);
  new Uint8Array(buffer).set(wave);
  try{
   let decoded:AudioBuffer;
   try{decoded=await ctx.decodeAudioData(buffer);}catch{this.lastFailure='decode-failed';return false;}
   if(combined.aborted||document.hidden||ctx!==this.context){this.lastFailure='playback-interrupted';return false;}
   if(ctx.state!=='running'){this.lastFailure='context-stopped';return false;}
   const player=ctx.createBufferSource();
   return await new Promise<boolean>(resolve=>{
    let ended=false,timer:ReturnType<typeof setTimeout>|undefined;
    const finish=(ok:boolean)=>{
     if(ended)return;ended=true;if(timer)clearTimeout(timer);
     combined.removeEventListener('abort',cancel);player.onended=null;
     try{player.stop();}catch{}player.disconnect();resolve(ok);
    };
    const cancel=()=>{this.lastFailure='playback-interrupted';finish(false);};
    combined.addEventListener('abort',cancel,{once:true});
    if(combined.aborted||document.hidden){cancel();return;}
    try{
     player.buffer=decoded;player.onended=()=>finish(!combined.aborted);
     player.connect(ctx.destination);timer=setTimeout(()=>{this.lastFailure='playback-timeout';finish(false);},12_000);player.start();
    }catch{this.lastFailure='playback-failed';finish(false);}
   });
  }catch{this.lastFailure='playback-failed';return false;}
  finally{if(this.playing===pending)this.playing=null;}
 }
}

/** Private speaker only. The saved preference is read from the worker, never
 * reconstructed from local DOM checkboxes or a public/capture frame. */
export class AutoOwnerVoiceControls{
 readonly root=e('section');
 private readonly title=e('strong');
 private readonly note=e('p');
 private readonly state=e('p');
 private readonly start=e('button');
 private readonly stopButton=e('button');
 private readonly forgetButton=e('button');
 private readonly options=AUTO_VOICE_ALL_SCOPE.map(kind=>({kind,root:e('label'),input:e('input'),caption:e('span')}));
 private locale:UiLocale='zh-CN';
 private eligible=false;
 private shown=false;
 private configured=false;
 private ready=false;
 private checking=false;
 private pending=false;
 private active=false;
 private scope:readonly AutoVoiceKind[]=[];
 private paused=false;
 private controlId:string|null=null;
 private unavailable=false;
 private retryAt:number|null=null;
 private retryDelay=12_000;
 private needsGesture=false;
 private unlocked=false;
 private generation=0;
 private timer:ReturnType<typeof setTimeout>|null=null;
 private statusTimer:ReturnType<typeof setTimeout>|null=null;
 private audioRun:AbortController|null=null;
 private lastAttempt:VoiceDiagnostic['last']=null;
 private gate:CaptureGate='checking';
 private statusKnown=false;
 private entryEnrollment=false;
 private entryUnlock:Promise<boolean>|null=null;
 private changed:()=>void=()=>{};
 unlockFromGesture(event:Event){this.realGesture(event);}
 get quickMode(){return !this.configured||!this.scope.length?null:this.paused?'muted':this.needsGesture?'unlock':'on';}
 async toggleFromGesture(event:Event){
  if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.visibleOperator())return;
  if(this.needsGesture){this.realGesture(event);return;}
  if(!this.paused){if(this.scope.length)await this.pauseForRoom();return;}
  if(!this.scope.length||this.running)return;
  this.entryUnlock=this.unlock();
  const reply=await this.client({op:'resumeDefault',confirmAudible:true}).catch(()=>silent);
  if(reply.status==='saved'&&this.visibleOperator()){this.paused=false;this.unavailable=false;this.clearServiceRetry();this.needsGesture=false;this.paint();void this.refresh();}
  else{this.player.close();this.entryUnlock=null;this.paint();}
 }
 prepareLiveEntry(event:Event){
  if(!event.isTrusted||document.hidden||!document.hasFocus())return;
  this.entryEnrollment=true;this.unavailable=false;this.clearServiceRetry();this.needsGesture=false;
  // Synchronously call AudioContext.resume inside the entry click. No audio
  // is synthesized or played here; worker checks durable configuration/room.
  this.entryUnlock=this.unlock();
 }
 observe(changed:()=>void){this.changed=changed;}
 diagnostic():VoiceDiagnostic{
  const state=this.active?'active':this.pending?'starting':this.paused?'paused':this.needsGesture?'unlock':this.unavailable?'blocked':
   !this.statusKnown?'checking':!this.configured?'unconfigured':!this.scope.length?'ungranted':'waiting-room';
  return {gate:this.gate,state,last:this.lastAttempt};
 }
 private readonly realGesture=(ev:Event)=>{
  if(!ev.isTrusted||!this.needsGesture||!document.hasFocus()||!this.visibleOperator()||!this.ready)return;
  this.needsGesture=false;this.unavailable=false;this.clearGesture();void this.resume();
 };
 constructor(private readonly client:AutoOwnerVoiceClient,private readonly player:AutoVoicePlayer=new ArmedLocalVoice(),
  private readonly beforeStart:()=>void=()=>{},private readonly onStarted:()=>void=()=>{}){
  this.root.className='bw-local-reactions';
  this.state.setAttribute('role','status');
  this.start.type=this.stopButton.type=this.forgetButton.type='button';
  for(const o of this.options){o.input.type='checkbox';o.root.append(o.input,o.caption);}
  this.root.append(this.title,this.note,this.state,...this.options.map(o=>o.root),this.start,this.stopButton,this.forgetButton);
  this.start.addEventListener('click',event=>void this.allow(event));
  this.stopButton.addEventListener('click',event=>{if(event.isTrusted&&this.visibleOperator()&&document.hasFocus())void this.pauseForRoom();});
  this.forgetButton.addEventListener('click',event=>{if(event.isTrusted&&this.shown&&document.hasFocus()&&!document.hidden)void this.forgetPreference();});
  this.paint();
 }
 context(locale:UiLocale,eligible:boolean,shown:boolean){
  const had=this.eligible,opened=this.shown;
  this.locale=locale;this.eligible=eligible;this.shown=shown;
  if(had&&!eligible){this.stop();this.entryEnrollment=false;this.entryUnlock=null;this.unavailable=false;this.clearServiceRetry();this.ready=false;}
  if(!this.visibleContext()){this.clearStatus();this.clearGesture();}
  else if((eligible&&!had||shown&&!opened)&&!this.running)void this.refresh();
  this.paint();
 }
 get running(){return this.active||this.pending;}
 invalidate(){this.stop();this.clearStatus();this.ready=false;}
 captureChanged(){this.unavailable=false;this.clearServiceRetry();this.ready=false;this.gate='checking';this.lastAttempt=null;this.statusKnown=false;this.scheduleStatus();this.paint();}
 private deferServiceRetry(){this.unavailable=true;this.retryAt=Date.now()+this.retryDelay;this.retryDelay=Math.min(60_000,this.retryDelay*2);}
 private clearServiceRetry(){this.retryAt=null;this.retryDelay=12_000;}
 private visibleOperator(){return this.eligible&&!document.hidden;}
 private visibleContext(){return (this.eligible||this.shown)&&!document.hidden;}
 private clearStatus(){if(this.statusTimer!==null)clearTimeout(this.statusTimer);this.statusTimer=null;}
 private scheduleStatus(){
  this.clearStatus();if(this.visibleContext()&&!this.running)this.statusTimer=setTimeout(()=>void this.refresh(),2200);
 }
 private clearGesture(){
  document.removeEventListener?.('pointerdown',this.realGesture,true);
  document.removeEventListener?.('keydown',this.realGesture,true);
 }
 private waitGesture(){
  this.clearGesture();this.needsGesture=true;
  document.addEventListener?.('pointerdown',this.realGesture,true);document.addEventListener?.('keydown',this.realGesture,true);
 }
 private setScope(scope:readonly AutoVoiceKind[]){
  if(scope.join(',')!==this.scope.join(','))for(const o of this.options)o.input.checked=scope.includes(o.kind);
  this.scope=[...scope];
 }
 private async refresh(){
  this.clearStatus();
  if(this.checking||!this.visibleContext()||this.running)return;
  this.checking=true;const generation=this.generation;
  try{
   const state=await this.client({op:'status'});
   if(generation!==this.generation||!this.visibleContext())return;
   if(state.status!=='autoStatus'){this.configured=false;this.ready=false;this.statusKnown=false;this.gate='checking';return;}
   this.statusKnown=true;this.gate=state.captureGate??'checking';this.configured=state.configured;
   this.setScope(state.defaultScope??[]);this.paused=state.pausedForRoom===true;
   if(this.entryEnrollment&&this.visibleOperator()&&state.canEnrollEntry===true&&!this.scope.length){
    this.entryEnrollment=false;
    const saved=await this.client({op:'enrollEntry',confirmAudible:true}).catch(()=>silent);
    if(generation!==this.generation||!this.visibleOperator())return;
    if(saved.status==='saved'){this.setScope(AUTO_VOICE_SCOPE);this.unavailable=false;}
    // Reload the persisted scope and verified room from the worker rather
    // than pretending service availability on a saved setting.
    return;
   }
   if(state.defaultScope?.length)this.entryEnrollment=false;
   const ready=this.configured&&state.resumeReady===true&&!!this.scope.length&&!this.paused;
   if(!ready&&this.ready){this.unavailable=false;this.clearServiceRetry();this.needsGesture=false;this.clearGesture();}
   this.ready=ready;
   if(ready&&this.unavailable&&this.retryAt!==null&&Date.now()>=this.retryAt){this.unavailable=false;this.retryAt=null;}
   // Never take over a still-live control ID from another page instance. The
   // old lease will revoke/expire; a subsequent private read can then resume.
   if(ready&&!state.active&&this.visibleOperator()&&!this.unavailable&&!this.needsGesture)void this.resume();
  }catch{this.configured=false;this.ready=false;this.statusKnown=false;this.gate='checking';}
  finally{this.checking=false;this.paint();this.scheduleStatus();}
 }
 private async unlock(){
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const result=await Promise.race([this.player.arm().catch(()=>false),new Promise<boolean>(r=>{timer=setTimeout(()=>r(false),1500);})]);
   if(!result)this.player.close();return result;
  }finally{if(timer!==undefined)clearTimeout(timer);}
 }
 private async allow(event:MouseEvent){
  const scope=this.options.filter(o=>o.input.checked).map(o=>o.kind);
  if(!event.isTrusted||!document.hasFocus()||document.hidden||!scope.length||!this.shown||!this.configured||this.running)return;
  this.beforeStart();this.clearGesture();this.clearStatus();
  const gen=++this.generation;this.pending=true;this.unavailable=false;this.needsGesture=false;this.paint();
  // Call arm inside the actual owner click stack, with no test sound. It is
  // not required for saving the consent; a future host may allow playback.
  const audio=this.visibleOperator()?this.unlock():Promise.resolve(false);
  const saved=await this.client({op:'saveDefault',scope,confirmAudible:true}).catch(()=>silent);
  const unlocked=await audio;
  if(gen!==this.generation){this.player.close();return;}
  this.pending=false;this.unlocked=unlocked&&this.visibleOperator();
  if(!this.unlocked)this.player.close();
  if(saved.status!=='saved'){this.unavailable=true;this.paint();return;}
  this.lastAttempt=null;this.clearServiceRetry();this.setScope(scope);this.paused=false;this.ready=false;this.paint();void this.refresh();
 }
 private async resume(){
  if(!this.visibleOperator()||!this.ready||!this.scope.length||this.paused||this.running)return;
  const controlId=globalThis.crypto?.randomUUID?.();
  if(!controlId){this.unavailable=true;this.paint();return;}
  this.beforeStart();this.clearStatus();this.clearGesture();this.controlId=controlId;
  const gen=++this.generation;this.pending=true;this.unavailable=false;this.paint();
  const unlocked=this.unlocked||await (this.entryUnlock??this.unlock());this.entryUnlock=null;this.unlocked=false;
  if(gen!==this.generation)return;
  if(!this.visibleOperator()){this.stop();return;}
  if(!unlocked){
   // Browser autoplay policy cannot be bypassed. The already saved consent is
   // unchanged; wait for the next ordinary trusted input in this private pane.
   this.pending=false;this.controlId=null;this.waitGesture();this.paint();this.scheduleStatus();return;
  }
  const result=await this.client({op:'autoResume',controlId}).catch(()=>silent);
  if(gen!==this.generation)return;
  if(!this.visibleOperator()){this.stop();return;}
  this.pending=false;this.active=result.status==='active';this.unavailable=!this.active;
  if(!this.active){this.deferServiceRetry();this.controlId=null;this.player.close();}else this.clearServiceRetry();
  this.paint();
  if(this.active){this.onStarted();void this.pulse();}else this.scheduleStatus();
 }
 async pauseForRoom(){
  this.entryEnrollment=false;this.entryUnlock=null;this.clearServiceRetry();this.stop();this.paused=true;this.ready=false;this.clearStatus();
  const result=await this.client({op:'pauseDefault'}).catch(()=>silent);
  if(result.status!=='saved')this.unavailable=true;
  this.paint();this.scheduleStatus();return result.status==='saved';
 }
 async forgetPreference(){
  this.entryEnrollment=false;this.entryUnlock=null;this.clearServiceRetry();this.stop();this.clearStatus();this.ready=false;this.lastAttempt=null;this.setScope([]);this.paused=false;
  const result=await this.client({op:'forgetDefault'}).catch(()=>silent);
  if(result.status!=='saved')this.unavailable=true;
  this.paint();this.scheduleStatus();return result.status==='saved';
 }
 private stop(){
  const controlId=this.controlId;this.controlId=null;
  if(this.lastAttempt?.kind==='received')this.lastAttempt={kind:'playback-interrupted',at:Date.now()};
  this.generation++;this.active=false;this.pending=false;this.unlocked=false;this.needsGesture=false;this.clearGesture();
  if(this.timer!==null)clearTimeout(this.timer);this.timer=null;
  this.audioRun?.abort();this.audioRun=null;this.player.close();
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
  if(state.status!=='active'||!this.visibleOperator()){if(this.visibleOperator())this.deferServiceRetry();this.stop();this.scheduleStatus();return;}
  if(!this.audioRun){
   const run=new AbortController();this.audioRun=run;
   const signal=AbortSignal.any([run.signal,AbortSignal.timeout(35_000)]);
   void pullAutomaticWave(this.client,controlId,signal,()=>this.generation===gen&&this.active&&this.visibleOperator(),
    (wave,flight)=>this.player.play(wave,flight),kind=>{if(this.generation===gen&&this.active&&this.visibleOperator()){this.lastAttempt={kind,at:Date.now()};this.paint();}},
    ()=>this.player.failureReason?.()??null).finally(()=>{if(this.audioRun===run)this.audioRun=null;});
  }
  this.timer=setTimeout(()=>void this.pulse(),1800);
 }
 private paint(){
  const c=AUTO_OWNER_VOICE_COPY[this.locale];
  this.root.hidden=!this.eligible&&!this.shown;
  this.title.textContent=c.title;this.note.textContent=c.warning;
  this.start.textContent=c.enable;this.start.hidden=this.active;
  this.start.disabled=!this.configured||this.pending;this.stopButton.textContent=c.stop;
  this.stopButton.hidden=!this.eligible||!this.scope.length||this.paused;this.stopButton.disabled=this.pending;
  this.forgetButton.textContent=c.forget;this.forgetButton.hidden=!this.scope.length;this.forgetButton.disabled=this.pending;
  this.state.textContent=this.active?c.active:this.pending?c.starting:this.unavailable?c.failed:this.paused?c.paused:this.needsGesture?c.gesture:
   this.scope.length?c.remembered:!this.configured?c.configure:'';
  for(const o of this.options){o.caption.textContent=c[o.kind];o.input.disabled=this.active||this.pending;}
  this.changed();
 }
}
