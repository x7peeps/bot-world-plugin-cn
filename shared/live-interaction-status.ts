import type {UiLocale} from '../src/types.ts';
import type {CaptureOutputStatus} from '../src/live-output-server.ts';
import {setTooltip} from './tooltip.ts';

export type CaptureGate='checking'|'not-ready'|'unowned'|'other'|'blocked'|'owner';
export type VoiceFailure='service-busy'|'service-timeout'|'service-rejected'|'service-unavailable'|'wave-invalid'|'wave-incomplete'|'context-stopped'|'decode-failed'|'playback-failed'|'playback-timeout'|'playback-interrupted';
export type VoiceAttempt=VoiceFailure|'received'|'played';
export type VoiceUiState='checking'|'unconfigured'|'ungranted'|'waiting-room'|'unlock'|'starting'|'active'|'paused'|'blocked';
export type VoiceDiagnostic={gate:CaptureGate;state:VoiceUiState;last:{kind:VoiceAttempt;at:number}|null};
export type InteractionDiagnostic={mode:'off'|'preview'|'waiting'|'live';automatic:boolean;hasFreshEffect:boolean;configured?:boolean;armBlocked?:boolean;failed?:boolean;voice:VoiceDiagnostic|null};
export function captureGate(status:CaptureOutputStatus):CaptureGate{
 return status.phase!=='ready'?'not-ready':status.rehearsal?'blocked':status.canManage===true?'owner':status.canAdopt?'unowned':'other';
}
import {LIVE_INTERACTION_COPY} from './i18n-live-interaction.ts';
type Copy=typeof LIVE_INTERACTION_COPY['zh-CN'];
const voiceKey:Record<VoiceUiState,keyof Copy>={checking:'voiceChecking',unconfigured:'unconfigured',ungranted:'ungranted','waiting-room':'waiting-room',unlock:'unlock',starting:'starting',active:'active',paused:'paused',blocked:'voiceBlocked'};
type EntryAction='enter'|'adopt'|'confirm'|'voice'|'unlock'|'inspect';
const element=<K extends keyof HTMLElementTagNameMap>(kind:K)=>document.createElement(kind);
/** Read-only summary of the existing controls. No polls, new authorization,
 * device introspection, autoplay or public state originate here. */
export class LiveInteractionEntry{
 readonly root=element('section');
 readonly action=element('button');
 private readonly title=element('strong');
 private readonly visual=element('p');
 private readonly voice=element('p');
 private readonly result=element('p');
 private readonly hint=element('small');
 private readonly note=element('small');
 private trigger:HTMLButtonElement|null=null;
 private next:EntryAction|null=null;
 private lastPaint='';
 private fullTooltip='';
 get tooltip(){return this.fullTooltip;}
 constructor(private readonly act:(action:EntryAction,event:MouseEvent)=>void){
  this.root.className='bw-live-interaction-status';
  this.title.className='bw-live-status-title';this.visual.className='bw-live-status-visual';this.voice.className='bw-live-status-voice';
  this.result.className='bw-live-status-result';this.note.className='bw-live-status-note';this.root.setAttribute('role','group');
  this.visual.setAttribute('role','status');this.voice.setAttribute('role','status');this.result.setAttribute('role','status');
  this.action.type='button';this.action.addEventListener('click',event=>{if(event.isTrusted&&this.next&&!document.hidden&&document.hasFocus())this.act(this.next,event);});
  this.root.append(this.title,this.visual,this.voice,this.result,this.hint,this.action,this.note);
 }
 attach(trigger:HTMLButtonElement){this.trigger=trigger;this.lastPaint='';}
 paint(locale:UiLocale,live:boolean,gate:CaptureGate,d:InteractionDiagnostic|null){
  const c=LIVE_INTERACTION_COPY[locale],v=d?.voice;
  const stamp=JSON.stringify([locale,live,gate,d]);if(stamp===this.lastPaint)return;this.lastPaint=stamp;
  let status:keyof Copy='checking',next:EntryAction|null=null;
  if(!live){status='notLive';next='enter';}
  else if(gate==='not-ready'){status='notReady';next='inspect';}
  else if(gate==='unowned'){status='unowned';next='adopt';}
  else if(gate==='other')status='other';
  else if(gate==='blocked')status='blocked';
  else if(gate==='owner'){
   if(d?.configured===false)status='bridgeOff';
   else if(d?.armBlocked||d?.failed){status='reactionBlocked';next='confirm';}
   else if(!d?.automatic){status='confirm';next='confirm';}
   else if(d.mode!=='live')status='verify';
   else status=d.hasFreshEffect?'reacting':'waiting';
  }
  const voice=voiceKey[v?.state??'checking'];
  let label:keyof Copy=status;
  if(live&&gate==='owner'){
   if(v?.state==='unlock'){next='unlock';label='unlock';}
   else if(d?.automatic&&d.mode==='live'){
    label=voice;
    next='voice';
    if(v?.state==='active'&&v.last?.kind==='played')label='played';
    else if(v?.state==='active'&&v.last&&v.last.kind!=='received')label=v.last.kind;
   }
  }
  this.root.setAttribute('aria-label',c.title);
  this.title.textContent=c.title;this.visual.textContent=c[status];this.voice.textContent=c[voice];
  this.result.hidden=!v?.last;this.result.textContent=v?.last?new Date(v.last.at).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · '+c[v.last.kind]:'';
  this.hint.hidden=gate!=='other'||!live;this.hint.textContent=c.otherHint;
  this.note.textContent=c.audioNote;
  this.next=next;this.action.dataset.entryAction=next??'';this.action.hidden=!next;this.action.textContent=next?c[({enter:'enterAction',adopt:'adoptAction',confirm:'confirmAction',voice:'voiceAction',unlock:'unlockAction',inspect:'inspectAction'} as const)[next]]:'';
  if(this.trigger){
   // Compact text stays in the original scrolling/hover toolbar.
   this.trigger.setAttribute('data-interaction-status',String(label));
   const compact=label==='played'?c.badgePlayed:label==='context-stopped'||label==='decode-failed'?c.badgeNotPlayed:
    label==='playback-interrupted'||label==='playback-failed'||label==='playback-timeout'?c.badgeIncomplete:
    label==='wave-invalid'||label==='wave-incomplete'?c.badgeWave:
    label==='service-busy'||label==='service-timeout'||label==='service-rejected'||label==='service-unavailable'?c.badgeService:c[label];
   const badge=c.badgeTitle+' · '+compact,accessible=c.title+' · '+c[label];
   if(this.trigger.getAttribute?.('data-live-icon')!=='true'&&this.trigger.textContent!==badge)this.trigger.textContent=badge;
   this.trigger.setAttribute('aria-label',accessible);
   this.fullTooltip=accessible+(label!==status?' · '+c[status]:'')+' · '+c[voice];
   setTooltip(this.trigger,this.fullTooltip);
  }
 }
}
