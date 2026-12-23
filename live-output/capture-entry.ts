import {captureDimensions,captureFit,captureSearch,parseCaptureSearch,DEFAULT_CAPTURE_RESOLUTION} from '../shared/capture-resolution.ts';
import {CAPTURE_POLL_MAX_MS} from '../shared/office-frame-clock.ts';
import {LIVE_OWNER_ACTIVE_POLL_MS,LIVE_OWNER_IDLE_POLL_MS} from '../shared/live-owner-pose.ts';
import {OFFICE_RECOVERY_COPY} from '../shared/i18n-office-recovery.ts';
import {QQ_MUSIC_INTERVAL} from '../shared/qq-music.ts';
import {CaptureVisualBuffer} from './capture-visual-buffer.ts';
import {VISUAL_ACK_URL} from '../shared/live-visual-contract.ts';
import {LiveScenePainter} from '../shared/live-office-scene.ts';
import {
  CAPTURE_TOKEN_PATTERN,CAPTURE_STATE_MAX_BYTES,RetryCadence,safeCaptureState,publicHud,idleOfflineScene,quietTokenRank,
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

const resolution=parseCaptureSearch(location.search)??DEFAULT_CAPTURE_RESOLUTION;
const output=captureDimensions(resolution);
main.style.setProperty('--capture-width',output.width+'px');main.style.setProperty('--capture-height',output.height+'px');
main.style.setProperty('--capture-unit',(output.width/1920)+'px');
const cacheKey='bw24:source-capability';
let key='';
try{
  const offered=new URLSearchParams(location.hash.slice(1)).get('key');
  if(offered&&CAPTURE_TOKEN_PATTERN.test(offered))sessionStorage.setItem(cacheKey,offered);
  key=offered&&CAPTURE_TOKEN_PATTERN.test(offered)?offered:sessionStorage.getItem(cacheKey)??'';
}catch{}
if(location.hash)history.replaceState(null,'','/capture/'+(location.search?captureSearch(resolution):''));
if(!CAPTURE_TOKEN_PATTERN.test(key))key='';

const painter=new LiveScenePainter(canvas,true,false,undefined,resolution);
const visuals=new CaptureVisualBuffer(material=>painter.setCaptureVisual(material),async report=>{
  if(!key||closed)return false;
  const r=await fetch(VISUAL_ACK_URL,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(report),redirect:'error',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(1600)});
  return r.status===204;
},{switched:revision=>{main.dataset.visual=revision.id;main.dataset.visualRevision=String(revision.revision);}});
let previous:CaptureState|null=null,etag='',signature='',closed=false,lastSeen=0;
let ownerSignature='',discardedPublishedAt=-1,deliverySince=Date.now();
let timer:ReturnType<typeof setTimeout>|null=null,hudTimer:ReturnType<typeof setTimeout>|null=null;
let active:AbortController|null=null;
function currentLocale(){return previous?.locale??'zh-CN';}
function fit(){
  main.style.setProperty('--capture-scale',String(captureFit(innerWidth,innerHeight,resolution)));
}
function paint(state:CaptureState){
  const {owner,deliveryPreview,...rest}=state.scene;
  const freshDelivery=deliveryPreview&&deliveryPreview.startsAt>=deliverySince?deliveryPreview:null;
  const staticScene={...rest,...(freshDelivery?{deliveryPreview:freshDelivery}:{})};
  const sceneKey=JSON.stringify([staticScene,state.locale]);
  const ownerKey=JSON.stringify(owner??null);
  if(signature!==sceneKey){signature=sceneKey;ownerSignature=ownerKey;painter.render({...staticScene,...(owner?{owner}:{})},state.locale);}
  else if(ownerSignature!==ownerKey){ownerSignature=ownerKey;painter.setOwnerPose(owner??null);}
  painter.setQqMusic(state.qqMusic);
  if(hudTimer!==null)clearTimeout(hudTimer);
  hudTimer=null;
  const now=Date.now();
  const fresh=state.cue&&state.cue.expiresAt>now?state.cue:null;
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
function blackout(){
  visuals.close();painter.protect();hud.hidden=true;preview.hidden=true;health.hidden=true;boot.hidden=true;
  question.textContent='';answer.textContent='';
  const c=canvas.getContext('2d');
  if(c){c.resetTransform();c.fillStyle='#070b0e';c.fillRect(0,0,canvas.width,canvas.height);}
}
function schedule(ms:number){
  if(timer!==null)clearTimeout(timer);
  if(!closed&&key)timer=setTimeout(()=>void poll(),ms);
}
function unavailable(){
  const now=Date.now(),old=previous;
  main.dataset.transport='retrying';etag='';deliverySince=now+1;
  health.textContent=OFFICE_RECOVERY_COPY[currentLocale()].connection;health.hidden=false;
  if(old){
    // Keep the room quietly alive, but never imply work is still running after loss.
    const {reaction:_stale,advisor:_expiredAdvisor,deliveryPreview:_expiredDelivery,deliveryPreviewReady:_registryQuiet,helpers:_expiredHelpers,approvedMoviePosters:_expiredPosters,tokenBoard,...rest}=old.scene;
    const clean={...rest,...(tokenBoard?{tokenBoard:quietTokenRank(tokenBoard)}:{})};
    const scene=now-lastSeen<12_000?clean:idleOfflineScene(clean);
    if(old.publicAnswer)discardedPublishedAt=Math.max(discardedPublishedAt,old.publicAnswer.publishedAt);
    // A reconnect needs a fresh state, not the old lyric or active helpers.
    previous={...old,scene,feed:'retrying',cue:null,qqMusic:{state:'idle'},publicAnswer:undefined};
    paint(previous);
  }else paint(safeCaptureState(null,now));
}
async function poll(){
  if(closed||!key||active)return;
  const controller=new AbortController();
  active=controller;
  let delay=4000;
  try{
    const headers:Record<string,string>={Authorization:'Bearer '+key};
    if(etag)headers['If-None-Match']=etag;
    const r=await fetch('/capture-state',{headers,redirect:'error',cache:'no-store',
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3800)])});
    if(controller.signal.aborted||closed)return;
    if(r.status===401||r.status===410){
      key='';try{sessionStorage.removeItem(cacheKey);}catch{}
      previous=null;main.dataset.transport='stopped';blackout();return;
    }
    if(r.status===304){
      lastSeen=Date.now();delay=Math.min(retries.success(),CAPTURE_POLL_MAX_MS);
      if(main.dataset.transport!=='ready'&&previous)paint(previous);
      if(previous?.visual&&previous.scene.theme==='startup_office')visuals.observe(previous.visual);
      if(previous?.qqMusic)delay=QQ_MUSIC_INTERVAL;
      if(previous?.scene.owner)delay=previous.scene.owner.kind==='roam'&&previous.scene.owner.moving?LIVE_OWNER_ACTIVE_POLL_MS:LIVE_OWNER_IDLE_POLL_MS;
      if(previous?.scene.deliveryPreviewReady)delay=Math.min(delay,1000);
      if((previous?.scene.reaction||previous?.scene.reactionPulse))delay=Math.min(delay,650);
      if(previous?.visual?.candidate)delay=Math.min(delay,300);
      health.hidden=true;boot.hidden=true;main.dataset.transport='ready';return;
    }
    if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error();
    const len=Number(r.headers.get('content-length'));if(!Number.isFinite(len)||len<10||len>CAPTURE_STATE_MAX_BYTES)throw Error();
    const bytes=await r.arrayBuffer();if(bytes.byteLength!==len||bytes.byteLength>CAPTURE_STATE_MAX_BYTES)throw Error();
    const state=safeCaptureState(JSON.parse(new TextDecoder().decode(bytes)),Date.now(),true,true);
    if(controller.signal.aborted||closed)return;
    lastSeen=Date.now();previous=state;etag=r.headers.get('etag')??'';
    health.hidden=true;boot.hidden=true;main.dataset.transport='ready';delay=Math.min(retries.success(),CAPTURE_POLL_MAX_MS);paint(state);
    if(state.visual&&state.scene.theme==='startup_office')visuals.observe(state.visual);
    if(state.qqMusic)delay=QQ_MUSIC_INTERVAL;
    if(state.scene.owner)delay=state.scene.owner.kind==='roam'&&state.scene.owner.moving?LIVE_OWNER_ACTIVE_POLL_MS:LIVE_OWNER_IDLE_POLL_MS;
    if(state.scene.deliveryPreviewReady)delay=Math.min(delay,1000);
    if((state.scene.reaction||state.scene.reactionPulse))delay=Math.min(delay,650);
    if(state.visual?.candidate)delay=Math.min(delay,300);
  }catch{
    if(!controller.signal.aborted&&!closed){delay=retries.failed();unavailable();}
  }finally{
    if(active===controller)active=null;
    schedule(delay);
  }
}
window.addEventListener('resize',fit);
window.addEventListener('pagehide',()=>{
  closed=true;active?.abort();if(timer!==null)clearTimeout(timer);if(hudTimer!==null)clearTimeout(hudTimer);blackout();painter.dispose();
},{once:true});
// Capture is the separate read-only office, not a private foreground UI.
document.addEventListener('visibilitychange',()=>{if(!closed&&key&&!active)void poll();});
fit();
if(key){paint(safeCaptureState({locale:currentLocale()},Date.now()));void poll();}
else{main.dataset.transport='stopped';blackout();}
