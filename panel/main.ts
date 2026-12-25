import {deliveryMediaCueChanged} from '../shared/delivery-preview.ts';
import {readPrivateArtifactMedia,type ArtifactMediaReader} from '../shared/artifact-media-client.ts';
import {captureLayoutFields,captureLayoutToken,monitorSelectedOffice,type CaptureOfficeLayout} from '../shared/capture-office-layout.ts';
import {DEFAULT_PHOTO_LAYOUT} from '../shared/photo-layout-contract.ts';
import {officeThemeWithLayout,photoOfficeFloorPlan,withInventoryFloor} from '../shared/office-floor-plan.ts';
import {OwnerVisitControl} from './owner-visit-control.ts';
import {GuestControl} from './guest-control.ts';
import {ShowcaseControl} from '../shared/showcase-control.ts';
import {photoMediaEditor} from '../shared/photo-media-editor.ts';
import {PrivateStudioAlbum} from '../shared/private-studio-album.ts';
import {publicPhotoMedia} from '../shared/photo-media.ts';
import {RhythmPractice} from '../shared/rhythm-practice.ts';
import {moviePosterEditor} from '../shared/movie-poster-editor.ts';
import type {AdvisorPublicVisual} from '../shared/advisor-gesture-policy.ts';
import {AnonymousOfficeHelpers} from '../shared/live-office-helpers.ts';
import type {OperatorReaction,OwnerReactionPulse} from '../shared/local-reaction-policy.ts';
import {liveOwnerControls} from '../shared/live-owner-controls.ts';
import {LiveOwnerPublisher,projectLiveOwner} from '../shared/live-owner-pose.ts';
import {OWNER_SOFA_SLOT,OwnerSofaPreference,ownerSofaFoot} from '../shared/owner-sofa-rest.ts';
import {bindOwnerIdleRoam,ownerIdleObstacles,ownerIdleRoute,ownerIdleSegmentClear} from '../shared/owner-idle-roam.ts';
import {OWNER_SOFA_COPY} from '../shared/i18n-owner-sofa.ts';
import {LiveCaptureMenu} from '../shared/live-capture-menu.ts';
import {QqMusicPanelPoll} from '../shared/qq-music.ts';
import {OfficeLiveConsole} from '../shared/live-office-console.ts';
import {OfficeLiveSceneOverlay} from '../shared/live-office-scene.ts';
import {LiveRoomControl,liveOfficeCoworkerIds,projectOfficeForLive} from '../shared/live-office-model.ts';
import {DeliverablesView} from '../shared/deliverables-view.ts';
import { HolidayMenu, currentHoliday, christmasPreviewSelected } from '../shared/holiday-menu.ts';
import {OfficeMenu} from '../shared/office-menu.ts';
import { OfficeMapAccess, requestOfficeFacility, requestOfficeSeat } from '../shared/office-access.ts';
import { petalFacilityAt,handlePetalFacilityTap } from '../shared/petal-recreation.ts';
import { awardDeskKeepsakes, type DeskKeepsake } from '../src/desk-keepsakes.ts';
import { diffSnapshots } from '../src/events.ts';
import '../src/protocol.ts';
import { scrubAll } from '../src/redact.ts';
import { formatTimeHms } from '../src/timeline.ts';
import {
  type AtmosphereMode,
  type BossRaidMode,
  type BossRaidStats,
  type BotRpgProfile,
  type BotWorldStatePayload,
  type BroadcastChromaKey,
  type CharacterId,
  type CreatorAssetsState,
  type DeskPropId,
  type GitRangeDays,
  type GitRepoSummary,
  type GitTheaterReel,
  type LanguageSetting,
  type PetToyKind,
  type RecordRaidOutcomeInput,
  type RpgXpAction,
  type SoundMode,
  type StuckAlert,
  type TeamZone,
  type ThemeId,
  type UiLocale,
  type ViewMode,
  type WeatherMode,
  type WorldSnapshot,
  type ZoneColor,
  DEFAULT_ALLOW_QUICK_SEND,
  createEmptySnapshot,
  isSafeKey,
} from '../src/types.ts';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import {
  BossRaidEngine,
  type BossRaidStepInput,
  applyRaidOutcomeToStats,
  createEmptyBossRaidStats,
  formatCountdownMmSs,
  renderBossRaidModal,
  resolveRaidSuppressionReason,
  sanitizeBossRaidStats,
} from '../shared/boss-raid.ts';
import {
  renderBotDetail,
  renderBotQuickPills,
  renderEventTimelineList,
} from '../shared/bot-detail-view.ts';
import { BroadcastBarController } from '../shared/broadcast-bar.ts';
import {
  CAMERA_ZOOM_STEP,
  pickNextFocusBotId,
  resolveFollowTargetBotId,
} from '../shared/camera.ts';
import { buildCollabNetwork } from '../shared/collab-network.ts';
import {
  type CreatorStudioTab,
  buildCreatorPackFromState,
  createEmptyCreatorAssetsState,
  creatorModalRenderKey,
  downloadCreatorPack,
  parseAndValidateCreatorPack,
  renderCreatorStudioModal,
  resolveImportedPackAvatars,
  sanitizeUploadedImage,
  validateCustomAssetDataUrl,
} from '../shared/creator-studio.ts';
import { type DemoOfficeSession, createDemoOfficeSession } from '../shared/demo-office.ts';
import { clearChildren, copyTextToClipboard, el } from '../shared/dom.ts';
import {
  STATUS_FILTER_PRESETS,
  type StatusFilterPreset,
  countFilterPresets,
  filterBotIds,
  getBotRedactedAlias,
  isFilterActive,
  orderedSnapshotBotIds,
} from '../shared/filter.ts';
import {
  GitTheaterEngine,
  createDemoGitTheaterReel,
  renderGitTheaterModal,
  updateTheaterStageHud,
} from '../shared/git-theater.ts';
import { effectiveLocale, getHostLocale, nextLanguageSetting, resolveUiLocale, tStrings } from '../shared/i18n.ts';
import { setButtonContent, svgIcon } from '../shared/icons.ts';
import { MilestoneTracker, MotionDirector, ReplayController } from '../shared/motion.ts';
import { computeOfficeBadges } from '../shared/office-badges.ts';
import {
  buildOfficeReport,
  formatReportMarkdown,
  formatStandupMarkdown,
  renderOfficeReportModal,
} from '../shared/office-report.ts';
import { computeStuckAlerts, stuckAlertByBotMap } from '../shared/watchdog.ts';
import { OwnerAvatarController, type OwnerInteractionAction } from '../shared/owner-avatar.ts';
import { PetTerrariumRenderer } from '../shared/pet-terrarium.ts';
import { capturePhotoCard } from '../shared/photo-card.ts';
import {
  QuickSendBar,
  localizeDeliveryErrorReason,
  resolveItemReplyResponseOutcome,
  resolveQuickSendResponseOutcome,
} from '../shared/quick-send.ts';
import {
  mapKeyToShortcutAction,
  nextAtmosphereMode,
  nextSoundMode,
  nextThemeId,
  nextWeatherMode,
  renderShortcutsModal,
  shouldIgnoreShortcutEvent,
} from '../shared/shortcuts.ts';
import { SoundscapeEngine } from '../shared/soundscape.ts';
import { bindStudioSoundscape } from '../shared/studio-soundscape.ts';
import { StageRenderer, resolveAtmospherePhase } from '../shared/stage-renderer.ts';
import { TimelapseController } from '../shared/timelapse.ts';
import {
  createToolbarChrome,
  syncToolbarChrome,
  watchDocumentVisibility,
} from '../shared/toolbar-chrome.ts';
import { attachTooltips, setTooltip } from '../shared/tooltip.ts';
import { reportUiError } from '../shared/ui-error.ts';
import { resolveWeatherKind } from '../shared/weather.ts';
import {
  cloneStarterTeamZones,
  createNextZonePlacement,
  renderZonesModal,
  zonesModalRenderKey,
} from '../shared/zones.ts';

type PanelTab = 'detail' | 'timeline';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing #app container');
}

const initialLocale = resolveUiLocale(getHostLocale());
const initialStrings = tStrings(initialLocale);

const state: {
  payload: BotWorldStatePayload;
  selectedBotId: string | null;
  hoveredBotId: string | null;
  activeTab: PanelTab;
  shortcutsOpen: boolean;
  reportOpen: boolean;
  zonesOpen: boolean;
  creatorOpen: boolean;
  raidOpen: boolean;
  theaterOpen: boolean;
  creatorTab: CreatorStudioTab;
  creatorTargetBotId: string | null;
  creatorStatusMessage: string | null;
  creatorStatusIsError: boolean;
  broadcastChromaKey: BroadcastChromaKey;
  lastNonBroadcastViewMode: 'office' | 'pet';
  reportCopied: boolean;
  standupCopied: boolean;
  selectionCleared: boolean;
  filterPreset: StatusFilterPreset;
  searchQuery: string;
  showCollabNetwork: boolean;
  zones: TeamZone[];
  showZones: boolean;
} = {
  payload: {
    snapshot: createEmptySnapshot(),
    events: [],
    keyframes: [],
    activeTheme: 'startup_office',
    atmosphereMode: 'auto',
    weatherMode: 'auto',
    soundMode: 'off',
    viewMode: 'office',
    allowQuickSend: DEFAULT_ALLOW_QUICK_SEND,
    redactMode: false,
    botAppearances: {},
    rpgProfiles: {},
    pollIntervalSec: 5,
    locale: initialLocale,
    languageSetting: 'auto',
    weeklyTrend: [],
  },
  selectedBotId: null,
  hoveredBotId: null,
  activeTab: 'detail',
  shortcutsOpen: false,
  reportOpen: false,
  zonesOpen: false,
  creatorOpen: false,
  raidOpen: false,
  theaterOpen: false,
  creatorTab: 'avatars',
  creatorTargetBotId: null,
  creatorStatusMessage: null,
  creatorStatusIsError: false,
  broadcastChromaKey: 'green',
  lastNonBroadcastViewMode: 'office',
  reportCopied: false,
  standupCopied: false,
  selectionCleared: false,
  filterPreset: 'all',
  searchQuery: '',
  showCollabNetwork: false,
  zones: [],
  showZones: true,
};

const liveMotion = new MotionDirector();
const replay = new ReplayController();
const timelapse = new TimelapseController();
const soundscape = new SoundscapeEngine();
const liveMilestones = new MilestoneTracker();
const demoMilestones = new MilestoneTracker();
const liveRaidEngine = new BossRaidEngine();
const demoRaidEngine = new BossRaidEngine();
let liveRaidStats: BossRaidStats = createEmptyBossRaidStats();
let demoRaidStats: BossRaidStats = createEmptyBossRaidStats();
let raidTimerId: number | null = null;
const theaterEngine = new GitTheaterEngine();
let theaterLoading = false;
let theaterRepos: GitRepoSummary[] = [];
let theaterSelectedRepoId = 'demo';
let theaterRangeDays: GitRangeDays = 14;
let theaterError: string | null = null;
let theaterRafId: number | null = null;
let lastTheaterTickMs = 0;
theaterEngine.onCommit((ev) => {
  soundscape.playCue(
    ev.commit.isMilestone ? 'theater_milestone' : 'theater_commit',
    { suppressed: isPetMode() || isBroadcastMode() }
  );
});
const ownerAvatar = new OwnerAvatarController();
const ownerSofaPreference=new OwnerSofaPreference(resting=>orca.plugin.request('botWorld.setOwnerSofaRest',{resting}));
const studioSoundscape=bindStudioSoundscape(soundscape,()=>({
  theme: state.payload.activeTheme,
  replay: replay.isReplay,
  live: !isPetMode() && !isBroadcastMode() && !timelapse.active && !theaterEngine.isActive(),
  userFoot: ownerAvatar.roaming ? [ownerAvatar.x * 1376,ownerAvatar.y * 768] : undefined,
  owner: ownerAvatar.recreation,
  bot: liveMotion.officeBreak,
}));
const prevBotLevels = new Map<string, number>();
let ownerRoamRafId: number | null = null;
let lastOwnerRoamMs = 0;
let prevLiveSnapshot: WorldSnapshot = createEmptySnapshot();
let livePayload: BotWorldStatePayload = state.payload;
let reportCopiedTimer: number | null = null;
let standupCopiedTimer: number | null = null;
let copiedReplyTimer: number | null = null;
let followNoticeTimer: number | null = null;
let followNoticeActive = false;
let stageToastTimer: number | null = null;
let timelapseTimerId: number | null = null;
let lastTimelapseTickMs = 0;

let demoSession: DemoOfficeSession | null = null;
let demoTimerId: number | null = null;
let demoThemeId: ThemeId = 'startup_office';
let demoAtmosphereMode: AtmosphereMode = 'auto';
let demoWeatherMode: WeatherMode = 'auto';
let demoSoundMode: SoundMode = 'off';
let demoViewMode: ViewMode = 'office';
let demoRedactMode = false;
let demoLanguageSetting: LanguageSetting = 'auto';
let demoAppearances: Record<string, CharacterId> = {};
let demoZones: TeamZone[] = [];
let demoShowZones = true;
let liveCreatorAssets: CreatorAssetsState = createEmptyCreatorAssetsState();
let demoCreatorAssets: CreatorAssetsState = createEmptyCreatorAssetsState();
let lastCreatorFetchedAtMs = -1;
let creatorAssetsFetching = false;
let quickSending = false;
let replyingItemKey: string | null = null;
let copiedReplyText: string | null = null;
const needsYouDrafts = new Map<string, string>();
function setNeedsYouDraft(itemKey: string, value: string): void {
  if (value.length === 0) {
    needsYouDrafts.delete(itemKey);
    return;
  }
  if (!needsYouDrafts.has(itemKey) && needsYouDrafts.size >= 128) {
    const oldest = needsYouDrafts.keys().next().value;
    if (oldest !== undefined) needsYouDrafts.delete(oldest);
  }
  needsYouDrafts.set(itemKey, value);
}
const demoReplyTimers = new Set<number>();
const tooltipController = attachTooltips(root);

function isDemoMode(): boolean {
  return demoSession !== null;
}

function currentLocale(): UiLocale {
  const setting = isDemoMode() ? demoLanguageSetting : state.payload.languageSetting;
  return effectiveLocale(setting, getHostLocale());
}

// Build static shell DOM safely
const uiClientId = `panel-${Math.random().toString(36).slice(2, 10)}`;
let lastReportedUiActive: boolean | null = null;
function reportUiActive(active: boolean): void {
  if (lastReportedUiActive === active) return;
  lastReportedUiActive = active;
  if (typeof orca === 'undefined' || !orca.plugin?.request) return;
  void orca.plugin.request('botWorld.setUiActive', { active, clientId: uiClientId }).catch(() => {});
}

function rhythmAvailable(){
  return !liveScene.dialog.open&&!isBroadcastMode()&&!isDemoMode()&&!isPetMode()&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive()&&!state.payload.redactMode;
}
const rhythmPractice=new RhythmPractice({
  allowed:rhythmAvailable,
  // Optional procedural sound is disabled while the separate capture is
  // enabled or unknown. This readonly request has no effect on the player.
  canSound:async()=>{const status=await orca.plugin.request('botWorld.captureOutputStatus');return status.phase==='stopped'&&!status.error;},
  onVisible:open=>{if(open)ownerAvatar.clearKeys();ownerIdleRoam.sync();},
});
function syncRhythmAvailability(){
  toolbarChrome.rhythmBtn.hidden=!rhythmAvailable();rhythmPractice.sync();
}

