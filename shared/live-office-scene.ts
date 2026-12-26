import {staticVersionBoard} from './version-board.ts';
import {approvedOperatorMediaCue,sameOperatorMediaScope,sameOperatorMediaRoster,type DeliveryPreview,type PublicDeliveryPreview} from './delivery-preview.ts';
import type {ArtifactMediaReader} from './artifact-media-client.ts';
import {DEFAULT_PHOTO_LAYOUT} from './photo-layout-contract.ts';
import {captureDimensions,DEFAULT_CAPTURE_RESOLUTION,type CaptureResolution} from './capture-resolution.ts';
import {officeThemeWithLayout,photoOfficeFloorPlan,withInventoryFloor} from './office-floor-plan.ts';
import {getThemeConfig} from './assets-catalog.ts';
import type {AdvisorPublicVisual} from './advisor-gesture-policy.ts';
import {paintLiveOfficeButton} from './live-office-button.ts';
import {captureOwnerPresentation,type LiveOwnerPose} from './live-owner-pose.ts';
import {QuietLiveToolbar} from './quiet-live-toolbar.ts';
import type {OperatorReaction,OwnerReactionPulse,PublishedRoomAnswer} from './local-reaction-policy.ts';
import type {PrivateBotSpeech} from './private-bot-conversation.ts';
import type {QqMusicDisplay} from './qq-music.ts';
import type {CaptureVisualLayer} from './live-visual-contract.ts';
import {CAPTURE_STEP_MS} from './live-output-state.ts';
import {currentHoliday,christmasPreviewSelected} from './holiday-menu.ts';
import type {HolidayId} from './holiday-calendar.ts';
import {LIVE_COPY} from './i18n-live-office.ts';
import {liveSceneSnapshot,safeOfficeScene,type LiveOfficeScene} from './live-office-model.ts';
import {MotionDirector} from './motion.ts';
import {StageRenderer,type OperatorStageSpeech} from './stage-renderer.ts';
import type {UiLocale} from '../src/types.ts';

const fresh=()=>safeOfficeScene(null);
type SceneEnvelope={scene:LiveOfficeScene;locale:UiLocale;qqMusic?:QqMusicDisplay;privateBotIds?:readonly string[];mediaViewScope?:string;publicAnswer?:PublishedRoomAnswer|null};
type LiveOperator={
  floor?:(nx:number,ny:number)=>void;
  key?:(key:string,down:boolean)=>boolean;
  releaseKeys?:()=>void;
};
export type SceneReader=()=>Promise<SceneEnvelope>;

