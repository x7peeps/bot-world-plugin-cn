import {DeliverablesView} from '../shared/deliverables-view.ts';
import type {DeliverableEntry} from '../shared/deliverable-types.ts';
import { HOLIDAYS } from '../shared/holiday-calendar.ts';
import { computeBotRpgProfile } from '../shared/bot-rpg.ts';
import { buildDeskDisplays } from '../shared/desk-display.ts';
import type { BotRpgProfile,DeskPropId } from '../src/types.ts';
import { deskPreferencesAfterDrop, type DeskPlacement } from '../shared/petal-seats.ts';
import { OwnerAvatarController } from '../shared/owner-avatar.ts';
import { handlePetalFacilityTap,requestOfficeFacility } from '../shared/petal-recreation.ts';
import { PETAL_GLASS_PATH, PETAL_GLASS_H, PETAL_GLASS_W, petalBackground } from '../shared/petal-atmosphere.ts';
import { studioCrewEffects } from '../shared/studio-assistant-gestures.ts';
import { diffSnapshots } from '../src/events.ts';
import { STUDIO_SCREEN_ATLAS, STUDIO_SCREEN_FILMS, STUDIO_SCREEN_H, STUDIO_SCREEN_W } from '../shared/studio-screens.ts';
import { awardDeskKeepsakes } from '../src/desk-keepsakes.ts';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { OFFICE_BREAKS, deskActivity, type OfficeBreakKind } from '../shared/office-breaks.ts';
import { MotionDirector, ReplayController } from '../shared/motion.ts';
import { StageRenderer, type StageRenderInput } from '../shared/stage-renderer.ts';
import { createEmptySnapshot, isValidThemeId, STAGE_HELPERS_PER_BOT, type AtmosphereMode, type WeatherMode, type BotState, type DeskCoordinate, type WorkerState, type UiLocale } from '../src/types.ts';

const query = new URLSearchParams(location.search);
const holidayPreview = HOLIDAYS.find(h => h.id === query.get('holiday'))?.id;
const n = Number(query.get('count') ?? 20);
const count = Number.isInteger(n) && n >= 0 && n <= 26 ? n : 20;
const requestedTheme = query.get('theme');
const themeId = isValidThemeId(requestedTheme) ? requestedTheme : 'startup_office';
const canvas = document.querySelector('canvas')!;
const snapshot = createEmptySnapshot();
const theme = getThemeConfig(themeId);
const propsEnabled = query.get('props') === '1' || ['drag','lock','drag-mouse','drag-touch','drag-swap'].includes(query.get('showcase')??'');
const ornamentProof = query.get('ornaments') === '1';
const waitingHelpers = query.get('helpers') === 'waiting';
const helpersEnabled = query.get('helpers') === '1' || waitingHelpers;
const crewFxEnabled = query.get('crewfx') === '1';
const calmProof = query.get('calm') === '1';
const leisureProof = query.get('leisure') === '1';
const groupProof = query.get('groups') === '1';
const crewEnabled = query.get('crew') === '1' && themeId === 'startup_office';
const labelProbe = query.get('labels') === '1';
const showcase = query.get('showcase');
const recordProof=query.get('record');
const screensEnabled = Boolean(showcase) || query.get('screens') === '1';
const skyProof = query.get('skies') === '1';
const lightPref = query.get('light');
const light = (['auto','day','sunset','night'].includes(lightPref??'') ? lightPref : 'day') as AtmosphereMode;
const weatherPref=query.get('weather');
const wantedWeather=(['auto','clear','rain','snow','starlight'].includes(weatherPref??'') ? weatherPref : 'clear') as WeatherMode;
const specialties = ['代码开发','视频剪辑','音乐音频','系统运维','情报研究','视觉设计','工作协调'];
const labels = ['搭档', '守望', '桔梗', '云朵', '松子', '工具箱', '纸飞机', '小巡', '书签', '团子', '小桥', '核桃', '晴雨', '芽芽', '小芽', '风铃', '小鹿', '山雀', '元气', '茶茶', '溢出一', '溢出二', '溢出三', '溢出四', '溢出五', '溢出六'];
if(showcase){labels[0]='小助理';labels[1]='安全员';}
if (showcase === 'i18n') {
  labels.forEach((_,i)=>{labels[i]=['Sky','Kai','Ray','Sol','Kim','Max','May','Lou','Ash','Pip','Rio','Eli','Ari','Jo'][i]??'P'+i;});
}
if (showcase === 'names') {
  labels[0] = '日常协作与任务调度小助理';
  labels[1] = 'SecurityReviewAssistant';
  labels[5] = '跨平台界面设计与开发工程师';
  labels[7] = 'Product Quality Assurance';
}
const looks = ['ddochi','security','iac','cloud_ops','cost','internal_tools','personal_assist','cve','doc_review','bot_world'] as const;
const botAppearances: Record<string, (typeof looks)[number]> = {};
const workTools=['apply_patch','web_search','draft','ffmpeg','figma','deploy','dispatch'];
const workRoles=['代码开发','资料查找','写作','视频剪辑','视觉设计','系统运维','协调'];
for (let i = 0; i < count; i++) {
  const id = `qa-${i}`;
  snapshot.bots[id] = {
    id, name: labels[i], agent: 'claude', paused: false, specialty: propsEnabled ? specialties[i % specialties.length] : 'Triage',
    status: { kind: 'Idle' }, currentTaskTitle: null, currentTool: null,
    lastActivityAt: Date.now(), homeChatId: '', needsYouCount: 0, activeWorkerCount: 0,
  } as BotState;
  if (showcase === 'monitors' && i===0) {
    snapshot.bots[id].paused = true;
    snapshot.bots[id].status = {kind:'Paused'};
  } else if (showcase && i===2) {
    snapshot.bots[id].status={kind:'NeedsOwner', count:1, prompt:'PRIVATE_FIXTURE_PROMPT',optionsCount:0};
    snapshot.bots[id].needsYouCount=1;
  } else if (showcase && i===3) {
    snapshot.bots[id].status={kind:'Error',message:'PRIVATE_FIXTURE_ERROR'};
  } else if (screensEnabled && (!showcase || i>=4 && i<=9)) {
    const bot=snapshot.bots[id];
    bot.specialty=workRoles[i%workRoles.length];
    bot.currentTool=workTools[i%workTools.length];
    bot.currentTaskTitle='PRIVATE_FIXTURE_TITLE_HIDE';
    bot.status={kind:'Working',tool:bot.currentTool};
  }
  if (helpersEnabled) {
    const wid = `helper-${i}`;
    snapshot.workers[wid] = {
      dispatchId: wid, taskId: wid, runId: wid, parentBotId: id, parentBotName: labels[i], provider:'claude',
      model:'sonnet', workerState:'ready', dispatchStatus:'dispatched', terminalState:'attached',
      worktreeId:wid, liveness:'Live', activity:waitingHelpers?'waiting':'working', toolName:null, taskTitle:'连排助手验证', updatedAt:Date.now(),
    } as WorkerState;
    snapshot.bots[id].activeWorkerCount=1;
  }
  snapshot.botOrder.push(id);
  botAppearances[id] = looks[i % looks.length];
}
function qaStatus(id:string,working:boolean){
  const bot=snapshot.bots[id];
  if(!bot)return;
  bot.currentTool=working?workTools[Number(id.slice(3))%workTools.length]:null;
  bot.currentTaskTitle=null;
  bot.needsYouCount=0;bot.activeWorkerCount=0;
  bot.status=working?{kind:'Working',tool:bot.currentTool}:{kind:'Idle'};
}
if(showcase==='drag-swap')qaStatus('qa-4',false);
if(showcase==='drag')qaStatus('qa-13',false);
if(showcase && ['concurrent','fitness','fitness-group','fitness-owner','record-idle','breaks','dispatch','security','walking'].includes(showcase)){
  for(const id of snapshot.botOrder)qaStatus(id,false);
}
if(groupProof) {
  for(const i of [0,5,10,17]) for(let n=0;n<5;n++) {
    const parent='qa-'+i,id='petal-'+i+'-'+n;
    snapshot.workers[id]={dispatchId:id,taskId:id,runId:id,parentBotId:parent,parentBotName:labels[i],provider:'claude',
      model:null,workerState:'pending',dispatchStatus:'queued',terminalState:'attached',
      worktreeId:id,liveness:'Live',activity:'waiting',toolName:null,taskTitle:null,updatedAt:Date.now()} as WorkerState;
    snapshot.bots[parent].activeWorkerCount++;
  }
}
if (crewEnabled) {
  const parent = snapshot.botOrder[2] ?? snapshot.botOrder[0];
  for (let i=0;parent&&i<4;i++) {
    const id='crew-'+i;
    snapshot.workers[id]={
      dispatchId:id,taskId:id,runId:id,parentBotId:parent,parentBotName:snapshot.bots[parent].name,
      provider:'claude',model:null,workerState:'ready',dispatchStatus:'dispatched',terminalState:'attached',
      terminalHandle:null,worktreeId:id,liveness:'Live',activity:i===0?'working':'waiting',toolName:null,
      taskTitle:null,updatedAt:Date.now(),
    };
  }
  if (parent) snapshot.bots[parent].activeWorkerCount=4;
}
snapshot.capturedAt = query.has('hour') ? new Date(2026,11,21,Number(query.get('hour'))||0,0).getTime() : Date.now();
snapshot.runtime.connected = true;
const clockOrigin=Date.now();
let fakeOfficeClock=clockOrigin;
const motion=new MotionDirector(showcase==='long-sleep'?{now:()=>fakeOfficeClock}:undefined);
motion.syncLayout(snapshot, theme);
motion.banterEnabled = false;
const requestedScene = query.get('scene');
const scene = OFFICE_BREAKS.find((kind) => kind === requestedScene);
const live = Boolean(scene && query.get('start') === 'transition');
function cueScene(kind: OfficeBreakKind) {
  for (let i = 0; i < 4200; i++) {
    motion.step(.04, snapshot, theme, undefined, true);
    const a = motion.officeVisits.find(v=>v.kind===kind);
    if (a?.kind !== kind) continue;
    if (live && (a.phase === 'outbound' && a.progress >= .78 ||
      (kind === 'slack' || kind === 'nap') && a.phase === 'action')) return a;
    if (!live && a.phase === 'action' && a.progress >= .56) return a;
  }
  throw new Error(`Production scheduler did not reach ${kind}`);
}
const ornamentRoles=['camera','duck','record','toolbox','lens','palette','cup','notes','film','router','swatch','headphones'] as const;
const ornamentXp:DeskPropId[]=['gold_trophy','rubber_duck','mini_plant','mech_keyboard','dual_monitor','cat_plush'];
const qaRoles=ornamentProof?Object.fromEntries(snapshot.botOrder.map((id,i)=>[id,ornamentRoles[i%ornamentRoles.length]])):undefined;
const qaRpg:Record<string,BotRpgProfile>|undefined=ornamentProof?Object.fromEntries(snapshot.botOrder.map((id,i)=>
  [id,computeBotRpgProfile(id,{xp:560,equippedProp:ornamentXp[i%ornamentXp.length]})])):undefined;