const toolbarChrome = createToolbarChrome('panel', initialLocale, {
  onSelectTheme: (themeId) => void switchTheme(themeId).catch(() => {}),
  onToggleViewMode: () => void toggleViewMode().catch(() => {}),
  onToggleRoam: () => void toggleRoamMode().catch(() => {}),
  onToggleBroadcast: () => void toggleBroadcastMode().catch(() => {}),
  onLiveScene: () => {
    liveConsole.close();syncReactionOperator();
    captureMenu.toggle(currentLocale(),toolbarChrome.liveSceneBtn);
  },
  onCycleAtmosphere: () => void cycleAtmosphere().catch(() => {}),
  onCycleWeather: () => void cycleWeather().catch(() => {}),
  onCycleSound: () => void cycleSound(true).catch(() => {}),
  onFocusSpotlight: () => cycleFocusSpotlight(),
  onToggleCollab: () => {
    state.showCollabNetwork = !state.showCollabNetwork;
    renderUi();
  },
  onToggleZones: () => toggleZonesModal(),
  onToggleCreatorStudio: () => toggleCreatorStudioModal(),
  onTakePhoto: () => void triggerPhotoCardSnapshot().catch(() => {}),
  onToggleReport: () => toggleReportModal(),
  onToggleRaid: () => toggleRaidModal(),
  onToggleTheater: () => toggleTheaterModal(),
  onOpenRhythm: (anchor,event) => rhythmPractice.open(currentLocale(),anchor,event),
  onToggleRedact: () => void toggleRedact().catch(() => {}),
  onToggleLanguage: () => void toggleLanguage().catch((err) => reportUiError('panel', 'toggleLanguage', err)),
  onToggleDemo: () => {
    if (isDemoMode()) {
      exitDemoMode();
    } else {
      enterDemoMode();
    }
  },
  onToggleHelp: () => {
    state.shortcutsOpen = !state.shortcutsOpen;
    if (state.shortcutsOpen) {
      ownerAvatar.clearKeys();
      state.reportOpen = false;
      state.zonesOpen = false;
      state.creatorOpen = false;
      state.raidOpen = false;
      state.theaterOpen = false;
      renderReportModal();
      renderZonesManager();
      renderCreatorStudio();
      renderRaidModal();
      renderTheaterModal();
    }
    renderShortcutsHelp();
    syncChromeLocale(currentLocale());
  },
  onRefresh: () => void triggerRefresh().catch(() => {}),
});
const toolbar = toolbarChrome.root;
const refreshBtn = toolbarChrome.refreshBtn;
let companionFestivePaused=false;
const captureOwnerPublisher=new LiveOwnerPublisher(pose=>orca.plugin.request('botWorld.captureOwnerPose',{theme:panelPresentedTheme(),pose}));
function panelPresentedTheme(){return captureOwnerPublisher.active&&state.payload.captureOfficeLayout?state.payload.captureOfficeLayout.theme:state.payload.activeTheme;}
function currentLiveOwner(){
  return projectLiveOwner(ownerAvatar,officeMenu.life,panelPresentedTheme(),
    !isDemoMode()&&!replay.isReplay&&!isPetMode()&&!theaterEngine.isActive());
}
let nextLiveOwnerSample=0,nextOwnerManualActivity=0;
function signalOwnerManualActivity(){
  const now=performance.now();if(!captureOwnerPublisher.active||now<nextOwnerManualActivity)return;
  nextOwnerManualActivity=now+300;void orca.plugin.request('botWorld.captureOwnerActivity',{}).catch(()=>{});
}
function sampleLiveOwner(force=false){
  if(!force&&performance.now()<nextLiveOwnerSample)return;
  nextLiveOwnerSample=performance.now()+125;
  if(state.payload.roomVirtualOwnerActive&&captureOwnerPublisher.active)return;
  const pose=currentLiveOwner();
  if(captureOwnerPublisher.active||!state.payload.captureOfficeLayout)liveScene.setOwnerPose(pose);
  captureOwnerPublisher.sample(pose);
}
const liveOwnerInput=liveOwnerControls({
  allowed:()=>!isDemoMode()&&!replay.isReplay&&!isPetMode()&&!theaterEngine.isActive(),
  theme:()=>{const layout=captureOwnerPublisher.active?state.payload.captureOfficeLayout:null;return officeThemeWithLayout(getThemeConfig(panelPresentedTheme(),currentLocale()),layout?withInventoryFloor(photoOfficeFloorPlan(layout.photoLayout??DEFAULT_PHOTO_LAYOUT,layout.officeFixtures,layout.displayInventory),layout.displayInventory):null);},
  snapshot:()=>currentDisplayedSnapshot(),owner:ownerAvatar,motion:liveMotion,
  update:()=>{syncOwnerRoamLoop();sampleLiveOwner(true);},
  openSofa:()=>officeMap.openSofa(),sofaBusy:()=>ownerSofaPreference.saving,
  endSofa:()=>void ownerSofaPreference.set(false).then(()=>renderUi()),
});
const captureMenu=new LiveCaptureMenu({
  status:async()=>{
    const status=await orca.plugin.request('botWorld.captureOutputStatus');
    captureOwnerPublisher.setActive(status.phase==='ready'&&status.canManage===true);sampleLiveOwner(true);
    return status;
  },
  visual:input=>orca.plugin.request('botWorld.captureVisual',input),
  setResolution:resolution=>orca.plugin.request('botWorld.setCaptureResolution',{resolution}),
  ownerLink:()=>orca.plugin.request('botWorld.captureOutputLink'),
  adopt:async(_replaceOffice=false,matchSavedOffice=false)=>{
    const result=await orca.plugin.request('botWorld.captureOutputAdopt',{confirm:true,...(matchSavedOffice?{matchSavedOffice:true as const}:{})});
    captureOwnerPublisher.setActive(result.phase==='ready'&&result.canManage===true);sampleLiveOwner(true);
    return result;
  },
  importLink:async url=>{
    const result=await orca.plugin.request('botWorld.captureOutputImportLink',{confirm:true,url});
    captureOwnerPublisher.setActive(false);return result;
  },
  resetLink:async()=>{
    const result=await orca.plugin.request('botWorld.captureOutputResetLink',{confirm:true});
    if(result.phase!=='ready')captureOwnerPublisher.setActive(false);return result;
  },
  start:async (rehearsal,createNew)=>{
    const result=await orca.plugin.request('botWorld.captureOutputStart',{rehearsal,...(createNew===true?{createNew:true as const}:{})});
    captureOwnerPublisher.setActive(result.phase==='ready'&&(!!result.url||result.canManage===true));sampleLiveOwner(true);
    return result;
  },
  stop:async()=>{
    const result=await orca.plugin.request('botWorld.captureOutputStop');
    if(result.phase!=='ready'||result.canManage===false)captureOwnerPublisher.setActive(false);
    return result;
  },
},(locale,anchor)=>liveConsole.open(locale,anchor,false),open=>liveScene.setCaptureMenuOpen(open),
input=>orca.plugin.request('botWorld.localRoomReaction',input),paintOperatorReaction,()=>quickSendBar.root,{
  input:()=>({snapshot:state.payload.snapshot,botId:quickSendBar.targetBotId,allowed:liveScene.dialog.open&&
    !isDemoMode()&&!isPetMode()&&!isBroadcastMode()&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive()&&!state.payload.redactMode}),
  speak:cue=>liveScene.setPrivateBotSpeech(cue),
  open:(botId,chatId)=>void focusTerminal('orca_session_id:'+chatId,botId),
},{
  request:input=>orca.plugin.request('botWorld.ownerVoice',input),
  auto:input=>orca.plugin.request('botWorld.autoOwnerVoice',input),
  secrets:{feature:async()=>orca.host.has('secrets.protection')&&(await orca.host.call('secrets.protection')).status==='os-keyring',
    write:(key,value)=>orca.secrets.set(key,value),remove:key=>orca.secrets.delete(key),
    invalidate:()=>orca.plugin.request('botWorld.ownerVoice',{op:'cancel'})},
});
const liveHelperAliases=new AnonymousOfficeHelpers();
function showcaseVisible(){
  return !isDemoMode()&&!isPetMode()&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive()&&
    !companionFestivePaused&&!state.payload.redactMode&&state.payload.activeTheme==='startup_office';
}
function currentOwnerVisit(){
  return showcaseVisible()&&state.payload.showOwnerVisits!==false?state.payload.ownerVisit:undefined;
}
const ownerVisitControl=new OwnerVisitControl(toolbarChrome.liveSceneBtn,()=>({
  locale:currentLocale(),visible:showcaseVisible(),enabled:livePayload.showOwnerVisits!==false,
}),enabled=>orca.plugin.request('botWorld.setOwnerVisits',{enabled}),captureMenu.optionalFeatureRoot);
function currentShowcase(){
  return showcaseVisible()&&state.payload.showDeliveryShowcase===true?state.payload.deliveryShowcase:undefined;
}
const showcaseControl=new ShowcaseControl(toolbarChrome.liveSceneBtn,()=>({
  locale:currentLocale(),visible:showcaseVisible(),enabled:state.payload.showDeliveryShowcase===true,
  hasCards:!!state.payload.deliveryShowcase?.length,
}),enabled=>orca.plugin.request('botWorld.setDeliveryShowcase',{enabled}),captureMenu.optionalFeatureRoot);
let panelLayoutSource:CaptureOfficeLayout|undefined,panelLayoutTheme:ThemeId|undefined,panelLayoutMemo:CaptureOfficeLayout|undefined;
function panelOwnedOfficeLayout(){
  const source=state.payload.captureOfficeLayout,theme=state.payload.activeTheme;
  if(source!==panelLayoutSource||theme!==panelLayoutTheme){
    panelLayoutSource=source;panelLayoutTheme=theme;panelLayoutMemo=monitorSelectedOffice(source,theme);
  }
  return panelLayoutMemo;
}
function anonymousRoomPaint(){
  return !state.payload.redactMode&&!isDemoMode()&&!replay.isReplay&&activeViewMode()==='office'&&panelOwnedOfficeLayout()&&state.payload.snapshot.runtime.connected?
    {showRoomGuests:true,liveGuests:livePayload.roomAnonymousGuests,viewerWelcome:livePayload.roomViewerWelcome,roomPublishedAnswer:livePayload.roomPublishedAnswer,liveTransfers:livePayload.liveTransfers,
    publicDialogueLog:state.payload.publicDialogues?.map(d=>({slot:state.payload.snapshot.botOrder.indexOf(d.botId),at:d.at,text:d.text})).filter(d=>d.slot>=0&&d.slot<20)}:{};
}
function monitorOfficeScene(){
  const layout=state.payload.captureOfficeLayout;
  return projectOfficeForLive(state.payload.snapshot,{
    theme:layout?.theme??state.payload.activeTheme,atmosphere:layout?.atmosphere??state.payload.atmosphereMode,weather:layout?.weather??state.payload.weatherMode??'auto',appearances:state.payload.botAppearances,
    showBotLevels:state.payload.showBotLevels,showOfficeRegionLabels:state.payload.showOfficeRegionLabels,rpgProfiles:state.payload.rpgProfiles,deskKeepsakes:state.payload.deskKeepsakes,reactionFeedback:state.payload.reactionFeedback,
    ...captureLayoutFields(layout),tokenBoard:captureLayoutToken(layout,state.payload.tokenBoard),versionBoard:state.payload.versionBoard,
    showMovieBillboards:state.payload.showMovieBillboards,approvedMoviePosters:state.payload.approvedMoviePosters,
    photoStudio:state.payload.photoStudio,photoAlbum:privateAlbumView(),photoMedia:!state.payload.redactMode&&state.payload.photoMedia?publicPhotoMedia(state.payload.photoMedia):undefined,
    deliveryShowcase:state.payload.showDeliveryShowcase===true&&!state.payload.redactMode&&!companionFestivePaused?state.payload.deliveryShowcase:undefined,festivePaused:companionFestivePaused,ownerSofaRest:ownerSofaPreference.active&&!isDemoMode(),owner:captureOwnerPublisher.active||!layout?currentLiveOwner():undefined
  },liveHelperAliases);
}
const privateAlbum=new PrivateStudioAlbum(id=>orca.plugin.request('botWorld.photoAlbumFrame',{id}),()=>{renderUi();if(liveScene.dialog.open)liveScene.refresh();},()=>!document.hidden&&!state.payload.redactMode&&!isDemoMode()&&!isPetMode()&&!isBroadcastMode()&&!replay.isReplay&&panelPresentedTheme()==='startup_office'&&!companionFestivePaused);
function privateAlbumView(){return privateAlbum.observe(state.payload.photoAlbum);}
document.addEventListener('visibilitychange',()=>{if(document.hidden)privateAlbum.clear();});
const readArtifactMedia:ArtifactMediaReader=(ref,signal)=>readPrivateArtifactMedia(ref,(id,part)=>orca.plugin.request('botWorld.deliveryMediaPart',{id,part}),signal);
const readOperatorArtifactMedia:ArtifactMediaReader=(ref,signal)=>readPrivateArtifactMedia(ref,(id,part)=>orca.plugin.request('botWorld.deliveryMediaPart',{id,part}),signal,2);
const liveScene=new OfficeLiveSceneOverlay(async()=>{
 const live=await orca.plugin.request('botWorld.liveOfficeScene');
 const scene=live.scene.photoAlbum?{...live.scene,photoAlbum:privateAlbum.observe(live.scene.photoAlbum)}:live.scene;
 return {...live,scene:state.payload.captureOfficeLayout?scene:{...scene,owner:currentLiveOwner()??scene.owner},locale:currentLocale(),privateBotIds:liveOfficeCoworkerIds(state.payload.snapshot)};
},document.body,{artifactMediaReader:readOperatorArtifactMedia,toolbar,closeMenu:()=>captureMenu.close(),initialScene:monitorOfficeScene,visible:visible=>{if(!visible)captureMenu.reactions?.setOperator(false);if(!visible)queueMicrotask(()=>{if(!liveScene.dialog.open&&!document.hidden)renderer.renderNow();});queueMicrotask(syncReactionOperator);queueMicrotask(syncRhythmAvailability);},operator:liveOwnerInput});
const guestControl=new GuestControl(toolbarChrome.liveSceneBtn,()=>({
  locale:currentLocale(),visible:showcaseVisible(),
  enabled:livePayload.showLiveGuests===true,anonymous:livePayload.showAnonymousLiveGuests===true,capacity:livePayload.liveGuestCapacity,
  confirmed:captureMenu.reactions?.isLiveArmed===true,
}),cmd=>orca.plugin.request('botWorld.setLiveGuests',cmd),()=>{
  if(!captureMenu.isOpen)captureMenu.toggle(currentLocale(),toolbarChrome.liveSceneBtn);
  captureMenu.reactions?.revealAutomaticConfirmation();
},captureMenu.featureRoot);
captureMenu.attachConfiguration(toolbarChrome.liveSceneBtn,()=>{
  liveConsole.close();liveScene.toggle(currentLocale(),toolbarChrome.liveSceneBtn);syncReactionOperator();
},()=>({guests:livePayload.showLiveGuests===true||livePayload.showAnonymousLiveGuests===true,showcase:state.payload.showDeliveryShowcase===true,confirmed:captureMenu.reactions?.isLiveArmed===true,background:livePayload.roomBackgroundActive===true,backgroundPaused:livePayload.roomBackgroundPaused===true,backgroundVoice:livePayload.roomBackgroundVoice,backgroundVoiceConfigured:livePayload.roomBackgroundVoiceConfigured===true}));
function syncReactionOperator(){
  showcaseControl.sync();guestControl.sync();ownerVisitControl.sync();
  captureMenu.setLiveStatusContext(liveScene.dialog.open);
  captureMenu.reactions?.setLiveView(liveScene.dialog.open);
  const visible=!document.hidden&&!isDemoMode()&&!isPetMode()&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive()&&!companionFestivePaused&&!state.payload.redactMode&&state.payload.activeTheme==='startup_office';
  // Remembered voice may restore in a visible, unfocused private live pane.
  // Manual controls still need focus, and the worker still requires capture ownership.
  captureMenu.reactions?.setAutomaticView(visible&&liveScene.dialog.open);
  captureMenu.reactions?.setOperator(visible&&(document.hasFocus()||captureMenu.reactions?.keepOnBlur===true));
}
function paintOperatorReaction(cue:OperatorReaction|null,pulse:OwnerReactionPulse|null,advisor:AdvisorPublicVisual|null){
  queueMicrotask(()=>guestControl.sync());
  renderer.setOperatorReaction(liveScene.dialog.open?null:cue,liveScene.dialog.open?null:pulse);
  liveScene.setOperatorReaction(liveScene.dialog.open?cue:null,liveScene.dialog.open?pulse:null);
  liveScene.setOperatorAdvisor(liveScene.dialog.open?advisor:null);
}
let lastOperatorHeartbeat=0;
const liveOwnerObserver=setInterval(()=>{
  if(captureOwnerPublisher.active&&Date.now()-lastOperatorHeartbeat>=5000){
    lastOperatorHeartbeat=Date.now();
    void orca.plugin.request('botWorld.captureOperatorHeartbeat').catch(()=>undefined);
  }
  if(!document.hidden&&(liveScene.dialog.open||captureOwnerPublisher.active))sampleLiveOwner();
},160);
const liveConsole=new OfficeLiveConsole(document.body,new LiveRoomControl(),{
  companion:async()=>{
    const result=await orca.plugin.request('botWorld.companionPreview');
    if(result?.takeover)companionFestivePaused=true;
    else if(result?.status==='ready'||result?.status==='empty')companionFestivePaused=false;
    if(result?.takeover)renderUi();
    return result;
  },
  manual:input=>orca.plugin.request('botWorld.companionTestAction',input),
  credentials:{
    feature:async()=>orca.host.has('secrets.protection')&&
      (await orca.host.call('secrets.protection')).status==='os-keyring',
    write:(key,value)=>orca.secrets.set(key,value),
    remove:key=>orca.secrets.delete(key),
    invalidate:()=>orca.plugin.request('botWorld.refreshLocalCompanion'),
  },
  rehearsalVisual:captureMenu.visualTools,
  onRehearsalCue:(kind)=>void orca.plugin.request('botWorld.captureRehearsalCue',{kind}).catch(()=>{}),
});


const boardHintText = el('span', null, initialStrings.boardHint);
const boardHint = el('div', { className: 'bw-hint-banner' }, boardHintText);

const canvasEl = el('canvas', { className: 'bw-stage-canvas' }) as HTMLCanvasElement;
const petCanvasEl = el('canvas', { className: 'bw-stage-canvas bw-hidden' }) as HTMLCanvasElement;
const stageOverlayNote = el('div', { className: 'bw-stage-overlay-note' }, initialStrings.live);
const stageToast = el('div', { className: 'bw-stage-toast bw-hidden' });
const raidHudBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-raid-hud bw-hidden',
    tooltip: initialStrings.raidHudClickTip,
    tooltipKbd: 'X',
    ariaLabel: initialStrings.raidHudClickTip,
    onClick: () => toggleRaidModal(),
  },
  initialStrings.raidHudCalm
) as HTMLButtonElement;
const petCoffeeBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-pet-action-btn',
    tooltip: initialStrings.petActionCoffeeTitle,
    onClick: () => handleDropPetToy('coffee'),
  },
  svgIcon('coffee', 12),
  el('span', { className: 'bw-btn-label' }, initialStrings.petActionCoffee)
) as HTMLButtonElement;
const petBallBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-pet-action-btn',
    tooltip: initialStrings.petActionBallTitle,
    onClick: () => handleDropPetToy('ball'),
  },
  svgIcon('ball', 12),
  el('span', { className: 'bw-btn-label' }, initialStrings.petActionBall)
) as HTMLButtonElement;
const petTreatBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-pet-action-btn',
    tooltip: initialStrings.petActionTreatTitle,
    onClick: () => handleDropPetToy('treat'),
  },
  svgIcon('cookie', 12),
  el('span', { className: 'bw-btn-label' }, initialStrings.petActionTreat)
) as HTMLButtonElement;
const petExitBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-pet-action-btn',
    tooltip: initialStrings.petExitTip,
    tooltipKbd: 'G',
    onClick: () => void toggleViewMode().catch(() => {}),
  },
  svgIcon('building', 12),
  el('span', { className: 'bw-btn-label' }, initialStrings.petExitButton)
) as HTMLButtonElement;
const petActionStrip = el(
  'div',
  { className: 'bw-pet-action-strip bw-hidden' },
  petCoffeeBtn,
  petBallBtn,
  petTreatBtn,
  petExitBtn
);
const broadcastBar = new BroadcastBarController({
  onSelectChroma: (key) => {
    state.broadcastChromaKey = key;
    renderUi();
  },
  onToggleRedact: () => void toggleRedact().catch(() => {}),
  onDropToy: (kind) => handleDropPetToy(kind),
  onExit: () => void exitBroadcastMode().catch(() => {}),
});
const zoomOutBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-hud-btn',
    title: initialStrings.zoomOutTitle,
    ariaLabel: initialStrings.zoomOutTitle,
    onClick: () => renderer.zoomBy(-CAMERA_ZOOM_STEP),
  },
  '−'
);
const zoomResetBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-hud-btn',
    title: initialStrings.zoomResetTitle(100),
    onClick: () => renderer.resetCamera(),
  },
  '100%'
);
const zoomInBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-hud-btn',
    title: initialStrings.zoomInTitle,
    ariaLabel: initialStrings.zoomInTitle,
    onClick: () => renderer.zoomBy(CAMERA_ZOOM_STEP),
  },
  '+'
);
const followHudBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-hud-btn',
    title: initialStrings.followButtonTitle,
    ariaLabel: initialStrings.followButtonTitle,
    onClick: () => toggleFollowCam(),
  },
  '📌'
);
const cameraHud = el(
  'div',
  { className: 'bw-camera-hud bw-camera-hud-compact' },
  zoomOutBtn,
  zoomResetBtn,
  zoomInBtn,
  followHudBtn
);
const roamHudTarget = el('span', { className: 'bw-roam-hud-target' });
const roamHighFiveBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-roam-hud-btn',
    onClick: () => void triggerOwnerProximityInteraction('high_five').catch(() => {}),
  },
  initialStrings.roamHudHighFive
) as HTMLButtonElement;
const roamCoffeeBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-roam-hud-btn',
    onClick: () => void triggerOwnerProximityInteraction('coffee').catch(() => {}),
  },
  initialStrings.roamHudCoffee
) as HTMLButtonElement;
const roamHud = el(
  'div',
  { className: 'bw-roam-hud bw-hidden' },
  roamHudTarget,
  roamHighFiveBtn,
  roamCoffeeBtn
);
const theaterTopHud = el('div', { className: 'bw-theater-top-hud bw-hidden' });
const theaterBottomHud = el('div', { className: 'bw-theater-bottom-hud bw-hidden' });
const stageWrap = el(
  'div',
  { className: 'bw-stage-wrap-panel' },
  canvasEl,
  petCanvasEl,
  stageOverlayNote,
  stageToast,
  raidHudBtn,
  cameraHud,
  roamHud,
  petActionStrip,
  broadcastBar.root,
  theaterTopHud,
  theaterBottomHud
);
stageWrap.addEventListener('pointermove', (ev) => {
  if (!isBroadcastMode()) return;
  const rect = stageWrap.getBoundingClientRect();
  if (ev.clientX - rect.left >= rect.width - 340 && ev.clientY - rect.top <= 96) {
    broadcastBar.revealTemporarily();
  }
});

const quickSendBar = new QuickSendBar({
  locale: initialLocale,
  compact: true,
  onSelectBot: (botId) => {
    state.selectionCleared = false;
    state.selectedBotId = botId;
    state.activeTab = 'detail';
    renderUi();
  },
  onSend: (botId, message) => void handleQuickSend(botId, message).catch(() => {}),
});

const filterChipButtons = new Map<StatusFilterPreset, HTMLButtonElement>();
const filterChipsWrap = el('div', { className: 'bw-filter-chips' });
for (const preset of STATUS_FILTER_PRESETS) {
  const btn = el(
    'button',
    {
      type: 'button',
      className: preset === 'all' ? 'bw-filter-chip bw-filter-chip-active' : 'bw-filter-chip',
      onClick: () => {
        state.filterPreset = preset;
        renderUi();
      },
    },
    `${initialStrings.filterPresetLabels[preset]} (0)`
  ) as HTMLButtonElement;
  filterChipButtons.set(preset, btn);
  filterChipsWrap.appendChild(btn);
}

