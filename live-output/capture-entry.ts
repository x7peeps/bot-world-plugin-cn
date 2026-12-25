import {readCaptureArtifactMedia} from '../shared/artifact-media-client.ts';
import {CaptureStudioAlbum} from './capture-studio-album.ts';
import {CAPTURE_NOTICE} from '../shared/i18n-office-recovery.ts';
import {captureDimensions,captureViewportFit,captureSearch,parseCaptureSearch,DEFAULT_CAPTURE_RESOLUTION} from '../shared/capture-resolution.ts';
import {CAPTURE_POLL_MAX_MS} from '../shared/office-frame-clock.ts';
import {LIVE_OWNER_ACTIVE_POLL_MS,LIVE_OWNER_IDLE_POLL_MS} from '../shared/live-owner-pose.ts';
import {QQ_MUSIC_INTERVAL} from '../shared/qq-music.ts';
import {CaptureVisualBuffer} from './capture-visual-buffer.ts';
import {VISUAL_ACK_URL} from '../shared/live-visual-contract.ts';
import {LiveScenePainter} from '../shared/live-office-scene.ts';
import {
  CAPTURE_STATE_MAX_BYTES,captureCapability,captureResponse,RetryCadence,safeCaptureState,publicHud,idleOfflineScene,
  type CaptureState,
} from '../shared/live-output-state.ts';

const main=document.querySelector<HTMLElement>('#capture')!;
const canvas=main.querySelector('canvas')!;
const boot=main.querySelector<HTMLElement>('#boot-scene')!;
const health=main.querySelector<HTMLElement>('#capture-status')!;
const hud=main.querySelector<HTMLElement>('#hud')!;
const question=main.querySelector<HTMLElement>('#hud-question')!;
const answer=main.querySelector<HTMLElement>('#hud-answer')!;
const preview=main.querySelector<HTMLElement>('#rehearsal')!;
const retries=new RetryCadence();
const STOPPED_PROBE_MS=30_000;

const resolution=parseCaptureSearch(location.search)??DEFAULT_CAPTURE_RESOLUTION;
const output=captureDimensions(resolution);
main.style.setProperty('--capture-width',output.width+'px');main.style.setProperty('--capture-height',output.height+'px');
main.style.setProperty('--capture-unit',(output.width/1920)+'px');
const cacheKey='bw24:source-capability';
let stored='';
try{stored=sessionStorage.getItem(cacheKey)??'';}catch{}
const fragment=location.hash;
let key=captureCapability(fragment,stored);
if(fragment){
  try{if(key)sessionStorage.setItem(cacheKey,key);else sessionStorage.removeItem(cacheKey);}catch{}
  history.replaceState(null,'','/capture/'+(location.search?captureSearch(resolution):''));
}

