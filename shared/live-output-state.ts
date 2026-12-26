import {staticVersionBoard} from './version-board.ts';
import {studioAlbumMarker} from './studio-photo-album.ts';
import {isStudioCustomScene,photoStudioFrame} from './photo-studio-backdrops.ts';
import {toCaptureTokenBoard} from './token-board.ts';
import {safeLocalReaction,safePublishedRoomAnswer,type PublishedRoomAnswer} from './local-reaction-policy.ts';
import {publicQqMusic,type QqMusicCaptureDisplay} from './qq-music.ts';
import {LIVE_REVIEW_COPY,approvedLivePreset} from './i18n-live-office.ts';
import {safeOfficeScene,type LiveOfficeScene,type ReplyKind} from './live-office-model.ts';
import {safeVisualState,type CaptureVisualState} from './live-visual-contract.ts';
import type {UiLocale} from '../src/types.ts';

import {CAPTURE_TOKEN_PATTERN} from './capture-resolution.ts';

export {CAPTURE_TOKEN_PATTERN};
export const CAPTURE_WIDTH=1920;
export const CAPTURE_HEIGHT=1080;
export const CAPTURE_STEP_MS=50;
// Two bounded, explicitly approved 88x100 RGB565 thumbnails plus the original 6 KiB scene.
export const CAPTURE_STATE_MAX_BYTES=56*1024;
export const CAPTURE_HUD_MS=22_000;
export type CaptureLink='offline'|'connected'|'retrying';
export type CaptureCue={readonly kind:ReplyKind;readonly expiresAt:number;readonly scope:'verified'|'rehearsal'};
export type CaptureState={readonly version:1;readonly locale:UiLocale;readonly scene:LiveOfficeScene;
  readonly publicAnswer?:PublishedRoomAnswer;readonly feed:CaptureLink;readonly cue:CaptureCue|null;readonly rehearsal:boolean;readonly visual?:CaptureVisualState;readonly qqMusic?:QqMusicCaptureDisplay};