const searchInput = el('input', {
  type: 'text',
  className: 'bw-search-input',
  placeholder: initialStrings.searchPlaceholder,
  ariaLabel: initialStrings.searchPlaceholder,
  onInput: () => {
    state.searchQuery = searchInput.value;
    renderUi();
  },
}) as HTMLInputElement;

const searchClearBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-btn bw-btn-ghost bw-hidden',
    title: initialStrings.searchClearTitle,
    ariaLabel: initialStrings.searchClearTitle,
    onClick: () => {
      state.searchQuery = '';
      searchInput.value = '';
      renderUi();
    },
  },
  '✕'
) as HTMLButtonElement;

const filterMatchPill = el('span', { className: 'bw-filter-match-pill bw-hidden' }, '0/0');
const filterBar = el(
  'div',
  { className: 'bw-filter-bar bw-filter-bar-compact' },
  filterChipsWrap,
  el('div', { className: 'bw-filter-search-wrap' }, filterMatchPill, searchInput, searchClearBtn)
);

const botStrip = el('div', { className: 'bw-bot-strip' });

const tabDetailBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-btn bw-btn-active',
    onClick: () => {
      state.activeTab = 'detail';
      renderUi();
    },
  },
  initialStrings.tabDetail
);
const tabTimelineBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-btn',
    onClick: () => {
      state.activeTab = 'timeline';
      renderUi();
    },
  },
  initialStrings.tabTimeline
);
const timelapseBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-btn',
    tooltip: initialStrings.timelapseButtonTitle,
    ariaLabel: initialStrings.timelapseButtonTitle,
    onClick: () => toggleTimelapse(),
  },
  svgIcon('clock'),
  el('span', { className: 'bw-btn-label' }, initialStrings.timelapseButton)
) as HTMLButtonElement;
const backToLiveBtn = el(
  'button',
  {
    type: 'button',
    className: 'bw-btn bw-btn-warn bw-hidden',
    onClick: () => {
      timelapse.stop();
      syncTimelapseLoop();
      replay.returnToLive();
      renderUi();
    },
  },
  initialStrings.backToLive
);
const subTabs = el('div', { className: 'bw-subtabs' }, tabDetailBtn, tabTimelineBtn, timelapseBtn, backToLiveBtn);

const lowerContent = el('div', { className: 'bw-detail-root' });
const mainArea = el(
  'div',
  { className: 'bw-panel-main' },
  stageWrap,
  quickSendBar.root,
  filterBar,
  botStrip,
  subTabs,
  lowerContent
);
const shortcutsBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.shortcutsOpen = false;
    renderShortcutsHelp();
    syncChromeLocale(currentLocale());
  },
});
const reportBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.reportOpen = false;
    renderReportModal();
    syncChromeLocale(currentLocale());
  },
});
const zonesBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.zonesOpen = false;
    renderZonesManager();
    syncChromeLocale(currentLocale());
  },
});
const creatorBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.creatorOpen = false;
    renderCreatorStudio();
    syncChromeLocale(currentLocale());
  },
});
const raidBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.raidOpen = false;
    renderRaidModal();
    syncChromeLocale(currentLocale());
  },
});
const theaterBackdrop = el('div', {
  className: 'bw-modal-backdrop bw-hidden',
  onClick: () => {
    state.theaterOpen = false;
    renderTheaterModal();
    syncChromeLocale(currentLocale());
  },
});

root.appendChild(toolbar);
root.appendChild(boardHint);
root.appendChild(mainArea);
root.appendChild(shortcutsBackdrop);
root.appendChild(reportBackdrop);
root.appendChild(zonesBackdrop);
root.appendChild(creatorBackdrop);
root.appendChild(raidBackdrop);
root.appendChild(theaterBackdrop);

const deliverables=new DeliverablesView(stageWrap,{
  catalog:()=>orca.plugin.request('botWorld.deliveryCatalog'),
  list:(botId)=>orca.plugin.request('botWorld.deliveryList',{botId}),
  part:(botId,token,offset)=>orca.plugin.request('botWorld.deliveryPart',{botId,token,offset}),
  valid:(botId,token)=>orca.plugin.request('botWorld.deliveryValid',{botId,token}),
},()=>renderer.refreshCameraLoop());

function syncDeliverables(locale:UiLocale,redact:boolean,replaying:boolean,office:boolean){
  const snap=state.payload.snapshot;
  deliverables.sync(!redact&&!state.payload.redactMode&&!replaying&&office&&!isDemoMode()&&
    !document.hidden&&snap.initialSyncComplete&&snap.runtime.connected&&snap.runtime.runtimeId
    ?{key:snap.runtime.runtimeId+'|'+locale+'|'+JSON.stringify(Object.values(snap.bots).map(b=>[b.id,b.name])),locale}
    :null);
}


const qqMusicView=new QqMusicPanelPoll(()=>orca.plugin.request('botWorld.qqMusicStatus'),q=>renderer.setQqMusic(q),true);

const renderer = new StageRenderer(canvasEl, {
  artifactMediaReader:readArtifactMedia,
  artifactSurfaceAllowed:()=>!liveScene.dialog.open,
  backgroundOffice:true,qqStatusHelp:true,

  deliveryIds:()=>deliverables.ids,
  onDeliveryAnchors:(anchors)=>deliverables.anchors(anchors),

  onSelectBot: (botId) => {
    state.selectionCleared = false;
    state.selectedBotId = botId;
    state.activeTab = 'detail';
    if (renderer.camera.followBotId && renderer.camera.followBotId !== botId) {
      renderer.camera.setFollowBot(botId);
    }
    renderUi();
  },
  onHoverBot: (botId) => {
    if (state.hoveredBotId !== botId) {
      state.hoveredBotId = botId;
      updateStageOverlayLabel();
    }
  },
  onCameraChange: () => {
    updateCameraHud(currentLocale());
  },
  onDoubleClickFloor: (nx, ny) => {
    if (isPetMode() || replay.isReplay) return;
    const geometry=ownerPetalTheme();
    const props=geometry?.officeInteractions;
    if(geometry&&props&&activeViewMode()==='office'&&petalFacilityAt(nx*geometry.designSize[0],ny*geometry.designSize[1])==='sofa'){
      officeMap.openSofa();return;
    }
    if(!ownerAvatar.roaming)return;
    ownerAvatar.configurePetalFloor(geometry?.designSize);
    if(!geometry||!props||!handlePetalFacilityTap(ownerAvatar,liveMotion,currentDisplayedSnapshot(),props,
      nx*geometry.designSize[0],ny*geometry.designSize[1]))ownerAvatar.walkToNormalized(nx,ny);
    syncOwnerRoamLoop();
    renderUi();
  },
  onStrikeBoss: () => handleOwnerBossStrike(),
});

const officeMap = new OfficeMapAccess({
  state:()=>{
    const theme=ownerPetalTheme();
    if(!theme||activeViewMode()!=='office')return null;
    const snap=currentDisplayedSnapshot(),locale=currentLocale();
    return {theme,locale,selected:state.selectedBotId,desks:liveMotion.layout.botDesks,writable:false,
      botOptions:orderedSnapshotBotIds(snap).map(id=>({id,label:state.payload.redactMode?getBotRedactedAlias(id,snap,locale):scrubAll(snap.bots[id].name)})),
      ownerFacility:ownerAvatar.facility,ownerLongSofa:ownerAvatar.longSofa,ownerSofaArrived:ownerAvatar.sofaResting,
      ownerSofaSaving:ownerSofaPreference.saving,ownerSofaEnabled:!isDemoMode(),botFacility:liveMotion.officeBreak?.kind,botFacilities:liveMotion.officeVisits.map(v=>v.kind)};
  },
  select:id=>renderer.selectOfficeBot(id),
  move:(id,slot)=>{
    const theme=ownerPetalTheme();
    if(!theme||activeViewMode()!=='office')return false;
    const drop=requestOfficeSeat(theme,liveMotion.layout.botDesks,id,slot,false);
    return !!drop&&renderer.moveOfficeBot(id,drop);
  },
  async go(id){
    if(!ownerPetalTheme()||activeViewMode()!=='office')return 'unavailable';
    if(!ownerAvatar.roaming)await toggleRoamMode();
    const geometry=ownerPetalTheme()?.officeInteractions;
    if(!geometry||activeViewMode()!=='office')return 'unavailable';
    if(ownerSofaPreference.saving)return 'unavailable';
    const wasResting=ownerAvatar.longSofa;
    const result=requestOfficeFacility(ownerAvatar,liveMotion,currentDisplayedSnapshot(),geometry,id,true);
    const waking=wasResting&&result==='started'?ownerSofaPreference.set(false):null;
    syncOwnerRoamLoop();renderUi();
    if(waking&&!await waking){renderUi();return 'unavailable';}
    if(waking)renderUi();
    return result;
  },
  stop:()=>{ownerAvatar.cancelFacility();renderUi();},
  rest:()=>chooseOwnerSofa(true),rise:()=>chooseOwnerSofa(false),
  pauseKeys:()=>ownerAvatar.clearKeys(),
});
stageWrap.appendChild(officeMap.root);
const officeMenu=new OfficeMenu({
  motion:liveMotion,
  state:()=>ownerPetalTheme()&&activeViewMode()==='office'?{
    snapshot:currentDisplayedSnapshot(),payload:state.payload,locale:currentLocale(),
    demo:isDemoMode(),redact:state.payload.redactMode
  }:null,
  home:()=>{if(ownerAvatar.longSofa){void chooseOwnerSofa(false);return;}ownerAvatar.setRoaming(false);syncOwnerRoamLoop();},
  render:()=>renderUi(),
  toast:message=>showStageToast(message),
  send:(botIds,message)=>orca.plugin.request('botWorld.sendConfirmedBrief',{botIds,message,confirmed:true},{timeoutMs:10000+botIds.length*5000}),
});
stageWrap.appendChild(officeMenu.root);
const holidayMenu = new HolidayMenu(() => renderUi());
stageWrap.appendChild(holidayMenu.root);

const petRenderer = new PetTerrariumRenderer(petCanvasEl, {
  onSelectAndPet: (botId) => {
    state.selectionCleared = false;
    state.selectedBotId = botId;
    state.activeTab = 'detail';
    soundscape.playCue('task_done', { suppressed: false });
    void awardBotRpgXp(botId, 'headpat').catch(() => {});
    renderUi();
  },
  onHoverBot: (botId) => {
    if (state.hoveredBotId !== botId) {
      state.hoveredBotId = botId;
      updateStageOverlayLabel();
    }
  },
});

function activeViewMode(): ViewMode {
  if (isDemoMode()) return demoViewMode;
  return state.payload.viewMode ?? 'office';
}

function isBroadcastMode(): boolean {
  return activeViewMode() === 'broadcast';
}

function isPetMode(): boolean {
  const vm = activeViewMode();
  return vm === 'pet' || vm === 'broadcast';
}

function activeRaidEngine(): BossRaidEngine {
  return isDemoMode() ? demoRaidEngine : liveRaidEngine;
}

function activeRaidStats(): BossRaidStats {
  return isDemoMode() ? demoRaidStats : liveRaidStats;
}

function activeBossRaidMode(): BossRaidMode {
  return livePayload.bossRaidMode ?? 'auto';
}

function currentRaidSuppression() {
  return resolveRaidSuppressionReason({
    isReplay: replay.isReplay,
    viewMode: activeViewMode(),
    bossRaidMode: activeBossRaidMode(),
    isTheater: theaterEngine.isActive(),
  });
}

function handleRaidOutcome(outcome: RecordRaidOutcomeInput): void {
  const s = tStrings(currentLocale());
  if (outcome.pomodoroCompleted && outcome.focusMinutes) {
    showStageToast(s.raidPomoCompletedToast(outcome.focusMinutes));
  }
  if (isDemoMode()) {
    demoRaidStats = applyRaidOutcomeToStats(demoRaidStats, outcome, Date.now());
    renderUi();
    return;
  }
  liveRaidStats = applyRaidOutcomeToStats(liveRaidStats, outcome, Date.now());
  if (typeof orca !== 'undefined' && orca.plugin?.request) {
    void orca.plugin
      .request('botWorld.recordRaidOutcome', outcome)
      .then((saved) => {
        liveRaidStats = saved;
        state.payload = { ...state.payload, bossRaidStats: saved };
        livePayload = state.payload;
        renderUi();
      })
      .catch(() => {});
  }
}

function buildRaidStepCtx(
  snap: WorldSnapshot = currentDisplayedSnapshot(),
  locale: UiLocale = currentLocale()
): BossRaidStepInput {
  const theme = getThemeConfig(state.payload.activeTheme, locale);
  const displayTs = replay.isReplay ? replay.cursorMs : snap.capturedAt > 0 ? snap.capturedAt : Date.now();
  return {
    snapshot: snap,
    theme,
    motion: replay.isReplay ? replay.motion : liveMotion,
    stuckAlerts: activeStuckAlerts(snap, displayTs, state.payload.redactMode, locale),
    bossRaidMode: activeBossRaidMode(),
    viewMode: activeViewMode(),
    isReplay: replay.isReplay,
    isTheater: theaterEngine.isActive(),
    demoMode: isDemoMode(),
    currentStreak: activeRaidStats().currentStreak,
    nowMs: Date.now(),
    onOutcome: handleRaidOutcome,
    onSoundCue: (cue) => {
      soundscape.playCue(cue, { suppressed: currentRaidSuppression() !== null });
    },
  };
}

function handleOwnerBossStrike(): void {
  const engine = activeRaidEngine();
  const ctx = buildRaidStepCtx();
  const origin: [number, number] | undefined = ownerAvatar.roaming
    ? [ownerAvatar.x * ctx.theme.designSize[0], ownerAvatar.y * ctx.theme.designSize[1] - 20]
    : undefined;
  if (engine.strikeFromOwner({ ...ctx, fromPos: origin })) {
    syncRaidLoop();
    renderUi();
  }
}

function updateRaidHudBadge(locale: UiLocale): void {
  const s = tStrings(locale);
  const suppression = currentRaidSuppression();
  const engine = activeRaidEngine();
  if (suppression !== null || (!engine.activeBoss && !engine.isPomodoroActive())) {
    // Copy follows the language while hidden, so the HUD never opens in the one it was built in.
    raidHudBtn.textContent = s.raidHudCalm;
    setTooltip(raidHudBtn, s.raidHudClickTip, 'X');
    raidHudBtn.setAttribute('aria-label', s.raidHudClickTip);
    raidHudBtn.classList.add('bw-hidden');
    return;
  }
  const parts: string[] = [];
  if (engine.isPomodoroActive()) {
    const mmss = formatCountdownMmSs(engine.pomodoro.remainingSecs);
    parts.push(
      engine.pomodoro.paused ? s.raidPomoPausedBadge(mmss) : s.raidPomoRunningBadge(mmss)
    );
  }
  if (engine.activeBoss) {
    parts.push(
      `⚔ ${s.raidBossNames[engine.activeBoss.kind]} ${engine.activeBoss.hp}/${engine.activeBoss.maxHp}`
    );
  }
  raidHudBtn.textContent = parts.join(' · ');
  raidHudBtn.classList.toggle('bw-raid-hud-pomo', engine.isPomodoroActive() && !engine.activeBoss);
  setTooltip(raidHudBtn, s.raidHudClickTip, 'X');
  raidHudBtn.setAttribute('aria-label', `${raidHudBtn.textContent} — ${s.raidHudClickTip}`);
  raidHudBtn.classList.remove('bw-hidden');
}

function renderRaidModal(): void {
  const locale = currentLocale();
  renderBossRaidModal(raidBackdrop, {
    open: state.raidOpen,
    locale,
    redactMode: state.payload.redactMode,
    demoMode: isDemoMode(),
    snapshot: currentDisplayedSnapshot(),
    engine: activeRaidEngine(),
    stats: activeRaidStats(),
    suppressionReason: currentRaidSuppression(),
    onCoopStrike: () => handleOwnerBossStrike(),
    onSummonPractice: () => {
      const ctx = buildRaidStepCtx();
      activeRaidEngine().summonPracticeBoss(undefined, {
        nowMs: Date.now(),
        bossRaidMode: ctx.bossRaidMode,
        viewMode: ctx.viewMode,
        isReplay: ctx.isReplay,
        isTheater: ctx.isTheater,
        onSoundCue: ctx.onSoundCue,
      });
      syncRaidLoop();
      renderUi();
    },
    onSelectPreset: (mins) => {
      activeRaidEngine().setPomodoroPreset(mins);
      renderRaidModal();
    },
    onStartPomodoro: () => {
      const ctx = buildRaidStepCtx();
      const engine = activeRaidEngine();
      engine.startPomodoro(engine.pomodoro.presetMinutes, {
        currentStreak: activeRaidStats().currentStreak,
        nowMs: Date.now(),
        bossRaidMode: ctx.bossRaidMode,
        viewMode: ctx.viewMode,
        isReplay: ctx.isReplay,
        isTheater: ctx.isTheater,
        onSoundCue: ctx.onSoundCue,
      });
      syncRaidLoop();
      renderUi();
    },
    onPausePomodoro: () => {
      activeRaidEngine().pausePomodoro();
      syncRaidLoop();
      renderUi();
    },
    onResumePomodoro: () => {
      activeRaidEngine().resumePomodoro();
      syncRaidLoop();
      renderUi();
    },
    onAbandonPomodoro: () => {
      activeRaidEngine().abandonPomodoro({
        demoMode: isDemoMode(),
        onOutcome: handleRaidOutcome,
      });
      syncRaidLoop();
      renderUi();
    },
    onClose: () => {
      state.raidOpen = false;
      renderRaidModal();
      syncChromeLocale(currentLocale());
    },
  });
}

function toggleRaidModal(): void {
  state.raidOpen = !state.raidOpen;
  if (state.raidOpen) {
    ownerAvatar.clearKeys();
    state.shortcutsOpen = false;
    state.reportOpen = false;
    state.zonesOpen = false;
    state.creatorOpen = false;
    state.theaterOpen = false;
    renderShortcutsHelp();
    renderReportModal();
    renderZonesManager();
    renderCreatorStudio();
    renderTheaterModal();
  }
  renderRaidModal();
  syncChromeLocale(currentLocale());
}

function updateTheaterHudNow(locale: UiLocale, redactMode: boolean): void {
  updateTheaterStageHud(theaterTopHud, theaterBottomHud, {
    engine: theaterEngine,
    locale,
    redactMode,
    suppressed: isPetMode() || isBroadcastMode(),
    onPlayPause: () => {
      theaterEngine.togglePlay();
      syncTheaterLoop();
      renderUi();
    },
    onRestart: () => {
      theaterEngine.restart();
      syncTheaterLoop();
      renderUi();
    },
    onPrevCommit: () => {
      theaterEngine.prevCommit();
      renderUi();
    },
    onNextCommit: () => {
      theaterEngine.nextCommit();
      renderUi();
    },
    onSeekFraction: (fraction) => {
      theaterEngine.seekFraction(fraction);
      renderUi();
    },
    onCycleSpeed: () => {
      theaterEngine.cycleSpeed();
      updateTheaterHudNow(currentLocale(), state.payload.redactMode);
    },
    onOpenSelector: () => {
      if (!state.theaterOpen) toggleTheaterModal();
    },
    onExit: () => {
      exitGitTheater();
    },
  });
}

function syncTheaterLoop(): void {
  const needsLoop = theaterEngine.isPlaying() && !isPetMode() && visibilityWatcher.isVisible();
  if (needsLoop) {
    if (theaterRafId === null) {
      lastTheaterTickMs = performance.now();
      const tick = (nowMs: number) => {
        if (!theaterEngine.isPlaying() || isPetMode() || !visibilityWatcher.isVisible()) {
          theaterRafId = null;
          return;
        }
        const dtMs = Math.max(0, Math.min(250, nowMs - lastTheaterTickMs));
        lastTheaterTickMs = nowMs;
        const events = theaterEngine.stepPlayback(dtMs / 1000);
        updateTheaterHudNow(currentLocale(), state.payload.redactMode);
        if (events.length > 0 || !theaterEngine.isPlaying()) {
          renderUi();
        }
        if (theaterEngine.isPlaying() && !isPetMode() && visibilityWatcher.isVisible()) {
          theaterRafId = requestAnimationFrame(tick);
        } else {
          theaterRafId = null;
        }
      };
      theaterRafId = requestAnimationFrame(tick);
    }
  } else if (theaterRafId !== null) {
    cancelAnimationFrame(theaterRafId);
    theaterRafId = null;
  }
}

