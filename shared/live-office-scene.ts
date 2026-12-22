import {OFFICE_RECOVERY_COPY} from './i18n-office-recovery.ts';
import {QQ_MUSIC_COPY} from './i18n-qq-music.ts';
import {safeQqMusic} from './qq-music.ts';
import type {LiveCaptureControls} from './live-capture-controls.ts';
import type {QqMusicDisplay} from './qq-music.ts';
import type {CaptureVisualLayer} from './live-visual-contract.ts';
import {CAPTURE_WIDTH,CAPTURE_HEIGHT,CAPTURE_STEP_MS} from './live-output-state.ts';
import {currentHoliday,christmasPreviewSelected} from './holiday-menu.ts';
import type {HolidayId} from './holiday-calendar.ts';
import {LIVE_COPY} from './i18n-live-office.ts';
import {liveSceneSnapshot,safeOfficeScene,type LiveOfficeScene} from './live-office-model.ts';
import {MotionDirector} from './motion.ts';
import {StageRenderer} from './stage-renderer.ts';
import type {UiLocale} from '../src/types.ts';

const fresh=()=>safeOfficeScene(null);
type SceneEnvelope={scene:LiveOfficeScene;locale:UiLocale;qqMusic?:QqMusicDisplay};
export type SceneReader=()=>Promise<SceneEnvelope>;

