import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {safeVoteView,type VoteView} from './room-vote.ts';
import {readAdvisorPublicVisual,type AdvisorPublicVisual} from './advisor-gesture-policy.ts';
import {ADVISOR_ROOM_COPY,LOCAL_ANSWER_REVIEW_COPY,LOCAL_REACTION_ARM_COPY,LOCAL_REACTION_MENU_COPY,OWNER_GESTURE_COPY,PUBLIC_FIXED_COPY,AUTO_ROOM_COPY,QUICK_VOICE_COPY} from './i18n-local-reactions.ts';
import {ownerPreviewReaction,PUBLIC_FIXED_ACTIONS,type PublicFixedAction,OWNER_PREVIEW_GESTURES,safeOperatorReaction,safeOwnerReactionPulse,safeRoomAnswerReview,type OperatorReaction,type OwnerPreviewGesture,type OwnerReactionPulse,type RoomAnswerReview} from './local-reaction-policy.ts';
import type {LocalReactionArmBlock,LocalReactionCommand,LocalReactionStatus} from '../src/local-reaction-channel.ts';
import type {UiLocale} from '../src/types.ts';
import {OwnerVoiceControls,type OwnerVoiceClient} from './room-owner-voice-controls.ts';
import type {AutoOwnerVoiceClient} from './auto-owner-voice-controls.ts';
import type {CredentialsUiHost} from './live-companion-credentials.ts';

type Reply={status:LocalReactionStatus;reaction:OperatorReaction|null;pulse?:OwnerReactionPulse;review?:RoomAnswerReview|null;publicReviewEnabled?:boolean;published?:boolean;armBlock?:LocalReactionArmBlock;advisorAssigned?:boolean;advisor?:AdvisorPublicVisual;voteSupported?:boolean;vote?:VoteView};
export type LocalReactionClient=(request:LocalReactionCommand)=>Promise<Reply|null>;
const e=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);