function exitGitTheater(skipRender = false): void {
  if (theaterRafId !== null) {
    cancelAnimationFrame(theaterRafId);
    theaterRafId = null;
  }
  if (!theaterEngine.isActive()) return;
  theaterEngine.exit();
  updateTheaterHudNow(currentLocale(), state.payload.redactMode);
  if (!skipRender) {
    renderUi();
  }
}

async function openTheaterWithReel(reel: GitTheaterReel): Promise<void> {
  state.theaterOpen = false;
  timelapse.stop();
  syncTimelapseLoop();
  replay.returnToLive();
  if (isPetMode() || isBroadcastMode()) {
    await setViewModeValue('office');
  }
  theaterEngine.open(reel, {
    themeId: state.payload.activeTheme,
    locale: currentLocale(),
    redactMode: state.payload.redactMode,
    autoplay: true,
  });
  renderTheaterModal();
  syncTheaterLoop();
  renderUi();
}

function startDemoTheater(): void {
  const reel = createDemoGitTheaterReel(currentLocale(), theaterRangeDays);
  void openTheaterWithReel(reel);
}

async function refreshGitRepos(): Promise<void> {
  if (isDemoMode() || typeof orca === 'undefined' || !orca.plugin?.request) {
    theaterRepos = [];
    theaterSelectedRepoId = 'demo';
    theaterError = null;
    theaterLoading = false;
    renderTheaterModal();
    return;
  }
  theaterLoading = true;
  theaterError = null;
  renderTheaterModal();
  try {
    const res = await orca.plugin.request('botWorld.listGitRepos');
    theaterRepos = Array.isArray(res.repos) ? res.repos : [];
    if (
      theaterRepos.length > 0 &&
      (theaterSelectedRepoId === 'demo' ||
        !theaterRepos.some((r) => r.repoId === theaterSelectedRepoId))
    ) {
      theaterSelectedRepoId = theaterRepos[0].repoId;
    } else if (theaterRepos.length === 0) {
      theaterSelectedRepoId = 'demo';
    }
  } catch (err) {
    theaterError = err instanceof Error ? err.message : String(err);
  } finally {
    theaterLoading = false;
    renderTheaterModal();
  }
}

async function startRepoTheater(): Promise<void> {
  if (
    theaterSelectedRepoId === 'demo' ||
    theaterRepos.length === 0 ||
    isDemoMode() ||
    typeof orca === 'undefined' ||
    !orca.plugin?.request
  ) {
    startDemoTheater();
    return;
  }
  theaterLoading = true;
  theaterError = null;
  renderTheaterModal();
  try {
    const reel = await orca.plugin.request('botWorld.getGitHistoryReel', {
      repoId: theaterSelectedRepoId,
      rangeDays: theaterRangeDays,
      maxCommits: 60,
    });
    if (!reel || reel.commits.length === 0) {
      theaterError = tStrings(currentLocale()).theaterEmptyCommitsNote;
      theaterLoading = false;
      renderTheaterModal();
      return;
    }
    theaterLoading = false;
    await openTheaterWithReel(reel);
  } catch (err) {
    theaterError = err instanceof Error ? err.message : String(err);
    theaterLoading = false;
    renderTheaterModal();
  }
}

function renderTheaterModal(): void {
  const reel = theaterEngine.getReel();
  renderGitTheaterModal(theaterBackdrop, {
    open: state.theaterOpen,
    locale: currentLocale(),
    redactMode: state.payload.redactMode,
    loading: theaterLoading,
    errorMessage: theaterError,
    repos: theaterRepos,
    selectedRepoId: theaterSelectedRepoId,
    rangeDays: theaterRangeDays,
    theaterActive: theaterEngine.isActive(),
    isDemoReelActive: Boolean(reel?.isDemo),
    onSelectRepo: (repoId) => {
      theaterSelectedRepoId = repoId;
      theaterError = null;
      renderTheaterModal();
    },
    onSelectRange: (days) => {
      theaterRangeDays = days;
      theaterError = null;
      renderTheaterModal();
    },
    onRefreshRepos: () => {
      void refreshGitRepos();
    },
    onStartRepoTheater: () => {
      void startRepoTheater();
    },
    onStartDemoTheater: () => {
      startDemoTheater();
    },
    onExitTheater: () => {
      state.theaterOpen = false;
      renderTheaterModal();
      exitGitTheater();
    },
    onClose: () => {
      state.theaterOpen = false;
      renderTheaterModal();
      syncChromeLocale(currentLocale());
    },
  });
}

function toggleTheaterModal(): void {
  state.theaterOpen = !state.theaterOpen;
  if (state.theaterOpen) {
    ownerAvatar.clearKeys();
    state.shortcutsOpen = false;
    state.reportOpen = false;
    state.zonesOpen = false;
    state.creatorOpen = false;
    state.raidOpen = false;
    renderShortcutsHelp();
    renderReportModal();
    renderZonesManager();
    renderCreatorStudio();
    renderRaidModal();
    if (theaterRepos.length === 0 && !theaterLoading && !isDemoMode()) {
      void refreshGitRepos();
    }
  }
  renderTheaterModal();
  syncChromeLocale(currentLocale());
}

function syncRaidLoop(): void {
  const engine = activeRaidEngine();
  const needsTick =
    (engine.isPomodoroRunning() || engine.isInRespawnCooldown()) && visibilityWatcher.isVisible();
  if (needsTick) {
    if (raidTimerId === null) {
      raidTimerId = window.setInterval(() => {
        const curEngine = activeRaidEngine();
        if (!curEngine.isPomodoroRunning() && !curEngine.isInRespawnCooldown()) {
          syncRaidLoop();
          return;
        }
        const ctx = buildRaidStepCtx();
        if (curEngine.isPomodoroRunning()) {
          curEngine.stepPomodoro(1, { ...ctx, nowMs: Date.now() });
        } else {
          curEngine.syncState({ ...ctx, nowMs: Date.now() });
        }
        renderUi();
      }, 1000);
    }
  } else if (raidTimerId !== null) {
    clearInterval(raidTimerId);
    raidTimerId = null;
  }
}

function activeCreatorAssets(): CreatorAssetsState {
  return isDemoMode() ? demoCreatorAssets : liveCreatorAssets;
}

function handleDropPetToy(kind: PetToyKind): void {
  petRenderer.engine.dropToy(kind);
  soundscape.playCue('handoff', { suppressed: false });
  const snap = state.payload.snapshot;
  const targetId = state.selectedBotId ?? snap.botOrder[0] ?? null;
  if (targetId) {
    void awardBotRpgXp(targetId, 'toy').catch(() => {});
  }
  petRenderer.renderNow();
}

function activeRpgProfiles(): Record<string, BotRpgProfile> {
  return state.payload.rpgProfiles ?? {};
}

function seedOrCelebrateRpgLevels(
  profiles: Readonly<Record<string, BotRpgProfile>> | undefined,
  seedOnly: boolean,
  locale: UiLocale
): void {
  if (!profiles) return;
  for (const [botId, prof] of Object.entries(profiles)) {
    if (!isSafeKey(botId) || !prof) continue;
    const prev = prevBotLevels.get(botId);
    if (prev === undefined || seedOnly) {
      prevBotLevels.set(botId, prof.level);
      continue;
    }
    if (prof.level > prev) {
      prevBotLevels.set(botId, prof.level);
      if (!replay.isReplay) {
        liveMotion.triggerLevelUp(botId, prof.level, undefined, locale);
        soundscape.playMilestoneCue({ suppressed: false });
      }
    } else {
      prevBotLevels.set(botId, prof.level);
    }
  }
}

async function awardBotRpgXp(botId: string, action: RpgXpAction): Promise<void> {
  if (!isSafeKey(botId)) return;
  const locale = currentLocale();
  if (isDemoMode() && demoSession) {
    const res = demoSession.awardRpgXp(botId, action);
    if (res.ok) {
      syncDemoTick(false);
    }
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.awardRpgXp', { botId, action });
    if (res.rpgProfiles) {
      seedOrCelebrateRpgLevels(res.rpgProfiles, false, locale);
      state.payload = { ...state.payload, rpgProfiles: res.rpgProfiles };
      livePayload = state.payload;
      renderUi();
    }
  } catch {
    // Ignore RPG XP failure
  }
}

async function equipBotDeskProp(botId: string, propId: DeskPropId): Promise<void> {
  if (!isSafeKey(botId)) return;
  if (isDemoMode() && demoSession) {
    const res = demoSession.equipDeskProp(botId, propId);
    if (res.ok) {
      syncDemoTick(false);
    }
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.equipDeskProp', { botId, propId });
    if (res.rpgProfiles) {
      state.payload = { ...state.payload, rpgProfiles: res.rpgProfiles };
      livePayload = state.payload;
      renderUi();
    }
  } catch {
    // Ignore equip failure
  }
}

function normalizedBotPositions(
  snap: WorldSnapshot,
  themeId: ThemeId,
  locale: UiLocale
): {
  positions: Map<string, [number, number]>;
  bossDeskNorm: [number, number];
  designSize: [number, number];
} {
  const theme = getThemeConfig(themeId, locale);
  liveMotion.syncLayout(snap, theme);
  const dw = Math.max(1, theme.designSize[0]);
  const dh = Math.max(1, theme.designSize[1]);
  const positions = new Map<string, [number, number]>();
  for (const [botId, desk] of liveMotion.layout.botDesks.entries()) {
    const pose = liveMotion.actorPose(`bot:${botId}`, [desk.x, desk.y]);
    positions.set(botId, [pose.footX / dw, pose.footY / dh]);
  }
  return {
    positions,
    bossDeskNorm: [theme.bossDesk.x / dw, theme.bossDesk.y / dh],
    designSize: theme.designSize,
  };
}

function updateOwnerRoamHud(
  snap: WorldSnapshot,
  redactMode: boolean,
  locale: UiLocale
): string | null {
  const petActive = isPetMode();
  if (!ownerAvatar.roaming || petActive || replay.isReplay) {
    roamHud.classList.add('bw-hidden');
    return null;
  }
  const { positions } = normalizedBotPositions(snap, state.payload.activeTheme, locale);
  const nearby = ownerAvatar.findNearbyBot(snap, positions);
  if (!nearby) {
    roamHud.classList.add('bw-hidden');
    return null;
  }
  const bot = snap.bots[nearby.botId];
  if (!bot) {
    roamHud.classList.add('bw-hidden');
    return null;
  }
  const s = tStrings(locale);
  const displayName = redactMode
    ? getBotRedactedAlias(bot.id, snap, locale)
    : scrubAll(bot.name);
  const nowMs = Date.now();
  roamHudTarget.textContent = displayName;
  roamHighFiveBtn.textContent = s.roamHudHighFive;
  roamCoffeeBtn.textContent = s.roamHudCoffee;
  roamHighFiveBtn.disabled = !ownerAvatar.canInteract(bot.id, 'high_five', nowMs);
  roamCoffeeBtn.disabled = !ownerAvatar.canInteract(bot.id, 'coffee', nowMs);
  roamHud.classList.remove('bw-hidden');
  return bot.id;
}

function ownerPetalTheme() {
  const layout=panelOwnedOfficeLayout(),id=state.payload.activeTheme;
  return id==='startup_office'&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive()&&
    !activeCreatorAssets().customBackground?officeThemeWithLayout(getThemeConfig(id,currentLocale()),layout?withInventoryFloor(photoOfficeFloorPlan(layout.photoLayout??DEFAULT_PHOTO_LAYOUT,layout.officeFixtures,layout.displayInventory),layout.displayInventory):null):undefined;
}

function ownerSofaDesk(){
  return normalizedBotPositions(currentDisplayedSnapshot(),state.payload.activeTheme,currentLocale()).bossDeskNorm;
}

function alignOwnerSofa(){
  ownerSofaPreference.ingest(state.payload.ownerSofaRest);
  const theme=ownerPetalTheme();
  if(!theme?.officeInteractions||isDemoMode()){
    if(ownerAvatar.longSofa){ownerAvatar.configurePetalFloor(undefined);ownerAvatar.setRoaming(false);}
    return;
  }
  if(activeViewMode()!=='office')return;
  if(ownerSofaPreference.active&&!ownerAvatar.longSofa){
    ownerAvatar.configurePetalFloor(theme.designSize);
    ownerAvatar.restoreLongSofa(ownerSofaFoot(theme.officeInteractions),ownerSofaDesk());
  }else if(!ownerSofaPreference.active&&ownerAvatar.longSofa)ownerAvatar.leaveLongSofa(ownerSofaDesk());
}

async function chooseOwnerSofa(wantsRest:boolean):Promise<boolean>{
  const theme=ownerPetalTheme();
  if(!theme?.officeInteractions||activeViewMode()!=='office'||isDemoMode()||ownerSofaPreference.saving)return false;
  ownerAvatar.configurePetalFloor(theme.designSize);
  const desk=ownerSofaDesk();
  if(wantsRest){
    if(ownerAvatar.longSofa)return true;
    if(!ownerAvatar.startLongSofa(ownerSofaFoot(theme.officeInteractions),desk))return false;
    officeMenu.life.reset(liveMotion);
    liveMotion.reserveStudioFacility('sofa',OWNER_SOFA_SLOT,true);
  }else if(!ownerAvatar.leaveLongSofa(desk))return false;
  const saving=ownerSofaPreference.set(wantsRest);
  syncOwnerRoamLoop();renderUi();
  const ok=await saving;
  if(!ok)showStageToast(OWNER_SOFA_COPY[currentLocale()].failed);
  alignOwnerSofa();syncOwnerRoamLoop();renderUi();
  return ok;
}

async function triggerOwnerProximityInteraction(action: OwnerInteractionAction): Promise<void> {
  if (!ownerAvatar.roaming || isPetMode() || replay.isReplay) return;
  const snap = currentDisplayedSnapshot();
  const locale = currentLocale();
  const { positions, designSize } = normalizedBotPositions(snap, state.payload.activeTheme, locale);
  const nearby = ownerAvatar.findNearbyBot(snap, positions);
  if (!nearby) return;
  const nowMs = Date.now();
  if (!ownerAvatar.canInteract(nearby.botId, action, nowMs)) return;

  ownerAvatar.recordInteraction(nearby.botId, action, nowMs);
  const botNorm = positions.get(nearby.botId) ?? [ownerAvatar.x, ownerAvatar.y];
  const ownerDesign: [number, number] = [ownerAvatar.x * designSize[0], ownerAvatar.y * designSize[1]];
  const botDesign: [number, number] = [botNorm[0] * designSize[0], botNorm[1] * designSize[1]];
  liveMotion.triggerOwnerInteraction(action, ownerDesign, nearby.botId, botDesign, locale,ownerPetalTheme()?'petal':'legacy');
  soundscape.playCue(action === 'high_five' ? 'task_done' : 'handoff', { suppressed: false });
  renderUi();
  await awardBotRpgXp(nearby.botId, action);
}

function syncOwnerRoamLoop(): void {
  ownerAvatar.configurePetalFloor(ownerPetalTheme()?.designSize);
  if (ownerAvatar.needsRoamFrame && !isPetMode() && visibilityWatcher.isVisible()) {
    if (ownerRoamRafId === null) {
      lastOwnerRoamMs = performance.now();
      const tick = (nowMs: number) => {
        if (!ownerAvatar.needsRoamFrame || isPetMode() || !visibilityWatcher.isVisible()) {
          ownerRoamRafId = null;
          return;
        }
        ownerIdleRoam.frame(nowMs);
        if(ownerAvatar.autoWalking&&nowMs-lastOwnerRoamMs<1000/31){
          ownerRoamRafId=requestAnimationFrame(tick);
          return;
        }
        const dtSecs = Math.max(0, Math.min(0.25, (nowMs - lastOwnerRoamMs) / 1000));
        lastOwnerRoamMs = nowMs;
        ownerAvatar.configurePetalFloor(ownerPetalTheme()?.designSize);
        const moved = ownerAvatar.step(dtSecs);
        sampleLiveOwner();
        if (moved) {
          const snap = currentDisplayedSnapshot();
          const locale = currentLocale();
          const redactMode = state.payload.redactMode;
          const nearbyBotId = updateOwnerRoamHud(snap, redactMode, locale);
          const s = tStrings(locale);
          const displayTimestampMs = replay.isReplay
            ? replay.cursorMs
            : snap.capturedAt > 0
              ? snap.capturedAt
              : Date.now();
          const filterMatchedBotIds = isFilterActive(state.filterPreset, state.searchQuery)
            ? filterBotIds(snap, {
                preset: state.filterPreset,
                query: state.searchQuery,
                redactMode,
                locale,
              })
            : null;
          renderer.update({
            snapshot: snap,
            themeId: state.payload.activeTheme,
            atmosphereMode: activeAtmosphereMode(),
            weatherMode: activeWeatherMode(),
            displayTimestampMs,
            selectedBotId: state.selectedBotId,
            redactMode,
            botAppearances: theaterEngine.isActive()
              ? theaterEngine.buildCastAppearances()
              : state.payload.botAppearances,
            rpgProfiles: activeRpgProfiles(),
            showBotLevels:state.payload.showBotLevels,showOfficeRegionLabels:state.payload.showOfficeRegionLabels,
            deskKeepsakes: isDemoMode()
              ? (demoDeskKeepsakes=awardDeskKeepsakes(demoDeskKeepsakes,snap.bots)) : state.payload.deskKeepsakes,
            holiday: currentHoliday(new Date()), christmasPreview: christmasPreviewSelected(), christmasPaused: companionFestivePaused,
            ...anonymousRoomPaint(),
            officeLife: activeViewMode()==='office' ? officeMenu.life : undefined,
            tokenBoard:captureLayoutToken(panelOwnedOfficeLayout(),state.payload.tokenBoard),versionBoard:state.payload.versionBoard,...captureLayoutFields(panelOwnedOfficeLayout()),showMovieBillboards:state.payload.showMovieBillboards,approvedMoviePosters:state.payload.approvedMoviePosters,photoStudio:state.payload.photoStudio,photoAlbum:privateAlbumView(),photoMedia:state.payload.redactMode?undefined:state.payload.photoMedia,deliveryPreview:state.payload.deliveryPreview,deliveryShowcase:currentShowcase(),ownerVisit:currentOwnerVisit(),
            ownerAvatar: {
              roaming: ownerAvatar.roaming,
              x: ownerAvatar.x,
              y: ownerAvatar.y,
              facing: ownerAvatar.facing,
              walkPhase: ownerAvatar.walkPhase,
              isMoving: ownerAvatar.isMoving,
              ripple: ownerAvatar.ripple,
              nearbyBotId,
              ownerTag: s.ownerTag,
              facility: ownerAvatar.facility,facilitySlot:ownerAvatar.facilitySlot,
              ownerLongSofa:ownerAvatar.longSofa,ownerSofaResting:ownerAvatar.sofaResting,
              recreation: ownerAvatar.recreation,
            },
            motion: replay.isReplay ? replay.motion : liveMotion,
            replay,
            locale,
            filterMatchedBotIds,
            showCollabNetwork: state.showCollabNetwork,
            collabEdges: state.showCollabNetwork
              ? buildCollabNetwork(state.payload.events, snap, { nowMs: displayTimestampMs })
              : [],
            mvpBotId: computeOfficeBadges(state.payload.events, snap, {
              nowMs: displayTimestampMs,
              redactMode,
              locale,
            }).mvpBotId,
            zones: activeZones(),
            showZones: activeShowZones(),
            timelapseActive: timelapse.active,
            customBackground: activeCreatorAssets().customBackground,
            customAvatars: activeCreatorAssets().customAvatars,
            stuckAlerts: activeStuckAlerts(snap, displayTimestampMs, redactMode, locale),
            bossRaid: activeRaidEngine(),
            bossRaidSuppressed: currentRaidSuppression() !== null,
            gitTheater: theaterEngine.isActive() ? theaterEngine : null,
          });
        }
        if (ownerAvatar.needsRoamFrame && !isPetMode() && visibilityWatcher.isVisible()) {
          ownerRoamRafId = requestAnimationFrame(tick);
        } else {
          ownerRoamRafId = null;
        }
      };
      ownerRoamRafId = requestAnimationFrame(tick);
    }
  } else if (ownerRoamRafId !== null) {
    cancelAnimationFrame(ownerRoamRafId);
    ownerRoamRafId = null;
  }
}