/** A read-only canvas. Its renderer receives projected data, never the office's own snapshot or motions. */
export class LiveScenePainter{
  private readonly motion=new MotionDirector();
  private readonly stage:StageRenderer;
  private scene:SceneEnvelope|null=null;
  private observedHoliday:HolidayId|null=null;
  private readonly timer:ReturnType<typeof setInterval>;
  private active=true;
  constructor(readonly canvas:HTMLCanvasElement,private readonly dedicatedOutput=false,privateRecovery=false,operator?:LiveOperator,resolution:CaptureResolution=DEFAULT_CAPTURE_RESOLUTION,artifactMediaReader?:ArtifactMediaReader){
    this.stage=new StageRenderer(canvas,{onSelectBot:()=>{},artifactMediaReader,readOnlyDisplay:!privateRecovery,liveOnlyControls:privateRecovery,keepAnimatingWhenHidden:privateRecovery,qqStatusHelp:privateRecovery,
      ...(operator&&privateRecovery&&!dedicatedOutput?{onLiveFloorClick:operator.floor}:{}),
      captureOutput:dedicatedOutput?{...captureDimensions(resolution),frameMs:CAPTURE_STEP_MS}:undefined});
    this.timer=setInterval(()=>{
      if(this.active&&this.scene?.scene.connected)this.stage.refreshPublicLine();
      // A quiet scene can receive 304 indefinitely, including across midnight.
      if(this.active&&this.scene&&this.observedHoliday!==currentHoliday(new Date()))this.render(this.scene.scene,this.scene.locale);
    },15000);
  }
  render(scene:LiveOfficeScene,locale:UiLocale){
    const clean=safeOfficeScene(scene,Date.now(),this.dedicatedOutput),{snapshot,appearances,botLevels,deskProfiles,deskKeepsakes}=liveSceneSnapshot(clean,locale);
    this.scene={scene:clean,locale};
    this.observedHoliday=currentHoliday(new Date());
    this.motion.setLocale(locale);
    const plan=withInventoryFloor(photoOfficeFloorPlan(clean.photoLayout??DEFAULT_PHOTO_LAYOUT,clean.officeFixtures,clean.displayInventory),clean.displayInventory);
    const {avatar,desk}=captureOwnerPresentation(clean.theme,locale,clean.owner,clean.ownerSofaRest,this.motion.elapsedSecs,
      plan?.floor,officeThemeWithLayout(getThemeConfig(clean.theme,locale),plan).officeInteractions);
    const preview=clean.deliveryPreview?{...clean.deliveryPreview,publicCue:true,botId:'live-'+(clean.deliveryPreview.slot+1)}:null;
    this.stage.update({themeId:clean.theme,atmosphereMode:clean.atmosphere,weatherMode:clean.weather,
      snapshot,botLevels,deskProfiles,deskKeepsakes,liveGuests:clean.liveGuests,liveTransfers:clean.liveTransfers,ownerVisit:clean.ownerVisit,publicWork:clean.connected?clean.coworkers:[],publicDialogueLog:clean.publicDialogueLog,publicDialogueReady:clean.deliveryPreviewReady,deliveryShowcase:clean.deliveryShowcase,showBotLevels:clean.showBotLevels,advisor:clean.advisor,ownerAvatar:avatar,projectedOwnerDesk:desk,tokenBoard:clean.tokenBoard,versionBoard:clean.versionBoard,versionBoardPlacement:clean.versionBoardPlacement,movieBoardPlacements:clean.movieBoardPlacements,photoLayout:clean.photoLayout,officeFixtures:clean.officeFixtures,displayInventory:clean.displayInventory,photoVisitors:clean.photoVisitors,publicPhotoMedia:clean.photoMedia,photoStudio:clean.photoStudio,photoAlbum:clean.photoAlbum,showMovieBillboards:clean.showMovieBillboards,approvedMoviePosters:clean.approvedMoviePosters,deliveryPreview:preview,expandDeliveryReports:true,localReaction:clean.reaction,viewerWelcome:clean.viewerWelcome,localReactionPulse:clean.reactionPulse,reactionFeedback:clean.reactionFeedback,roomVote:clean.roomVote,selectedBotId:null,redactMode:true,publishRecordPlayer:true,botAppearances:appearances,motion:this.motion,locale,
      holiday:this.observedHoliday,christmasPaused:clean.festivePaused,christmasPreview:christmasPreviewSelected(),showZones:false,showCollabNetwork:false,bossRaidSuppressed:true});
  }
  setOwnerPose(owner:LiveOwnerPose|null){
    const envelope=this.scene;if(!envelope)return;
    const clean=safeOfficeScene({...envelope.scene,owner});
    if(JSON.stringify(clean.owner??null)===JSON.stringify(envelope.scene.owner??null))return;
    const plan=withInventoryFloor(photoOfficeFloorPlan(clean.photoLayout??DEFAULT_PHOTO_LAYOUT,clean.officeFixtures,clean.displayInventory),clean.displayInventory);
    const {avatar,desk}=captureOwnerPresentation(clean.theme,envelope.locale,clean.owner,clean.ownerSofaRest,this.motion.elapsedSecs,
      plan?.floor,officeThemeWithLayout(getThemeConfig(clean.theme,envelope.locale),plan).officeInteractions);
    this.scene={...envelope,scene:clean};
    this.stage.setLiveOwnerPose(avatar,desk);
  }
  setDeliveryPreview(preview:PublicDeliveryPreview|undefined){
    const envelope=this.scene;
    if(this.dedicatedOutput||!envelope)return;
    const clean=safeOfficeScene({...envelope.scene,deliveryPreview:preview});
    this.scene={...envelope,scene:clean};
    const next=clean.deliveryPreview?{...clean.deliveryPreview,publicCue:true,botId:'live-'+(clean.deliveryPreview.slot+1)}:null;
    this.stage.setLiveDeliveryPreview(next);
  }
  setQqMusic(music:unknown){this.stage.setQqMusic(music);}
  setOperatorReaction(cue:OperatorReaction|null,pulse:OwnerReactionPulse|null=null){this.stage.setOperatorReaction(cue,pulse);}
  setOperatorAdvisor(cue:AdvisorPublicVisual|null){this.stage.setOperatorAdvisor(cue);}
  setPrivateBotSpeech(cue:OperatorStageSpeech|null){this.stage.setPrivateBotSpeech(cue);}
  setPublishedOwnerAnswer(answer:PublishedRoomAnswer|null){this.stage.setPublishedOwnerAnswer(answer);}
  setCaptureVisual(layer:CaptureVisualLayer|null){return this.stage.setCaptureVisual(layer);}
  setActive(active:boolean){this.active=active;this.stage.setActive(active);}
  protect(){this.setActive(false);this.stage.clearRenderRecovery();}
  dispose(){clearInterval(this.timer);this.scene=null;this.active=false;this.stage.dispose();}
}
type OwnerSceneControls=Readonly<{artifactMediaReader?:ArtifactMediaReader;initialScene?:()=>LiveOfficeScene;toolbar:HTMLElement;closeMenu:()=>void;operator?:LiveOperator;visible?:(active:boolean)=>void}>;
/** Private operator view only. Leaving it does not touch the separate capture server. */
/** An IPC failure removes transient conversation/guest data without replacing
 * the last anonymous office geometry with an unrelated default map. */
