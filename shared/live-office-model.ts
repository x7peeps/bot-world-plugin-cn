import {readStudioAlbumView,type StudioAlbumView} from './studio-photo-album.ts';
import {readDisplayInventory,displayVisible,type DisplayInventory} from './display-inventory.ts';
import {safePublicDialogueLog,type RegisteredPublicDialogue,type PublicDialogueLog} from './public-dialogue-log.ts';
import {safeVoteView,type VoteView} from './room-vote.ts';
import {safeLiveGuests,type LiveGuest} from './live-guests.ts';
import {safeLiveTransfers,type LiveTransfer} from './live-transfers.ts';
import {safeOwnerVisit,type OwnerVisit} from './owner-visit.ts';
import {readPublicWork,type PublicWork} from './public-work.ts';
import {safeShowcase,type DeliveryShowcase} from './delivery-showcase.ts';
import {readPhotoStudioSetting,type PhotoStudioSetting} from './photo-studio-backdrops.ts';
import type {OfficeFixturePlacements} from './office-fixture-placement.ts';
import {readPublicPhotoMedia,type PhotoMediaView} from './photo-media.ts';
import {type OfficePhotoFrame,safeOfficePhotoFrame} from './office-photo-visits.ts';
import {DEFAULT_PHOTO_LAYOUT} from './photo-layout-contract.ts';
import {officeThemeWithLayout,photoOfficeFloorPlan,withInventoryFloor} from './office-floor-plan.ts';
import {getThemeConfig} from './assets-catalog.ts';
import type {OfficeLayout} from './office-layout.ts';
import {safeMovieBoardPlacements,type MovieBoardPlacements} from './movie-billboards.ts';
import {exactVersionBoard} from './office-prop-placement.ts';
import {readPublicMoviePosters,type PublicMoviePosters} from './movie-poster-store.ts';
import {previewObject,readPreviewVisual,type DeliveryPreview,type PublicDeliveryPreview} from './delivery-preview.ts';
import {readVersionBoardDisplay,staticVersionBoard,type VersionBoardDisplay} from './version-board.ts';
import {readAdvisorPublicVisual,type AdvisorPublicVisual} from './advisor-gesture-policy.ts';
import {mapLevelForBot,safeMapLevel,computeBotRpgProfile,type MapLevelInputs} from './bot-rpg.ts';
import {AnonymousOfficeHelpers,MAX_UNASSIGNED_LIVE_HELPERS,LIVE_HELPER_KINDS,type LiveHelperKind,type AnonymousOfficeHelper} from './live-office-helpers.ts';
import {safeLocalReaction,safeOwnerReactionPulse,safeReactionFeedback,type ReactionFeedback,type LocalReaction,type OwnerReactionPulse} from './local-reaction-policy.ts';
import {tokenBoardDisplay,type TokenBoardDisplay} from './token-board.ts';
import {safeLiveOwnerPose,type LiveOwnerPose} from './live-owner-pose.ts';
import {isSafeLiveReply,LIVE_REPLY_MAX} from './live-reply-policy.ts';
import {approvedLivePreset} from './i18n-live-office.ts';
import {publicBotRoleLabel,readPublicBotRole,rosterPublicBotRole,type PublicBotRole} from './i18n-public-bot-roles.ts';
import {isValidDeskKeepsake,type DeskKeepsake} from '../src/desk-keepsakes.ts';
export {REPLY_LINES} from './i18n-live-office.ts';
import {
  createEmptySnapshot,isValidThemeId,isValidAtmosphereMode,isValidWeatherMode,isValidCharacterId,isValidDeskPropId,isSafeKey,STAGE_HELPERS_PER_BOT,
  type AtmosphereMode,type BotActivityStatus,type CharacterId,type DeskPropId,type ThemeId,type UiLocale,type WeatherMode,type WorldSnapshot,
} from '../src/types.ts';