async function toggleRoamMode(): Promise<void> {
  if (isPetMode()) {
    await setViewModeValue('office');
  }
  const locale = currentLocale();
  const { bossDeskNorm } = normalizedBotPositions(
    currentDisplayedSnapshot(),
    state.payload.activeTheme,
    locale
  );
  ownerAvatar.configurePetalFloor(ownerPetalTheme()?.designSize);
  officeMenu.life.reset(liveMotion);
  ownerAvatar.toggleRoaming(bossDeskNorm);
  ownerAvatar.clearKeys();
  syncOwnerRoamLoop();
  renderUi();
  officeMap.showRoamHint(ownerAvatar.roaming);
}

function activeAtmosphereMode(): AtmosphereMode {
  if (isDemoMode()) return demoAtmosphereMode;
  return panelOwnedOfficeLayout()?.atmosphere??state.payload.atmosphereMode??'auto';
}

function activeWeatherMode(): WeatherMode {
  if (isDemoMode()) return demoWeatherMode;
  return panelOwnedOfficeLayout()?.weather??state.payload.weatherMode??'auto';
}

function activeSoundMode(): SoundMode {
  if (isDemoMode()) return demoSoundMode;
  return state.payload.soundMode ?? 'off';
}

function activeZones(): TeamZone[] {
  if (isDemoMode()) return demoZones;
  return state.zones;
}

function activeShowZones(): boolean {
  if (isDemoMode()) return demoShowZones;
  return state.showZones;
}

function setZonesState(nextZones: TeamZone[], nextShow?: boolean): void {
  if (isDemoMode()) {
    demoZones = nextZones;
    if (nextShow !== undefined) demoShowZones = nextShow;
  } else {
    state.zones = nextZones;
    if (nextShow !== undefined) state.showZones = nextShow;
  }
  renderUi();
}

function toggleZonesVisibility(): void {
  const nextShow = !activeShowZones();
  if (isDemoMode()) {
    demoShowZones = nextShow;
  } else {
    state.showZones = nextShow;
  }
  renderUi();
}

/** How long a stage toast (photo saved, view switched, …) stays on screen. */
const STAGE_TOAST_MS = 2200;

function hideStageToast(): void {
  if (stageToastTimer !== null) {
    clearTimeout(stageToastTimer);
    stageToastTimer = null;
  }
  stageToast.classList.add('bw-hidden');
}

function showStageToast(message: string): void {
  hideStageToast();
  stageToast.textContent = message;
  stageToast.classList.remove('bw-hidden');
  stageToastTimer = window.setTimeout(() => hideStageToast(), STAGE_TOAST_MS);
}

async function triggerPhotoCardSnapshot(): Promise<void> {
  if (isPetMode()) {
    petRenderer.renderNow();
  } else {
    renderer.renderNow();
  }
  const locale = currentLocale();
  const s = tStrings(locale);
  const snap = currentDisplayedSnapshot();
  const timestampMs = replay.isReplay
    ? replay.cursorMs
    : snap.capturedAt > 0
      ? snap.capturedAt
      : Date.now();
  const res = await capturePhotoCard(isPetMode() ? petCanvasEl : canvasEl, {
    snapshot: snap,
    events: state.payload.events,
    themeId: state.payload.activeTheme,
    atmosphereMode: activeAtmosphereMode(),
    weatherMode: activeWeatherMode(),
    redactMode: state.payload.redactMode,
    locale,
    timestampMs,
  });
  if (res.ok) {
    showStageToast(s.photoSavedToast);
  }
}

function renderShortcutsHelp(): void {
  renderShortcutsModal(shortcutsBackdrop, {
    open: state.shortcutsOpen,
    locale: currentLocale(),
    isEditor: false,
    onClose: () => {
      state.shortcutsOpen = false;
      renderShortcutsHelp();
      syncChromeLocale(currentLocale());
    },
  });
}

function activeStuckAlerts(
  snap: WorldSnapshot = currentDisplayedSnapshot(),
  displayTimestampMs: number = snap.capturedAt > 0 ? snap.capturedAt : Date.now(),
  redactMode: boolean = state.payload.redactMode,
  locale: UiLocale = currentLocale()
): StuckAlert[] {
  if (replay.isReplay) {
    return [];
  }
  if (isDemoMode()) {
    return computeStuckAlerts(snap, {
      thresholdMin: state.payload.stuckThresholdMin ?? 15,
      nowMs: displayTimestampMs,
      redactMode,
      locale,
    });
  }
  return state.payload.stuckAlerts ?? [];
}

async function copyReportMarkdown(text: string, target: 'report' | 'standup' = 'report'): Promise<void> {
  const ok = await copyTextToClipboard(text);
  if (ok) {
    if (target === 'standup') {
      state.standupCopied = true;
      renderReportModal();
      if (standupCopiedTimer !== null) {
        clearTimeout(standupCopiedTimer);
      }
      standupCopiedTimer = window.setTimeout(() => {
        state.standupCopied = false;
        standupCopiedTimer = null;
        if (state.reportOpen) {
          renderReportModal();
        }
      }, 1800);
      return;
    }
    state.reportCopied = true;
    renderReportModal();
    if (reportCopiedTimer !== null) {
      clearTimeout(reportCopiedTimer);
    }
    reportCopiedTimer = window.setTimeout(() => {
      state.reportCopied = false;
      reportCopiedTimer = null;
      if (state.reportOpen) {
        renderReportModal();
      }
    }, 1800);
  }
}

function renderReportModal(): void {
  if (!state.reportOpen) {
    clearChildren(reportBackdrop);
    reportBackdrop.classList.add('bw-hidden');
    return;
  }
  const locale = currentLocale();
  const redactMode = state.payload.redactMode;
  const snap = state.payload.snapshot;
  const stuckAlerts = isDemoMode()
    ? computeStuckAlerts(snap, {
        thresholdMin: state.payload.stuckThresholdMin ?? 15,
        nowMs: snap.capturedAt > 0 ? snap.capturedAt : Date.now(),
        redactMode,
        locale,
      })
    : (state.payload.stuckAlerts ?? []);
  const report = buildOfficeReport(state.payload.events, snap, {
    redactMode,
    locale,
    weeklyTrend: state.payload.weeklyTrend,
    rpgProfiles: activeRpgProfiles(),
    stuckAlerts,
    bossRaidStats: activeRaidStats(),
  });
  renderOfficeReportModal(reportBackdrop, {
    open: state.reportOpen,
    report,
    redactMode,
    locale,
    copied: state.reportCopied,
    standupCopied: state.standupCopied,
    onCopyMarkdown: () => {
      const md = formatReportMarkdown(report, { redactMode, locale });
      void copyReportMarkdown(md, 'report').catch(() => {});
    },
    onCopyStandupMarkdown: () => {
      const md = formatStandupMarkdown(report, { redactMode, locale });
      void copyReportMarkdown(md, 'standup').catch(() => {});
    },
    onClose: () => {
      state.reportOpen = false;
      renderReportModal();
      syncChromeLocale(currentLocale());
    },
  });
}

function toggleReportModal(): void {
  state.reportOpen = !state.reportOpen;
  if (state.reportOpen) {
    ownerAvatar.clearKeys();
    state.shortcutsOpen = false;
    state.zonesOpen = false;
    state.creatorOpen = false;
    state.raidOpen = false;
    state.theaterOpen = false;
    state.reportCopied = false;
    state.standupCopied = false;
    renderShortcutsHelp();
    renderZonesManager();
    renderCreatorStudio();
    renderRaidModal();
    renderTheaterModal();
  }
  renderReportModal();
  syncChromeLocale(currentLocale());
}

let lastZonesModalKey: string | null = null;

function renderZonesManager(): void {
  const open = state.zonesOpen;
  const zones = activeZones();
  const showZones = activeShowZones();
  const redactMode = state.payload.redactMode;
  const locale = currentLocale();
  const demoMode = isDemoMode();
  const nextKey = zonesModalRenderKey({
    open,
    zones,
    showZones,
    redactMode,
    locale,
    demoMode,
    persisted: false,
  });
  if (nextKey === lastZonesModalKey) {
    return;
  }
  lastZonesModalKey = nextKey;
  renderZonesModal(zonesBackdrop, {
    open,
    zones,
    showZones,
    redactMode,
    locale,
    persisted: false,
    onToggleShowZones: () => toggleZonesVisibility(),
    onLoadStarterPreset: () => setZonesState(cloneStarterTeamZones(), true),
    onAddZone: (label: string, color: ZoneColor) => {
      const current = activeZones();
      const next = createNextZonePlacement(current, label, color);
      if (next) {
        setZonesState([...current, next], true);
      }
    },
    onDeleteZone: (zoneId: string) => {
      setZonesState(activeZones().filter((z) => z.id !== zoneId));
    },
    onClearZones: () => setZonesState([]),
    onClose: () => {
      state.zonesOpen = false;
      renderZonesManager();
      syncChromeLocale(currentLocale());
    },
  });
}

function toggleZonesModal(): void {
  state.zonesOpen = !state.zonesOpen;
  if (state.zonesOpen) {
    ownerAvatar.clearKeys();
    state.shortcutsOpen = false;
    state.reportOpen = false;
    state.creatorOpen = false;
    state.raidOpen = false;
    state.theaterOpen = false;
    renderShortcutsHelp();
    renderReportModal();
    renderCreatorStudio();
    renderRaidModal();
    renderTheaterModal();
  }
  renderZonesManager();
  syncChromeLocale(currentLocale());
}

let lastCreatorModalKey: string | null = null;

function setCreatorStatus(message: string | null, isError = false): void {
  state.creatorStatusMessage = message;
  state.creatorStatusIsError = isError;
  renderCreatorStudio();
}

async function fetchLiveCreatorAssets(): Promise<void> {
  if (creatorAssetsFetching) return;
  creatorAssetsFetching = true;
  try {
    const assets = await orca.plugin.request('botWorld.getCreatorAssets');
    liveCreatorAssets = assets;
    lastCreatorFetchedAtMs = assets.updatedAtMs;
    renderUi();
  } catch {
    // Ignore transient fetch failure
  } finally {
    creatorAssetsFetching = false;
  }
}

async function handleUploadCustomAvatar(botId: string, file: File): Promise<void> {
  if (!isSafeKey(botId)) return;
  const s = tStrings(currentLocale());
  const sanitized = await sanitizeUploadedImage(file, 'avatar');
  if (!sanitized.ok) {
    const errMsg =
      sanitized.reason === 'unsupported_type'
        ? s.creatorErrorType
        : sanitized.reason === 'too_large' || sanitized.reason === 'output_too_large'
          ? s.creatorErrorSize
          : s.creatorErrorDecode;
    setCreatorStatus(errMsg, true);
    showStageToast(errMsg);
    return;
  }
  if (isDemoMode()) {
    const nextAvatars = { ...demoCreatorAssets.customAvatars };
    Object.defineProperty(nextAvatars, botId, {
      value: sanitized.dataUrl,
      enumerable: true,
      writable: true,
      configurable: true,
    });
    demoCreatorAssets = {
      ...demoCreatorAssets,
      customAvatars: nextAvatars,
      updatedAtMs: Date.now(),
    };
    setCreatorStatus(s.creatorStatusSaved, false);
    showStageToast(s.creatorStatusSaved);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setCustomAvatar', {
      botId,
      dataUrl: sanitized.dataUrl,
    });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusSaved, false);
    showStageToast(s.creatorStatusSaved);
    renderUi();
  } catch {
    setCreatorStatus(s.creatorErrorSize, true);
    showStageToast(s.creatorErrorSize);
  }
}

async function handleResetCustomAvatar(botId: string): Promise<void> {
  if (!isSafeKey(botId)) return;
  const s = tStrings(currentLocale());
  if (isDemoMode()) {
    const nextAvatars = { ...demoCreatorAssets.customAvatars };
    delete nextAvatars[botId];
    demoCreatorAssets = {
      ...demoCreatorAssets,
      customAvatars: nextAvatars,
      updatedAtMs: Date.now(),
    };
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setCustomAvatar', {
      botId,
      dataUrl: null,
    });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
  } catch {
    // Ignore
  }
}

async function handleUploadCustomBackground(file: File): Promise<void> {
  const s = tStrings(currentLocale());
  const sanitized = await sanitizeUploadedImage(file, 'background');
  if (!sanitized.ok) {
    const errMsg =
      sanitized.reason === 'unsupported_type'
        ? s.creatorErrorType
        : sanitized.reason === 'too_large' || sanitized.reason === 'output_too_large'
          ? s.creatorErrorSize
          : s.creatorErrorDecode;
    setCreatorStatus(errMsg, true);
    showStageToast(errMsg);
    return;
  }
  if (isDemoMode()) {
    demoCreatorAssets = {
      ...demoCreatorAssets,
      customBackground: sanitized.dataUrl,
      updatedAtMs: Date.now(),
    };
    setCreatorStatus(s.creatorStatusSaved, false);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setCustomBackground', {
      dataUrl: sanitized.dataUrl,
    });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusSaved, false);
    renderUi();
  } catch {
    setCreatorStatus(s.creatorErrorSize, true);
  }
}

async function handleResetCustomBackground(): Promise<void> {
  const s = tStrings(currentLocale());
  if (isDemoMode()) {
    demoCreatorAssets = {
      ...demoCreatorAssets,
      customBackground: null,
      updatedAtMs: Date.now(),
    };
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setCustomBackground', { dataUrl: null });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
  } catch {
    // Ignore
  }
}

async function handleResetAllCreatorAssets(): Promise<void> {
  const s = tStrings(currentLocale());
  if (isDemoMode()) {
    demoCreatorAssets = createEmptyCreatorAssetsState(Date.now());
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.resetCustomAssets', { target: 'all' });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusReset, false);
    renderUi();
  } catch {
    // Ignore
  }
}

function handleExportCreatorPack(): void {
  const s = tStrings(currentLocale());
  const snap = currentDisplayedSnapshot();
  const pack = buildCreatorPackFromState(activeCreatorAssets(), {
    botOrder: orderedSnapshotBotIds(snap),
  });
  const res = downloadCreatorPack(pack);
  if (res.ok) {
    setCreatorStatus(s.creatorStatusPackExported, false);
  }
}

async function handleImportCreatorPackFile(file: File): Promise<void> {
  const s = tStrings(currentLocale());
  let text = '';
  try {
    text = await file.text();
  } catch {
    setCreatorStatus(s.creatorErrorPack, true);
    return;
  }
  const parsed = parseAndValidateCreatorPack(text);
  if (!parsed.ok) {
    setCreatorStatus(s.creatorErrorPack, true);
    return;
  }
  const snap = currentDisplayedSnapshot();
  const botOrder = orderedSnapshotBotIds(snap);
  const resolvedAvatars = resolveImportedPackAvatars(parsed.pack, botOrder);
  const resolvedPack = {
    ...parsed.pack,
    customAvatars: resolvedAvatars,
  };
  const count = Object.keys(resolvedAvatars).length;
  if (isDemoMode()) {
    demoCreatorAssets = {
      packName: resolvedPack.packName,
      customBackground: resolvedPack.customBackground ?? null,
      customAvatars: resolvedAvatars,
      updatedAtMs: Date.now(),
    };
    setCreatorStatus(s.creatorStatusPackImported(count), false);
    renderUi();
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.importCreatorPack', { pack: resolvedPack });
    liveCreatorAssets = res;
    lastCreatorFetchedAtMs = res.updatedAtMs;
    setCreatorStatus(s.creatorStatusPackImported(count), false);
    renderUi();
  } catch {
    setCreatorStatus(s.creatorErrorPack, true);
  }
}

function renderCreatorStudio(): void {
  const open = state.creatorOpen;
  const snap = currentDisplayedSnapshot();
  const ordered = orderedSnapshotBotIds(snap);
  const targetBotId =
    state.creatorTargetBotId && ordered.includes(state.creatorTargetBotId)
      ? state.creatorTargetBotId
      : state.selectedBotId;
  const redactMode = state.payload.redactMode;
  const locale = currentLocale();
  const assets = activeCreatorAssets();
  const nextKey = creatorModalRenderKey({
    open,
    tab: state.creatorTab,
    selectedBotId: targetBotId,
    redactMode,
    locale,
    demoMode: isDemoMode(),
    creatorAssets: assets,
    statusMessage: state.creatorStatusMessage,
  });
  if (nextKey === lastCreatorModalKey) {
    return;
  }
  lastCreatorModalKey = nextKey;
  renderCreatorStudioModal(creatorBackdrop, {
    open,
    tab: state.creatorTab,
    onChangeTab: (tab) => {
      state.creatorTab = tab;
      state.creatorStatusMessage = null;
      renderCreatorStudio();
    },
    snapshot: snap,
    selectedBotId: targetBotId,
    onChangeTargetBot: (botId) => {
      state.creatorTargetBotId = botId;
      state.creatorStatusMessage = null;
      renderCreatorStudio();
    },
    creatorAssets: assets,
    redactMode,
    locale,
    moviePosterEditor:open&&!redactMode&&!isDemoMode()?moviePosterEditor(locale,state.payload.approvedMoviePosters,cmd=>orca.plugin.request('botWorld.moviePosterEdit',cmd)):null,
    photoMediaEditor:open&&!redactMode&&!isDemoMode()&&!liveScene.dialog.open?photoMediaEditor(locale,state.payload.photoMedia,cmd=>orca.plugin.request('botWorld.photoMediaEdit',cmd),state.payload.photoAlbumConfigured===true,state.payload.photoAlbum):null,
    statusMessage: state.creatorStatusMessage,
    statusIsError: state.creatorStatusIsError,
    onUploadAvatar: (botId, file) => void handleUploadCustomAvatar(botId, file).catch(() => {}),
    onResetAvatar: (botId) => void handleResetCustomAvatar(botId).catch(() => {}),
    onUploadBackground: (file) => void handleUploadCustomBackground(file).catch(() => {}),
    onResetBackground: () => void handleResetCustomBackground().catch(() => {}),
    onExportPack: () => handleExportCreatorPack(),
    onImportPackFile: (file) => void handleImportCreatorPackFile(file).catch(() => {}),
    onResetAll: () => void handleResetAllCreatorAssets().catch(() => {}),
    onClose: () => {
      state.creatorOpen = false;
      state.creatorStatusMessage = null;
      renderCreatorStudio();
      syncChromeLocale(currentLocale());
    },
  });
}

function toggleCreatorStudioModal(forceTab?: CreatorStudioTab): void {
  if (forceTab && !state.creatorOpen) {
    state.creatorTab = forceTab;
  }
  state.creatorOpen = !state.creatorOpen;
  if (state.creatorOpen) {
    ownerAvatar.clearKeys();
    state.shortcutsOpen = false;
    state.reportOpen = false;
    state.zonesOpen = false;
    state.raidOpen = false;
    state.theaterOpen = false;
    state.creatorStatusMessage = null;
    state.creatorTargetBotId = state.selectedBotId;
    renderShortcutsHelp();
    renderReportModal();
    renderZonesManager();
    renderRaidModal();
    renderTheaterModal();
  }
  renderCreatorStudio();
  syncChromeLocale(currentLocale());
}

