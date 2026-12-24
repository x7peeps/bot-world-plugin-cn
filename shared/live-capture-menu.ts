import {captureResolutionLink,DEFAULT_CAPTURE_RESOLUTION,readCaptureResolution,type CaptureResolution} from './capture-resolution.ts';
import {CaptureResolutionPicker} from './capture-resolution-picker.ts';
import {CAPTURE_RESOLUTION_COPY} from './i18n-live-capture-menu.ts';
import {LIVE_COPY,LIVE_CONFIG_COPY} from './i18n-live-office.ts';
import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {LIVE_INTERACTION_COPY} from './i18n-live-interaction.ts';
import {setTooltip} from './tooltip.ts';
import type {AdvisorPublicVisual} from './advisor-gesture-policy.ts';
import {LocalReactionControls,type LocalReactionClient} from './local-reaction-controls.ts';
import type {OperatorReaction,OwnerReactionPulse} from './local-reaction-policy.ts';
import {LiveInteractionEntry,captureGate,type CaptureGate} from './live-interaction-status.ts';
import {LIVE_CAPTURE_MENU_COPY} from './i18n-live-capture-menu.ts';
import {LiveCaptureControls,type CaptureControlsApi} from './live-capture-controls.ts';
import {CaptureVisualControls} from './live-visual-controls.ts';
import {PrivateBotConversation,type PrivateBotConversationInput,type PrivateBotSpeech} from './private-bot-conversation.ts';
import type {UiLocale} from '../src/types.ts';
import type {CaptureOutputStatus,CaptureStartResult,CaptureResetResult} from '../src/live-output-server.ts';
import type {OwnerVoiceClient} from './room-owner-voice-controls.ts';
import type {AutoOwnerVoiceClient} from './auto-owner-voice-controls.ts';
import type {CredentialsUiHost} from './live-companion-credentials.ts';

const e=<K extends keyof HTMLElementTagNameMap>(kind:K)=>document.createElement(kind);
const popoverID='bw-office-capture-menu';


/** Five small actions, private by placement and by the existing worker's
 * panel-ownership policy. A read or a pointer hover never starts anything. */
