import type {OwnerVoiceCommand,OwnerVoiceLine,OwnerVoiceReply} from '../src/room-owner-voice-service.ts';
import type {CredentialsUiHost} from './live-companion-credentials.ts';
import {REACTION_DURATION_MS,safeOperatorReaction,type OperatorReaction} from './local-reaction-policy.ts';
import type {UiLocale} from '../src/types.ts';
import {OWNER_VOICE_COPY} from './i18n-owner-voice.ts';
import {ConfirmedOwnerVoice,OWNER_VOICE_CHUNK,ROOM_VOICE_MAX_BYTES} from './room-owner-voice.ts';
import {safeCompanionSecret,OWNER_VOICE_SECRET} from './local-integration-settings.ts';
import {LiveLocalAudio} from './live-audio-player.ts';
import {isDaluWav} from './live-wav.ts';
import {AutoOwnerVoiceControls,type AutoOwnerVoiceClient} from './auto-owner-voice-controls.ts';

export type OwnerVoiceClient=(cmd:OwnerVoiceCommand)=>Promise<OwnerVoiceReply>;
const e=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);
const silent={status:'silent'} as const;

/** Bounded in-memory reassembly. No data URL, credential, or network origin
 * enters the frame. Requests all go through the authenticated worker. */
export async function pullConfirmedOwnerWave(client:OwnerVoiceClient,prepare:OwnerVoiceCommand,line:OwnerVoiceLine,
 signal:AbortSignal,allowed:()=>boolean):Promise<Uint8Array|null>{
 if(!allowed()||signal.aborted)return null;
 const cancel=()=>{void client({op:'cancel'}).catch(()=>{});};
 signal.addEventListener('abort',cancel,{once:true});
 const active=()=>!signal.aborted&&allowed();
 let completed=false;
 try{
  const prepared=await client(prepare);
  if(!active()||prepared.status!=='prepared'||prepared.offer.kind!==line.kind||prepared.offer.text!==line.text)return null;
  const wave=await client({op:'commit',ticket:prepared.offer.ticket,confirm:true});
  if(!active()||wave.status!=='wave'||!Number.isSafeInteger(wave.size)||wave.size<44||wave.size>ROOM_VOICE_MAX_BYTES)return null;
  const bytes=new Uint8Array(wave.size);
  for(let offset=0;offset<bytes.length;){
   const part=await client({op:'part',handle:wave.handle,offset});
   const count=Math.min(OWNER_VOICE_CHUNK,bytes.length-offset);
   if(!active()||part.status!=='part'||part.offset!==offset||part.done!==(offset+count===bytes.length)||
     part.data.length!==4*Math.ceil(count/3)||!/^[A-Za-z0-9+/]+={0,2}$/u.test(part.data))return null;
   const binary=atob(part.data);if(binary.length!==count)return null;
   for(let i=0;i<count;i++)bytes[offset+i]=binary.charCodeAt(i);
   offset+=count;
  }
  completed=active()&&isDaluWav(bytes);return completed?bytes:null;
 }catch{return null;}
 finally{signal.removeEventListener('abort',cancel);if(!completed)cancel();}
}

/** Private operator-only controls. Actual local audio may be audible in any
 * independently configured system-audio capture; these controls cannot route it. */