function syncTimelapseLoop(): void {
  if (timelapse.active && visibilityWatcher.isVisible()) {
    if (timelapseTimerId === null) {
      lastTimelapseTickMs = performance.now();
      const tick = (nowMs: number) => {
        if (!timelapse.active || !visibilityWatcher.isVisible()) {
          timelapseTimerId = null;
          return;
        }
        const dtMs = Math.max(0, Math.min(250, nowMs - lastTimelapseTickMs));
        const dtSecs = dtMs / 1000;
        lastTimelapseTickMs = nowMs;
        const locale = currentLocale();
        const theme = getThemeConfig(state.payload.activeTheme, locale);
        const stepRes = timelapse.advance(dtMs);
        replay.advanceToTimestamp(
          stepRes.cursorMs,
          dtSecs,
          state.payload.keyframes,
          state.payload.events,
          state.payload.snapshot,
          theme,
          locale
        );
        const displayTs = replay.isReplay
          ? replay.cursorMs
          : state.payload.snapshot.capturedAt || Date.now();
        const phase = resolveAtmospherePhase(activeAtmosphereMode(), displayTs);
        const wKind = resolveWeatherKind(activeWeatherMode(), phase, state.payload.activeTheme);
        renderer.weather.step(dtSecs, wKind, theme.designSize);
        renderUi();
        if (timelapse.active && visibilityWatcher.isVisible()) {
          timelapseTimerId = requestAnimationFrame(tick);
        } else {
          timelapseTimerId = null;
        }
      };
      timelapseTimerId = requestAnimationFrame(tick);
    }
  } else if (timelapseTimerId !== null) {
    cancelAnimationFrame(timelapseTimerId);
    timelapseTimerId = null;
  }
}

function toggleTimelapse(): void {
  if (timelapse.active) {
    timelapse.stop();
    syncTimelapseLoop();
    renderUi();
    return;
  }
  exitGitTheater(true);
  const locale = currentLocale();
  const theme = getThemeConfig(state.payload.activeTheme, locale);
  const bounds = replay.timeBounds(state.payload.keyframes, state.payload.events);
  const fallbackMs =
    state.payload.snapshot.capturedAt > 0 ? state.payload.snapshot.capturedAt : Date.now();
  const start = timelapse.start(bounds, fallbackMs);
  replay.isPlaying = false;
  replay.seekTo(
    start.cursorMs,
    state.payload.keyframes,
    state.payload.events,
    state.payload.snapshot,
    theme,
    locale
  );
  syncTimelapseLoop();
  renderUi();
}

function currentDisplayedSnapshot(): WorldSnapshot {
  if (theaterEngine.isActive() && !isPetMode()) {
    return theaterEngine.buildTheaterSnapshot(
      currentLocale(),
      state.payload.redactMode
    );
  }
  return replay.isReplay ? replay.snapshot : state.payload.snapshot;
}

function showFollowNoMatchNotice(): void {
  followNoticeActive = true;
  if (followNoticeTimer !== null) {
    clearTimeout(followNoticeTimer);
  }
  updateStageOverlayLabel();
  followNoticeTimer = window.setTimeout(() => {
    followNoticeActive = false;
    followNoticeTimer = null;
    updateStageOverlayLabel();
  }, 2400);
}

function updateStageOverlayLabel(): void {
  const locale = currentLocale();
  const s = tStrings(locale);
  if (followNoticeActive) {
    stageOverlayNote.textContent = s.followNoMatchNotice;
    return;
  }
  const snap = currentDisplayedSnapshot();
  if (replay.isReplay) {
    stageOverlayNote.textContent = s.stageOverlayReplay(formatTimeHms(replay.cursorMs, locale));
    return;
  }
  if (state.hoveredBotId && isSafeKey(state.hoveredBotId) && Object.hasOwn(snap.bots, state.hoveredBotId)) {
    const hoverName = state.payload.redactMode
      ? getBotRedactedAlias(state.hoveredBotId, snap, locale)
      : scrubAll(snap.bots[state.hoveredBotId].name);
    stageOverlayNote.textContent = s.stageOverlayHover(hoverName);
    return;
  }
  if (isPetMode()) {
    stageOverlayNote.textContent = s.petOverlayHint;
    return;
  }
  stageOverlayNote.textContent = snap.runtime.connected ? s.stageOverlayLive : s.stageOverlayOffline;
}

function updateCameraHud(locale: UiLocale): void {
  const s = tStrings(locale);
  const pct = renderer.camera.zoomPercent();
  zoomResetBtn.textContent = `${pct}%`;
  setTooltip(zoomResetBtn, s.tipZoomReset(pct), '0');
  zoomResetBtn.setAttribute('aria-label', s.zoomResetTitle(pct));
  zoomResetBtn.className = renderer.camera.isZoomed() ? 'bw-hud-btn bw-hud-btn-active' : 'bw-hud-btn';
  setTooltip(zoomOutBtn, s.tipZoomOut);
  zoomOutBtn.setAttribute('aria-label', s.zoomOutTitle);
  setTooltip(zoomInBtn, s.tipZoomIn);
  zoomInBtn.setAttribute('aria-label', s.zoomInTitle);
  const following = renderer.camera.followBotId !== null;
  setTooltip(followHudBtn, s.tipFollowCam, 'F');
  followHudBtn.setAttribute('aria-label', s.followButtonTitle);
  followHudBtn.className = following ? 'bw-hud-btn bw-hud-btn-active' : 'bw-hud-btn';
}

function cycleFocusSpotlight(): void {
  const snap = currentDisplayedSnapshot();
  const locale = currentLocale();
  const activeFilter = isFilterActive(state.filterPreset, state.searchQuery)
    ? filterBotIds(snap, {
        preset: state.filterPreset,
        query: state.searchQuery,
        redactMode: state.payload.redactMode,
        locale,
      })
    : undefined;
  const currentId = renderer.camera.spotlightBotId ?? state.selectedBotId;
  const nextId = pickNextFocusBotId(snap, currentId, activeFilter);
  if (!nextId) return;
  state.selectionCleared = false;
  state.selectedBotId = nextId;
  state.activeTab = 'detail';
  renderUi();
  renderer.focusBot(nextId);
}

function toggleFollowCam(): void {
  const snap = currentDisplayedSnapshot();
  const locale = currentLocale();
  const activeFilter = isFilterActive(state.filterPreset, state.searchQuery)
    ? filterBotIds(snap, {
        preset: state.filterPreset,
        query: state.searchQuery,
        redactMode: state.payload.redactMode,
        locale,
      })
    : null;

  const currentFollow = renderer.camera.followBotId;
  if (currentFollow !== null) {
    if (activeFilter && activeFilter.size === 0) {
      renderer.camera.releaseFollow();
      showFollowNoMatchNotice();
      renderUi();
      return;
    }
    if (!activeFilter || activeFilter.has(currentFollow)) {
      renderer.toggleFollow(currentFollow);
      renderUi();
      return;
    }
  }

  const targetId = resolveFollowTargetBotId(snap, state.selectedBotId, activeFilter);
  if (!targetId) {
    showFollowNoMatchNotice();
    renderUi();
    return;
  }
  if (targetId !== state.selectedBotId) {
    state.selectionCleared = false;
    state.selectedBotId = targetId;
  }
  renderer.toggleFollow(targetId);
  renderUi();
}

let lastChromeLocale: UiLocale | null = null;

function syncChromeLocale(locale: UiLocale): void {
  captureMenu.setLocale(locale);
  rhythmPractice.setLocale(locale);syncRhythmAvailability();
  const s = tStrings(locale);
  const snap = currentDisplayedSnapshot();
  const botCount = Object.keys(snap.bots).length;
  if (lastChromeLocale !== locale) {
    // A tooltip or toast left on screen would keep showing the previous language.
    lastChromeLocale = locale;
    canvasEl.setAttribute('aria-label', s.viewModeOfficeButton);
    petCanvasEl.setAttribute('aria-label', s.viewModePetButton);
    tooltipController.hide(false);
    hideStageToast();
  }
  roamHighFiveBtn.textContent = s.roamHudHighFive;
  roamCoffeeBtn.textContent = s.roamHudCoffee;
  syncToolbarChrome(toolbarChrome, {
    mode: 'panel',
    locale,
    themeId: state.payload.activeTheme,
    atmosphereMode: activeAtmosphereMode(),
    weatherMode: activeWeatherMode(),
    soundMode: activeSoundMode(),
    viewMode: activeViewMode(),
    redactMode: state.payload.redactMode,
    demoMode: isDemoMode(),
    roaming: ownerAvatar.roaming,
    showCollabNetwork: state.showCollabNetwork,
    zonesActive: state.zonesOpen || (activeShowZones() && activeZones().length > 0),
    creatorOpen: state.creatorOpen,
    reportOpen: state.reportOpen,
    raidOpen: state.raidOpen,
    raidActive: activeRaidEngine().activeBoss !== null || activeRaidEngine().isPomodoroActive(),
    theaterOpen: state.theaterOpen,
    theaterActive: theaterEngine.isActive(),
    shortcutsOpen: state.shortcutsOpen,
    connected: snap.runtime.connected,
    retryAfterSecs: snap.runtime.retryAfterSecs,
    botCount,
  });
  setTooltip(roamHighFiveBtn, s.tipRoamHighFive, 'H');
  setTooltip(roamCoffeeBtn, s.tipRoamCoffee, 'K');
  setButtonContent(petCoffeeBtn, 'coffee', s.petActionCoffee);
  setTooltip(petCoffeeBtn, s.petActionCoffeeTitle);
  setButtonContent(petBallBtn, 'ball', s.petActionBall);
  setTooltip(petBallBtn, s.petActionBallTitle);
  setButtonContent(petTreatBtn, 'cookie', s.petActionTreat);
  setTooltip(petTreatBtn, s.petActionTreatTitle);
  setButtonContent(petExitBtn, 'building', s.petExitButton);
  setTooltip(petExitBtn, s.petExitTip, 'G');
  setButtonContent(
    timelapseBtn,
    'clock',
    timelapse.active ? timelapse.formatProgress() : s.timelapseButton
  );
  setTooltip(timelapseBtn, s.tipTimelineTimelapse);
  timelapseBtn.setAttribute('aria-label', s.timelapseButtonTitle);
  timelapseBtn.className = timelapse.active ? 'bw-btn bw-btn-active' : 'bw-btn';
  searchInput.placeholder = s.searchPlaceholder;
  searchInput.setAttribute('aria-label', s.searchPlaceholder);
  setTooltip(searchInput, s.tipSearchInput, '/');
  setTooltip(searchClearBtn, s.tipSearchClear, 'Esc');
  searchClearBtn.setAttribute('aria-label', s.searchClearTitle);
  updateCameraHud(locale);
  boardHintText.textContent = isDemoMode() ? s.demoModeHint : s.boardHint;
  tabDetailBtn.textContent = s.tabDetail;
  tabTimelineBtn.textContent = s.tabTimeline;
  backToLiveBtn.textContent = s.backToLive;
}

function buildDemoPayload(): BotWorldStatePayload | null {
  if (!demoSession) return null;
  return demoSession.getPayload({
    themeId: demoThemeId,
    atmosphereMode: demoAtmosphereMode,
    weatherMode: demoWeatherMode,
    soundMode: demoSoundMode,
    redactMode: demoRedactMode,
    locale: currentLocale(),
    languageSetting: demoLanguageSetting,
    botAppearances: demoAppearances,
  });
}

function syncDemoTick(advance: boolean): void {
  if (!demoSession) return;
  const generatedCount = advance ? demoSession.tick().length : 0;
  const nextPayload = buildDemoPayload();
  if (!nextPayload) return;
  const locale = currentLocale();
  const theme = getThemeConfig(nextPayload.activeTheme, locale);
  if (advance && generatedCount > 0 && !replay.isReplay) {
    seedOrCelebrateRpgLevels(nextPayload.rpgProfiles, false, locale);
    const newEvents = nextPayload.events.slice(-generatedCount).map((r) => r.event);
    liveMotion.enqueueEvents(newEvents, nextPayload.snapshot, theme, locale);
    petRenderer.engine.onEvents(newEvents, locale);
    const crossed = demoMilestones.evaluateNewEvents(
      newEvents,
      nextPayload.snapshot.capturedAt || Date.now()
    );
    if (crossed !== null) {
      liveMotion.triggerMilestone(crossed, [theme.designSize[0] * 0.5, theme.designSize[1] * 0.24]);
      soundscape.playMilestoneCue({ suppressed: false });
    }
    soundscape.playEvents(newEvents, { suppressed: false });
    demoRaidEngine.onEvents(newEvents, buildRaidStepCtx(nextPayload.snapshot, locale));
  } else {
    demoRaidEngine.syncState(buildRaidStepCtx(nextPayload.snapshot, locale));
  }
  state.payload = nextPayload;
  if (replay.isReplay) {
    replay.resyncSnapshot(nextPayload.keyframes, nextPayload.snapshot, theme, locale);
  }
  renderUi();
}

function syncDemoInterval(): void {
  if (isDemoMode() && visibilityWatcher.isVisible()) {
    if (demoTimerId === null) {
      demoTimerId = window.setInterval(() => {
        if (!demoSession || replay.isReplay || !visibilityWatcher.isVisible()) return;
        syncDemoTick(true);
      }, 2600);
    }
  } else if (demoTimerId !== null) {
    clearInterval(demoTimerId);
    demoTimerId = null;
  }
}

function enterDemoMode(): void {
  if (isDemoMode()) return;
  state.selectionCleared = false;
  demoThemeId = state.payload.activeTheme;
  demoAtmosphereMode = state.payload.atmosphereMode ?? 'auto';
  demoWeatherMode = state.payload.weatherMode ?? 'auto';
  demoSoundMode = livePayload.soundMode ?? 'off';
  demoViewMode = livePayload.viewMode ?? 'office';
  demoRedactMode = state.payload.redactMode;
  demoLanguageSetting = state.payload.languageSetting;
  demoAppearances = {};
  demoCreatorAssets = createEmptyCreatorAssetsState();
  demoZones = state.zones.map((z) => ({ ...z }));
  demoShowZones = state.showZones;
  demoSession = createDemoOfficeSession();
  demoRaidEngine.reset();
  demoRaidStats = createEmptyBossRaidStats();
  exitGitTheater(true);
  timelapse.stop();
  syncTimelapseLoop();
  replay.returnToLive();
  liveMotion.clearTransients();
  const initialDemo = buildDemoPayload();
  prevBotLevels.clear();
  if (initialDemo) {
    state.payload = initialDemo;
    seedOrCelebrateRpgLevels(initialDemo.rpgProfiles, true, currentLocale());
    state.selectedBotId = initialDemo.snapshot.botOrder[0] ?? null;
    demoMilestones.seedBaseline(
      initialDemo.events,
      initialDemo.snapshot.capturedAt || Date.now()
    );
  } else {
    demoMilestones.reset();
  }
  syncDemoInterval();
  renderUi();
}

function clearDemoReplyTimers(): void {
  for (const tid of demoReplyTimers) {
    clearTimeout(tid);
  }
  demoReplyTimers.clear();
}

function exitDemoMode(): void {
  clearDemoReplyTimers();
  if (demoTimerId !== null) {
    clearInterval(demoTimerId);
    demoTimerId = null;
  }
  if (raidTimerId !== null) {
    clearInterval(raidTimerId);
    raidTimerId = null;
  }
  state.selectionCleared = false;
  demoSession = null;
  demoCreatorAssets = createEmptyCreatorAssetsState();
  demoZones = [];
  demoShowZones = true;
  demoMilestones.reset();
  demoRaidEngine.reset();
  demoRaidStats = createEmptyBossRaidStats();
  exitGitTheater(true);
  timelapse.stop();
  syncTimelapseLoop();
  replay.returnToLive();
  liveMotion.clearTransients();
  state.payload = livePayload;
  prevBotLevels.clear();
  seedOrCelebrateRpgLevels(livePayload.rpgProfiles, true, currentLocale());
  soundscape.setMode(livePayload.soundMode ?? 'off', { fromUserGesture: false });
  liveMilestones.seedBaseline(
    livePayload.events,
    livePayload.snapshot.capturedAt || Date.now()
  );
  state.selectedBotId = null;
  renderUi();
  void triggerRefresh().catch(() => {});
}