const drawn = { seats: 0, standing: 0, helpers: 0, any: 0 };
const renderedBoxes: number[][] = [];
const metrics:Array<{src:string;box:number[];alpha:number;turn:number}> = [];
const owner=new OwnerAvatarController();
if(leisureProof){
  owner.configurePetalFloor(theme.designSize);
  owner.setRoaming(true,[theme.bossDesk.x/theme.designSize[0],theme.bossDesk.y/theme.designSize[1]]);
}
const nativeClear=ctxClear();
function ctxClear() {
  return canvas.getContext('2d')!.clearRect.bind(canvas.getContext('2d')!);
}

const ctx = canvas.getContext('2d')!;
let darkPlates = 0;
let crewStickers = 0;
let idleCoffeeBadges = 0;
let glassLayers = 0;
let glassOrder = -1;
let framePaints = 0;
let litActors = 0;
let christmasHats=0;
const displayTiles: Array<{film:string;frame:number;x:number;y:number;w:number;h:number;alpha:number}> = [];
const visibleStrings: string[] = [];
let deliverySpeechAt:readonly [number,number]|null=null;
const paintedNames: Array<{name:string;x:number;y:number}> = [];
const calmStart=performance.now();
const calmFrames: Array<{t:number;dt:number;dy:number;dw:number;dturn:number;screens:number;stickers:number;
  gestures:string[];hops:Array<{id:string;x:number;y:number;lift:number}>}> = [];