const isObj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
// An explicitly supplied malformed link never falls back to a prior tab capability.
export function captureCapability(fragment:string,stored:string):string{
  if(!fragment)return CAPTURE_TOKEN_PATTERN.test(stored)?stored:'';
  const offered=new URLSearchParams(fragment.slice(1)).getAll('key');
  return offered.length===1&&CAPTURE_TOKEN_PATTERN.test(offered[0])?offered[0]:'';
}
export function captureResponse(status:number):'body'|'cached'|'access'|'stopped'|'retry'{
  if(status===200)return 'body';
  if(status===304)return 'cached';
  if(status===401||status===403)return 'access';
  return status===410?'stopped':'retry';
}
export function safeCaptureState(raw:unknown,now:number,rehearsalAllowed=false,captureWire=false):CaptureState{
  const v=isObj(raw)?raw:{},c=isObj(v.cue)?v.cue:null;
  const locale= v.locale==='en'||v.locale==='ko'?v.locale:'zh-CN';
  const feed=v.feed==='connected'||v.feed==='retrying'?v.feed:'offline';
  const rehearsal=rehearsalAllowed&&v.rehearsal===true;
  let cue:CaptureCue|null=null;
  if(c&&(c.scope==='verified'&&feed==='connected'||rehearsal&&c.scope==='rehearsal')&&
    approvedLivePreset(locale,c.kind)!==null&&typeof c.expiresAt==='number'&&
    Number.isSafeInteger(c.expiresAt)&&c.expiresAt>now&&c.expiresAt<=now+CAPTURE_HUD_MS){
    cue={kind:c.kind as ReplyKind,expiresAt:c.expiresAt,scope:c.scope as CaptureCue['scope']};
  }
  const visual=rehearsal?safeVisualState(v.visual):null;
  const {liveGuests,liveTransfers,ownerVisit,reaction,viewerWelcome,reactionPulse,reactionFeedback,roomVote,tokenBoard,advisor,deliveryShowcase,deliveryPreview,publicDialogueLog,deliveryPreviewReady,photoVisitors,photoMedia,photoAlbum,versionBoard,...scene}=safeOfficeScene(v.scene,now,captureWire);
  const publicBoard=toCaptureTokenBoard(feed==='retrying'?quietTokenRank(tokenBoard):tokenBoard);
  const validated=safeLocalReaction(reaction,now,rehearsal?'preview':'live');
  const effect=feed==='retrying'||validated?.kind==='enter'&&v.rehearsal===true?null:validated;
  const pulse=!rehearsal&&v.rehearsal!==true&&feed!=='retrying'?reactionPulse:null;
  const advisorVisual=!rehearsal&&v.rehearsal!==true&&feed!=='retrying'?advisor:null;
  const publicAnswer=!rehearsal&&v.rehearsal!==true&&feed!=='retrying'&&scene.theme==='startup_office'?safePublishedRoomAnswer(v.publicAnswer,now):null;
  return {version:1,locale,scene:{...scene,...(versionBoard?{versionBoard:feed==='retrying'||rehearsal||v.rehearsal===true?staticVersionBoard(versionBoard):versionBoard}:{}),
    ...(liveGuests&&!v.rehearsal&&feed!=='retrying'?{liveGuests}:{}),
    ...(liveTransfers&&!v.rehearsal&&feed!=='retrying'?{liveTransfers}:{}),
    ...(ownerVisit&&!v.rehearsal&&feed!=='retrying'?{ownerVisit}:{}),
    ...(effect?{reaction:effect}:{}),...(viewerWelcome&&!v.rehearsal&&feed!=='retrying'?{viewerWelcome}:{}),...(pulse?{reactionPulse:pulse}:{}),...(reactionFeedback&&!v.rehearsal&&feed!=='retrying'?{reactionFeedback}:{}),...(roomVote&&!v.rehearsal&&feed!=='retrying'?{roomVote}:{}),...(advisorVisual?{advisor:advisorVisual}:{}),...(deliveryShowcase&&!v.rehearsal&&feed!=='retrying'?{deliveryShowcase}:{}),...(deliveryPreview&&!v.rehearsal&&feed!=='retrying'?{deliveryPreview}:{}),...(publicDialogueLog&&!v.rehearsal&&feed!=='retrying'?{publicDialogueLog}:{}),...(deliveryPreviewReady&&!v.rehearsal&&feed!=='retrying'?{deliveryPreviewReady}:{}),...(publicBoard?{tokenBoard:publicBoard}:{}),...(photoVisitors&&feed!=='retrying'?{photoVisitors}:{}),...(photoMedia&&feed!=='retrying'?{photoMedia}:{}),...(photoAlbum&&feed!=='retrying'&&!v.rehearsal?{photoAlbum}:{})},feed,cue,rehearsal,...(publicAnswer?{publicAnswer}:{}),...(visual?{visual}:{}),
    ...(Object.hasOwn(v,'qqMusic')?{qqMusic:publicQqMusic(v.qqMusic,now,rehearsal)}:{})};
}
/** Keep existing capture clients' fixed byte ceiling. Only excess optional
 * LED artwork yields; never rewrite the token, route, gallery or approved posters.
 * An absent tile is drawn as its original scenic fallback by the painter. */