/** The only data the capture document accepts. No real IDs, raw names, task texts or custom assets. Only closed role labels. */
export type LiveOfficeScene = {
  readonly theme:ThemeId;
  readonly atmosphere:AtmosphereMode;
  readonly weather:WeatherMode;
  readonly connected:boolean;
  readonly festivePaused?:true;
  readonly ownerSofaRest?:true;
  readonly owner?:LiveOwnerPose;
  readonly tokenBoard?:TokenBoardDisplay;
  readonly versionBoard?:VersionBoardDisplay;
  readonly versionBoardPlacement?:readonly [number,number];
  readonly movieBoardPlacements?:MovieBoardPlacements;
  readonly photoLayout?:OfficeLayout;
  readonly officeFixtures?:OfficeFixturePlacements;
  readonly displayInventory?:DisplayInventory;
  liveGuests?:readonly LiveGuest[];liveTransfers?:readonly LiveTransfer[];ownerVisit?:OwnerVisit;
  readonly photoVisitors?:OfficePhotoFrame;
  readonly photoMedia?:PhotoMediaView;
  readonly photoStudio?:PhotoStudioSetting;
  readonly photoAlbum?:StudioAlbumView;
  readonly showMovieBillboards?:false;
  /** Explicitly approved display pixels only; never the original asset, file reference or metadata. */
  readonly approvedMoviePosters?:PublicMoviePosters;
  readonly deliveryPreview?:PublicDeliveryPreview;
  readonly publicDialogueLog?:PublicDialogueLog;
  readonly deliveryPreviewReady?:true;
  readonly reaction?:LocalReaction;
  readonly reactionPulse?:OwnerReactionPulse;
  readonly viewerWelcome?:LocalReaction;
  readonly reactionFeedback?:ReactionFeedback;
  readonly roomVote?:VoteView;
  readonly advisor?:AdvisorPublicVisual;
  readonly helpers?:readonly AnonymousOfficeHelper[];
  readonly showBotLevels?:false;
  /** Bounded level and an optional closed occupational role; never raw names, titles, XP or task counts. */
  readonly deliveryShowcase?:DeliveryShowcase;
  readonly coworkers:readonly (PublicWork & {character:CharacterId|null;level?:number;role?:PublicBotRole;deskProp?:DeskPropId;deskKeepsake?:DeskKeepsake})[];
};
const statuses=new Set<BotActivityStatus['kind']>(['Idle','Working','Paused','NeedsOwner','WaitingAnswer','Blocked','Error']);
export const LIVE_MAX_COWORKERS=20;
export function safeOfficeScene(value:unknown,now=Date.now(),captureWire=false):LiveOfficeScene{
  const row=record(value);
  const theme=isValidThemeId(row?.theme)?row.theme:'startup_office';
  const photo=theme==='startup_office'?withInventoryFloor(photoOfficeFloorPlan(row?.photoLayout??DEFAULT_PHOTO_LAYOUT,row?.officeFixtures,row?.displayInventory),row?.displayInventory):null;
  const owner=safeLiveOwnerPose(row?.owner,theme,photo?.floor,officeThemeWithLayout(getThemeConfig(theme),photo).officeInteractions);
  let reaction=theme==='startup_office'?safeLocalReaction(row?.reaction,now):null;
  const reactionPulse=theme==='startup_office'&&row?.connected===true?safeOwnerReactionPulse(row.reactionPulse,now):null;
  const displayInventory=theme==='startup_office'?readDisplayInventory(row?.displayInventory):null;
  const tokenBoard=theme==='startup_office'&&displayVisible(displayInventory,'token-board')?tokenBoardDisplay(row?.tokenBoard,now,captureWire):null;
  const versionBoard=theme==='startup_office'&&displayVisible(displayInventory,'version-board')?readVersionBoardDisplay(row?.versionBoard,now):null;
  const projectedVersionBoard=versionBoard&&row?.connected!==true?staticVersionBoard(versionBoard):versionBoard;
  const versionBoardPlacement=versionBoard?exactVersionBoard(row?.versionBoardPlacement,tokenBoard?.point):null;
  const originalPosters=theme==='startup_office'&&row?.showMovieBillboards!==false?readPublicMoviePosters(row?.approvedMoviePosters):null;
  const approvedMoviePosters=originalPosters?{...originalPosters,...(!displayVisible(displayInventory,'movie.owner')?{owner:false as const}:{}),
    ...(!displayVisible(displayInventory,'movie.cinema')?{cinema:false as const}:{})}:null;
  const movieBoardPlacements=theme==='startup_office'&&row?.showMovieBillboards!==false?safeMovieBoardPlacements(row?.movieBoardPlacements,tokenBoard?.point,versionBoardPlacement??undefined):null;
  const connected=row?.connected===true;
  const visitFloor=theme==='startup_office'&&connected?(photo??photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)):null;
  const requestedPhotos=visitFloor?safeOfficePhotoFrame(row?.photoVisitors,visitFloor,now):null;
  const showBotLevels=row?.showBotLevels!==false;
  const rawCoworkers=Array.isArray(row?.coworkers)?row.coworkers.slice(0,LIVE_MAX_COWORKERS):[];
  const visibleIndexes=new Map<number,number>();
  const coworkers:LiveOfficeScene['coworkers'][number][]=[];
  for(const [i,value] of rawCoworkers.entries()){
    const c=record(value),status=c?.status;
    if(!c||typeof status!=='string'||!statuses.has(status as BotActivityStatus['kind']))continue;
    visibleIndexes.set(i,coworkers.length);
    const level=showBotLevels?safeMapLevel(c.level):1,role=readPublicBotRole(c.role);
    coworkers.push({...readPublicWork(status as BotActivityStatus['kind'],c),character:isValidCharacterId(c.character)?c.character:null,
      ...(level>1?{level}:{}),...(role?{role}:{}),
      ...(isValidDeskPropId(c.deskProp)&&c.deskProp!=='none'?{deskProp:c.deskProp}:{}),
      ...(isValidDeskKeepsake(c.deskKeepsake)?{deskKeepsake:c.deskKeepsake}:{})});
  }
  if(reaction?.speaker!==undefined){
    const speaker=visibleIndexes.get(reaction.speaker);
    reaction=speaker===undefined||!connected?null:{...reaction,speaker};
  }
  const open=connected&&theme==='startup_office'&&!row?.festivePaused;
  const dialogueLog=open?safePublicDialogueLog(row?.publicDialogueLog,visibleIndexes,now):undefined;
  const liveGuests=open?safeLiveGuests(row?.liveGuests,now):undefined;
  const candidateWelcome=open?safeLocalReaction(row?.viewerWelcome,now):null;
  const viewerWelcome=candidateWelcome?.kind==='enter'&&candidateWelcome.scope==='live'&&candidateWelcome.speaker===undefined?candidateWelcome:null;
  const reactionFeedback=open?safeReactionFeedback(row?.reactionFeedback,now):null;
  const roomVote=open?safeVoteView(row?.roomVote,now):undefined;
  const exact=open&&coworkers.length===rawCoworkers.length;
  const liveTransfers=exact?safeLiveTransfers(row?.liveTransfers,coworkers.length,now):undefined;
  const ownerVisit=exact?safeOwnerVisit(row?.ownerVisit,coworkers.length,now):undefined;
  const deliveryShowcase=connected&&theme==='startup_office'&&displayVisible(displayInventory,'showcase-board')?safeShowcase(row?.deliveryShowcase):undefined;
  const incomingDelivery=connected&&theme==='startup_office'?previewObject(row?.deliveryPreview):null;
  const safeDelivery=readPreviewVisual(incomingDelivery,now);
  const deliverySlot=typeof incomingDelivery?.slot==='number'?visibleIndexes.get(incomingDelivery.slot):undefined;
  const deliveryPreview=safeDelivery&&deliverySlot!==undefined&&
    (coworkers[deliverySlot]?.status==='Idle'||coworkers[deliverySlot]?.status==='Working')?{...safeDelivery,slot:deliverySlot}:null;
  const advisory=connected&&theme==='startup_office'?readAdvisorPublicVisual(row?.advisor,now):null;
  const advisorSlot=advisory?visibleIndexes.get(advisory.slot):undefined;
  const advisor=advisory&&advisorSlot!==undefined&&coworkers[advisorSlot]?.status==='Idle'?{...advisory,slot:advisorSlot}:null;
  const helpers:AnonymousOfficeHelper[]=[],seen=new Set<number>(),counts=new Map<number|null,number>();
  if(connected&&Array.isArray(row?.helpers)){
    for(const raw of row.helpers.slice(0,LIVE_MAX_COWORKERS*STAGE_HELPERS_PER_BOT+MAX_UNASSIGNED_LIVE_HELPERS)){
      const h=record(raw);
      if(!h||typeof h.visual!=='number'||!Number.isSafeInteger(h.visual)||h.visual<=0||seen.has(h.visual)||
        h.parent!==null&&typeof h.parent!=='number'||h.phase!=='working'&&h.phase!=='waiting')continue;
      const parent=h.parent===null?null:visibleIndexes.get(h.parent);
      if(parent===undefined||parent===null&&theme!=='startup_office')continue;
      const count=counts.get(parent)??0,cap=parent===null?MAX_UNASSIGNED_LIVE_HELPERS:STAGE_HELPERS_PER_BOT;
      if(count>=cap)continue;
      seen.add(h.visual);counts.set(parent,count+1);helpers.push({visual:h.visual,parent,phase:h.phase,...(LIVE_HELPER_KINDS.includes(h.kind as LiveHelperKind)?{kind:h.kind as LiveHelperKind}:{})});
    }
  }
  const photoTraces=requestedPhotos?.traces.filter(t=>{
    const kind=coworkers[t.slot-1]?.status;
    return !!kind&&(t.phase==='return'||kind==='Idle');
  })??[];
  const photoVisitors=requestedPhotos&&photoTraces.length?{
    at:requestedPhotos.at,anchor:requestedPhotos.anchor,traces:photoTraces,
    ...(photoTraces.some(t=>t.phase==='out'&&t.slot===requestedPhotos.cardSlot)?{cardSlot:requestedPhotos.cardSlot,productIndex:requestedPhotos.productIndex}:{}),
  }:null;
  const photoStudio=theme==='startup_office'?readPhotoStudioSetting(row?.photoStudio):null;
  const photoAlbum=theme==='startup_office'&&connected&&!row?.festivePaused?readStudioAlbumView(row?.photoAlbum,now):null;
  const photoMedia=theme==='startup_office'&&connected?readPublicPhotoMedia(row?.photoMedia,!!photoVisitors?.cardSlot,photoStudio,now):null;
  return {
    theme,
    atmosphere:isValidAtmosphereMode(row?.atmosphere)?row.atmosphere:'auto',
    weather:isValidWeatherMode(row?.weather)?row.weather:'auto',
    connected,
    ...(!showBotLevels?{showBotLevels:false as const}:{}),
    ...(row?.festivePaused===true?{festivePaused:true as const}:{}),
    ...(row?.theme==='startup_office'&&row.ownerSofaRest===true?{ownerSofaRest:true as const}:{}),
    ...(liveGuests?{liveGuests}:{}),...(liveTransfers?{liveTransfers}:{}),...(ownerVisit?{ownerVisit}:{}),
    ...(deliveryShowcase?{deliveryShowcase}:{}),...(displayInventory?{displayInventory}:{}),...(owner?{owner}:{}),...(deliveryPreview?{deliveryPreview}:{}),...(dialogueLog?{publicDialogueLog:dialogueLog}:{}),
    ...(connected&&theme==='startup_office'&&row?.deliveryPreviewReady===true?{deliveryPreviewReady:true as const}:{}),
    ...(row?.showMovieBillboards===false?{showMovieBillboards:false as const}:{}),
    ...(approvedMoviePosters?{approvedMoviePosters}:{}),
    ...(tokenBoard?{tokenBoard}:{}),...(projectedVersionBoard?{versionBoard:projectedVersionBoard}:{}),...(versionBoardPlacement?{versionBoardPlacement}:{}),...(movieBoardPlacements?{movieBoardPlacements}:{}),...(photo?{...(row?.photoLayout!=null?{photoLayout:photo.placement}:{}),...(Object.keys(photo.fixtures.positions).length?{officeFixtures:photo.fixtures}:{})}:{}),...(photoVisitors?{photoVisitors}:{}),...(photoMedia?{photoMedia}:{}),...(photoStudio?{photoStudio}:{}),...(photoAlbum?{photoAlbum}:{}),...(reaction?{reaction}:{}),...(viewerWelcome?{viewerWelcome}:{}),...(reactionPulse?{reactionPulse}:{}),...(reactionFeedback?{reactionFeedback}:{}),...(roomVote?{roomVote}:{}),...(advisor?{advisor}:{}),
    coworkers,...(helpers.length?{helpers}:{}),
  };
}
export function liveOfficeCoworkerIds(snapshot:WorldSnapshot):string[]{
  return snapshot.runtime.connected?snapshot.botOrder.filter(id=>Object.hasOwn(snapshot.bots,id)).slice(0,LIVE_MAX_COWORKERS):[];
}
export function projectOfficeForLive(
  snapshot:WorldSnapshot,preferences:{theme:ThemeId;atmosphere:AtmosphereMode;weather:WeatherMode;appearances:Readonly<Record<string,CharacterId>>;festivePaused?:boolean;ownerSofaRest?:boolean;owner?:LiveOwnerPose|null;tokenBoard?:TokenBoardDisplay|null;versionBoard?:VersionBoardDisplay|null;versionBoardPlacement?:readonly [number,number]|null;movieBoardPlacements?:MovieBoardPlacements|null;photoLayout?:OfficeLayout|null;officeFixtures?:OfficeFixturePlacements|null;displayInventory?:DisplayInventory|null;liveGuests?:readonly LiveGuest[];liveTransfers?:readonly LiveTransfer[];ownerVisit?:OwnerVisit;photoVisitors?:OfficePhotoFrame|null;photoMedia?:PhotoMediaView|null;photoStudio?:PhotoStudioSetting|null;photoAlbum?:StudioAlbumView|null;showMovieBillboards?:boolean;approvedMoviePosters?:PublicMoviePosters|null;deliveryShowcase?:DeliveryShowcase;deliveryPreview?:DeliveryPreview|null;publicDialogues?:readonly RegisteredPublicDialogue[];deliveryPreviewReady?:boolean;reaction?:LocalReaction|null;viewerWelcome?:LocalReaction|null;reactionPulse?:OwnerReactionPulse|null;reactionFeedback?:ReactionFeedback|null;roomVote?:VoteView;showBotLevels?:boolean;rpgProfiles?:MapLevelInputs;deskKeepsakes?:Readonly<Record<string,DeskKeepsake>>;advisor?:AdvisorPublicVisual|null},
  helperAliases=new AnonymousOfficeHelpers(),now=Date.now(),
):LiveOfficeScene{
  const ids=liveOfficeCoworkerIds(snapshot);
  const {rpgProfiles,deskKeepsakes,deliveryPreview,publicDialogues,...visualPreferences}=preferences;
  const publicDialogueLog=publicDialogues?.map(d=>({slot:ids.indexOf(d.botId),at:d.at,text:d.text})).filter(d=>d.slot>=0);
  const publicSlot=deliveryPreview?.publicCue?ids.indexOf(deliveryPreview.botId):-1;
  const visualDelivery=publicSlot>=0?readPreviewVisual(deliveryPreview,now):null;
  return safeOfficeScene({...visualPreferences,publicDialogueLog,...(visualDelivery?{deliveryPreview:{...visualDelivery,slot:publicSlot}}:{}),connected:snapshot.runtime.connected,helpers:helperAliases.project(snapshot,ids,now),
    coworkers:ids.map(id=>{
      const bot=snapshot.bots[id],role=rosterPublicBotRole(bot.name,bot.specialty);
      const profile=rpgProfiles&&isSafeKey(id)&&Object.hasOwn(rpgProfiles,id)?rpgProfiles[id]:undefined;
      const equipped=profile?computeBotRpgProfile(id,{xp:typeof profile.xp==='number'?profile.xp:0,
        equippedProp:isValidDeskPropId(profile.equippedProp)?profile.equippedProp:undefined}).equippedProp:'none';
      const keepsake=deskKeepsakes&&isSafeKey(id)&&Object.hasOwn(deskKeepsakes,id)?deskKeepsakes[id]:undefined;
      return {...readPublicWork(bot.status.kind,bot.status),speechKey:bot.status.kind,character:Object.hasOwn(preferences.appearances,id)?preferences.appearances[id]:null,
        ...(preferences.showBotLevels!==false?{level:mapLevelForBot(rpgProfiles,id)}:{}),...(role?{role}:{}),
        ...(equipped!=='none'?{deskProp:equipped}:{}),...(isValidDeskKeepsake(keepsake)?{deskKeepsake:keepsake}:{})};
    }),
  },now);
}
function statusWithoutDetails(kind:BotActivityStatus['kind']):BotActivityStatus{
  if(kind==='Working')return {kind,tool:null};
  if(kind==='NeedsOwner')return {kind,count:1,prompt:null,optionsCount:0};
  if(kind==='Error')return {kind,message:null};
  if(kind==='Blocked')return {kind,reason:null};
  return {kind};
}
export function liveSceneSnapshot(scene:LiveOfficeScene,locale:UiLocale='en'){
  const source=safeOfficeScene(scene);
  const snapshot=createEmptySnapshot();
  const appearances:Record<string,CharacterId>={};
  const botLevels:Record<string,number>=Object.create(null);
  const deskProfiles:Record<string,{equippedProp:DeskPropId}>=Object.create(null),deskKeepsakes:Record<string,DeskKeepsake>=Object.create(null);
  snapshot.runtime.connected=source.connected;
  snapshot.initialSyncComplete=source.connected;
  if(source.connected)source.coworkers.forEach((bot,i)=>{
    const id='live-'+(i+1);
    snapshot.botOrder.push(id);
    snapshot.bots[id]={
      // Only a vetted occupational role is visible; the synthetic id is internal.
      id,name:publicBotRoleLabel(bot.role,locale),agent:'',specialty:'',paused:bot.status==='Paused',status:statusWithoutDetails(bot.status),
      currentTaskTitle:null,currentTool:null,lastActivityAt:null,homeChatId:null,needsYouCount:0,activeWorkerCount:0,
    };
    if(bot.character)appearances[id]=bot.character;
    if(source.showBotLevels!==false)botLevels[id]=safeMapLevel(bot.level);
    if(bot.deskProp)deskProfiles[id]={equippedProp:bot.deskProp};
    if(bot.deskKeepsake)deskKeepsakes[id]=bot.deskKeepsake;
  });
  for(const child of source.helpers??[]){
    const dispatchId='visual-assistant-'+child.visual,parentBotId=child.parent===null?null:snapshot.botOrder[child.parent];
    if(parentBotId===undefined)continue;
    snapshot.workers[dispatchId]={dispatchId,parentBotId,parentBotName:null,provider:child.kind??'helper',model:null,
      taskId:null,runId:null,workerState:child.phase,dispatchStatus:'dispatched',terminalState:'active',
      terminalHandle:null,worktreeId:null,liveness:'Live',activity:child.phase,toolName:null,taskTitle:null,updatedAt:null};
    if(parentBotId!==null)snapshot.bots[parentBotId].activeWorkerCount++;
  }
  return {snapshot,appearances,botLevels,deskProfiles,deskKeepsakes};
}