/** A read-only canvas. Its renderer receives projected data, never the office's own snapshot or motions. */
export class LiveScenePainter{
  private readonly motion=new MotionDirector();
  private readonly stage:StageRenderer;
  private scene:SceneEnvelope|null=null;
  private observedHoliday:HolidayId|null=null;
  private readonly timer:ReturnType<typeof setInterval>;
  private active=true;
  constructor(readonly canvas:HTMLCanvasElement,dedicatedOutput=false,privateRecovery=false){
    this.stage=new StageRenderer(canvas,{onSelectBot:()=>{},readOnlyDisplay:!privateRecovery,captureOutput:dedicatedOutput?{width:CAPTURE_WIDTH,height:CAPTURE_HEIGHT,frameMs:CAPTURE_STEP_MS}:undefined});
    this.timer=setInterval(()=>{
      // A quiet scene can receive 304 indefinitely, including across midnight.
      if(this.active&&this.scene&&this.observedHoliday!==currentHoliday(new Date()))this.render(this.scene.scene,this.scene.locale);
    },15000);
  }
  render(scene:LiveOfficeScene,locale:UiLocale){
    const clean=safeOfficeScene(scene),{snapshot,appearances}=liveSceneSnapshot(clean);
    this.scene={scene:clean,locale};
    this.observedHoliday=currentHoliday(new Date());
    this.motion.setLocale(locale);
    this.stage.update({themeId:clean.theme,atmosphereMode:clean.atmosphere,weatherMode:clean.weather,
      snapshot,selectedBotId:null,redactMode:true,publishRecordPlayer:true,botAppearances:appearances,motion:this.motion,locale,
      holiday:this.observedHoliday,christmasPaused:clean.festivePaused,christmasPreview:christmasPreviewSelected(),showZones:false,showCollabNetwork:false,bossRaidSuppressed:true});
  }
  setQqMusic(music:unknown){this.stage.setQqMusic(music);}
  setCaptureVisual(layer:CaptureVisualLayer|null){return this.stage.setCaptureVisual(layer);}
  setActive(active:boolean){this.active=active;this.stage.setActive(active);}
  protect(){this.setActive(false);this.stage.clearRenderRecovery();}
  dispose(){clearInterval(this.timer);this.scene=null;this.active=false;this.stage.dispose();}
}
type OwnerSceneControls=Readonly<{
  capture:LiveCaptureControls;
  privateConsole:(locale:UiLocale,anchor:HTMLElement)=>void;
}>;
type DocPiP={requestWindow(options:{width:number;height:number;disallowReturnToOpener:boolean}):Promise<Window>};
const e=(tag:'button'|'div'|'p'|'dialog',cls:string)=>{const x=document.createElement(tag);x.className=cls;return x;};
const blank=(canvas:HTMLCanvasElement)=>{const c=canvas.getContext('2d');if(c){c.resetTransform();c.fillStyle='#05070b';c.fillRect(0,0,canvas.width,canvas.height);}};
export class OfficeLiveSceneOverlay{
  readonly dialog=document.createElement('dialog');
  readonly canvas=document.createElement('canvas');
  private readonly controls=e('div','bw-live-scene-controls');
  private readonly heading=e('p','bw-live-owner-heading');
  private readonly privateConsole=document.createElement('button');
  private readonly sourceState=e('p','bw-live-owner-state');
  private readonly connection=e('p','bw-live-owner-connection');
  private qq:QqMusicDisplay={state:'offline'};
  private readFailed=false;
  private readonly notice=e('p','bw-live-scene-notice');
  private readonly exit=document.createElement('button');
  private readonly popout=document.createElement('button');
  private readonly back=document.createElement('button');
  private readonly block=e('div','bw-live-protected');
  private painter:LiveScenePainter|null=null;
  private loop:ReturnType<typeof setInterval>|null=null;
  private generation=0;
  private reading=false;
  private blocked=false;
  private frame=0;
  private cleanWindow:Window|null=null;
  private cleanCanvas:HTMLCanvasElement|null=null;
  private anchor:HTMLElement|null=null;
  private locale:UiLocale='zh-CN';
  private readonly visibility=()=>{
    if(!this.dialog.open||this.blocked)return;
    // A hidden control window is not an explicit revoke. A clean window never
    // gains the private toolbar or console and the 18767 source is unaffected.
    this.painter?.setActive(!document.hidden);
    if(!document.hidden)void this.sync();
  };
  constructor(private readonly read:SceneReader,attach:HTMLElement,private readonly owner?:OwnerSceneControls){
    this.dialog.className='bw-live-scene';
    this.dialog.setAttribute('aria-label',LIVE_COPY['zh-CN'].live);
    this.canvas.setAttribute('aria-hidden','true');
    this.exit.type=this.popout.type=this.back.type='button';
    this.exit.className='bw-live-corner';this.exit.textContent='×';
    this.exit.addEventListener('click',()=>this.mask());
    this.back.addEventListener('click',()=>this.finish());
    this.popout.addEventListener('click',()=>void this.independentWindow());
    this.privateConsole.type='button';this.privateConsole.dataset.liveOwner='private';
    this.privateConsole.addEventListener('click',ev=>{
      if(ev.isTrusted&&!document.hidden&&!this.blocked)this.owner?.privateConsole(this.locale,this.privateConsole);
    });
    this.controls.setAttribute('role','region');
    this.connection.setAttribute('role','status');
    this.notice.setAttribute('role','status');
    this.block.append(this.back,this.notice);
    this.controls.append(this.heading,this.exit,this.popout);
    if(this.owner)this.controls.append(this.privateConsole,this.sourceState,this.connection);
    this.dialog.append(this.canvas,this.controls,this.block);
    this.dialog.addEventListener('cancel',ev=>{ev.preventDefault();this.mask();});
    this.dialog.addEventListener('keydown',ev=>{
      ev.stopPropagation();
      if(ev.key==='Escape'){ev.preventDefault();this.mask();}
    });
    this.dialog.addEventListener('close',()=>this.stop());
    document.addEventListener('visibilitychange',this.visibility);
    attach.append(this.dialog);
  }
  open(locale:UiLocale,anchor:HTMLElement|null=null){
    if(this.dialog.open)return;
    this.locale=locale;this.anchor=anchor;this.blocked=false;this.generation++;this.reading=false;this.readFailed=false;
    if(this.owner){
      this.owner.capture.compact(true);
      this.controls.append(this.owner.capture.root);
      void this.owner.capture.refresh(locale);
    }
    this.repaintCopy();
    this.dialog.classList.remove('bw-live-no-popout');
    this.dialog.showModal();
    this.painter=new LiveScenePainter(this.canvas,false,true);this.painter.render(fresh(),locale);
    if(document.hidden)this.painter.setActive(false);
    void this.sync();
    this.loop=setInterval(()=>void this.sync(),2000);
  }
  private repaintCopy(){
    const s=LIVE_COPY[this.locale];
    this.dialog.setAttribute('aria-label',s.live);
    this.exit.title=s.exit;this.exit.setAttribute('aria-label',s.exit);
    this.back.textContent=s.back;
    this.popout.textContent=s.popout;
    const words=OFFICE_RECOVERY_COPY[this.locale],music=QQ_MUSIC_COPY[this.locale];
    this.heading.textContent=words.heading;this.controls.setAttribute('aria-label',words.heading);
    this.privateConsole.textContent=words.private;
    const playStatus=this.qq.state==='playing'?music.brand:this.qq.state==='paused'?music.paused:this.qq.state==='idle'?music.idle:music.offline;
    const status=words.platform+' · '+words.music+': '+playStatus;
    if(this.sourceState.textContent!==status)this.sourceState.textContent=status;
    this.connection.hidden=!this.readFailed;
    if(this.readFailed)this.connection.textContent=words.connection;
    this.owner?.capture.setLocale(this.locale);
    this.block.classList.toggle('bw-live-protected-visible',this.blocked);
    this.controls.hidden=this.blocked;
  }
  private async sync(){
    if(this.reading||this.blocked||!this.dialog.open||document.hidden)return;
    const gen=this.generation;this.reading=true;
    try{
      const payload=await this.read();
      if(gen!==this.generation||!this.dialog.open||this.blocked)return;
      if(payload.locale==='en'||payload.locale==='ko'||payload.locale==='zh-CN')this.locale=payload.locale;
      this.readFailed=false;this.qq=safeQqMusic(payload.qqMusic,Date.now());this.repaintCopy();
      this.painter?.render(safeOfficeScene(payload.scene),this.locale);
      this.painter?.setQqMusic(this.qq);
    }catch{if(gen===this.generation){
      this.readFailed=true;this.qq={state:'offline'};this.repaintCopy();
      this.painter?.render(fresh(),this.locale);this.painter?.setQqMusic(null);
    }}
    finally{if(gen===this.generation)this.reading=false;}
  }
  private mask(){
    if(this.blocked)return;
    this.blocked=true;this.generation++;
    this.owner?.capture.clearLinkPresentation();
    this.painter?.dispose();this.painter=null;
    if(this.loop)clearInterval(this.loop);this.loop=null;
    blank(this.canvas);if(this.cleanCanvas)blank(this.cleanCanvas);
    this.block.append(this.notice);
    this.notice.textContent=LIVE_COPY[this.locale].protected;
    this.notice.hidden=false;this.repaintCopy();
    this.back.focus();
  }
  private finish(){
    if(!this.blocked)return;
    const anchor=this.anchor;
    this.stop();
    if(this.dialog.open)this.dialog.close();
    if(anchor?.isConnected)anchor.focus();
  }
  private stop(){
    this.generation++;
    if(this.loop)clearInterval(this.loop);this.loop=null;
    if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;
    this.painter?.dispose();this.painter=null;
    if(this.cleanCanvas)blank(this.cleanCanvas);
    this.cleanWindow?.close();this.cleanWindow=null;this.cleanCanvas=null;
    if(this.owner?.capture.root.parentElement===this.controls){
      this.owner.capture.close(true);this.owner.capture.root.remove();
    }
    this.notice.hidden=true;this.anchor=null;
  }
  dispose(){document.removeEventListener('visibilitychange',this.visibility);this.stop();if(this.dialog.open)this.dialog.close();this.dialog.remove();}
  private async independentWindow(){
    const api=(window as Window&{documentPictureInPicture?:DocPiP}).documentPictureInPicture;
    if(this.blocked||!this.dialog.open||this.cleanWindow)return;
    const gen=this.generation;
    try{
      if(!api)throw Error();
      const clean=await api.requestWindow({width:960,height:536,disallowReturnToOpener:true});
      if(gen!==this.generation||this.blocked){clean.close();return;}
      this.cleanWindow=clean;clean.document.title=LIVE_COPY[this.locale].live;
      clean.document.body.replaceChildren();
      clean.document.documentElement.style.background='#05070b';
      clean.document.body.style.cssText='margin:0;background:#05070b;overflow:hidden;width:100vw;height:100vh';
      const canvas=clean.document.createElement('canvas');this.cleanCanvas=canvas;
      canvas.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
      clean.document.body.append(canvas);
      clean.addEventListener('pagehide',()=>{if(this.cleanWindow===clean){this.cleanWindow=null;this.cleanCanvas=null;}},{once:true});
      const draw=()=>{
        if(!this.cleanCanvas||this.cleanWindow!==clean||clean.closed)return;
        if(canvas.width!==this.canvas.width)canvas.width=this.canvas.width;
        if(canvas.height!==this.canvas.height)canvas.height=this.canvas.height;
        if(this.blocked)blank(canvas);else canvas.getContext('2d')?.drawImage(this.canvas,0,0);
        this.frame=requestAnimationFrame(draw);
      };
      draw();
    }catch{
      if(gen!==this.generation||this.blocked)return;
      this.controls.append(this.notice);
      this.notice.hidden=false;this.notice.textContent=LIVE_COPY[this.locale].popoutFailed;
      this.dialog.classList.add('bw-live-no-popout');
    }
  }
}