export class OwnerVoiceControls{
 readonly root=e('details');
 private readonly summary=e('summary');
 private readonly note=e('small');
 private readonly state=e('p');
 private readonly enable=e('input');
 private readonly enableLabel=e('label');
 private readonly labelText=e('span');
 private readonly line=e('p');
 private readonly approve=e('button');
 private readonly manual=e('button');
 private readonly secret=e('input');
 private readonly secretLabel=e('label');
 private readonly secretTitle=e('span');
 private readonly save=e('button');
 private readonly remove=e('button');
 private readonly credentialState=e('small');
 private readonly audio=new LiveLocalAudio(async()=>null);
 private readonly voice:ConfirmedOwnerVoice;
 private readonly automatic:AutoOwnerVoiceControls|null;
 private autoEligible=false;
 private locale:UiLocale='zh-CN';
 private shown=false;
 private armed=false;
 private enabled=false;
 private configured=false;
 private canManual=false;
 private manualConfirm=false;
 private busy=false;
 private result:'played'|'silent'|null=null;
 private invokingAt:number|null=null;
 private generation=0;
 private pendingManual:AbortController|null=null;
 constructor(private readonly request:OwnerVoiceClient,private readonly secrets:CredentialsUiHost,
   private readonly manualBubble:(cue:OperatorReaction)=>void,auto?:AutoOwnerVoiceClient,autoStarted?:()=>void){
  this.automatic=auto?new AutoOwnerVoiceControls(auto,undefined,()=>this.stop(),autoStarted):null;
  this.voice=new ConfirmedOwnerVoice((line,signal)=>{
   const at=this.invokingAt;
   return at===null?Promise.resolve(null):pullConfirmedOwnerWave(this.request,{op:'prepare',kind:'room',at},line,signal,()=>this.allowed()&&this.armed);
  },(wave,signal)=>this.audio.playWave(wave,signal),()=>this.allowed()&&this.armed);
  this.root.className='bw-owner-voice-controls';
  this.enable.type='checkbox';this.enableLabel.append(this.enable,this.labelText);
  this.secret.type='password';this.secret.maxLength=252;this.secret.autocomplete='off';this.secret.spellcheck=false;
  this.secretLabel.append(this.secretTitle,this.secret);this.state.setAttribute('role','status');
  this.credentialState.setAttribute('role','status');
  for(const button of [this.approve,this.manual,this.save,this.remove])button.type='button';
  this.root.append(this.summary,this.note,this.state,this.enableLabel,this.line,this.approve,this.manual,
    this.secretLabel,this.save,this.remove,this.credentialState);
  if(this.automatic)this.root.append(this.automatic.root);
  this.root.addEventListener('toggle',()=>{
   if(this.root.open&&this.shown)void this.refresh();else this.stop();
   this.automatic?.context(this.locale,this.autoEligible,this.visible());
  });
  this.enable.addEventListener('change',ev=>{
   if(!ev.isTrusted||!this.visible()||!this.configured||this.automatic?.running){this.enable.checked=this.enabled;return;}
   if(!this.enable.checked){this.stop();return;}
   this.enabled=true;this.voice.setEnabled(true);this.result=null;this.paint();
  });
  this.approve.addEventListener('click',ev=>void this.playOffer(ev));
  this.manual.addEventListener('click',ev=>void this.playManual(ev));
  this.save.addEventListener('click',ev=>void this.writeCredential(ev,false));
  this.remove.addEventListener('click',ev=>void this.writeCredential(ev,true));
  this.paint();
 }
 setContext(locale:UiLocale,shown:boolean,armed:boolean){
  const lost=this.shown&&!shown||this.armed&&!armed;
  this.locale=locale;this.shown=shown;this.armed=armed;
  if(lost){this.stop();if(!shown)this.root.open=false;}
  else this.paint();
 }
 offer(cue:OperatorReaction|null){
  if(cue?.scope==='live'&&this.armed&&this.allowed())this.voice.offer(cue,this.locale);
  this.paint();
 }
 setAutomaticContext(eligible:boolean){
  this.autoEligible=eligible;this.automatic?.context(this.locale,eligible,this.visible());
 }
 get quickMode(){return this.automatic?.quickMode??null;}
 toggleFromGesture(event:Event){return this.automatic?.toggleFromGesture(event);}
 get automaticRunning(){return !!this.automatic?.running;}
 get automaticDiagnostic(){return this.automatic?.diagnostic()??null;}
 unlockAutomatic(event:Event){this.automatic?.unlockFromGesture(event);}
 prepareLiveEntry(event:Event){this.automatic?.prepareLiveEntry(event);}
 observeAutomatic(changed:()=>void){this.automatic?.observe(changed);}
 revealAutomatic(){this.root.open=true;this.automatic?.root.scrollIntoView?.({block:'nearest'});}
 async pauseForRoom(){this.stop();return this.automatic?.pauseForRoom();}
 dropManualConsent(){this.stop();}
 invalidate(){this.stop();this.automatic?.invalidate();}
 captureChanged(){this.automatic?.captureChanged();}
 private visible(){return this.shown&&this.root.open&&!document.hidden&&document.hasFocus();}
 private allowed(){return this.visible()&&this.enabled&&this.configured&&!this.automatic?.running;}
 private async refresh(){
  const gen=this.generation;
  const status=await this.request({op:'status'}).catch(()=>silent);
  if(gen!==this.generation||!this.visible())return;
  this.configured=status.status==='status'&&status.configured;
  this.canManual=status.status==='status'&&status.canManual;
  if(!this.configured&&this.enabled)this.stop();else this.paint();
 }
 private stop(){
  const cancel=this.enabled||this.busy||this.pendingManual!==null;
  this.generation++;this.enabled=false;this.busy=false;this.result=null;this.manualConfirm=false;this.invokingAt=null;
  this.secret.value='';this.credentialState.textContent='';this.pendingManual?.abort();this.pendingManual=null;
  this.voice.setEnabled(false);this.audio.stop();if(cancel)void this.request({op:'cancel'}).catch(()=>{});this.paint();
 }
 private async playOffer(ev:MouseEvent){
  if(!ev.isTrusted||!this.allowed()||!this.armed||this.busy)return;
  const offer=this.voice.inspect();if(!offer)return;
  const gen=this.generation;this.invokingAt=offer.id;this.busy=true;this.result=null;this.paint();
  const played=await this.voice.approve(offer.id,true);
  if(gen===this.generation){this.invokingAt=null;this.busy=false;this.result=played?'played':'silent';this.paint();}
 }
 private async playManual(ev:MouseEvent){
  if(!ev.isTrusted||!this.allowed()||this.armed||!this.canManual||this.busy)return;
  if(!this.manualConfirm){this.manualConfirm=true;this.paint();return;}
  this.manualConfirm=false;this.busy=true;this.result=null;this.paint();
  const now=Date.now(),cue=safeOperatorReaction({kind:'voiceTest',scope:'preview',startsAt:now,endsAt:now+REACTION_DURATION_MS},now);
  if(cue)this.manualBubble(cue);
  const c=new AbortController(),gen=this.generation;
  this.pendingManual=c;
  const signal=AbortSignal.any([c.signal,AbortSignal.timeout(20_000)]);
  const wave=await pullConfirmedOwnerWave(this.request,{op:'prepare',kind:'manual',offAir:true},{kind:'manual',text:OWNER_VOICE_COPY[this.locale].line},
   signal,()=>this.allowed()&&!this.armed&&this.canManual);
  const played=!!wave&&!signal.aborted&&await this.audio.playWave(wave,signal);
  if(this.pendingManual===c)this.pendingManual=null;
  if(gen===this.generation){this.busy=false;this.result=played?'played':'silent';this.paint();}
 }
 private async writeCredential(ev:MouseEvent,remove:boolean){
  if(!ev.isTrusted||!this.visible()||this.busy)return;
  const key=remove?null:safeCompanionSecret(this.secret.value);this.secret.value='';
  const c=OWNER_VOICE_COPY[this.locale];
  if(!remove&&!key){this.credentialState.textContent=c.failed;return;}
  if(this.automatic&&!await this.automatic.forgetPreference()){this.credentialState.textContent=c.failed;return;}
  const gen=this.generation;this.busy=true;this.paint();
  try{
   if(!await this.secrets.feature()||gen!==this.generation||!this.visible()){this.credentialState.textContent=c.failed;return;}
   if(remove)await this.secrets.remove(OWNER_VOICE_SECRET);else await this.secrets.write(OWNER_VOICE_SECRET,key!);
   if(gen!==this.generation||!this.visible())return;
   this.stop();this.credentialState.textContent=remove?c.removed:c.saved;void this.refresh();
  }catch{if(gen===this.generation)this.credentialState.textContent=c.failed;}
  finally{if(gen===this.generation){this.busy=false;this.paint();}}
 }
 private paint(){
  const c=OWNER_VOICE_COPY[this.locale],offer=this.voice.inspect();
  this.summary.textContent=c.title;this.note.textContent=c.note;
  this.state.textContent=this.busy?c.busy:this.result?c[this.result]:this.configured?'':c.stateOff;
  this.labelText.textContent=c.enable;this.enable.checked=this.enabled;this.enable.disabled=!this.configured;
  this.line.hidden=!offer;this.line.textContent=offer?.text??'';
  this.approve.hidden=!offer;this.approve.disabled=this.busy;this.approve.textContent=c.approve;
  this.manual.hidden=!this.enabled||this.armed||!this.canManual;this.manual.disabled=this.busy;
  this.manual.textContent=this.manualConfirm?c.manualConfirm:c.manual;
  this.secretTitle.textContent=c.token;this.save.textContent=c.save;this.remove.textContent=c.remove;
  this.save.disabled=this.remove.disabled=this.busy;
 }
}