let demoDeskKeepsakes: Readonly<Record<string, DeskKeepsake>> = {};
function renderUi(): void {
  syncReactionOperator();
  alignOwnerSofa();
  ownerIdleRoam.sync();
  sampleLiveOwner();
  const { activeTheme, redactMode, botAppearances, events } = state.payload;
  const locale = currentLocale();
  const s = tStrings(locale);
  const snap = currentDisplayedSnapshot();
  const botCount = Object.keys(snap.bots).length;

  syncChromeLocale(locale);

  backToLiveBtn.classList.toggle('bw-hidden', !replay.isReplay);
  tabDetailBtn.className = state.activeTab === 'detail' ? 'bw-btn bw-btn-active' : 'bw-btn';
  tabTimelineBtn.className = state.activeTab === 'timeline' ? 'bw-btn bw-btn-active' : 'bw-btn';

  // Ensure selectedBotId points to an existing bot or first bot unless explicitly cleared
  if (state.selectedBotId && !Object.hasOwn(snap.bots, state.selectedBotId)) {
    state.selectedBotId = null;
  }
  if (!state.selectedBotId && !state.selectionCleared) {
    const firstId = snap.botOrder.find((id) => Object.hasOwn(snap.bots, id)) ?? Object.keys(snap.bots)[0];
    state.selectedBotId = firstId ?? null;
  }

  updateStageOverlayLabel();

  const displayTimestampMs = replay.isReplay
    ? replay.cursorMs
    : snap.capturedAt > 0
      ? snap.capturedAt
      : Date.now();

  const counts = countFilterPresets(snap);
  for (const preset of STATUS_FILTER_PRESETS) {
    const btn = filterChipButtons.get(preset);
    if (!btn) continue;
    btn.textContent = `${s.filterPresetLabels[preset]} (${counts[preset]})`;
    btn.className =
      state.filterPreset === preset ? 'bw-filter-chip bw-filter-chip-active' : 'bw-filter-chip';
    setTooltip(btn, s.tipFilterPreset(preset));
  }
  searchClearBtn.classList.toggle('bw-hidden', state.searchQuery.length === 0);
  let filterMatchedBotIds: ReadonlySet<string> | null = null;
  if (isFilterActive(state.filterPreset, state.searchQuery)) {
    const matched = filterBotIds(snap, {
      preset: state.filterPreset,
      query: state.searchQuery,
      redactMode,
      locale,
    });
    filterMatchedBotIds = matched;
    filterMatchPill.textContent = s.filterMatchCount(matched.size, counts.all);
    filterMatchPill.classList.remove('bw-hidden');
  } else {
    filterMatchPill.classList.add('bw-hidden');
  }

  const collabEdges = state.showCollabNetwork
    ? buildCollabNetwork(events, snap, { nowMs: displayTimestampMs })
    : [];
  const badgeSummary = computeOfficeBadges(events, snap, {
    nowMs: displayTimestampMs,
    redactMode,
    locale,
  });

  const atmoMode = activeAtmosphereMode();
  const wMode = activeWeatherMode();
  const phase = resolveAtmospherePhase(atmoMode, displayTimestampMs);
  const wKind = resolveWeatherKind(wMode, phase, activeTheme);
  studioSoundscape.refresh();
  soundscape.updateAmbientContext(wKind, phase, activeTheme);

  const broadcastActive = isBroadcastMode();
  const petActive = isPetMode();
  const creatorAssets = activeCreatorAssets();
  syncDeliverables(locale,redactMode,replay.isReplay||timelapse.active||theaterEngine.isActive(),!petActive&&!broadcastActive);
  root.classList.toggle('bw-broadcast-active', broadcastActive);
  canvasEl.classList.toggle('bw-hidden', petActive);
  petCanvasEl.classList.toggle('bw-hidden', !petActive);
  cameraHud.classList.toggle('bw-hidden', petActive);
  petActionStrip.classList.toggle('bw-hidden', !petActive || broadcastActive);
  stageOverlayNote.classList.toggle('bw-stage-overlay-note-pet', petActive);
  stageWrap.classList.toggle('bw-stage-pet-mode', petActive);
  broadcastBar.update({
    active: broadcastActive,
    chromaKey: state.broadcastChromaKey,
    redactMode,
    locale,
  });
  qqMusicView.show(!redactMode&&!replay.isReplay&&!petActive&&activeTheme==='startup_office');
  renderer.setBackgroundOffice(!petActive&&!isDemoMode()&&!replay.isReplay&&!timelapse.active&&!theaterEngine.isActive());
  renderer.setActive(!petActive);
  petRenderer.setActive(petActive);
  if (petActive) {
    petRenderer.update({
      snapshot: snap,
      themeId: activeTheme,
      atmosphereMode: atmoMode,
      weatherMode: wMode,
      displayTimestampMs,
      selectedBotId: state.selectedBotId,
      redactMode,
      botAppearances,
      locale,
      filterMatchedBotIds,
      customAvatars: creatorAssets.customAvatars,
      rpgProfiles: activeRpgProfiles(),
      broadcastMode: broadcastActive,
      broadcastChromaKey: state.broadcastChromaKey,
    });
  }

  quickSendBar.update({
    snapshot: state.payload.snapshot,
    selectedBotId: state.selectedBotId,
    redactMode,
    allowQuickSend: Boolean(state.payload.allowQuickSend),
    demoMode: isDemoMode(),
    locale,
    sending: quickSending,
  });
  captureMenu.refreshConversation();

  const stuckAlerts = activeStuckAlerts(snap, displayTimestampMs, redactMode, locale);
  const stuckByBot = stuckAlertByBotMap(stuckAlerts);
  const raidEngine = activeRaidEngine();
  const raidSuppressed = currentRaidSuppression() !== null;
  raidEngine.syncState({
    ...buildRaidStepCtx(snap, locale),
    stuckAlerts,
  });
  updateRaidHudBadge(locale);
  syncRaidLoop();

  if (!petActive) {
    const nearbyBotId = updateOwnerRoamHud(snap, redactMode, locale);
    theaterEngine.setContext({
      themeId: activeTheme,
      locale,
      redactMode,
    });
    updateTheaterHudNow(locale, redactMode);
    renderer.update({
      snapshot: snap,
      deskKeepsakes: isDemoMode()
        ? (demoDeskKeepsakes = awardDeskKeepsakes(demoDeskKeepsakes, snap.bots))
        : state.payload.deskKeepsakes,
      themeId: activeTheme,
      atmosphereMode: atmoMode,
      weatherMode: wMode,
      displayTimestampMs,
      selectedBotId: state.selectedBotId,
      redactMode,
      botAppearances: theaterEngine.isActive()
        ? theaterEngine.buildCastAppearances()
        : botAppearances,
      rpgProfiles: activeRpgProfiles(),
      showBotLevels:state.payload.showBotLevels,showOfficeRegionLabels:state.payload.showOfficeRegionLabels,
      holiday: currentHoliday(new Date()), christmasPreview: christmasPreviewSelected(), christmasPaused: companionFestivePaused,
      ...anonymousRoomPaint(),
      officeLife: activeViewMode()==='office' ? officeMenu.life : undefined,
      tokenBoard:captureLayoutToken(panelOwnedOfficeLayout(),state.payload.tokenBoard),versionBoard:state.payload.versionBoard,...captureLayoutFields(panelOwnedOfficeLayout()),showMovieBillboards:state.payload.showMovieBillboards,approvedMoviePosters:state.payload.approvedMoviePosters,photoStudio:state.payload.photoStudio,photoAlbum:privateAlbumView(),photoMedia:state.payload.redactMode?undefined:state.payload.photoMedia,deliveryPreview:state.payload.deliveryPreview,deliveryShowcase:currentShowcase(),ownerVisit:currentOwnerVisit(),
      ownerAvatar: {
        roaming: ownerAvatar.roaming,
        x: ownerAvatar.x,
        y: ownerAvatar.y,
        facing: ownerAvatar.facing,
        walkPhase: ownerAvatar.walkPhase,
        isMoving: ownerAvatar.isMoving,
        ripple: ownerAvatar.ripple,
        nearbyBotId,
        ownerTag: s.ownerTag,
              facility: ownerAvatar.facility,facilitySlot:ownerAvatar.facilitySlot,
              ownerLongSofa:ownerAvatar.longSofa,ownerSofaResting:ownerAvatar.sofaResting,
              recreation: ownerAvatar.recreation,
      },
      motion: replay.isReplay ? replay.motion : liveMotion,
      replay,
      locale,
      filterMatchedBotIds,
      showCollabNetwork: state.showCollabNetwork,
      collabEdges,
      mvpBotId: badgeSummary.mvpBotId,
      zones: activeZones(),
      showZones: activeShowZones(),
      timelapseActive: timelapse.active,
      customBackground: creatorAssets.customBackground,
      customAvatars: creatorAssets.customAvatars,
      stuckAlerts,
      bossRaid: raidEngine,
      bossRaidSuppressed: raidSuppressed,
      gitTheater: theaterEngine.isActive() ? theaterEngine : null,
    });
  } else {
    roamHud.classList.add('bw-hidden');
    raidHudBtn.classList.add('bw-hidden');
    updateTheaterHudNow(locale, redactMode);
  }

  officeMenu.refresh();
  officeMap.refresh();
  holidayMenu.refresh(currentLocale(), activeViewMode() === 'office');
  botStrip.hidden = botCount === 0;
  const botIndexMap = new Map<string, number>();
  orderedSnapshotBotIds(snap).forEach((id, idx) => {
    botIndexMap.set(id, idx + 1);
  });
  renderBotQuickPills(botStrip, {
    snapshot: snap,
    selectedBotId: state.selectedBotId,
    redactMode,
    botIndexMap,
    locale,
    onSelectBot: (botId) => {
      state.selectionCleared = false;
      state.selectedBotId = botId;
      state.activeTab = 'detail';
      if (renderer.camera.followBotId && renderer.camera.followBotId !== botId) {
        renderer.camera.setFollowBot(botId);
      }
      renderUi();
    },
  });

  if (state.activeTab === 'detail') {
    const selectedBot =
      state.selectedBotId && isSafeKey(state.selectedBotId) && Object.hasOwn(snap.bots, state.selectedBotId)
        ? snap.bots[state.selectedBotId]
        : null;
    const rpgProfiles = activeRpgProfiles();
    const customAvatarUrl =
      selectedBot && Object.hasOwn(creatorAssets.customAvatars, selectedBot.id)
        ? validateCustomAssetDataUrl(creatorAssets.customAvatars[selectedBot.id], 'avatar')
        : null;
    renderBotDetail(lowerContent, {
      snapshot: snap,
      bot: selectedBot,
      redactMode,
      botAppearances:
        theaterEngine.isActive() && !petActive
          ? theaterEngine.buildCastAppearances()
          : botAppearances,
      locale,
      botCount,
      badges: selectedBot ? (badgeSummary.badgesByBot[selectedBot.id] ?? []) : [],
      rpgProfile: selectedBot && Object.hasOwn(rpgProfiles, selectedBot.id) ? rpgProfiles[selectedBot.id] : null,
      deskDisplay:selectedBot&&!isPetMode()?renderer.deskDisplayForDetail(selectedBot.id):null,
      deskKeepsake: selectedBot && !replay.isReplay
        ? (isDemoMode()?demoDeskKeepsakes:state.payload.deskKeepsakes)?.[selectedBot.id] : undefined,
      onEquipProp: (botId, propId) => void equipBotDeskProp(botId, propId).catch(() => {}),
      onStartDemo: isDemoMode() ? undefined : enterDemoMode,
      onSelectCharacter: (botId, charId) => void setBotAppearance(botId, charId).catch(() => {}),
      onFocusTerminal: (terminalId, botId, workerId) =>
        void focusTerminal(terminalId, botId, workerId).catch(() => {}),
      onOpenWorkspace: (workspaceId) => void openWorkspace(workspaceId).catch(() => {}),
      customAvatarUrl,
      onUploadCustomAvatar: (botId, file) => void handleUploadCustomAvatar(botId, file).catch(() => {}),
      onResetCustomAvatar: (botId) => void handleResetCustomAvatar(botId).catch(() => {}),
      onOpenCreatorStudio: () => toggleCreatorStudioModal('avatars'),
      allowQuickSend: Boolean(state.payload.allowQuickSend),
      demoMode: isDemoMode(),
      replyingItemKey,
      copiedReplyText,
      stuckAlert: selectedBot ? (stuckByBot.get(selectedBot.id) ?? null) : null,
      needsYouDrafts,
      onNeedsYouDraftChange: setNeedsYouDraft,
      onReplyNeedsOwnerItem: (botId, itemNumber, answerText) =>
        void handleReplyNeedsOwnerItem(botId, itemNumber, answerText).catch(() => {}),
      onCopyReplyText: (text) => void handleCopyReplyText(text).catch(() => {}),
    });
  } else {
    clearChildren(lowerContent);
    const listWrap = el('div', { className: 'bw-detail-body' });
    renderEventTimelineList(listWrap, {
      events,
      redactMode,
      limit: 60,
      locale,
      onJumpToTime: (ts) => {
        exitGitTheater(true);
        timelapse.stop();
        syncTimelapseLoop();
        const curLocale = currentLocale();
        const theme = getThemeConfig(state.payload.activeTheme, curLocale);
        replay.seekTo(
          ts,
          state.payload.keyframes,
          state.payload.events,
          state.payload.snapshot,
          theme,
          curLocale
        );
        renderUi();
      },
    });
    lowerContent.appendChild(listWrap);
  }
  renderShortcutsHelp();
  renderReportModal();
  renderZonesManager();
  renderCreatorStudio();
  renderRaidModal();
  renderTheaterModal();
}

function applyIncomingPayload(nextPayload: BotWorldStatePayload): void {
  const mediaChanged=deliveryMediaCueChanged(livePayload.deliveryPreview,nextPayload.deliveryPreview)||
    (livePayload.mediaViewScope!==nextPayload.mediaViewScope&&(livePayload.deliveryPreview?.format==='media-v3'||nextPayload.deliveryPreview?.format==='media-v3'));
  livePayload = nextPayload;
  guestControl.sync();ownerVisitControl.sync();
  if (nextPayload.bossRaidStats) {
    liveRaidStats = sanitizeBossRaidStats(nextPayload.bossRaidStats);
  }
  if (isDemoMode()) {
    return;
  }
  if (nextPayload.viewMode === 'pet' || nextPayload.viewMode === 'broadcast') {
    exitGitTheater(true);
  }
  soundscape.setMode(nextPayload.soundMode ?? 'off', { fromUserGesture: false });
  const locale = effectiveLocale(nextPayload.languageSetting, getHostLocale());
  const theme = getThemeConfig(nextPayload.activeTheme, locale);
  const nowMs = nextPayload.snapshot.capturedAt > 0 ? nextPayload.snapshot.capturedAt : Date.now();
  const hadPrev = Object.keys(prevLiveSnapshot.bots).length > 0;
  seedOrCelebrateRpgLevels(nextPayload.rpgProfiles, !hadPrev || prevBotLevels.size === 0, locale);
  if (!liveMilestones.isSeeded() || !hadPrev || !nextPayload.snapshot.initialSyncComplete) {
    liveMilestones.seedBaseline(nextPayload.events, nowMs);
  } else {
    const newEvents = diffSnapshots(prevLiveSnapshot, nextPayload.snapshot, false, locale);
    if(ownerPetalTheme()&&activeViewMode()==='office'&&!state.payload.redactMode&&!nextPayload.redactMode)
      officeMenu.life.observe(newEvents,nextPayload.snapshot,liveMotion,nowMs);
    if (newEvents.length > 0) {
      liveMotion.enqueueEvents(newEvents, nextPayload.snapshot, theme, locale);
      petRenderer.engine.onEvents(newEvents, locale);
      const crossed = liveMilestones.evaluateNewEvents(newEvents, nowMs);
      if (crossed !== null && !replay.isReplay) {
        liveMotion.triggerMilestone(crossed, [
          theme.designSize[0] * 0.5,
          theme.designSize[1] * 0.24,
        ]);
        soundscape.playMilestoneCue({ suppressed: replay.isReplay });
      }
      soundscape.playEvents(newEvents, { suppressed: replay.isReplay });
      liveRaidEngine.onEvents(newEvents, {
        snapshot: nextPayload.snapshot,
        theme,
        motion: liveMotion,
        stuckAlerts: nextPayload.stuckAlerts,
        bossRaidMode: nextPayload.bossRaidMode ?? 'auto',
        viewMode: nextPayload.viewMode ?? 'office',
        isReplay: replay.isReplay,
        isTheater: theaterEngine.isActive(),
        demoMode: false,
        currentStreak: liveRaidStats.currentStreak,
        nowMs: Date.now(),
        onOutcome: handleRaidOutcome,
        onSoundCue: (cue) => {
          soundscape.playCue(cue, {
            suppressed:
              resolveRaidSuppressionReason({
                isReplay: replay.isReplay,
                viewMode: nextPayload.viewMode ?? 'office',
                bossRaidMode: nextPayload.bossRaidMode ?? 'auto',
                isTheater: theaterEngine.isActive(),
              }) !== null,
          });
        },
      });
    }
  }
  prevLiveSnapshot = nextPayload.snapshot;
  state.payload = nextPayload;
  if(mediaChanged&&liveScene.dialog.open)liveScene.observeApprovedMediaCue(nextPayload.deliveryPreview,liveOfficeCoworkerIds(nextPayload.snapshot),nextPayload.mediaViewScope);
  if (
    typeof nextPayload.creatorUpdatedAtMs === 'number' &&
    nextPayload.creatorUpdatedAtMs !== lastCreatorFetchedAtMs
  ) {
    void fetchLiveCreatorAssets().catch(() => {});
  }
  if (replay.isReplay) {
    replay.resyncSnapshot(nextPayload.keyframes, nextPayload.snapshot, theme, locale);
  }
  renderUi();
}

async function switchTheme(themeId: ThemeId): Promise<void> {
  if (isDemoMode()) {
    demoThemeId = themeId;
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setTheme', { themeId });
    state.payload = { ...state.payload, activeTheme: res.themeId };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Ignore RPC failure
  }
}

async function cycleAtmosphere(): Promise<void> {
  const nextMode = nextAtmosphereMode(activeAtmosphereMode());
  if (isDemoMode()) {
    demoAtmosphereMode = nextMode;
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setAtmosphereMode', {
      atmosphereMode: nextMode,
    });
    state.payload = { ...state.payload, atmosphereMode: res.atmosphereMode };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Ignore RPC failure
  }
}

async function cycleWeather(): Promise<void> {
  const nextMode = nextWeatherMode(activeWeatherMode());
  if (isDemoMode()) {
    demoWeatherMode = nextMode;
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setWeatherMode', {
      weatherMode: nextMode,
    });
    state.payload = { ...state.payload, weatherMode: res.weatherMode };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Ignore RPC failure
  }
}

async function cycleSound(fromUserGesture = false): Promise<void> {
  const nextMode = nextSoundMode(activeSoundMode());
  studioSoundscape.refresh();
  soundscape.setMode(nextMode, { fromUserGesture });
  studioSoundscape.refresh();
  if (isDemoMode()) {
    demoSoundMode = nextMode;
    syncDemoTick(false);
    return;
  }
  state.payload = { ...state.payload, soundMode: nextMode };
  livePayload = state.payload;
  renderUi();
  try {
    const res = await orca.plugin.request('botWorld.setSoundMode', {
      soundMode: nextMode,
    });
    state.payload = { ...state.payload, soundMode: res.soundMode };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Keep local sound mode even if worker RPC fails
  }
}

async function setViewModeValue(nextMode: ViewMode): Promise<void> {
  if (nextMode !== 'broadcast') {
    state.lastNonBroadcastViewMode = nextMode;
  }
  if (nextMode === 'pet' || nextMode === 'broadcast') {
    ownerAvatar.clearKeys();
    exitGitTheater(true);
  }
  if (isDemoMode()) {
    demoViewMode = nextMode;
    syncDemoTick(false);
    return;
  }
  state.payload = { ...state.payload, viewMode: nextMode };
  livePayload = state.payload;
  renderUi();
  try {
    const res = await orca.plugin.request('botWorld.setViewMode', { viewMode: nextMode });
    state.payload = { ...state.payload, viewMode: res.viewMode };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Keep local view mode even if worker RPC fails
  }
}

async function toggleViewMode(): Promise<void> {
  const cur = activeViewMode();
  const nextMode: ViewMode = cur === 'pet' ? 'office' : 'pet';
  await setViewModeValue(nextMode);
}

async function toggleBroadcastMode(): Promise<void> {
  const cur = activeViewMode();
  if (cur === 'broadcast') {
    await setViewModeValue(state.lastNonBroadcastViewMode);
  } else {
    state.lastNonBroadcastViewMode = cur === 'pet' ? 'pet' : 'office';
    await setViewModeValue('broadcast');
  }
}

async function exitBroadcastMode(): Promise<void> {
  if (!isBroadcastMode()) return;
  await setViewModeValue(state.lastNonBroadcastViewMode);
}

async function focusTerminal(terminalId: string, botId?: string, workerId?: string): Promise<void> {
  const s = tStrings(currentLocale());
  if (isDemoMode()) {
    showStageToast(s.demoTeleportTerminalToast);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.focusTerminal', { terminalId, botId, workerId });
    if (res.reason === 'worker_chat_opened') {
      showStageToast(s.workerChatOpenedToast(res.botName ?? ''));
    } else if (res.ok && res.reason === 'chat_focused') {
      return;
    } else if (!res.ok || !res.focused) {
      showStageToast(s.teleportFailedToast(res.reason));
    }
  } catch {
    showStageToast(s.teleportFailedToast());
  }
}

async function openWorkspace(workspaceId: string): Promise<void> {
  const s = tStrings(currentLocale());
  if (isDemoMode()) {
    showStageToast(s.demoTeleportWorkspaceToast);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.openWorkspace', { workspaceId });
    if (!res.ok || !res.opened) {
      showStageToast(s.teleportFailedToast(res.reason));
    }
  } catch {
    showStageToast(s.teleportFailedToast());
  }
}

async function handleQuickSend(botId: string, message: string): Promise<void> {
  const locale = currentLocale();
  const s = tStrings(locale);
  const redactMode = state.payload.redactMode;
  const theme = getThemeConfig(state.payload.activeTheme, locale);

  if (isDemoMode() && demoSession) {
    const res = demoSession.sendQuickMessage(botId, message);
    if (!res) return;
    quickSendBar.clearInput();
    const snap = state.payload.snapshot;
    liveMotion.launchQuickMessageCourier(botId, snap, theme, message, redactMode, undefined, locale);
    petRenderer.engine.dropQuickMessageLetter(botId, locale);
    soundscape.playCue('handoff', { suppressed: false });
    const targetDisplay = redactMode
      ? getBotRedactedAlias(botId, snap, locale)
      : scrubAll(res.botName);
    showStageToast(s.quickSendSentToast(targetDisplay));
    syncDemoTick(false);

    const timerId = window.setTimeout(() => {
      demoReplyTimers.delete(timerId);
      if (!demoSession) return;
      const replyEv = demoSession.receiveQuickMessageReply(botId, currentLocale());
      if (replyEv) {
        const nextPayload = buildDemoPayload();
        if (nextPayload) {
          const curLocale = currentLocale();
          const curTheme = getThemeConfig(demoThemeId, curLocale);
          liveMotion.enqueueEvents([replyEv], nextPayload.snapshot, curTheme, curLocale);
          soundscape.playCue('handoff', { suppressed: false });
          state.payload = nextPayload;
          renderUi();
        }
      }
    }, 1200);
    demoReplyTimers.add(timerId);
    return;
  }

  if (!state.payload.allowQuickSend) {
    showStageToast(s.quickSendDisabledError);
    return;
  }

  quickSending = true;
  renderUi();
  try {
    const res = await orca.plugin.request('botWorld.sendQuickMessage', { botId, message });
    const snap = state.payload.snapshot;
    const outcome = await resolveQuickSendResponseOutcome({
      response: res,
      botId,
      snapshot: snap,
      locale,
      redactMode,
      message,
      copyText: copyTextToClipboard,
    });
    if (outcome.clearInput) {
      quickSendBar.clearInput();
    }
    if (outcome.launchCourier) {
      liveMotion.launchQuickMessageCourier(botId, snap, theme, message, redactMode, undefined, locale);
      petRenderer.engine.dropQuickMessageLetter(botId, locale);
      soundscape.playCue('handoff', { suppressed: false });
    }
    showStageToast(outcome.toastMessage);
    if (outcome.shouldRefresh) {
      const fresh = await orca.plugin.request('botWorld.getState', { locale: getHostLocale() });
      applyIncomingPayload(fresh);
    }
  } catch {
    const reason = localizeDeliveryErrorReason({
      code: 'request_failed',
      locale,
      redactMode,
      kind: 'quick_send',
    });
    showStageToast(s.quickSendFailedToast(reason));
  } finally {
    quickSending = false;
    renderUi();
  }
}