export class LiveCaptureMenu{
  readonly root=e('section');
  private liveStatusContext=false;
  /** All private controls share a single mounted, dismissible configuration. */
  readonly featureRoot=e('div');
  readonly optionalFeatureRoot=e('div');
  private readonly header=e('div');
  private readonly captureActions=e('div');
  private readonly advanced=e('details');
  private readonly advancedLabel=e('summary');
  private readonly advancedNote=e('small');
  private readonly advancedLinkProof=e('p');
  private readonly sceneLabel=e('strong');
  private readonly audioNote=e('small');
  private readonly modeButton=e('button');
  private readonly collapseButton=e('button');
  private readonly featureHeader=e('p');
  private readonly backgroundNote=e('small');
  private readonly backgroundPause=e('button');
  private readonly backgroundMute=e('button');
  private modeSwitch:()=>void=()=>{};
  private featureState:()=>{guests:boolean;showcase:boolean;confirmed:boolean;background?:boolean;backgroundPaused?:boolean;backgroundVoice?:'waiting'|'active'|'played'|'unavailable'|'muted';backgroundVoiceConfigured?:boolean}=()=>({guests:false,showcase:false,confirmed:false});
  private configTrigger:HTMLButtonElement|null=null;
  private configSummary(){
    const c=LIVE_CONFIG_COPY[this.locale],f=this.featureState(),parts=[
      this.liveStatusContext?c.entered:f.background||f.backgroundPaused?c.retained:c.notEntered,f.background?LIVE_CONTENT_COPY[this.locale].background:f.backgroundPaused?LIVE_CONTENT_COPY[this.locale].backgroundPaused:f.confirmed?c.confirmed:c.unconfirmed,
      f.guests?c.guestsOn:c.guestsOff,f.showcase?c.boardOn:c.boardOff];
    const text=LIVE_COPY[this.locale].live+' · '+parts.join(' · ');
    if(this.configTrigger){
      const label=LIVE_COPY[this.locale].live+' · '+parts.join(' · ');
      if(this.configTrigger.getAttribute?.('data-live-icon')!=='true'&&this.configTrigger.textContent!==label)this.configTrigger.textContent=label;
      this.configTrigger.setAttribute('data-live-active',String(this.liveStatusContext||f.background===true||f.backgroundPaused===true));
      this.configTrigger.setAttribute('data-live-confirmed',String(f.confirmed||f.background===true));
      this.configTrigger.setAttribute('aria-label',text);setTooltip(this.configTrigger,text+(this.entrySummary.tooltip?' · '+this.entrySummary.tooltip:''));
    }
    this.modeButton.textContent=this.liveStatusContext?LIVE_COPY[this.locale].leave:c.enter;
    setTooltip(this.modeButton,this.liveStatusContext?LIVE_COPY[this.locale].leave:LIVE_INTERACTION_COPY[this.locale].enterAction);
    this.collapseButton.textContent='×';this.collapseButton.setAttribute('aria-label',c.collapse);setTooltip(this.collapseButton,c.collapse);
    this.featureHeader.textContent=parts.slice(0,2).join(' · ');
    const bg=LIVE_CONTENT_COPY[this.locale];
    this.backgroundNote.hidden=this.backgroundPause.hidden=f.background!==true&&f.backgroundPaused!==true;
    this.backgroundNote.textContent=bg.backgroundHint+(f.backgroundVoice?' · '+bg.backgroundVoice[f.backgroundVoice]:'');
    this.backgroundPause.textContent=f.backgroundPaused?bg.backgroundResume:bg.backgroundPause;setTooltip(this.backgroundPause,this.backgroundPause.textContent);
    this.backgroundMute.hidden=!f.background||!f.backgroundVoiceConfigured;
    this.backgroundMute.textContent=f.backgroundVoice==='muted'?bg.backgroundUnmute:bg.backgroundMute;setTooltip(this.backgroundMute,this.backgroundMute.textContent);
    this.featureRoot.hidden=!f.guests&&(!this.liveStatusContext||!f.confirmed);
    this.advancedLabel.textContent=c.more;this.advancedNote.textContent=c.advancedNote;this.sceneLabel.textContent=c.scene;
    this.audioNote.textContent=LIVE_INTERACTION_COPY[this.locale].audioNote;
  }
  attachConfiguration(trigger:HTMLButtonElement,modeSwitch:()=>void,featureState:()=>{guests:boolean;showcase:boolean;confirmed:boolean;background?:boolean;backgroundPaused?:boolean;backgroundVoice?:'waiting'|'active'|'played'|'unavailable'|'muted';backgroundVoiceConfigured?:boolean}){
    this.configTrigger=trigger;this.modeSwitch=modeSwitch;this.featureState=featureState;
    trigger.setAttribute('data-live-configuration','true');trigger.setAttribute('aria-controls',popoverID);trigger.setAttribute('aria-expanded','false');
    this.attachStatus(trigger,modeSwitch);this.configSummary();
  }
  private enterMode(event:Event,toggle:()=>void){
    const entering=!this.liveStatusContext;
    if(entering)this.reactions?.prepareLiveEntry(event);
    this.close();toggle();
    if(entering)void this.resumeSelectedCapture();
  }
  private async resumeSelectedCapture(){
    // Never creates a capture or a key, never replaces another owner. Only
    // a trusted mode-entry click can request adoption of the saved office.
    try{
      const status=await this.client.status();
      if(!this.liveStatusContext||document.hidden)return;
      if(status.canAdopt===true&&this.client.adopt)await this.client.adopt(false,true);
      if(!this.liveStatusContext||document.hidden)return;
      this.reactions?.captureChanged();void this.reactions?.read(true);
    }catch{/* An unmanaged/mismatched office still has its explicit private action. */}
  }
  private enterLive:()=>void=()=>{};
  private readonly entrySummary=new LiveInteractionEntry((action,event)=>{
    if(!this.opened||!event.isTrusted||document.hidden||!document.hasFocus())return;
    if(action==='enter'&&!this.liveStatusContext){this.enterMode(event,this.enterLive);return;}
    if(action==='adopt'&&this.status?.canAdopt)this.adoptButton.focus({preventScroll:false});
    if(action==='confirm')this.reactions?.revealAutomaticConfirmation();
    if(action==='voice'){this.advanced.open=true;this.reactions?.revealVoice();}
    if(action==='unlock')this.reactions?.unlockVoice(event);
    if(action==='inspect')this.buttons[0].focus({preventScroll:false});
  });
  attachStatus(trigger:HTMLButtonElement,enterLive:()=>void){this.entrySummary.attach(trigger);this.enterLive=enterLive;this.paintEntry();}
  setLiveStatusContext(live:boolean){if(this.liveStatusContext!==live){this.liveStatusContext=live;this.paintEntry();}this.configSummary();}
  private paintEntry(){
    const d=this.reactions?.diagnostic??null;
    const observed=d?.voice?.gate??'checking';
    const gate:CaptureGate=observed==='blocked'?'blocked':this.opened&&this.status?captureGate(this.status):observed;
    this.entrySummary.paint(this.locale,this.liveStatusContext,gate,d);
    // No duplicate enter action or wall of diagnostics in an ordinary office.
    this.entrySummary.root.hidden=!!this.configTrigger&&!this.liveStatusContext;
    this.configSummary();
  }