export function serializeBoundedCaptureState(state:CaptureState,now:number):string{
  const byteLength=(value:string)=>new TextEncoder().encode(value).length;
  // The full image is fetched separately using the same existing capability.
  // This does not alter the established scene-state budget.
  if(state.scene.photoAlbum){
    const {photoAlbum,...scene}=state.scene,marker=studioAlbumMarker(photoAlbum,now);
    state={...state,scene:{...scene,...(marker?{photoAlbum:marker}:{})}};
  }
  let result=JSON.stringify(state),photoMedia=state.scene.photoMedia;
  if(byteLength(result)<=CAPTURE_STATE_MAX_BYTES)return result;
  // Optional public avatar rasters may yield under the existing wire ceiling.
  // Keep the real visitor characters/nickname consent, never publish IDs or URLs.
  if(state.scene.liveGuests?.some(g=>g.avatar)){
    state={...state,scene:{...state.scene,liveGuests:state.scene.liveGuests.map(({avatar:_avatar,...guest})=>guest)}};
    result=JSON.stringify(state);
    if(byteLength(result)<=CAPTURE_STATE_MAX_BYTES)return result;
  }
  // Keep the approved card's type and real batch schedule when optional high-colour
  // pixels would push the scene over the pre-existing capture wire budget.
  if(state.scene.deliveryPreview?.cards?.some(c=>c.thumbnail)){
    const preview=state.scene.deliveryPreview;
    state={...state,scene:{...state.scene,deliveryPreview:{...preview,cards:preview.cards!.map(({thumbnail:_thumbnail,...card})=>card)}}};
    result=JSON.stringify(state);
    if(byteLength(result)<=CAPTURE_STATE_MAX_BYTES)return result;
  }
  if(!photoMedia?.studioArt)return result;
  const {studioArt,...remaining}=photoMedia;
  const active=photoStudioFrame(state.scene.photoStudio,now,true).scene;
  const frame=isStudioCustomScene(active)?studioArt[active]:undefined;
  if(frame&&Object.keys(studioArt).length>1){
    result=JSON.stringify({...state,scene:{...state.scene,photoMedia:{...remaining,studioArt:{[active]:frame}}}});
    if(byteLength(result)<=CAPTURE_STATE_MAX_BYTES)return result;
  }
  return JSON.stringify({...state,scene:{...state.scene,photoMedia:remaining}});
}
export function publicHud(cue:CaptureCue,locale:UiLocale){
  return {question:LIVE_REVIEW_COPY[locale].publicQuestions[cue.kind],answer:approvedLivePreset(locale,cue.kind)??''};
}
export function quietTokenRank(board:LiveOfficeScene['tokenBoard']):LiveOfficeScene['tokenBoard']{
 if(!board)return undefined;
 if(!board.readout)return {point:board.point};
 const {rank:_rank,rankPeriod:_period,rankAsOf:_at,rankFetchedAt:_fetch,rankStale:_stale,...readout}=board.readout;
 return {point:board.point,readout};
}
/** Transport loss is never an excuse to show stale work or send again. */
export function idleOfflineScene(previous:LiveOfficeScene):LiveOfficeScene{
  const owner=previous.owner?.kind==='roam'&&previous.owner.moving?{...previous.owner,moving:false}:previous.owner;
  const {liveGuests:_guests,liveTransfers:_flights,ownerVisit:_visit,reaction:_stale,viewerWelcome:_expiredWelcome,reactionPulse:_expiredPulse,reactionFeedback:_expiredFeedback,roomVote:_expiredVote,advisor:_expiredAdvisor,deliveryShowcase:_oldBoard,deliveryPreview:_expiredDelivery,publicDialogueLog:_expiredDialogueLog,deliveryPreviewReady:_registryQuiet,helpers:_expiredHelpers,approvedMoviePosters:_expiredPosters,photoVisitors:_expiredPhotoVisits,photoMedia:_expiredPhotoMedia,photoAlbum:_expiredPhotoAlbum,tokenBoard,versionBoard,...quiet}=previous;
  return {...quiet,...(versionBoard?{versionBoard:staticVersionBoard(versionBoard)}:{}),...(tokenBoard?{tokenBoard:quietTokenRank(tokenBoard)}:{}),...(owner?{owner}:{}),coworkers:previous.coworkers.map(p=>({character:p.character,status:'Idle'}))};
}
export class RetryCadence{
  private attempt=0;
  get failures(){return this.attempt;}
  success(){this.attempt=0;return 4000;}
  failed(){return Math.min(30_000,2000*2**Math.min(4,this.attempt++));}
}