async function handleCopyReplyText(text: string): Promise<void> {
  const ok = await copyTextToClipboard(text);
  if (!ok) return;
  copiedReplyText = text;
  renderUi();
  if (copiedReplyTimer !== null) {
    clearTimeout(copiedReplyTimer);
  }
  copiedReplyTimer = window.setTimeout(() => {
    copiedReplyText = null;
    copiedReplyTimer = null;
    renderUi();
  }, 1800);
}

async function handleReplyNeedsOwnerItem(
  botId: string,
  itemNumber: number,
  answerText: string
): Promise<void> {
  if (replyingItemKey !== null) return;
  const locale = currentLocale();
  const s = tStrings(locale);
  const redactMode = state.payload.redactMode;
  const theme = getThemeConfig(state.payload.activeTheme, locale);

  if (isDemoMode() && demoSession) {
    const res = demoSession.replyNeedsOwnerItem(botId, itemNumber, answerText);
    if (!res) return;
    needsYouDrafts.delete(`${botId}:${itemNumber}`);
    const snap = state.payload.snapshot;
    liveMotion.launchQuickMessageCourier(botId, snap, theme, answerText, redactMode, undefined, locale);
    petRenderer.engine.dropQuickMessageLetter(botId, locale);
    soundscape.playCue('handoff', { suppressed: false });
    const targetDisplay = redactMode
      ? getBotRedactedAlias(botId, snap, locale)
      : scrubAll(res.botName);
    showStageToast(s.needsYouReplySentToast(targetDisplay, itemNumber));
    syncDemoTick(false);
    return;
  }

  if (!state.payload.allowQuickSend) {
    showStageToast(s.needsYouReplyDisabledError);
    return;
  }

  replyingItemKey = `${botId}:${itemNumber}`;
  renderUi();
  try {
    const res = await orca.plugin.request('botWorld.replyNeedsOwnerItem', {
      botId,
      itemNumber,
      answerText,
    });
    const snap = state.payload.snapshot;
    const outcome = await resolveItemReplyResponseOutcome({
      response: res,
      botId,
      itemNumber,
      snapshot: snap,
      locale,
      redactMode,
      answerText,
      copyText: copyTextToClipboard,
    });
    const itemKey = `${botId}:${itemNumber}`;
    if (outcome.clearDraft) {
      needsYouDrafts.delete(itemKey);
    } else if (outcome.preserveTextForDraft && !needsYouDrafts.has(itemKey)) {
      setNeedsYouDraft(itemKey, outcome.preserveTextForDraft);
    }
    if (outcome.launchCourier) {
      liveMotion.launchQuickMessageCourier(botId, snap, theme, answerText, redactMode, undefined, locale);
      petRenderer.engine.dropQuickMessageLetter(botId, locale);
      soundscape.playCue('handoff', { suppressed: false });
    }
    showStageToast(outcome.toastMessage);
    if (outcome.shouldRefresh) {
      const fresh = await orca.plugin.request('botWorld.getState', { locale: getHostLocale() });
      applyIncomingPayload(fresh);
    }
  } catch {
    const reason = localizeDeliveryErrorReason({
      code: 'request_failed',
      locale,
      redactMode,
      kind: 'needs_you',
    });
    showStageToast(s.needsYouReplyFailedToast(reason));
  } finally {
    replyingItemKey = null;
    renderUi();
  }
}

async function toggleRedact(): Promise<void> {
  if (isDemoMode()) {
    demoRedactMode = !demoRedactMode;
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setRedactMode', {
      redactMode: !state.payload.redactMode,
    });
    state.payload = { ...state.payload, redactMode: res.redactMode };
    livePayload = state.payload;
    renderUi();
    if (res.redactMode) {
      const fresh = await orca.plugin.request('botWorld.getState', { locale: getHostLocale() });
      applyIncomingPayload(fresh);
    }
  } catch {
    // Ignore RPC failure
  }
}

async function toggleLanguage(): Promise<void> {
  const nextLanguage: LanguageSetting = nextLanguageSetting(currentLocale());
  if (isDemoMode()) {
    demoLanguageSetting = nextLanguage;
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setLanguage', {
      language: nextLanguage,
      hostLocale: getHostLocale(),
    });
    // The worker rewrites everything it produces (event summaries, stuck alerts, redacted
    // labels) in the new language. Paint once from that fresh state: repainting the old
    // snapshot with new labels showed two languages until the fetch returned.
    try {
      const fresh = await orca.plugin.request('botWorld.getState', { locale: getHostLocale() });
      applyIncomingPayload(fresh);
      return;
    } catch (err) {
      reportUiError('panel', 'botWorld.getState after setLanguage', err);
    }
    state.payload = {
      ...state.payload,
      languageSetting: res.languageSetting,
      locale: res.locale,
    };
    livePayload = state.payload;
    renderUi();
  } catch (err) {
    reportUiError('panel', 'botWorld.setLanguage', err);
  }
}

async function setBotAppearance(botId: string, characterId: CharacterId): Promise<void> {
  if (!isSafeKey(botId)) return;
  if (isDemoMode()) {
    Object.defineProperty(demoAppearances, botId, {
      value: characterId,
      enumerable: true,
      writable: true,
      configurable: true,
    });
    syncDemoTick(false);
    return;
  }
  try {
    const res = await orca.plugin.request('botWorld.setBotAppearance', { botId, characterId });
    state.payload = { ...state.payload, botAppearances: res.botAppearances };
    livePayload = state.payload;
    renderUi();
  } catch {
    // Ignore RPC failure
  }
}

async function triggerRefresh(): Promise<void> {
  if (isDemoMode()) {
    syncDemoTick(true);
    return;
  }
  refreshBtn.disabled = true;
  try {
    const next = await orca.plugin.request('botWorld.refresh', { locale: getHostLocale() });
    applyIncomingPayload(next);
  } catch {
    // Keep existing state when refresh fails
  } finally {
    refreshBtn.disabled = false;
  }
}

/** How long the page may stay blank while the worker reports the saved language. */
const FIRST_PAINT_FALLBACK_MS = 150;

/**
 * Paints the shell after a short delay unless cancelled first: a quick worker gets the page
 * painted in the saved language straight away, a slow or missing one still gets a page.
 * Returns the cancel function.
 */
function scheduleFallbackPaint(): () => void {
  const timer = window.setTimeout(() => renderUi(), FIRST_PAINT_FALLBACK_MS);
  return () => window.clearTimeout(timer);
}

async function boot(): Promise<void> {
  // The first paint waits briefly for the saved language, so the page does not open in the
  // Orca UI language and then flip.
  const cancelFallbackPaint = scheduleFallbackPaint();
  let stateApplied = false;
  reportUiActive(visibilityWatcher.isVisible());
  try {
    orca.on('theme', ({ colorScheme }) => {
      document.documentElement.classList.toggle('light', colorScheme === 'light');
      document.documentElement.classList.toggle('dark', colorScheme === 'dark');
    });

    orca.plugin.on('botWorld.stateUpdated', (payload) => {
      try {
        applyIncomingPayload(payload);
        stateApplied = true;
      } catch (err) {
        reportUiError('panel', 'botWorld.stateUpdated', err);
      }
    });

    const initial = await orca.plugin.request('botWorld.getState', { locale: getHostLocale() });
    if (initial.viewMode === 'pet' || initial.viewMode === 'office') {
      state.lastNonBroadcastViewMode = initial.viewMode;
    }
    void fetchLiveCreatorAssets().catch(() => {});
    if (!stateApplied) {
      applyIncomingPayload(initial);
      stateApplied = true;
    }
  } catch (err) {
    reportUiError('panel', 'boot', err);
  } finally {
    cancelFallbackPaint();
    if (!stateApplied) renderUi();
  }
}

const handleGestureUnlock = (): void => {
  if (activeSoundMode() !== 'off' && !soundscape.isUnlocked()) {
    if (soundscape.unlockFromUserGesture()) {
      studioSoundscape.refresh();
      const displayTs = replay.isReplay
        ? replay.cursorMs
        : state.payload.snapshot.capturedAt > 0
          ? state.payload.snapshot.capturedAt
          : Date.now();
      const phase = resolveAtmospherePhase(activeAtmosphereMode(), displayTs);
      const wKind = resolveWeatherKind(activeWeatherMode(), phase, state.payload.activeTheme);
      soundscape.updateAmbientContext(wKind, phase, state.payload.activeTheme);
    }
  }
};

const handleKeyDown = (ev: KeyboardEvent): void => {
  if(rhythmPractice.isOpen)return;
  if(officeMap.open||officeMenu.open||holidayMenu.open)return;
  handleGestureUnlock();
  const modalOpen = state.shortcutsOpen || state.reportOpen || state.raidOpen || state.zonesOpen || state.creatorOpen;
  if (shouldIgnoreShortcutEvent(ev, { modalOpen })) return;
  const anyModalOpen = modalOpen || state.theaterOpen;
  if (state.theaterOpen && shouldIgnoreShortcutEvent(ev, { modalOpen: anyModalOpen })) return;
  if (!anyModalOpen && ownerAvatar.roaming && activeViewMode() === 'office') {
    if (ownerAvatar.setMoveKey(ev.key, true)) {
      ev.preventDefault();
      syncOwnerRoamLoop();
      return;
    }
  }
  const action = mapKeyToShortcutAction(ev.key, { isEditor: false, modalOpen: anyModalOpen });
  if (!action) return;
  switch (action) {
    case 'toggleTheme': {
      void switchTheme(nextThemeId(state.payload.activeTheme)).catch(() => {});
      break;
    }
    case 'toggleRedact':
      void toggleRedact().catch(() => {});
      break;
    case 'toggleLanguage':
      void toggleLanguage().catch(() => {});
      break;
    case 'cycleAtmosphere':
      void cycleAtmosphere().catch(() => {});
      break;
    case 'cycleWeather':
      void cycleWeather().catch(() => {});
      break;
    case 'toggleSound':
      void cycleSound(true).catch(() => {});
      break;
    case 'toggleDemo':
      if (isDemoMode()) exitDemoMode();
      else enterDemoMode();
      break;
    case 'toggleReport':
      toggleReportModal();
      break;
    case 'takePhotoCard':
      void triggerPhotoCardSnapshot().catch(() => {});
      break;
    case 'toggleZones':
      toggleZonesVisibility();
      break;
    case 'focusUrgent':
      cycleFocusSpotlight();
      break;
    case 'toggleFollowCam':
      toggleFollowCam();
      break;
    case 'resetCamera':
      renderer.resetCamera();
      break;
    case 'focusSearch':
      ev.preventDefault();
      searchInput.focus();
      searchInput.select();
      break;
    case 'toggleCollabNetwork':
      state.showCollabNetwork = !state.showCollabNetwork;
      renderUi();
      break;
    case 'toggleViewMode':
      void toggleViewMode().catch(() => {});
      break;
    case 'toggleBroadcast':
      void toggleBroadcastMode().catch(() => {});
      break;
    case 'toggleCreatorStudio':
      toggleCreatorStudioModal();
      break;
    case 'toggleRaid':
      toggleRaidModal();
      break;
    case 'toggleTheater':
      toggleTheaterModal();
      break;
    case 'toggleRoam':
      void toggleRoamMode().catch(() => {});
      break;
    case 'highFiveNearby':
      void triggerOwnerProximityInteraction('high_five').catch(() => {});
      break;
    case 'handCoffeeNearby':
      void triggerOwnerProximityInteraction('coffee').catch(() => {});
      break;
    case 'toggleHelp':
      state.shortcutsOpen = !state.shortcutsOpen;
      if (state.shortcutsOpen) {
        ownerAvatar.clearKeys();
        state.reportOpen = false;
        state.zonesOpen = false;
        state.creatorOpen = false;
        state.raidOpen = false;
        state.theaterOpen = false;
        renderReportModal();
        renderZonesManager();
        renderCreatorStudio();
        renderRaidModal();
        renderTheaterModal();
      }
      renderShortcutsHelp();
      syncChromeLocale(currentLocale());
      break;
    case 'closeOrClearSelection':
      if (typeof document !== 'undefined' && document.activeElement === searchInput) {
        state.searchQuery = '';
        searchInput.value = '';
        searchInput.blur();
        renderUi();
      } else if (state.theaterOpen) {
        state.theaterOpen = false;
        renderTheaterModal();
        syncChromeLocale(currentLocale());
      } else if (state.raidOpen) {
        state.raidOpen = false;
        renderRaidModal();
        syncChromeLocale(currentLocale());
      } else if (state.creatorOpen) {
        state.creatorOpen = false;
        state.creatorStatusMessage = null;
        renderCreatorStudio();
        syncChromeLocale(currentLocale());
      } else if (state.zonesOpen) {
        state.zonesOpen = false;
        renderZonesManager();
        syncChromeLocale(currentLocale());
      } else if (state.reportOpen) {
        state.reportOpen = false;
        renderReportModal();
        syncChromeLocale(currentLocale());
      } else if (state.shortcutsOpen) {
        state.shortcutsOpen = false;
        renderShortcutsHelp();
        syncChromeLocale(currentLocale());
      } else if (isBroadcastMode()) {
        void exitBroadcastMode().catch(() => {});
      } else if (timelapse.active) {
        timelapse.stop();
        syncTimelapseLoop();
        renderUi();
      } else if (theaterEngine.isActive()) {
        exitGitTheater();
      } else if (renderer.camera.followBotId !== null) {
        renderer.camera.releaseFollow();
        updateCameraHud(currentLocale());
        renderer.renderNow();
      } else if (isFilterActive(state.filterPreset, state.searchQuery)) {
        state.filterPreset = 'all';
        state.searchQuery = '';
        searchInput.value = '';
        renderUi();
      } else {
        state.selectionCleared = true;
        state.selectedBotId = null;
        renderUi();
      }
      break;
  }
};

const handleKeyUp = (ev: KeyboardEvent): void => {
  ownerAvatar.setMoveKey(ev.key, false);
};

const handleWindowBlur = (): void => {
  captureMenu.reactions?.handleOperatorBlur();
  syncReactionOperator();
  ownerAvatar.clearKeys();
};

const visibilityWatcher = watchDocumentVisibility((visible) => {
  reportUiActive(visible);
  syncReactionOperator();
  if(!visible){ownerAvatar.clearKeys();deliverables.sync(null);}
  ownerIdleRoam.sync();
  renderer.setPageVisible(visible);
  petRenderer.setPageVisible(visible);
  syncOwnerRoamLoop();
  syncTimelapseLoop();
  syncDemoInterval();
  syncRaidLoop();
  syncTheaterLoop();
  if(visible&&!isDemoMode())renderUi();
  if (visible && isDemoMode() && !replay.isReplay) {
    syncDemoTick(false);
  }
});

const idleRoamObstacles=()=>ownerIdleObstacles(liveMotion,state.payload.tokenBoard?.point);
const ownerIdleRoam=bindOwnerIdleRoam(window,{
  allowed:()=>!state.payload.roomVirtualOwnerActive&&visibilityWatcher.isVisible()&&(document.hasFocus()||captureOwnerPublisher.active)&&
    activeViewMode()==='office'&&!isDemoMode()&&!state.payload.redactMode&&state.payload.snapshot.runtime.connected&&
    Boolean(ownerPetalTheme())&&!ownerSofaPreference.active&&!ownerSofaPreference.saving&&!ownerAvatar.facility&&
    !officeMenu.life.active&&!liveMotion.ownerSocial&&!officeMap.open&&!officeMenu.open&&!holidayMenu.open&&
    !captureMenu.isOpen&&!liveConsole.dialog.open&&!rhythmPractice.isOpen&&!state.shortcutsOpen&&!state.reportOpen&&
    !state.raidOpen&&!state.zonesOpen&&!state.creatorOpen&&!state.theaterOpen,
  tryWalk:()=>{
    const theme=ownerPetalTheme();
    if(!theme)return false;
    ownerAvatar.configurePetalFloor(theme.designSize);
    const from=ownerAvatar.autoFoot;
    if(!from)return false;
    const route=ownerIdleRoute(from,Math.random(),idleRoamObstacles());
    return !!route&&ownerAvatar.startAutoWalk(route);
  },
  walking:()=>ownerAvatar.autoWalking,
  cancel:()=>ownerAvatar.cancelAutoWalk(),
  pathClear:()=>{
    const segment=ownerAvatar.autoSegment;
    return !!segment&&ownerIdleSegmentClear(segment[0],segment[1],idleRoamObstacles());
  },
  changed:()=>{syncOwnerRoamLoop();renderUi();sampleLiveOwner(true);},
  manualActivity:signalOwnerManualActivity,
});

window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
window.addEventListener('blur', handleWindowBlur);
window.addEventListener('focus', syncReactionOperator);
window.addEventListener('pointerdown', handleGestureUnlock);

let cleanedUp = false;
function cleanup(): void {
  if (cleanedUp) return;
  cleanedUp = true;
  reportUiActive(false);
  rhythmPractice.dispose();
  ownerIdleRoam.dispose();
  visibilityWatcher.dispose();
  clearDemoReplyTimers();
  if (demoTimerId !== null) {
    clearInterval(demoTimerId);
    demoTimerId = null;
  }
  if (raidTimerId !== null) {
    clearInterval(raidTimerId);
    raidTimerId = null;
  }
  if (reportCopiedTimer !== null) {
    clearTimeout(reportCopiedTimer);
    reportCopiedTimer = null;
  }
  if (standupCopiedTimer !== null) {
    clearTimeout(standupCopiedTimer);
    standupCopiedTimer = null;
  }
  if (copiedReplyTimer !== null) {
    clearTimeout(copiedReplyTimer);
    copiedReplyTimer = null;
  }
  if (followNoticeTimer !== null) {
    clearTimeout(followNoticeTimer);
    followNoticeTimer = null;
  }
  if (stageToastTimer !== null) {
    clearTimeout(stageToastTimer);
    stageToastTimer = null;
  }
  if (timelapseTimerId !== null) {
    cancelAnimationFrame(timelapseTimerId);
    timelapseTimerId = null;
  }
  if (ownerRoamRafId !== null) {
    cancelAnimationFrame(ownerRoamRafId);
    ownerRoamRafId = null;
  }
  ownerAvatar.clearKeys();
  needsYouDrafts.clear();
  timelapse.stop();
  exitGitTheater(true);
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('keyup', handleKeyUp);
  window.removeEventListener('blur', handleWindowBlur);
  window.removeEventListener('focus', syncReactionOperator);
  window.removeEventListener('pointerdown', handleGestureUnlock);
  studioSoundscape.dispose();
  soundscape.dispose();
  tooltipController.dispose();
  liveScene.dispose();
  captureMenu.dispose();
  liveConsole.dispose();
  broadcastBar.dispose();
  petRenderer.dispose();
  holidayMenu.destroy();
  clearInterval(liveOwnerObserver);
  captureOwnerPublisher.setActive(false);
  officeMenu.destroy();
  deliverables.sync(null);
  qqMusicView.close();
  renderer.dispose();
}

window.addEventListener('beforeunload', cleanup);
window.addEventListener('pagehide', cleanup);

void boot().catch((err) => reportUiError('panel', 'boot', err));