export function anonymousLayoutFallback(v:LiveOfficeScene|null):LiveOfficeScene{
 if(!v)return fresh();
 return safeOfficeScene({...fresh(),theme:v.theme,atmosphere:v.atmosphere,weather:v.weather,
  versionBoardPlacement:v.versionBoardPlacement,movieBoardPlacements:v.movieBoardPlacements,photoLayout:v.photoLayout,
  officeFixtures:v.officeFixtures,displayInventory:v.displayInventory,showMovieBillboards:v.showMovieBillboards,
  ...(v.tokenBoard?{tokenBoard:{point:v.tokenBoard.point}}:{}),versionBoard:v.versionBoard?staticVersionBoard(v.versionBoard):undefined});
}
export class OfficeLiveSceneOverlay{
  readonly dialog=document.createElement('dialog');
  readonly canvas=document.createElement('canvas');
  private readonly drawer:QuietLiveToolbar|null;
  private painter:LiveScenePainter|null=null;
  private loop:ReturnType<typeof setInterval>|null=null;
  private generation=0;
  private reading=false;
  private refreshQueued=false;
  private anchor:HTMLElement|null=null;
  private locale:UiLocale='zh-CN';
  // Never include real ids in the scene projection; this lookup lives only in the private dialog.
  private privateBotIds:readonly string[]=[];
  private mediaViewScope:string|undefined;
  private mediaNoticeRevision=0;
  private mediaNotice:{ids:readonly string[];scope:string|undefined;preview:PublicDeliveryPreview|undefined}|null=null;
  private privateSpeech:PrivateBotSpeech|null=null;
  private layoutScene:LiveOfficeScene|null=null;
  private readonly visibility=()=>{
    if(!this.dialog.open)return;
    // This is the operator window, not the independent capture source.
    this.owner?.visible?.(!document.hidden);
    if(document.hidden)this.owner?.operator?.releaseKeys?.();
    void this.sync();
  };
  constructor(private readonly read:SceneReader,attach:HTMLElement,private readonly owner?:OwnerSceneControls){
    this.dialog.className='bw-live-scene';
    this.dialog.setAttribute('aria-label',LIVE_COPY['zh-CN'].live);
    this.dialog.tabIndex=-1;
    this.canvas.setAttribute('aria-hidden','true');
    if(owner?.operator){
      this.canvas.classList.add('bw-live-operator-canvas');this.canvas.tabIndex=0;
      this.canvas.removeAttribute('aria-hidden');this.canvas.setAttribute('role','region');
    }
    this.dialog.append(this.canvas);
    this.drawer=owner?new QuietLiveToolbar(this.dialog,owner.toolbar):null;
    this.dialog.addEventListener('cancel',ev=>{ev.preventDefault();this.close();});
    this.dialog.addEventListener('keydown',ev=>{
      ev.stopPropagation();
      if(ev.key==='Escape'&&!ev.defaultPrevented){ev.preventDefault();this.close();return;}
      this.handleOperatorKey(ev,true);
    });
    this.dialog.addEventListener('keyup',ev=>{ev.stopPropagation();this.handleOperatorKey(ev,false);});
    this.dialog.addEventListener('focusout',()=>this.owner?.operator?.releaseKeys?.());
    this.dialog.addEventListener('close',()=>{if(!this.dialog.open)this.cleanup();});
    document.addEventListener('visibilitychange',this.visibility);
    attach.append(this.dialog);
  }
  private handleOperatorKey(e:KeyboardEvent,down:boolean){
    if(!e.isTrusted||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.hidden||
      e.target instanceof Element&&e.target.closest('button,input,textarea,select,[contenteditable=true],[role=menu]'))return;
    if(this.owner?.operator?.key?.(e.key,down))e.preventDefault();
  }
  toggle(locale:UiLocale,anchor:HTMLElement|null=null){
    if(this.dialog.open){this.close();return;}
    this.open(locale,anchor);
  }
  open(locale:UiLocale,anchor:HTMLElement|null=null){
    if(this.dialog.open)return;
    this.locale=locale;this.anchor=anchor;this.generation++;this.reading=false;this.refreshQueued=false;this.mediaViewScope=undefined;this.mediaNotice=null;this.mediaNoticeRevision=0;
    this.owner?.closeMenu();
    this.dialog.showModal();this.repaintCopy();(this.owner?.operator?this.canvas:this.dialog).focus({preventScroll:true});
    this.drawer?.mount(locale);
    this.painter=new LiveScenePainter(this.canvas,false,true,this.owner?.operator,undefined,this.owner?.artifactMediaReader);this.layoutScene=this.owner?.initialScene?.()??null;this.painter.render(this.layoutScene??fresh(),locale);
    this.owner?.visible?.(!document.hidden);
    void this.sync();
    this.loop=setInterval(()=>void this.sync(),2000);
  }
  private repaintCopy(){
    this.dialog.setAttribute('aria-label',LIVE_COPY[this.locale].live);
    if(this.owner?.operator)this.canvas.setAttribute('aria-label',LIVE_COPY[this.locale].mapInput);
    this.drawer?.setLocale(this.locale);
    if(this.anchor)paintLiveOfficeButton(this.anchor,this.locale,this.dialog.open);
  }
  private async sync(){
    if(this.reading||!this.dialog.open)return;
    const gen=this.generation,seenMedia=this.mediaNoticeRevision;this.reading=true;
    try{
      const payload=await this.read();
      if(gen!==this.generation||!this.dialog.open)return;
      if(payload.locale==='en'||payload.locale==='ko'||payload.locale==='zh-CN')this.locale=payload.locale;
      this.repaintCopy();
      this.privateBotIds=this.owner?.operator?payload.privateBotIds??[]:[];
      this.mediaViewScope=this.owner?.operator?payload.mediaViewScope:undefined;
      let clean=safeOfficeScene(payload.scene);
      // An older full-scene reply may not resurrect a withdrawn current
      // cue or overwrite a newer worker marker. Preserve its other fields.
      if(seenMedia!==this.mediaNoticeRevision&&this.mediaNotice){
        const n=this.mediaNotice;
        const marker=sameOperatorMediaScope(n.scope,this.mediaViewScope)&&sameOperatorMediaRoster(n.ids,this.privateBotIds)?n.preview:undefined;
        if(marker||clean.deliveryPreview?.format==='media-v3')clean=safeOfficeScene({...clean,deliveryPreview:marker});
      }
      this.layoutScene=clean;this.painter?.render(this.layoutScene,this.locale);
      this.paintPrivateBotSpeech();
      this.painter?.setQqMusic(payload.qqMusic);this.painter?.setPublishedOwnerAnswer(payload.publicAnswer??null);
    }catch{if(gen===this.generation&&this.dialog.open){
      this.privateBotIds=[];this.paintPrivateBotSpeech();this.painter?.render(anonymousLayoutFallback(this.layoutScene),this.locale);this.painter?.setQqMusic(null);this.painter?.setPublishedOwnerAnswer(null);
    }}
    finally{if(gen===this.generation){
      this.reading=false;
      // A fresh approved marker/withdrawal may arrive during the prior
      // read. Coalesce it into one follow-up; never overlap scene reads.
      if(this.refreshQueued&&this.dialog.open){this.refreshQueued=false;queueMicrotask(()=>{void this.sync();});}
    }}
  }
  observeApprovedMediaCue(cue:DeliveryPreview|null|undefined,ids:readonly string[],scope:string|undefined){
    if(!this.dialog.open||!this.owner?.operator)return;
    this.mediaNoticeRevision++;
    const same=sameOperatorMediaScope(scope,this.mediaViewScope)&&sameOperatorMediaRoster(ids,this.privateBotIds);
    const marker=same&&this.layoutScene?.connected&&this.layoutScene.theme==='startup_office'?
      approvedOperatorMediaCue(cue,ids,this.privateBotIds,scope,this.mediaViewScope,Date.now()):undefined;
    this.mediaNotice={ids,scope,preview:marker};
    // Worker-projected approval only. Never copy raw Bot ids, a private cue,
    // another office or a stale anonymous slot into the selected scene.
    if(this.layoutScene&&(marker||this.layoutScene.deliveryPreview?.format==='media-v3')){
      this.layoutScene=safeOfficeScene({...this.layoutScene,deliveryPreview:marker});
      this.painter?.setDeliveryPreview(this.layoutScene.deliveryPreview);
    }
    if(!same||!this.layoutScene?.connected)this.refresh();
  }
  setOwnerPose(owner:LiveOwnerPose|null){if(this.dialog.open)this.painter?.setOwnerPose(owner);}
  setOperatorReaction(cue:OperatorReaction|null,pulse:OwnerReactionPulse|null=null){if(this.dialog.open)this.painter?.setOperatorReaction(cue,pulse);}
  setOperatorAdvisor(cue:AdvisorPublicVisual|null){if(this.dialog.open)this.painter?.setOperatorAdvisor(cue);}
  setPrivateBotSpeech(cue:PrivateBotSpeech|null){
    if(!this.dialog.open||!this.owner?.operator)return;
    this.privateSpeech=cue;this.paintPrivateBotSpeech();
  }
  private paintPrivateBotSpeech(){
    const cue=this.privateSpeech,slot=cue?this.privateBotIds.indexOf(cue.botId):-1;
    this.painter?.setPrivateBotSpeech(cue&&slot!==-1&&!document.hidden&&document.hasFocus()?{slot,text:cue.text,until:cue.until}:null);
  }
  refresh(){if(this.reading&&this.dialog.open){this.refreshQueued=true;return;}void this.sync();}
  setCaptureMenuOpen(open:boolean){this.drawer?.setMenuOpen(open);}
  close(){
    const anchor=this.anchor;
    this.cleanup();
    if(this.dialog.open)this.dialog.close();
    if(anchor?.isConnected)anchor.focus({preventScroll:true});
  }
  private cleanup(){
    this.owner?.visible?.(false);this.generation++;this.refreshQueued=false;this.mediaViewScope=undefined;this.mediaNotice=null;this.mediaNoticeRevision=0;
    this.privateBotIds=[];this.privateSpeech=null;this.layoutScene=null;
    if(this.loop)clearInterval(this.loop);this.loop=null;
    this.painter?.dispose();this.painter=null;
    this.owner?.operator?.releaseKeys?.();this.owner?.closeMenu();this.drawer?.unmount();
    if(this.anchor)paintLiveOfficeButton(this.anchor,this.locale,false);
    this.anchor=null;
  }
  dispose(){document.removeEventListener('visibilitychange',this.visibility);this.close();this.drawer?.dispose();this.dialog.remove();}
}