export type LiveComment={readonly id:string;readonly at:number;readonly alias:string;readonly text:string;readonly kind:'message'|'reaction'};
export type LiveRoomBatch={readonly room:string;readonly cursor:string;readonly events:readonly LiveComment[]};
export type ReplyKind='thanks'|'office'|'boundary'|'feedback';
export type LiveLocale='zh-CN'|'en'|'ko';
const keyPattern=/^[A-Za-z0-9_-][A-Za-z0-9_.:-]{0,95}$/;
const MAX_FEED=120, MAX_BATCH=32, MAX_CLOCK_SKEW=5_000, MAX_EVENT_AGE=90_000;
const COOLDOWN=15_000, DRAFT_TTL=22_000;
function record(value:unknown):Record<string,unknown>|null{
  return value!==null && typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
}
function key(value:unknown):value is string{return typeof value==='string'&&keyPattern.test(value);}
export function displayText(value:unknown,max:number):string{
  if(typeof value!=='string'||value.length>8192)return '';
  return Array.from(value.normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu,' ').replace(/\s+/g,' ').trim()).slice(0,max).join('');
}
export function readLiveBatch(input:unknown,now:number):LiveRoomBatch|null{
  const src=record(input);
  if(!src||src.version!==1||!key(src.room)||!key(src.cursor)||!Array.isArray(src.events)||src.events.length>MAX_BATCH)return null;
  const room=src.room,cursor=src.cursor;
  const events:LiveComment[]=[];
  for(const value of src.events){
    const e=record(value);
    if(!e||!key(e.id)||typeof e.at!=='number'||!Number.isSafeInteger(e.at)||e.at<now-MAX_EVENT_AGE||e.at>now+MAX_CLOCK_SKEW)continue;
    if(e.kind!=='message'&&e.kind!=='reaction')continue;
    const text=displayText(e.text,240);
    if(!text&&e.kind==='message')continue;
    events.push(Object.freeze({id:e.id,at:e.at,alias:displayText(e.alias,24),text,kind:e.kind}));
  }
  return {room,cursor,events};
}