let calmReference: typeof metrics | null = null;
let calmQueued=false;
function sampleSeatedFrame() {
  calmQueued=false;
  const main=metrics.filter(m=>!m.src.startsWith('worker_helper/') && m.src.endsWith('/sit-back.png'));
  if(main.length!==count || !document.documentElement.dataset.renderReady || calmFrames.length>=6500)return;
  if(!calmReference)calmReference=main.map(m=>({...m,box:[...m.box]}));
  let dt=0,dy=0,dw=0,dturn=0;
  for(const [i,m] of main.entries()){
    const [,refY,,refB]=calmReference[i].box, [x,y,r,b]=m.box;
    dt=Math.max(dt,Math.abs(m.box[0]-calmReference[i].box[0]));
    dy=Math.max(dy,Math.abs(y-refY));
    dw=Math.max(dw,Math.abs((b-y)-(refB-refY)),Math.abs((r-x)-(calmReference[i].box[2]-calmReference[i].box[0])));
    dturn=Math.max(dturn,Math.abs(m.turn-calmReference[i].turn));
  }
  const actors=motion.studioAssistants.actors();
  const effects=studioCrewEffects(actors,'zh-CN',window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const hops=effects.filter(e=>e.gesture==='hop').flatMap(e=>{
    const a=actors.find(a=>a.id===e.id);
    return a?[{id:a.id,x:a.x,y:a.y,lift:e.lift}]:[];
  });
  calmFrames.push({t:performance.now()-calmStart,dt,dy,dw,dturn,screens:displayTiles.length,stickers:crewStickers,
    gestures:[...new Set(effects.flatMap(e=>e.gesture?[e.gesture]:[]))],hops});
}
ctx.clearRect = (...args) => {
  if(calmProof&&!calmQueued){calmQueued=true;queueMicrotask(sampleSeatedFrame);}
  idleCoffeeBadges=0; metrics.length=0; paintedNames.length=0; displayTiles.length=0; visibleStrings.length=0; deliverySpeechAt=null; darkPlates=0; crewStickers=0; glassLayers=0; glassOrder=-1; framePaints=0; litActors=0; christmasHats=0; return nativeClear(...args);};
if (labelProbe || screensEnabled || crewEnabled || crewFxEnabled || leisureProof || groupProof) {
  const paintFill = ctx.fill.bind(ctx);
  ctx.fill = ((...args: unknown[]) => {
    if (ctx.fillStyle === 'rgba(24, 24, 27, 0.88)') darkPlates++;
    if (['#302d36','#244538','#694431'].includes(String(ctx.fillStyle))) crewStickers++;
    return Reflect.apply(paintFill,ctx,args);
  }) as typeof ctx.fill;
  const paintText = ctx.fillText.bind(ctx);
  ctx.fillText = (name,x,y,maxWidth) => {
    if(name==='☕')idleCoffeeBadges++;
    if (labels.includes(name)) paintedNames.push({name,x,y});
    if (screensEnabled) visibleStrings.push(name);
    if (showcase==='deliverables' && name==='交付已整理')deliverySpeechAt=[x,y];
    if (maxWidth === undefined) paintText(name,x,y);
    else paintText(name,x,y,maxWidth);
  };
}
const paint = ctx.drawImage.bind(ctx);
const countDraw = (...args: unknown[]) => {
  const src = (args[0] as HTMLImageElement).src ?? (args[0] as HTMLCanvasElement).dataset?.walkSource ?? '';
  if(skyProof){
    const source=args[0] as HTMLCanvasElement;
    if(!src&&source.width===PETAL_GLASS_W&&source.height===PETAL_GLASS_H){glassLayers++;glassOrder=framePaints;}
    if(src.includes('/characters/')&&ctx.filter.includes('brightness('))litActors++;
  }
  const buf=args[0] as HTMLCanvasElement;
  if(showcase==='christmas'&&!src&&buf.width===144&&buf.height===120)christmasHats++;
  const helper = src.includes('/characters/worker_helper/');
  if (src.endsWith('/screen-atlas.png') && args.length === 9) {
    const [sx,sy,_sw,_sh,x,y,w,h] = args.slice(1) as number[];
    displayTiles.push({film:STUDIO_SCREEN_FILMS[sy/STUDIO_SCREEN_H],frame:sx/STUDIO_SCREEN_W,x,y,w,h,
      alpha:ctx.globalAlpha});
  }
  if (helper) drawn.helpers++;
  else if (src.includes('/characters/') && /\/sit(?:-back)?\.png$/.test(src)) drawn.seats++;
  if (!helper && src.includes('/characters/') && src.endsWith('/idle.png')) drawn.standing++;
  if (src.includes('/characters/') && args.length === 5) {
    const [x,y,w,h] = args.slice(1) as number[];
    const m=ctx.getTransform();
    const corners=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([ux,uy])=>[m.a*ux+m.c*uy+m.e,m.b*ux+m.d*uy+m.f]);
    const xs=corners.map(p=>p[0]), ys=corners.map(p=>p[1]);
    const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
    renderedBoxes.push(box);
    metrics.push({src:src.split('/characters/').at(-1)!,box,alpha:ctx.globalAlpha,turn:Math.atan2(m.b,m.a)});
  }
  drawn.any++;
  framePaints++;
  return Reflect.apply(paint, ctx, args);
};
ctx.drawImage = countDraw as typeof ctx.drawImage;
let clicked: string | null = null;
const releases: Array<{ id: string; where: DeskCoordinate; clearOverride?: boolean }> = [];
let qaDelivery:DeliverablesView|undefined;
const renderer = new StageRenderer(canvas, {
  deliveryIds:()=>qaDelivery?.ids??new Set(),
  onDeliveryAnchors:(anchors)=>qaDelivery?.anchors(anchors),

  ...(leisureProof && {onDoubleClickFloor(nx:number,ny:number){
    const g=theme.officeInteractions!;
    if(!handlePetalFacilityTap(owner,motion,snapshot,g,nx*1376,ny*768))owner.walkToNormalized(nx,ny);
    syncOwner();
  }}),
  onSelectBot: (id) => { clicked = id; },
  ...(propsEnabled && { onMoveBot(id: string, where: DeskCoordinate, clearOverride=false, swap?:DeskPlacement['swap']) {
    releases.push({ id, where, clearOverride });
    input.customDeskPositions = deskPreferencesAfterDrop(input.customDeskPositions??{},id,where,clearOverride,swap);
    renderer.update(input);
  }}),
});
// Keep a preview frame still, while actual Canvas and resources may render asynchronously.
const input: StageRenderInput = {
  holiday: holidayPreview,
  christmasPreview: showcase==='christmas',
  ...(recordProof==='quiet'||recordProof==='lesson'||recordProof==='capture' ? {
    publishRecordPlayer:recordProof==='capture',
    recordPlayer:recordProof==='quiet'?null:{scope:'fixture',title:'窗边夜曲（试音）',atMs:1480,active:true,
      cues:[{ms:900,text:'让窗外的雨慢慢歇一会'}]},
  }:{}),
  snapshot, themeId, locale: 'zh-CN', atmosphereMode: light, weatherMode: wantedWeather,
  selectedBotId: null, redactMode: false, botAppearances, motion,
  timelapseActive: !recordProof && !scene && !leisureProof && !groupProof && !propsEnabled && !crewEnabled && !helpersEnabled && !screensEnabled && !skyProof,
  deskKeepsakes: qaRoles??(propsEnabled ? awardDeskKeepsakes({},snapshot.bots) : undefined),
  rpgProfiles:qaRpg,
};
function syncOwner(){
  input.ownerAvatar={roaming:owner.roaming,x:owner.x,y:owner.y,facing:owner.facing,walkPhase:owner.walkPhase,
    isMoving:owner.isMoving,ripple:owner.ripple,nearbyBotId:null,ownerTag:'主人',facility:owner.facility,facilitySlot:owner.facilitySlot,recreation:owner.recreation};
  renderer.update(input);
}
async function cueShowcase(kind:string) {
  if(kind==='worker-door'){
    const w=(id:string,parent:string,activity:string):WorkerState=>({dispatchId:id, taskId:null,runId:'run-'+id,parentBotId:parent,
      parentBotName:null,provider:'fixture',model:null,workerState:'ready',dispatchStatus:'dispatched',
      terminalState:'active',terminalHandle:null,worktreeId:null,liveness:'Live',activity,toolName:null,taskTitle:null,updatedAt:Date.now()});
    snapshot.workers['working-fixture']=w('working-fixture','qa-0','working');
    snapshot.workers['waiting-fixture']=w('waiting-fixture','qa-0','waiting');
    motion.setOfficeAutoActivity(false);
    renderer.update(input);
    motion.step=()=>{};
    for(let i=0;i<18;i++)snapshot.workers['retained-'+i]=w('retained-'+i,'qa-'+((i%9)+1),'done');
    renderer.update(input);
    const states=()=>motion.studioAssistants.actors().map(a=>({id:a.id,phase:a.phase,x:a.x,y:a.y,alpha:a.alpha}));
    Object.assign(window,{qaWorkerDoor:states,
      qaWorkerDone:()=>{snapshot.workers['waiting-fixture'].activity='done';renderer.update(input);},
      qaWorkerAdvance:(n:number)=>{for(let i=0;i<n;i++)motion.studioAssistants.step(.033,motion.layout);renderer.update(input);},
    });
    return;
  }
  if(kind==='christmas'){
    let clock=1_000_000;
    input.christmasClock=()=>clock;
    motion.setOfficeAutoActivity(false);
    owner.configurePetalFloor(theme.designSize);
    owner.setRoaming(true,[.601,.902]);
    syncOwner();
    const phase=(ms:number)=>{clock=1_000_000+ms;renderer.update(input);};
    Object.assign(window,{
      qaChristmasAt:phase,
      qaChristmasPause:()=>{input.christmasPaused=true;renderer.update(input);},
      qaChristmasDress:()=>({coworkers:snapshot.botOrder.length,assistants:Object.keys(snapshot.workers).length,owner:owner.roaming,hatDraws:christmasHats}),
    });
    return;
  }

  if(kind==='menu'||kind==='i18n'){
    const {OfficeMenu}=await import('../shared/office-menu.ts');
    const css=document.createElement('link');
    css.rel='stylesheet';css.href='../shared/styles.css';
    await new Promise<void>((resolve,reject)=>{
      css.onload=()=>resolve();css.onerror=reject;document.head.append(css);
    });
    // Isolated fixture only. No worker, plugin request or Orca session is loaded.
    snapshot.initialSyncComplete=true;
    const payload={snapshot,allowQuickSend:true,redactMode:false,
      ownerContacts:[{botId:'qa-10',count:3,historyCount:3,pluginCount:0}]} as import('../src/types.ts').BotWorldStatePayload;
    const context={locale:'zh-CN' as UiLocale,snapshot,payload,demo:false,redact:false};
    const sent:{ids:string[];message:string}[]=[];
    const menu=new OfficeMenu({
      state:()=>context,motion,home:()=>{},toast:()=>{},render:()=>renderer.update(input),
      send:async(ids,message)=>{sent.push({ids,message});return {accepted:ids,unconfirmed:[]};},
    });
    input.officeLife=menu.life;
    document.body.append(menu.root);
    menu.refresh();
    if(kind==='i18n'){
      // Keep one live canvas, one draft and one review snapshot across all switches.
      const {OFFICE_MENU_STRINGS}=await import('../shared/i18n-office-menu.ts');
      const {cargoText}=await import('../shared/petal-cargo.ts');
      snapshot.bots['qa-0'].specialty='personal_assistant';
      snapshot.bots['qa-1'].specialty='security';
      motion.syncOfficeBreak(snapshot,true);
      if(!motion.dropOfficeBot(snapshot,'qa-11','tea'))throw Error('Fixture drop failed');
      for(let i=0;i<44;i++)motion.step(.025,snapshot,theme,undefined,true);
      motion.step=()=>{};
      Object.assign(window,{qaI18n:async(locale:UiLocale)=>{
        context.locale=input.locale=locale;
        document.documentElement.lang=locale;
        menu.refresh();
        renderer.update(input);
        await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
        const map=getThemeConfig(themeId,locale);
        const remark=cargoText({kind:'folder',mood:'happy',placed:1,time:.3,facility:'tea'},locale);
        return {copy:OFFICE_MENU_STRINGS[locale],drawn:[...visibleStrings],
          expected:['★ '+map.bossDesk.label,'▸ '+map.officeDoor.label,'◷ '+map.automationBoard.label,remark]};
      }});
    }
    Object.assign(window,{qaMenu:{sent,context,refresh:()=>menu.refresh(),activity:()=>menu.life.frame?.kind}});
    return;
  }
  const {OfficeLife}=await import('../shared/office-life.ts');
  const life=input.officeLife=new OfficeLife();
  if(kind==='deliverables'){
    const css=document.createElement('link');css.rel='stylesheet';css.href='../shared/styles.css';
    await new Promise<void>((ok,fail)=>{css.onload=()=>ok();css.onerror=fail;document.head.append(css);});
    let files: Array<DeliverableEntry&{base64:string}>=[];
    let delay=0, allowed=true;
    const trace:{list:number;parts:number;valid:number}={list:0,parts:0,valid:0};
    let locale:UiLocale='zh-CN';
    qaDelivery=new DeliverablesView(document.body,{
      catalog:async()=>allowed?['qa-0','qa-4','qa-7']:[],
      list:async()=>{trace.list++;return allowed?files:[];},
      part:async(_bot,token,offset)=>{
        trace.parts++;
        if(delay)await new Promise(r=>setTimeout(r,delay));
        const file=files.find(f=>f.token===token);
        if(!file)return null;
        const data=atob(file.base64);
        const segment=data.slice(offset,offset+120*1024);
        return {base64:btoa(segment),offset,size:segment.length,done:offset+segment.length===data.length};
      },
      valid:async()=>{trace.valid++;return allowed;},
    },()=>renderer.refreshCameraLoop());
    const view=qaDelivery;
    const refresh=()=>{view.sync(allowed?{key:'qa-'+locale,locale}:null);renderer.update(input);};
    Object.assign(window,{qaDeliver:{
      files:(found:typeof files)=>{files=found;},
      privacy:(on:boolean)=>{allowed=!on;input.redactMode=on;refresh();},
      locale:(next:UiLocale)=>{locale=next;input.locale=next;refresh();},
      lag:(ms:number)=>{delay=ms;},
      trace:()=>({...trace}),
      resize:()=>{renderer.refreshCameraLoop();},
      geometry:()=>{
        const sprite=metrics.find(m=>m.src==='ddochi/sit-back.png');
        if(!sprite||!deliverySpeechAt)return null;
        const dpr=canvas.width/canvas.getBoundingClientRect().width;
        return {text:deliverySpeechAt,dpr,head:[(sprite.box[0]+sprite.box[2])/(2*dpr),sprite.box[1]/dpr]};
      },
      speech:()=>{motion.bubbles=[{id:88,anchorActorKey:'bot:qa-0',fallbackPos:[0,0],normalText:'交付已整理',redactedText:'准备好了',kind:'Normal',ttl:200,maxTtl:200}];renderer.update(input);},
    }});
    refresh();
    return;
  }
  if(kind==='downtime'){
    for(const id of snapshot.botOrder)qaStatus(id,Number(id.slice(3))%4===0);
    const step=motion.step.bind(motion);
    motion.step=()=>{};
    const visited=new Set<string>();
    Object.assign(window,{qaDowntime:(kind?:OfficeBreakKind)=>{
      for(let i=0;i<2560;i++){
        step(.125,snapshot,theme,undefined,true);
        if(motion.officeVisits.some(v=>v.phase==='action'&&v.time>1.5&&(!kind||v.kind===kind))){
          for(const v of motion.officeVisits)visited.add(v.kind);
          renderer.update(input);
          return {kinds:[...visited],visits:motion.officeVisits,working:displayTiles.some(t=>!['game','lock'].includes(t.film))};
        }
      }
      throw Error('Nobody reached the requested activity');
    }});
    return;
  }
  if(kind==='mixed'||kind==='drag')return;
  if(kind==='drag-mouse'||kind==='drag-touch'||kind==='drag-swap') {
    motion.syncOfficeBreak(snapshot,true);
    const step=motion.step.bind(motion);
    if(kind==='drag-swap' && !motion.dropOfficeBot(snapshot,'qa-4','sofa'))throw Error('Missing sofa seat');
    for(let i=0;i<500;i++){
      step(.025,snapshot,theme,undefined,true);
      if(motion.officeVisits.some(v=>v.phase==='outbound' && v.progress>.22))break;
    }
    // Keep the production renderer, pointer handlers and scheduler. Only advance
    // its simulation clock on request so input latency cannot change our route.
    let dragging:Parameters<typeof step>[5];
    motion.step=(_dt,_snapshot,_theme,_positions,_allow,drag)=>{dragging=drag;};
    const visibility:boolean[]=[];

    document.addEventListener('visibilitychange',()=>visibility.push(document.hidden));
    Object.assign(window,{qaDrag:(ticks=0)=>{
      for(let i=0;i<ticks;i++)step(.025,snapshot,theme,input.customDeskPositions,true,dragging);
      renderer.update(input);
      const desk=motion.layout.botDesks.get('qa-4')!;
      return {visibility,dragging,desk,visits:motion.officeVisits,
        actor:metrics.find(m=>m.src.startsWith('cost/')),
        neighbour:metrics.find(m=>m.src.startsWith('internal_tools/')),
        screen:displayTiles.find(m=>m.x===desk.screen?.[0] && m.y===desk.screen[1])?.film,
        neighbourFilm:displayTiles.find(m=>m.x===motion.layout.botDesks.get('qa-5')?.screen?.[0]&&m.y===motion.layout.botDesks.get('qa-5')?.screen?.[1])?.film};
    }});
    return;
  }
  if (kind === 'lock') {
    // Playwright performs a real pointer drag. Freeze only the simulation clock
    // between observations. Real input exercises rejected drop and task-start preemption.
    const step = motion.step.bind(motion);
    motion.syncOfficeBreak(snapshot,true);
    motion.step = () => {};
    motion.setOfficeAutoActivity(false);
    Object.assign(window,{qaLockWork:(working:boolean)=>{qaStatus('qa-4',working);renderer.update(input);},
      qaLock:(ticks:number)=>{
      for(let i=0;i<ticks;i++)step(.025,snapshot,theme,undefined,true);
      renderer.update(input);
      const id='qa-4';
      const [x,y,w,h]=motion.layout.botDesks.get(id)!.screen!;
      const rgba=ctx.getImageData(x,y,w,h).data;
      let dark=0, bright=0;
      for(let i=0;i<rgba.length;i+=4){
        if(Math.abs(rgba[i]-16)+Math.abs(rgba[i+1]-24)+Math.abs(rgba[i+2]-46)<6) dark++;
        if(Math.min(rgba[i],rgba[i+1],rgba[i+2])>130) bright++;
      }
      return {
        dark:dark/(w*h),bright,film:displayTiles.find(tile=>tile.x===x && tile.y===y)?.film,
        neighbour:displayTiles.find(tile=>tile.x===motion.layout.botDesks.get('qa-5')!.screen![0] && tile.y===y)?.film,
        phase:motion.officeVisits.find(v=>v.botId===id)?.phase,
        pose:metrics.find(m=>m.src.startsWith('cost/'))?.src, status:snapshot.bots[id].status.kind, leak:visibleStrings.some(t=>t.includes('PRIVATE_FIXTURE')),
      };
    }});
    return;
  }
  if (kind === 'heading') {
    // Follow one real coffee trip. Compare both directions on the same stretch
    // of open floor, then verify the desk sprite after the return.
    const id='qa-0',desk=motion.layout.botDesks.get(id)!;
    const tick=motion.step.bind(motion);
    motion.step=()=>{};
    const seek=(target:'outbound'|'inbound'|'desk'|'up'|'down')=>{
      const phase=target==='up'?'inbound':target==='down'?'outbound':target;
      const vertical=target==='up'||target==='down';
      for(let frame=0;frame<1100;frame++){
        const previous=motion.officeVisits[0];
        tick(.025,snapshot,theme,undefined,true);
        const now=motion.officeVisits[0];
        if(phase==='desk'){
          if(previous?.phase==='inbound' && !now)return;
        }else if(vertical){
          if(now?.phase!==phase || previous?.phase!==phase || Math.abs(now.position[1]-430)>4)continue;
          const dy=now.position[1]-previous.position[1];
          const pose=motion.actorPose('bot:'+id,[desk.x,desk.y]);
          if(Math.abs(dy)<5 || pose.facing!==(dy>0?'Down':'Up'))throw Error('Vertical turn does not match displacement');
          return;
        }else if(now?.phase===phase && previous?.phase===phase && Math.abs(now.position[0]-881)<4){
          const dx=now.position[0]-previous.position[0];
          const pose=motion.actorPose('bot:'+id,[desk.x,desk.y]);
          if(Math.abs(dx)<5 || pose.facing!==(dx>0?'Right':'Left'))throw Error('Heading does not match displacement');
          return;
        }
      }
      throw Error('Trip phase not reached: '+phase);
    };
    seek('outbound');
    Object.assign(window,{qaHeading:(phase:'inbound'|'desk'|'up'|'down'|undefined)=>{
      if(phase)seek(phase);
      renderer.update(input);
      const actor=metrics.find(m=>m.src.startsWith('ddochi/'));
      if(!actor)throw Error('Missing painted bot');
      return {...actor,mirrored:Math.cos(actor.turn)<0,
        position:motion.officeVisits[0]?.position??[desk.x,desk.y]};
    }});
    return;
  }
  if (kind === 'monitors') return;
  if (kind === 'coffee-chat' || kind === 'walk-chat') {
    const {OfficeEncounters}=await import('../shared/office-encounters.ts');
    // Production proximity, cooldown, and bubble rendering; force the probability roll only here.
    motion.encounters=new OfficeEncounters(()=>0);
    motion.setLocale('zh-CN');
    motion.banterEnabled=true;
    motion.syncOfficeBreak(snapshot,true);
    if(kind==='coffee-chat'){
      for(const id of ['qa-0','qa-1']){
        if(!motion.dropOfficeBot(snapshot,id,'tea'))throw Error('Expected shared coffee seats');
      }
    }
    const tick=motion.step.bind(motion);
    motion.step=()=>{};
    const current=()=>motion.bubbles.filter(b=>b.encounter);
    const advance=(previous?:string)=>{
      for(let i=0;i<320;i++){
        tick(.025,snapshot,theme,undefined,true);
        const active=current();
        if(active.length>1)throw Error('Overlapping conversation turns');
        if(active.length && active[0].anchorActorKey!==previous)return;
      }
      throw Error('Missing encounter turn: '+kind);
    };
    advance();
    Object.assign(window,{qaChat:(previous?:string)=>{
      if(previous){
        advance(previous);
        renderer.update(input);
      }
      let [bubble]=current();
      // A walkway under another desk can briefly hide a turn. Capture a real
      // visible frame as soon as there is space directly above the moving speaker.
      const speaker=bubble.anchorActorKey;
      for(let i=0;i<64&&bubble&&!visibleStrings.includes(bubble.normalText);i++){
        tick(.025,snapshot,theme,undefined,true);
        renderer.update(input);
        [bubble]=current();
        if(bubble?.anchorActorKey!==speaker)break;
      }
      if(!bubble||bubble.anchorActorKey!==speaker)throw Error('Conversational turn never cleared the crowded row');
      return {speaker:bubble.anchorActorKey,text:bubble.normalText,drawn:[...visibleStrings],
        visits:motion.officeVisits.map(v=>({kind:v.kind,phase:v.phase,position:v.position}))};
    }});
    return;
  }
  if (kind === 'names') {
    for (const [index, normalText] of [[0, '大家早，准备好了吗？'], [3, '已完成检查！']] as const) {
      const desk = motion.layout.botDesks.get('qa-'+index)!;
      motion.bubbles.push({
        id:index+1, anchorActorKey:'bot:qa-'+index, fallbackPos:[desk.x,desk.y],
        normalText, redactedText:'', kind:'Normal', ttl:15, maxTtl:15,
      });
    }
    return;
  }
  if (kind === 'concurrent' || kind === 'wave') {
    // Keep production scheduling, pathfinding, set-down and drawing. Only control the clock.
    motion.syncOfficeBreak(snapshot,true);
    const step = motion.step.bind(motion);
    const advance = (ticks:number) => {
      for(let i=0;i<ticks;i++)step(.025,snapshot,theme,undefined,true);
    };
    motion.step = () => {};
    if(kind==='concurrent'){
      const places = ['tea','tea','tea','books','books','books','sofa','sofa','sofa','arcade','arcade'] as const;
      for (const [i,place] of places.entries()) {
        const id = 'qa-'+(i<2 ? i : i+2);
        if(!motion.dropOfficeBot(snapshot,id,place))throw Error('Concurrent drop failed: '+place+' '+id);
      }
      advance(100);
      const visitors = motion.officeVisits.filter(v=>v.manual);
      if(visitors.length!==places.length || visitors.some(v=>v.phase!=='action'||v.cargoProgress!==1))
        throw Error('Expected eleven concurrent interactions after cargo set-down');
      return;
    }
    // Exactly three eligible idle bots with count=11. Check they go together, not sequentially.
    advance(48);
    const wave = motion.officeVisits;
    if(wave.length!==3 || wave.some(v=>v.manual || v.phase!=='outbound'))
      throw Error('Expected three simultaneous departures after 1.2 s');
    advance(62);
    if(motion.officeVisits.some(v=>v.phase!=='outbound'||v.progress<=0))
      throw Error('Expected simultaneous walkers');
    Object.assign(window,{qaArrive:()=>{
      for(let i=0;i<400;i++){
        advance(1);
        const visits = motion.officeVisits;
        if(wave.every(a=>visits.some(b=>a.botId===b.botId && a.kind===b.kind && b.phase==='action' && b.time>1))){
          renderer.update(input);
          return visits.map(v=>v.position);
        }
      }
      throw Error('Not all members of the first wave reached their destinations');
    }});
    return;
  }
  if(kind==='long-sleep'){
    for(const [i,id] of snapshot.botOrder.entries()){
      snapshot.bots[id].lastActivityAt=clockOrigin-(i%3===0?3_600_000:300);
      if(i%3===0)qaStatus(id,false);
      else if(i%4===0)qaStatus(id,true);
    }
    motion.setOfficeAutoActivity(false);
    const step=motion.step.bind(motion);
    for(let n=0;n<100;n++)step(.10,snapshot,theme,undefined,true);
    if(motion.longSleepingBots.size<5||!(motion.officeVisits.some(v=>v.kind==='sofa'&&v.longSleep)))throw Error('Expected sofa and desk sleepers');
    motion.step=()=>{};
    const screenFilm=(id:string)=>{
      const coords=motion.layout.botDesks.get(id)?.screen;
      if(!coords)return null;
      const ratio=Math.min(canvas.clientWidth/1376,canvas.clientHeight/768);
      const ox=(canvas.clientWidth-1376*ratio)/2,oy=(canvas.clientHeight-768*ratio)/2;
      return displayTiles.find(x=>Math.abs(x.x-(ox+coords[0]*ratio))<3&&Math.abs(x.y-(oy+coords[1]*ratio))<3)?.film??null;
    };
    Object.assign(window,{
      qaLongSleep:()=>({asleep:[...motion.longSleepingBots],sofa:motion.officeVisits.filter(v=>v.kind==='sofa'&&v.longSleep).map(v=>({id:v.botId,slot:v.slot})),
        desk:motion.officeVisits.filter(v=>v.kind==='nap'&&v.longSleep).map(v=>v.botId),
        screenWork:displayTiles.map(v=>v.film),sleepFilms:[...motion.longSleepingBots].map(screenFilm)}),
      qaWake:()=>{
        const visit=motion.officeVisits.find(v=>v.longSleep&&v.kind==='sofa')!;
        const id=visit.botId;
        qaStatus(id,true);motion.syncOfficeBreak(snapshot,true);
        const waking=motion.officeVisits.find(v=>v.botId===id)?.waking===true;
        for(let n=0;n<100;n++)step(.10,snapshot,theme,undefined,true);
        renderer.update(input);
        return {id,waking,atDesk:!motion.officeVisits.some(v=>v.botId===id),workScreen:screenFilm(id)??null};
      },
    });
    return;
  }
  if(kind==='record-idle'){
    motion.syncOfficeBreak(snapshot,true);
    const step=motion.step.bind(motion);
    let visit;
    for(let frame=0;frame<3000;frame++){
      step(.10,snapshot,theme,undefined,true);
      visit=motion.officeVisits.find(v=>v.kind==='records'&&v.phase==='action'&&v.progress>.30&&v.progress<.36);
      if(visit)break;
    }
    if(!visit)throw Error('No idle visitor reached the turntable');
    motion.step=()=>{};
    const botId=visit.botId;
    Object.assign(window,{
      qaRecordIdle:()=>({kind:visit!.kind,phase:visit!.phase,position:visit!.position,at:visit!.progress,
        stillLeisure:motion.officeVisits.some(x=>x.botId===botId&&x.kind==='records'&&x.phase==='action')}),
      qaRecordWork:()=>{qaStatus(botId,true);motion.syncOfficeBreak(snapshot,true);renderer.update(input);
        return motion.officeVisits.some(x=>x.botId===botId&&x.kind==='records'&&x.phase==='action');},
    });
    return;
  }
  if (kind === 'fitness'||kind==='fitness-group'||kind==='fitness-owner') {
    motion.syncOfficeBreak(snapshot,true);
    const stations = ['cycle','stretch','yoga','dumbbell'] as const;
    const group=kind==='fitness-group'||kind==='fitness-owner';
    const capacities=group&&kind==='fitness-group'?[...stations,...stations]:stations;
    if(group)motion.setOfficeAutoActivity(false);
    for (const [i,station] of capacities.entries()) {
      if (!motion.dropOfficeBot(snapshot,'qa-'+(i+4),station)) throw Error('Drop failed: '+station);
    }
    // Advance through the actual set-down and action phases. Freeze between shots
    // so browser/asset loading time has no influence on the sampled limb poses.
    const step = motion.step.bind(motion);
    if(kind==='fitness-owner'){
      owner.configurePetalFloor(theme.designSize);
      owner.setRoaming(true,[theme.bossDesk.x/1376,theme.bossDesk.y/768]);
      if(requestOfficeFacility(owner,motion,snapshot,theme.officeInteractions!,'cycle')!=='started')throw Error('Owner could not join second bike');
    }
    const advance = (ticks: number) => {
      for (let i=0; i<ticks; i++){
        if(kind==='fitness-owner')owner.step(.025);
        step(.025,snapshot,theme,undefined,true);
      }
      if(kind==='fitness-owner')syncOwner();
      for (const station of stations) {
        const visit = motion.officeVisits.find(v=>v.kind===station);
        if (!visit?.manual || visit.phase!=='action' || visit.cargoProgress!==1 || visit.time<1)
          throw Error('Incomplete exercise: '+station);
      }
    };
    advance(kind==='fitness-owner'?168:78);
    motion.step = () => {};
    Object.assign(window,{qaNextExercise:()=>{advance(38);renderer.update(input);},
      qaWorkout:()=>({visits:motion.officeVisits.map(v=>({kind:v.kind,slot:v.slot,position:v.position,phase:v.phase})),owner:owner.recreation?{kind:owner.recreation.kind,slot:owner.recreation.slot,position:owner.recreation.position}:null})});
    return;
  }
  if(kind==='breaks'){
    for(let i=0;i<4200;i++){
      motion.step(.04,snapshot,theme,undefined,true);
      const away=motion.officeVisits.filter(v=>v.phase==='action'&&!['slack','nap'].includes(v.kind));
      if(away.length>=4&&away.some(v=>v.kind==='sofa'))return;
    }
    throw Error('Four simultaneous off-desk breaks were never reached');
  }
  if(kind==='sit'||kind==='smoke'||kind==='drink'||kind==='phone'){
    life.action=kind;
    return;
  }
  const walking=kind==='walking';
  if(walking)kind='dispatch';
  if(kind!=='game'&&kind!=='meeting'&&kind!=='talk'&&kind!=='dispatch'&&kind!=='security')throw Error('Unknown showcase');
  const leader=kind==='dispatch'?'qa-0':kind==='security'?'qa-1':undefined;
  if(!life.start(kind,snapshot,motion,leader,kind==='talk'?'qa-10':undefined)||!life.party)throw Error('Party did not start');
  life.frame=life.party.sample(walking ? life.party.holdAtMs*.35 : life.party.holdAtMs+1000);
  if(life.frame?.phase!==(walking?'gather':'hold')||(leader&&life.frame.bots.size!==count))throw Error('Missing party participants');
  life.step=()=>{}; // Keep this QA snapshot on the chosen phase during async asset loading.
}
async function capture() {
  const preload = [theme.bgPath, ...new Set(Object.values(botAppearances)
    .flatMap((look) => (theme.officeInteractions ? ['sit', 'idle', 'sit-back'] : ['sit', 'idle'])
      .map((pose) => `../assets/characters/${look}/${pose}.png`)))];
  if (screensEnabled || scene) preload.push(STUDIO_SCREEN_ATLAS);
  if(skyProof && themeId==='startup_office') preload.push(petalBackground('night'),petalBackground('sunset'),PETAL_GLASS_PATH);
  if (helpersEnabled || crewEnabled || groupProof || showcase==='worker-door') preload.push('../assets/characters/worker_helper/sit.png','../assets/characters/worker_helper/sit-back.png','../assets/characters/worker_helper/idle.png');
  await Promise.all(preload.map((src) => Object.assign(new Image(), { src }).decode()));
  await document.fonts.ready;
  if(showcase)await cueShowcase(showcase);
  const visited = scene ? cueScene(scene) : null;
  // No CSS or overlaid fake actors: the production renderer paints the real director's state.
  if(leisureProof)syncOwner();else renderer.update(input);
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  Object.assign(drawn, { seats: 0, standing: 0, helpers: 0, any: 0 });
  renderedBoxes.length=0;
  renderer.update(input);
  const hits: string[] = [];
  const canCheckHits = canvas.width >= 1376 && canvas.height >= 768 &&
    Math.abs(canvas.clientWidth / canvas.clientHeight - 1376 / 768) < .01 && !visited && !showcase;
  if (canCheckHits) {
    const ids = themeId === 'startup_office' ? snapshot.botOrder : snapshot.botOrder.slice(-1);
    const clientScale = canvas.clientWidth / 1376;
    for (const id of ids) {
      const pos = motion.layout.botDesks.get(id);
      if (!pos) continue;
      clicked = null;
      canvas.dispatchEvent(new MouseEvent('click', {
        clientX: pos.x * clientScale, clientY: (pos.y - 38) * clientScale,
      }));
      if (clicked === id) hits.push(id);
    }
  }
  const overlapPairs = renderedBoxes.flatMap(([x1,y1,x2,y2],i)=>renderedBoxes.flatMap(([a1,b1,a2,b2],j)=>
    j>i && Math.min(x2,a2)-Math.max(x1,a1)>.15 && Math.min(y2,b2)-Math.max(y1,b1)>.15 ? [[i,j]] : []));
  const avatarNameHits: string[] = [];
  if (labelProbe) {
    for (const label of paintedNames) {
      clicked = null;
      canvas.dispatchEvent(new MouseEvent('click', {clientX:label.x,clientY:label.y}));
      if (clicked === `qa-${labels.indexOf(label.name)}`) avatarNameHits.push(label.name);
    }
  }
  const proof = {
    holiday: input.holiday,
    ...(showcase==='concurrent' || showcase==='wave' ? {positions:motion.officeVisits.map(v=>v.position)} : {}),
    ...(showcase==='names'?{names:labels.slice(0,count)}:{}), ...(showcase?{showcase,visits:motion.officeVisits.map(v=>v.kind)}:{}), idleCoffeeBadges, overlapPairs, renderedBoxes: renderedBoxes.length, count, themeId, visited, drawn: { ...drawn },
    hitCount: hits.length, clicked, backgroundDecoded: true, ...(labelProbe ? {
      paintedNames: [...paintedNames], avatarNameHits, darkPlates,
    } : {}), ...(screensEnabled ? {displayTiles:[...displayTiles],visibleStrings:[...visibleStrings]} : {}),
    ...(waitingHelpers || crewEnabled || crewFxEnabled || groupProof ? {crewStickers,crew:motion.studioAssistants.actors()} : {}),
    ...(skyProof ? {glassLayers,glassOrder,litActors,displayTiles:[...displayTiles]} : {}),
    ...(ornamentProof?{ornaments:[...buildDeskDisplays(theme,motion.layout,qaRoles,qaRpg)],rpg:Object.keys(qaRpg??{}).length}:{}),
  };
  document.documentElement.dataset.proof = JSON.stringify(proof);
  const expectedHits = !canCheckHits ? 0 : themeId === 'startup_office' ? count : Math.min(1, count);
  const stagedPerParent = new Map<string,number>();
  for(const w of Object.values(snapshot.workers))if(w.parentBotId)stagedPerParent.set(w.parentBotId,(stagedPerParent.get(w.parentBotId)??0)+1);
  const expectedHelpers=[...stagedPerParent.values()].reduce((n,v)=>n+Math.min(v,STAGE_HELPERS_PER_BOT),0);
  if ((helpersEnabled||groupProof) && (drawn.helpers!==expectedHelpers
    || (!waitingHelpers&&!groupProof&&overlapPairs.length>0))) {
    throw new Error(`Adjacent helper boxes collide or were missing: ${JSON.stringify({proof, collisions:overlapPairs.map(pair=>pair.map(i=>metrics[i]))})}`);
  }
  const away = motion.officeVisits.filter(v=>!deskActivity(v.kind)).length;
  if (showcase && (drawn.seats+drawn.standing < count || visibleStrings.some(text=>text.includes('PRIVATE_FIXTURE')))) {
    throw new Error('Missing actors or private fixture data painted');
  }
  if (!showcase && (drawn.seats !== count - away || drawn.standing !== away || hits.length !== expectedHits)) {
    throw new Error(`Actual sprite or click count mismatch: ${JSON.stringify(proof)}`);
  }
  if (visited?.screen && (scene === 'slack' || scene === 'nap') && !live) {
    const qaWindow = window as unknown as { verifyPreemption: () => object };
    qaWindow.verifyPreemption = () => {
      const [x, y, w, h] = visited.screen!;
      const grab = () => [...ctx.getImageData(x + 3, y + 3, w - 6, h - 6).data].join(',');
      const bot = snapshot.bots[visited.botId];
      const activeScreen = grab();
      const idleStatus = bot.status;
      bot.status = { kind: 'Working', tool: null };
      renderer.update(input);
      const workingCleared = !motion.officeVisits.some(v=>v.botId===visited.botId) && grab() !== activeScreen;
      bot.status = idleStatus;
      motion.clearTransients();
      const replayScene = cueScene(scene);
      renderer.update(input);
      const beforeReplay = grab();
      const replay = new ReplayController();
      replay.isReplay = true;
      replay.cursorMs = snapshot.capturedAt;
      renderer.update({ ...input, replay });
      const replayCleared = !motion.officeBreak && Boolean(replayScene) && grab() !== beforeReplay;
      if (!workingCleared || !replayCleared) throw Error(`Preemption pixels not restored for ${scene}`);
      return { workingCleared, replayCleared };
    };
  }
  if (propsEnabled) {
    const qa = window as unknown as {
      qaDesk: {
        state: (id: string) => object;
        relocate: (where: Record<string, DeskCoordinate>) => void;
        replay: (on: boolean) => void;
      }
    };
    qa.qaDesk = {
      state(id) {
        const visit=motion.officeVisits.find(v=>v.botId===id);
        const desk = motion.layout.botDesks.get(id);
        return { visit, released: [...releases], item: input.deskKeepsakes?.[id], frame: motion.deskMoves.frame(id),
          desk, resetting: Boolean(input.replay?.isReplay),
          ornaments:ornamentProof?buildDeskDisplays(theme,motion.layout,input.replay?.isReplay?undefined:qaRoles,qaRpg).get(id):undefined,
          chosen: input.customDeskPositions?.[id] ?? null };
      },
      relocate(where) { input.customDeskPositions = where; renderer.update(input); },
      replay(on) {
        const replay = on ? new ReplayController() : null;
        if (replay) { replay.isReplay = true; replay.cursorMs = snapshot.capturedAt; }
        input.replay = replay;
        renderer.update(input);
      },
    };
  }
  const qa = window as unknown as {
    qaCrew: { state: () => object; setWorker: (id:string,status:string) => void };
    qaMetrics: () => unknown[];
    qaLabelMetrics: () => typeof paintedNames;
    qaWeather: {
      set:(phase:AtmosphereMode,weather:WeatherMode) => unknown;
      state:()=>object;
      replay:(on:boolean)=>unknown;
    };
    qaScreens: {
      state: () => object;
      mode: (status: 'work' | 'idle' | 'game' | 'lock') => unknown;
      assistant: (id:string, activity:string, changeParent?:boolean) => void;
      replay: (on:boolean) => void;
    };
  };
  if (labelProbe) qa.qaLabelMetrics = () => paintedNames.map(p => ({...p}));
  qa.qaMetrics = () => metrics.map(({src,box,alpha,turn})=>({src,box,alpha,turn}));
  if(skyProof){
    const hashRect=(x:number,y:number,w:number,h:number)=>{
      const src=ctx.getImageData(x,y,w,h).data;
      let hsh=2166136261;
      for(const p of src)hsh=Math.imul(hsh^p,16777619);
      return hsh>>>0;
    };
    qa.qaWeather={
      state(){return {glassLayers,glassOrder,litActors,displayTiles:[...displayTiles],crewStickers,
        window:hashRect(615,32,105,44), floor:hashRect(86,691,76,14), nameCount:paintedNames.length};},
      set(phase,weather){input.atmosphereMode=phase;input.weatherMode=weather;renderer.update(input);return this.state();},
      replay(on){
        const replay=on?new ReplayController():null;
        if(replay){replay.isReplay=true;replay.cursorMs=snapshot.capturedAt;}
        input.replay=replay;
        renderer.update(input);
        return this.state();
      },
    };
  }
  if (screensEnabled) {
    qa.qaScreens = {
      state: () => ({displayTiles:[...displayTiles],visibleStrings:[...visibleStrings],officeBreak:motion.officeVisits.find(v=>v.botId==='qa-0')??motion.officeBreak,officeVisits:motion.officeVisits}),
      mode(status) {
        const bot=snapshot.bots['qa-0'];
        const working=status==='work';
        bot.currentTool=working?'apply_patch':null;
        bot.currentTaskTitle=working?'PRIVATE_FIXTURE_TITLE_HIDE':null;
        bot.status=working?{kind:'Working',tool:bot.currentTool}:{kind:'Idle'};
        if (status==='game'||status==='lock') {
          motion.clearTransients();
          renderer.update(input);
          const kind=status==='game'?'slack':'nap';
          for(let i=0;i<4500;i++){
            motion.step(.038,snapshot,theme,undefined,true);
            const a=motion.officeVisits.find(v=>v.botId===bot.id);
            if(a?.botId===bot.id&&a.kind===kind&&a.phase==='action'&&a.progress>=.05)break;
          }
        }
        renderer.update(input);
        return this.state();
      },
      assistant(id,activity,changeParent=true) {
        const w=snapshot.workers[id];
        const bot=snapshot.bots[w.parentBotId!];
        if (changeParent) {
          bot.status={kind:'Idle'};
          bot.currentTool=null;
          bot.currentTaskTitle=null;
        }
        w.activity=activity;
        w.toolName='figma';
        renderer.update(input);
      },
      replay(on) {
        const replay=on ? new ReplayController() : null;
        if(replay) { replay.isReplay=true;replay.cursorMs=snapshot.capturedAt; }
        input.replay=replay;
        renderer.update(input);
      },
    };
  }
  if(calmProof) {
    const w=window as unknown as {qaCalm:{frames:()=>typeof calmFrames; tool:(tool:string)=>void}};
    w.qaCalm={
      frames:()=>calmFrames,
      tool(tool) {
        const previous=structuredClone(snapshot);
        const bot=snapshot.bots['qa-0'];
        bot.currentTool=tool;
        bot.status={kind:'Working',tool};
        motion.enqueueEvents(diffSnapshots(previous,snapshot,false,'zh-CN'),snapshot,theme,'zh-CN');
        renderer.update(input);
      },
    };
  }
  if (crewEnabled || crewFxEnabled || waitingHelpers || groupProof) {
    qa.qaCrew = {
      state: () => ({actors: motion.studioAssistants.actors(), metrics: qa.qaMetrics(), routes: motion.studioAssistants.exitRoutes(),
        stickers: crewStickers, effects: studioCrewEffects(motion.studioAssistants.actors(),'zh-CN',
          window.matchMedia('(prefers-reduced-motion: reduce)').matches)}),
      setWorker(id,status) {
        const previous=structuredClone(snapshot);
        if (status==='remove') delete snapshot.workers[id];
        else if (status==='finished') snapshot.workers[id].workerState='succeeded';
        else snapshot.workers[id].activity=status;
        const events=diffSnapshots(previous,snapshot,false,'zh-CN');
        motion.enqueueEvents(events,snapshot,theme,'zh-CN');
        renderer.update(input);
      },
    };
  }
  if(leisureProof) {
    const qaLeisure=window as unknown as {qaLeisure:{state:()=>object; social:(k:'coffee'|'high_five')=>boolean}};
    qaLeisure.qaLeisure={
      state:()=>({bot:motion.officeBreak,owner:owner.recreation,facility:owner.facility,facilitySlot:owner.facilitySlot,foot:[owner.x*1376,owner.y*768],
        moving:owner.isMoving,social:motion.ownerSocial,coffeeBadges:idleCoffeeBadges,metrics:qa.qaMetrics()}),
      social(k){
        const spots=new Map(snapshot.botOrder.map(id=>{
          const d=motion.layout.botDesks.get(id)!;
          const a=motion.actorPose('bot:'+id,[d.x,d.y]);
          return [id,[a.footX/1376,a.footY/768] as const] as const;
        }));
        const nearby=owner.findNearbyBot(snapshot,spots);
        if(!nearby)return false;
        const to=spots.get(nearby.botId)!;
        motion.triggerOwnerInteraction(k,[owner.x*1376,owner.y*768],nearby.botId,[to[0]*1376,to[1]*768],'zh-CN','petal');
        syncOwner();return true;
      },
    };
    let last=performance.now();
    const tick=(now:number)=>{
      if(owner.step((now-last)/1000))syncOwner();
      last=now;requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  if (live || propsEnabled || crewEnabled || screensEnabled || crewFxEnabled) {
    (window as unknown as { recordScene: (ms: number) => Promise<{ data: string; states: string[] }> }).recordScene =
      (ms) => new Promise((resolve, reject) => {
        const states = new Set<string>();
        const stream = canvas.captureStream(24);
        const media = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 2_600_000 });
        const pieces: Blob[] = [];
        let handle = 0;
        const sample = () => {
          const fx = motion.officeVisits.find(v=>v.kind===scene)??motion.officeBreak;
          if (crewFxEnabled) {
            for(const e of studioCrewEffects(motion.studioAssistants.actors(),'zh-CN',false)) {
              if (e.gesture) states.add(e.gesture);
              if (e.sticker) states.add(e.sticker);
              if (e.chatter) states.add(e.chatter);
            }
          } else if (screensEnabled) {
            const tile=displayTiles.find(a=>a.x===theme.officeInteractions?.screens[0][0]&&a.y===theme.officeInteractions?.screens[0][1]);
            states.add(tile ? `screen:${tile.film}:${tile.frame}` : 'screen:idle');
          } else if (crewEnabled) {
            for (const a of motion.studioAssistants.actors()) states.add(`${a.id}:${a.phase}`);
          } else if (propsEnabled) {
            const move = motion.deskMoves.frame('qa-0');
            states.add(move ? `desk:${move.phase}` : 'desk:still');
          } else {
            states.add(fx ? `${fx.kind}:${fx.phase}` : 'idle');
          }
        };
        media.ondataavailable = ({ data }) => { if (data.size) pieces.push(data); };
        media.onerror = () => { clearInterval(handle); stream.getTracks().forEach((track) => track.stop()); reject(Error('Canvas recorder failed')); };
        media.onstop = () => {
          clearInterval(handle);
          stream.getTracks().forEach((track) => track.stop());
          const reader = new FileReader();
          reader.onload = () => resolve({ data: String(reader.result).split(',')[1], states: [...states] });
          reader.onerror = reject;
          reader.readAsDataURL(new Blob(pieces, { type: 'video/webm' }));
        };
        media.start(1000); sample();
        handle = setInterval(sample, 80);
        setTimeout(() => { if (media.state !== 'inactive') media.stop(); }, ms);
      });
  }
  if(recordProof)document.documentElement.dataset.recordProof=JSON.stringify(visibleStrings.filter(t=>
    ['♪ QQ 音乐','♪ 2_better Music','静音','待机'].includes(t)||t.includes('试音')||t.includes('雨慢慢')));
  document.documentElement.dataset.renderReady = 'true';
}
capture().catch((e) => { document.documentElement.dataset.renderError = String(e); console.error(e); });