const painter=new LiveScenePainter(canvas,true,false,undefined,resolution,(ref,signal)=>readCaptureArtifactMedia(ref,key,signal));
const createVisuals=()=>new CaptureVisualBuffer(material=>painter.setCaptureVisual(material),async report=>{
  if(!key||closed||suspended||waitingForOwner)return false;
  const r=await fetch(VISUAL_ACK_URL,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(report),redirect:'error',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(1600)});
  return r.status===204;
},{switched:revision=>{main.dataset.visual=revision.id;main.dataset.visualRevision=String(revision.revision);}});
let visuals=createVisuals();
let previous:CaptureState|null=null,etag='',signature='',closed=false,suspended=false,wakeUsed=false,waitingForOwner=false;
const language=navigator.language.toLowerCase();
let locale:CaptureState['locale']=language.startsWith('ko')?'ko':language.startsWith('en')?'en':'zh-CN';
let ownerSignature='',discardedPublishedAt=-1,discardedCueUntil=0,deliverySince=Date.now();
let timer:ReturnType<typeof setTimeout>|null=null,hudTimer:ReturnType<typeof setTimeout>|null=null;
let active:AbortController|null=null;
const studioAlbum=new CaptureStudioAlbum(()=>!closed&&!suspended&&!waitingForOwner?key:'',()=>{
  if(previous&&!closed&&!suspended&&!waitingForOwner)paint(previous);
});
function fit(){
  main.style.setProperty('--capture-scale',String(captureViewportFit(document.documentElement.clientWidth,document.documentElement.clientHeight,innerWidth,innerHeight,resolution)));
}
function paint(state:CaptureState){
  const {owner,deliveryPreview,photoAlbum,...rest}=state.scene;
  const currentPhoto=studioAlbum.observe(photoAlbum);
  const freshDelivery=deliveryPreview&&deliveryPreview.startsAt>=deliverySince?deliveryPreview:null;
  const staticScene={...rest,...(freshDelivery?{deliveryPreview:freshDelivery}:{}),...(currentPhoto?{photoAlbum:currentPhoto}:{})};
  const sceneKey=JSON.stringify([staticScene,state.locale]);
  const ownerKey=JSON.stringify(owner??null);
  if(signature!==sceneKey){signature=sceneKey;ownerSignature=ownerKey;painter.render({...staticScene,...(owner?{owner}:{})},state.locale);}
  else if(ownerSignature!==ownerKey){ownerSignature=ownerKey;painter.setOwnerPose(owner??null);}
  painter.setQqMusic(state.qqMusic);
  clearHudTimer();
  const now=Date.now();
  const fresh=state.cue&&state.cue.expiresAt>Math.max(now,discardedCueUntil)?state.cue:null;
  const publicAnswer=state.publicAnswer&&state.publicAnswer.expiresAt>now&&state.publicAnswer.publishedAt>discardedPublishedAt?
    state.publicAnswer:null;
  painter.setPublishedOwnerAnswer(publicAnswer);
  hud.hidden=!fresh;
  question.textContent='';answer.textContent='';
  if(fresh){
    const words=publicHud(fresh,state.locale);
    question.textContent=words.question;answer.textContent=words.answer;
    hudTimer=setTimeout(()=>{hud.hidden=true;question.textContent='';answer.textContent='';},Math.max(1,fresh.expiresAt-now));
  }
  preview.hidden=!state.rehearsal;
  preview.textContent=state.rehearsal ? (state.locale==='ko'?'리허설 · 실제 방송 아님':state.locale==='en'?'Rehearsal · Not live':'试播预览 · 非真实直播'):'';
}
function clearHudTimer(){if(hudTimer!==null)clearTimeout(hudTimer);hudTimer=null;}
function blackout(){
  clearHudTimer();
  studioAlbum.clear();visuals.close();painter.protect();hud.hidden=true;preview.hidden=true;health.hidden=true;boot.hidden=true;
  question.textContent='';answer.textContent='';
  const c=canvas.getContext('2d');
  if(c){c.resetTransform();c.fillStyle='#070b0e';c.fillRect(0,0,canvas.width,canvas.height);}
}
function clearPollTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
function cancelPoll(){
  clearPollTimer();
  active?.abort();active=null;
}
function finishAccess(){
  closed=true;cancelPoll();
  // Never request, issue or infer a new capability in this read-only page.
  if(key){try{if(sessionStorage.getItem(cacheKey)===key)sessionStorage.removeItem(cacheKey);}catch{}}
  key='';previous=null;etag='';main.dataset.transport='access';blackout();
  health.textContent=CAPTURE_NOTICE[locale].access;health.hidden=false;
}
function discardPublished(state:CaptureState|null){
  if(state?.publicAnswer)discardedPublishedAt=Math.max(discardedPublishedAt,state.publicAnswer.publishedAt);
  if(state?.cue)discardedCueUntil=Math.max(discardedCueUntil,state.cue.expiresAt);
}
function waitForExplicitStart(){
  if(waitingForOwner)return;
  waitingForOwner=true;main.dataset.transport='stopped';
  discardPublished(previous);deliverySince=Date.now()+1;
  previous=null;etag='';signature='';ownerSignature='';
  // Safe black until the operator independently starts the server and the same key authenticates again.
  blackout();

}
function schedule(ms:number){
  clearPollTimer();
  if(!closed&&!suspended&&key)timer=setTimeout(()=>void poll(),ms);
}
function unavailable(){
  studioAlbum.clear();
  const now=Date.now(),old=previous;
  main.dataset.transport='retrying';etag='';deliverySince=now+1;
  visuals.suspend();
  health.textContent=CAPTURE_NOTICE[locale].retrying;health.hidden=false;
  if(old){
    discardPublished(old);
    const {tokenBoard,...room}=idleOfflineScene(old.scene);
    // Do not keep stale responses, activity, approved artwork, lyrics or numeric readouts.
    const scene=tokenBoard?{...room,tokenBoard:{point:tokenBoard.point}}:room;
    previous={...old,scene,feed:'retrying',cue:null,qqMusic:{state:'idle'},publicAnswer:undefined,visual:undefined};
    paint(previous);
  }else paint(safeCaptureState(null,now));
}
async function poll(){
  if(closed||suspended||!key||active)return;
  clearPollTimer();
  const controller=new AbortController();
  active=controller;
  let delay=4000;
  try{
    const headers:Record<string,string>={Authorization:'Bearer '+key};
    if(etag)headers['If-None-Match']=etag;
    const r=await fetch('/capture-state',{headers,redirect:'error',cache:'no-store',
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3800)])});
    if(controller.signal.aborted||closed||suspended)return;
    const outcome=captureResponse(r.status);
    if(outcome==='access'){finishAccess();return;}
    if(outcome==='stopped'){waitForExplicitStart();delay=STOPPED_PROBE_MS;return;}
    if(outcome==='cached'){
      // An ETag is withheld until a complete authorized snapshot replaces the fallback.
      if(!previous||!etag||main.dataset.transport!=='ready')throw Error();
      wakeUsed=false;delay=Math.min(retries.success(),CAPTURE_POLL_MAX_MS);
      if(previous?.visual&&previous.scene.theme==='startup_office')visuals.observe(previous.visual);
      if(previous?.qqMusic)delay=QQ_MUSIC_INTERVAL;
      if(previous?.scene.owner)delay=previous.scene.owner.kind==='roam'&&previous.scene.owner.moving?LIVE_OWNER_ACTIVE_POLL_MS:LIVE_OWNER_IDLE_POLL_MS;
      if(previous?.scene.deliveryPreviewReady)delay=Math.min(delay,1000);
      if(previous?.scene.reactionFeedback)delay=Math.min(delay,1500);
      if(previous?.scene.photoVisitors)delay=Math.min(delay,900);
      if(previous?.scene.photoAlbum){paint(previous);delay=Math.min(delay,1000);}
      if((previous?.scene.reaction||previous?.scene.reactionPulse))delay=Math.min(delay,650);
      if(previous?.visual?.candidate)delay=Math.min(delay,300);
      health.hidden=true;boot.hidden=true;main.dataset.transport='ready';return;
    }
    if(outcome!=='body'||!r.headers.get('content-type')?.startsWith('application/json'))throw Error();
    const len=Number(r.headers.get('content-length'));if(!Number.isFinite(len)||len<10||len>CAPTURE_STATE_MAX_BYTES)throw Error();
    const bytes=await r.arrayBuffer();if(bytes.byteLength!==len||bytes.byteLength>CAPTURE_STATE_MAX_BYTES)throw Error();
    const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!raw||raw.version!==1||!raw.scene||typeof raw.scene!=='object'||Array.isArray(raw.scene))throw Error();
    const state=safeCaptureState(raw,Date.now(),true,true);
    if(controller.signal.aborted||closed||suspended)return;
    const resume=waitingForOwner;
    waitingForOwner=false;
    // Each capture start has a new visual revision source, even if the capability is unchanged.
    if(resume)visuals=createVisuals();
    wakeUsed=false;locale=state.locale;previous=state;etag=r.headers.get('etag')??'';
    health.hidden=true;boot.hidden=true;main.dataset.transport='ready';delay=Math.min(retries.success(),CAPTURE_POLL_MAX_MS);paint(state);
    if(resume){painter.setActive(true);painter.setCaptureVisual(null);}
    if(state.visual&&state.scene.theme==='startup_office')visuals.observe(state.visual);
    if(state.qqMusic)delay=QQ_MUSIC_INTERVAL;
    if(state.scene.owner)delay=state.scene.owner.kind==='roam'&&state.scene.owner.moving?LIVE_OWNER_ACTIVE_POLL_MS:LIVE_OWNER_IDLE_POLL_MS;
    if(state.scene.deliveryPreviewReady)delay=Math.min(delay,1000);
    if(state.scene.reactionFeedback)delay=Math.min(delay,1500);
    if(state.scene.photoVisitors)delay=Math.min(delay,900);
    if(state.scene.photoAlbum)delay=Math.min(delay,1000);
    if((state.scene.reaction||state.scene.reactionPulse))delay=Math.min(delay,650);
    if(state.visual?.candidate)delay=Math.min(delay,300);
  }catch{
    if(!controller.signal.aborted&&!closed&&!suspended){
      if(waitingForOwner)delay=STOPPED_PROBE_MS;
      else{delay=retries.failed();unavailable();}
    }
  }finally{
    if(active===controller){active=null;schedule(delay);}
  }
}
function wakeAfterInterruption(){
  if(closed||suspended||!key||active||wakeUsed||main.dataset.transport!=='retrying')return;
  // One early retry per incident; repeated tab focus/online events cannot bypass backoff.
  wakeUsed=true;void poll();
}
window.addEventListener('resize',fit);
window.addEventListener('online',wakeAfterInterruption);
window.addEventListener('pagehide',event=>{
  cancelPoll();clearHudTimer();
  if(event.persisted&&!closed&&key){
    suspended=true;if(!waitingForOwner)unavailable();painter.setActive(false);
  }else{
    closed=true;blackout();painter.dispose();
  }
});
window.addEventListener('pageshow',event=>{
  if(!event.persisted||!suspended||closed||!key)return;
  suspended=false;fit();
  if(waitingForOwner){schedule(STOPPED_PROBE_MS);return;}
  painter.setActive(true);void poll();
});
// A covered capture stays alive. Visibility only accelerates a temporary reconnect once.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeAfterInterruption();});
fit();
if(key){paint(safeCaptureState({locale},Date.now()));void poll();}
else finishAccess();