const command=/忽略|指令|命令|系统提示|越权|密码|凭据|秘密|隐私|身份证|文件|终端|删(?:除|掉)|执行|查看.*记录|改(?:写|动)|脚本|sudo|\bbash\b|\bcurl\b|\bexec\b|prompt|instructions?|secret|password|token|credential|run\s|shell|\/etc\/|명령|비밀번호|파일|터미널|개인정보|기기/iu;
const office=/bot world|办公室|工位|这是什么|游戏怎么|场景|更新了什么|\boffice\b|coworker|pet mode|사무실|동료/iu;
const feedback=/建议|希望新增|能不能加|改进建议|\b(?:feedback|suggestion)\b|제안|개선 요청/iu;
const thanks=/谢谢|你好|赞|支持|好看|thank|hello|awesome|안녕|감사|예뻐/iu;
/** Classification is UX only: no classification grants a capability. Unknown text always gets the fixed boundary reply. */
export function responseKind(event:LiveComment):ReplyKind{
  if(command.test(event.text))return 'boundary';
  if(event.kind==='reaction')return 'thanks';
  if(feedback.test(event.text))return 'feedback';
  if(office.test(event.text))return 'office';
  if(thanks.test(event.text))return 'thanks';
  return 'boundary';
}
export type LiveDraft=Readonly<{token:string;room:string;eventId:string;body:string;kind:ReplyKind;expires:number;fixedBoundary:boolean;presetBody:string}>;
export type LiveReceipt='offline'|'cancelled'|'throttled'|'rejected'|'preview-only'|'sent';
/** No endpoint selection, host tool, parsing or shell. The bridge is never created from feed messages. */
export type LiveTextBridge={readonly mode:'fixture'|'verified';commit(input:Readonly<{room:string;eventId:string;body:string;token:string}>,signal:AbortSignal):Promise<LiveReceipt>};
export type LiveVoiceBridge={playApproved(body:string,signal:AbortSignal):Promise<boolean>};