  readonly visualTools:CaptureVisualControls|null;
  readonly reactions:LocalReactionControls|null;
  private readonly state=e('p');
  private readonly black=e('p');
  private readonly hint=e('p');
  private readonly feedback=e('p');
  private readonly manualLink=e('input');
  private readonly linkOptions=e('details');
  private readonly linkOptionsLabel=e('summary');
  private readonly adoptButton=e('button');
  private readonly importButton=e('button');
  private readonly resetButton=e('button');
  private readonly migrationInput=e('input');
  private readonly securityNotice=e('p');
  private readonly firstChoice=e('p');
  private readonly lockProof=e('p');
  private confirmNewAction:'start'|'test'|null=null;
  private confirmLinkAction:'import'|'reset'|null=null;
  private readonly actions=['start','stop','copy','test','private'] as const;
  private readonly buttons=this.actions.map(a=>{const b=e('button');b.type='button';b.dataset.captureAction=a;return b;});
  private readonly privateHint=e('small');
  private readonly conversation=e('details');
  private readonly conversationLabel=e('summary');
  private readonly privateConversation:PrivateBotConversation|null;
  private conversationHome:Comment|null=null;
  private movedConversation:HTMLElement|null=null;

  private trigger:HTMLButtonElement|null=null;
  private locale:UiLocale='zh-CN';
  private status:CaptureOutputStatus|null=null;
  private rehearsal=false;
  private link:string|null=null;
  private previewText=false;
  private working=false;
  private opened=false;
  private epoch=0;
  private statusTimer:ReturnType<typeof setTimeout>|null=null;
  private resolution:CaptureResolution=DEFAULT_CAPTURE_RESOLUTION;
  private resolutionSaving=false;
  private resolutionFailed=false;
  private readonly picker=new CaptureResolutionPicker(id=>void this.chooseResolution(id));
  private message:'copied'|'manual'|'busy'|'failed'|'closing'|'occupied'|'imported'|'importSavedRetry'|'resetDone'|'keyUnavailable'|'stopUnconfirmed'|'chooseLink'|null=null;
  constructor(private readonly client:CaptureControlsApi,private readonly privateRoom:(locale:UiLocale,trigger:HTMLElement)=>void,
    private readonly visibleChange?:(open:boolean)=>void,
    reactionClient?:LocalReactionClient,reactionChanged?:(cue:OperatorReaction|null,pulse:OwnerReactionPulse|null,advisor:AdvisorPublicVisual|null)=>void,
    private readonly conversationTool?:()=>HTMLElement,
    privateChat?:{input:()=>PrivateBotConversationInput;speak:(cue:PrivateBotSpeech|null)=>void;open:(botId:string,chatId:string)=>void},
    voices?:{request:OwnerVoiceClient;secrets:CredentialsUiHost;auto?:AutoOwnerVoiceClient}){
    this.visualTools=client.visual?new CaptureVisualControls(client.visual):null;
    this.reactions=reactionClient?new LocalReactionControls(reactionClient,reactionChanged??(()=>{}),voices,()=>privateChat?.input().botId??null):null;
    this.privateConversation=privateChat?new PrivateBotConversation(privateChat.input,privateChat.speak,privateChat.open):null;
    this.root.id=popoverID;this.root.className='bw-office-capture-menu';this.root.hidden=true;
    this.root.setAttribute('role','group');
    this.state.setAttribute('role','status');this.feedback.setAttribute('role','status');
    this.manualLink.type='text';this.manualLink.readOnly=true;this.manualLink.autocomplete='off';
    this.manualLink.spellcheck=false;this.manualLink.hidden=true;
    this.migrationInput.type='password';this.migrationInput.autocomplete='off';this.migrationInput.spellcheck=false;this.migrationInput.hidden=true;this.migrationInput.maxLength=200;
    this.adoptButton.type=this.importButton.type=this.resetButton.type='button';
    this.adoptButton.dataset.captureAction='adopt';this.importButton.dataset.captureAction='import-link';this.resetButton.dataset.captureAction='reset-link';
    this.securityNotice.setAttribute('role','status');this.firstChoice.setAttribute('role','status');this.lockProof.setAttribute('role','status');
    this.adoptButton.addEventListener('click',ev=>void this.linkAction('adopt',ev));
    this.importButton.addEventListener('click',ev=>void this.linkAction('import',ev));
    this.resetButton.addEventListener('click',ev=>void this.linkAction('reset',ev));
    this.linkOptions.append(this.linkOptionsLabel,this.resetButton);
    this.linkOptions.addEventListener('toggle',()=>{if(!this.linkOptions.open){this.clearLinkAction();this.paint();}});

    this.actions.forEach((action,i)=>this.buttons[i].addEventListener('click',ev=>void this.action(action,ev)));
    this.modeButton.type=this.collapseButton.type='button';
    this.modeButton.dataset.liveConfigAction='mode';this.collapseButton.dataset.liveConfigAction='collapse';
    this.featureRoot.className='bw-live-config-features';this.optionalFeatureRoot.className='bw-live-config-features bw-live-scene-options';
    this.header.className='bw-live-config-header';this.captureActions.className='bw-live-capture-actions';
    this.advanced.className='bw-live-advanced';this.featureHeader.className='bw-live-config-state';this.featureHeader.setAttribute('role','status');
    this.modeButton.addEventListener('click',event=>{
      if(!event.isTrusted||!this.opened||document.hidden||!document.hasFocus())return;
      this.enterMode(event,this.modeSwitch);
    });
    this.collapseButton.addEventListener('click',event=>{if(event.isTrusted)this.close(true);});
    this.header.append(this.modeButton,this.collapseButton);
    this.captureActions.append(this.buttons[0],this.buttons[1],this.buttons[2],this.adoptButton);
    this.backgroundPause.type='button';this.backgroundPause.dataset.liveConfigAction='pause-background';
    this.backgroundPause.addEventListener('click',async ev=>{
      if(!ev.isTrusted||!this.opened||document.hidden||!document.hasFocus()||!reactionClient)return;
      this.backgroundPause.disabled=true;
      try{await reactionClient({op:this.featureState().backgroundPaused?'resumeBackground':'pauseBackground'});await this.refresh();}catch{}
      finally{this.backgroundPause.disabled=false;}
    });
    this.backgroundMute.type='button';this.backgroundMute.dataset.liveConfigAction='mute-background';
    this.backgroundMute.addEventListener('click',async ev=>{
      if(!ev.isTrusted||!this.opened||document.hidden||!document.hasFocus()||!voices?.auto)return;
      this.backgroundMute.disabled=true;
      try{await voices.auto(this.featureState().backgroundVoice==='muted'?{op:'resumeDefault',confirmAudible:true}:{op:'pauseDefault'});await this.refresh();}catch{}
      finally{this.backgroundMute.disabled=false;}
    });
    this.root.append(this.header,this.featureHeader,this.state,this.captureActions,this.backgroundNote,this.backgroundPause,this.backgroundMute);
    // Critical first-run link recovery remains directly visible, never hidden
    // by the compact design or skipped automatically.
    this.root.append(this.firstChoice,this.importButton,this.migrationInput,this.securityNotice,this.lockProof,this.feedback,this.manualLink);
    this.root.append(this.entrySummary.root);
    if(this.reactions)this.root.append(this.reactions.fixedBar);
    this.root.append(this.featureRoot);
    this.advanced.append(this.advancedLabel,this.sceneLabel,this.optionalFeatureRoot,this.picker.root,this.black,this.advancedLinkProof,
      this.buttons[3],this.buttons[4],this.linkOptions,this.privateHint,this.hint,this.audioNote,this.advancedNote);
    if(this.reactions){this.advanced.append(this.reactions.root);this.reactions.observeStatus(()=>this.paintEntry());}
    this.conversation.className='bw-live-conversation-tool';this.conversation.hidden=true;
    this.conversation.append(this.conversationLabel);
    if(this.conversationTool)this.advanced.append(this.conversation);
    this.conversation.addEventListener('toggle',()=>{
      if(this.opened&&!this.conversation.hidden&&this.conversation.open)this.relocateConversation();
      else this.restoreConversation();
      this.refreshConversation();
    });
    this.advanced.addEventListener('toggle',()=>{
      if(!this.advanced.open){this.linkOptions.open=false;this.conversation.open=false;this.restoreConversation();this.reactions?.root&&(this.reactions.root.open=false);this.clearLinkAction();this.paint();}
    });
    this.root.append(this.advanced);
    this.root.addEventListener('keydown',ev=>{
      if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();this.close(true);}
    });
    document.addEventListener('pointerdown',this.outside,true);
    document.addEventListener('visibilitychange',this.visibility);
    window.addEventListener('resize',this.position);
    window.addEventListener('blur',this.privateBlur);window.addEventListener('focus',this.refreshConversation);
  }
  get isOpen(){return this.opened;}
  toggle(locale:UiLocale,trigger:HTMLButtonElement){
    if(this.opened){this.close(true);return;}
    this.locale=locale;this.trigger=trigger;this.epoch++;this.opened=true;this.message=null;
    trigger.setAttribute('aria-controls',popoverID);trigger.setAttribute('aria-expanded','true');
    const host=trigger.closest('dialog');
    this.conversation.hidden=!this.conversationTool||!host?.classList.contains('bw-live-scene');
    (host??document.body).append(this.root);

    this.root.hidden=false;this.visibleChange?.(true);
    this.paint();this.position();requestAnimationFrame(this.position);
    this.state.tabIndex=-1;this.state.focus({preventScroll:true});
    void this.refresh();
  }
  setLocale(locale:UiLocale){this.locale=locale;if(this.opened)this.paint();else this.paintEntry();}
  readonly refreshConversation=()=>this.privateConversation?.update(this.locale,this.opened&&this.conversation.open&&!this.conversation.hidden);
  private readonly privateBlur=()=>{this.privateConversation?.clear();this.clearLinkAction();if(this.opened)this.paint();};
  close(focus=false){
    if(!this.opened)return;
    this.opened=false;this.clearLinkAction();this.advanced.open=false;this.linkOptions.open=false;this.conversation.open=false;this.privateConversation?.clear();this.restoreConversation();this.epoch++;this.clearStatus();this.previewText=false;this.manualLink.value='';this.manualLink.hidden=true;
    this.trigger?.setAttribute('aria-expanded','false');this.root.hidden=true;this.root.remove();
    this.reactions?.setMenu(this.locale,false);this.visibleChange?.(false);const anchor=this.trigger;this.trigger=null;
    if(focus&&anchor?.isConnected)anchor.focus({preventScroll:true});
  }
  dispose(){this.close();this.reactions?.setOperator(false);this.visualTools?.hide();document.removeEventListener('pointerdown',this.outside,true);
    document.removeEventListener('visibilitychange',this.visibility);window.removeEventListener('resize',this.position);
    window.removeEventListener('blur',this.privateBlur);window.removeEventListener('focus',this.refreshConversation);}
  private relocateConversation(){
    const control=this.conversationTool?.();
    if(!control?.parentNode||this.movedConversation)return;
    this.conversationHome=document.createComment('original-bot-conversation-slot');
    this.movedConversation=control;
    control.before(this.conversationHome);this.conversation.append(control);
    if(this.privateConversation)this.conversation.append(this.privateConversation.root);
  }
  private restoreConversation(){
    if(this.conversationHome&&this.movedConversation)this.conversationHome.replaceWith(this.movedConversation);
    this.movedConversation=null;this.conversationHome=null;
  }
  private readonly outside=(event:PointerEvent)=>{
    if(this.opened&&event.target instanceof Node&&!this.root.contains(event.target)&&!this.trigger?.contains(event.target))this.close();
  };
  private readonly visibility=()=>{if(document.hidden)this.close();};
  private readonly position=()=>{
    if(!this.opened||!this.trigger)return;
    const r=this.trigger.getBoundingClientRect(),width=Math.min(316,innerWidth-16);
    // Live mode relocates the same toolbar and reveals it with a short
    // transform. Its untransformed height keeps the popup below the controls
    // even when the first position is sampled during that animation.
    const bottom=Math.max(r.bottom,this.trigger.closest<HTMLElement>('.bw-live-quiet-toolbar')?.offsetHeight??0);
    this.root.style.left=Math.max(8,Math.min(innerWidth-width-8,r.right-width))+'px';
    this.root.style.top=Math.max(8,Math.min(innerHeight-100,bottom+7))+'px';
    this.root.style.maxHeight=Math.max(100,innerHeight-bottom-15)+'px';
  };
  private clearStatus(){
    if(this.statusTimer!==null)clearTimeout(this.statusTimer);this.statusTimer=null;
  }
  private syncResolution(status:CaptureOutputStatus){if(!this.resolutionSaving){const next=readCaptureResolution(status.preferredResolution);if(next&&next!==this.resolution){this.resolution=next;this.previewText=false;if(this.message==='copied'||this.message==='manual')this.message=null;}}}
  private async chooseResolution(id:CaptureResolution){
    if(!this.client.setResolution||!this.opened||document.hidden||this.working||this.resolutionSaving||this.status?.canManage===false)return;
    const gen=this.epoch;this.resolutionSaving=true;this.resolutionFailed=false;this.paint();
    try{if(await this.client.setResolution(id)){this.resolution=id;this.previewText=false;if(this.message==='copied'||this.message==='manual')this.message=null;}else this.resolutionFailed=true;}catch{this.resolutionFailed=true;}
    finally{this.resolutionSaving=false;if(this.opened&&gen===this.epoch)this.paint();}
  }
  private async refresh(){
    this.clearStatus();const gen=this.epoch;
    try{
      const status=await this.client.status();
      if(!this.opened||gen!==this.epoch||this.working)return;
      this.status=status;this.syncResolution(status);
      this.rehearsal=status.phase==='ready'&&status.rehearsal===true;
      if(status.phase!=='ready'||status.canManage===false){this.link=null;}
    }catch{if(this.opened&&gen===this.epoch&&!this.working){this.status=null;this.link=null;}}
    finally{
      if(this.opened&&gen===this.epoch){
        this.paint();this.reactions?.refreshAvailability();this.statusTimer=setTimeout(()=>void this.refresh(),2000);
      }
    }
  }
  private async action(action:typeof this.actions[number],event:MouseEvent){
    if(!event.isTrusted||document.hidden||!this.opened||this.working||!this.trigger)return;
    const anchor=this.trigger;
    if(action==='private'){this.close();this.privateRoom(this.locale,anchor);return;}
    if(action==='copy'){await this.copy();return;}
    const phase=this.status?.phase;
    if(action==='stop'&&(phase!=='ready'&&this.status?.error!=='stop-unconfirmed'||this.status?.canManage===false&&!this.status?.canAdopt)||
      (action==='start'||action==='test')&&phase!==undefined&&phase!=='stopped')return;
    const firstChoice=(action==='start'||action==='test')&&this.status?.canImport===true;
    if(firstChoice&&this.confirmNewAction!==action){
      this.clearLinkAction();this.confirmNewAction=action as 'start'|'test';this.message=null;this.paint();return;
    }
    if(firstChoice&&!document.hasFocus())return;
    const createNew=firstChoice&&this.confirmNewAction===action;
    this.clearLinkAction();
    if(action==='stop'||action==='test')this.reactions?.pauseVoice();
    const gen=this.epoch;this.working=true;this.message='busy';this.paint();
    try{
      const ans=action==='stop'?await this.client.stop():await this.client.start(action==='test',createNew?true:undefined);
      this.status=ans;this.syncResolution(ans);
      if(action==='stop'){this.link=null;this.rehearsal=false;this.visualTools?.hide();}
      else{
        this.link=LiveCaptureControls.privateLink((ans as CaptureStartResult).url);
        this.rehearsal=action==='test'&&ans.phase==='ready'&&this.link!==null;
      }
      if(gen!==this.epoch)return;
      const error=ans.error;
      this.message=error==='occupied'?'occupied':error==='closing'?'closing':error==='key-unavailable'?'keyUnavailable':error==='stop-unconfirmed'?'stopUnconfirmed':error==='choose-link'?'chooseLink':error?'failed':null;
    }catch{if(gen===this.epoch)this.message='failed';}
    finally{this.working=false;this.reactions?.captureChanged();if(this.opened){this.paint();this.reactions?.refreshAvailability();void this.refresh();}}
  }
  private clearLinkAction(){this.confirmLinkAction=null;this.confirmNewAction=null;this.migrationInput.value='';}
  private async linkAction(kind:'adopt'|'import'|'reset',event:MouseEvent){
    if(!event.isTrusted||document.hidden||!document.hasFocus()||!this.opened||kind==='reset'&&!this.linkOptions.open||this.working)return;
    const status=this.status;
    if(kind==='adopt'&&(!(status?.canAdopt||status?.canUseOffice)||!this.client.adopt)||
       kind==='import'&&(!status?.canImport||!this.client.importLink)||
       kind==='reset'&&(!this.client.resetLink||status?.canImport||status?.canManage===false&&!status.canAdopt))return;
    if(kind!=='adopt'&&this.confirmLinkAction!==kind){this.clearLinkAction();this.confirmLinkAction=kind;this.paint();if(kind==='import')this.migrationInput.focus();return;}
    const raw=kind==='import'?this.migrationInput.value:'';
    if(kind==='import'&&!LiveCaptureControls.privateLink(raw)){this.message='failed';this.clearLinkAction();this.paint();return;}
    this.clearLinkAction();this.reactions?.pauseVoice();this.working=true;this.message='busy';this.paint();
    const generation=this.epoch;
    try{
      const result=kind==='adopt'?await this.client.adopt!(status?.canUseOffice===true&&!status.canAdopt):kind==='import'?await this.client.importLink!(raw):await this.client.resetLink!();
      this.status=result;this.syncResolution(result);
      this.link=kind==='adopt'?LiveCaptureControls.privateLink((result as CaptureStartResult).url):null;
      this.rehearsal=result.phase==='ready'&&result.rehearsal===true;
      if(kind!=='adopt')this.visualTools?.hide();
      if(generation!==this.epoch)return;
      const changed=result as CaptureResetResult;
      this.message=changed.imported?changed.phase==='ready'?'imported':'importSavedRetry':changed.reset?'resetDone':
        result.error==='key-unavailable'?'keyUnavailable':result.error==='occupied'?'occupied':result.error?'failed':null;
    }catch{if(generation===this.epoch)this.message='failed';}
    finally{this.working=false;this.reactions?.captureChanged();if(this.opened){this.paint();this.reactions?.refreshAvailability();void this.refresh();}}
  }
  private async copy(){
    if(this.status?.phase!=='ready'||(!this.link&&!this.client.ownerLink)||this.status.canManage===false||this.resolutionSaving)return;
    const gen=this.epoch,preset=this.resolution;
    if(this.client.ownerLink){
      const fresh=LiveCaptureControls.privateLink(await this.client.ownerLink().catch(()=>null));
      if(gen!==this.epoch||preset!==this.resolution||!this.opened||document.hidden)return;
      if(!fresh){this.message='failed';this.paint();return;}
      this.link=fresh;
    }
    const link=captureResolutionLink(this.link,preset);if(!link)return;
    try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(link);if(gen===this.epoch&&preset===this.resolution)this.message='copied';}
    catch{if(gen===this.epoch&&preset===this.resolution){this.previewText=true;this.message='manual';}}
    if(gen===this.epoch&&preset===this.resolution){this.paint();if(this.previewText){this.manualLink.focus();this.manualLink.select();}}
  }
  private paint(){
    const c=LIVE_CAPTURE_MENU_COPY[this.locale],phase=this.status?.phase;
    this.conversationLabel.textContent=c.botConversation;
    this.root.setAttribute('aria-label',c.title);this.reactions?.setMenu(this.locale,this.opened);
    this.reactions?.setFixedReady(phase==='ready'&&this.status?.canManage===true&&!this.rehearsal);
    this.state.textContent=!this.status?c.offline:phase==='ready'?this.status.canAdopt?c.restored:this.status.canManage===false?c.occupied:c.running:c.stopped;
    this.picker.paint(this.locale,this.resolution,this.working||this.resolutionSaving||phase==='closing'||this.status?.canManage===false||!this.client.setResolution);
    this.black.textContent=phase==='ready'&&this.rehearsal?c.test:c.black;
    this.black.hidden=phase==='ready'&&!this.rehearsal;
    this.privateHint.textContent=c.onlyYou;this.hint.textContent=c.note;
    const msg=this.resolutionFailed?CAPTURE_RESOLUTION_COPY[this.locale].failed:this.message?c[this.message]:this.status?.error==='key-unavailable'?c.keyUnavailable:this.status?.error==='stop-unconfirmed'?c.stopUnconfirmed:this.status?.error==='occupied'?c.occupied:this.status?.error==='choose-link'?c.chooseLink:phase==='closing'?c.closing:this.status===null?c.offline:'';
    this.feedback.textContent=msg;this.feedback.hidden=!msg;
    const disabled=[!this.status||phase==='ready'||phase==='closing',phase!=='ready'&&this.status?.error!=='stop-unconfirmed'||this.status?.canManage===false&&!this.status?.canAdopt,
      phase!=='ready'||(!this.link&&!this.client.ownerLink)||this.status?.canManage===false||this.resolutionSaving,!this.status||phase==='ready'||phase==='closing',false];
    for(let i=0;i<this.actions.length;i++){
      const action=this.actions[i];
      this.buttons[i].textContent=this.status?.canImport&&(action==='start'||action==='test')?
        this.confirmNewAction===action?c.newConfirm:action==='start'?c.newStart:c.newTest:c[action];
      this.buttons[i].disabled=this.working||disabled[i];
    }
    this.buttons[0].hidden=phase==='ready'||phase==='closing';
    this.buttons[1].hidden=phase!=='ready'&&this.status?.error!=='stop-unconfirmed'||this.status?.canManage===false&&!this.status?.canAdopt;
    this.buttons[2].hidden=phase!=='ready'||this.status?.canManage===false;
    this.linkOptionsLabel.textContent=c.linkOptions;
    this.adoptButton.hidden=!(this.status?.canAdopt||this.status?.canUseOffice)||!this.client.adopt;
    this.importButton.hidden=!this.status?.canImport||!this.client.importLink;
    this.resetButton.hidden=!this.client.resetLink||!this.status||this.status.canImport===true||this.status.canManage===false&&!this.status.canAdopt;
    this.linkOptions.hidden=this.resetButton.hidden;
    this.lockProof.hidden=phase!=='ready'||this.status?.linkVerified!==false;this.lockProof.textContent=c.lockWarning;
    this.advancedLinkProof.hidden=phase!=='ready'||typeof this.status?.linkVerified!=='boolean';
    this.advancedLinkProof.textContent=this.status?.linkVerified?c.locked:c.lockWarning;
    this.firstChoice.hidden=!this.status?.canImport;this.firstChoice.textContent=this.confirmNewAction?c.newWarning:c.chooseLink;
    this.adoptButton.textContent=this.status?.canUseOffice?c.useOffice:c.adopt;this.importButton.textContent=this.confirmLinkAction==='import'?c.importConfirm:c.importLink;
    this.resetButton.textContent=this.confirmLinkAction==='reset'?c.resetConfirm:c.reset;
    this.adoptButton.disabled=this.importButton.disabled=this.resetButton.disabled=this.working;
    this.migrationInput.hidden=this.confirmLinkAction!=='import'||this.importButton.hidden;
    if(this.migrationInput.hidden)this.migrationInput.value='';
    this.migrationInput.setAttribute('aria-label',c.importHint);
    this.securityNotice.textContent=this.confirmLinkAction==='import'?c.importHint:this.confirmLinkAction==='reset'?c.resetHint:'';
    this.securityNotice.hidden=!this.confirmLinkAction;
    this.manualLink.setAttribute('aria-label',c.manual);
    this.manualLink.hidden=!(this.previewText&&this.link&&phase==='ready');
    this.manualLink.value=this.manualLink.hidden?'':captureResolutionLink(this.link,this.resolution)??'';
    this.paintEntry();
  }
}