/** Operator-only: confirms an already-live room, never starts a stream. */
export class LocalReactionControls{
 readonly root=e('details');
 readonly fixedBar=e('section');
 private readonly fixedTools=e('section');
 private readonly fixedPicker=e('select');
 private readonly fixedShow=e('button');
 private readonly quickActions=['enter','thanks','heart','wave'] as const;
 private readonly quickButtons=this.quickActions.map(()=>e('button'));
 private readonly fixedResult=e('p');
 private readonly voteButton=e('button');
 private readonly voteNote=e('small');
 private voteSupported=false;private vote:VoteView|undefined;
 private readonly automatic=e('button');
 private readonly quickMute=e('button');
 private readonly automaticState=e('p');
 private readonly automaticNote=e('small');
 private readonly advisorButton=e('button');
 private readonly advisorHint=e('small');
 private readonly advisorStatus=e('p');
 private advisorAssigned=false;
 private advisorCue:AdvisorPublicVisual|null=null;
 private advisorFailed=false;
 private liveView=false;
 private automaticView=false;
 private autoStopped=false;
 private autoGrantPending=false;
 private entryRequested=false;
 private enteredByGesture=false;
 private fixedReady=false;
 private fixedPending=false;
 private fixedSent=false;
 private fixedSequence=0;
 private readonly summary=e('summary');
 private readonly stateLine=e('p');
 private readonly note=e('small');
 private readonly test=e('button');
 private readonly enable=e('button');
 private readonly cancel=e('button');
 private readonly pause=e('button');
 private readonly approval=e('section');
 private readonly reviewLabel=e('small');
 private readonly reviewText=e('p');
 private readonly publish=e('button');
 private readonly publishResult=e('small');
 private readonly gestures=e('section');
 private readonly gestureLabel=e('small');
 private readonly gestureButtons=OWNER_PREVIEW_GESTURES.map(()=>e('button'));
 private readonly voice:OwnerVoiceControls|null;
 private statusKnown=false;
 private statusChanged:()=>void=()=>{};
 observeStatus(changed:()=>void){this.statusChanged=changed;this.voice?.observeAutomatic(()=>{this.paintFixed();changed();});}
 get isLiveArmed(){return this.status.armed===true&&this.status.mode==='live';}
 get diagnostic(){return {mode:this.status.mode,automatic:this.status.automatic===true,hasFreshEffect:this.status.hasFreshEffect===true,...(this.statusKnown?{configured:this.status.configured}:{}),armBlocked:this.armBlock!==null,failed:this.armFailed,voice:this.voice?.automaticDiagnostic??null};}
 revealAutomaticConfirmation(){if(!this.fixedBar.hidden&&!this.automatic.hidden&&!this.automatic.disabled)this.automatic.focus({preventScroll:false});}
 revealVoice(){if(this.operator){this.root.open=true;this.voice?.revealAutomatic();}}
 unlockVoice(event:Event){this.voice?.unlockAutomatic(event);}
 prepareLiveEntry(event:Event){
  if(!event.isTrusted||document.hidden||!document.hasFocus())return;
  this.entryRequested=true;this.enteredByGesture=true;this.autoStopped=false;this.voice?.prepareLiveEntry(event);
 }
 private status:LocalReactionStatus={mode:'off',configured:false,armed:false};
 private cue:OperatorReaction|null=null;
 private manualCue:OperatorReaction|null=null;
 private pulse:OwnerReactionPulse|null=null;
 private locale:UiLocale='zh-CN';
 private privateMenu=false;
 private operator=false;
 private pending=false;
 private confirming=false;
 private armBlock:LocalReactionArmBlock|null=null;
 private armFailed=false;
 private review:RoomAnswerReview|null=null;
 private reviewing:number|null=null;
 private publication:'published'|'failed'|null=null;
 private epoch=0;
 private currentRead:Promise<OperatorReaction|null>|null=null;
 private wake:ReturnType<typeof setTimeout>|null=null;
 constructor(private request:LocalReactionClient,private readonly onChange:(cue:OperatorReaction|null,pulse:OwnerReactionPulse|null,advisor:AdvisorPublicVisual|null)=>void,
   voice?:{request:OwnerVoiceClient;secrets:CredentialsUiHost;auto?:AutoOwnerVoiceClient},private readonly fixedBot:()=>string|null=()=>null){
  this.voice=voice?new OwnerVoiceControls(voice.request,voice.secrets,cue=>{
   this.manualCue=cue;this.emit();this.schedule();
  },voice.auto,()=>{if(this.automaticView&&this.liveView&&!document.hidden){this.setOperator(true);void this.read(true);}}):null;
  this.root.className='bw-local-reactions';
  this.fixedBar.className='bw-local-reactions bw-live-automatic-core';
  this.fixedTools.className='bw-live-fixed-tools';
  this.fixedBar.hidden=true;
  this.fixedShow.type='button';this.fixedResult.setAttribute('role','status');
  for(const action of PUBLIC_FIXED_ACTIONS){
    const option=e('option');option.value=action;this.fixedPicker.append(option);
  }
  this.automatic.type='button';this.automatic.dataset.localReaction='auto';this.automaticState.setAttribute('role','status');
  this.automatic.addEventListener('click',ev=>void this.action(this.status.automatic?'pause':'autoArm',ev));
  this.automatic.setAttribute('aria-describedby','bw-auto-reaction-session-note');
  this.automaticNote.id='bw-auto-reaction-session-note';
  this.advisorButton.type='button';this.advisorButton.dataset.localReaction='advisor';
  this.advisorStatus.setAttribute('role','status');
  this.advisorButton.addEventListener('click',ev=>void this.toggleAdvisor(ev));
  this.quickButtons.forEach((b,i)=>{
    b.type='button';b.dataset.liveQuickAction=this.quickActions[i];
    b.addEventListener('click',event=>void this.showFixed(event,this.quickActions[i]));
  });
  const quick=e('div');quick.className='bw-live-capture-actions';quick.append(...this.quickButtons);
  this.quickMute.type='button';this.quickMute.dataset.liveQuickAction='mute';this.quickMute.addEventListener('click',ev=>void this.voice?.toggleFromGesture(ev));
  this.voteButton.type='button';this.voteButton.dataset.localReaction='vote';
  this.voteButton.addEventListener('click',async ev=>{
   if(!ev.isTrusted||!this.privateMenu||!this.operator||!this.liveView||document.hidden||!document.hasFocus()||this.pending||!this.voteSupported||!this.status.automatic||this.status.mode!=='live')return;
   const gen=this.epoch;this.pending=true;try{const r=await this.request({op:this.vote?'voteStop':'voteStart'});if(gen===this.epoch&&this.operator&&this.liveView)this.adopt(r);}catch{}finally{if(gen===this.epoch){this.pending=false;this.paint();}}
  });
  this.fixedBar.append(this.automatic,this.quickMute,quick,this.voteButton);
  this.fixedTools.append(this.automaticNote,this.automaticState,this.fixedPicker,this.fixedShow,this.fixedResult,
    this.advisorButton,this.advisorHint,this.advisorStatus,this.voteNote);
  this.fixedShow.addEventListener('click',ev=>void this.showFixed(ev));
  this.stateLine.setAttribute('role','status');
  [this.test,this.enable,this.pause,this.cancel].forEach(b=>b.type='button');
  this.test.dataset.localReaction='preview';
  this.enable.dataset.localReaction='enable';
  this.pause.dataset.localReaction='pause';
  this.cancel.dataset.localReaction='cancel';
  this.publish.type='button';this.publish.dataset.localReaction='publish-answer';
  this.publishResult.setAttribute('role','status');this.approval.className='bw-room-answer-review';
  this.approval.append(this.reviewLabel,this.reviewText,this.publish,this.publishResult);
  this.gestures.className='bw-owner-gesture-preview';
  this.gestures.append(this.gestureLabel,...this.gestureButtons);
  OWNER_PREVIEW_GESTURES.forEach((kind,i)=>{
   const button=this.gestureButtons[i];button.type='button';button.dataset.ownerPreview=kind;
   button.addEventListener('click',ev=>this.manualPreview(kind,ev));
  });
  this.root.append(this.summary,this.stateLine,this.enable,this.cancel,this.pause,this.test,this.note,this.approval,this.fixedTools,this.gestures);
  if(this.voice)this.root.append(this.voice.root);
  this.publish.addEventListener('click',ev=>void this.publishAnswer(ev));
  this.root.addEventListener('toggle',()=>{if(this.root.open)void this.read(true);else{this.confirming=false;this.reviewing=null;this.publication=null;this.clearManual();this.paint();}});
  this.test.addEventListener('click',e=>void this.action('preview',e));
  this.enable.addEventListener('click',e=>void this.action('arm',e));
  this.pause.addEventListener('click',e=>void this.action('pause',e));
  this.cancel.addEventListener('click',e=>{if(e.isTrusted){this.confirming=false;this.paint();}});
  this.paint();
 }
 setLiveView(open:boolean){
  if(this.liveView===open)return;
  this.liveView=open;this.autoStopped=false;
  if(!open){this.enteredByGesture=false;this.entryRequested=false;this.automaticView=false;this.setOperator(false);}
  this.paint();if(open&&this.operator&&this.enteredByGesture)void this.read(true);
 }
 setAutomaticView(visible:boolean){
  if(this.automaticView===visible)return;
  this.automaticView=visible;this.paint();if(visible&&this.operator&&this.enteredByGesture)void this.read(true);
 }
 setFixedReady(ready:boolean){
  this.fixedReady=ready;this.paintFixed();
 }
 private paintFixed(){
  const c=PUBLIC_FIXED_COPY[this.locale];
  this.fixedBar.hidden=!this.privateMenu||!this.operator||!this.fixedReady;
  this.fixedTools.hidden=this.fixedBar.hidden;
  this.fixedPicker.setAttribute('aria-label',c.title);
  PUBLIC_FIXED_ACTIONS.forEach((action,i)=>{
    const option=this.fixedPicker.options?.item(i);
    if(option)option.textContent=c[action];
  });
  this.fixedShow.textContent=c.show;this.fixedShow.disabled=this.fixedPending;
  this.quickButtons.forEach((b,i)=>{const action=this.quickActions[i];b.textContent=c[action];b.setAttribute('aria-label',c[action]);b.disabled=this.fixedPending||this.fixedBar.hidden;});
  const a=AUTO_ROOM_COPY[this.locale],s=this.status;
  this.automatic.hidden=!this.liveView||s.armed&&!s.automatic;
  this.fixedBar.hidden=this.fixedTools.hidden||this.automatic.hidden;
  this.automatic.textContent=s.automatic?a.pause:a.enable;
  const voiceMode=this.voice?.quickMode,labels=QUICK_VOICE_COPY[this.locale];
  this.quickMute.hidden=this.fixedBar.hidden||!voiceMode;
  this.quickMute.textContent=labels[voiceMode??'on'];
  this.quickMute.setAttribute('aria-label',this.quickMute.textContent);
  this.quickMute.disabled=this.pending||!s.automatic&&voiceMode==='muted';
  this.automaticNote.hidden=this.automatic.hidden;this.automaticNote.textContent=a.continuity;
  this.automatic.title=a.continuity;
  this.automatic.disabled=this.pending||!s.automatic&&(!s.configured||this.armBlock!==null);
  const poll=LIVE_CONTENT_COPY[this.locale];
  this.voteButton.hidden=!this.liveView||!s.automatic||s.mode!=='live'||!this.voteSupported;
  this.voteNote.hidden=!this.liveView||!s.automatic||s.mode!=='live'||this.voteSupported;this.voteNote.textContent=poll.voteWaiting;
  this.voteButton.disabled=this.pending||!this.voteSupported;
  this.voteButton.textContent=this.voteSupported?(this.vote?poll.voteStop+' · A '+this.vote.a+' / B '+this.vote.b:poll.voteStart):poll.voteWaiting;
  this.voteButton.setAttribute('aria-label',this.voteButton.textContent);
  this.automaticState.hidden=!this.liveView||!s.automatic&&!this.autoStopped&&!this.armBlock;
  this.automaticState.textContent=s.automatic?(s.mode==='live'?a.active:a.waiting):
   this.armBlock?LOCAL_REACTION_ARM_COPY[this.locale][this.armBlock]:this.autoStopped?a.stop:'';
  const advisor=ADVISOR_ROOM_COPY[this.locale];
  this.advisorButton.hidden=this.advisorHint.hidden=!this.liveView||!s.automatic;
  this.advisorStatus.hidden=this.advisorButton.hidden||!this.advisorAssigned&&!this.advisorFailed;
  this.advisorButton.disabled=this.pending||!this.advisorAssigned&&s.mode!=='live';
  this.advisorButton.textContent=this.advisorAssigned?advisor.stop:advisor.start;
  this.advisorHint.textContent=advisor.hint;
  this.advisorStatus.textContent=this.advisorFailed?advisor.blocked:advisor.ready;
 }
 private async toggleAdvisor(event:MouseEvent){
  if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.privateMenu||!this.operator||!this.liveView||
    !this.fixedReady||!this.status.automatic||this.pending)return;
  const botId=this.advisorAssigned?null:this.fixedBot();
  if(!this.advisorAssigned&&!botId){this.advisorFailed=true;this.paint();return;}
  const own=++this.epoch;this.pending=true;this.advisorFailed=false;this.paint();
  try{
   const reply=await this.request({op:'setAdvisor',botId,confirmVisuals:true});
   if(own!==this.epoch||!this.operator||document.hidden)return;
   if(reply)this.adopt(reply);else this.advisorFailed=true;
  }catch{if(own===this.epoch)this.advisorFailed=true;}
  finally{if(own===this.epoch){this.pending=false;this.paint();}}
 }
 private async showFixed(ev:MouseEvent,selected?:PublicFixedAction){
  if(!ev.isTrusted||document.hidden||!document.hasFocus()||!this.privateMenu||!this.operator||!this.fixedReady||this.fixedPending)return;
  const action=selected??this.fixedPicker.value as PublicFixedAction;
  if(!PUBLIC_FIXED_ACTIONS.includes(action))return;
  const gen=++this.fixedSequence,botId=action==='office'?this.fixedBot():null;
  this.fixedPending=true;this.fixedResult.textContent='';this.paintFixed();
  try{
   const result=await this.request({op:'showFixed',action,...(botId?{botId}:{})});
   if(gen!==this.fixedSequence||!this.operator||document.hidden)return;
   const raw=result?.reaction,cue=safeOperatorReaction(raw,Date.now());
   if(cue?.scope==='live'&&cue.kind===action){
    this.fixedSent=true;this.manualCue=cue;this.emit();this.schedule();
    this.fixedResult.textContent=PUBLIC_FIXED_COPY[this.locale].shown;
   }else this.fixedResult.textContent=PUBLIC_FIXED_COPY[this.locale].blocked;
  }catch{
   if(gen===this.fixedSequence)this.fixedResult.textContent=PUBLIC_FIXED_COPY[this.locale].blocked;
  }finally{if(gen===this.fixedSequence){this.fixedPending=false;this.paintFixed();}}
 }
 setMenu(locale:UiLocale,shown:boolean){
  this.locale=locale;this.privateMenu=shown;
  if(!shown){this.confirming=false;this.reviewing=null;this.publication=null;this.armFailed=false;this.root.open=false;this.clearManual();}
  this.paint();
 }
 refreshAvailability(){
  if(this.privateMenu&&(this.root.open||this.liveView&&this.fixedReady)&&!this.status.armed&&!this.pending)void this.read(true);
 }
 pauseVoice(){this.voice?.invalidate();}
 captureChanged(){this.voice?.captureChanged();if(this.liveView&&this.operator)void this.read(true);}
 // Blurring a visible window is not the end of previously authorized
 // automation. Everything interactive/private still yields focus.
 get keepOnBlur(){return this.liveView&&(this.status.automatic===true||this.entryRequested||this.autoGrantPending||this.voice?.automaticRunning===true);}
 handleOperatorBlur(){
  if(!this.keepOnBlur||document.hidden){this.setOperator(false);return;}
  this.confirming=false;this.reviewing=null;this.publication=null;
  this.clearManual();this.voice?.dropManualConsent();this.paint();
 }
 setOperator(next:boolean){
  if(this.operator===next)return;
  this.operator=next;
  if(next){this.paint();if(this.liveView&&this.enteredByGesture||this.privateMenu&&this.root.open)void this.read(true);return;}
  const actionInFlight=this.pending;
  if(this.fixedPending||this.fixedSent)void this.request({op:'clearFixed'}).catch(()=>null);
  this.fixedSequence++;this.fixedSent=false;this.fixedPending=false;this.fixedResult.textContent='';
  this.pending=false;this.autoGrantPending=false;this.confirming=false;this.armBlock=null;this.armFailed=false;this.cue=null;this.review=null;this.reviewing=null;this.publication=null;
  this.manualCue=null;this.pulse=null;this.advisorAssigned=false;this.advisorCue=null;this.advisorFailed=false;
  this.epoch++;this.clearWake();this.onChange(null,null,null);
  if(this.status.armed||this.status.mode==='preview'||actionInFlight){
   void this.request({op:'suspend'}).catch(()=>null);
  }
  this.status={configured:this.status.configured,armed:false,mode:'off'};this.statusKnown=false;
  this.paint();
 }
 private manualPreview(kind:OwnerPreviewGesture,event:MouseEvent){
  if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.operator||!this.privateMenu||!this.root.open)return;
  const now=Date.now();
  if(this.manualCue&&now-this.manualCue.startsAt<650)return;
  this.manualCue=ownerPreviewReaction(kind,now);this.emit();this.schedule();
 }
 private clearManual(){if(this.manualCue){this.manualCue=null;this.emit();this.schedule();}}
 private emit(){this.onChange(this.manualCue??this.cue,this.manualCue?null:this.pulse,this.manualCue?null:this.advisorCue);}
 // A single short poll only exists while the visible operator has explicitly
 // armed the room. Preview expiration is local and never polls the bridge.
 async read(force=false):Promise<OperatorReaction|null>{
  if(!this.operator||document.hidden)return null;
  if(!force&&!(this.liveView&&this.enteredByGesture)&&!this.status.armed&&!this.cue&&!(this.privateMenu&&this.root.open))return null;
  if(this.currentRead)return await this.currentRead;
  const own=this.epoch;
  if(this.status.automatic&&!this.liveView){this.setOperator(false);return null;}
  const request:LocalReactionCommand=this.status.automatic?{op:'autoLease'}:this.status.armed?{op:'lease'}:
   this.liveView&&this.enteredByGesture&&!this.autoStopped?this.entryRequested?{op:'autoEnter',confirmLive:true}:{op:'autoRestore'}:{op:'status'};
  const result=this.request(request).then(s=>{
   if(own!==this.epoch||!this.operator||this.pending||document.hidden)return this.cue;
   if(s?.status.automatic||s?.status.armed)this.entryRequested=false;
   this.adopt(s);return this.cue;
  }).catch(()=>{
   if(own===this.epoch&&!this.pending)this.adopt(null);
   return null;
  });
  this.currentRead=result;
  try{return await result;}finally{if(this.currentRead===result)this.currentRead=null;}
 }
 private async action(op:'arm'|'autoArm'|'pause'|'preview',event:MouseEvent){
  const autoControl=op==='autoArm'||op==='pause'&&this.status.automatic;
  if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.operator||!this.privateMenu||!(autoControl?this.liveView&&this.fixedReady:this.root.open)||this.pending)return;
  if((op==='arm'||op==='autoArm')&&this.armBlock)return;
  if(op==='autoArm')this.autoStopped=false;
  if(op==='arm'&&!this.confirming){this.armFailed=false;this.confirming=true;this.paint();return;}
  const own=++this.epoch;
  this.pending=true;this.autoGrantPending=op==='autoArm';this.confirming=false;
  const voicePause=op==='pause'?this.voice?.pauseForRoom():undefined;
  if(op==='pause'){this.autoStopped=true;this.entryRequested=false;this.adopt(null);}else this.paint();
  try{
   if(voicePause)await voicePause;
   const result=await this.request(op==='arm'||op==='autoArm'?{op,confirmLive:true}:{op});
   if(own===this.epoch&&this.operator&&!document.hidden){
    this.armFailed=(op==='arm'||op==='autoArm')&&!result;
    if(op==='autoArm'&&!result)this.autoStopped=true;
    this.adopt(result);
   }
  }catch{
   if(own===this.epoch){this.armFailed=op==='arm'||op==='autoArm';if(op==='autoArm')this.autoStopped=true;this.adopt(null);}
  }
  finally{if(own===this.epoch){this.pending=false;this.autoGrantPending=false;this.paint();}}
 }
 private async publishAnswer(event:MouseEvent){
  if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.operator||!this.privateMenu||!this.root.open||
    this.pending||!this.status.armed)return;
  const review=safeRoomAnswerReview(this.review,Date.now());
  if(!review)return;
  if(this.reviewing!==review.reviewId){this.reviewing=review.reviewId;this.paint();return;}
  const own=++this.epoch;
  this.pending=true;this.reviewing=null;this.publication=null;this.paint();
  try{
   const result=await this.request({op:'publishAnswer',reviewId:review.reviewId,confirm:true});
   if(own!==this.epoch||!this.operator||document.hidden)return;
   this.publication=result?.published?'published':'failed';this.adopt(result);
  }catch{if(own===this.epoch){this.publication='failed';this.adopt(null);}}
  finally{if(own===this.epoch){this.pending=false;this.paint();}}
 }
 private adopt(reply:Reply|null){
  const wasAuto=this.status.automatic;
  if(reply)this.statusKnown=true;
  this.voteSupported=reply?.voteSupported===true;this.vote=safeVoteView(reply?.vote,Date.now());
  this.status=reply?.status??{configured:this.status.configured,armed:false,mode:'off'};
  if(wasAuto&&!this.status.automatic)this.autoStopped=true;
  this.armBlock=reply?.armBlock??null;
  if(this.armBlock)this.confirming=false;
  const now=Date.now();
  this.advisorAssigned=this.status.automatic===true&&reply?.advisorAssigned===true;
  this.advisorCue=this.advisorAssigned?readAdvisorPublicVisual(reply?.advisor,now):null;
  if(!this.status.automatic)this.advisorFailed=false;
  this.cue=safeOperatorReaction(reply?.reaction,now);
  this.pulse=this.status.armed?safeOwnerReactionPulse(reply?.pulse,now):null;
  this.review=reply?.publicReviewEnabled&&this.status.armed?safeRoomAnswerReview(reply.review,now):null;
  if(this.reviewing!==this.review?.reviewId)this.reviewing=null;
  this.paint();this.voice?.offer(this.cue);this.emit();this.schedule();
 }
 private clearWake(){
  if(this.wake!==null)clearTimeout(this.wake);
  this.wake=null;
 }
 private schedule(){
  this.clearWake();
  if(!this.operator||document.hidden)return;
  const now=Date.now(),remaining=Math.min(this.cue?Math.max(1,this.cue.endsAt-now):Infinity,
    this.review?Math.max(1,this.review.expiresAt-now):Infinity,this.manualCue?Math.max(1,this.manualCue.endsAt-now):Infinity,
    this.pulse?Math.max(1,this.pulse.endsAt-now):Infinity);
  const delay=Math.min(remaining,this.status.armed?2000:this.liveView&&this.enteredByGesture&&!this.autoStopped?5000:Infinity);
  if(!Number.isFinite(delay))return;
  this.wake=setTimeout(()=>{
   this.wake=null;
   if(!this.operator||document.hidden)return;
   const now=Date.now();let dirty=false;
   if(this.cue&&this.cue.endsAt<=now){
    this.cue=null;dirty=true;
    if(!this.status.armed){this.status={...this.status,mode:'off'};this.paint();}
   }
   if(this.manualCue&&this.manualCue.endsAt<=now){this.manualCue=null;dirty=true;}
   if(this.pulse&&this.pulse.endsAt<=now){this.pulse=null;dirty=true;}
   if(dirty)this.emit();
   if(this.review&&this.review.expiresAt<=now){this.review=null;this.reviewing=null;this.paint();}
   this.schedule();
   if(this.status.armed||this.liveView&&this.enteredByGesture&&!this.autoStopped)void this.read();
  },delay);
 }
 private paint(){
  this.paintFixed();
  const c=LOCAL_REACTION_MENU_COPY[this.locale],s=this.status;
  this.voice?.setContext(this.locale,this.operator&&this.privateMenu&&this.root.open,s.armed);
  this.voice?.setAutomaticContext(this.automaticView&&this.liveView);
  const armCopy=LOCAL_REACTION_ARM_COPY[this.locale];
  const gestures=OWNER_GESTURE_COPY[this.locale];
  this.root.hidden=!this.operator;
  this.summary.textContent=c.title;
  this.stateLine.setAttribute('aria-label',c.label);
  this.stateLine.textContent=s.mode==='live'?(s.hasFreshEffect?c.ready:gestures.waitingForNew):s.mode==='waiting'?c.waiting:s.mode==='preview'?c.testing:
    this.armBlock?armCopy[this.armBlock]:this.armFailed?armCopy.failed:s.configured?c.off:c.configure;
  this.note.textContent=c.note;
  this.gestureLabel.textContent=gestures.title;OWNER_PREVIEW_GESTURES.forEach((kind,i)=>{this.gestureButtons[i].textContent=gestures[kind];});
  this.test.textContent=c.test;this.test.disabled=this.pending||s.armed||s.mode==='preview';
  this.enable.textContent=this.confirming?c.confirm:c.arm;
  this.enable.hidden=this.liveView||!s.configured||s.armed;this.enable.disabled=this.pending||this.armBlock!==null;
  this.cancel.textContent=c.cancel;this.cancel.hidden=!this.confirming;
  const lines=LOCAL_ANSWER_REVIEW_COPY[this.locale],review=this.review;
  this.reviewLabel.textContent=lines.label;this.reviewLabel.hidden=!review;
  this.reviewText.textContent=review?.text??'';this.reviewText.hidden=!review;
  this.approval.hidden=!review&&!this.publication;this.publish.hidden=!review;
  this.publish.disabled=this.pending||!s.armed;
  this.publish.textContent=review&&this.reviewing===review.reviewId?lines.confirm:lines.open;
  this.publishResult.textContent=this.publication?lines[this.publication]:'';
  this.publishResult.hidden=!this.publication;
  this.pause.textContent=c.pause;this.pause.hidden=!s.armed&&s.mode!=='preview';this.pause.disabled=this.pending;
  this.statusChanged();
 }
}