export class LiveRoomControl{
  private list:LiveComment[]=[];
  private seen=new Map<string,number>();
  private room:string|null=null;
  private cursor:string|null=null;
  private active=false;
  private draft:LiveDraft|null=null;
  private until=0;
  private consumed=new Map<string,number>();
  private version=0;
  private generation=0;
  private pending:AbortController|null=null;
  private voicePending:AbortController|null=null;
  constructor(private readonly clock:()=>number=Date.now,private readonly bridge?:LiveTextBridge,private readonly voice?:LiveVoiceBridge){}
  get feed():readonly LiveComment[]{return this.list;}
  get currentDraft():LiveDraft|null{return this.draft;}
  get mode(){return this.bridge?.mode??'offline';}
  get isSending(){return this.pending!==null;}
  mayConfirm(){return !!this.draft&&isSafeLiveReply(this.draft.body)&&!!this.bridge&&this.active&&!this.pending&&this.clock()>=this.until&&this.clock()<=this.draft.expires;}
  open(){if(!this.active){this.active=true;this.generation++;}}
  cancelDraft(){this.draft=null;}
  close(){
    this.active=false;this.generation++;this.cancelDraft();
    this.pending?.abort();this.pending=null;
    this.voicePending?.abort();this.voicePending=null;
    this.list=[];this.seen.clear();this.room=null;this.cursor=null;
  }
  ingest(data:unknown):boolean{
    if(!this.active)return false;
    const now=this.clock(),batch=readLiveBatch(data,now);
    if(!batch)return false;
    if(this.room&&batch.room!==this.room){
      this.cancelDraft();this.pending?.abort();this.pending=null;
      this.voicePending?.abort();this.voicePending=null;
      this.generation++;this.list=[];this.seen.clear();this.cursor=null;
    }
    this.room=batch.room;
    if(batch.cursor===this.cursor)return false;
    this.cursor=batch.cursor;
    for(const [id,at] of this.seen)if(at<now-MAX_EVENT_AGE)this.seen.delete(id);
    const appended:LiveComment[]=[];
    for(const e of batch.events){
      if(this.seen.has(e.id)||this.seen.size>=1024)continue;
      this.seen.set(e.id,e.at);appended.push(e);
    }
    this.list=[...appended.reverse(),...this.list].filter(e=>e.at>=now-MAX_EVENT_AGE).slice(0,MAX_FEED);
    if(this.draft&&!this.list.some(e=>e.id===this.draft?.eventId))this.cancelDraft();
    return appended.length>0;
  }
  preview(id:string,locale:LiveLocale):LiveDraft|null{
    this.cancelDraft();
    if(!this.active||!this.room||this.pending)return null;
    const now=this.clock(),key=this.room+'|'+id;
    for(const [k,at] of this.consumed)if(now-at>MAX_EVENT_AGE*2)this.consumed.delete(k);
    if(this.consumed.has(key))return null;
    const item=this.list.find(e=>e.id===id&&e.at>=now-MAX_EVENT_AGE);
    if(!item)return null;
    const kind=responseKind(item);
    const token=typeof globalThis.crypto?.randomUUID==='function'?globalThis.crypto.randomUUID():String(++this.version);
    const body=approvedLivePreset(locale,kind);
    if(!body)return null;
    this.draft=Object.freeze({token,room:this.room,eventId:item.id,body,presetBody:body,kind,expires:this.clock()+DRAFT_TTL,
      fixedBoundary:kind==='boundary'&&(command.test(item.text)||/https?:|www\.|@|二维码|微信|카카오톡/iu.test(item.text))});
    return this.draft;
  }
  editReply(curr:LiveDraft,body:string):LiveDraft|null{
    if(!this.active||this.draft!==curr||curr.fixedBoundary||this.pending||typeof body!=='string')return null;
    // Retain the exact small draft, including invalid length, so confirmation never sees truncated text.
    if(body.length>4*LIVE_REPLY_MAX)return null;
    this.draft=Object.freeze({...curr,body});
    return this.draft;
  }
  async confirm(draft:LiveDraft,voiceEnabled=false):Promise<LiveReceipt>{
    if(!this.active||draft!==this.draft||!isSafeLiveReply(draft.body)||this.pending||this.clock()>draft.expires||draft.room!==this.room||
       !this.list.some(e=>e.id===draft.eventId&&e.at>=this.clock()-MAX_EVENT_AGE))return 'rejected';
    if(!this.bridge)return 'offline';
    if(this.clock()<this.until)return 'throttled';
    // Consume before starting. Failure never retries, arms another action, or falls back to an Orca message.
    this.draft=null;this.until=this.clock()+COOLDOWN;
    this.consumed.set(draft.room+'|'+draft.eventId,this.clock());
    const c=new AbortController();this.pending=c;const gen=this.generation;
    let result:LiveReceipt;
    try{result=await this.bridge.commit({room:draft.room,eventId:draft.eventId,body:draft.body,token:draft.token},c.signal);}
    catch{result='rejected';}
    finally{if(this.pending===c)this.pending=null;}
    if(!this.active||this.generation!==gen||c.signal.aborted)return 'cancelled';
    if(this.bridge.mode==='fixture'&&(result==='sent'||result==='preview-only'))return 'preview-only';
    if(result==='sent'&&voiceEnabled&&this.voice&&draft.body===draft.presetBody){
      this.voicePending?.abort();
      const play=new AbortController();this.voicePending=play;
      // No queue: only this acknowledged canned line may play. Errors keep the text result.
      void this.voice.playApproved(draft.body,play.signal).catch(()=>false).finally(()=>{
        if(this.voicePending===play)this.voicePending=null;
      });
    }
    return result;
  }
}
