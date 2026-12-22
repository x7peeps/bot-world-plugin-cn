import {LOCAL_REACTION_MENU_COPY} from './i18n-local-reactions.ts';
import {safeLocalReaction,type LocalReaction} from './local-reaction-policy.ts';
import type {LocalReactionCommand,LocalReactionStatus} from '../src/local-reaction-channel.ts';
import type {UiLocale} from '../src/types.ts';

type Reply={status:LocalReactionStatus;reaction:LocalReaction|null};
export type LocalReactionClient=(request:LocalReactionCommand)=>Promise<Reply|null>;
const e=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);

/** Operator-only: confirms an already-live room, never starts a stream. */
export class LocalReactionControls{
 readonly root=e('details');
 private readonly summary=e('summary');
 private readonly stateLine=e('p');
 private readonly note=e('small');
 private readonly test=e('button');
 private readonly enable=e('button');
 private readonly cancel=e('button');
 private readonly pause=e('button');
 private status:LocalReactionStatus={mode:'off',configured:false,armed:false};
 private cue:LocalReaction|null=null;
 private locale:UiLocale='zh-CN';
 private privateMenu=false;
 private operator=false;
 private pending=false;
 private confirming=false;
 private epoch=0;
 private currentRead:Promise<LocalReaction|null>|null=null;
 constructor(private request:LocalReactionClient,private readonly onChange:()=>void){
  this.root.className='bw-local-reactions';
  this.stateLine.setAttribute('role','status');
  [this.test,this.enable,this.pause,this.cancel].forEach(b=>b.type='button');
  this.test.dataset.localReaction='preview';
  this.enable.dataset.localReaction='enable';
  this.pause.dataset.localReaction='pause';
  this.cancel.dataset.localReaction='cancel';
  this.root.append(this.summary,this.stateLine,this.enable,this.cancel,this.pause,this.test,this.note);
  this.root.addEventListener('toggle',()=>{if(this.root.open)void this.read(true);else{this.confirming=false;this.paint();}});
  this.test.addEventListener('click',e=>void this.action('preview',e));
  this.enable.addEventListener('click',e=>void this.action('arm',e));
  this.pause.addEventListener('click',e=>void this.action('pause',e));
  this.cancel.addEventListener('click',e=>{if(e.isTrusted){this.confirming=false;this.paint();}});
  this.paint();
 }
 setMenu(locale:UiLocale,shown:boolean){
  this.locale=locale;this.privateMenu=shown;
  if(!shown){this.confirming=false;this.root.open=false;}
  this.paint();
 }
 setOperator(next:boolean){
  if(this.operator===next)return;
  this.operator=next;
  if(next){this.paint();return;}
  const actionInFlight=this.pending;
  this.pending=false;this.confirming=false;this.cue=null;this.epoch++;
  if(this.status.armed||this.status.mode==='preview'||actionInFlight){
   void this.request({op:'pause'}).catch(()=>null);
  }
  this.status={...this.status,armed:false,mode:'off'};
  this.paint();
 }
 // Called by the existing visible Live Mode repaint cadence. Not a timer
 // running in normal office, and never a DOM event on the capture surface.
 async read(force=false):Promise<LocalReaction|null>{
  if(!this.operator||document.hidden)return null;
  if(!force&&!this.status.armed&&!this.cue&&!(this.privateMenu&&this.root.open))return null;
  if(this.currentRead)return await this.currentRead;
  const own=this.epoch;
  const result=this.request({op:this.status.armed?'lease':'status'}).then(s=>{
   if(own!==this.epoch||!this.operator||this.pending)return this.cue;
   this.adopt(s);return this.cue;
  }).catch(()=>{
   if(own===this.epoch&&!this.pending)this.adopt(null);
   return null;
  });
  this.currentRead=result;
  try{return await result;}finally{if(this.currentRead===result)this.currentRead=null;}
 }
 private async action(op:'arm'|'pause'|'preview',event:MouseEvent){
  if(!event.isTrusted||document.hidden||!this.operator||!this.privateMenu||!this.root.open||this.pending)return;
  if(op==='arm'&&!this.confirming){this.confirming=true;this.paint();return;}
  const own=++this.epoch;
  this.pending=true;this.confirming=false;this.paint();
  try{
   const result=await this.request(op==='arm'?{op,confirmLive:true}:{op});
   if(own===this.epoch&&this.operator){this.adopt(result);this.onChange();}
  }catch{if(own===this.epoch){this.adopt(null);this.onChange();}}
  finally{if(own===this.epoch){this.pending=false;this.paint();}}
 }
 private adopt(reply:Reply|null){
  this.status=reply?.status??{...this.status,armed:false,mode:'off'};
  this.cue=safeLocalReaction(reply?.reaction,Date.now());this.paint();
 }
 private paint(){
  const c=LOCAL_REACTION_MENU_COPY[this.locale],s=this.status;
  this.root.hidden=!this.operator;
  this.summary.textContent=c.title;
  this.stateLine.setAttribute('aria-label',c.label);
  this.stateLine.textContent=s.mode==='live'?c.ready:s.mode==='waiting'?c.waiting:s.mode==='preview'?c.testing:s.configured?c.off:c.configure;
  this.note.textContent=c.note;
  this.test.textContent=c.test;this.test.disabled=this.pending||s.armed||s.mode==='preview';
  this.enable.textContent=this.confirming?c.confirm:c.arm;
  this.enable.hidden=!s.configured||s.armed;this.enable.disabled=this.pending;
  this.cancel.textContent=c.cancel;this.cancel.hidden=!this.confirming;
  this.pause.textContent=c.pause;this.pause.hidden=!s.armed&&s.mode!=='preview';this.pause.disabled=this.pending;
 }
}
