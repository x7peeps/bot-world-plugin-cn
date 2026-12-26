import {ArtifactMediaClient,type ArtifactMediaReader} from './artifact-media-client.ts';
import {ArtifactDisplayClock} from './delivery-media.ts';
import {StudioPhotoAlbumPainter} from './studio-photo-album-paint.ts';
import type {StudioAlbumView} from './studio-photo-album.ts';
import {LIVE_FEEDBACK_COPY} from './i18n-local-reactions.ts';
import {safeReactionFeedback,type ReactionFeedback} from './local-reaction-policy.ts';
import {liveHelperKind,liveHelperLabel} from './live-office-helpers.ts';
import {PublicLines,type PublicWork} from './public-work.ts';
import {sampleTransfer,TRANSFER_MS,type LiveTransfer} from './live-transfers.ts';
import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {safeVoteView,type VoteView} from './room-vote.ts';
import {guestAnimationNeeded,guestNextWake,type LiveGuest} from './live-guests.ts';
import {GuestWalk} from './guest-walk.ts';
import {clearGuestAvatars,paintGuests,paintGuestLabels} from './guest-paint.ts';
import type {OwnerVisit} from './owner-visit.ts';
import {OwnerVisitor,paintOwnerVisitor,paintVisitLabel} from './owner-visit-paint.ts';
import {PUBLIC_WORK_COPY} from './i18n-public-work.ts';
import type {DeliveryShowcase} from './delivery-showcase.ts';
import {boardArea,paintShowcase,paintOptionalDisplay} from './showcase-paint.ts';
import {DISPLAY_IDS,DEFAULT_DISPLAY_INVENTORY,visibleDecorations,decorationKey,inventoryTreeAnchor,displayAnchor,displayVisible,displayHasImplicitAnchor,isDisplayId,findDisplayPlacement,placeDisplay,readDisplayInventory,snapDisplayPoint,storeDisplay,type DisplayId,type DisplayInventory} from './display-inventory.ts';
import {photoStudioFrame,type PhotoStudioSetting,type PhotoStudioFrame} from './photo-studio-backdrops.ts';
import {paintPhotoStudioBackdrop} from './photo-studio-art.ts';
import {photoVisibleSolidRects} from './photo-studio-depth.ts';
import {paintMovedFixtures} from './office-fixture-backdrop.ts';
import {paintMovedDecorations} from './office-decor-backdrop.ts';
import {officeObjectGeometry,isOfficeObjectMovable,isRoomDecorationId,startupRoomObjects,type StartupRoomObjectId,type LayoutRect} from './office-layout.ts';
import {DEFAULT_OFFICE_FIXTURES,OFFICE_FIXTURES,fixtureAt,fixtureDelta,isOfficeFixtureId,withinRect,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import {LAYOUT_COPY,layoutObjectLabel} from './i18n-office-layout.ts';
import {crossedLayoutDragThreshold} from './direct-layout-gesture.ts';
import {preservesRoomAccess,roomAccessPaths} from './room-physical.ts';
import {publicPhotoMedia,type PhotoMediaStore,type PhotoMediaView} from './photo-media.ts';
import {photoVisitPose,safeOfficePhotoFrame,type OfficePhotoFrame} from './office-photo-visits.ts';
import {paintPhotoLocalCard} from './photo-local-card.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from './photo-layout-contract.ts';
import {paintPhotoExhibit,restorePhotoFloor,paintPhotoGrip,photoGripPart,PHOTO_PLACEMENT_COPY,type PhotoExhibitStyle} from './photo-exhibit.ts';
import {officeThemeWithLayout,photoOfficeFloorPlan,moveOfficeFixture,movedFixtureBodies,allFixtureBodies,decorationBodies,floorWithoutDecoration,placedInventoryFeet,withInventoryFloor,type PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {readAdvisorPublicVisual,type AdvisorPublicVisual} from './advisor-gesture-policy.ts';
import {publicBotRoleLabel,rosterPublicBotRole} from './i18n-public-bot-roles.ts';
import {advisorBadgePlacement,advisorPose,paintAdvisorGesture} from './advisor-gesture-paint.ts';
import {QqRecordStatusHint} from './qq-record-status-hint.ts';
import {OfficeFrameClock,OFFICE_TAB_FALLBACK_MS,CAPTURE_FALLBACK_MS,shouldKeepOfficeRendering} from './office-frame-clock.ts';
import {ownerGestureNod,paintLocalReaction,paintOwnerReactionBeat} from './local-reaction-paint.ts';
import {safeLocalReaction,safeOperatorReaction,safeOwnerReactionPulse,safePublishedRoomAnswer,type LocalReaction,type OperatorReaction,type OwnerReactionPulse,type PublishedRoomAnswer} from './local-reaction-policy.ts';
import {tokenBoardDisplay,exactTokenBoard,snapTokenBoard,type TokenBoardDisplay} from './token-board.ts';
import {paintTokenBoard,tokenBoardPart} from './token-board-paint.ts';
import {officePropBody,officePropClear,inventoryPropClear,exactVersionBoard,releaseBoardPart,snapVersionBoard,STATIC_OFFICE_PROPS} from './office-prop-placement.ts';
import {VERSION_BOARD_COPY} from './i18n-version-board.ts';
import {readVersionBoardDisplay,versionBoardBody,versionBoardPoint,type VersionBoardDisplay} from './version-board.ts';
import {MOVIE_BOARD_IDS,movieBillboardBody,movieBillboardPositions,movieBoardPart,paintMovieBoardGrip,snapMovieBoard,type MovieBoardId,type MovieBoardPlacements} from './movie-billboards.ts';
import type {PublicMoviePosters} from './movie-poster-store.ts';
import {MOVIE_PLACEMENT_COPY} from './i18n-movie-billboards.ts';
import {paintMovieBillboards} from './movie-billboards-paint.ts';
import {paintVersionBoard,paintBoardSwapHelper} from './version-board-paint.ts';
import {BoardSwapJourney} from './version-board-swap.ts';
import {TOKEN_BOARD_COPY} from './i18n-token-board.ts';
import {sampleLiveOwnerWalk} from './live-owner-pose.ts';
import {paintOwnerSofaRest} from './owner-sofa-paint.ts';
import {OfficeRenderRecovery,type OfficeFault} from './office-render-recovery.ts';
import {qqMusicHint,qqMusicLook,safeQqMusic,type QqMusicDisplay} from './qq-music.ts';
import type {CaptureVisualLayer} from './live-visual-contract.ts';
import {isRecordPlayerPoint,recordGesture,recordPoint} from './record-player.ts';
import {paintRecordPlayer} from './record-player-paint.ts';
import {paintPublicDialogueLog,type PublicDialogueLog} from './public-dialogue-log.ts';
import {BroadcastReportPainter} from './broadcast-report-paint.ts';
import {DeliveryPreviewPainter} from './delivery-preview-paint.ts';
import {deliveryPreviewEffect,placeDeliveryPreview,placeDeliveryCards,readPreviewVisual,type DeliveryPreview} from './delivery-preview.ts';
import {placeDeliverablePin,type DeliverableAnchor} from './deliverables-view.ts';
import { HOLIDAY_ART, type HolidayTheme } from './holiday-art.ts';
import type { HolidayId } from './holiday-calendar.ts';
import { paintHolidayRoom } from './holiday-room.ts';
import {StudioChristmas,type SantaTarget} from './studio-christmas.ts';
import {paintStudioChristmas,paintStudioTree,paintChristmasCheer} from './studio-christmas-art.ts';
import { paintBotOutfit, paintOwnerOutfit } from './holiday-outfit.ts';
import { shortToolName } from './i18n-office-canvas.ts';
import { VerticalWalkFrames, walkFacing, walkFlip } from './walk-facing.ts';
import { speechFont, speechLayout, placeSpeechBubble, speechBody, speechHeadVisible, speechTail } from './speech-layout.ts';
import { ActorNameMetrics } from './actor-labels.ts';
import {mapLevelForBot,safeMapLevel} from './bot-rpg.ts';
import type {OfficeLife} from './office-life.ts';
import {OWNER_DESK_FOOT,OWNER_DESK_LABEL,type OwnerDeskAction,paintOwnerFurniture,paintOwnerDesk,paintPartyActivity} from './owner-scene.ts';
import { actorAt, type ActorHit } from './actor-hit.ts';
import { clipPetalFurniture } from './petal-depth.ts';
import { cargoSpeech, paintPetalCargo, petalCargoKind, type PetalCargo } from './petal-cargo.ts';
import { petalFacilityDrop, resolvePetalDrop,type DeskPlacement } from './petal-seats.ts';
import { petalFacilityAt, type PetalFacility } from './petal-recreation.ts';
import {paintPetalFacilities,paintPetalFacilityAction,paintPetalFacilityHints,paintPetalSocial} from './petal-recreation-paint.ts';
import { fitnessPose, paintFitness, maskIdleGrip } from './fitness-motion.ts';
import {deskActivity,idleForOfficeBreak,isOfficeVisitAway,officeWorkItemOwners,type OfficeBreakVisual} from './office-breaks.ts';
import { paintPetalScreenSpill, PETAL_GLASS_PATH, PETAL_WEATHER_MS, PetalWindowWeather,
  petalBackground, petalLocalWarmth, petalScreenSpillStrength, showsPetalWindows } from './petal-atmosphere.ts';
import type { StudioScreenPlayback } from './studio-screens.ts';
import { createStudioCrewFrame, studioCrewEffects, type CrewSticker, type StudioCrewFrame } from './studio-assistant-gestures.ts';
import { canUseStudioScreens, paintPetalMonitors, paintStudioScreens, petalMonitorStates, STUDIO_SCREEN_ATLAS, STUDIO_SCREEN_TICK_MS, StudioScreens } from './studio-screens.ts';
import { ActorOutlineCache, outlineSourceKey, paintActorOutline, resolveActorOutline } from './actor-outline.ts';
import { paintWorkHands, WorkHandCache, type WorkHandKind } from './work-hands.ts';
import { studioCrewFamily,studioSeatedPose,type StudioCrewSelection } from './studio-assistants.ts';
import type { DeskKeepsake } from '../src/desk-keepsakes.ts';
import type { DeskDrop } from './desk-moves.ts';
import { paintDeskOrnament,paintDeskDisplayShelf } from './desk-keepsake-paint.ts';
import { buildDeskDisplays,type DeskDisplay,type DeskOrnamentSpot } from './desk-display.ts';
import { scrubAll } from '../src/redact.ts';
import {
  type AtmosphereMode,
  type AtmospherePhase,
  type BotActivityStatus,
  type BotRpgProfile,
  type BotState,
  type CharacterId,
  type DeskCoordinate,
  type StuckAlert,
  type TeamZone,
  type ThemeId,
  type UiLocale,
  type WeatherKind,
  type WeatherMode,
  type WorldSnapshot,
  botStatusLabel,
  clampDeskCoordinate,
  isSafeKey,
  isValidCharacterId,
  isWorkerUnverifiableWarning,
  isWorkerVisibleOnStage,
} from '../src/types.ts';
import {
  CHARACTER_SPECS,
  OFFICE_MONITOR_SEAT_SCALE,
  OFFICE_ADJACENT_HELPER_SCALE,
  officeSeatTag,
  type SeatedSeatOffset,
  type ThemeConfig,
  getThemeConfig,
  resolveActorSprite,
  resolveCharacterIdWithPrefs,
  resolveCharacterSpritePath,
  resolveSeatedSeatOffset,
  resolveThemeAssetPath,
} from './assets-catalog.ts';
import {
  CAMERA_ZOOM_STEP,
  CameraController,
  FOCUS_SPOTLIGHT_ZOOM,
  type StageViewport,
  type ViewportTransform,
  composeViewportTransform,
  createStageViewport,
} from './camera.ts';
import type { CollabEdge } from './collab-network.ts';
import {
  type BossRaidEngine,
  type BossRaidStepInput,
  paintBossRaidLayer,
} from './boss-raid.ts';
import {
  type GitTheaterEngine,
  paintGitTheaterLayer,
} from './git-theater.ts';
import { validateCustomAssetDataUrl } from './creator-studio.ts';
import { tStrings } from './i18n.ts';
import {
  type BubbleKind,
  type CarryProp,
  type Facing,
  type FlyingCourier,
  type FlyingProp,
  type HuddleSparkle,
  MAX_BUBBLES,
  visibleMotionBubbles,
  MAX_COURIERS,
  MAX_PARTICLES,
  type MilestoneBanner,
  type MotionDirector,
  type Particle,
  type Rect,
  type ReplayController,
  type SpeechBubble,
  hasErrorDeskBeacon,
} from './motion.ts';
import { officeBreakActorMotion, paintOfficeBreakProps } from './office-break-effects.ts';
import type { OwnerRipple } from './owner-avatar.ts';
import { stuckAlertByBotMap } from './watchdog.ts';
import { WeatherSystem, resolveWeatherKind } from './weather.ts';
import { formatZoneDisplayLabel, zoneColorPalette } from './zones.ts';

const BOT_SPRITE_DESIGN_PX = 90;
const WORKER_SPRITE_DESIGN_PX = 74;
export const CANVAS_FONT_FAMILY =
  '"Pretendard", "Apple SD Gothic Neo", "Inter", system-ui, sans-serif';

function designToScreen(vt: ViewportTransform, dx: number, dy: number): [number, number] {
  return [vt.originX + dx * vt.scale, vt.originY + dy * vt.scale];
}

function spriteBounds(
  vt: ViewportTransform,
  footX: number,
  footY: number,
  baseDesignPx: number,
  scale: number,
  anchor: [number, number],
  yBobPx: number
): Rect {
  const w = baseDesignPx * scale * vt.scale;
  const h = baseDesignPx * scale * vt.scale;
  const [sx, sy] = designToScreen(vt, footX, footY);
  return [sx - w * anchor[0], sy - h * anchor[1] + yBobPx, w, h];
}

function rectOverlapArea(a: Rect, b: Rect): number {
  const ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const oy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function classifyToolGlyph(tool: string | null): string {
  if (!tool) return '⚙';
  const lower = tool.toLowerCase();
  if (['bash', 'run_command', 'execute', 'cmd', 'exec'].includes(lower)) return '>_';
  if (['edit', 'write', 'edit_file', 'write_file'].includes(lower)) return '✎';
  if (['read', 'grep', 'glob', 'read_file', 'search_web', 'web'].includes(lower)) return '🔍';
  return '⚙';
}

function shortProvider(provider: string): string {
  if (provider === 'antigravity') return 'agy';
  return provider;
}

export function statusBadgeStyle(
  status: BotActivityStatus,
  redactMode: boolean,
  locale: UiLocale = 'en'
): { text: string; bg: string; fg: string } {
  const s = tStrings(locale);
  switch (status.kind) {
    case 'Working': {
      const text =
        redactMode || !status.tool || status.tool.length === 0
          ? s.badgeWorking
          : `▶ ${scrubAll(shortToolName(status.tool, locale))}`;
      return { text, bg: '#1d4ed8', fg: '#ffffff' };
    }
    case 'Idle':
      return { text: s.badgeIdle, bg: 'rgba(22, 101, 52, 0.9)', fg: '#dcfce7' };
    case 'WaitingAnswer':
      return { text: s.badgeWaiting, bg: '#b45309', fg: '#fef3c7' };
    case 'Blocked':
      return { text: s.badgeBlocked, bg: '#ea580c', fg: '#ffffff' };
    case 'NeedsOwner': {
      return { text: s.badgeNeedsYou(status.optionsCount), bg: '#eab308', fg: '#422006' };
    }
    case 'Error':
      return { text: s.badgeError, bg: '#dc2626', fg: '#ffffff' };
    case 'Paused':
      return { text: s.badgePaused, bg: '#475569', fg: '#e2e8f0' };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  let out = '';
  for (const ch of chars) {
    if (ctx.measureText(`${out}${ch}…`).width > maxWidth) {
      return `${out}…`;
    }
    out += ch;
  }
  return out;
}

function bubbleColors(kind: BubbleKind): { bg: string; border: string; fg: string } {
  switch (kind) {
    case 'Normal':
      return { bg: 'rgba(250, 250, 250, 0.95)', border: 'rgba(63, 63, 70, 0.8)', fg: '#18181b' };
    case 'Question':
      return { bg: 'rgba(239, 246, 255, 0.95)', border: 'rgba(59, 130, 246, 0.92)', fg: '#1e3a8a' };
    case 'Alert':
      return { bg: 'rgba(254, 242, 242, 0.96)', border: 'rgba(239, 68, 68, 0.92)', fg: '#7f1d1d' };
    case 'Success':
      return { bg: 'rgba(240, 253, 244, 0.96)', border: 'rgba(34, 197, 94, 0.92)', fg: '#14532d' };
    case 'Boss':
      return { bg: 'rgba(254, 252, 232, 0.96)', border: 'rgba(234, 179, 8, 0.92)', fg: '#713f12' };
  }
}

export function resolveAtmospherePhase(
  mode: AtmosphereMode,
  timestampMs: number
): AtmospherePhase {
  if (mode === 'day' || mode === 'sunset' || mode === 'night') return mode;
  const ts = Number.isFinite(timestampMs) ? timestampMs : Date.now();
  const hour = new Date(ts).getHours();
  if (hour >= 7 && hour <= 16) return 'day';
  if (hour >= 17 && hour <= 19) return 'sunset';
  return 'night';
}

const IDLE_Z_THRESHOLD_MS = 5 * 60_000;

function isBotLongIdle(bot: BotState, phase: AtmospherePhase, displayTimestampMs: number): boolean {
  if (bot.status.kind !== 'Idle') return false;
  if (phase === 'night') return true;
  if (bot.lastActivityAt === null || !Number.isFinite(bot.lastActivityAt)) return false;
  return displayTimestampMs - bot.lastActivityAt >= IDLE_Z_THRESHOLD_MS;
}

export type StageOwnerAvatarInput = {
  roaming: boolean;
  x: number;
  y: number;
  facing: Facing;
  walkPhase: number;
  isMoving: boolean;
  ripple: OwnerRipple | null;
  nearbyBotId: string | null;
  ownerTag: string;
  facility?: PetalFacility;
  facilitySlot?:number;
  ownerLongSofa?:boolean;
  ownerSofaResting?:boolean;
  recreation?: OfficeBreakVisual;
};

export type StageRenderInput = {
  /** Derived from the device calendar, never the replay or task timestamp. */
  holiday?: HolidayId | null;
  christmasPreview?:boolean;
  christmasPaused?:boolean;
  /** Test harness may use an independent visual-only clock with no task authority. */
  christmasClock?:()=>number;
  snapshot: WorldSnapshot;
  themeId: ThemeId;
  atmosphereMode?: AtmosphereMode;
  weatherMode?: WeatherMode;
  displayTimestampMs?: number;
  selectedBotId: string | null;
  redactMode: boolean;
  /** Private presentation only; desktop capture cannot adopt this source. */
  publishRecordPlayer?:boolean;
  botAppearances: Record<string, CharacterId>;
  customDeskPositions?: Readonly<Record<string, DeskCoordinate>>;
  deskKeepsakes?: Readonly<Record<string, DeskKeepsake>>;
  /** Read-only closed cosmetic IDs keyed by anonymous rendered slot. */
  deskProfiles?:Readonly<Record<string,Pick<BotRpgProfile,'equippedProp'>>>;
  rpgProfiles?: Readonly<Record<string, BotRpgProfile>>;
  publicWork?:readonly PublicWork[];
  publicDialogueLog?:PublicDialogueLog;
  publicDialogueReady?:boolean;
  liveTransfers?:readonly LiveTransfer[];
  liveGuests?:readonly LiveGuest[];
  showRoomGuests?:boolean;
  ownerVisit?:OwnerVisit;
  deliveryShowcase?:DeliveryShowcase;
  displayInventory?:DisplayInventory|null;
  showBotLevels?:boolean;
  /** Read-only live/capture input, with anonymous stage IDs and level scalars only. */
  botLevels?:Readonly<Record<string,number>>;
  officeLife?: OfficeLife;
  ownerAvatar?: StageOwnerAvatarInput | null;
  /** Only the anonymous live plane may supply a projected desk action. */
  projectedOwnerDesk?:OwnerDeskAction;
  tokenBoard?:TokenBoardDisplay|null;
  versionBoard?:VersionBoardDisplay|null;
  versionBoardPlacement?:readonly [number,number]|null;
  movieBoardPlacements?:MovieBoardPlacements|null;
  photoLayout?:unknown;
  officeFixtures?:OfficeFixturePlacements|null;
  layoutEditing?:boolean;
  photoVisitors?:OfficePhotoFrame|null;
  photoStudio?:PhotoStudioSetting|null;
  photoAlbum?:StudioAlbumView|null;
  photoMedia?:PhotoMediaStore;
  publicPhotoMedia?:PhotoMediaView;
  versionBoardEditable?:boolean;
  showMovieBillboards?:boolean;
  approvedMoviePosters?:PublicMoviePosters|null;
  deliveryPreview?:DeliveryPreview|null;
  expandDeliveryReports?:boolean;
  localReaction?:LocalReaction|null;
  localReactionPulse?:OwnerReactionPulse|null;
  reactionFeedback?:ReactionFeedback|null;
  viewerWelcome?:LocalReaction|null;
  roomPublishedAnswer?:PublishedRoomAnswer|null;
  roomVote?:VoteView;
  advisor?:AdvisorPublicVisual;
  motion: MotionDirector;
  replay?: ReplayController | null;
  locale?: UiLocale;
  filterMatchedBotIds?: ReadonlySet<string> | null;
  showCollabNetwork?: boolean;
  collabEdges?: readonly CollabEdge[];
  mvpBotId?: string | null;
  zones?: readonly TeamZone[];
  showZones?: boolean;
  timelapseActive?: boolean;
  customBackground?: string | null;
  customAvatars?: Readonly<Record<string, string>>;
  stuckAlerts?: readonly StuckAlert[];
  bossRaid?: BossRaidEngine | null;
  bossRaidSuppressed?: boolean;
  gitTheater?: GitTheaterEngine | null;
};

type HitBox = ActorHit;

type DragCandidate = {
  botId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startDesignX: number;
  startDesignY: number;
  isDragging: boolean;
  currentPos: DeskCoordinate;
  pickedUpMs?: number;
  facing?: Facing;
};

type PanDragState = {
  pointerId: number;
  lastClientX: number;
  lastClientY: number;
  moved: boolean;
};

export type OperatorStageSpeech=Readonly<{slot:number;text:string;until:number}>;

export class StageRenderer {
  private readonly actorNames = new ActorNameMetrics();
  private readonly canvas: HTMLCanvasElement;
  private readonly captureOutput?:Readonly<{width:number;height:number;frameMs:number}>;
  private captureVisual:CaptureVisualLayer|null=null;
  private qqMusic:QqMusicDisplay={state:'unconfigured'};
  private qqExpiryTimer:ReturnType<typeof setTimeout>|null=null;
  private qqExpiryAt=Infinity;
  private readonly qqStatusHelp:QqRecordStatusHint|null;
  private readonly operatorDisplay:boolean;
  private operatorReaction:OperatorReaction|null=null;
  private operatorReactionPulse:OwnerReactionPulse|null=null;
  private operatorAdvisor:AdvisorPublicVisual|null=null;
  private readonly publicLines=new PublicLines();
  private readonly guestWalk=new GuestWalk();
  private readonly ownerVisitor=new OwnerVisitor();
  private guestAlarm:ReturnType<typeof setTimeout>|null=null;
  private guestWakeAt=Infinity;
  private privateBotSpeech:OperatorStageSpeech|null=null;
  private privateSpeechTimer:ReturnType<typeof setTimeout>|null=null;
  private publicOwnerAnswer:PublishedRoomAnswer|null=null;
  private ctx: CanvasRenderingContext2D|null;
  private readonly recovery:OfficeRenderRecovery;
  private backdropWait:ReturnType<typeof setTimeout>|null=null;
  private readonly verticalWalk = new VerticalWalkFrames();
  private readonly imageCache = new Map<string, HTMLImageElement>();
  private readonly failedImagePaths = new Set<string>();
  // Only the finite bundled character atlas can retry. A single transient
  // host reload/404 must not poison an actor for the life of the window.
  private readonly characterImageFailures = new Map<string,{attempts:number;retryAt:number}>();
  private characterRecoveryWake:ReturnType<typeof setTimeout>|null=null;
  private characterPaintFrame:number|null=null;

  private readonly onRecordPlayer?:()=>void;
  private readonly onSelectBot: (botId: string) => void;
  private readonly onHoverBot?: (botId: string | null) => void;
  private readonly onMoveBot?: (botId: string, pos: DeskCoordinate, clearOverride?: boolean, swap?: DeskPlacement['swap']) => void;
  private readonly onCameraChange?: () => void;
  private photoFloor:PhotoOfficeFloorPlan|null=null;
  private basePhotoFloor:PhotoOfficeFloorPlan|null=null;
  private readonly photoArrival?: (slot:number)=>void;
  private photoVisitors:OfficePhotoFrame|null=null;
  private photoRoster:readonly string[]=[];
  private readonly photoAcknowledged=new Set<string>();
  private readonly photoMove?: (point:readonly [number,number]|null)=>boolean|Promise<boolean>;
  private photoSaving=false;
  private photoPreviewKey='';
  private readonly movieBoardMove?: (id:MovieBoardId,point:readonly [number,number]|null)=>boolean|Promise<boolean>;
  private movieSaving=false;
  private readonly versionBoardMove?: (point:readonly [number,number]|null)=>boolean|Promise<boolean>;
  private readonly versionSwapJourney=new BoardSwapJourney();
  private versionPending:readonly [number,number]|null=null;
  private versionSaving=false;
  private readonly tokenBoardMove?: (point:readonly [number,number]|null)=>boolean|Promise<boolean>;
  private readonly liveFloorClick?: (x:number,y:number)=>void;
  private readonly liveOnlyControls:boolean;
  private boardDrag:{pointerId:number;kind:'token'|'version'|'photo-corner'|MovieBoardId;part:'grab'|'reset';startX:number;startY:number;dx:number;dy:number;
    raw:readonly [number,number];snap:readonly [number,number]|null;moving:boolean}|null=null;
  private boardPending:readonly [number,number]|null=null;
  private readonly onDoubleClickFloor?: (normX: number, normY: number) => void;
  private readonly onStrikeBoss?: () => void;
  private readonly artifactPainter=new DeliveryPreviewPainter();
  private readonly artifactMedia:ArtifactMediaClient;
  private readonly artifactDisplayClock=new ArtifactDisplayClock();
  private artifactMediaGroupKey:string|null=null;
  private discardArtifactMedia(){
    this.artifactMedia.clear();this.artifactDisplayClock.clear();this.artifactMediaGroupKey=null;
  }
  private readonly broadcastReport=new BroadcastReportPainter();
  private reportSince=Date.now();
  private artifactSince=Date.now();
  private readonly artifactSurfaceAllowed?:()=>boolean;
  private artifactSurfaceCovered=false;
  private artifact(input:StageRenderInput,now:number){
    // Both office renderers can continue their existing background motion,
    // but the covered ordinary canvas must not consume the operator's
    // approved current media or replay it after the modal closes.
    if(this.artifactSurfaceAllowed?.()===false){
      if(!this.artifactSurfaceCovered){
        this.artifactSurfaceCovered=true;this.artifactSince=now+1;
        this.discardArtifactMedia();this.artifactPainter.clear();this.broadcastReport.clear();
      }
      return null;
    }
    if(this.artifactSurfaceCovered){this.artifactSurfaceCovered=false;this.artifactSince=now+1;}
    const d=input.deliveryPreview,v=readPreviewVisual(d,now);
    return (this.windowVisible||this.captureOutput)&&v&&v.startsAt>=this.artifactSince&&input.themeId==='startup_office'&&
      !input.customBackground&&!input.replay?.isReplay&&!input.timelapseActive&&!input.gitTheater?.isActive()&&
      (!input.redactMode||d?.publicCue===true)&&typeof d?.botId==='string'?{...v,botId:d.botId}:null;
  }
  private readonly deliveryIds?:()=>ReadonlySet<string>;
  private readonly onDeliveryAnchors?:(anchors:readonly DeliverableAnchor[])=>void;
  readonly camera: CameraController;
  readonly weather = new WeatherSystem();
  private readonly petalWeather = new PetalWindowWeather();
  private readonly christmas = new StudioChristmas();
  private christmasTimer:ReturnType<typeof setTimeout>|null=null;
  private readonly albumPainter=new StudioPhotoAlbumPainter(()=>{
    if(this.active&&this.pageVisible&&!this.destroyed&&this.canvas.isConnected){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  });
  private photoStudioTimer:ReturnType<typeof setTimeout>|null=null;
  private photoStudioWakeAt=Infinity;
  private photoStudioAnimating=false;
  private christmasWakeAt=Infinity;
  private petalWeatherVisible = false;
  private lastInput: StageRenderInput | null = null;
  private projectedOwnerWalk:{from:readonly [number,number];to:readonly [number,number];since:number}|null=null;
  private lastViewport: ViewportTransform | null = null;
  private lastStageViewport: StageViewport | null = null;
  private readonly arrange?:{change:(id:StartupRoomObjectId,point:OfficePoint|null)=>boolean;select?:(id:StartupRoomObjectId|null)=>void;anchor?:(at:OfficePoint|null)=>void;result?:(ok:boolean)=>void};
  private arrangementSelection:StartupRoomObjectId|null=null;
  private arrangementDrag:{pointerId:number;id:StartupRoomObjectId;pointer:OfficePoint;start:OfficePoint;from:OfficePoint;raw:OfficePoint;target:OfficePoint|null;key:string;changed:boolean}|null=null;
  private accessCache:{plan:PhotoOfficeFloorPlan;key:string;paths:ReturnType<typeof roomAccessPaths>}|null=null;
  private stockDrag:{id:DisplayId;raw:OfficePoint;target:OfficePoint|null;key:string}|null=null;
  private hitBoxes: HitBox[] = [];
  private studioAssistantHoverBoxes:ReadonlyMap<string,Rect>=new Map();
  private studioCrewHover:StudioCrewSelection|undefined;
  private studioCrewFocus:string|undefined;
  private studioCrewFocusTimer:ReturnType<typeof setTimeout>|null=null;
  private bossHitRect: Rect | null = null;
  private dragCandidate: DragCandidate | null = null;
  private deskDropIntent?: DeskDrop;
  private panDrag: PanDragState | null = null;
  private suppressNextClick = false;
  private pressedBot?:string;
  private readonly previousTouchAction:string;
  private readonly frameClock:OfficeFrameClock;
  private readonly keepOfficeLive:boolean;
  private readonly supportsBackgroundOffice:boolean;
  private ordinaryBackground=false;
  private windowVisible=typeof document==='undefined'||!document.hidden;
  private readonly studioScreens = new StudioScreens();
  private readonly outlineCache = new ActorOutlineCache();
  private readonly workHands = new WorkHandCache();
  private slowFrameStreak = 0;
  private handAnimationsDegraded = false;
  private reduceStudioMotion: MediaQueryList | null = null;
  private screenWake: ReturnType<typeof setTimeout> | null = null;
  private studioScreenVisible = false;
  private lastFrameMs: number | null = null;
  private lastIdleAnimRenderMs = 0;
  private animTick = 0;
  private tickAccumulatorMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private active = true;
  private pageVisible = typeof document !== 'undefined' ? !document.hidden : true;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private bgCacheCanvas: HTMLCanvasElement | null = null;
  private bgCacheCtx: CanvasRenderingContext2D | null = null;
  private bgCacheKey = '';
  private desktopCache: {
    layout:MotionDirector['layout']; roles:StageRenderInput['deskKeepsakes']; xp:StageRenderInput['deskProfiles'];
    artwork:boolean; desks:Map<string,DeskDisplay>;
  } | null = null;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    options: {
      onRecordPlayer?:()=>void;
      artifactMediaReader?:ArtifactMediaReader;
      artifactSurfaceAllowed?:()=>boolean;
      arrange?:StageRenderer['arrange'];
      onPhotoArrival?:(slot:number)=>void;
      onMovePhotoCorner?:(point:readonly [number,number]|null)=>boolean|Promise<boolean>;
      onMoveMovieBoard?:(id:MovieBoardId,point:readonly [number,number]|null)=>boolean|Promise<boolean>;
      onMoveVersionBoard?:(point:readonly [number,number]|null)=>boolean|Promise<boolean>;
      onMoveTokenBoard?:(point:readonly [number,number]|null)=>boolean|Promise<boolean>;
      onLiveFloorClick?:(x:number,y:number)=>void;
      liveOnlyControls?:boolean;
      keepAnimatingWhenHidden?:boolean;
      backgroundOffice?:boolean;
      qqStatusHelp?:boolean;
      readOnlyDisplay?:boolean;
      onSelectBot: (botId: string) => void;
      onHoverBot?: (botId: string | null) => void;
      onMoveBot?: (botId: string, pos: DeskCoordinate, clearOverride?: boolean, swap?: DeskPlacement['swap']) => void;
      onCameraChange?: () => void;
      onDoubleClickFloor?: (normX: number, normY: number) => void;
      onStrikeBoss?: () => void;
      deliveryIds?:()=>ReadonlySet<string>;
      onDeliveryAnchors?:(anchors:readonly DeliverableAnchor[])=>void;
      camera?: CameraController;
      captureOutput?:Readonly<{width:number;height:number;frameMs:number}>;
    }
  ) {
    this.canvas = canvas;
    this.artifactSurfaceAllowed=options.artifactSurfaceAllowed;
    this.artifactMedia=new ArtifactMediaClient(options.artifactMediaReader,()=>{
      if(this.active&&this.pageVisible&&!this.destroyed&&this.canvas.isConnected){this.renderNow();this.ensureAnimationLoopIfNeeded();}
    });
    this.captureOutput=options.captureOutput;
    this.operatorDisplay=!options.readOnlyDisplay&&!options.captureOutput;
    this.qqStatusHelp=options.qqStatusHelp&&!options.readOnlyDisplay&&!options.captureOutput?new QqRecordStatusHint(canvas):null;
    this.keepOfficeLive=shouldKeepOfficeRendering(!!options.captureOutput,options.keepAnimatingWhenHidden===true);
    this.pageVisible=this.keepOfficeLive||this.pageVisible;
    this.supportsBackgroundOffice=options.backgroundOffice===true;
    this.frameClock=new OfficeFrameClock(this.keepOfficeLive,undefined,!options.captureOutput);
    this.ctx = this.canvasContext();
    this.recovery=new OfficeRenderRecovery(canvas,!options.readOnlyDisplay&&!options.captureOutput,
      ()=>this.repairOfficeFrame(),()=>this.active&&this.pageVisible&&!this.destroyed);
    canvas.addEventListener('contextlost',this.handleContextLoss);
    canvas.addEventListener('contextrestored',this.handleContextRestore);
    this.arrange=options.arrange;
    this.tokenBoardMove=options.onMoveTokenBoard;
    this.versionBoardMove=options.onMoveVersionBoard;
    this.movieBoardMove=options.onMoveMovieBoard;
    this.photoMove=options.onMovePhotoCorner;
    this.photoArrival=options.onPhotoArrival;
    this.liveFloorClick=options.onLiveFloorClick;
    this.liveOnlyControls=options.liveOnlyControls===true;
    this.onSelectBot = options.onSelectBot;
    this.onRecordPlayer=options.onRecordPlayer;
    this.onHoverBot = options.onHoverBot;
    this.onMoveBot = options.onMoveBot;
    this.onCameraChange = options.onCameraChange;
    this.onDoubleClickFloor = options.onDoubleClickFloor;
    this.onStrikeBoss = options.onStrikeBoss;
    this.deliveryIds=options.deliveryIds;
    this.onDeliveryAnchors=options.onDeliveryAnchors;
    this.camera = options.camera ?? new CameraController();

    this.previousTouchAction = canvas.style.touchAction;
    if(!options.readOnlyDisplay&&!options.captureOutput){
      canvas.style.touchAction = 'none';
      canvas.addEventListener('lostpointercapture', this.handlePointerCancel);
      this.canvas.addEventListener('click', this.handleClick);
      this.canvas.addEventListener('dblclick', this.handleDoubleClick);
      this.canvas.addEventListener('pointerdown', this.handlePointerDown);
      this.canvas.addEventListener('pointermove', this.handlePointerMove);
      this.canvas.addEventListener('pointerup', this.handlePointerUp);
      this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
      this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
      this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const cr = entries[0]?.contentRect;
        this.resizeCanvas(cr ? { width: cr.width, height: cr.height } : undefined);
        if (this.active && this.pageVisible) this.renderNow();
      });
      this.resizeObserver.observe(this.canvas);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this.handleWindowResize);
      window.addEventListener('focus', this.handleWindowResize);
      window.addEventListener('blur', this.handleBlur);
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reduceStudioMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reduceStudioMotion.addEventListener?.('change', this.handleScreenMotionPreference);
    }
    this.resizeCanvas();
  }

  private canvasContext(){
    try{return this.canvas.getContext('2d');}catch{return null;}
  }
  private readonly handleContextLoss=(event:Event)=>{
    event.preventDefault();this.ctx=null;
    if(this.active&&this.pageVisible)this.failOfficeFrame('graphics');
  };
  private readonly handleContextRestore=()=>{
    this.recovery.healthy();
    if(this.active&&this.pageVisible&&!this.destroyed)this.repairOfficeFrame();
  };
  private failOfficeFrame(reason:OfficeFault){
    if(this.destroyed||!this.active||!this.pageVisible)return;
    this.cancelScreenWake();
    this.stopFrameLoop();
    this.recovery.fail(reason,this.lastInput?.locale??'zh-CN');
  }
  private watchBackdrop(loaded:boolean){
    if(loaded){
      if(this.backdropWait!==null)clearTimeout(this.backdropWait);
      this.backdropWait=null;
    }else if(this.backdropWait===null){
      this.backdropWait=setTimeout(()=>{
        this.backdropWait=null;this.failOfficeFrame('asset');
      },1600);
    }
  }
  clearRenderRecovery(){this.recovery.healthy();}
  private repairOfficeFrame(){
    const input=this.lastInput;
    if(!input||this.destroyed||!this.active||!this.pageVisible)return;
    this.ctx=this.canvasContext();
    if(!this.ctx||this.ctx.isContextLost?.()){this.failOfficeFrame('graphics');return;}
    try{
      this.ctx.reset?.();this.bgCacheKey='';
      for(const path of [resolveThemeAssetPath(input.themeId),petalBackground('night'),petalBackground('sunset')]){
        if(this.failedImagePaths.delete(path))this.imageCache.delete(path);
      }
      // Reapply the latest layout snapshot, not any private or serialized old frame.
      this.update(input);
    }catch{this.failOfficeFrame('graphics');}
  }

  private readonly handleScreenMotionPreference = (): void => {
    this.cancelScreenWake();
    if (this.active && this.pageVisible) this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  };

  private cancelScreenWake(): void {
    if (this.screenWake === null) return;
    clearTimeout(this.screenWake);
    this.screenWake = null;
  }

  // A calm/reduced-motion office can have no frame loop. Wake for a real
  // departure or clear a timed caption even when unchanged polls arrive.
  private scheduleGuestExpiry(guests:readonly LiveGuest[]|undefined,now:number,visit?:OwnerVisit,versionSwapUntil?:number){
    let next=Infinity;
    if(versionSwapUntil&&versionSwapUntil>now&&this.active&&this.pageVisible&&this.canvas.isConnected)next=versionSwapUntil;
    if(visit&&visit.at+12000>now&&this.active&&this.pageVisible&&this.canvas.isConnected)next=Math.min(next,visit.at+12000);
    if(guests?.length&&this.active&&this.pageVisible&&this.canvas.isConnected){
      for(const g of guests)next=Math.min(next,guestNextWake(g,now));
    }
    if(next===this.guestWakeAt)return;
    if(this.guestAlarm!==null)clearTimeout(this.guestAlarm);
    this.guestWakeAt=next;
    this.guestAlarm=Number.isFinite(next)?setTimeout(()=>{
      this.guestAlarm=null;this.guestWakeAt=Infinity;
      if(!this.destroyed&&this.active&&this.pageVisible){this.renderNow();this.ensureAnimationLoopIfNeeded();}
    },Math.max(1,next-now)):null;
  }

  private cancelPhotoStudio(){
    if(this.photoStudioTimer!==null)clearTimeout(this.photoStudioTimer);
    this.photoStudioTimer=null;this.photoStudioWakeAt=Infinity;this.photoStudioAnimating=false;
  }
  private schedulePhotoStudio(frame:Pick<PhotoStudioFrame,'animating'|'nextWakeAt'>|null){
    // A detached stage has no visible audience. Do not retain a timer or
    // revive it after a renderer has been discarded.
    if(!frame||this.destroyed||!this.active||!this.pageVisible||!this.canvas.isConnected){this.cancelPhotoStudio();return;}
    this.photoStudioAnimating=frame.animating;
    if(this.photoStudioWakeAt===frame.nextWakeAt)return;
    if(this.photoStudioTimer!==null)clearTimeout(this.photoStudioTimer);
    this.photoStudioWakeAt=frame.nextWakeAt;
    this.photoStudioTimer=Number.isFinite(frame.nextWakeAt)?setTimeout(()=>{
      this.photoStudioTimer=null;this.photoStudioWakeAt=Infinity;
      if(this.active&&this.pageVisible&&!this.destroyed&&this.canvas.isConnected){this.renderNow();this.ensureAnimationLoopIfNeeded();}
    },Math.max(1,frame.nextWakeAt-Date.now())):null;
  }

  private cancelChristmas(){
    this.christmas.reset();
    if(this.christmasTimer!==null)clearTimeout(this.christmasTimer);
    this.christmasTimer=null;
    this.christmasWakeAt=Infinity;
  }
  private scheduleChristmas(at:number,input:StageRenderInput){
    if(input.christmasClock||this.christmasWakeAt===at)return;
    if(this.christmasTimer!==null)clearTimeout(this.christmasTimer);
    this.christmasWakeAt=at;
    this.christmasTimer=Number.isFinite(at)&&!this.destroyed&&this.active&&this.pageVisible?setTimeout(()=>{
      this.christmasTimer=null;this.christmasWakeAt=Infinity;
      if(this.active&&this.pageVisible&&!this.destroyed){
        this.renderNow();
        this.ensureAnimationLoopIfNeeded();
      }
    },Math.max(1,at-Date.now())):null;
  }

  private readonly handleWindowResize = (): void => {
    this.resizeCanvas();
    if (this.active && this.pageVisible) this.renderNow();
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined') {
      if(document.hidden){this.abortGesture();this.selectArrangement(null);this.arrange?.anchor?.(null);this.qqStatusHelp?.hide();}
      this.setPageVisible(!document.hidden);
    }
  };

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (!active) {
      this.artifactSince=Date.now()+1;this.discardArtifactMedia();this.artifactPainter.clear();this.broadcastReport.clear();
      this.qqStatusHelp?.hide();
      this.cancelChristmas();this.cancelPhotoStudio();this.cancelQqExpiry();this.albumPainter.clear();this.scheduleGuestExpiry(undefined,Date.now());
      this.abortGesture();
      this.cancelScreenWake();
      this.cancelCharacterRecovery();this.cancelCharacterPaint();
      this.stopFrameLoop();
      return;
    }
    this.resizeCanvas();
    if (!this.destroyed && this.pageVisible && this.lastInput) {
      this.renderNow();
      this.ensureAnimationLoopIfNeeded();
    }
  }

  isActive(): boolean {
    return this.active;
  }

  setBackgroundOffice(keep:boolean):void {
    const next=this.supportsBackgroundOffice&&keep;
    if(this.ordinaryBackground===next)return;
    this.ordinaryBackground=next;
    this.setPageVisible(this.windowVisible);
  }

  setPageVisible(visible: boolean): void {
    if(!visible&&!this.captureOutput){this.artifactSince=Date.now()+1;this.discardArtifactMedia();this.artifactPainter.clear();this.broadcastReport.clear();}
    this.windowVisible=visible;
    visible=visible||this.keepOfficeLive||this.ordinaryBackground;
    if (this.pageVisible === visible) return;
    this.pageVisible = visible;
    if (!visible) {
      this.cancelChristmas();this.cancelPhotoStudio();this.cancelQqExpiry();this.albumPainter.clear();this.scheduleGuestExpiry(undefined,Date.now());
      this.abortGesture();
      this.cancelScreenWake();
      this.cancelCharacterRecovery();this.cancelCharacterPaint();
      this.stopFrameLoop();
      return;
    }
    if (!this.destroyed && this.active && this.lastInput) {
      this.resizeCanvas();
      this.renderNow();
      this.ensureAnimationLoopIfNeeded();
    }
  }

  isPageVisible(): boolean {
    return this.pageVisible;
  }

  private characterAssetId(path:string):CharacterId|null {
    const match=/^\.\.\/assets\/characters\/([a-z_]+)\/(?:idle|sit|sit-back)\.png$/.exec(path);
    return match&&isValidCharacterId(match[1])?match[1]:null;
  }
  private cancelCharacterRecovery(){
    if(this.characterRecoveryWake!==null)clearTimeout(this.characterRecoveryWake);
    this.characterRecoveryWake=null;
  }
  private cancelCharacterPaint(){
    if(this.characterPaintFrame!==null)cancelAnimationFrame(this.characterPaintFrame);
    this.characterPaintFrame=null;
  }
  private queueCharacterPaint(){
    if(this.characterPaintFrame!==null||this.destroyed||!this.active||!this.pageVisible)return;
    this.characterPaintFrame=requestAnimationFrame(()=>{
      this.characterPaintFrame=null;
      if(!this.destroyed&&this.active&&this.pageVisible){
        this.renderNow();this.ensureAnimationLoopIfNeeded();
      }
    });
  }
  private scheduleCharacterRecovery(){
    this.cancelCharacterRecovery();
    if(this.destroyed||!this.active||!this.pageVisible||!this.canvas.isConnected)return;
    const now=Date.now(),next=Math.min(...[...this.characterImageFailures.values()].map(v=>v.retryAt).filter(at=>at>now));
    if(!Number.isFinite(next))return;
    this.characterRecoveryWake=setTimeout(()=>{
      this.characterRecoveryWake=null;
      if(!this.destroyed&&this.active&&this.pageVisible&&this.canvas.isConnected){
        this.renderNow();this.ensureAnimationLoopIfNeeded();this.scheduleCharacterRecovery();
      }
    },Math.max(1,next-now));
  }
  private cachedCharacterPose(path:string):{image:HTMLImageElement;path:string}|null{
    const id=this.characterAssetId(path);if(!id)return null;
    for(const pose of ['idle','sit','sit-back']){
      const candidate=`../assets/characters/${id}/${pose}.png`,image=this.imageCache.get(candidate);
      if(image?.complete&&image.naturalWidth>0)return {image,path:candidate};
    }
    return null;
  }
  private loadImage(safePath: string): HTMLImageElement | null {
    if (!safePath.startsWith('../assets/')) {
      const validCustom =
        validateCustomAssetDataUrl(safePath, 'background') ??
        validateCustomAssetDataUrl(safePath, 'avatar');
      if (!validCustom) return null;
    }
    if (this.failedImagePaths.has(safePath)) return null;
    const charId=this.characterAssetId(safePath),failure=this.characterImageFailures.get(safePath);
    if(charId&&failure&&failure.retryAt>Date.now()){if(this.characterRecoveryWake===null)this.scheduleCharacterRecovery();return null;}
    const cached = this.imageCache.get(safePath);
    if (cached) {
      return cached.complete && cached.naturalWidth > 0 ? cached : null;
    }
    if (this.imageCache.size >= 64) {
      for (const key of this.imageCache.keys()) {
        if (key.startsWith('data:')) {
          this.imageCache.delete(key);
          if (this.imageCache.size < 48) break;
        }
      }
    }
    const img = new Image();
    img.onload = () => {
      if (!this.destroyed&&this.imageCache.get(safePath)===img) {
        if(charId){this.characterImageFailures.delete(safePath);this.scheduleCharacterRecovery();this.queueCharacterPaint();return;}
        this.renderNow();
        if (safePath === STUDIO_SCREEN_ATLAS || safePath === PETAL_GLASS_PATH) this.ensureAnimationLoopIfNeeded();
      }
    };
    img.onerror = () => {
      if(this.destroyed||this.imageCache.get(safePath)!==img)return;
      if (!safePath.startsWith('../assets/')) return;
      this.imageCache.delete(safePath);
      if(charId){
        const attempts=Math.min(6,(this.characterImageFailures.get(safePath)?.attempts??0)+1);
        this.characterImageFailures.set(safePath,{attempts,retryAt:Date.now()+[1200,3000,8000,16000,30000,60000][attempts-1]});
        this.scheduleCharacterRecovery();
        return; // the existing temporary frame is already valid
      }
      this.failedImagePaths.add(safePath);
      this.renderNow();
    };
    this.imageCache.set(safePath, img);
    img.src = safePath;
    if(img.complete&&img.naturalWidth>0){if(charId)this.characterImageFailures.delete(safePath);return img;}
    return null;
  }

  private resizeCanvas(contentRect?: { width: number; height: number }): void {
    const rect = this.captureOutput ?? (
      contentRect && contentRect.width > 0 && contentRect.height > 0
        ? contentRect
        : this.canvas.getBoundingClientRect());
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = this.captureOutput?1:Math.max(1, Math.min(2, rawDpr));
    this.dpr = dpr;
    if (rect.width > 0 && rect.height > 0) {
      this.cssW = rect.width;
      this.cssH = rect.height;
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
        this.bgCacheKey = '';
      }
    } else if (this.canvas.width > 0 && this.canvas.height > 0) {
      this.cssW = this.canvas.width / dpr;
      this.cssH = this.canvas.height / dpr;
    }
  }

  update(input: StageRenderInput): void {
    try{this.updateOffice(input);}
    catch{this.lastInput=input;this.failOfficeFrame('graphics');}
  }

  private updateOffice(input:StageRenderInput):void{
    const previous = this.lastInput;
    if((previous&&previous.themeId!==input.themeId)||input.replay?.isReplay||input.timelapseActive||input.gitTheater?.isActive()){
      this.artifactSince=Date.now()+1;this.discardArtifactMedia();this.artifactPainter.clear();this.broadcastReport.clear();
    }
    if(previous?.themeId!==input.themeId||!input.ownerAvatar?.isMoving)this.projectedOwnerWalk=null;
    this.lastInput = input;
    if(!this.arranging()&&(this.arrangementDrag||this.stockDrag||this.arrangementSelection))this.cancelArrangement();
    this.publicLines.update(input.publicDialogueReady?[]:input.publicWork??[],Date.now());
    if(!input.liveGuests?.length||!this.allowsStudioDeskProps(input)){this.guestWalk.clear();clearGuestAvatars(this.guestWalk);}
    if(!input.ownerVisit||!this.allowsStudioDeskProps(input))this.ownerVisitor.clear();
    this.basePhotoFloor=this.allowsStudioDeskProps(input)?photoOfficeFloorPlan(input.photoLayout??DEFAULT_PHOTO_LAYOUT,input.officeFixtures,input.displayInventory):null;
    this.photoFloor=withInventoryFloor(this.basePhotoFloor,input.displayInventory);
    if(this.captureOutput||this.liveOnlyControls){
      this.photoVisitors=this.photoFloor?safeOfficePhotoFrame(input.photoVisitors,this.photoFloor,Date.now()):null;
      this.photoRoster=this.photoVisitors?input.snapshot.botOrder.slice(0,20):[];
      input.motion.reservePhotoVisitors(this.photoVisitors?.traces.map(t=>this.photoRoster[t.slot-1]).filter((id):id is string=>!!id)??[]);
    }
    if (this.allowsStudioDeskProps(input)) input.officeLife?.syncWork(input.snapshot,input.motion);
    if (previous && previous.motion !== input.motion) {
      previous.motion.deskMoves.reset();
      previous.motion.studioAssistants.reset();
    }
    if (previous && (previous.motion !== input.motion || previous.themeId !== input.themeId ||
        input.replay?.isReplay || input.timelapseActive || input.gitTheater?.isActive() ||
        (this.dragCandidate && (!input.snapshot.bots[this.dragCandidate.botId] ||
          input.officeLife?.frame?.bots.has(this.dragCandidate.botId))))) this.abortGesture();
    const locale = input.locale ?? 'en';
    const theme = officeThemeWithLayout(getThemeConfig(input.themeId, locale),this.photoFloor);
    const displayTs = this.resolveDisplayTimestampMs(input);
    const phase = resolveAtmospherePhase(input.atmosphereMode ?? 'auto', displayTs);
    const weatherKind = resolveWeatherKind(input.weatherMode ?? 'auto', phase, input.themeId);
    const petal = this.allowsStudioDeskProps(input);
    this.weather.syncKind(petal?'clear':weatherKind, theme.designSize);
    if(petal && phase!=='day') this.loadImage(petalBackground(phase));
    if(petal && weatherKind!=='clear') this.loadImage(PETAL_GLASS_PATH);
    input.motion.setLocale(locale);
    input.motion.syncLayout(input.snapshot, theme, input.customDeskPositions);
    input.motion.studioAssistants.sync(input.snapshot, input.motion.layout, this.allowsStudioDeskProps(input));
    input.motion.deskMoves.reconcile(input.motion.layout.botDesks, input.customDeskPositions,
      this.desktopDisplays(input,theme), this.allowsDesktopMotion(input), this.deskDropIntent, petal,this.photoFloor?.floor);
    const ownerSofa=petal&&input.ownerAvatar?.ownerLongSofa===true;
    input.motion.reserveStudioFacility(petal?(ownerSofa?'sofa':input.officeLife?.party?.kind==='game'?'arcade':input.ownerAvatar?.facility):undefined,
      petal?input.ownerAvatar?.facilitySlot:undefined,ownerSofa);
    input.motion.syncOfficeBreak(input.snapshot, this.allowsOfficeBreaks(input, Boolean(theme.officeInteractions)));
    if(!petal||!input.ownerAvatar?.roaming)input.motion.ownerSocial=null;
    const screensEnabled = this.allowsStudioScreens(input);
    this.studioScreens.sync(input.snapshot, screensEnabled);
    if (screensEnabled) this.loadImage(STUDIO_SCREEN_ATLAS);
    else this.studioScreenVisible = false;
    if (!this.dragCandidate && this.camera.followBotId) {
      this.syncFollowTarget(input, theme.designSize, false);
    }
    if (this.active && this.pageVisible) {
      this.renderNow();
    }
    this.ensureAnimationLoopIfNeeded();
  }

  refreshCameraLoop(): void {
    if (!this.lastInput) return;
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  }

  private syncFollowTarget(
    input: StageRenderInput,
    designSize: readonly [number, number],
    immediate: boolean
  ): void {
    const fid = this.camera.followBotId;
    if (!fid) return;
    const desk = input.motion.layout.botDesks.get(fid);
    if (!desk) return;
    const pose = input.officeLife?.frame?.bots.get(fid) ?? input.motion.actorPose(`bot:${fid}`, [desk.x, desk.y]);
    this.camera.updateFollowTarget(pose.footX, pose.footY - 22, designSize, immediate);
  }

  focusBot(botId: string): boolean {
    if (!this.lastInput) return false;
    const desk = this.lastInput.motion.layout.botDesks.get(botId);
    if (!desk) return false;
    const theme = getThemeConfig(this.lastInput.themeId, this.lastInput.locale ?? 'en');
    const pose = this.lastInput.officeLife?.frame?.bots.get(botId) ?? this.lastInput.motion.actorPose(`bot:${botId}`, [desk.x, desk.y]);
    this.camera.focusWorldPoint(pose.footX, pose.footY - 22, FOCUS_SPOTLIGHT_ZOOM, theme.designSize, {
      botId,
    });
    if (this.camera.followBotId && this.camera.followBotId !== botId) {
      this.camera.setFollowBot(botId);
    }
    this.onCameraChange?.();
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
    return true;
  }

  toggleFollow(botId: string | null): boolean {
    if (this.camera.followBotId !== null && (botId === null || this.camera.followBotId === botId)) {
      this.camera.releaseFollow();
    } else if (botId) {
      this.camera.setFollowBot(botId);
      if (this.lastInput) {
        const theme = getThemeConfig(this.lastInput.themeId, this.lastInput.locale ?? 'en');
        this.syncFollowTarget(this.lastInput, theme.designSize, false);
      }
    }
    this.onCameraChange?.();
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
    return this.camera.followBotId !== null;
  }

  zoomBy(delta: number): void {
    if (!this.lastInput) return;
    const theme = getThemeConfig(this.lastInput.themeId, this.lastInput.locale ?? 'en');
    this.camera.setZoom(this.camera.targetZoom + delta, theme.designSize, false);
    this.onCameraChange?.();
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  }

  resetCamera(): void {
    this.camera.reset(false);
    this.onCameraChange?.();
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  }

  private resolveDisplayTimestampMs(input: StageRenderInput): number {
    if (typeof input.displayTimestampMs === 'number' && Number.isFinite(input.displayTimestampMs)) {
      return input.displayTimestampMs;
    }
    if (input.replay?.isReplay) {
      return input.replay.cursorMs;
    }
    return input.snapshot.capturedAt > 0 ? input.snapshot.capturedAt : Date.now();
  }

  private resolveWeatherForInput(input: StageRenderInput): {
    phase: AtmospherePhase;
    weatherKind: WeatherKind;
  } {
    const displayTs = this.resolveDisplayTimestampMs(input);
    const phase = resolveAtmospherePhase(input.atmosphereMode ?? 'auto', displayTs);
    const weatherKind = resolveWeatherKind(input.weatherMode ?? 'auto', phase, input.themeId);
    return { phase, weatherKind };
  }

  setOfficePhotoVisitors(frame:OfficePhotoFrame|null,roster:readonly string[]){
    if(this.captureOutput||this.liveOnlyControls||!frame&&!this.photoVisitors)return;
    const now=Date.now();
    this.photoVisitors=frame&&this.photoFloor?safeOfficePhotoFrame(frame,this.photoFloor,now):null;
    this.photoRoster=this.photoVisitors?roster.slice(0,20):[];
    if(!this.photoVisitors)this.photoAcknowledged.clear();
    const ids=this.photoVisitors?.traces.map(t=>this.photoRoster[t.slot-1]).filter((id):id is string=>!!id)??[];
    this.lastInput?.motion.reservePhotoVisitors(ids);
    if(this.lastInput&&this.active&&this.pageVisible){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  }

  private hasActiveOrWorkingAnimation(input: StageRenderInput): boolean {
    if(this.photoVisitors&&this.photoVisitors.at+1800>Date.now())return true;
    if (input.motion.hasActiveAnimations()) return true;
    for (const bot of Object.values(input.snapshot.bots)) {
      if (
        bot.status.kind === 'Working' ||
        bot.status.kind === 'NeedsOwner' ||
        bot.status.kind === 'Blocked' ||
        hasErrorDeskBeacon(bot)
      ) {
        return true;
      }
    }
    return false;
  }

  private allowsDesktopMotion(input:StageRenderInput):boolean {
    return !input.replay?.isReplay&&!input.timelapseActive&&!input.gitTheater?.isActive();
  }

  private desktopDisplays(input:StageRenderInput,theme:ReturnType<typeof getThemeConfig>):Map<string,DeskDisplay> {
    const layout=input.motion.layout, roles=this.allowsDesktopMotion(input)?input.deskKeepsakes:undefined;
    const xp=input.deskProfiles??input.rpgProfiles, artwork=!input.customBackground, cached=this.desktopCache;
    if(cached?.layout===layout&&cached.roles===roles&&cached.xp===xp&&cached.artwork===artwork)return cached.desks;
    const desks=buildDeskDisplays(theme,layout,roles,xp,artwork);
    this.desktopCache={layout,roles,xp,artwork,desks};
    return desks;
  }

  deskDisplayForDetail(id:string):DeskDisplay|undefined|null {
    const input=this.lastInput;
    if(!input||!Object.hasOwn(input.snapshot.bots,id)||!this.allowsDesktopMotion(input))return null;
    return this.desktopDisplays(input,getThemeConfig(input.themeId,input.locale)).get(id);
  }

  private allowsStudioDeskProps(input: StageRenderInput): boolean {
    return input.themeId === 'startup_office' && !input.replay?.isReplay && !input.timelapseActive &&
      !input.gitTheater?.isActive() && !input.customBackground;
  }

  private allowsStudioScreens(input: StageRenderInput): boolean {
    return canUseStudioScreens(input.themeId,input.snapshot.runtime.connected,this.allowsStudioDeskProps(input));
  }

  private allowsOfficeBreaks(input: StageRenderInput, supportedTheme: boolean): boolean {
    return supportedTheme && input.snapshot.runtime.connected && !input.replay?.isReplay &&
      !input.timelapseActive && !input.gitTheater?.isActive() && !input.customBackground;
  }

  private hasAmbientIdleAnimation(input: StageRenderInput): boolean {
    if(input.ownerAvatar?.ownerSofaResting&&!this.reduceStudioMotion?.matches&&this.allowsStudioDeskProps(input))return true;
    const mode = input.atmosphereMode ?? 'auto';
    const displayTs = this.resolveDisplayTimestampMs(input);
    const phase = resolveAtmospherePhase(mode, displayTs);
    let idleCount = 0;
    for (const bot of Object.values(input.snapshot.bots)) {
      if (bot.status.kind === 'Idle') {
        idleCount += 1;
      }
      if (isBotLongIdle(bot, phase, displayTs)) {
        return true;
      }
    }
    const minimum = this.allowsOfficeBreaks(input, Boolean(getThemeConfig(input.themeId).officeInteractions)) ? 1 : 2;
    return idleCount >= minimum && !input.replay?.isReplay;
  }

  private shouldAnimate(input: StageRenderInput): boolean {
    if (!this.active || !this.pageVisible||this.recovery.blocked) return false;
    const now=Date.now();
    if(this.photoStudioAnimating&&this.allowsStudioDeskProps(input)&&!this.reduceStudioMotion?.matches)return true;
    if(input.snapshot.runtime.connected&&!this.reduceStudioMotion?.matches&&this.allowsStudioDeskProps(input)&&!input.replay?.isReplay&&!input.timelapseActive&&
      input.versionBoard?.swap&&displayVisible(input.displayInventory,'version-board')&&readVersionBoardDisplay(input.versionBoard,now)?.swap)return true;
    if(this.photoFloor&&input.ownerVisit&&input.ownerVisit.at+12000>now&&!this.reduceStudioMotion?.matches)return true;
    if((this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&input.liveTransfers?.some(f=>now>=f.at&&now-f.at<TRANSFER_MS))return true;
    if(this.artifact(input,now)||this.publicLines.read(now).length)return true;
    if((this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&this.photoFloor&&
      input.liveGuests?.some(g=>guestAnimationNeeded(g,now))&&!this.reduceStudioMotion?.matches)return true;
    if((this.officeReaction(input,now)||input.viewerWelcome&&safeLocalReaction(input.viewerWelcome,now)||this.approvedOwnerSpeech(input,now)||this.officeReactionPulse(input,now))&&!this.reduceStudioMotion?.matches)return true;
    if(input.ownerAvatar?.ownerSofaResting&&!this.reduceStudioMotion?.matches&&this.allowsStudioDeskProps(input))return true;
    if(this.qqMusic.state==='playing'&&'until' in this.qqMusic&&this.qqMusic.until>Date.now()&&
      (!input.redactMode||input.publishRecordPlayer||this.captureOutput)&&!input.replay?.isReplay&&!this.reduceStudioMotion?.matches&&
      this.allowsStudioDeskProps(input))return true;
    if(input.holiday==='christmas'&&!input.christmasPaused&&!this.reduceStudioMotion?.matches&&
      this.christmas.inFlight(input.christmasClock?.()??Date.now()))return true;
    if (this.dragCandidate?.isDragging && this.allowsDesktopMotion(input)) return true;
    if (input.officeLife?.active && this.allowsStudioDeskProps(input)) return true;
    if (this.camera.isAnimating()) return true;
    if (input.ownerAvatar?.roaming && (input.ownerAvatar.isMoving || input.ownerAvatar.ripple !== null)) {
      return true;
    }
    if (input.showCollabNetwork && input.collabEdges && input.collabEdges.length > 0) return true;
    if (input.bossRaid && !input.bossRaidSuppressed && input.bossRaid.hasActiveVisuals()) return true;
    if (
      input.gitTheater &&
      input.gitTheater.isActive() &&
      (input.gitTheater.isPlaying() || input.gitTheater.hasActiveVisuals())
    ) {
      return true;
    }
    if (input.motion.hasActiveAnimations()) return true;
    if (input.timelapseActive) return false;
    if (input.replay?.isReplay) {
      return input.replay.isPlaying;
    }
    if (this.resolveWeatherForInput(input).weatherKind !== 'clear' &&
        (!this.allowsStudioDeskProps(input) || this.petalWeatherVisible && !this.reduceStudioMotion?.matches)) return true;
    if (this.allowsStudioDeskProps(input) && !this.reduceStudioMotion?.matches &&
        input.motion.studioAssistants.hasWorkingMembers) return true;
    if (this.hasActiveOrWorkingAnimation(input)) {
      return true;
    }
    return this.hasAmbientIdleAnimation(input);
  }

  private ensureAnimationLoopIfNeeded(): void {
    if (this.destroyed || !this.lastInput) return;
    if (this.shouldAnimate(this.lastInput)) {
      this.cancelScreenWake();
      if (!this.frameClock.scheduled) {
        // A draw or IPC update may schedule a new RAF before this call; only
        // initialize the clock when the simulation really starts or resumes.
        this.lastFrameMs ??= performance.now();
        this.scheduleOfficeFrame();
      }
      return;
    }
    this.stopFrameLoop();
    // Most screens share the existing stage cadence. A quiet studio with only an active assistant
    // wakes once per film tick while a display is actually visible, never starting a new RAF loop.
    if (!this.active || !this.pageVisible || !this.studioScreenVisible ||
        (this.reduceStudioMotion?.matches && !Number.isFinite(this.studioScreens.nextLockAt)) || !this.allowsStudioScreens(this.lastInput)) {
      this.cancelScreenWake();
      return;
    }
    if (this.screenWake === null) {
      this.screenWake = setTimeout(() => {
        this.screenWake = null;
        if (!this.destroyed && this.active && this.pageVisible) {
          this.renderNow();
          this.ensureAnimationLoopIfNeeded();
        }
      }, this.reduceStudioMotion?.matches ? Math.max(1,this.studioScreens.nextLockAt-performance.now()) : STUDIO_SCREEN_TICK_MS);
    }
  }

  private stopFrameLoop(){
    this.frameClock.cancel();
    this.lastFrameMs=null;
  }

  private scheduleOfficeFrame(){
    const hidden=!this.windowVisible;
    const timer=this.keepOfficeLive||this.ordinaryBackground;
    const delay=!this.keepOfficeLive?OFFICE_TAB_FALLBACK_MS:CAPTURE_FALLBACK_MS;
    this.frameClock.schedule(this.frameLoop,timer,delay,!this.captureOutput&&hidden);
  }

  private readonly frameLoop=(nowMs:number):void=>{
    try{this.advanceFrame(nowMs);}catch{this.failOfficeFrame('graphics');}
  };

  private advanceFrame(nowMs:number):void{
    if (this.destroyed || !this.active || !this.pageVisible || !this.lastInput) return;
    const frameMs=this.captureOutput?.frameMs??(!this.windowVisible&&this.ordinaryBackground&&!this.keepOfficeLive?OFFICE_TAB_FALLBACK_MS-15:0);
    const elapsedMs=nowMs-(this.lastFrameMs??nowMs);
    if(frameMs&&elapsedMs<frameMs-2){
      // Preserve the clock across display refreshes skipped by the frame cap.
      if(this.shouldAnimate(this.lastInput))this.scheduleOfficeFrame();
      return;
    }

    const dtMs = Math.max(0, Math.min(this.windowVisible?250:350,elapsedMs));
    this.lastFrameMs = nowMs;
    const dtSecs = dtMs / 1000;
    // Low frame-rate hosts fall back to static resting hands instead of adding
    // extra per-frame motion work.
    if (dtMs > 60) this.slowFrameStreak = Math.min(8, this.slowFrameStreak + 1);
    else this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
    this.handAnimationsDegraded = this.slowFrameStreak >= 4;

    this.tickAccumulatorMs += dtMs;
    if (this.tickAccumulatorMs >= 420) {
      this.animTick += 1;
      this.tickAccumulatorMs %= 420;
    }

    const input = this.lastInput;
    const theme = officeThemeWithLayout(getThemeConfig(input.themeId, input.locale ?? 'en'),this.photoFloor);
    const { weatherKind } = this.resolveWeatherForInput(input);
    const petal = this.allowsStudioDeskProps(input);
    const isPlayingReplay = Boolean(input.replay?.isReplay && input.replay.isPlaying);
    if (!isPlayingReplay && !input.timelapseActive) {
      const drag = this.dragCandidate?.isDragging ? {id:this.dragCandidate.botId,position:this.dragCandidate.currentPos} : undefined;
      input.motion.setOfficeConversationPaused(Boolean(drag || input.officeLife?.party || this.reduceStudioMotion?.matches));
      input.motion.step(dtSecs, input.snapshot, theme, input.customDeskPositions,
        this.allowsOfficeBreaks(input, Boolean(theme.officeInteractions)),drag);
      if(petal)input.officeLife?.step(dtSecs,input.snapshot,input.motion);
      if (!petal) this.weather.step(dtSecs, weatherKind, theme.designSize);
      if (input.bossRaid && !input.bossRaidSuppressed) {
        input.bossRaid.stepVisuals(dtSecs);
      }
      if (input.gitTheater?.isActive()) {
        input.gitTheater.stepVisuals(dtSecs);
      }
    }
    if (!this.dragCandidate && this.camera.followBotId) {
      this.syncFollowTarget(input, theme.designSize, false);
    }
    const camStillAnimating = !this.dragCandidate && this.camera.step(dtSecs, theme.designSize);

    const isIdleOnlyAmbient =
      !camStillAnimating &&
      weatherKind === 'clear' &&
      !(input.showCollabNetwork && input.collabEdges && input.collabEdges.length > 0) &&
      !(input.gitTheater?.isActive() && (input.gitTheater.isPlaying() || input.gitTheater.hasActiveVisuals())) &&
      !isPlayingReplay &&
      !this.hasActiveOrWorkingAnimation(input) &&
      this.hasAmbientIdleAnimation(input);
    const visibleStudioScreens = this.studioScreenVisible && this.allowsStudioScreens(input);
    const studioCrewAtWork = petal && !this.reduceStudioMotion?.matches && input.motion.studioAssistants.hasWorkingMembers;
    const quietStudio = (visibleStudioScreens || studioCrewAtWork) && !camStillAnimating &&
      weatherKind === 'clear' && !input.motion.hasActiveAnimations() && !this.dragCandidate?.isDragging &&
      !(input.ownerAvatar?.roaming && (input.ownerAvatar.isMoving || input.ownerAvatar.ripple)) &&
      !(input.showCollabNetwork && input.collabEdges?.length) &&
      !(input.bossRaid && !input.bossRaidSuppressed && input.bossRaid.hasActiveVisuals());
    const quietPetalWeather = petal && this.petalWeatherVisible && !camStillAnimating &&
      !input.motion.hasActiveAnimations() && !this.dragCandidate?.isDragging &&
      !(input.ownerAvatar?.roaming && (input.ownerAvatar.isMoving || input.ownerAvatar.ripple)) &&
      !(input.showCollabNetwork && input.collabEdges?.length) &&
      !(input.bossRaid && !input.bossRaidSuppressed && input.bossRaid.hasActiveVisuals());
    // Only quiet-mode throttling reads crew motion before painting. Share its snapshot
    // with the same synchronous paint; another event or tick always reads fresh actors.
    const throttle = quietPetalWeather || quietStudio || isIdleOnlyAmbient;
    const crewFrame = throttle && petal && !this.reduceStudioMotion?.matches
      ? createStudioCrewFrame(input.motion.studioAssistants.actors(),input.locale ?? 'en',false) : undefined;
    const crewMoving = Boolean(crewFrame?.effects.length);
    const santaFlying=input.holiday==='christmas'&&!input.christmasPaused&&this.christmas.inFlight(input.christmasClock?.()??Date.now());
    const minimumInterval = santaFlying ? 49 : input.officeLife?.party ? 32 : quietPetalWeather ? crewMoving ? 45 : PETAL_WEATHER_MS
      : quietStudio ? crewMoving ? 45 : STUDIO_SCREEN_TICK_MS : isIdleOnlyAmbient ? crewMoving ? 45 : 80 : 0;
    const visitorsMoving=!!(this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&this.photoFloor&&
      input.liveGuests?.some(g=>guestAnimationNeeded(g,Date.now()))&&!this.reduceStudioMotion?.matches;
    const courierVisible=(this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&input.liveTransfers?.length;
    if (nowMs - this.lastIdleAnimRenderMs >= (visitorsMoving||courierVisible||input.ownerVisit?Math.min(45,minimumInterval):minimumInterval)) {
      this.lastIdleAnimRenderMs = nowMs;
      this.renderNow(crewFrame);
    }
    this.ensureAnimationLoopIfNeeded();
  };

  selectOfficeBot(id:string):void {
    if(!this.lastInput||!Object.hasOwn(this.lastInput.snapshot.bots,id))return;
    this.studioCrewFocus=id;
    if(this.studioCrewFocusTimer!==null)clearTimeout(this.studioCrewFocusTimer);
    this.studioCrewFocusTimer=setTimeout(()=>{
      this.studioCrewFocus=undefined;this.studioCrewFocusTimer=null;
      if(this.active&&this.pageVisible)this.renderNow();
    },4200);
    this.onSelectBot(id);
  }

  moveOfficeBot(id:string,drop:DeskPlacement):boolean {
    if(!this.onMoveBot||!this.lastInput||!this.allowsStudioDeskProps(this.lastInput)||
      !this.lastInput.motion.layout.botDesks.has(id))return false;
    const participants = this.lastInput.officeLife?.party?.ids;
    if (participants?.includes(id) || (drop.swap && participants?.includes(drop.swap.id))) return false;
    this.lastInput.motion.settleOfficeBot(id);
    this.onMoveBot(id,drop.at,drop.clearOverride,drop.swap);
    return true;
  }

  hitTestBoss(clientX: number, clientY: number): boolean {
    if (!this.bossHitRect) return false;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const [rx, ry, rw, rh] = this.bossHitRect;
    return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
  }

  private findHitBotId(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    return actorAt(this.hitBoxes,clientX-rect.left,clientY-rect.top,this.photoFloor?.masks)?.botId ?? null;
  }

  private screenClientToNormalized(clientX: number, clientY: number): [number, number] | null {
    if (!this.lastViewport) return null;
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const designX = (sx - this.lastViewport.originX) / Math.max(0.0001, this.lastViewport.scale);
    const designY = (sy - this.lastViewport.originY) / Math.max(0.0001, this.lastViewport.scale);
    return [
      designX / Math.max(1, this.lastViewport.designW),
      designY / Math.max(1, this.lastViewport.designH),
    ];
  }

  private lastStockInput:unknown;
  private cachedStock=DEFAULT_DISPLAY_INVENTORY;
  private displayStock(){
    const raw=this.lastInput?.displayInventory;
    if(raw!==this.lastStockInput){this.lastStockInput=raw;this.cachedStock=readDisplayInventory(raw)??DEFAULT_DISPLAY_INVENTORY;}
    return this.cachedStock;
  }
  private currentBoard(){
    const input=this.lastInput,stock=this.displayStock();
    const current=input?.themeId==='startup_office'&&!input?.customBackground&&!input?.replay?.isReplay&&
      !input?.timelapseActive&&!input?.gitTheater?.isActive()&&displayVisible(stock,'token-board')?tokenBoardDisplay(input.tokenBoard,Date.now(),!!this.captureOutput):null;
    return current?{...current,point:displayAnchor(stock,'token-board',current.point)}:null;
  }
  private currentVersionPoint(){
    const input=this.lastInput,stock=this.displayStock();
    return input&&this.allowsStudioDeskProps(input)&&displayVisible(stock,'version-board')&&readVersionBoardDisplay(input.versionBoard)
      ?displayAnchor(stock,'version-board',versionBoardPoint(this.currentBoard()?.point,this.versionPending??input.versionBoardPlacement)):null;
  }
  private visibleMovieBodies(){return this.currentMoviePoints().flatMap((p,i)=>this.movieVisible(MOVIE_BOARD_IDS[i])?[movieBillboardBody(p)]:[]);}
  private optionalCacheKey='';private optionalCache:Array<{id:'showcase-board'|'display-rack'|'whiteboard';at:OfficePoint}>=[];
  private optionalDisplayPoints(){
    const input=this.lastInput,stock=this.displayStock();
    if(!input||!this.allowsStudioDeskProps(input))return [];
    const token=this.currentBoard()?.point,version=this.currentVersionPoint(),movies=this.visibleMovieBodies();
    const reserved:LayoutRect[]=[...(token?[officePropBody(STATIC_OFFICE_PROPS.tokenBoard,token)]:[]),
      ...(version?[versionBoardBody(version)]:[]),...movies,...(this.photoFloor?[this.photoFloor.photo.depth,...allFixtureBodies(this.photoFloor),...decorationBodies(this.photoFloor)]:[])];
    const key=JSON.stringify([stock,!!input.deliveryShowcase,reserved]);
    if(key===this.optionalCacheKey)return this.optionalCache;
    const found:typeof this.optionalCache=[];
    for(const id of ['showcase-board','display-rack','whiteboard'] as const){
      if(!displayVisible(stock,id)||id==='showcase-board'&&input.deliveryShowcase===undefined)continue;
      const def=startupRoomObjects[id],pref=displayAnchor(stock,id),prop={id,body:def.depth,foot:def.footprint};
      let at:OfficePoint|undefined=inventoryPropClear(prop,pref,reserved)?pref:undefined;
      if(!at){
        const safe=findDisplayPlacement(stock,id,pref,reserved);at=safe?.positions[id];
      }
      if(at){found.push({id,at});reserved.push(officeObjectGeometry(def,at).depth);}
    }
    this.optionalCacheKey=key;this.optionalCache=found;return found;
  }
  private optionalDisplayBodies(skip?:DisplayId){return this.optionalDisplayPoints().filter(x=>x.id!==skip).map(x=>officeObjectGeometry(startupRoomObjects[x.id],x.at).depth);}
  private allowVersionDrag(){
    return !this.arrange&&!!this.versionBoardMove&&!this.lastInput?.displayInventory&&displayVisible(this.displayStock(),'version-board')&&!this.liveOnlyControls&&!this.captureOutput&&!this.lastInput?.publishRecordPlayer&&this.lastInput?.versionBoardEditable!==false&&!this.versionSaving;
  }
  private snapPendingVersion(p:readonly [number,number]){
    const token=this.currentBoard()?.point,version=this.currentVersionPoint();
    const reserved=[...this.visibleMovieBodies(),...this.optionalDisplayBodies()];
    return snapVersionBoard(p,token,[...reserved,...(this.photoFloor?[this.photoFloor.photo.depth]:[]),...movedFixtureBodies(this.photoFloor)]);
  }
  private allowMovieDrag(){
    return !this.arrange&&!!this.movieBoardMove&&!this.lastInput?.displayInventory&&!this.liveOnlyControls&&!this.captureOutput&&!this.lastInput?.publishRecordPlayer&&
      this.lastInput?.versionBoardEditable!==false&&!this.movieSaving;
  }
  private currentMoviePoints(){
    const input=this.lastInput;
    return input&&this.allowsStudioDeskProps(input)&&input.showMovieBillboards!==false?
      movieBillboardPositions(this.currentBoard()?.point,this.currentVersionPoint()??undefined,input.movieBoardPlacements).map((p,i)=>displayAnchor(this.displayStock(),MOVIE_BOARD_IDS[i],p)):[];
  }
  private movieVisible(id:MovieBoardId){
    return displayVisible(this.displayStock(),id)&&this.lastInput?.approvedMoviePosters?.[id==='movie.owner'?'owner':'cinema']!==false;
  }
  private movieHandle(p:readonly [number,number]){
    if(!this.allowMovieDrag())return null;
    for(const [i,center] of this.currentMoviePoints().entries()){
      if(!this.movieVisible(MOVIE_BOARD_IDS[i]))continue;
      const part=movieBoardPart(center,p);
      if(part)return {center,part,id:MOVIE_BOARD_IDS[i]};
    }
    return null;
  }
  private snapPendingToken(p:readonly [number,number]){
    const next=snapTokenBoard(p);
    if(!next)return next;
    const version=this.currentVersionPoint();
    const other=[...(version?[versionBoardBody(version)]:[]),...this.visibleMovieBodies(),...this.optionalDisplayBodies(),
      ...(this.photoFloor?[this.photoFloor.photo.depth]:[]),...movedFixtureBodies(this.photoFloor)];
    return officePropClear(STATIC_OFFICE_PROPS.tokenBoard,next,other)?next:null;
  }
  private allowPhotoDrag(){
    return !this.arrange&&!!this.photoMove&&!!this.photoFloor&&!this.liveOnlyControls&&!this.captureOutput&&!this.lastInput?.publishRecordPlayer&&
      this.lastInput?.versionBoardEditable!==false&&!this.lastInput?.officeLife?.party&&!this.photoSaving;
  }
  private photoAnchor(){return this.photoFloor?.placement.positions['photo-corner'];}
  private photoProposal(p:readonly [number,number]|null){
    const token=this.currentBoard()?.point,version=this.currentVersionPoint();
    const blockers=[...(token?[officePropBody(STATIC_OFFICE_PROPS.tokenBoard,token)]:[]),
      ...(version?[versionBoardBody(version)]:[]),...this.visibleMovieBodies(),...this.optionalDisplayBodies(),...allFixtureBodies(this.photoFloor)];
    const feet:OfficePoint[]=[];
    const input=this.lastInput,avatar=input?.ownerAvatar;
    if(avatar?.roaming)feet.push([avatar.x*1376,avatar.y*768]);
    for(const hit of this.hitBoxes){if(hit.body)feet.push([hit.body.x,hit.body.y]);}
    for(const o of input?.motion.studioAssistants.actors()??[])feet.push([o.x,o.y]);
    for(const d of input?.motion.layout.botDesks.values()??[])feet.push([d.x,d.y]);
    // Restoring the exact authored studio may preserve its original
    // perspective overlap above the tree's physical base. New locations
    // still test actual current visual bodies, not the vacated legacy bay.
    const home=startupRoomObjects['photo-corner'].anchor,authored=p===null||p[0]===home[0]&&p[1]===home[1];
    return photoMovePlacement(this.photoFloor?.placement,p,[...blockers,...decorationBodies(this.photoFloor,undefined,authored)],feet,this.photoFloor?.fixtures,this.displayStock());
  }
  private arranging(){
    const input=this.lastInput;
    return !!(this.arrange&&input?.layoutEditing===true&&input.versionBoardEditable&&this.operatorDisplay&&
      !input.publishRecordPlayer&&!this.liveOnlyControls&&this.allowsStudioDeskProps(input)&&!input.officeLife?.party);
  }
  arrangementObjects():Array<{id:StartupRoomObjectId;at:OfficePoint}>{
    const input=this.lastInput,plan=this.photoFloor;
    if(!this.arrange||!input||!plan||!this.allowsStudioDeskProps(input))return [];
    const found:Array<{id:StartupRoomObjectId;at:OfficePoint}>=[];
    const add=(id:StartupRoomObjectId,at:OfficePoint|null|undefined)=>{
      if(at&&isOfficeObjectMovable(startupRoomObjects[id]))found.push({id,at});
    };
    add('token-board',this.currentBoard()?.point);add('version-board',this.currentVersionPoint());
    this.currentMoviePoints().forEach((p,i)=>{if(this.movieVisible(MOVIE_BOARD_IDS[i]))add(MOVIE_BOARD_IDS[i],p);});
    for(const {id,at} of this.optionalDisplayPoints())add(id,at);
    for(const d of visibleDecorations(this.displayStock()))add(d.id,d.at);
    add('photo-corner',this.photoAnchor());
    for(const id of OFFICE_FIXTURES)add(id,fixtureAt(plan.fixtures,id));
    return found;
  }
  selectArrangement(id:StartupRoomObjectId|null){
    if(this.arrangementSelection===id)return;
    this.arrangementSelection=id;
    this.arrange?.select?.(id);
    if(this.active&&this.pageVisible)this.renderNow();
  }
  cancelArrangement(){
    if(this.arrangementDrag){const id=this.arrangementDrag.pointerId;this.arrangementDrag=null;this.releaseCapture(id);}
    this.stockDrag=null;this.selectArrangement(null);this.arrange?.anchor?.(null);this.canvas.style.cursor='default';
  }
  private fixtureUsage(id:StartupRoomObjectId){
    const input=this.lastInput;
    return !!(input?.motion.officeVisits.some(visit=>visit.kind===id)||input?.ownerAvatar?.facility===id||id==='sofa'&&input?.ownerAvatar?.ownerLongSofa||
      id==='photo-corner'&&this.photoVisitors?.traces.length);
  }
  private displayReservations(id:DisplayId):LayoutRect[]{
    const plan=this.photoFloor;
    const active=this.arrangementObjects().filter(o=>o.id!==id).map(o=>officeObjectGeometry(startupRoomObjects[o.id],o.at).depth);
    const actors=this.hitBoxes.flatMap(h=>h.body?[[h.body.x-12,h.body.y-9,h.body.x+12,h.body.y+9] as const]:[]);
    const owner=this.lastInput?.ownerAvatar;
    if(owner?.roaming){const x=owner.x*1376,y=owner.y*768;actors.push([x-12,y-9,x+12,y+9]);}
    return [...active,...actors,...(plan?[plan.photo.depth,...movedFixtureBodies(plan)]:[])];
  }
  private displayAccessAllowed(id:DisplayId,point:OfficePoint):boolean{
    const plan=this.basePhotoFloor;if(!plan)return false;
    const foot=officeObjectGeometry(startupRoomObjects[id],point).footprint;
    const floor=[...floorWithoutDecoration(plan,id),...placedInventoryFeet(this.displayStock(),id)];
    const targets:OfficePoint[]=[[173,313],[658,186],...plan.photo.seats,...plan.photo.access,
      ...OFFICE_FIXTURES.flatMap(f=>officeObjectGeometry(startupRoomObjects[f],fixtureAt(plan.fixtures,f)).access),
      ...(plan.treeAnchor&&id!=='decor.tree'?officeObjectGeometry(startupRoomObjects['decor.tree'],plan.treeAnchor).access:[])];
    // Prevent trapping a route to an actual activity or door without reserving
    // arbitrarily wide historical spine rectangles.
    const key=id+'|'+JSON.stringify(floor);
    if(this.accessCache?.plan!==plan||this.accessCache.key!==key)this.accessCache={plan,key,paths:roomAccessPaths(floor,targets)};
    if(!preservesRoomAccess(floor,foot,targets,this.accessCache.paths))return false;
    if(isRoomDecorationId(id)){
      const proposed=placeDisplay(this.displayStock(),id,point,this.displayReservations(id));
      const actual=proposed?photoOfficeFloorPlan(plan.placement,plan.fixtures,proposed):null;
      if(!actual||actual.fixtures!==plan.fixtures)return false;
    }
    return true;
  }
  private fallbackDisplayAnchor(id:DisplayId):OfficePoint{
    const input=this.lastInput;
    if(!input)return startupRoomObjects[id].anchor;
    const token=tokenBoardDisplay(input.tokenBoard,Date.now(),false)?.point;
    const version=readVersionBoardDisplay(input.versionBoard)?versionBoardPoint(token,input.versionBoardPlacement):undefined;
    if(id==='token-board'&&token)return token;
    if(id==='version-board'&&version)return version;
    if(id==='movie.owner'||id==='movie.cinema')return movieBillboardPositions(token,version,input.movieBoardPlacements)[MOVIE_BOARD_IDS.indexOf(id)]??startupRoomObjects[id].anchor;
    return startupRoomObjects[id].anchor;
  }
  stockItems():readonly DisplayId[]{
    const input=this.lastInput;
    if(!input||!this.allowsStudioDeskProps(input))return [];
    const stock=this.displayStock();
    return DISPLAY_IDS.filter(id=>!displayVisible(stock,id)&&
      (id!=='token-board'||!!input.tokenBoard)&&(id!=='version-board'||!!input.versionBoard)&&
      (id!=='movie.owner'&&id!=='movie.cinema'||input.showMovieBillboards!==false)&&
      (id!=='showcase-board'||input.deliveryShowcase!==undefined));
  }
  storeArrangement(id:DisplayId):DisplayInventory|null{
    if(!this.arranging()||!isDisplayId(id)||!displayVisible(this.displayStock(),id))return null;
    const at=this.arrangementObjects().find(o=>o.id===id)?.at;
    return at?storeDisplay(this.displayStock(),id,at):null;
  }
  private stockDrop(id:DisplayId,raw:OfficePoint):OfficePoint|null{
    if(!this.arranging()||!this.stockItems().includes(id))return null;
    const p=snapDisplayPoint(id,raw);
    return placeDisplay(this.displayStock(),id,p,this.displayReservations(id))&&this.displayAccessAllowed(id,p)?p:null;
  }
  /** A warehouse card is dragged directly from private DOM to design
   * coordinates. The pointer stays captured by the card until release. */
  previewStockArrangement(id:DisplayId,client?:OfficePoint):boolean{
    if(!this.arranging()||!this.stockItems().includes(id))return false;
    const stock=this.displayStock();
    let raw:OfficePoint|null=null;
    if(client){const norm=this.screenClientToNormalized(client[0],client[1]),v=this.lastViewport;
      if(norm&&v)raw=[norm[0]*v.designW,norm[1]*v.designH];
    }else{
      const nearest=findDisplayPlacement(stock,id,displayAnchor(stock,id,this.fallbackDisplayAnchor(id)),this.displayReservations(id));
      raw=nearest?.positions[id]??null;
    }
    if(!raw){this.cancelStockArrangement();return false;}
    const key=JSON.stringify(snapDisplayPoint(id,raw));
    const current=this.stockDrag;
    const target=current?.id===id&&current.key===key?current.target:this.stockDrop(id,raw);
    this.stockDrag={id,raw,target,key};this.renderNow();return !!target;
  }
  moveStockArrangement(by:OfficePoint):boolean{
    const d=this.stockDrag;if(!d||!this.arranging())return false;
    const raw:OfficePoint=[d.raw[0]+by[0],d.raw[1]+by[1]];
    const target=this.stockDrop(d.id,raw);
    this.stockDrag={id:d.id,raw,target,key:''};this.renderNow();return !!target;
  }
  finishStockArrangement():DisplayInventory|null{
    const d=this.stockDrag;this.stockDrag=null;
    if(!d||!this.arranging())return null;
    const p=this.stockDrop(d.id,d.raw);
    if(!p){this.renderNow();return null;}
    return placeDisplay(this.displayStock(),d.id,p,this.displayReservations(d.id));
  }
  cancelStockArrangement(){if(!this.stockDrag)return;this.stockDrag=null;if(this.active&&this.pageVisible)this.renderNow();}
  commitDisplayMove(id:DisplayId,at:OfficePoint):DisplayInventory|null{
    if(!this.arranging()||!this.arrangementObjects().some(o=>o.id===id))return null;
    return this.displayAccessAllowed(id,at)?placeDisplay(this.displayStock(),id,at,this.displayReservations(id)):null;
  }
  restoreDisplayStockAllowed(next:DisplayInventory):boolean{
    if(!this.arranging()||!readDisplayInventory(next))return false;
    const current=this.displayStock(),plan=this.basePhotoFloor;
    if(!plan)return false;
    const nextPlan=photoOfficeFloorPlan(plan.placement,plan.fixtures,next);
    if(!nextPlan||nextPlan.fixtures!==plan.fixtures)return false;
    const proposed:LayoutRect[]=[];
    const active=this.arrangementObjects();
    const fixed=active.filter(o=>!isDisplayId(o.id)).map(o=>officeObjectGeometry(startupRoomObjects[o.id],o.at).depth);
    const changed=DISPLAY_IDS.filter(id=>displayVisible(next,id)!==displayVisible(current,id)||
      displayVisible(next,id)&&JSON.stringify(next.positions[id])!==JSON.stringify(current.positions[id]));
    const moving=changed.filter(id=>displayVisible(next,id));
    // Only validate changed/reappearing objects. Unchanged legacy/user
    // positions may use a current dynamic fallback and are not overwritten.
    for(const id of DISPLAY_IDS){
      if(!displayVisible(next,id)||moving.includes(id))continue;
      // An automatically resolved default showcase can yield back when a
      // stored legacy poster returns. Explicitly saved placements never yield.
      if(displayHasImplicitAnchor(next,id))continue;
      const at=active.find(o=>o.id===id)?.at;
      if(at)proposed.push(officeObjectGeometry(startupRoomObjects[id],at).depth);
    }
    for(const id of moving){
      const at=displayAnchor(next,id,active.find(o=>o.id===id)?.at??this.fallbackDisplayAnchor(id)),def=startupRoomObjects[id],prop={id,body:def.depth,foot:def.footprint};
      const feet=this.hitBoxes.flatMap(h=>h.body?[[h.body.x-12,h.body.y-8,h.body.x+12,h.body.y+8] as const]:[]);
      const owner=this.lastInput?.ownerAvatar;if(owner?.roaming){const x=owner.x*1376,y=owner.y*768;feet.push([x-12,y-8,x+12,y+8]);}
      if(!inventoryPropClear(prop,at,[...fixed,...proposed,...feet]))return false;
      if(changed.length===1&&!this.displayAccessAllowed(id,at))return false;
      proposed.push(officeObjectGeometry(def,at).depth);
    }
    if(changed.length>1){
      const endpoints:OfficePoint[]=[[173,313],[658,186],...plan.photo.seats,...plan.photo.access,...OFFICE_FIXTURES.flatMap(f=>officeObjectGeometry(startupRoomObjects[f],fixtureAt(plan.fixtures,f)).access)];
      const before=roomAccessPaths([...plan.floor,...placedInventoryFeet(current)],endpoints),after=roomAccessPaths([...nextPlan.floor,...placedInventoryFeet(next)],endpoints);
      if(before.some((route,i)=>route&&!after[i]))return false;
    }
    return true;
  }
  private arrangementPoint(id:StartupRoomObjectId,point:OfficePoint|null,exact=false):OfficePoint|null{
    const plan=this.photoFloor;
    if(!plan||!this.arrangementObjects().some(o=>o.id===id)||this.fixtureUsage(id))return null;
    if(!point){point=startupRoomObjects[id].anchor;exact=true;}
    if(isDisplayId(id)){
      const target=snapDisplayPoint(id,point,exact);
      return placeDisplay(this.displayStock(),id,target,this.displayReservations(id))&&this.displayAccessAllowed(id,target)?target:null;
    }
    if(isOfficeFixtureId(id)){
      const props=this.arrangementObjects().filter(o=>!isOfficeFixtureId(o.id)&&o.id!=='photo-corner')
        .map(o=>officeObjectGeometry(startupRoomObjects[o.id],o.at).depth);
      const actors:OfficePoint[]=this.hitBoxes.flatMap(h=>h.body?[[h.body.x,h.body.y]]:[]);
      const a=this.lastInput?.ownerAvatar;if(a?.roaming)actors.push([a.x*1376,a.y*768]);
      for(const walker of this.lastInput?.motion.studioAssistants.actors()??[])actors.push([walker.x,walker.y]);
      const moved=moveOfficeFixture(plan.fixtures,id,point,plan,props,actors);
      return moved?fixtureAt(moved,id):null;
    }
    if(id==='photo-corner'){
      const next=this.photoProposal(point);
      return next&&photoOfficeFloorPlan(next,plan.fixtures,this.displayStock())?.fixtures===plan.fixtures?next.positions[id]:null;
    }
    return null;
  }
  nudgeArrangement(id:StartupRoomObjectId,by:OfficePoint|null){
    if(!this.arranging()||!this.arrange)return false;
    const current=this.arrangementObjects().find(o=>o.id===id)?.at;if(!current)return false;
    const raw:OfficePoint|null=by?[current[0]+by[0],current[1]+by[1]]:null;
    const target=this.arrangementPoint(id,raw);
    return !!target&&this.arrange.change(id,target);
  }
  restoreArrangement(id:StartupRoomObjectId,point:OfficePoint):boolean{
    if(!this.arranging()||!this.arrange)return false;
    const exact=this.arrangementPoint(id,point,true);
    return !!exact&&exact[0]===point[0]&&exact[1]===point[1]&&this.arrange.change(id,point);
  }
  private updateArrangementDrag(point:OfficePoint,client:OfficePoint){
    const d=this.arrangementDrag;if(!d)return;
    d.changed||=crossedLayoutDragThreshold(d.start,client);
    if(!d.changed)return;
    d.raw=[d.from[0]+point[0]-d.pointer[0],d.from[1]+point[1]-d.pointer[1]];
    const cell=Math.round(d.raw[0])+':'+Math.round(d.raw[1]);
    if(cell!==d.key){d.key=cell;d.target=this.arrangementPoint(d.id,d.raw);}
    this.renderNow();
  }
  private paintArrangement(ctx:CanvasRenderingContext2D,vt:ViewportTransform,locale:UiLocale){
    if(!this.arranging()){this.arrange?.anchor?.(null);return;}
    const drag=this.arrangementDrag?.changed?this.arrangementDrag:this.stockDrag;
    const selected=!drag&&this.arrangementSelection?this.arrangementObjects().find(o=>o.id===this.arrangementSelection):null;
    if(!selected&&!drag){this.arrange?.anchor?.(null);return;}
    ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
    if(selected){
      const [l,t,r,b]=officeObjectGeometry(startupRoomObjects[selected.id],selected.at).depth;
      ctx.strokeStyle='#ffe5a6c0';ctx.lineWidth=1.4;ctx.setLineDash([5,3]);ctx.strokeRect(l-2,t-2,r-l+4,b-t+4);ctx.setLineDash([]);
      this.arrange?.anchor?.([vt.originX+r*vt.scale,vt.originY+t*vt.scale]);
    }else this.arrange?.anchor?.(null);
    if(drag){
      const [l,t,r,b]=officeObjectGeometry(startupRoomObjects[drag.id],drag.target??drag.raw).depth;
      ctx.strokeStyle=drag.target?'#c0f3a8':'#ff9d8c';ctx.fillStyle=drag.target?'#a6dc8434':'#ef776738';ctx.lineWidth=2;
      ctx.fillRect(l,t,r-l,b-t);ctx.strokeRect(l,t,r-l,b-t);
      ctx.font='600 11px system-ui,sans-serif';ctx.textAlign='left';ctx.fillStyle=drag.target?'#e8ffd5':'#ffd1c5';
      const label=drag.target?layoutObjectLabel(drag.id,locale):LAYOUT_COPY[locale].invalid;
      ctx.fillStyle='#272322dd';ctx.fillRect(l,t-16,Math.max(r-l,Math.min(162,ctx.measureText(label).width+9)),16);
      ctx.fillStyle=drag.target?'#e8ffd5':'#ffd1c5';ctx.fillText(label,l+4,t-4,Math.max(80,Math.min(156,r-l+35)));
    }
    ctx.restore();
  }
  private boardPoint(ev:MouseEvent):readonly [number,number]|null{
    const norm=this.screenClientToNormalized(ev.clientX,ev.clientY),v=this.lastViewport;
    return norm&&v?[norm[0]*v.designW,norm[1]*v.designH]:null;
  }
  private moveBoardGesture(ev:PointerEvent){
    const d=this.boardDrag,point=this.boardPoint(ev);
    if(!d||d.pointerId!==ev.pointerId||!point)return;
    d.moving||=Math.hypot(ev.clientX-d.startX,ev.clientY-d.startY)>4;
    if(d.moving&&d.part==='grab'){
      d.raw=[point[0]+d.dx,point[1]+d.dy];
      if(d.kind==='photo-corner'){
        const at=this.photoAnchor();if(!at)return;
        const key=Math.round(d.raw[0])+':'+Math.round(d.raw[1]);
        if(this.photoPreviewKey!==key){
          this.photoPreviewKey=key;d.snap=this.photoProposal(d.raw)?.positions['photo-corner']??null;
        }
      }else d.snap=d.kind==='version'?this.snapPendingVersion(d.raw):d.kind==='token'?this.snapPendingToken(d.raw):
        snapMovieBoard(d.kind,d.raw,this.currentBoard()?.point,this.currentVersionPoint()??undefined,this.currentMoviePoints(),
          this.photoFloor?[this.photoFloor.photo.depth]:[]);
      this.renderNow();
    }
  }
  private finishBoardGesture(ev:PointerEvent){
    const d=this.boardDrag;if(!d||d.pointerId!==ev.pointerId)return false;
    this.moveBoardGesture(ev);
    const board=d.kind==='version'?this.currentVersionPoint():d.kind==='token'?this.currentBoard()?.point:
      d.kind==='photo-corner'?this.photoAnchor():this.currentMoviePoints()[MOVIE_BOARD_IDS.indexOf(d.kind)];
    const point=this.boardPoint(ev);
    const part=board&&point?(d.kind==='version'?releaseBoardPart(board,point):d.kind==='token'?tokenBoardPart(board,point):d.kind==='photo-corner'?photoGripPart(board,point):movieBoardPart(board,point)):null;
    const reset=d.part==='reset'&&!d.moving&&part==='reset';
    const moved=d.part==='grab'&&d.moving&&d.snap!==null;
    this.boardDrag=null;this.suppressNextClick=true;this.releaseCapture(d.pointerId);
    this.canvas.style.cursor='default';
    if(board&&(reset||moved)){
      const selected=reset?null:d.snap;
      if(d.kind==='version'&&this.allowVersionDrag()){
        this.versionPending=selected;this.versionSaving=true;
        const done=()=>{this.versionPending=null;this.versionSaving=false;this.renderNow();};
        try{void Promise.resolve(this.versionBoardMove?.(selected)).catch(()=>false).finally(done);}
        catch{done();}
      }else if(d.kind==='token'&&this.tokenBoardMove){
        this.boardPending=selected;
        void Promise.resolve(this.tokenBoardMove(selected)).catch(()=>false).finally(()=>{
          if(this.boardPending===selected){this.boardPending=null;this.renderNow();}
        });
      }
      if(d.kind==='photo-corner'&&this.allowPhotoDrag()&&this.photoProposal(selected)){
        this.photoSaving=true;
        const done=()=>{this.photoSaving=false;this.renderNow();};
        try{void Promise.resolve(this.photoMove?.(selected)).catch(()=>false).finally(done);}catch{done();}
      }
      if(d.kind!=='token'&&d.kind!=='version'&&d.kind!=='photo-corner'&&this.allowMovieDrag()&&this.movieVisible(d.kind)){
        this.movieSaving=true;
        const done=()=>{this.movieSaving=false;this.renderNow();};
        try{void Promise.resolve(this.movieBoardMove?.(d.kind,selected)).catch(()=>false).finally(done);}
        catch{done();}
      }
    }
    this.renderNow();return true;
  }

  private readonly handleDoubleClick = (ev: MouseEvent): void => {
    if (this.arrangementDrag?.changed||!this.onDoubleClickFloor || !this.lastInput?.ownerAvatar?.roaming) return;
    const norm = this.screenClientToNormalized(ev.clientX, ev.clientY);
    if (norm) {
      this.onDoubleClickFloor(norm[0], norm[1]);
    }
  };

  private readonly handleClick = (ev: MouseEvent): void => {
    if (this.arrangementDrag||this.dragCandidate || this.panDrag) return;
    const pressed = this.pressedBot;
    this.pressedBot = undefined;
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    const live = this.lastInput;
    const board=this.currentBoard(),at=this.boardPoint(ev);
    if(board&&at&&tokenBoardPart(board.point,at))return;
    if(this.liveOnlyControls){
      if(ev.isTrusted&&this.liveFloorClick&&live&&at&&this.lastViewport&&
          at[0]>=0&&at[0]<=this.lastViewport.designW&&at[1]>=0&&at[1]<=this.lastViewport.designH)
        this.liveFloorClick(at[0]/this.lastViewport.designW,at[1]/this.lastViewport.designH);
      return;
    }
    if(ev.isTrusted&&this.onRecordPlayer&&live&&this.allowsStudioDeskProps(live)&&!live.redactMode&&
      !live.customBackground&&!live.replay?.isReplay&&!live.timelapseActive&&!live.gitTheater?.isActive()){
      const n=this.screenClientToNormalized(ev.clientX,ev.clientY);
      const s=getThemeConfig(live.themeId,live.locale).designSize;
      if(n&&isRecordPlayerPoint(n[0]*s[0],n[1]*s[1],this.photoFloor?.fixtures)&&!pressed&&!this.findHitBotId(ev.clientX,ev.clientY)){
        this.onRecordPlayer();return;
      }
    }
    if(this.onDoubleClickFloor&&live?.ownerAvatar?.roaming&&this.allowsStudioDeskProps(live)){
      const norm=this.screenClientToNormalized(ev.clientX,ev.clientY);
      const size=getThemeConfig(live.themeId,live.locale).designSize;
      if(norm&&petalFacilityAt(norm[0]*size[0],norm[1]*size[1],officeThemeWithLayout(getThemeConfig(live.themeId,live.locale),this.photoFloor).officeInteractions)){
        this.onDoubleClickFloor(...norm);
        return;
      }
    }
    if (ev.altKey && this.onDoubleClickFloor && this.lastInput?.ownerAvatar?.roaming) {
      const norm = this.screenClientToNormalized(ev.clientX, ev.clientY);
      if (norm) {
        this.onDoubleClickFloor(norm[0], norm[1]);
        return;
      }
    }
    if (this.hitTestBoss(ev.clientX, ev.clientY) && this.onStrikeBoss) {
      this.onStrikeBoss();
      return;
    }
    const botId = pressed ?? this.findHitBotId(ev.clientX, ev.clientY);
    if (botId) {
      this.onSelectBot(botId);
    }
  };

  private readonly handlePointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 || !this.lastInput || this.dragCandidate || this.panDrag ||
        !this.active || !this.pageVisible || ev.isPrimary === false) return;
    this.suppressNextClick = false;
    this.pressedBot = undefined;
    if(this.arranging()&&ev.isTrusted&&!this.arrangementDrag&&!this.stockDrag){
      const point=this.boardPoint(ev),bot=this.findHitBotId(ev.clientX,ev.clientY);
      const items=this.arrangementObjects();
      // Actors and their existing click/drag interactions win over furniture.
      const target=point&&!bot&&!ev.altKey&&!this.hitTestBoss(ev.clientX,ev.clientY)?
        (items.find(({id,at})=>id===this.arrangementSelection&&withinRect(officeObjectGeometry(startupRoomObjects[id],at).depth,point))??
          items.find(({id,at})=>withinRect(officeObjectGeometry(startupRoomObjects[id],at).depth,point))):undefined;
      if(target&&point){
        this.arrangementDrag={pointerId:ev.pointerId,id:target.id,pointer:point,start:[ev.clientX,ev.clientY],from:target.at,raw:target.at,target:null,key:'',changed:false};
        this.canvas.style.cursor='grab';try{this.canvas.setPointerCapture?.(ev.pointerId);}catch{}
        return;
      }
      this.selectArrangement(null);
    }
    if(ev.isTrusted&&!this.arranging()&&!this.boardDrag&&!this.boardPending){
      const p=this.boardPoint(ev),version=this.allowVersionDrag()?this.currentVersionPoint():null;
      const vPart=version&&p?releaseBoardPart(version,p):null;
      const photo=!vPart&&this.allowPhotoDrag()?this.photoAnchor():undefined;
      const pPart=photo&&p?photoGripPart(photo,p):null;
      const movie=!vPart&&!pPart&&p?this.movieHandle(p):null;
      const token=this.tokenBoardMove&&!this.lastInput?.displayInventory?this.currentBoard()?.point:null;
      const tPart=!vPart&&!pPart&&!movie&&token&&p?tokenBoardPart(token,p):null;
      const kind=vPart?'version':pPart?'photo-corner':movie?.id??'token';
      const board=vPart?version:pPart?photo:movie?.center??token,part=vPart??pPart??movie?.part??tPart;
      if(board&&p&&part){
        this.photoPreviewKey='';
        this.boardDrag={pointerId:ev.pointerId,kind,part,startX:ev.clientX,startY:ev.clientY,
          dx:board[0]-p[0],dy:board[1]-p[1],raw:board,snap:board,moving:false};
        this.canvas.style.cursor=part==='grab'?'grabbing':'pointer';
        try{this.canvas.setPointerCapture?.(ev.pointerId);}catch{}
        return;
      }
    }
    if(this.boardDrag||this.liveOnlyControls)return;
    if (this.hitTestBoss(ev.clientX, ev.clientY) && this.onStrikeBoss) {
      return;
    }
    const botId = this.findHitBotId(ev.clientX, ev.clientY);
    if (botId && (this.onMoveBot || this.allowsStudioDeskProps(this.lastInput))) {
      if (this.lastInput.themeId === 'startup_office' && (this.lastInput.replay?.isReplay || this.lastInput.timelapseActive || this.lastInput.gitTheater?.isActive())) return;
      const desk = this.lastInput.motion.layout.botDesks.get(botId);
      if (!desk) return;
      const body = this.hitBoxes.find(h=>h.botId===botId && h.body)?.body;
      const foot = body ?? desk;
      if (this.lastInput.officeLife?.party?.ids.includes(botId) || this.lastInput.officeLife?.frame?.bots.has(botId)) return;
      this.dragCandidate = {
        botId,
        pointerId: ev.pointerId,
        startClientX: ev.clientX,
        startClientY: ev.clientY,
        startDesignX: foot.x,
        startDesignY: foot.y,
        isDragging: false,
        currentPos: { x: foot.x, y: foot.y },
      };
      try {
        this.canvas.setPointerCapture?.(ev.pointerId);
      } catch {
        // Ignore capture errors in non-DOM/synthetic environments
      }
      return;
    }

    // Background drag-to-pan when zoomed > 1.0 and NOT starting on a bot
    if (!botId && this.camera.isZoomed()) {
      this.panDrag = {
        pointerId: ev.pointerId,
        lastClientX: ev.clientX,
        lastClientY: ev.clientY,
        moved: false,
      };
      this.canvas.style.cursor = 'grabbing';
      try {
        this.canvas.setPointerCapture?.(ev.pointerId);
      } catch {
        // Ignore capture errors
      }
    }
  };

  private positionDrag(cand:DragCandidate,ev:PointerEvent):void {
    const dxDesign = (ev.clientX - cand.startClientX) / this.lastViewport!.scale;
    const dyDesign = (ev.clientY - cand.startClientY) / this.lastViewport!.scale;
    const prior = cand.currentPos;
    cand.currentPos = clampDeskCoordinate({
      x: Math.round(cand.startDesignX + dxDesign),
      y: Math.round(cand.startDesignY + dyDesign),
    });
    const next = cand.currentPos;
    if(next.x!==prior.x || next.y!==prior.y)cand.facing=walkFacing(next.x-prior.x,next.y-prior.y);
  }

  private readonly handlePointerMove = (ev: PointerEvent): void => {
    if(this.arrangementDrag){
      const drag=this.arrangementDrag,point=this.boardPoint(ev);
      if(this.arranging()&&point&&ev.pointerId===drag.pointerId){
        this.updateArrangementDrag(point,[ev.clientX,ev.clientY]);
        if(drag.changed)this.canvas.style.cursor='grabbing';
      }
      return;
    }
    if(this.arranging()&&!this.dragCandidate&&!this.panDrag&&!this.boardDrag){
      const point=this.boardPoint(ev);
      if(point&&!this.findHitBotId(ev.clientX,ev.clientY)&&this.arrangementObjects().some(({id,at})=>withinRect(officeObjectGeometry(startupRoomObjects[id],at).depth,point))){
        this.canvas.style.cursor='grab';this.canvas.title=LAYOUT_COPY[this.lastInput?.locale??'en'].drag;return;
      }
      this.canvas.removeAttribute('title');
    }
    if(this.boardDrag){this.moveBoardGesture(ev);return;}
    const photoPoint=this.boardPoint(ev),anchor=this.allowPhotoDrag()?this.photoAnchor():undefined;
    const photoPart=photoPoint&&anchor?photoGripPart(anchor,photoPoint):null;
    if(photoPart){
      this.canvas.style.cursor=photoPart==='reset'?'pointer':'grab';
      this.canvas.title=PHOTO_PLACEMENT_COPY[this.lastInput?.locale??'en'][photoPart];return;
    }
    if(this.photoMove)this.canvas.removeAttribute('title');
    const floor=this.boardPoint(ev),movie=floor?this.movieHandle(floor):null;
    if(movie){
      this.canvas.style.cursor=movie.part==='reset'?'pointer':'grab';
      this.canvas.title=MOVIE_PLACEMENT_COPY[this.lastInput?.locale??'en'][movie.part];return;
    }
    if(this.movieBoardMove)this.canvas.removeAttribute('title');
    if(this.operatorDisplay&&!this.liveOnlyControls){
      const version=this.currentVersionPoint(),point=this.boardPoint(ev);
      const part=version&&point?releaseBoardPart(version,point):null;
      const copy=VERSION_BOARD_COPY[this.lastInput?.locale??'en'];
      if(part&&this.allowVersionDrag()){
        this.canvas.style.cursor=part==='reset'?'pointer':'grab';
        this.canvas.title=copy[part==='grab'?'move':'reset'];return;
      }
      const board=readVersionBoardDisplay(this.lastInput?.versionBoard),body=version?versionBoardBody(version):null;
      if(board&&point&&body&&point[0]>=body[0]&&point[0]<=body[2]&&point[1]>=body[1]&&point[1]<=body[3]){
        this.canvas.style.cursor='default';
        this.canvas.title=[copy.project,copy.title.replace('{version}',board.runningVersion),...(board.publishedVersion?[copy.published.replace('{version}',board.publishedVersion)]:[]),...board.changes.map(change=>copy.changes[change])].join(' · ');return;
      }
      this.canvas.removeAttribute('title');
    }
    if(this.tokenBoardMove){
      const board=this.currentBoard(),p=this.boardPoint(ev),part=board&&p?tokenBoardPart(board.point,p):null;
      if(part){
        this.canvas.style.cursor=part==='reset'?'pointer':'grab';
        this.canvas.title=TOKEN_BOARD_COPY[this.lastInput?.locale??'en'][part==='grab'?'move':'reset'];return;
      }
      this.canvas.removeAttribute('title');
    }
    if(this.liveOnlyControls){this.canvas.style.cursor='pointer';return;}

    if ((this.dragCandidate && ev.pointerId !== this.dragCandidate.pointerId) ||
        (this.panDrag && ev.pointerId !== this.panDrag.pointerId)) return;
    if (this.dragCandidate) {
      const dist = Math.hypot(
        ev.clientX - this.dragCandidate.startClientX,
        ev.clientY - this.dragCandidate.startClientY
      );
      if (!this.dragCandidate.isDragging && dist >= 6) {
        this.dragCandidate.isDragging = true;
        this.dragCandidate.pickedUpMs = performance.now();
        if (this.lastInput?.themeId === 'startup_office') {
          this.ensureAnimationLoopIfNeeded();
        }
        this.canvas.style.cursor = 'grabbing';
      }
      if (this.dragCandidate.isDragging && this.lastViewport) {
        this.positionDrag(this.dragCandidate,ev);
        this.renderNow();
      }
      return;
    }

    if (this.panDrag && ev.pointerId === this.panDrag.pointerId) {
      const dx = ev.clientX - this.panDrag.lastClientX;
      const dy = ev.clientY - this.panDrag.lastClientY;
      this.panDrag.lastClientX = ev.clientX;
      this.panDrag.lastClientY = ev.clientY;
      if (Math.hypot(dx, dy) >= 1) {
        this.panDrag.moved = true;
      }
      if (this.lastStageViewport) {
        this.camera.panByScreenDelta(dx, dy, this.lastStageViewport, true);
        this.onCameraChange?.();
        this.renderNow();
        this.ensureAnimationLoopIfNeeded();
      }
      return;
    }

    if (this.hitTestBoss(ev.clientX, ev.clientY) && this.onStrikeBoss) {
      this.canvas.style.cursor = 'pointer';
      this.onHoverBot?.(null);
      return;
    }

    const hovered = this.findHitBotId(ev.clientX, ev.clientY);
    if(this.lastInput&&this.allowsStudioDeskProps(this.lastInput)){
      const c=this.canvas.getBoundingClientRect(), x=ev.clientX-c.left,y=ev.clientY-c.top;
      const assistant=hovered?undefined:[...this.studioAssistantHoverBoxes].reverse().find(([,r])=>
        x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<=r[1]+r[3])?.[0];
      this.updateCrewHover(hovered?{botId:hovered}:assistant?{assistantId:assistant}:undefined);
    }
    this.canvas.style.cursor = hovered
      ? this.onMoveBot || (this.lastInput && this.allowsStudioDeskProps(this.lastInput))
        ? 'grab'
        : 'pointer'
      : this.camera.isZoomed()
        ? 'grab'
        : 'default';
    this.onHoverBot?.(hovered);
  };

  private releaseCapture(id:number):void {
    try { this.canvas.releasePointerCapture?.(id); } catch { /* Already released by the browser. */ }
  }

  private abortGesture():void {
    const gesture = this.arrangementDrag ?? this.boardDrag ?? this.dragCandidate ?? this.panDrag;
    this.boardDrag=null;this.arrangementDrag=null;this.stockDrag=null;
    this.pressedBot = undefined;
    if (!gesture) return;
    this.dragCandidate = null;
    this.panDrag = null;
    this.suppressNextClick = true;
    this.canvas.style.cursor = 'default';
    this.releaseCapture(gesture.pointerId);
  }

  private readonly handleBlur = ():void => {
    if(!this.captureOutput){
      this.reportSince=Date.now()+1;this.broadcastReport.clear();
    }
    this.abortGesture();this.selectArrangement(null);this.arrange?.anchor?.(null);
    this.studioCrewHover = undefined;
    if (this.active && this.pageVisible && !this.destroyed) this.renderNow();
  };

  private readonly handlePointerUp = (ev: PointerEvent): void => {
    const edit=this.arrangementDrag;
    if(edit?.pointerId===ev.pointerId){
      const p=this.boardPoint(ev);
      if(this.arranging()&&ev.isTrusted&&p){edit.changed||=crossedLayoutDragThreshold(edit.start,[ev.clientX,ev.clientY]);
        if(edit.changed)edit.raw=[edit.from[0]+p[0]-edit.pointer[0],edit.from[1]+p[1]-edit.pointer[1]];}
      this.arrangementDrag=null;this.canvas.style.cursor='default';this.releaseCapture(ev.pointerId);
      if(this.arranging()&&ev.isTrusted){
        if(edit.changed){
          this.suppressNextClick=true;
          const validated=this.arrangementPoint(edit.id,edit.raw);
          const ok=!!validated&&!!this.arrange?.change(edit.id,validated);
          this.selectArrangement(null);this.arrange?.result?.(ok);
        }else{this.selectArrangement(edit.id);this.suppressNextClick=false;}
      }else this.suppressNextClick=true;
      this.renderNow();return;
    }
    if(this.finishBoardGesture(ev)||this.liveOnlyControls)return;
    if (this.panDrag?.pointerId === ev.pointerId) {
      this.suppressNextClick = this.panDrag.moved;
      this.panDrag = null;
      this.releaseCapture(ev.pointerId);
      this.canvas.style.cursor = this.camera.isZoomed() ? 'grab' : 'default';
      return;
    }
    const cand = this.dragCandidate;
    if (!cand || ev.pointerId !== cand.pointerId) return;
    if (cand.isDragging && this.lastViewport) {
      // A fast release can arrive without a final move.
      this.positionDrag(cand,ev);
    }
    this.dragCandidate = null;
    this.releaseCapture(ev.pointerId);
    this.canvas.style.cursor = this.onMoveBot ? 'grab' : 'pointer';
    if (!cand.isDragging) {
      this.pressedBot = cand.botId;
      return;
    }
    this.suppressNextClick = true;
    const input = this.lastInput;
    if (!input) return;
    let snap:DeskPlacement|null = {at:cand.currentPos,clearOverride:false};
    if (this.allowsStudioDeskProps(input)) {
      const theme = officeThemeWithLayout(getThemeConfig(input.themeId,input.locale),this.photoFloor);
      const point = this.screenClientToNormalized(ev.clientX,ev.clientY);
      const target = point ? {x:point[0]*theme.designSize[0],y:point[1]*theme.designSize[1]} : cand.currentPos;
      const facility = petalFacilityDrop(theme,target) ?? petalFacilityDrop(theme,cand.currentPos);
      const visited = facility && input.motion.dropOfficeBot(input.snapshot,cand.botId,facility);
      if (!visited) input.motion.settleOfficeBot(cand.botId);
      snap = facility || input.officeLife?.party?.ids.includes(cand.botId) ? null : resolvePetalDrop(theme,input.motion.layout.botDesks,
        cand.botId,cand.currentPos,true,target,input.motion.officeVisits);
    }
    if (snap && this.onMoveBot) {
      this.deskDropIntent = { id:cand.botId, at:snap.at };
      try { this.onMoveBot(cand.botId,snap.at,snap.clearOverride,snap.swap); }
      finally { this.deskDropIntent=undefined; }
    }
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  };

  private readonly handlePointerCancel = (ev: PointerEvent): void => {
    if ((this.arrangementDrag ?? this.boardDrag ?? this.dragCandidate ?? this.panDrag)?.pointerId !== ev.pointerId) return;
    this.handleBlur();
  };

  private updateCrewHover(selection:StudioCrewSelection|undefined):void {
    const prior=this.studioCrewHover;
    if(prior===selection||(prior&&selection&&(('botId'in prior&&'botId'in selection&&prior.botId===selection.botId)||
        ('assistantId'in prior&&'assistantId'in selection&&prior.assistantId===selection.assistantId))))return;
    this.studioCrewHover=selection;
    if(this.active&&this.pageVisible)this.renderNow();
  }

  private readonly handlePointerLeave = (ev: PointerEvent): void => {
    const gesture = this.arrangementDrag ?? this.boardDrag ?? this.dragCandidate ?? this.panDrag;
    if (gesture) {
      if (gesture.pointerId !== ev.pointerId || this.canvas.hasPointerCapture?.(ev.pointerId)) return;
      this.handlePointerCancel(ev);
    }
    this.canvas.style.cursor = 'default';
    this.onHoverBot?.(null);
    this.updateCrewHover(undefined);
  };

  private readonly handleWheel = (ev: WheelEvent): void => {
    if (this.arrangementDrag || this.stockDrag || this.dragCandidate || !this.lastInput || !this.lastStageViewport) return;
    if (Math.abs(ev.deltaY) < 0.01) return;
    ev.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = ev.clientX - rect.left;
    const sy = ev.clientY - rect.top;
    const step = ev.deltaY < 0 ? CAMERA_ZOOM_STEP * 0.6 : -CAMERA_ZOOM_STEP * 0.6;
    const nextZoom = this.camera.targetZoom + step;
    this.camera.zoomAtScreenPoint(nextZoom, sx, sy, this.lastStageViewport, false);
    this.onCameraChange?.();
    this.renderNow();
    this.ensureAnimationLoopIfNeeded();
  };

  private getBgCache(targetW: number, targetH: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    if (!this.bgCacheCanvas) {
      const c = document.createElement('canvas') as HTMLCanvasElement;
      if (!c || typeof c.getContext !== 'function') return null;
      const cctx = c.getContext('2d');
      if (!cctx) return null;
      this.bgCacheCanvas = c;
      this.bgCacheCtx = cctx;
      this.bgCacheKey = '';
    }
    if (this.bgCacheCanvas.width !== targetW || this.bgCacheCanvas.height !== targetH) {
      this.bgCacheCanvas.width = targetW;
      this.bgCacheCanvas.height = targetH;
      this.bgCacheKey = '';
    }
    return this.bgCacheCtx;
  }

  private paintBackgroundDirect(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    vt: ViewportTransform,
    bgW: number,
    bgH: number,
    bgImg: HTMLImageElement | null,
    isCustomBg: boolean,photoExhibit?:PhotoExhibitStyle,fixtures?:OfficeFixturePlacements,stock?:DisplayInventory
  ): void {
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, cssW, cssH);
    if (bgImg) {
      if (isCustomBg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(vt.originX, vt.originY, bgW, bgH);
        ctx.clip();
        const iw = bgImg.naturalWidth || bgW;
        const ih = bgImg.naturalHeight || bgH;
        const coverScale = Math.max(bgW / Math.max(1, iw), bgH / Math.max(1, ih));
        const dw = iw * coverScale;
        const dh = ih * coverScale;
        const dx = vt.originX + (bgW - dw) * 0.5;
        const dy = vt.originY + (bgH - dh) * 0.5;
        ctx.drawImage(bgImg, dx, dy, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(bgImg, vt.originX, vt.originY, bgW, bgH);
        if(photoExhibit||fixtures||stock){
          ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
          if(photoExhibit)restorePhotoFloor(ctx,bgImg);
          paintMovedFixtures(ctx,bgImg,fixtures,'restore');
          paintMovedDecorations(ctx,bgImg,stock,'restore');
          if(photoExhibit)paintPhotoExhibit(ctx,bgImg,{...photoExhibit,floorRestored:true});
          paintMovedFixtures(ctx,bgImg,fixtures,'draw');
          paintMovedDecorations(ctx,bgImg,stock,'draw');
          ctx.restore();
        }
      }
    } else {
      ctx.fillStyle = '#292524';
      ctx.fillRect(vt.originX, vt.originY, bgW, bgH);
    }
  }

  setLiveOwnerPose(avatar:StageOwnerAvatarInput|null,desk:OwnerDeskAction|undefined){
    const input=this.lastInput;
    if(!input?.publishRecordPlayer)return;
    const previous=input.ownerAvatar;
    if(previous?.roaming&&avatar?.isMoving&&avatar.roaming&&!(this.reduceStudioMotion?.matches)){
      const [w,h]=getThemeConfig(input.themeId,'en').designSize;
      const next=[avatar.x*w,avatar.y*h] as const;
      const a=this.projectedOwnerWalk,now=performance.now();
      const from=a?sampleLiveOwnerWalk(a.from,a.to,(now-a.since)/210,input.themeId==='startup_office',this.photoFloor?.floor):
        [previous.x*w,previous.y*h] as const;
      this.projectedOwnerWalk={from,to:next,since:now};
    }else this.projectedOwnerWalk=null;
    input.ownerAvatar=avatar;input.projectedOwnerDesk=desk;
    const rest=avatar?.ownerLongSofa===true;
    input.motion.reserveStudioFacility(rest?'sofa':avatar?.facility,avatar?.facilitySlot,rest);
    if(this.active&&this.pageVisible&&!this.destroyed){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  }

  setLiveDeliveryPreview(preview:DeliveryPreview|null){
    const input=this.lastInput;
    if(!input?.publishRecordPlayer||!this.liveOnlyControls||this.captureOutput||this.destroyed)return;
    input.deliveryPreview=preview;
    if(this.active&&this.pageVisible){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  }

  setOperatorReaction(raw:unknown,rawPulse:unknown=null){
    if(!this.operatorDisplay||this.destroyed)return;
    const now=Date.now(),next=safeOperatorReaction(raw,now),old=this.operatorReaction;
    const pulse=safeOwnerReactionPulse(rawPulse,now);
    if(next?.kind===old?.kind&&next?.scope===old?.scope&&next?.startsAt===old?.startsAt&&next?.endsAt===old?.endsAt&&
      pulse?.startsAt===this.operatorReactionPulse?.startsAt)return;
    this.operatorReaction=next;this.operatorReactionPulse=pulse;
    if(this.lastInput&&this.active&&this.pageVisible){
      this.renderNow();this.ensureAnimationLoopIfNeeded();
    }
  }
  setOperatorAdvisor(raw:unknown){
    if(!this.operatorDisplay||!this.liveOnlyControls||this.captureOutput||this.destroyed)return;
    const next=readAdvisorPublicVisual(raw,Date.now()),old=this.operatorAdvisor;
    if(next?.startsAt===old?.startsAt&&next?.slot===old?.slot&&next?.motion===old?.motion)return;
    this.operatorAdvisor=next;
    if(this.lastInput&&this.active&&this.pageVisible){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  }
  refreshPublicLine(){
    if(!this.lastInput?.publicWork||this.destroyed||!this.active||!this.pageVisible)return;
    const now=Date.now();
    this.publicLines.pulse(now);
    if(this.publicLines.read(now).length){this.renderNow();this.ensureAnimationLoopIfNeeded();}
  }
  setPrivateBotSpeech(cue:OperatorStageSpeech|null){
    if(!this.operatorDisplay||!this.liveOnlyControls||this.captureOutput||this.destroyed)return;
    const now=Date.now(),next=cue&&Number.isSafeInteger(cue.slot)&&cue.slot>=0&&cue.slot<20&&cue.until>now&&cue.until<=now+4000?cue:null;
    const old=this.privateBotSpeech;
    if(next?.slot===old?.slot&&next?.text===old?.text&&next?.until===old?.until)return;
    this.privateBotSpeech=next;
    if(this.privateSpeechTimer!==null)clearTimeout(this.privateSpeechTimer);
    this.privateSpeechTimer=next?setTimeout(()=>this.setPrivateBotSpeech(null),Math.max(1,next.until-now)):null;
    if(this.lastInput&&this.active&&this.pageVisible)this.renderNow();
  }
  setPublishedOwnerAnswer(raw:unknown){
    if(this.destroyed||this.operatorDisplay&&!this.liveOnlyControls&&!this.captureOutput)return;
    const next=safePublishedRoomAnswer(raw,Date.now()),previous=this.publicOwnerAnswer;
    if(next?.publishedAt===previous?.publishedAt&&next?.expiresAt===previous?.expiresAt&&next?.text===previous?.text)return;
    this.publicOwnerAnswer=next;
    if(this.lastInput&&this.active&&this.pageVisible){
      this.renderNow();this.ensureAnimationLoopIfNeeded();
    }
  }
  private approvedOwnerSpeech(input:StageRenderInput,now:number):OperatorReaction|null{
    if(!this.allowsStudioDeskProps(input)||!this.captureOutput&&!this.windowVisible)return null;
    const offered=this.captureOutput||this.liveOnlyControls||!this.operatorDisplay?this.publicOwnerAnswer:
      input.showRoomGuests?input.roomPublishedAnswer:null;
    const answer=safePublishedRoomAnswer(offered,now);
    return answer&&(this.captureOutput||answer.publishedAt>=this.artifactSince)?{kind:'answer',scope:'live',answer:answer.text,startsAt:answer.publishedAt,endsAt:answer.expiresAt}:null;
  }
  private officeReaction(input:StageRenderInput,now:number):OperatorReaction|null{
    if(!this.allowsStudioDeskProps(input))return null;
    if(this.operatorDisplay&&this.windowVisible&&(!input.redactMode||this.liveOnlyControls)&&this.operatorReaction){
      return safeOperatorReaction(this.operatorReaction,now);
    }
    return input.publishRecordPlayer?safeLocalReaction(input.localReaction,now):null;
  }
  private officeReactionPulse(input:StageRenderInput,now:number):OwnerReactionPulse|null{
    if(!this.allowsStudioDeskProps(input))return null;
    if(this.operatorDisplay&&this.windowVisible&&(!input.redactMode||this.liveOnlyControls)&&this.operatorReactionPulse){
      return safeOwnerReactionPulse(this.operatorReactionPulse,now);
    }
    return input.publishRecordPlayer?safeOwnerReactionPulse(input.localReactionPulse,now):null;
  }

  private cancelQqExpiry(){
    if(this.qqExpiryTimer!==null)clearTimeout(this.qqExpiryTimer);
    this.qqExpiryTimer=null;this.qqExpiryAt=Infinity;
  }
  /** An unchanged bridge heartbeat can renew the same line; its last visible
   * frame still expires when no animation is running (including reduce motion). */
  private scheduleQqExpiry(now=Date.now()){
    const music=this.qqMusic,until=music.state==='playing'?music.until:Infinity;
    if(this.destroyed||!this.active||!this.pageVisible||!this.canvas.isConnected||!Number.isFinite(until)||until<=now){
      this.cancelQqExpiry();return;
    }
    if(this.qqExpiryAt===until&&this.qqExpiryTimer!==null)return;
    this.cancelQqExpiry();this.qqExpiryAt=until;
    this.qqExpiryTimer=setTimeout(()=>{
      this.qqExpiryTimer=null;this.qqExpiryAt=Infinity;
      if(this.destroyed||!this.active||!this.pageVisible)return;
      if(this.qqMusic.state==='playing'&&this.qqMusic.until<=Date.now())this.setQqMusic(null);
      else this.scheduleQqExpiry();
    },Math.max(1,until-now));
  }

  setQqMusic(raw:unknown){
    const last=this.qqMusic,music=safeQqMusic(raw,Date.now(),true);
    this.qqMusic=music;this.scheduleQqExpiry();
    if(last.state===music.state&&(!('title' in last)||'title' in music&&last.title===music.title&&
      last.artist===music.artist&&last.line===music.line&&last.nextLine===music.nextLine&&last.lineAt===music.lineAt&&
      last.trail?.text===music.trail?.text&&last.trail?.at===music.trail?.at&&last.fixture===music.fixture))return;
    if(this.lastInput&&this.active&&this.pageVisible&&!this.destroyed){
      this.renderNow();this.ensureAnimationLoopIfNeeded();
    }
  }
  /** Only this already-mounted dedicated renderer can replace its visual layer. */
  setCaptureVisual(layer:CaptureVisualLayer|null):boolean{
    if(!this.captureOutput||!this.lastInput||!this.active||!this.pageVisible||this.destroyed)return false;
    if(layer&&this.lastInput.themeId!=='startup_office')return false;
    const old=this.captureVisual;this.captureVisual=layer;
    if(this.renderNow())return true;
    this.captureVisual=old;return false;
  }

  renderNow(sampledCrew?:StudioCrewFrame):boolean{
    if(!this.lastInput||this.destroyed||!this.active||!this.pageVisible||this.recovery.blocked)return false;
    // The full-window private Live overlay already paints the scene.
    // Keep advanceFrame's logical motion/owner clocks and worker updates,
    // but don't spend a second raster pass on the completely covered canvas.
    if(this.artifactSurfaceAllowed?.()===false){
      this.artifact(this.lastInput,Date.now());
      return false;
    }
    try{
      if(!this.ctx||this.ctx.isContextLost?.()){this.failOfficeFrame('graphics');return false;}
      const didDraw=this.renderOfficeFrame(this.ctx,this.lastInput,sampledCrew);
      if(didDraw)this.recovery.healthy();
      return didDraw;
    }catch{this.failOfficeFrame('graphics');return false;}
  }

  private renderOfficeFrame(ctx:CanvasRenderingContext2D,input:StageRenderInput,sampledCrew?:StudioCrewFrame):boolean{

    const dpr = this.dpr;
    const cssW = this.cssW > 0 ? this.cssW : this.canvas.width / dpr;
    const cssH = this.cssH > 0 ? this.cssH : this.canvas.height / dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const locale = input.locale ?? 'en';
    const s = tStrings(locale);
    const theme: ThemeConfig = officeThemeWithLayout(getThemeConfig(input.themeId, locale),this.photoFloor);
    const board=!input.replay?.isReplay&&!input.timelapseActive&&!input.gitTheater?.isActive()?input.deliveryShowcase:undefined;
    // Viewport always uses the complete office; showcase is a floor prop.
    const stageVp = createStageViewport(cssW, cssH, theme.designSize);
    this.lastStageViewport = stageVp;
    const vt = composeViewportTransform(stageVp, {
      zoom: this.camera.zoom,
      panX: this.camera.panX,
      panY: this.camera.panY,
    });
    this.lastViewport = vt;
    const bgW = vt.designW * vt.scale;
    const bgH = vt.designH * vt.scale;
    const displayTimestampMs = this.resolveDisplayTimestampMs(input);
    const {phase:atmospherePhase,weatherKind}=this.resolveWeatherForInput(input);
    const petalScene=this.allowsStudioDeskProps(input);
    const petalNight=petalScene && atmospherePhase==='night';
    const chosenBg=petalScene?petalBackground(atmospherePhase):resolveThemeAssetPath(input.themeId);
    const customBgUrl = input.customBackground
      ? validateCustomAssetDataUrl(input.customBackground, 'background')
      : null;
    const customBgImg = customBgUrl ? this.loadImage(customBgUrl) : null;
    const chosenImg=customBgImg??this.loadImage(chosenBg);
    const bgImg=chosenImg??this.loadImage(resolveThemeAssetPath(input.themeId));
    if(!bgImg&&this.failedImagePaths.has(chosenBg)&&this.failedImagePaths.has(resolveThemeAssetPath(input.themeId))){
      ctx.restore();this.watchBackdrop(true);this.failOfficeFrame('asset');return false;
    }
    this.watchBackdrop(!!bgImg);
    if(!bgImg&&this.recovery.recovering){ctx.restore();return false;}
    const galleryArt=(input.photoMedia??input.publicPhotoMedia)?.gallery??undefined;
    const photoExhibit=petalScene&&!customBgUrl?{locale,night:petalNight,anchor:this.photoAnchor(),artwork:galleryArt}:undefined;
    const photoKey=photoExhibit?[locale,petalNight,photoExhibit.anchor?.[0],photoExhibit.anchor?.[1],galleryArt?.pixels].join(':'):'none';
    const backdropFixtures=petalScene&&!customBgUrl?this.photoFloor?.fixtures:undefined;
    const backdropStock=petalScene&&!customBgUrl?this.displayStock():undefined;
    const fixtureKey=backdropFixtures?JSON.stringify(backdropFixtures.positions):'';
    const decorKey=backdropStock?decorationKey(backdropStock):'';
    const bgImgDim = bgImg ? `${bgImg.naturalWidth}x${bgImg.naturalHeight}` : 'none';
    const bgKey = `${this.canvas.width}x${this.canvas.height}:${dpr}:${input.themeId}:${chosenImg ? chosenBg : 'fallback'}:${customBgUrl ?? ''}:${bgImgDim}:${photoKey}:${fixtureKey}:${decorKey}:${vt.originX.toFixed(2)},${vt.originY.toFixed(2)},${vt.scale.toFixed(4)}`;
    const bgCtx = this.getBgCache(this.canvas.width, this.canvas.height);
    if (bgCtx && this.bgCacheCanvas) {
      if (this.bgCacheKey !== bgKey) {
        bgCtx.save();
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bgCtx.clearRect(0, 0, cssW, cssH);
        this.paintBackgroundDirect(
          bgCtx,
          cssW,
          cssH,
          vt,
          bgW,
          bgH,
          bgImg,
          Boolean(customBgImg),photoExhibit,backdropFixtures,backdropStock
        );
        bgCtx.restore();
        this.bgCacheKey = bgKey;
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.bgCacheCanvas, 0, 0);
      ctx.restore();
    } else {
      this.paintBackgroundDirect(ctx, cssW, cssH, vt, bgW, bgH, bgImg, Boolean(customBgImg),photoExhibit,backdropFixtures,backdropStock);
    }

    const nowPhoto=Date.now(),reducedPhoto=Boolean(this.reduceStudioMotion?.matches);
    const photoStage=photoExhibit&&bgImg?photoStudioFrame(input.photoStudio??input.photoMedia?.studio,nowPhoto,reducedPhoto):null;
    if(photoStage&&photoExhibit){
      const anchor=photoExhibit.anchor??this.photoAnchor()??DEFAULT_PHOTO_LAYOUT.positions['photo-corner'];
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      if(input.photoAlbum){
        this.schedulePhotoStudio(this.albumPainter.paint(ctx,anchor,input.photoAlbum,locale,nowPhoto,reducedPhoto));
      }else{
        this.albumPainter.clear();this.schedulePhotoStudio(photoStage);
        paintPhotoStudioBackdrop(ctx,anchor,photoStage,undefined,(input.photoMedia??input.publicPhotoMedia)?.studioArt);
      }
      ctx.restore();
    }else{this.albumPainter.clear();this.schedulePhotoStudio(null);}

    this.petalWeatherVisible=false;
    if(petalScene && weatherKind!=='clear' && showsPetalWindows(vt,cssW,cssH)){
      const glass=this.loadImage(PETAL_GLASS_PATH);
      if(glass) this.petalWeatherVisible=this.petalWeather.paint(ctx,glass,weatherKind,atmospherePhase,
        input.motion.elapsedSecs,Boolean(this.reduceStudioMotion?.matches),vt);
    }

    const { snapshot, motion, redactMode, selectedBotId, botAppearances } = input;
    const layout = motion.layout;
    const officeVisits = this.allowsOfficeBreaks(input, Boolean(theme.officeInteractions)) ? motion.officeVisits.filter(v=>!this.dragCandidate?.isDragging||this.dragCandidate.botId!==v.botId) : [];
    const officeBreak=officeVisits.filter(v=>deskActivity(v.kind)&&!v.longSleep&&!v.waking);
    const longSleep=motion.longSleepingBots;
    const life=petalScene?input.officeLife:undefined;
    const social=life?.frame;
    const ownerSofa=petalScene&&input.ownerAvatar?.ownerLongSofa===true;
    const host=ownerSofa?undefined:social?.owner;
    const speechNow=Date.now();
    const validatedAdvisor=petalScene?readAdvisorPublicVisual(this.operatorAdvisor??input.advisor,speechNow):null;
    const advisor=validatedAdvisor&&(this.reduceStudioMotion?.matches?{...validatedAdvisor,reducedMotion:true}:validatedAdvisor);
    const advisorBotId=advisor?input.snapshot.botOrder[advisor.slot]:null;
    const advisorAction=advisor?advisorPose(advisor,speechNow):null;
    let advisorBody:Rect|null=null;
    const welcomeCandidate=(input.publishRecordPlayer||input.showRoomGuests)&&this.allowsStudioDeskProps(input)?safeLocalReaction(input.viewerWelcome,speechNow):null;
    const viewerWelcome=welcomeCandidate?.kind==='enter'?welcomeCandidate:null;
    const primaryReaction=this.officeReaction(input,speechNow),reaction=viewerWelcome&&primaryReaction?.kind==='enter'?null:primaryReaction,reviewedSpeech=this.approvedOwnerSpeech(input,speechNow),
      ownerPulse=this.officeReactionPulse(input,speechNow),
      reactionSpeaker=reaction&&'speaker' in reaction?reaction.speaker:undefined,ownerGesture=(reactionSpeaker===undefined?reaction:null)??viewerWelcome??reviewedSpeech;
    const seatedOwner=petalScene&&!host&&!input.ownerAvatar?.roaming?
      (life?.action??input.projectedOwnerDesk??(ownerGesture||ownerPulse?'sit':undefined)):undefined;
    const ownerVisit = petalScene ? input.ownerAvatar?.recreation : undefined;
    const sharingFacility=(a:OfficeBreakVisual)=>a.phase==='action' && (
      (ownerVisit && a!==ownerVisit && ownerVisit.kind===a.kind) ||
      officeVisits.some(v=>v!==a && v.phase==='action' && v.kind===a.kind));
    const reducedPetal=Boolean(this.reduceStudioMotion?.matches);
    const holiday = input.holiday && !input.replay?.isReplay && !input.timelapseActive && !input.gitTheater?.isActive()
      ? HOLIDAY_ART[input.holiday] : undefined;
    if (holiday && !customBgUrl) {
      paintHolidayRoom(ctx, vt, input.themeId, holiday,
        reducedPetal || input.christmasPaused || this.handAnimationsDegraded ? 0 : motion.elapsedSecs);
    }
    const christmasOn=petalScene&&holiday?.id==='christmas',treeAnchor=inventoryTreeAnchor(this.displayStock());
    const shelfDelta=this.photoFloor?fixtureDelta('books',fixtureAt(this.photoFloor.fixtures,'books')):undefined;
    const christmasFrame=this.christmas.step(input.christmasClock?.()??Date.now(),{
      enabled:christmasOn&&!input.christmasPaused&&this.active&&this.pageVisible,
      preview:input.christmasPreview===true,
      reduced:reducedPetal,treeAnchor,shelfDelta,
    },()=>{
      const out:SantaTarget[]=[];
      if(host||seatedOwner||input.ownerAvatar?.roaming){
        const ownerFoot:[number,number]=host?[host.footX,host.footY]:seatedOwner?[...OWNER_DESK_FOOT]:
          [input.ownerAvatar!.x*theme.designSize[0],input.ownerAvatar!.y*theme.designSize[1]];
        out.push({key:'owner',foot:ownerFoot,mayReact:!life?.party&&!input.ownerAvatar?.isMoving,visit:true});
      }
      const busyItems=officeWorkItemOwners(snapshot);
      for(const id of snapshot.botOrder.slice(0,20)){
        const bot=snapshot.bots[id],desk=layout.botDesks.get(id);
        if(!desk||!idleForOfficeBreak(bot,snapshot,busyItems)||longSleep.has(id)||life?.party||social?.bots.has(id)||
          this.dragCandidate?.isDragging&&this.dragCandidate.botId===id)continue;
        const visit=officeVisits.find(v=>v.botId===id);
        if(visit&&(visit.longSleep||visit.waking||visit.kind==='nap'||visit.phase!=='action'))continue;
        out.push({key:id,foot:visit?visit.position:[desk.x,desk.y],mayReact:true,visit:!!visit});
      }
      return out;
    });
    if(christmasOn){
      paintStudioChristmas(ctx,vt,atmospherePhase,christmasFrame,treeAnchor);
      if(!this.captureOutput&&!redactMode)paintChristmasCheer(ctx,vt,christmasFrame,locale);
    }else if(petalScene&&!customBgUrl)paintStudioTree(ctx,vt,atmospherePhase,treeAnchor);
    this.scheduleChristmas(this.christmas.nextPaintAt,input);
    if(this.captureOutput&&petalScene&&this.captureVisual&&!customBgUrl){
      const {surface,box:[x,y,w,h]}=this.captureVisual;
      ctx.save();
      ctx.globalAlpha*=petalNight?.70:atmospherePhase==='sunset'?.84:1;
      ctx.drawImage(surface,vt.originX+x*vt.scale,vt.originY+y*vt.scale,w*vt.scale,h*vt.scale);
      ctx.restore();
    }
    const canPaintRecord=petalScene&&!input.replay?.isReplay&&!input.timelapseActive&&!input.gitTheater?.isActive()&&!customBgUrl;
    const privateRecord=Boolean(this.qqStatusHelp)&&(this.liveOnlyControls||!redactMode);
    const timeForRecord=Date.now();this.scheduleQqExpiry(timeForRecord);
    const status=canPaintRecord&&privateRecord&&this.windowVisible?qqMusicHint(this.qqMusic,locale,timeForRecord):null;
    if(this.qqStatusHelp){
      const [rx,ry]=recordPoint(this.photoFloor?.fixtures),[px,py]=designToScreen(vt,rx+57,ry-27);
      this.qqStatusHelp.place(status,px,py,cssW,cssH);
    }
    motion.setOfficeConversationPaused(Boolean(this.dragCandidate?.isDragging || life?.party || reducedPetal));
    const greeting=motion.bubbles.find(b=>b.encounter);
    const speaker=greeting?.anchorActorKey?.slice(4);
    const talkingAt=officeVisits.find(v=>v.botId===speaker && v.phase==='action')?.kind;
    const paintBreak = (layer: 'below' | 'above') => {
      const geometry=theme.officeInteractions;
      if(!geometry)return;
      const visits=[...officeVisits,...(ownerVisit?[ownerVisit]:[])];
      ctx.save();
      ctx.translate(vt.originX, vt.originY);
      ctx.scale(vt.scale, vt.scale);
      if(layer==='below'&&petalScene)paintPetalFacilities(ctx,geometry,visits,petalNight,reducedPetal);
      if(canPaintRecord){
        const published=!!this.captureOutput||input.publishRecordPlayer===true;
        paintRecordPlayer(ctx,atmospherePhase,qqMusicLook(published||!redactMode?this.qqMusic:null,locale,timeForRecord,reducedPetal,
          privateRecord?'office':'capture'),
          motion.elapsedSecs,layer,reducedPetal,recordGesture(visits.find(v=>v.kind==='records'&&v.phase==='action'),reducedPetal),recordPoint(geometry.fixtures));
      }
      for(const visit of visits){
        if(visit.manual && (visit.cargoProgress??0)<1)continue;
        ctx.save();
        if(input.filterMatchedBotIds&&visit!==ownerVisit&&!input.filterMatchedBotIds.has(visit.botId))ctx.globalAlpha*=.24;
        paintOfficeBreakProps(ctx,visit,geometry,layer,holiday,reducedPetal);
        if(petalScene)paintPetalFacilityAction(ctx,visit,geometry,layer,reducedPetal);
        ctx.restore();
      }
      if(petalScene&&layer==='above'&&input.ownerAvatar?.roaming){
        if(motion.ownerSocial)paintPetalSocial(ctx,motion.ownerSocial,reducedPetal);
        if(!this.captureOutput&&!this.liveOnlyControls)paintPetalFacilityHints(ctx,geometry,locale,officeVisits.map(v=>v.kind),input.ownerAvatar.facility);
      }
      ctx.restore();
    };
    const elapsedSecs = motion.elapsedSecs;
    this.weather.syncKind(petalScene?'clear':weatherKind, theme.designSize);
    const pulseHigh = this.animTick % 2 === 0;
    const runtimeDimmed = !snapshot.runtime.connected && Object.keys(snapshot.bots).length > 0;
    const uiScale = Math.max(0.76, Math.min(1.18, vt.scale));
    const filterSet = input.filterMatchedBotIds ?? null;
    const filterActive = filterSet !== null;
    const mvpBotId = input.mvpBotId ?? null;

    const orderedBots: BotState[] =
      snapshot.botOrder.length > 0
        ? snapshot.botOrder
            .filter((id) => isSafeKey(id) && Object.hasOwn(snapshot.bots, id))
            .map((id) => snapshot.bots[id])
        : Object.values(snapshot.bots);

    type ActorRenderItem = {
      botId: string | null;
      footX: number;
      footY: number;
      zBias: number;
      spritePath: string;
      fallbackSpritePath: string | null;
      idleFallbackSpritePath?: string;
      fitness?: ReturnType<typeof fitnessPose>;
      officeMotion?: ReturnType<typeof officeBreakActorMotion>;
      cargo?: PetalCargo;
      restingOnSofa?: boolean;
      ownerSofaResting?:boolean;
      studioTurn?: number;
      alpha?: number;
      seatOffsetX: number;
      seatOffsetY: number;
      isCustomAvatar?: boolean;
      scale: number;
      anchor: [number, number];
      basePx: number;
      yBobPx: number;
      facing: Facing;
      spriteFlip: 'none' | 'horizontal';
      carryProp: CarryProp | null;
      grayscale: boolean;
      dimmed: boolean;
      filterHighlighted: boolean;
      spotlighted: boolean;
      selected: boolean;
      needsOwner: boolean;
      error?: boolean;
      isWorker: boolean;
      assistantId?:string;
      isOwner?: boolean;
      nearbyHighlight?: boolean;
      isDragging?: boolean;
      crew?: boolean;
      workHand?: { kind: WorkHandKind; offset: number } | null;
    };

    type BotOverlay = {
      speechRect: Rect;
      cargoLine: string;
      exercising: boolean;
      botId: string;
      name: string;
      status: BotActivityStatus;
      taskTitle: string | null;
      screenX: number;
      screenY: number;
      spriteTopY: number;
      spriteRect: Rect;
      monitorSeat?: boolean;
      monitorTag?: { screenX: number; designWidth: number };
      sofaTag?: boolean;
      selected: boolean;
      activeWorkerCount: number;
      dimmed: boolean;
      isMvp: boolean;
      rpgLevel: number | null;
      stuckMinutes: number | null;
    };

    type WorkerOverlay = {
      provider: string;
      activity: string;
      unverifiableWarning: boolean;
      screenX: number;
      screenY: number;
      spriteRect: Rect;
      dimmed: boolean;
    };

    type DeskMiniProp = {
      glyph: string;
      bg: string;
      border: string;
      fg: string;
      screenX: number;
      screenY: number;
    };

    const stuckByBot = stuckAlertByBotMap(input.stuckAlerts ?? []);

    const actors: ActorRenderItem[] = [];
    const botOverlays: BotOverlay[] = [];
    const workerOverlays: WorkerOverlay[] = [];
    const deskProps: DeskMiniProp[] = [];
    const studioPresentation = this.allowsStudioDeskProps(input);
    const awaySeats = new Set<string>();
    const studioActors = studioPresentation ? sampledCrew?.actors??motion.studioAssistants.actors() : [];
    const crewEffects = studioPresentation&&!this.reduceStudioMotion?.matches
      ? sampledCrew?.effects??createStudioCrewFrame(studioActors,locale,false).effects : [];
    const crewSelection=studioPresentation&&(this.studioCrewHover??(this.studioCrewFocus?{botId:this.studioCrewFocus}:undefined));
    const crewFamily=crewSelection?studioCrewFamily(studioActors,crewSelection):null;
    const crewEffectById = new Map(crewEffects.map(e=>[e.id,e]));
    const crewInk = new Map<string,Rect>();
    const workerBodies = new Map<string,Rect>();
    const deskDisplays=this.desktopDisplays(input,theme);
    const ornaments:Array<DeskOrnamentSpot & {carried:boolean;dimmed:boolean}>=[];
    let petalFilms: readonly StudioScreenPlayback[] = [];
    const bouncedLight = (x:number,y:number):number => {
      let glow=0;
      for(const p of petalFilms){
        const [sx,sy,sw,sh]=p.screen;
        const d=Math.hypot(x-(sx+sw/2),y-(sy+sh+7));
        if(d<67) glow=Math.max(glow,(1-d/67)*petalScreenSpillStrength(p));
      }
      return glow;
    };
    const paintDeskLight=(x:number,y:number,dimmed:boolean)=>{
      if(dimmed)ctx.globalAlpha*=.24;
      if(petalNight){
        const light=.76+petalLocalWarmth(x,y)*.26+bouncedLight(x,y);
        // Avoid a separate filter pass for every key, line and highlight.
        ctx.globalAlpha*=Math.min(1,light);
      }
    };
    const drawOrnaments=(carried:boolean)=>{
      for(const k of ornaments) {
        if(k.carried!==carried)continue;
        const [px,py]=designToScreen(vt,k.x,k.y);
        ctx.save();
        paintDeskLight(k.x,k.y,k.dimmed);
        paintDeskOrnament(ctx,k.id,px,py,vt.scale*k.size,k.carried);
        ctx.restore();
      }
    };
    const drawDisplayShelves=()=>{
      for(const [id,display] of deskDisplays){
        if(!display.shelf)continue;
        const {x,y,width}=display.shelf,[sx,sy]=designToScreen(vt,x,y);
        ctx.save();
        paintDeskLight(x,y,filterActive&&!filterSet.has(id));
        paintDeskDisplayShelf(ctx,sx,sy,width,vt.scale,theme.id);
        ctx.restore();
      }
    };

    const photoNow=Date.now(),gallery=petalScene&&this.photoFloor&&this.photoVisitors&&this.photoVisitors.at+1800>photoNow&&
      !social&&!input.officeLife?.party?this.photoVisitors:null;
    if(!gallery&&this.photoVisitors&&this.photoVisitors.at+1800<=photoNow){this.photoVisitors=null;motion.reservePhotoVisitors([]);}
    const galleryPoses=new Map(gallery?.traces.map(t=>[this.photoRoster[t.slot-1],t])??[]);
    const actualVisits=gallery?new Set(officeVisits.map(v=>v.botId)):null;
    let visiblePhotoCard=false;
    orderedBots.forEach((bot, idx) => {
      const desk = layout.botDesks.get(bot.id);
      if (!desk) return;

      const isDraggingBot = Boolean(
        this.dragCandidate?.isDragging && this.dragCandidate.botId === bot.id
      );
      const rawPose = motion.actorPose(`bot:${bot.id}`, [desk.x, desk.y]);
      const participant=social?.bots.get(bot.id);
      // Faster returnees sit down immediately, even while others are still on the road.
      const guest=social?.phase==='return' && participant && !participant.moving &&
        Math.hypot(participant.footX-desk.x,participant.footY-desk.y)<.1 ? undefined : participant;
      const studioMove = !guest && deskDisplays.has(bot.id) && !isDraggingBot ? motion.deskMoves.frame(bot.id) : null;
      const galleryTrack=galleryPoses.get(bot.id),routed=galleryTrack&&!guest&&!isDraggingBot&&!studioMove&&!actualVisits?.has(bot.id)&&
        (galleryTrack.phase==='return'||idleForOfficeBreak(bot,input.snapshot))?photoVisitPose(galleryTrack,photoNow):null;
      const photoPose=routed&&(!reducedPetal||!routed.moving)?routed:null;
      if(photoPose&&galleryTrack?.phase==='out'&&!photoPose.moving&&photoNow>=galleryTrack.start&&this.photoFloor&&
          Math.hypot(photoPose.point[0]-this.photoFloor.photo.seats[galleryTrack.seat][0],photoPose.point[1]-this.photoFloor.photo.seats[galleryTrack.seat][1])<.5){
        const ack=galleryTrack.slot+':'+galleryTrack.start;
        if(!this.liveOnlyControls&&!this.captureOutput&&this.photoArrival&&!this.photoAcknowledged.has(ack)){
          if(this.photoAcknowledged.size>=12)this.photoAcknowledged.clear();
          this.photoAcknowledged.add(ack);this.photoArrival(galleryTrack.slot);
        }
        if(gallery?.cardSlot===galleryTrack.slot)visiblePhotoCard=true;
      }
      const pose = isDraggingBot
        ? {
            ...rawPose,
            facing:this.dragCandidate!.facing??rawPose.facing,
            footX: this.dragCandidate!.currentPos.x,
            footY: this.dragCandidate!.currentPos.y,
            isWalking: false,
          }
        : guest ? {...guest,isWalking:true,carryProp:null,yBobPx:guest.moving&&!reducedPetal?-Math.abs(Math.sin(elapsedSecs*16))*3:0}
        : studioMove ? { ...rawPose, facing:studioMove.phase==='place'?rawPose.facing:studioMove.facing, footX: studioMove.position.x, footY: studioMove.position.y, isWalking: studioMove.phase!=='place' }
        : photoPose ? {...rawPose,footX:photoPose.point[0],footY:photoPose.point[1],facing:photoPose.facing,isWalking:photoPose.moving,yBobPx:0,carryProp:null}
        : rawPose;
      const charId = resolveCharacterIdWithPrefs(botAppearances, bot.id, bot.name);
      const spec = CHARACTER_SPECS[charId];
      const visit = !photoPose && !isDraggingBot && !guest ? officeVisits.find(v=>v.botId===bot.id) : null;
      if (visit && visit.phase==='action' && visit.kind===talkingAt &&
          (talkingAt==='tea' || talkingAt==='books' || talkingAt==='sofa')) {
        const peers=officeVisits.filter(v=>v.kind===talkingAt && v.phase==='action' && v.botId!==bot.id);
        const other=peers.find(v=>v.botId===speaker) ?? peers.sort((a,b)=>
          Math.abs(a.position[0]-pose.footX)-Math.abs(b.position[0]-pose.footX))[0];
        if(other)pose.facing=other.position[0]<pose.footX?'Left':'Right';
      }
      const puttingDown = visit?.manual && (visit.cargoProgress??0)<1;
      const officeMotion = visit && !puttingDown ? officeBreakActorMotion(visit,sharingFacility(visit)) : undefined;
      const sofa = !puttingDown && visit?.kind === 'sofa' && visit.phase === 'action';
      // Use the displayed pose, including a held drag, social activities,
      // handoffs and desk moves. Custom avatar images still occupy their seat.
      if (desk.screen && (isDraggingBot || pose.isWalking || guest ||
          (visit && isOfficeVisitAway(visit)) ||
          Math.hypot(pose.footX-desk.x, pose.footY-desk.y)>2)) awaySeats.add(bot.id);
      const monitorSeat = Boolean(desk.screen && !photoPose && !input.customBackground && !pose.isWalking && !isDraggingBot);

      let yBobPx = 0;
      let xShakePx = 0;
      if (isDraggingBot) {
        yBobPx = -8 * vt.scale;
      } else if (studioMove) {
        yBobPx = studioMove.phase==='place'&&desk.screen ? 0 : -studioMove.lift * vt.scale;
      } else if (pose.isWalking) {
        yBobPx = pose.yBobPx;
      } else if (!studioPresentation) {
        // Petal's seated body/chair never bobs for a status change. Screens, badges and
        // separate effects communicate work/warnings; preserve legacy maps and playback.
        if (bot.status.kind === 'Working') {
          yBobPx = (this.animTick + idx) % 2 === 0 ? -1.5 : 1.5;
        } else if (bot.status.kind === 'NeedsOwner') {
          yBobPx = -Math.abs(Math.sin(elapsedSecs * 6 + idx)) * 3.5;
        } else if (bot.status.kind === 'Blocked') {
          yBobPx = -Math.abs(Math.sin(elapsedSecs * 7.5 + idx * 0.9)) * 3.8;
          xShakePx = Math.sin(elapsedSecs * 14 + idx) * 1.8;
        }
      }

      const advisory=advisorAction&&bot.id===advisorBotId&&bot.status.kind==='Idle'&&!bot.paused&&!bot.currentTool&&
        !bot.activeWorkerCount&&!bot.needsYouCount&&!longSleep?.has(bot.id)&&!visit&&!guest&&!isDraggingBot&&!pose.isWalking
        ? advisorAction : null;
      if(advisory)yBobPx+=advisory.head*.58*vt.scale;

      if (greeting && speaker===bot.id && !isDraggingBot) {
        const beat=Math.min(1,(greeting.maxTtl-greeting.ttl)/.38);
        yBobPx+=1.6*vt.scale*Math.sin(Math.PI*beat);
      }
      const selected = selectedBotId === bot.id;
      const needsOwner = bot.status.kind === 'NeedsOwner';
      const grayscale = bot.status.kind === 'Paused';
      const isMatched = !filterActive || filterSet.has(bot.id);
      const dimmed = !isDraggingBot && filterActive && !isMatched;
      const filterHighlighted = filterActive && isMatched;
      const spotlighted =
        this.camera.spotlightBotId === bot.id && this.camera.spotlightRemainingSecs > 0;

      const mapLevel=input.showBotLevels===false?null
        : input.botLevels ? safeMapLevel(Object.hasOwn(input.botLevels,bot.id)?input.botLevels[bot.id]:undefined)
        : mapLevelForBot(input.rpgProfiles,bot.id);
      const nearbyHighlight = Boolean(
        input.ownerAvatar?.roaming && input.ownerAvatar.nearbyBotId === bot.id
      );

      const display=deskDisplays.get(bot.id);
      const cargo:PetalCargo|undefined=isDraggingBot || visit?.manual ? {
        kind:petalCargoKind(bot.id,display?.items[0]?.id),
        placed:visit?.cargoProgress??0,
        mood:isDraggingBot?'lift':visit?.phase==='action'?'happy':'return',
        time:visit?.time??elapsedSecs, facility:visit?.kind, slot:visit?.slot, sharing:Boolean(visit && sharingFacility(visit)),
        quiet: Boolean(greeting && (speaker===bot.id || (visit && visit.kind===talkingAt))),
        rise:officeMotion?.rise,
      }:undefined;
      if(display) {
        const picked=this.dragCandidate?.pickedUpMs;
        const pickup=isDraggingBot?Math.max(.40,Math.min(1,(performance.now()-(picked??0))/115)):studioMove?.carry??0;
        const moving=isDraggingBot||Boolean(studioMove);
        for(const [i,item] of display.items.entries()){
          if(cargo && i===0) continue;
          const handX=pose.footX+(pose.facing==='Left'?-17:22)+(i-(display.items.length-1)/2)*14;
          const handY=pose.footY-36+yBobPx/vt.scale+i*2;
          const fromX=studioMove&&studioMove.phase!=='place'?item.x+pose.footX-desk.x:item.x;
          const fromY=studioMove&&studioMove.phase!=='place'?item.y+pose.footY-desk.y:item.y;
          ornaments.push({...item,
            x:fromX+(handX-fromX)*pickup,y:fromY+(handY-fromY)*pickup,
            carried:moving&&pickup>0,dimmed,
          });
        }
      }

      const customAvatarUrl =
        input.customAvatars && isSafeKey(bot.id) && Object.hasOwn(input.customAvatars, bot.id)
          ? validateCustomAssetDataUrl(input.customAvatars[bot.id], 'avatar')
          : null;

      // A saved floor location has no chair, even when the actor is stationary.
      // Real photography visitors stand in front of the backdrop, not
      // in the desk sprite’s built-in office chair.
      const atDesk = !photoPose && (!studioPresentation || Boolean(desk.screen));
      const isSeated = atDesk && !pose.isWalking && !isDraggingBot && !customAvatarUrl;
      const towardMonitor = isSeated && monitorSeat;
      const sprite = customAvatarUrl
        ? { spritePath: customAvatarUrl, fallbackSpritePath: null }
        : resolveActorSprite(charId, isSeated, towardMonitor);
      // Ease the crowd into a compact formation without shrinking the host.
      const inFan=guest && social?.leaderId && social.leaderId!==bot.id;
      const fanMix=inFan?Math.max(0,Math.min(1,(244-guest.footY)/44)):0;
      const scale = studioPresentation ? OFFICE_MONITOR_SEAT_SCALE * (customAvatarUrl ? .92 : spec.scale) * (1-.20*fanMix)
        : monitorSeat ? OFFICE_MONITOR_SEAT_SCALE * spec.scale
        : visit ? .82 * spec.scale : customAvatarUrl ? .92 : spec.scale;
      const natural = isSeated && studioPresentation ? studioSeatedPose(bot.id) : undefined;
      const seatOffset: SeatedSeatOffset = isSeated
        ? resolveSeatedSeatOffset(input.themeId, desk.slot)
        : [0, 0];
      const seatOffsetX = seatOffset[0] + (officeMotion?.slide ?? 0) + (natural?.x ?? 0);
      const seatOffsetY = seatOffset[1] - (officeMotion?.rise ?? 0) + (natural?.y ?? 0);

      const fitness = visit && theme.officeInteractions ? fitnessPose(visit,theme.officeInteractions,reducedPetal) : undefined;
      actors.push({
        botId: bot.id,
        footX: pose.footX + xShakePx,
        footY: pose.footY,
        zBias: isDraggingBot ? 10 : 0,
        spritePath: sprite.spritePath,
        fallbackSpritePath: sprite.fallbackSpritePath,
        idleFallbackSpritePath: towardMonitor ? resolveCharacterSpritePath(charId) : undefined,
        fitness,
        officeMotion,
        restingOnSofa: sofa,
        studioTurn: (natural?.turn??0)+(advisory?.head??0)*.011,
        seatOffsetX,
        seatOffsetY,
        isCustomAvatar: Boolean(customAvatarUrl),
        scale,
        anchor: spec.anchor,
        basePx: BOT_SPRITE_DESIGN_PX,
        yBobPx,
        facing: pose.facing,
        spriteFlip: !isSeated ? walkFlip(charId,pose.facing)
          : pose.facing === 'Left' && !towardMonitor ? 'horizontal' : 'none',
        cargo,
        carryProp: cargo ? null : pose.carryProp,
        grayscale,
        dimmed,
        filterHighlighted,
        spotlighted,
        selected,
        needsOwner,
        error: bot.status.kind === 'Error',
        isWorker: false,
        nearbyHighlight,
        isDragging: isDraggingBot,
        crew: Boolean(crewFamily && crewFamily.parentBotId === bot.id),
        workHand: atDesk && bot.status.kind === 'Working' && !isDraggingBot && !pose.isWalking && !visit
          ? this.workHands.resolve(bot.id, bot.status.kind) : null,
      });

      const [sx, sy] = designToScreen(vt, pose.footX + seatOffsetX, pose.footY + seatOffsetY);
      const sb = spriteBounds(
        vt,
        pose.footX + xShakePx + seatOffsetX,
        pose.footY + seatOffsetY,
        BOT_SPRITE_DESIGN_PX,
        scale,
        spec.anchor,
        yBobPx
      );
      // The rider's upper body is higher than the ordinary standing sprite.
      if (fitness) {
        const top = designToScreen(vt,fitness.neck[0],fitness.neck[1]-25)[1];
        sb[3] += sb[1]-top;
        sb[1] = top;
      }
      if(advisory)advisorBody=sb;
      const cleanName = publicBotRoleLabel(rosterPublicBotRole(bot.name,bot.specialty),locale) || scrubAll(bot.name);
      const taskTitle = redactMode
        ? botStatusLabel(bot.status, locale)
        : bot.currentTaskTitle !== null
          ? scrubAll(bot.currentTaskTitle)
          : null;

      const stuckAlert = stuckByBot.get(bot.id);
      const fittedTag = !studioPresentation && monitorSeat && theme.officeInteractions
        ? officeSeatTag(theme.officeInteractions.screens,idx)
        : undefined;
      botOverlays.push({
        exercising: Boolean(fitness),
        botId: bot.id,
        name: cleanName,
        status: bot.status,
        taskTitle,
        screenX: sx,
        screenY: sy,
        spriteTopY: sb[1],
        spriteRect: sb,
        speechRect: speechBody(sb,Boolean(customAvatarUrl)),
        cargoLine: cargo && !dimmed ? cargoSpeech(cargo,locale) : '',
        monitorSeat,
        monitorTag: fittedTag ? {
          screenX: designToScreen(vt, fittedTag.x, 0)[0], designWidth: fittedTag.width,
        } : undefined,
        sofaTag: sofa,
        selected,
        activeWorkerCount: studioPresentation
          ? studioActors.filter(a => a.parentBotId === bot.id && a.phase !== 'leaving' && a.phase !== 'threshold').length
          : bot.activeWorkerCount,
        dimmed,
        isMvp: mvpBotId === bot.id,
        rpgLevel: mapLevel,
        stuckMinutes: stuckAlert ? stuckAlert.elapsedMinutes : null,
      });

      const hasVisibleWorker = studioPresentation
        ? studioActors.some((a) => a.parentBotId === bot.id)
        : Array.from(layout.workerSeats.values()).some((s) => s.parentBotId === bot.id) ||
          motion.activeWorkerMotions().some((m) => m.meta.parentBotId === bot.id);

      // A physical monitor is the new working cue; don't add a duplicate box beside every live avatar.
      if (desk.screen && !input.customBackground &&
          (bot.status.kind === 'Idle' || (bot.status.kind === 'Working' && this.allowsStudioScreens(input)))) return;
      const deskPt = designToScreen(vt, desk.x, desk.y);
      const prop = this.buildDeskMiniProp(
        bot.status,
        desk.x,
        desk.y,
        layout.bossDesk,
        elapsedSecs + idx * 0.4,
        vt,
        deskPt,
        hasVisibleWorker,
        desk.workerOffset[0],
        redactMode
      );
      if (prop) deskProps.push(prop);
    });

    const workerSpec = CHARACTER_SPECS.worker_helper;
    if (studioPresentation) {
      for (const a of studioActors) {
        const seated = a.phase === 'working';
        const natural = seated ? studioSeatedPose(a.id, true) : undefined;
        const flourish=crewEffectById.get(a.id);
        const towardMonitor = seated && Boolean(layout.botDesks.get(a.parentBotId)?.screen);
        const sprite = resolveActorSprite('worker_helper', seated, towardMonitor);
        const dimmed = filterActive && !filterSet.has(a.parentBotId);
        actors.push({
          botId: null, assistantId:a.id, footX: a.x, footY: a.y, zBias: 1,
          spritePath: sprite.spritePath, fallbackSpritePath: sprite.fallbackSpritePath,
          idleFallbackSpritePath: towardMonitor ? resolveCharacterSpritePath('worker_helper') : undefined,
          studioTurn: (natural?.turn ?? 0)+(flourish?.tilt ?? 0), alpha: a.alpha,
          seatOffsetX: (natural?.x ?? 0)+(flourish?.slide ?? 0), seatOffsetY: natural?.y ?? 0,
          scale: OFFICE_ADJACENT_HELPER_SCALE, anchor: workerSpec.anchor,
          basePx: WORKER_SPRITE_DESIGN_PX, yBobPx: (a.bob-(flourish?.lift??0))*vt.scale,
          facing: a.facing, spriteFlip: seated ? (a.facing==='Left' && !towardMonitor?'horizontal':'none') : walkFlip('worker_helper',a.facing),
          carryProp: null, grayscale: false, dimmed, filterHighlighted: false, spotlighted: false,
          selected: false, needsOwner: false, isWorker: true,
          crew: Boolean(crewFamily?.assistantIds.has(a.id)),
          workHand: seated ? this.workHands.resolve(`assistant:${a.id}`, 'Working') : null,
        });
        const bubbleBody = spriteBounds(vt,a.x+(natural?.x??0)+(flourish?.slide??0),a.y+(natural?.y??0),
          WORKER_SPRITE_DESIGN_PX,OFFICE_ADJACENT_HELPER_SCALE,workerSpec.anchor,(a.bob-(flourish?.lift??0))*vt.scale);
        // Standing artwork is narrower than its transparent image box, so a nearby queue does not hide the pet's name.
        crewInk.set(a.id,seated ? bubbleBody : [
          bubbleBody[0]+bubbleBody[2]*.28,bubbleBody[1]+bubbleBody[3]*.025,bubbleBody[2]*.44,bubbleBody[3]*.915,
        ]);
        // Only exceptional warnings in studio; the parent's count badge identifies the cluster.
        // Keep transient wait/exit labels out of the narrow gaps between monitors.
        if ((a.warning && seated)||((this.captureOutput||this.liveOnlyControls)&&a.alpha>.58&&a.phase!=='leaving'&&a.phase!=='fading')) {
          const [x,y] = designToScreen(vt,a.x,a.y);
          const wb = spriteBounds(vt,a.x,a.y,WORKER_SPRITE_DESIGN_PX,OFFICE_ADJACENT_HELPER_SCALE,workerSpec.anchor,0);
          const live=this.captureOutput||this.liveOnlyControls;
          workerOverlays.push({provider:live?liveHelperLabel(liveHelperKind(a.provider),a.activity==='working'||a.phase==='working'?'working':'waiting',input.locale??'en'):redactMode?s.workerNumbered(1):shortProvider(scrubAll(a.provider)),
            activity: live?a.phase==='working'?'working':'blocked':scrubAll(a.activity), unverifiableWarning: a.warning, screenX: x, screenY: y, spriteRect: wb, dimmed});
        }
      }
    } else {
      const renderedWorkerIds = new Set<string>();
      let redactedWorkerBadgeIdx = 1;
      for (const worker of Object.values(snapshot.workers)) {
        if (!isWorkerVisibleOnStage(worker)) continue;
        const seat = layout.workerSeats.get(worker.dispatchId);
        if (!seat) continue;
        renderedWorkerIds.add(worker.dispatchId);

        const pose = motion.actorPose(`worker:${worker.dispatchId}`, [seat.x, seat.y]);
        const yBobPx = pose.isWalking
          ? pose.yBobPx
          : worker.activity === 'working' && this.animTick % 2 === 0
            ? -1.2
            : 0;

        const workerDimmed = filterActive && !filterSet.has(seat.parentBotId);
        // 在座且未行走的 worker 读 worker_helper/sit.png，座位偏移跟所属 bot 的 slot 走
        const workerSeated = !pose.isWalking;
        const workerScale = workerSeated && !input.customBackground && layout.botDesks.get(seat.parentBotId)?.screen
          ? .56 // Existing replay presentation, not the live studio scale.
          : workerSpec.scale;
        const workerSprite = resolveActorSprite('worker_helper', workerSeated);
        const parentSlot = orderedBots.findIndex((b) => b.id === seat.parentBotId);
        const workerSeatOffset: SeatedSeatOffset = workerSeated
          ? resolveSeatedSeatOffset(input.themeId, parentSlot)
          : [0, 0];
        const workerSeatOffsetX = workerSeatOffset[0];
        const workerSeatOffsetY = workerSeatOffset[1];
        actors.push({
          botId: null,
          footX: pose.footX,
          footY: pose.footY,
          zBias: 1,
          spritePath: workerSprite.spritePath,
          fallbackSpritePath: workerSprite.fallbackSpritePath,
          seatOffsetX: workerSeatOffsetX,
          seatOffsetY: workerSeatOffsetY,
          scale: workerScale,
          anchor: workerSpec.anchor,
          basePx: WORKER_SPRITE_DESIGN_PX,
          yBobPx,
          facing: pose.facing,
          spriteFlip: workerSeated ? (pose.facing==='Left'?'horizontal':'none') : walkFlip('worker_helper',pose.facing),
          carryProp: pose.carryProp,
          grayscale: worker.liveness === 'Exited',
          dimmed: workerDimmed,
          filterHighlighted: false,
          spotlighted: false,
          selected: false,
          needsOwner: false,
          isWorker: true,
          workHand: worker.activity === 'working' && workerSeated && worker.liveness !== 'Exited'
            ? this.workHands.resolve(`worker:${worker.dispatchId}`, 'Working') : null,
        });

        const [wx, wy] = designToScreen(vt, pose.footX + workerSeatOffsetX, pose.footY + workerSeatOffsetY);
        const wb = spriteBounds(
          vt,
          pose.footX + workerSeatOffsetX,
          pose.footY + workerSeatOffsetY,
          WORKER_SPRITE_DESIGN_PX,
          workerScale,
          workerSpec.anchor,
          yBobPx
        );
        const badgeProvider = this.captureOutput||this.liveOnlyControls
          ? liveHelperLabel(liveHelperKind(worker.provider,worker.model,worker.source==='native_child'),worker.activity==='working'?'working':'waiting',input.locale??'en')
          : redactMode?s.workerNumbered(redactedWorkerBadgeIdx++):shortProvider(scrubAll(worker.provider));
        workerBodies.set(worker.dispatchId, wb);
        workerOverlays.push({
          provider: badgeProvider,
          activity: scrubAll(worker.activity),
          unverifiableWarning: isWorkerUnverifiableWarning(worker),
          screenX: wx,
          screenY: wy,
          spriteRect: wb,
          dimmed: workerDimmed,
        });
      }

      for (const { meta, pose } of motion.activeWorkerMotions()) {
        if (renderedWorkerIds.has(meta.dispatchId)) continue;
        const motionDimmed =
          filterActive && (!meta.parentBotId || !filterSet.has(meta.parentBotId));
        actors.push({
          botId: null,
          footX: pose.footX,
          footY: pose.footY,
          zBias: 1,
          // 入场 / 递送 / 离场中的 worker 不坐椅子，保持 idle
          spritePath: resolveCharacterSpritePath('worker_helper'),
          fallbackSpritePath: null,
          seatOffsetX: 0,
          seatOffsetY: 0,
          scale: workerSpec.scale,
          anchor: workerSpec.anchor,
          basePx: WORKER_SPRITE_DESIGN_PX,
          yBobPx: pose.yBobPx,
          facing: pose.facing,
          spriteFlip: walkFlip('worker_helper',pose.facing),
          carryProp: pose.carryProp,
          grayscale: meta.kind === 'Leaving' && meta.liveness === 'Exited',
          dimmed: motionDimmed,
          filterHighlighted: false,
          spotlighted: false,
          selected: false,
          needsOwner: false,
          isWorker: true,
        });
        const [wx, wy] = designToScreen(vt, pose.footX, pose.footY);
        const wb = spriteBounds(
          vt,
          pose.footX,
          pose.footY,
          WORKER_SPRITE_DESIGN_PX,
          workerSpec.scale,
          workerSpec.anchor,
          pose.yBobPx
        );
        const badgeProvider = redactMode
          ? s.workerNumbered(redactedWorkerBadgeIdx++)
          : shortProvider(scrubAll(meta.provider));
        workerBodies.set(meta.dispatchId, wb);
        workerOverlays.push({
          provider: badgeProvider,
          activity: scrubAll(meta.activity),
          unverifiableWarning: meta.liveness === 'Unverifiable' && meta.kind === 'Entering',
          screenX: wx,
          screenY: wy,
          spriteRect: wb,
          dimmed: motionDimmed,
        });
      }

    }

    if (petalScene) {
      const [x,y]=designToScreen(vt,...OWNER_DESK_FOOT);
      paintOwnerFurniture(ctx,x,y,vt.scale,bgImg,petalNight?.70:1,Boolean(seatedOwner));
    }
    if(seatedOwner){
      const [x,y]=designToScreen(vt,...OWNER_DESK_FOOT);
      paintOwnerDesk(ctx,x,y,vt.scale,seatedOwner,reducedPetal?0:elapsedSecs*1000,petalNight?.86:1,holiday);
    }
    if (host || input.ownerAvatar?.roaming) {
      const walking=input.publishRecordPlayer&&!reducedPetal&&input.ownerAvatar?.isMoving?this.projectedOwnerWalk:null;
      const point=walking?sampleLiveOwnerWalk(walking.from,walking.to,(performance.now()-walking.since)/210,petalScene,this.photoFloor?.floor):null;
      const ownerFootX = host?.footX ?? point?.[0] ?? input.ownerAvatar!.x * theme.designSize[0];
      const ownerFootY = host?.footY ?? point?.[1] ?? input.ownerAvatar!.y * theme.designSize[1];
      const bob = host ? (host.moving&&!reducedPetal?-Math.abs(Math.sin(elapsedSecs*16))*4*vt.scale:0) : input.ownerAvatar!.isMoving&&!reducedPetal
        ? -Math.abs(Math.sin(input.publishRecordPlayer?elapsedSecs*13:input.ownerAvatar!.walkPhase)) * 4.5 * vt.scale
        : petalScene ? 0 : Math.sin(elapsedSecs * 2.5) * 0.9 * vt.scale;
      const sofaResting=ownerSofa&&input.ownerAvatar?.ownerSofaResting===true;
      const leisure=ownerVisit&&!sofaResting ? officeBreakActorMotion(ownerVisit,sharingFacility(ownerVisit)) : undefined;
      actors.push({
        botId: null,
        footX: ownerFootX,
        footY: ownerFootY,
        zBias: 2,
        spritePath: resolveCharacterSpritePath('ddochi'),
        fallbackSpritePath: null,
        seatOffsetX: leisure?.slide??0,
        seatOffsetY: -(leisure?.rise??0),
        fitness: ownerVisit && !host && theme.officeInteractions ? fitnessPose(ownerVisit,theme.officeInteractions,reducedPetal) : undefined,
        officeMotion: leisure,
        restingOnSofa:ownerVisit?.kind==='sofa'||sofaResting,ownerSofaResting:sofaResting,
        scale: 1,
        anchor: [0.5, 0.9],
        basePx: BOT_SPRITE_DESIGN_PX,
        yBobPx: bob,
        facing: host?.facing ?? input.ownerAvatar!.facing,
        spriteFlip: 'none',
        carryProp: null,
        grayscale: false,
        dimmed: false,
        filterHighlighted: false,
        spotlighted: false,
        selected: false,
        needsOwner: false,
        isWorker: false,
        isOwner: true,
      });
    }

    // Lifted actors float above the room. Everyone on the floor keeps normal depth.
    actors.sort((a,b)=>Number(!!a.isDragging)-Number(!!b.isDragging) || a.footY-b.footY || a.zBias-b.zBias);
    botOverlays.sort((a, b) => a.screenY - b.screenY || a.botId.localeCompare(b.botId));

    // Team Zones Floor Overlay (drawn beneath desks, collab overlay, and actors)
    if (!this.captureOutput && !this.liveOnlyControls && input.showZones !== false && input.zones && input.zones.length > 0) {
      this.paintTeamZonesOverlay(
        ctx,
        vt,
        theme.designSize,
        input.zones,
        redactMode,
        locale,
        uiScale
      );
    }

    // Collaboration Network Overlay (drawn beneath actors & nameplates)
    if (input.showCollabNetwork && input.collabEdges && input.collabEdges.length > 0) {
      this.paintCollabNetworkOverlay(
        ctx,
        vt,
        input.collabEdges,
        layout,
        motion,
        elapsedSecs,
        uiScale,
        filterSet
      );
    }

    // Owner Roaming destination ripple marker
    if (input.ownerAvatar?.roaming && input.ownerAvatar.ripple) {
      const rip = input.ownerAvatar.ripple;
      const t = Math.max(0, Math.min(1, rip.age / Math.max(0.01, rip.ttl)));
      const [rx, ry] = designToScreen(
        vt,
        rip.x * theme.designSize[0],
        rip.y * theme.designSize[1]
      );
      const rad = (6 + t * 22) * vt.scale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 * Math.max(0.7, uiScale);
      ctx.stroke();
      ctx.restore();
    }

    this.studioScreenVisible = false;
    if (this.allowsStudioScreens(input)) {
      const screenClock = performance.now();
      const reducedScreens = Boolean(this.reduceStudioMotion?.matches);
      const quietScreens=new Set([...awaySeats,...longSleep]);
      const animations = this.studioScreens.playback(layout, studioActors, officeBreak, screenClock,
        reducedScreens,quietScreens).filter(p=>!petalScene || p.seat!==null);
      const atlas = animations.length ? this.loadImage(STUDIO_SCREEN_ATLAS) : null;
      if (atlas) {
        if (petalNight) petalFilms = animations;
        paintPetalScreenSpill(ctx, animations, vt, filterSet);
        this.studioScreenVisible = animations.some(({screen:[x,y,w,h]}) =>
          vt.originX+x*vt.scale<cssW && vt.originY+y*vt.scale<cssH &&
          vt.originX+(x+w)*vt.scale>0 && vt.originY+(y+h)*vt.scale>0 && w*vt.scale>=3 && h*vt.scale>=2);
        paintStudioScreens(ctx,atlas,animations,vt,cssW,cssH,filterSet);
      }
      if (petalScene) {
        const locked = this.studioScreens.lockedSeats(layout,snapshot,awaySeats,animations,screenClock);
        const monitors = petalMonitorStates(layout, snapshot, screenClock, reducedScreens, animations, locked,longSleep)
          .filter(m => !atlas || !animations.some(p => p.seat !== null && p.seat === m.seat && (p.film === 'game' || (!holiday && p.film === 'lock'))));
        paintPetalMonitors(ctx, monitors, vt, cssW, cssH, filterSet, {
          holiday,
          workingFilmsPainted: Boolean(atlas && animations.length),
        });
        this.studioScreenVisible ||= monitors.some(({state, screen:[x,y,w,h]}) =>
          state !== 'off' && vt.originX+x*vt.scale<cssW && vt.originY+y*vt.scale<cssH &&
          vt.originX+(x+w)*vt.scale>0 && vt.originY+(y+h)*vt.scale>0 && w*vt.scale>=3 && h*vt.scale>=2);
      }
    } else if (petalScene) {
      paintPetalMonitors(ctx, petalMonitorStates(layout, snapshot, 0, true,[],undefined,longSleep), vt, cssW, cssH);
    }
    paintBreak('below');
    const displayBoard=this.currentBoard();
    const officePropsAllowed=input.themeId==='startup_office'&&!input.customBackground&&!input.replay?.isReplay&&
      !input.timelapseActive&&!input.gitTheater?.isActive();
    const stock=this.displayStock();
    const versionBoard=officePropsAllowed&&displayVisible(stock,'version-board')?readVersionBoardDisplay(input.versionBoard):null;
    const tokenPoint=this.boardPending??displayBoard?.point;
    const versionDrag=this.boardDrag?.kind==='version'&&this.boardDrag.moving&&this.boardDrag.part==='grab'?this.boardDrag:null;
    const versionPoint=versionBoard?this.currentVersionPoint():null;
    const moviePoints=officePropsAllowed?this.currentMoviePoints():[];
    // Visitors are paint-only. The real desk, sign, worker and bot layers remain in front.
    let visitors:ReturnType<typeof paintGuests>=[];
    let guestSigns:readonly LayoutRect[]=[];
    const liveGuests=(this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&petalScene?input.liveGuests:undefined;
    const visit=petalScene&&snapshot.runtime.connected?input.ownerVisit:undefined;
    this.scheduleGuestExpiry(liveGuests,speechNow,visit,versionBoard?.swap?.until);
    if(this.photoFloor){
      guestSigns=[...(tokenPoint?[officePropBody(STATIC_OFFICE_PROPS.tokenBoard,tokenPoint)]:[]),
        ...(versionPoint?[versionBoardBody(versionPoint)]:[]),...this.visibleMovieBodies(),...this.optionalDisplayBodies()];
    }
    if(this.photoFloor&&liveGuests?.length){
      this.guestWalk.setKeepouts(guestSigns);
      visitors=paintGuests(ctx,this.guestWalk,liveGuests,this.photoFloor,vt,
        cssW,cssH,speechNow,reducedPetal,actors.map(a=>[a.footX,a.footY] as const));
    }
    const royal=visit&&this.photoFloor?this.ownerVisitor.pose(visit,snapshot.botOrder,actors,this.photoFloor,guestSigns,speechNow,reducedPetal):null;
    if(royal&&this.photoFloor)paintOwnerVisitor(ctx,vt,royal,this.photoFloor,cssW,cssH);
    if(moviePoints.length){
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      const movieDrag=this.boardDrag?.moving&&this.boardDrag.part==='grab'&&
        this.boardDrag.kind!=='version'&&this.boardDrag.kind!=='token'&&this.boardDrag.kind!=='photo-corner'?this.boardDrag:null;
      const guide=movieDrag?.snap??movieDrag?.raw;
      const inside=guide&&guide[0]>=28&&guide[0]<=1348&&guide[1]>=78&&guide[1]<=764;
      const drawn=movieDrag&&inside?moviePoints.map((p,i)=>MOVIE_BOARD_IDS[i]===movieDrag.kind?guide:p):moviePoints;
      paintMovieBillboards(ctx,drawn,atmospherePhase,{...input.approvedMoviePosters,...(!this.movieVisible('movie.owner')?{owner:false}:{}),...(!this.movieVisible('movie.cinema')?{cinema:false}:{})});
      if(this.allowMovieDrag())for(const [i,p] of drawn.entries()){
        if(!this.movieVisible(MOVIE_BOARD_IDS[i]))continue;
        paintMovieBoardGrip(ctx,p,movieDrag?.kind===MOVIE_BOARD_IDS[i]?(movieDrag.snap?'valid':'invalid'):undefined);
      }
      ctx.restore();
    }
    if(versionBoard&&versionPoint){
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      const guide=versionDrag?(versionDrag.snap??versionDrag.raw):null;
      const inFrame=guide&&guide[0]>=57&&guide[0]<=1319&&guide[1]>=65&&guide[1]<=763;
      const swap=versionBoard.swap&&snapshot.runtime.connected&&this.photoFloor&&!guide&&!this.boardDrag&&!this.arrangementDrag&&!this.stockDrag&&!this.dragCandidate?.isDragging?
        this.versionSwapJourney.pose(versionBoard.swap,versionPoint,[...this.photoFloor.floor,...guestSigns],
          [...actors.map(a=>[a.footX,a.footY] as const),...visitors.map(v=>v.pose.point),...(royal?[royal.point]:[])],speechNow,reducedPetal):null;
      const shown=swap?.panel==='old'?{runningVersion:versionBoard.swap!.from,changes:[]}:versionBoard;
      if(!guide||inFrame)paintVersionBoard(ctx,inFrame?guide:versionPoint,shown,atmospherePhase,locale,
        this.allowVersionDrag(),versionDrag?(versionDrag.snap?'valid':'invalid'):undefined,swap??undefined);
      if(swap)paintBoardSwapHelper(ctx,swap,atmospherePhase);
      ctx.restore();
    }
    if(displayBoard){
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      const drag=this.boardDrag?.kind==='token'&&this.boardDrag.moving&&this.boardDrag.part==='grab'?this.boardDrag:null;
      const raw=drag?.snap??drag?.raw;
      const inFrame=raw&&raw[0]>42&&raw[0]<theme.designSize[0]-42&&raw[1]>60&&raw[1]<theme.designSize[1]-5;
      if(drag&&inFrame)paintTokenBoard(ctx,{...displayBoard,point:raw},atmospherePhase,locale,Date.now(),elapsedSecs,reducedPetal,true,drag.snap?'valid':'invalid');
      else if(!drag)paintTokenBoard(ctx,this.boardPending?{...displayBoard,point:this.boardPending}:displayBoard,
        atmospherePhase,locale,Date.now(),elapsedSecs,reducedPetal,!this.arrange&&!!this.tokenBoardMove&&!input.displayInventory&&!this.captureOutput);
      ctx.restore();
    }
    const photoAnchor=this.photoAnchor();
    if(photoAnchor&&this.allowPhotoDrag()){
      const photoDrag=this.boardDrag?.kind==='photo-corner'&&this.boardDrag.moving?this.boardDrag:null;
      const guide=photoDrag?.snap??photoDrag?.raw;
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      paintPhotoGrip(ctx,photoAnchor);
      if(guide&&guide[0]>20&&guide[0]<1340&&guide[1]>72&&guide[1]<744)paintPhotoGrip(ctx,guide,photoDrag?.snap?'valid':'invalid');
      ctx.restore();
    }
    if(visiblePhotoCard&&this.photoFloor?.photo.card){
      ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      const media=input.photoMedia?publicPhotoMedia(input.photoMedia,gallery?.productIndex):input.publicPhotoMedia;
      if(!media||media.mode!=='off')
        paintPhotoLocalCard(ctx,this.photoFloor.photo.card,locale,media?.product,!media?.product&&(media?.mode==='custom'||this.captureOutput||this.liveOnlyControls));
      ctx.restore();
    }
    // The board and optional props share the office's depth layer and lighting.
    if(officePropsAllowed){
      for(const {id,at} of this.optionalDisplayPoints()){
        if(id==='showcase-board'){if(board)paintShowcase(ctx,boardArea(cssW,cssH,board.length,at,vt),board,locale,snapshot.runtime.connected,petalNight);}
        else{ctx.save();ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);paintOptionalDisplay(ctx,id,at,petalNight);ctx.restore();}
      }
    }
    drawDisplayShelves();
    drawOrnaments(false);
    this.studioAssistantHoverBoxes=crewInk;

    const nextHitBoxes: HitBox[] = [];
    // Paint actors
    for (const actor of actors) {
      const [fx, fy] = designToScreen(
        vt,
        actor.footX + actor.seatOffsetX,
        actor.footY + actor.seatOffsetY
      );
      const shadowW = (actor.isWorker ? 40 : 56) * vt.scale;
      const shadowH = (actor.isWorker ? 12 : 16) * vt.scale;
      const sx = fx - shadowW * 0.5;
      const sy = fy - shadowH * 0.45;

      ctx.save();
      if (petalScene && !actor.isDragging) clipPetalFurniture(ctx,vt,actor.footX,actor.footY,cssW,cssH,this.photoFloor?.masks);
      if (actor.alpha !== undefined) ctx.globalAlpha *= actor.alpha;
      if (actor.dimmed) ctx.globalAlpha *= 0.24;

      const outline = resolveActorOutline({
        selected: actor.selected,
        needsOwner: actor.needsOwner,
        error: actor.error,
        working: Boolean(actor.workHand),
        filterHighlighted: actor.filterHighlighted,
        spotlighted: actor.spotlighted,
        nearbyHighlight: actor.nearbyHighlight,
        isDragging: actor.isDragging,
        crewFamily: Boolean(actor.crew && !actor.dimmed),
      }, reducedPetal ? true : pulseHigh);

      const fitness = actor.fitness;
      if (!actor.restingOnSofa && fitness?.equipment!=='bike') {
        drawRoundedRect(ctx, sx, sy, shadowW, shadowH, 12);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fill();
      }

      if (actor.isOwner) {
        if(actor.ownerSofaResting)paintOwnerSofaRest(ctx,fx,fy,vt.scale,elapsedSecs,petalNight,reducedPetal,holiday);
        else if(fitness){
          ctx.save();
          ctx.translate(vt.originX,vt.originY);
          ctx.scale(vt.scale,vt.scale);
          paintFitness(ctx,fitness,'owner',()=>this.paintOwnerAvatar(ctx,0,11,1,actor.facing,'',1,0,1,true,holiday));
          ctx.restore();
          const [nx,ny]=designToScreen(vt,...fitness.neck);
          this.paintOwnerTag(ctx,nx,ny-38*vt.scale-15*uiScale,s.ownerTag,uiScale);
        }else this.paintOwnerAvatar(
          ctx,
          fx,
          fy + actor.yBobPx + ownerGestureNod(ownerGesture,speechNow,reducedPetal)*vt.scale,
          vt.scale,
          actor.facing,
          s.ownerTag,
          uiScale,
          reducedPetal ? 0 : (actor.officeMotion?.turn??0)*.65,
          petalNight ? .81+.20*petalLocalWarmth(actor.footX,actor.footY) : 1,
          false, holiday,
        );
        paintOwnerReactionBeat(ctx,fx,fy+actor.yBobPx,vt.scale,ownerGesture,ownerPulse,speechNow,reducedPetal,
          Boolean(actor.ownerSofaResting||fitness));
        ctx.restore();
        continue;
      }

      const sb = spriteBounds(
        vt,
        actor.footX + actor.seatOffsetX,
        actor.footY + actor.seatOffsetY,
        actor.basePx,
        actor.scale,
        actor.anchor,
        actor.yBobPx
      );
      // sit.png 缺失或加载失败时回退 idle.png，不画占位灰块
      const primarySprite = this.loadImage(actor.spritePath);
      const fallbackSprite = !primarySprite && actor.fallbackSpritePath
        ? this.loadImage(actor.fallbackSpritePath) : null;
      const north = actor.facing==='Up';
      const verticalSource = !actor.isCustomAvatar && !fitness && actor.spritePath.endsWith('/idle.png')
        ? north ? this.loadImage(actor.spritePath.replace('/idle.png','/sit-back.png'))
          : actor.facing==='Down' ? primarySprite : null
        : null;
      const stride = !reducedPetal && Math.sin(elapsedSecs*14)>0;
      const verticalFrame = verticalSource && this.verticalWalk.frame(actor.spritePath,verticalSource,stride,north);
      let spriteImg = verticalFrame ??
        primarySprite ??
        fallbackSprite ??
        (actor.idleFallbackSpritePath ? this.loadImage(actor.idleFallbackSpritePath) : null);
      // A decoded pose of this exact character is better than a square
      // during a transient reload; never borrow another bot's appearance.
      const recovered=!spriteImg?this.cachedCharacterPose(actor.spritePath):null;
      if(recovered)spriteImg=recovered.image;
      if (actor.botId && !actor.isWorker) {
        const tilt = actor.studioTurn ?? 0;
        nextHitBoxes.push({botId:actor.botId,rect:fitness ?
          botOverlays.find(o=>o.botId===actor.botId)?.spriteRect ?? sb : sb,body:{
          x:actor.footX,y:actor.footY,viewport:petalScene ? vt : undefined,
          source:fitness || actor.isCustomAvatar ? undefined : spriteImg ?? undefined,
          flip:actor.spriteFlip==='horizontal',turn:tilt+(actor.officeMotion?.turn ?? 0),
          pivot:actor.officeMotion ? actor.anchor[1] : .5,squash:actor.officeMotion?.squash ?? 1,
          fit:1/(Math.abs(Math.cos(tilt))+Math.abs(Math.sin(tilt))),
        }});
      }
      const spriteKey = verticalFrame ? actor.spritePath+'#'+actor.facing+Number(stride) : outlineSourceKey(
        primarySprite ? actor.spritePath : fallbackSprite ? actor.fallbackSpritePath! :
          recovered?.path ?? actor.idleFallbackSpritePath ?? actor.spritePath,
        Boolean(actor.isCustomAvatar),
      );
      const outlineWidth = outline ? outline.lineWidth * Math.max(0.85, uiScale) : 0;
      const stampOutline = (
        target: CanvasRenderingContext2D,
        x: number,
        y: number,
        width: number,
        height: number,
      ): boolean => {
        if (!outline || !spriteImg) return false;
        target.save();
        target.filter = 'none';
        const drew = paintActorOutline(target, {
          cache: this.outlineCache,
          source: spriteImg,
          sourceKey: spriteKey,
          color: outline.color,
          x,
          y,
          width,
          height,
          lineWidth: outlineWidth,
          dashed: outline.dashed,
          glow: outline.glow,
        });
        target.restore();
        return drew;
      };
      ctx.save();
      const visualDim = !actor.isDragging && (actor.grayscale || runtimeDimmed) ? ' grayscale(90%) opacity(75%)' : '';
      if(petalNight&&!this.captureOutput){
        const bounce=bouncedLight(actor.footX,actor.footY-28);
        const warm=petalLocalWarmth(actor.footX,actor.footY);
        const light=Math.min(1.12,.84+.20*warm+.63*bounce);
        ctx.filter=`brightness(${light.toFixed(2)}) saturate(${(.90+warm*.1).toFixed(2)})${visualDim}`;
      } else if(this.captureOutput){
        // Independent capture retains the baked night room and stage layering;
        // avoid 20 tiled filter intermediates on capture-only software canvases.
        ctx.globalAlpha*=petalNight?.91:1;
      } else if(visualDim) ctx.filter=visualDim.trim();
      if (spriteImg) {
        if(fitness){
          ctx.save();
          ctx.translate(vt.originX,vt.originY);
          ctx.scale(vt.scale,vt.scale);
          const character=actor.isCustomAvatar?'custom':actor.spritePath.split('/').at(-2)??'';
          paintFitness(ctx,fitness,character,()=>{
            const custom=actor.isCustomAvatar;
            const size=BOT_SPRITE_DESIGN_PX*actor.scale*(custom?.8:1);
            const x=-size/2, y=custom?-size:-size*.79;
            ctx.beginPath();
            ctx.roundRect(x,y,size,-y,[5,5,15,15]);
            ctx.clip();
            if(!custom)maskIdleGrip(ctx,character);
            if(!custom && (fitness.equipment==='bike' ? !/(personal_assist|internal_tools|cve)\//.test(actor.spritePath) : actor.spriteFlip==='horizontal'))ctx.scale(-1,1);
            if(outline)stampOutline(ctx,x,y,size,size);
            ctx.drawImage(spriteImg,x,y,size,size);
            if (holiday) paintBotOutfit(ctx, holiday, custom ? 'custom' : spriteKey, x, y, size, outline?.color);
          },outline?.color);
          ctx.restore();
        } else if (actor.isCustomAvatar) {
          const pad = Math.min(sb[2], sb[3]) * 0.08;
          const bx = sb[0] + pad;
          const by = sb[1] + pad;
          const bw = Math.max(8, sb[2] - pad * 2);
          const bh = Math.max(8, sb[3] - pad * 2);
          const rad = Math.max(6, Math.min(bw, bh) * 0.28);
          if (outline && !stampOutline(ctx, bx, by, bw, bh)) {
            drawRoundedRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, rad);
            ctx.strokeStyle = outline.color;
            ctx.lineWidth = outlineWidth;
            if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([5 * vt.scale, 4 * vt.scale]);
            ctx.stroke();
            if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([]);
          }
          drawRoundedRect(ctx, bx, by + 2 * vt.scale, bw, bh, rad);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
          ctx.fill();
          drawRoundedRect(ctx, bx, by, bw, bh, rad);
          ctx.fillStyle = '#181c26';
          ctx.fill();

          ctx.save();
          drawRoundedRect(ctx, bx, by, bw, bh, rad);
          ctx.clip();
          ctx.drawImage(spriteImg, bx, by, bw, bh);
          ctx.restore();
          if (holiday) paintBotOutfit(ctx, holiday, 'custom', bx, by, bw);

          drawRoundedRect(ctx, bx, by, bw, bh, rad);
          ctx.lineWidth = Math.max(1.2, 1.8 * vt.scale);
          ctx.strokeStyle = actor.selected ? '#38bdf8' : 'rgba(248, 250, 252, 0.85)';
          ctx.stroke();
        } else {
          const naturalTurn = actor.studioTurn ?? 0;
          if (actor.spriteFlip === 'horizontal' || naturalTurn || actor.officeMotion?.turn || (actor.officeMotion?.squash ?? 1) !== 1) {
            ctx.save();
            const pivot = actor.officeMotion ? actor.anchor[1] : .5;
            ctx.translate(sb[0] + sb[2] / 2, sb[1] + sb[3] * pivot);
            if (actor.officeMotion?.turn) ctx.rotate(actor.officeMotion.turn);
            if (naturalTurn) {
              // A tilted square stays inside the same square, so hit boxes and packing stay stable.
              ctx.rotate(naturalTurn);
              const fit = 1 / (Math.abs(Math.cos(naturalTurn)) + Math.abs(Math.sin(naturalTurn)));
              ctx.scale(fit, fit);
            }
            ctx.scale(actor.spriteFlip === 'horizontal' ? -1 : 1, actor.officeMotion?.squash ?? 1);
            const localX = -sb[2] / 2;
            const localY = -sb[3] * pivot;
            if (outline && !stampOutline(ctx, localX, localY, sb[2], sb[3])) {
              ctx.strokeStyle = outline.color;
              ctx.lineWidth = outlineWidth;
              if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([5 * vt.scale, 4 * vt.scale]);
              ctx.strokeRect(localX, localY, sb[2], sb[3]);
              if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([]);
            }
            ctx.drawImage(spriteImg, localX, localY, sb[2], sb[3]);
            if (holiday) paintBotOutfit(ctx, holiday, spriteKey, localX, localY, sb[2], outline?.color);
            ctx.restore();
          } else {
            if (outline && !stampOutline(ctx, sb[0], sb[1], sb[2], sb[3])) {
              ctx.strokeStyle = outline.color;
              ctx.lineWidth = outlineWidth;
              if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([5 * vt.scale, 4 * vt.scale]);
              ctx.strokeRect(sb[0], sb[1], sb[2], sb[3]);
              if (outline.dashed && typeof ctx.setLineDash === 'function') ctx.setLineDash([]);
            }
            ctx.drawImage(spriteImg, sb[0], sb[1], sb[2], sb[3]);
            if (holiday) paintBotOutfit(ctx, holiday, spriteKey, sb[0], sb[1], sb[2], outline?.color);
          }
        }
      } else {
        // Neutral, deliberately small unresolved-asset silhouette. Never
        // cover a desk or imply a different character was actually decoded.
        const u=sb[2]/24,cx=sb[0]+sb[2]/2,fy=sb[1]+sb[3]*.88;
        ctx.fillStyle='#57483e';
        ctx.fillRect(cx-6*u,fy-12*u,12*u,9*u);
        ctx.fillRect(cx-4*u,fy-17*u,8*u,5*u);
        ctx.fillRect(cx-7*u,fy-15*u,2*u,5*u);ctx.fillRect(cx+5*u,fy-15*u,2*u,5*u);
        ctx.fillStyle='#c7b9a4';
        ctx.fillRect(cx-4*u,fy-11*u,8*u,7*u);
        ctx.fillRect(cx-3*u,fy-15*u,6*u,5*u);
        ctx.fillStyle='#57483e';
        ctx.fillRect(cx-3*u,fy-13*u,u,u);ctx.fillRect(cx+2*u,fy-13*u,u,u);
        ctx.fillRect(cx-4*u,fy-4*u,3*u,2*u);ctx.fillRect(cx+u,fy-4*u,3*u,2*u);
      }
      ctx.restore();

      if (actor.workHand) {
        ctx.save();
        paintWorkHands(ctx, {
          kind: actor.workHand.kind,
          elapsedSecs,
          offset: actor.workHand.offset,
          footX: fx,
          footY: fy + actor.yBobPx,
          viewScale: vt.scale,
          spriteScreenPx: sb[2],
          isWorker: actor.isWorker,
          backView: petalScene && !actor.isCustomAvatar,
          facing: actor.facing==='Left'?'Left':'Right',
          reduced: reducedPetal,
          degraded: this.handAnimationsDegraded,
        });
        ctx.restore();
      }

      if (actor.cargo) {
        ctx.save();
        // The placed item stays on the floor as the visitor reclines or exercises.
        const ground = actor.cargo.placed;
        ctx.translate(fx-actor.seatOffsetX*vt.scale*ground,
          fy-actor.seatOffsetY*vt.scale*ground+actor.yBobPx*(1-ground));
        ctx.scale(vt.scale,vt.scale);
        paintPetalCargo(ctx,actor.cargo,reducedPetal,locale);
        ctx.restore();
      }
      if (actor.carryProp) {
        if(petalNight&&!this.captureOutput) ctx.filter=`brightness(${(.77+.22*petalLocalWarmth(actor.footX,actor.footY)).toFixed(2)})`;
        const dir = actor.facing === 'Left' ? -1 : 1;
        const [cx, cy] = designToScreen(vt, actor.footX + dir * 24, actor.footY - 30);
        this.paintCarryProp(ctx, actor.carryProp, cx, cy + actor.yBobPx, vt.scale);
      }
      ctx.restore();
    }

    paintBreak('above');
    const reactionBoxes:Rect[]=[];
    const keepReaction=(box:readonly [number,number,number,number]|undefined)=>{
      if(box)reactionBoxes.push([vt.originX+box[0]*vt.scale,vt.originY+box[1]*vt.scale,box[2]*vt.scale,box[3]*vt.scale]);
    };
    if(reaction||viewerWelcome||reviewedSpeech){
      const owner=actors.find(a=>a.isOwner);
      const spot:readonly [number,number]=owner?[owner.footX,owner.footY]:OWNER_DESK_FOOT;
      ctx.save();
      ctx.translate(vt.originX,vt.originY);ctx.scale(vt.scale,vt.scale);
      if(reaction&&reactionSpeaker===undefined)keepReaction(paintLocalReaction(ctx,reaction,spot,locale,speechNow,reducedPetal));
      else if(reaction&&reactionSpeaker!==undefined){
        const bot=actors.find(a=>!a.isOwner&&a.botId===input.snapshot.botOrder[reactionSpeaker]);
        if(bot){
          keepReaction(paintLocalReaction(ctx,reaction,[bot.footX,bot.footY],locale,speechNow,reducedPetal));
          if(reaction.kind==='namedWave')paintOwnerReactionBeat(ctx,bot.footX,bot.footY,1,reaction,null,speechNow,reducedPetal,false);
        }
      }
      // A current approved real spoken line supersedes the stock greeting so a named
      // welcome/answer is never hidden behind its own anonymous animation.
      if(viewerWelcome&&!reviewedSpeech)keepReaction(paintLocalReaction(ctx,viewerWelcome,spot,locale,speechNow,reducedPetal,Boolean(reaction)));
      if(reviewedSpeech)keepReaction(paintLocalReaction(ctx,reviewedSpeech,spot,locale,speechNow,reducedPetal,Boolean(reaction)));
      ctx.restore();
    }
    if(social){
      ctx.save();
      ctx.translate(vt.originX,vt.originY);
      ctx.scale(vt.scale,vt.scale);
      paintPartyActivity(ctx,social,elapsedSecs*1000,reducedPetal);
      ctx.restore();
    }
    drawOrnaments(true);

    // Flying props, curved couriers & particles
    for (const fp of motion.flyingProps) {
      this.paintFlyingProp(ctx, vt, fp);
    }
    for (const courier of motion.couriers.slice(0, MAX_COURIERS)) {
      this.paintFlyingCourier(ctx, vt, courier);
    }
    // Public transfers follow the current actors. No enqueueEvents, chat bubble,
    // desk visit or replay when the same projection arrives a second time.
    if((this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&input.liveTransfers?.length){
      for(const flight of input.liveTransfers){
        const courier=sampleTransfer(flight,input.snapshot.botOrder,actors,speechNow,reducedPetal);
        if(courier)this.paintFlyingCourier(ctx,vt,courier);
      }
    }
    for (const p of motion.particles.slice(0, MAX_PARTICLES)) {
      this.paintParticle(ctx, vt, p);
    }

    // Legacy maps and replay retain their existing overlays. The Petal map uses registered
    // baked lighting and a window layer behind the actors, not a foreground weather veil.
    if(!petalScene) {
      this.paintAtmosphereOverlay(ctx,vt,bgW,bgH,atmospherePhase,orderedBots,layout.botDesks,layout.bossDesk);
      this.paintWeatherOverlay(ctx,vt,bgW,bgH,weatherKind,atmospherePhase,elapsedSecs);
    }

    // Cozy ambient details: coffee mug steam, long-idle Zzz floaters & error desk beacon/smoke
    this.paintCozyAmbientDetails(
      ctx,
      vt,
      orderedBots,
      layout.botDesks,
      motion,
      atmospherePhase,
      displayTimestampMs,
      elapsedSecs,
      filterSet,
      petalScene,deskDisplays
    );

    // Huddle / Mini Standup golden collaboration sparkle rings (visible even with Collab Overlay OFF)
    if (motion.huddles.length > 0) {
      this.paintHuddleSparkles(ctx, vt, motion.huddles, uiScale);
    }

    // Route preset facility lines through the same collision and head anchor as real dialogue.
    const rankedBubbles = (input.publicWork?[]:visibleMotionBubbles(motion.bubbles)).slice(0,MAX_BUBBLES).sort((a,b) =>
      Number(b.kind==='Alert'||b.kind==='Boss')-Number(a.kind==='Alert'||a.kind==='Boss') ||
      a.id-b.id);
    const cue=!input.publicWork&&this.operatorDisplay&&this.liveOnlyControls&&!this.captureOutput&&this.windowVisible?this.privateBotSpeech:null;
    if(cue&&cue.until>speechNow&&cue.text){
      const left=Math.min(1,(cue.until-speechNow)/1000);
      rankedBubbles.unshift({id:-2,anchorActorKey:'bot:live-'+(cue.slot+1),fallbackPos:[0,0],kind:'Normal',
        ttl:left,maxTtl:1,normalText:cue.text,redactedText:cue.text});
      if(rankedBubbles.length>MAX_BUBBLES)rankedBubbles.pop();
    }
    if(input.publicWork&&!input.publicDialogueReady){
      for(const slot of this.publicLines.read(speechNow)){
        const key=input.publicWork[slot]?.speechKey;
        const anchorActorKey='bot:live-'+(slot+1);
        if(!key||rankedBubbles.some(b=>b.anchorActorKey===anchorActorKey))continue;
        const line=PUBLIC_WORK_COPY[locale][`say${key}`];
        rankedBubbles.push({id:-10-slot,anchorActorKey,fallbackPos:[0,0],kind:'Normal',
          ttl:1,maxTtl:1,normalText:line,redactedText:line});
      }
    }
    if(!input.publicWork&&rankedBubbles.length<MAX_BUBBLES){
      const speaking=new Set(rankedBubbles.map(b=>b.anchorActorKey));
      for(const o of botOverlays){
        if(!o.cargoLine||speaking.has('bot:'+o.botId))continue;
        rankedBubbles.push({
          id: -1, anchorActorKey:'bot:'+o.botId, fallbackPos:[0,0], kind:'Normal',
          ttl:1, maxTtl:1, normalText:o.cargoLine, redactedText:o.cargoLine,
        } satisfies SpeechBubble);
        if(rankedBubbles.length>=MAX_BUBBLES)break;
      }
    }
    // Overlays & obstacles for speech bubbles
    const obstacles: Rect[] = this.optionalDisplayBodies().map(([l,t,r,b])=>[vt.originX+l*vt.scale,vt.originY+t*vt.scale,(r-l)*vt.scale,(b-t)*vt.scale]);
    obstacles.push(...reactionBoxes);
    if(versionPoint){
      const [x0,y0,x1,y1]=versionBoardBody(versionPoint),[left,top]=designToScreen(vt,x0,y0);
      obstacles.push([left,top,(x1-x0)*vt.scale,(y1-y0)*vt.scale]);
    }
    const bgLeft = vt.originX;
    const bgTop = vt.originY;
    const bgRight = bgLeft + bgW;
    const bgBottom = bgTop + bgH;

    for(const point of moviePoints){
      const [x0,y0,x1,y1]=movieBillboardBody(point),[left,top]=designToScreen(vt,x0,y0);
      obstacles.push([left,top,(x1-x0)*vt.scale,(y1-y0)*vt.scale]);
    }

    // Landmarks
    const landmarks: Array<[number, number, string, string]> = [
      [petalScene ? OWNER_DESK_LABEL[0] : theme.bossDesk.x, petalScene ? OWNER_DESK_LABEL[1] : theme.bossDesk.y - 38, `★ ${theme.bossDesk.label}`, 'rgba(194, 134, 10, 0.94)'],
      [theme.officeDoor.x, theme.officeDoor.y - 30, `▸ ${theme.officeDoor.label}`, 'rgba(28, 118, 156, 0.92)'],
      [theme.automationBoard.x, theme.automationBoard.y - 26, `◷ ${theme.automationBoard.label}`, 'rgba(98, 48, 166, 0.92)'],
    ];
    for (const [lx, ly, label, bg] of landmarks) {
      const rect = this.paintLandmark(ctx, vt, lx, ly, label, bg, uiScale, bgLeft, bgTop, bgRight, bgBottom);
      obstacles.push(rect);
    }

    // Desk mini-props
    for (const dp of deskProps) {
      const left = Math.max(bgLeft + 4, Math.min(bgRight - 34 * uiScale, dp.screenX));
      const top = Math.max(bgTop + 4, Math.min(bgBottom - 24 * uiScale, dp.screenY));
      ctx.font = `700 ${Math.round(10 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
      const estW = ctx.measureText(dp.glyph).width + 8 * uiScale;
      const estH = 16 * uiScale;
      drawRoundedRect(ctx, left, top, estW, estH, 6 * uiScale);
      ctx.fillStyle = dp.bg;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = dp.border;
      ctx.stroke();
      ctx.fillStyle = dp.fg;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(dp.glyph, left + estW * 0.5, top + estH * 0.5);
      obstacles.push([left, top, estW, estH]);
    }

    // Worker mini badges
    for (const w of workerOverlays) {
      obstacles.push(w.spriteRect);
      if (studioPresentation&&!this.captureOutput&&!this.liveOnlyControls) {
        // In the ordinary studio only exceptional worker overlays are drawn. Mark on the body, not with a pill.
        ctx.save();
        if (w.dimmed) ctx.globalAlpha = .24;
        ctx.fillStyle = '#ffe6a9';
        ctx.font = `700 ${Math.max(8,Math.round(9*uiScale))}px ${CANVAS_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(25, 20, 19, .84)';
        ctx.lineWidth = 1.5;
        ctx.lineJoin = 'round';
        const wx = w.spriteRect[0] + w.spriteRect[2]*.5;
        const wy = w.spriteRect[1] + w.spriteRect[3]*.75;
        ctx.strokeText('?', wx, wy);
        ctx.fillText('?', wx, wy);
        ctx.restore();
        continue;
      }
      const label = w.unverifiableWarning ? `${w.provider} ?` : w.provider;
      const badgeBg = w.unverifiableWarning
        ? 'rgba(100, 116, 139, 0.94)'
        : w.activity === 'blocked'
          ? 'rgba(234, 88, 12, 0.94)'
          : 'rgba(15, 118, 110, 0.94)';
      ctx.save();
      if (w.dimmed) ctx.globalAlpha = 0.24;
      ctx.font = `600 ${Math.round(9 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
      const estW = ctx.measureText(label).width + 8 * uiScale;
      const estH = Math.max(12, 14 * uiScale);
      const left = Math.max(bgLeft + 4, Math.min(bgRight - estW - 4, w.screenX - estW / 2));
      const top = Math.max(bgTop + 4, Math.min(bgBottom - estH - 4, w.spriteRect[1] - estH - 2));
      drawRoundedRect(ctx, left, top, estW, estH, 5 * uiScale);
      ctx.fillStyle = badgeBg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, left + estW * 0.5, top + estH * 0.5);
      ctx.restore();
      obstacles.push([left, top, estW, estH]);
    }

    // Bot overlays + hitboxes
    const isCrowdedStage = orderedBots.length > 14;
    const npScale = isCrowdedStage ? uiScale * 0.9 : uiScale;
    const boxWScale = isCrowdedStage ? 0.9 : 1;
    let speechScreens:Rect[]=[];
    // Use the existing measured name-group so the tag moves with its actor and enters the
    // speech/selection collision pass. No independently animated badge, image or hit layer.
    const levelTag=(level:number|null,pixels:number)=>{
      if(level===null)return null;
      const text='Lv.'+level, font=`700 ${pixels}px ${CANVAS_FONT_FAMILY}`;
      ctx.font=font;
      return {level,text,font,w:Math.ceil(this.actorNames.measure(ctx,text,200).width)+8,h:pixels+4};
    };
    const paintLevelTag=(tag:NonNullable<ReturnType<typeof levelTag>>,x:number,cy:number)=>{
      ctx.save();
      drawRoundedRect(ctx,x,cy-tag.h/2,tag.w,tag.h,Math.min(4,tag.h/2));
      ctx.fillStyle=tag.level>=5?'#734719':'#35365b';
      ctx.fill();
      ctx.strokeStyle=tag.level>=5?'#c6a176':'#9795b5';
      ctx.lineWidth=.7;ctx.stroke();
      ctx.fillStyle='#fff7e8';ctx.font=tag.font;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(tag.text,x+tag.w/2,cy+.35);
      ctx.restore();
    };

    if (studioPresentation) {
      // The sprite and its visible name both select the same bot.
      for (const overlay of botOverlays) {
        obstacles.push(overlay.spriteRect);
      }
      const screenRects: Rect[] = theme.officeInteractions ? [
        ...theme.officeInteractions.screens, theme.officeInteractions.bossScreen,
      ].map(([x,y,w,h]) => {
        const [sx,sy] = designToScreen(vt,x,y);
        return [sx,sy,w*vt.scale,h*vt.scale];
      }) : [];
      speechScreens=screenRects;
      const workerRects = [...crewInk.values()];
      const placed: Rect[] = [];
      const urgent = (overlay: BotOverlay) => overlay.status.kind === 'NeedsOwner' ||
        overlay.status.kind === 'Blocked' || overlay.status.kind === 'Error' || Boolean(overlay.stuckMinutes);
      const priority = (o: BotOverlay) => (o.selected ? 4 : 0) + (urgent(o) ? 2 : 0) + (o.dimmed ? -1 : 0);
      for (const overlay of [...botOverlays].sort((a,b) => priority(b)-priority(a))) {
        const [x,y,w,h] = overlay.spriteRect;
        const fontPx = this.captureOutput||this.liveOnlyControls?Math.max(11,Math.min(16,Math.round(13*npScale))):Math.max(9,Math.min(14,Math.round(11*npScale)));
        ctx.save();
        const level=levelTag(overlay.rpgLevel,Math.max(9,fontPx-1));
        ctx.font = `700 ${fontPx}px ${CANVAS_FONT_FAMILY}`;
        const prefix = urgent(overlay) ? '! ' : overlay.isMvp ? '★ ' : '';
        const suffix = overlay.selected && overlay.activeWorkerCount > 0
          ? ` +${Math.min(99, overlay.activeWorkerCount)}` : '';
        const text=prefix+overlay.name+suffix;
        const gap=text&&level?4:0, levelSpace=(level?.w??0)+gap;
        const limit = Math.min(bgW-8-levelSpace, Math.max(80, Math.round(116*vt.scale)));
        const {lines,width} = this.actorNames.measure(ctx,text,Math.max(12,limit));
        const lineH = fontPx+2, lw = width+4+levelSpace, lh = Math.max(lineH*lines.length+1,level?.h??0);
        const others = botOverlays.filter(o=>o!==overlay).map(o=>o.spriteRect);
        // Prefer the lower body. At crossings, stack names independently of sprite depth.
        // Keep the moving name anchored to the actor; the group extends toward the chip.
        const cx = x+w/2+(text?levelSpace/2:0), base = overlay.exercising ? overlay.screenY+lh/2+5*vt.scale : y+.79*h;
        let label: Rect = [cx-lw/2,base-lh/2,lw,lh];
        let best = Infinity;
        for (const dy of [0,-.08*h,-.14*h,.12*h,lh,-lh,2*lh,-2*lh,3*lh,-3*lh]) {
          for (const dx of [0,-lw*.33,lw*.33]) {
            const area: Rect = [
              Math.max(bgLeft,Math.min(bgRight-lw,cx+dx-lw/2)),
              Math.max(bgTop,Math.min(bgBottom-lh,base+dy-lh/2)),lw,lh,
            ];
            let cost = Math.abs(dy)+Math.abs(dx)*1.6;
            for (const r of placed) cost += 100*rectOverlapArea(r,area);
            for (const r of screenRects) cost += 5*rectOverlapArea(r,area);
            for (const r of workerRects) cost += .2*rectOverlapArea(r,area);
            for (const r of others) cost += .05*rectOverlapArea(r,area);
            if (cost < best) { label = area; best = cost; }
            if (!best) break;
          }
          if (!best) break;
        }
        if (overlay.dimmed) ctx.globalAlpha *= .3;
        ctx.fillStyle = urgent(overlay) ? '#ffdfa0' : overlay.selected ? '#e0f7ff' : petalNight ? '#fff3d7' : '#fbf8ed';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(14, 12, 13, .92)';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2;
        lines.forEach((line,i)=>{
          const tx = label[0]+2+width/2, ty = label[1]+.5+lineH*(i+.5);
          ctx.strokeText(line,tx,ty);
          ctx.fillText(line,tx,ty);
        });
        if(level)paintLevelTag(level,label[0]+2+width+gap,label[1]+lh/2);
        placed.push(label);
        obstacles.push(label);
        nextHitBoxes.push({ botId: overlay.botId, rect: label });
        ctx.restore();
      }
      this.paintStudioCrewStickers(ctx,crewEffects,crewInk,screenRects,obstacles,studioActors,filterSet,
        bgLeft,bgTop,bgRight,bgBottom,uiScale,petalNight);
      if (rankedBubbles.length || this.deliveryIds?.().size) obstacles.push(...screenRects, ...workerRects);
    }
    for (const overlay of studioPresentation ? [] : botOverlays) {
      obstacles.push(overlay.spriteRect);
      const regularBoxW = Math.max(90 * boxWScale, Math.min(132 * boxWScale, 124 * vt.scale * boxWScale));
      const boxW = overlay.monitorTag ? Math.min(regularBoxW, overlay.monitorTag.designWidth * vt.scale) : regularBoxW;
      const tagX = overlay.monitorTag?.screenX ?? overlay.screenX + (overlay.sofaTag ? -89 : 0) * vt.scale;
      const left = Math.max(bgLeft + 4, Math.min(bgRight - boxW - 4, tagX - boxW * 0.5));
      const spriteSpan = Math.max(26 * uiScale, overlay.screenY - overlay.spriteTopY);
      const spacerH = spriteSpan + 2 * npScale;
      const hasCallout = false;
      const calloutH = hasCallout ? 17 * npScale : 0;
      const badge = statusBadgeStyle(overlay.status, redactMode, locale);
      const workerTag = overlay.activeWorkerCount > 0 ? `+${overlay.activeWorkerCount}` : null;
      ctx.font = `600 ${Math.round(9 * npScale)}px ${CANVAS_FONT_FAMILY}`;
      const useStatusDot = true;
      const badgeW = useStatusDot ? 8 * npScale : Math.min(boxW * 0.45, ctx.measureText(badge.text).width + 10 * npScale);
      const workerW = workerTag ? ctx.measureText(workerTag).width + 8 * npScale : 0;


      const rightUsed = badgeW + (workerW > 0 ? workerW + 3 : 0) + 6 * npScale;
      const baseNameW = Math.max(useStatusDot ? 12 : 24, boxW - rightUsed - 8 * npScale);
      const level=levelTag(overlay.rpgLevel,Math.max(9,Math.round(8.5*npScale)));
      // Narrow desks need their status and helper labels first. Put the tag in a reserved
      // row inside the same nameplate rather than over a nearby desk or warning.
      const levelInline=!!level&&(baseNameW-level.w-4>=28);
      const nameMaxW=baseNameW-(levelInline?level!.w+4:0);
      ctx.font = `600 ${Math.max(9, Math.round(10 * npScale))}px ${CANVAS_FONT_FAMILY}`;

      const nameFont = ctx.font;
      const {lines} = this.actorNames.measure(ctx,overlay.name,nameMaxW);
      const nameStep = Math.max(11,12*npScale);
      const extraH = (lines.length-1)*nameStep;
      const bodyH = (overlay.taskTitle ? 32 : 20)*npScale+extraH;
      const pillH = bodyH+(level&&!levelInline?level.h+3:0);
      const estHeight = spacerH + pillH + calloutH;
      const desiredTop = overlay.spriteTopY - calloutH;
      const top = Math.max(bgTop + 4, Math.min(bgBottom - estHeight - 4, desiredTop));

      ctx.save();
      if (overlay.dimmed) ctx.globalAlpha = 0.24;

      if (overlay.isMvp) {
        const crownW = 20 * npScale;
        const crownH = 16 * npScale;
        const crownX = hasCallout
          ? Math.min(bgRight - crownW - 4, overlay.spriteRect[0] + overlay.spriteRect[2] - 4 * npScale)
          : tagX - crownW * 0.5;
        const crownY = Math.max(bgTop + 3, overlay.spriteTopY - crownH - (hasCallout ? 2 : 3) * npScale);
        drawRoundedRect(ctx, crownX, crownY, crownW, crownH, 6 * npScale);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.font = `700 ${Math.round(10 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = '#451a03';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', crownX + crownW * 0.5, crownY + crownH * 0.52);
        obstacles.push([crownX, crownY, crownW, crownH]);
      }

      if (hasCallout && overlay.status.kind === 'NeedsOwner') {
        const notice = s.calloutNeedsOwner(overlay.status.count);
        drawRoundedRect(ctx, left, top, boxW, calloutH - 2, 7 * npScale);
        ctx.fillStyle = pulseHigh ? '#facc15' : '#fbbf24';
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.font = `700 ${Math.round(9.5 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = '#451a03';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          truncateTextToWidth(ctx, notice, boxW - 8),
          left + boxW * 0.5,
          top + (calloutH - 2) * 0.5
        );
        obstacles.push([left, top, boxW, calloutH]);
      }

      const pillTop = top + calloutH + spacerH;
      obstacles.push([left, pillTop, boxW, pillH]);

      drawRoundedRect(ctx, left, pillTop, boxW, pillH, 8 * npScale);
      ctx.fillStyle = overlay.selected ? 'rgba(15, 23, 42, 0.95)' : 'rgba(24, 24, 27, 0.88)';
      ctx.fill();
      ctx.lineWidth = overlay.selected ? 1.6 : 1;
      ctx.strokeStyle = overlay.selected
        ? '#38bdf8'
        : hasCallout
          ? pulseHigh
            ? '#facc15'
            : '#f59e0b'
          : 'rgba(255,255,255,0.2)';
      ctx.stroke();

      const rowY = pillTop + (overlay.taskTitle ? 10*npScale : bodyH/2);
      ctx.font = nameFont;
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      lines.forEach((line,i)=>ctx.fillText(line,left+5*npScale,rowY+i*nameStep-(overlay.taskTitle ? 0 : extraH/2)));

      let cursorRight = left + boxW - 5 * npScale;
      if (workerTag) {
        const wx = cursorRight - workerW;
        drawRoundedRect(ctx, wx, rowY - 7 * npScale, workerW, 14 * npScale, 4 * npScale);
        ctx.fillStyle = '#0f766e';
        ctx.fill();
        ctx.font = `600 ${Math.round(8.5 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = '#ccfbf1';
        ctx.textAlign = 'center';
        ctx.fillText(workerTag, wx + workerW * 0.5, rowY);
        cursorRight = wx - 3;
      }

      const bx = cursorRight - badgeW;
      if (useStatusDot) {
        // A small status dot leaves just the bot name (and helper count) visible in a narrow aisle.
        const color = overlay.status.kind === 'Idle' ? '#8ce9ab' : overlay.status.kind === 'Working' ? '#7dd3fc' : badge.fg;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx + badgeW *.5,rowY,3.1*npScale,0,Math.PI*2);
        ctx.fill();
      } else {
        drawRoundedRect(ctx, bx, rowY - 7 * npScale, badgeW, 14 * npScale, 4 * npScale);
        ctx.fillStyle = badge.bg;
        ctx.fill();
        ctx.font = `600 ${Math.round(8.5 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = badge.fg;
        ctx.textAlign = 'center';
        ctx.fillText(truncateTextToWidth(ctx, badge.text, badgeW - 4), bx + badgeW * 0.5, rowY);
      }

      if (overlay.taskTitle) {
        ctx.font = `400 ${Math.round(9 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        ctx.fillStyle = '#cbd5e1';
        ctx.textAlign = 'center';
        ctx.fillText(
          truncateTextToWidth(ctx, overlay.taskTitle, boxW - 10 * npScale),
          left + boxW * 0.5,
          pillTop + 24 * npScale + extraH
        );
      }

      if(level)paintLevelTag(level,
        levelInline?bx-level.w-3:left+(boxW-level.w)/2,
        levelInline?rowY:pillTop+bodyH+level.h/2);

      if (overlay.stuckMinutes !== null && overlay.stuckMinutes > 0) {
        const stuckText = s.watchdogBadge(overlay.stuckMinutes);
        ctx.font = `700 ${Math.round(8.5 * npScale)}px ${CANVAS_FONT_FAMILY}`;
        const stuckW = Math.max(38 * npScale, ctx.measureText(stuckText).width + 10 * npScale);
        const stuckH = 13 * npScale;
        const stuckX = left + boxW - stuckW - 2 * npScale;
        const stuckY = Math.max(bgTop + 3, pillTop - stuckH - 2 * npScale);
        drawRoundedRect(ctx, stuckX, stuckY, stuckW, stuckH, 5 * npScale);
        ctx.fillStyle = 'rgba(120, 53, 15, 0.90)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stuckText, stuckX + stuckW * 0.5, stuckY + stuckH * 0.52);
        obstacles.push([stuckX, stuckY, stuckW, stuckH]);
      }
      ctx.restore();

      nextHitBoxes.push({botId:overlay.botId,rect:[left,top,boxW,pillTop+pillH-top]});
    }
    this.hitBoxes = nextHitBoxes;

    // Boss Raid & Pomodoro Co-op layer (suppressed during replay, terrarium, broadcast, theater, or bossRaidMode=off)
    if (input.bossRaid && !input.bossRaidSuppressed) {
      this.bossHitRect = paintBossRaidLayer(ctx, vt, theme, input.bossRaid, {
        locale,
        uiScale,
        fontFamily: CANVAS_FONT_FAMILY,
      });
    } else {
      this.bossHitRect = null;
    }

    // Git History Theater cinema overlay (strictly vector)
    if (input.gitTheater?.isActive()) {
      paintGitTheaterLayer(ctx, vt, theme, input.gitTheater, {
        locale,
        redactMode,
      });
    }

    // Anchor to the rendered pose, including drag, breaks and social overrides.
    const viewport: Rect = [Math.max(0, bgLeft), Math.max(0, bgTop),
      Math.min(cssW, bgRight) - Math.max(0, bgLeft), Math.min(cssH, bgBottom) - Math.max(0, bgTop)];
    // Status remains available to motion and control logic; the room no longer
    // paints a freestanding work/rest/review tag over every character's head.
    if(input.publicWork){
      const [doorX,doorY]=designToScreen(vt,theme.officeDoor.x,theme.officeDoor.y);
      obstacles.push([doorX-30*vt.scale,doorY-59*vt.scale,60*vt.scale,72*vt.scale],...speechScreens);
    }
    if(this.onDeliveryAnchors){
      const ready=this.deliveryIds?.();
      const pins:DeliverableAnchor[]=[];
      if(ready?.size&&!redactMode&&!input.replay?.isReplay&&!input.timelapseActive&&!input.gitTheater?.isActive()&&!this.dragCandidate?.isDragging){
        for(const o of botOverlays){
          if(o.dimmed||!ready.has(o.botId)||!speechHeadVisible(o.speechRect,viewport))continue;
          const box=placeDeliverablePin(o.spriteRect,viewport,obstacles);
          if(!box)continue;
          obstacles.push(box);
          pins.push({id:o.botId,name:o.name,left:box[0],top:box[1],size:box[2]});
        }
      }
      this.onDeliveryAnchors(pins);
    }
    const bodies = rankedBubbles.length
      ? [...botOverlays.map(o=>o.speechRect), ...crewInk.values(), ...workerBodies.values()] : [];
    const spoken=new Set<string>();
    for (const bubble of rankedBubbles) {
      const key = bubble.anchorActorKey;
      let body = key?.startsWith('bot:')
        ? botOverlays.find(o => o.botId === key.slice(4))?.speechRect
        : key?.startsWith('worker:') ? crewInk.get(key.slice(7)) ?? workerBodies.get(key.slice(7)) : undefined;
      if (!body) {
        // A departed bot's saved seat may already belong to another speaker.
        if (key?.startsWith('bot:')) continue;
        const [ax, ay] = motion.bubbleAnchorPos(bubble);
        const [sx, sy] = designToScreen(vt, ax, ay);
        body = [sx - 14 * vt.scale, sy - 42 * vt.scale, 28 * vt.scale, 42 * vt.scale];
      }
      if (!speechHeadVisible(body, viewport)) continue;
      const text = redactMode ? bubble.redactedText : bubble.normalText;
      if(input.publicWork&&spoken.has(text))continue;
      const fontPx = input.publicWork?Math.max(12,Math.round(13*uiScale)):speechFont(uiScale);
      ctx.font = `600 ${fontPx}px ${CANVAS_FONT_FAMILY}`;
      const measure = (line:string)=>ctx.measureText(line).width;
      let {lines,lineHeight,width,height}=speechLayout(text,fontPx,viewport[2],measure);
      const head=body[0]+body[2]/2;
      const locate=(width:number,height:number)=>{
        // For a seat or a walker passing a row, lift straight up over the
        // monitor if necessary. That is different from avoiding a neighbor
        // by moving the caption to (and implying) a different speaker.
        let monitorGap=0;
        const near=Math.max(21,body![3]*.6);
        for(const [x,y,w,h] of speechScreens){
          const lift=body![1]-y+3;
          if(x+w>head-width/2&&x<head+width/2&&y+h<=body![1]+7&&lift>16&&lift<=near)monitorGap=Math.max(monitorGap,lift);
        }
        return placeSpeechBubble(body!,width,height,viewport,obstacles,bodies,monitorGap);
      };
      let rect=locate(width,height);
      if(!rect && lines.length>1){
        const first=lines[0].trimEnd()+'…';
        lines=[first];
        width=Math.ceil(measure(first))+10;
        height=lineHeight+4;
        rect=locate(width,height);
      }
      if(!rect)continue;
      const [left, top] = rect;
      if(input.publicWork)spoken.add(text);
      const col = bubbleColors(bubble.kind);
      const [tx,ty,hx,hy] = speechTail(body,rect);
      obstacles.push([Math.min(left,hx),top,Math.max(left+width,hx)-Math.min(left,hx),hy-top]);
      ctx.beginPath();
      ctx.moveTo(tx-4,ty-1);
      const tailFraction=Math.min(1,9/Math.max(1,hy-ty));
      ctx.lineTo(tx+(hx-tx)*tailFraction,ty+(hy-ty)*tailFraction);
      ctx.lineTo(tx+4,ty-1);
      ctx.closePath();
      ctx.fillStyle=col.bg;
      ctx.fill();
      ctx.strokeStyle=col.border;
      ctx.lineWidth=1;
      ctx.stroke();
      drawRoundedRect(ctx, left, top, width, height, 5);
      ctx.fillStyle = col.bg;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = col.border;
      ctx.stroke();
      ctx.fillStyle = col.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, i) => ctx.fillText(line, left + width / 2, top + 2 + (i + .5) * lineHeight));
    }

    if(visiblePhotoCard&&gallery?.cardSlot&&this.photoFloor&&!reviewedSpeech){
      const media=input.photoMedia?publicPhotoMedia(input.photoMedia,gallery.productIndex):input.publicPhotoMedia;
      const visitor=botOverlays.find(o=>o.botId===this.photoRoster[gallery.cardSlot!-1]&&!o.dimmed);
      if(media?.product&&visitor){
        const f=Math.max(10,Math.min(14,Math.round(12*uiScale)));ctx.save();ctx.font=`600 ${f}px ${CANVAS_FONT_FAMILY}`;
        const model=speechLayout(media.product.intro,f,Math.min(230,viewport[2]),s=>ctx.measureText(s).width);
        const box=placeSpeechBubble(visitor.speechRect,model.width,model.height,viewport,[...obstacles,...speechScreens,...crewInk.values()],[],Math.max(18,visitor.speechRect[3]*.4));
        if(box){const [x,y,w,h]=box;drawRoundedRect(ctx,x,y,w,h,5);ctx.fillStyle='#503b30f4';ctx.fill();ctx.strokeStyle='#dfc08d';ctx.stroke();ctx.fillStyle='#fff3ce';
          ctx.textAlign='center';ctx.textBaseline='middle';model.lines.forEach((line,i)=>ctx.fillText(line,x+w/2,y+2+(i+.5)*model.lineHeight));obstacles.push(box);}
        ctx.restore();
      }
    }
    if((visitors.length||royal)&&this.photoFloor){
      const blocked:Rect[]=[...obstacles,...speechScreens,...crewInk.values(),...workerBodies.values(),
        [vt.originX+968*vt.scale,vt.originY+738*vt.scale,361*vt.scale,29*vt.scale]];
      for(const [x,y,right,bottom] of [...guestSigns,...decorationBodies(this.photoFloor),...photoVisibleSolidRects(this.photoFloor.placement.positions['photo-corner'])]){
        blocked.push([vt.originX+x*vt.scale,vt.originY+y*vt.scale,(right-x)*vt.scale,(bottom-y)*vt.scale]);
      }
      for(const a of actors)if(a.isOwner){
        const [x,y]=designToScreen(vt,a.footX,a.footY);
        blocked.push([x-50*vt.scale,y-92*vt.scale,100*vt.scale,96*vt.scale]);
      }
      const beforeVisit=blocked.length;
      if(royal)paintVisitLabel(ctx,vt,royal,locale,viewport,blocked);
      obstacles.push(...blocked.slice(beforeVisit),...paintGuestLabels(ctx,visitors,vt.scale,viewport,blocked,botOverlays.map(o=>o.spriteRect),locale,reducedPetal));
    }
    const artifact=this.artifact(input,speechNow),artifactReduced=!!this.reduceStudioMotion?.matches;
    const mediaCue=artifact?.format==='media-v3'?{startsAt:artifact.startsAt,until:artifact.until,key:JSON.stringify([artifact.botId,artifact.cards])}:null;
    if(mediaCue){
      const key=JSON.stringify(mediaCue);
      if(key!==this.artifactMediaGroupKey){this.artifactPainter.clear();this.artifactMediaGroupKey=key;}
    }else if(this.artifactMediaGroupKey!==null){this.discardArtifactMedia();this.artifactPainter.clear();}
    const mediaPotential=mediaCue?this.artifactDisplayClock.effect(mediaCue,speechNow,true,artifactReduced):null;
    if(mediaCue&&!mediaPotential)this.artifactMedia.clear();
    const mediaReady=mediaCue&&mediaPotential?this.artifactMedia.observe(artifact):false;
    const effect=artifact?(mediaCue?this.artifactDisplayClock.effect(mediaCue,speechNow,mediaReady,artifactReduced):deliveryPreviewEffect(artifact,speechNow,artifactReduced)):null;
    if(!artifact||!effect){this.artifactPainter.clear();this.broadcastReport.clear();}
    let expanded=false;
    if(artifact&&effect&&!reviewedSpeech&&!motion.milestoneBanner&&!(advisor&&advisorAction&&advisorBody)&&!this.dragCandidate?.isDragging){
      const target=botOverlays.find(o=>o.botId===artifact.botId&&!o.dimmed&&
        (o.status.kind==='Idle'||o.status.kind==='Working')&&!o.stuckMinutes);
      const [x,y,w,h]=viewport;
      const safeViewport:Rect=[x+2,y+24,Math.max(0,w-4),Math.max(0,h-113)];
      const zoom=Math.max(.82,Math.min(1.2,uiScale));
      const reserved=[...obstacles,...speechScreens,...crewInk.values(),...workerBodies.values(),...botOverlays.map(o=>o.spriteRect)];
        if(artifact.report&&input.deliveryPreview?.publicCue===true&&input.expandDeliveryReports&&
         artifact.startsAt>=this.reportSince){
        expanded=this.broadcastReport.draw(ctx,artifact.report,artifact.startsAt,artifact.until,speechNow,
          viewport,reserved,locale,!!this.reduceStudioMotion?.matches);
      }
      if(!expanded&&artifact.dialogue&&target&&speechHeadVisible(target.speechRect,safeViewport)){
        const text=artifact.dialogue.text,f=Math.max(10,Math.min(15,Math.round(13*uiScale)));
        ctx.save();ctx.font=`600 ${f}px ${CANVAS_FONT_FAMILY}`;
        const model=speechLayout(text,f,Math.min(safeViewport[2],226),s=>ctx.measureText(s).width);
        const box=placeSpeechBubble(target.speechRect,model.width,model.height,safeViewport,reserved,[],Math.max(18,target.speechRect[3]*.4));
        if(box){
          const [left,top,w,h]=box;drawRoundedRect(ctx,left,top,w,h,6);ctx.fillStyle='#332d42f5';ctx.fill();
          ctx.strokeStyle='#d6bc8a';ctx.stroke();ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff1da';
          model.lines.forEach((line,i)=>ctx.fillText(line,left+w/2,top+2+(i+.5)*model.lineHeight));obstacles.push(box);expanded=true;
        }
        ctx.restore();
      }
      if(!expanded&&artifact.dialogue&&target){
        const original={category:'report' as const,title:target.name+' · '+LIVE_CONTENT_COPY[locale].approvedDialogue,lines:[artifact.dialogue.text],original:true as const};
        expanded=this.broadcastReport.draw(ctx,original,artifact.startsAt,artifact.until,speechNow,viewport,reserved,locale,!!this.reduceStudioMotion?.matches);
      }
      if(!expanded&&target&&speechHeadVisible(target.speechRect,safeViewport)){
        if(artifact.cards){
          const boxes=placeDeliveryCards(target.speechRect,safeViewport,reserved,zoom,effect.rise,artifact.cards.length);
          if(boxes){
            if(mediaCue)this.artifactDisplayClock.painted(mediaCue,speechNow);
            const elapsed=mediaCue?this.artifactDisplayClock.elapsed(mediaCue,speechNow):0;
            boxes.forEach((box,i)=>{
              const card=artifact.cards![i];
              this.artifactPainter.draw(ctx,card,locale,box,effect.alpha,i===boxes.length-1?artifact.remaining:0,
                mediaCue?this.artifactMedia.bytesFor(card.media):null,elapsed,artifactReduced);
              obstacles.push(box);
            });
          }
        }else{
          const card=placeDeliveryPreview(target.speechRect,safeViewport,reserved,zoom,effect.rise);
          if(card){this.artifactPainter.draw(ctx,artifact,locale,card,effect.alpha);obstacles.push(card);}
        }
      }
    }

    if(expanded){const box=this.broadcastReport.paintedBox();if(box)obstacles.push([...box] as Rect);}
    if(input.publicDialogueLog?.length&&(this.captureOutput||this.liveOnlyControls||input.showRoomGuests)&&!artifact?.report&&!reviewedSpeech&&!motion.milestoneBanner){
      paintPublicDialogueLog(ctx,input.publicDialogueLog,slot=>input.snapshot.bots[input.snapshot.botOrder[slot]]?.name??'',speechNow,viewport,
        [...obstacles,...speechScreens,...crewInk.values(),...workerBodies.values(),...botOverlays.map(o=>o.spriteRect)],locale,box=>obstacles.push([...box] as Rect));
    }

    // The advisor is lower priority than every name, warning and speech bubble. A crowded,
    // obscured or resized surface can skip a beat; it may never move the sprite or a caption.
    if(advisor&&advisorAction&&advisorBody&&!reviewedSpeech){
      const [x,y,w]=advisorBody as Rect;
      const [vx,vy,vw,vh]=viewport;
      const area={x:vx,y:vy+44,w:Math.max(0,vw-12),h:Math.max(0,vh-150)};
      // Anchor the whole card above the actual sprite, including its own exclusion box.
      const foot:readonly [number,number]=[x+w/2,y+60];
      const council=[...obstacles,...speechScreens].filter(r=>
        r[0]<foot[0]+60&&r[0]+r[2]>foot[0]-60&&r[1]<y+32&&r[1]+r[3]>y-46);
      if(council.length<=12){
        const reserved=council.map(([x,y,w,h])=>({x,y,w,h}));
        const pos=advisorBadgePlacement(foot,advisorAction.iconOffset,area,reserved);
        if(pos)paintAdvisorGesture(ctx,advisor,foot,speechNow,area,reserved);
      }
    }

    // Milestone celebration banner pill (top-center, translucent, unobtrusive)
    if (motion.milestoneBanner) {
      this.paintMilestoneBanner(ctx, vt, bgW, motion.milestoneBanner, s.milestoneBannerText(motion.milestoneBanner.count), uiScale);
    }

    const feedback=(this.captureOutput||this.liveOnlyControls)?safeReactionFeedback(input.reactionFeedback,speechNow):null;
    if(feedback&&feedback.responded>0&&!expanded){
      const copy=LIVE_FEEDBACK_COPY[locale],label=`${copy.responded} ${feedback.responded} · ${copy.celebrations} ${feedback.celebrations}`;
      ctx.save();const f=Math.max(9,Math.min(16,Math.round(12*uiScale)));ctx.font=`600 ${f}px ${CANVAS_FONT_FAMILY}`;
      const w=ctx.measureText(label).width+18,h=f+12,[vx,vy,vw,vh]=viewport;
      const candidates:Rect[]=[[vx+8,vy+8,w,h],[vx+vw-w-8,vy+8,w,h],[vx+8,vy+vh-h-80,w,h]];
      const reserved=[...obstacles,...speechScreens,...crewInk.values(),...botOverlays.map(o=>o.spriteRect)];
      const box=candidates.find(([x,y,a,b])=>x>=vx&&y>=vy&&x+a<=vx+vw&&y+b<=vy+vh-12&&!reserved.some(([l,t,lw,lh])=>x<l+lw&&x+a>l&&y<t+lh&&y+b>t));
      if(box){const [x,y]=box;drawRoundedRect(ctx,x,y,w,h,6);ctx.fillStyle='rgba(32,49,42,.89)';ctx.fill();ctx.fillStyle='#ffeed0';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,x+9,y+h*.5);obstacles.push(box);}
      ctx.restore();
    }
    const vote=(this.captureOutput||this.liveOnlyControls)?safeVoteView(input.roomVote,speechNow):undefined;
    if(vote){
      const label=LIVE_CONTENT_COPY[locale].vote+' · A '+vote.a+' / B '+vote.b;
      ctx.save();const f=Math.max(10,Math.min(16,Math.round(12*uiScale)));ctx.font=`700 ${f}px ${CANVAS_FONT_FAMILY}`;
      const w=ctx.measureText(label).width+20,h=f+17,[vx,vy,vw,vh]=viewport;
      const reserved=[...obstacles,...speechScreens,...crewInk.values(),...botOverlays.map(o=>o.spriteRect)];
      const boxes:Rect[]=[[vx+vw-w-8,vy+36,w,h],[vx+8,vy+36,w,h],[vx+8,vy+vh-h-118,w,h]];
      const box=boxes.find(([x,y,a,b])=>x>=vx&&y>=vy&&x+a<=vx+vw&&y+b<vy+vh-10&&!reserved.some(([l,t,lw,lh])=>x<l+lw&&x+a>l&&y<t+lh&&y+b>t));
      if(box){const [x,y]=box;drawRoundedRect(ctx,x,y,w,h,6);ctx.fillStyle='#372f48ed';ctx.fill();ctx.fillStyle='#f7e6c2';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,x+10,y+h*.5-2);
       obstacles.push(box);if(vote.a+vote.b){const span=w-14,part=span*vote.a/(vote.a+vote.b);ctx.fillStyle='#82b5ac';ctx.fillRect(x+7,y+h-6,part,2);ctx.fillStyle='#e2b17a';ctx.fillRect(x+7+part,y+h-6,span-part,2);}
      }ctx.restore();
    }
    this.paintArrangement(ctx,vt,locale);

    ctx.restore();
    return true;
  }

  private paintAtmosphereOverlay(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    bgW: number,
    bgH: number,
    phase: AtmospherePhase,
    orderedBots: readonly BotState[],
    botDesks: ReadonlyMap<string, { x: number; y: number; workerOffset: [number, number] }>,
    bossDesk: [number, number]
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(vt.originX, vt.originY, bgW, bgH);
    ctx.clip();

    if (phase === 'day') {
      const beam = ctx.createLinearGradient(
        vt.originX + bgW * 0.08,
        vt.originY,
        vt.originX + bgW * 0.56,
        vt.originY + bgH * 0.68
      );
      beam.addColorStop(0, 'rgba(255, 248, 220, 0.065)');
      beam.addColorStop(0.55, 'rgba(255, 248, 220, 0.03)');
      beam.addColorStop(1, 'rgba(255, 248, 220, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(vt.originX + bgW * 0.06, vt.originY);
      ctx.lineTo(vt.originX + bgW * 0.34, vt.originY);
      ctx.lineTo(vt.originX + bgW * 0.62, vt.originY + bgH * 0.72);
      ctx.lineTo(vt.originX + bgW * 0.24, vt.originY + bgH * 0.72);
      ctx.closePath();
      ctx.fill();
    } else if (phase === 'sunset') {
      ctx.fillStyle = 'rgba(255, 138, 76, 0.14)';
      ctx.fillRect(vt.originX, vt.originY, bgW, bgH);

      const rayGrad = ctx.createLinearGradient(
        vt.originX + bgW * 0.05,
        vt.originY,
        vt.originX + bgW * 0.72,
        vt.originY + bgH * 0.85
      );
      rayGrad.addColorStop(0, 'rgba(255, 206, 120, 0.16)');
      rayGrad.addColorStop(0.6, 'rgba(255, 148, 86, 0.05)');
      rayGrad.addColorStop(1, 'rgba(255, 138, 76, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(vt.originX + bgW * 0.04, vt.originY);
      ctx.lineTo(vt.originX + bgW * 0.38, vt.originY);
      ctx.lineTo(vt.originX + bgW * 0.76, vt.originY + bgH * 0.9);
      ctx.lineTo(vt.originX + bgW * 0.28, vt.originY + bgH * 0.9);
      ctx.closePath();
      ctx.fill();

      const depthGrad = ctx.createRadialGradient(
        vt.originX + bgW * 0.5,
        vt.originY + bgH * 0.42,
        bgW * 0.24,
        vt.originX + bgW * 0.5,
        vt.originY + bgH * 0.5,
        bgW * 0.72
      );
      depthGrad.addColorStop(0, 'rgba(67, 20, 7, 0)');
      depthGrad.addColorStop(1, 'rgba(67, 20, 7, 0.16)');
      ctx.fillStyle = depthGrad;
      ctx.fillRect(vt.originX, vt.originY, bgW, bgH);
    } else {
      ctx.fillStyle = 'rgba(12, 20, 44, 0.34)';
      ctx.fillRect(vt.originX, vt.originY, bgW, bgH);

      // Subtle warm pendant glow on Owner Desk
      const [bx, by] = designToScreen(vt, bossDesk[0], bossDesk[1] - 20);
      const bossRadius = 115 * vt.scale;
      const bossGlow = ctx.createRadialGradient(bx, by, 6 * vt.scale, bx, by, bossRadius);
      bossGlow.addColorStop(0, 'rgba(255, 214, 138, 0.18)');
      bossGlow.addColorStop(0.55, 'rgba(255, 198, 108, 0.08)');
      bossGlow.addColorStop(1, 'rgba(255, 214, 138, 0)');
      ctx.fillStyle = bossGlow;
      ctx.beginPath();
      ctx.arc(bx, by, bossRadius, 0, Math.PI * 2);
      ctx.fill();

      // Warm desk lamp radial glow over each Working or NeedsOwner bot desk
      const lampRadius = 104 * vt.scale;
      for (const bot of orderedBots) {
        if (bot.status.kind !== 'Working' && bot.status.kind !== 'NeedsOwner') continue;
        const desk = botDesks.get(bot.id);
        if (!desk) continue;
        const [lx, ly] = designToScreen(vt, desk.x, desk.y - 24);
        const lampGlow = ctx.createRadialGradient(lx, ly, 4 * vt.scale, lx, ly, lampRadius);
        lampGlow.addColorStop(0, 'rgba(255, 214, 138, 0.24)');
        lampGlow.addColorStop(0.5, 'rgba(255, 204, 118, 0.11)');
        lampGlow.addColorStop(1, 'rgba(255, 214, 138, 0)');
        ctx.fillStyle = lampGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, lampRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private paintTeamZonesOverlay(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    designSize: readonly [number, number],
    zones: readonly TeamZone[],
    redactMode: boolean,
    locale: UiLocale,
    uiScale: number
  ): void {
    const [designW, designH] = designSize;
    ctx.save();
    zones.forEach((zone, idx) => {
      const palette = zoneColorPalette(zone.color);
      const [zx, zy] = designToScreen(vt, zone.x * designW, zone.y * designH);
      const zw = zone.w * designW * vt.scale;
      const zh = zone.h * designH * vt.scale;
      const radius = 14 * vt.scale;

      drawRoundedRect(ctx, zx, zy, zw, zh, radius);
      ctx.fillStyle = palette.fill;
      ctx.fill();

      ctx.save();
      ctx.setLineDash([6 * vt.scale, 4 * vt.scale]);
      ctx.lineWidth = 1.6 * uiScale;
      ctx.strokeStyle = palette.border;
      ctx.stroke();
      ctx.restore();

      const label = formatZoneDisplayLabel(zone, idx, redactMode, locale);
      ctx.font = `700 ${Math.round(9.5 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
      const padX = 7 * uiScale;
      const pillW = Math.min(Math.max(36 * uiScale, zw - 12 * uiScale), ctx.measureText(label).width + padX * 2);
      const pillH = 18 * uiScale;
      const pillX = zx + 7 * uiScale;
      const pillY = zy + 7 * uiScale;

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6 * uiScale);
      ctx.fillStyle = palette.pillBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = palette.pillFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateTextToWidth(ctx, label, pillW - padX), pillX + pillW * 0.5, pillY + pillH * 0.52);
    });
    ctx.restore();
  }

  private paintCozyAmbientDetails(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    orderedBots: readonly BotState[],
    botDesks: ReadonlyMap<string, { x: number; y: number; workerOffset: [number, number] }>,
    motion: MotionDirector,
    phase: AtmospherePhase,
    displayTimestampMs: number,
    elapsedSecs: number,
    filterSet: ReadonlySet<string> | null,
    petalScene = false,
    deskDisplays?:ReadonlyMap<string,DeskDisplay>,
  ): void {
    const s = Math.max(0.55, vt.scale);
    orderedBots.forEach((bot, idx) => {
      const desk = botDesks.get(bot.id);
      if (!desk) return;
      const pose = motion.actorPose(`bot:${bot.id}`, [desk.x, desk.y]);
      if (pose.isWalking || this.lastInput?.officeLife?.frame?.bots.has(bot.id)) return;
      const [sx, sy] = designToScreen(vt, pose.footX, pose.footY);
      const dimmedAlpha = filterSet !== null && !filterSet.has(bot.id) ? 0.24 : 1;

      // Steaming coffee mug for Working bots during sunset or night
      if (!petalScene && !deskDisplays?.has(bot.id) && bot.status.kind === 'Working' && (phase === 'sunset' || phase === 'night')) {
        const sideSign = desk.workerOffset[0] > 0 ? -1 : 1;
        const mx = sx + sideSign * 30 * s;
        const my = sy - 10 * s;
        ctx.save();
        ctx.globalAlpha = dimmedAlpha;
        // Mug body
        drawRoundedRect(ctx, mx - 5.5 * s, my - 5 * s, 11 * s, 9.5 * s, 2.2 * s);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
        // Coffee rim
        ctx.fillStyle = '#6b3e1f';
        ctx.fillRect(mx - 4.2 * s, my - 4.2 * s, 8.4 * s, 2 * s);
        // Handle
        ctx.beginPath();
        ctx.arc(mx + 5.8 * s, my - 0.5 * s, 2.7 * s, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.3 * s;
        ctx.stroke();
        // Rising steam wisps
        for (let w = 0; w < 2; w++) {
          const cycle = (elapsedSecs * 0.75 + idx * 0.37 + w * 0.48) % 1;
          const wy = my - 7 * s - cycle * 14 * s;
          const wx = mx + (-2 + w * 4) * s + Math.sin(cycle * Math.PI * 2 + w) * 2.2 * s;
          ctx.globalAlpha = Math.max(0, (1 - cycle) * 0.75) * dimmedAlpha;
          ctx.beginPath();
          ctx.arc(wx, wy, (1.6 + cycle * 1.2) * s, 0, Math.PI * 2);
          ctx.fillStyle = '#fef3c7';
          ctx.fill();
        }
        ctx.restore();
      }

      // Gentle floating Zzz letters for long-idle bots (Idle >= 5m or Idle at night)
      if (!petalScene && isBotLongIdle(bot, phase, displayTimestampMs)) {
        const letters = ['Z', 'z', 'z'] as const;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < letters.length; i++) {
          const cycle = (elapsedSecs * 0.45 + idx * 0.31 + i * 0.33) % 1;
          const alpha = cycle < 0.2 ? cycle / 0.2 : Math.max(0, 1 - (cycle - 0.2) / 0.8);
          const zx = sx + (20 + i * 6) * s + Math.sin(cycle * Math.PI * 2 + i) * 3 * s;
          const zy = sy - (48 + i * 6) * s - cycle * 22 * s;
          const fontPx = Math.round((10.5 - i * 1.3) * s);
          ctx.globalAlpha = alpha * 0.9 * dimmedAlpha;
          ctx.font = `700 ${fontPx}px ${CANVAS_FONT_FAMILY}`;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
          ctx.lineWidth = 2.2 * s;
          ctx.strokeText(letters[i], zx, zy);
          ctx.fillStyle = phase === 'night' ? '#bae6fd' : '#e0f2fe';
          ctx.fillText(letters[i], zx, zy);
        }
        ctx.restore();
      }

      // Error desk warning beacon & tiny rising smoke puffs (clear of nameplates & Needs You badges)
      if (hasErrorDeskBeacon(bot)) {
        const sideSign = desk.workerOffset[0] > 0 ? -1 : 1;
        const bx = sx + sideSign * 26 * s;
        const by = sy - 54 * s;
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSecs * 8.5 + idx * 1.1);
        ctx.save();
        ctx.globalAlpha = dimmedAlpha;
        // Beacon halo
        const haloRadius = (10 + pulse * 6) * s;
        const halo = ctx.createRadialGradient(bx, by, 1 * s, bx, by, haloRadius);
        halo.addColorStop(0, `rgba(239, 68, 68, ${0.35 + pulse * 0.28})`);
        halo.addColorStop(0.55, `rgba(245, 158, 11, ${0.14 + pulse * 0.14})`);
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(bx, by, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Beacon dome
        ctx.beginPath();
        ctx.arc(bx, by, 3.8 * s, 0, Math.PI * 2);
        ctx.fillStyle = pulse > 0.5 ? '#ef4444' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 1 * s;
        ctx.strokeStyle = '#fef2f2';
        ctx.stroke();

        // 3 tiny rising grey-white smoke puffs
        for (let p = 0; p < 3; p++) {
          const cycle = (elapsedSecs * 0.65 + idx * 0.29 + p * 0.33) % 1;
          const px = bx + Math.sin(cycle * Math.PI * 2 + p * 1.4) * 3.5 * s + (p - 1) * 1.4 * s;
          const py = by - 7 * s - cycle * 19 * s;
          const pr = (2.1 + cycle * 2.6) * s;
          ctx.globalAlpha = Math.max(0, (1 - cycle) * 0.62) * dimmedAlpha;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fillStyle = p % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
          ctx.fill();
        }
        ctx.restore();
      }
    });
  }

  private paintWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    bgW: number,
    bgH: number,
    weatherKind: WeatherKind,
    phase: AtmospherePhase,
    elapsedSecs: number
  ): void {
    if (weatherKind === 'clear') return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(vt.originX, vt.originY, bgW, bgH);
    ctx.clip();

    if (weatherKind === 'rain') {
      ctx.fillStyle = phase === 'night' ? 'rgba(12, 26, 52, 0.12)' : 'rgba(14, 30, 58, 0.08)';
      ctx.fillRect(vt.originX, vt.originY, bgW, bgH);

      ctx.lineCap = 'round';
      for (const p of this.weather.particles) {
        const [x1, y1] = designToScreen(vt, p.x, p.y);
        const [x2, y2] = designToScreen(vt, p.x - p.length * 0.22, p.y + p.length);
        ctx.globalAlpha = p.alpha;
        ctx.strokeStyle = p.tint;
        ctx.lineWidth = Math.max(1, p.radius * vt.scale);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      for (const r of this.weather.ripples) {
        const t = Math.max(0, Math.min(1, r.age / Math.max(0.01, r.duration)));
        const [rx, ry] = designToScreen(vt, r.x, r.y);
        const rad = (2 + t * r.maxRadius) * vt.scale;
        ctx.globalAlpha = (1 - t) * 0.42;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = Math.max(0.8, 1.2 * vt.scale);
        ctx.beginPath();
        ctx.ellipse(rx, ry, rad, rad * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (weatherKind === 'snow') {
      for (const p of this.weather.particles) {
        const [sx, sy] = designToScreen(vt, p.x, p.y);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.2, p.radius * vt.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // starlight motes
      const phaseBoost = phase === 'night' ? 1.0 : phase === 'sunset' ? 0.82 : 0.58;
      for (const p of this.weather.particles) {
        const twinkle = 0.45 + 0.55 * Math.sin(elapsedSecs * 2.4 + p.phase + p.age);
        const [sx, sy] = designToScreen(vt, p.x, p.y);
        const r = Math.max(1.3, p.radius * vt.scale);
        ctx.globalAlpha = p.alpha * twinkle * phaseBoost;
        ctx.fillStyle = p.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point star core
        ctx.globalAlpha = Math.min(1, p.alpha * twinkle * 1.25 * phaseBoost);
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 1.6);
        ctx.lineTo(sx + r * 0.5, sy);
        ctx.lineTo(sx, sy + r * 1.6);
        ctx.lineTo(sx - r * 0.5, sy);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private paintHuddleSparkles(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    huddles: readonly HuddleSparkle[],
    uiScale: number
  ): void {
    for (const h of huddles) {
      const t = Math.max(0, Math.min(1, h.elapsed / Math.max(0.01, h.duration)));
      const fade = t < 0.15 ? t / 0.15 : t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const [fx, fy] = designToScreen(vt, h.from[0], h.from[1] - 24);
      const [tx, ty] = designToScreen(vt, h.to[0], h.to[1] - 24);
      const mx = (fx + tx) * 0.5;
      const my = (fy + ty) * 0.5 - 12 * vt.scale;

      ctx.save();
      ctx.globalAlpha = fade * 0.88;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(mx, my - 18 * vt.scale, tx, ty);
      ctx.setLineDash([4 * uiScale, 4 * uiScale]);
      ctx.lineWidth = 1.8 * uiScale;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.stroke();
      ctx.setLineDash([]);

      const ringR = (12 + Math.sin(h.elapsed * 6) * 2.5) * vt.scale;
      ctx.beginPath();
      ctx.ellipse(mx, my, ringR * 1.25, ringR * 0.75, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.fill();
      ctx.lineWidth = 1.6 * uiScale;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const ang = h.elapsed * 3.2 + (i * Math.PI) / 2;
        const sx = mx + Math.cos(ang) * ringR * 1.25;
        const sy = my + Math.sin(ang) * ringR * 0.75;
        const sr = 3.2 * uiScale;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.lineTo(sx + sr * 0.6, sy);
        ctx.lineTo(sx, sy + sr);
        ctx.lineTo(sx - sr * 0.6, sy);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#facc15';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private paintMilestoneBanner(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    bgW: number,
    banner: MilestoneBanner,
    label: string,
    uiScale: number
  ): void {
    const progress = 1 - banner.ttl / Math.max(0.01, banner.maxTtl);
    const alpha = progress < 0.12 ? progress / 0.12 : banner.ttl < 0.45 ? Math.max(0, banner.ttl / 0.45) : 1;
    if (alpha <= 0.02) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(11.5 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
    const pillW = Math.min(bgW - 24, Math.max(180 * uiScale, ctx.measureText(label).width + 28 * uiScale));
    const pillH = 28 * uiScale;
    const x = vt.originX + bgW * 0.5 - pillW * 0.5;
    const y = vt.originY + 12 * uiScale;

    drawRoundedRect(ctx, x, y, pillW, pillH, 999);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.stroke();

    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateTextToWidth(ctx, label, pillW - 18), x + pillW * 0.5, y + pillH * 0.5);
    ctx.restore();
  }

  private paintFlyingCourier(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    courier: FlyingCourier
  ): void {
    const t =
      courier.duration <= 1e-6 ? 1 : Math.max(0, Math.min(1, courier.elapsed / courier.duration));
    const oneMinusT = 1 - t;
    const xDesign =
      oneMinusT * oneMinusT * courier.from[0] +
      2 * oneMinusT * t * courier.control[0] +
      t * t * courier.to[0];
    const yDesign =
      oneMinusT * oneMinusT * courier.from[1] +
      2 * oneMinusT * t * courier.control[1] +
      t * t * courier.to[1];

    const txDesign =
      2 * oneMinusT * (courier.control[0] - courier.from[0]) +
      2 * t * (courier.to[0] - courier.control[0]);
    const tyDesign =
      2 * oneMinusT * (courier.control[1] - courier.from[1]) +
      2 * t * (courier.to[1] - courier.control[1]);

    const groundXDesign = courier.from[0] + (courier.to[0] - courier.from[0]) * t;
    const groundYDesign = courier.from[1] + (courier.to[1] - courier.from[1]) * t;
    const [gx, gy] = designToScreen(vt, groundXDesign, groundYDesign);
    const [x, y] = designToScreen(vt, xDesign, yDesign);
    const s = Math.max(0.55, vt.scale);

    ctx.save();
    // Dashed curved trail tail behind courier
    const trailStartT = Math.max(0, t - 0.36);
    if (t > trailStartT + 0.01) {
      ctx.beginPath();
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const st = trailStartT + ((t - trailStartT) * i) / steps;
        const omt = 1 - st;
        const pxD =
          omt * omt * courier.from[0] + 2 * omt * st * courier.control[0] + st * st * courier.to[0];
        const pyD =
          omt * omt * courier.from[1] + 2 * omt * st * courier.control[1] + st * st * courier.to[1];
        const [px, py] = designToScreen(vt, pxD, pyD);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.lineWidth = 1.6 * s;
      ctx.strokeStyle =
        courier.kind === 'paper_plane' ? 'rgba(125, 211, 252, 0.8)' : 'rgba(253, 224, 71, 0.8)';
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle ground drop shadow
    drawRoundedRect(ctx, gx - 8 * s, gy - 2.5 * s, 16 * s, 5 * s, 4 * s);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fill();

    // Rotated courier icon
    const angle = Math.atan2(tyDesign, txDesign);
    ctx.translate(x, y);

    if (courier.kind === 'paper_plane') {
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(13 * s, 0);
      ctx.lineTo(-9 * s, 7.5 * s);
      ctx.lineTo(-4.5 * s, 0);
      ctx.lineTo(-9 * s, -7.5 * s);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13 * s, 0);
      ctx.lineTo(-4.5 * s, 0);
      ctx.lineTo(-9 * s, 7.5 * s);
      ctx.closePath();
      ctx.fillStyle = '#bae6fd';
      ctx.fill();
    } else {
      const tilt = Math.max(-0.28, Math.min(0.28, angle * 0.25));
      ctx.rotate(tilt);
      const w = 18 * s;
      const h = 13 * s;
      drawRoundedRect(ctx, -w * 0.5, -h * 0.5, w, h, 2.2 * s);
      ctx.fillStyle = '#fef9c3';
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, -h * 0.38);
      ctx.lineTo(0, h * 0.1);
      ctx.lineTo(w * 0.45, -h * 0.38);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, h * 0.08, 2.1 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
    }

    ctx.restore();
  }

  private buildDeskMiniProp(
    status: BotActivityStatus,
    dx: number,
    dy: number,
    bossDesk: [number, number],
    phase: number,
    vt: ViewportTransform,
    deskScreen: [number, number],
    hasVisibleWorker: boolean,
    workerOffsetX: number,
    redactMode: boolean
  ): { glyph: string; bg: string; border: string; fg: string; screenX: number; screenY: number } | null {
    const placeLeft = hasVisibleWorker && workerOffsetX > 0;
    const xShift = (placeLeft ? -28 : 22) * vt.scale;
    switch (status.kind) {
      case 'Working':
        if (redactMode) return null;
        return {
          glyph: classifyToolGlyph(status.tool),
          bg: 'rgba(13, 46, 109, 0.92)',
          border: 'rgba(84, 165, 255, 0.9)',
          fg: '#e0f2fe',
          screenX: deskScreen[0] + xShift,
          screenY: deskScreen[1] - 36 * vt.scale,
        };
      case 'Idle':
        // The old floating coffee badge is decorative. The real coffee machine
        // and owner hand-off remain available; no idle status icon is needed.
        return null;
      case 'WaitingAnswer':
        return {
          glyph: '⏳',
          bg: 'rgba(128, 86, 14, 0.92)',
          border: 'rgba(250, 204, 21, 0.95)',
          fg: '#fef9c3',
          screenX: deskScreen[0] + xShift,
          screenY: deskScreen[1] - 36 * vt.scale,
        };
      case 'Paused':
        return {
          glyph: 'Zzz',
          bg: 'rgba(50, 62, 82, 0.9)',
          border: 'rgba(100, 128, 173, 0.8)',
          fg: '#dbeafe',
          screenX: deskScreen[0] + (placeLeft ? -28 : 18) * vt.scale,
          screenY: deskScreen[1] - 46 * vt.scale,
        };
      case 'NeedsOwner': {
        const vx = bossDesk[0] - dx;
        const vy = bossDesk[1] - dy;
        const len = Math.max(1, Math.hypot(vx, vy));
        const dirX = (vx / len) * 26;
        const dirY = (vy / len) * 16 - 44 + Math.sin(phase * 7) * 4;
        const [wx, wy] = designToScreen(vt, dx + dirX, dy + dirY);
        return {
          glyph: '👋',
          bg: 'rgba(249, 198, 6, 0.96)',
          border: 'rgba(145, 81, 8, 0.95)',
          fg: '#451a03',
          screenX: wx - 10,
          screenY: wy - 10,
        };
      }
      case 'Blocked':
        return {
          glyph: '🔒',
          bg: 'rgba(174, 73, 9, 0.94)',
          border: 'rgba(251, 146, 60, 0.95)',
          fg: '#ffffff',
          screenX: deskScreen[0] + xShift,
          screenY: deskScreen[1] - 40 * vt.scale,
        };
      case 'Error':
        return {
          glyph: '✕',
          bg: 'rgba(175, 19, 19, 0.94)',
          border: 'rgba(248, 113, 113, 0.95)',
          fg: '#ffffff',
          screenX: deskScreen[0] + xShift,
          screenY: deskScreen[1] - 40 * vt.scale,
        };
    }
  }

  private paintStudioCrewStickers(
    ctx:CanvasRenderingContext2D, effects:ReturnType<typeof studioCrewEffects>, helpers:ReadonlyMap<string,Rect>,
    screens:readonly Rect[], obstacles:Rect[],
    assistants:Readonly<ReturnType<MotionDirector['studioAssistants']['actors']>>, filter:ReadonlySet<string>|null,
    left:number, top:number, right:number, bottom:number, scale:number, night:boolean,
  ):void {
    const byId=new Map(assistants.map(a=>[a.id,a]));
    const occupied=[...screens,...helpers.values(),...obstacles];
    for (const effect of effects) {
      const a=byId.get(effect.id), b=helpers.get(effect.id);
      if (!effect.sticker || effect.alpha<=0 || !a || !b || filter && !filter.has(a.parentBotId)) continue;
      const [x,y,w]=b;
      const cx=x+w/2;
      ctx.save();
      const fontPx=Math.max(8,Math.round(9*scale));
      ctx.font=`650 ${fontPx}px ${CANVAS_FONT_FAMILY}`;
      const options=[effect.chatter,undefined];
      let found:{rect:Rect;text?:string}|undefined;
      for(const text of options) {
        const ww=text ? ctx.measureText(text).width+7*scale : 14*scale, hh=Math.max(11,13*scale);
        for(const [dx,dy] of [[0,-8.5],[12,-9],[-12,-9],[0,-17],[25,-4],[-25,-4],[27,-17],[-27,-17]]) {
          const r:Rect=[cx+dx*scale-ww/2,y+dy*scale-hh/2,ww,hh];
          if(r[0]<left+2 || r[1]<top+2 || r[0]+ww>right-2 || r[1]+hh>bottom-2 ||
              occupied.some(o=>rectOverlapArea(o,r)>.03)) continue;
          found={rect:r,text};break;
        }
        if(found) break;
      }
      if(found) {
        const [sx,sy,ww,hh]=found.rect, cxx=sx+ww/2, cy=sy+hh/2;
        ctx.globalAlpha*=effect.alpha*.9*a.alpha;
        drawRoundedRect(ctx,sx,sy,ww,hh,Math.min(5*scale,hh/2));
        ctx.fillStyle=effect.sticker==='check'?'#244538':effect.sticker==='warning'?'#694431':'#302d36';
        ctx.fill();
        ctx.strokeStyle=effect.sticker==='check'?'#97c79a':night?'#e0b97e':'#a98e6d';
        ctx.lineWidth=night ? 1 : .75; ctx.stroke();
        if(found.text) {
          ctx.fillStyle='#f7e5ce';
          ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(found.text,cxx,cy+.25);
        } else this.paintCrewGlyph(ctx,effect.sticker,cxx,cy,scale);
        obstacles.push(found.rect);occupied.push(found.rect);
      }
      ctx.restore();
    }
  }

  private paintCrewGlyph(ctx:CanvasRenderingContext2D, glyph:CrewSticker,x:number,y:number,scale:number):void {
    ctx.save();
    ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.5;
    ctx.strokeStyle=glyph==='check'?'#b5eed1':'#f5d7a6';
    ctx.fillStyle=glyph==='heart'?'#f0a3ad':'#f5d7a6';
    ctx.beginPath();
    if(glyph==='typing'||glyph==='wait'){
      for(const p of [-3.1,0,3.1]){ctx.moveTo(p+.75,.3);ctx.arc(p,.3,.75,0,Math.PI*2);}
      ctx.fill();
    } else if(glyph==='check'){
      ctx.moveTo(-3,.0);ctx.lineTo(-.7,2.1);ctx.lineTo(3.8,-2.4);ctx.stroke();
    } else if(glyph==='sparkle'){
      ctx.moveTo(0,-4);ctx.lineTo(1.05,-1);ctx.lineTo(4,0);ctx.lineTo(1,1);
      ctx.lineTo(0,4);ctx.lineTo(-1,1);ctx.lineTo(-4,0);ctx.lineTo(-1,-1);ctx.closePath();ctx.fill();
    } else if(glyph==='heart'){
      ctx.moveTo(0,3.6);ctx.bezierCurveTo(-9,-2.3,-2.9,-6.1,0,-2.2);
      ctx.bezierCurveTo(2.9,-6.1,9,-2.3,0,3.6);ctx.fill();
    } else if(glyph==='think'){
      ctx.arc(-.7,-1,2.2,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(2.3,2.8,.8,0,Math.PI*2);ctx.fill();
    } else {
      ctx.moveTo(0,-3.3);ctx.lineTo(0,.9);ctx.stroke();
      ctx.beginPath();ctx.arc(0,3.2,.65,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }

  private paintLandmark(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    dx: number,
    dy: number,
    label: string,
    bg: string,
    uiScale: number,
    bgLeft: number,
    bgTop: number,
    bgRight: number,
    bgBottom: number
  ): Rect {
    const [ptX, ptY] = designToScreen(vt, dx, dy);
    ctx.font = `700 ${Math.max(9,Math.round(9.5 * uiScale))}px ${CANVAS_FONT_FAMILY}`;
    const estW = ctx.measureText(label).width + 10 * uiScale;
    const estH = Math.max(14, 17 * uiScale);
    const left = Math.max(bgLeft + 4, Math.min(bgRight - estW - 4, ptX - estW / 2));
    const top = Math.max(bgTop + 4, Math.min(bgBottom - estH - 4, ptY));

    drawRoundedRect(ctx, left, top, estW, estH, 7 * uiScale);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, left + estW * 0.5, top + estH * 0.5);
    return [left, top, estW, estH];
  }

  private paintCarryProp(
    ctx: CanvasRenderingContext2D,
    prop: CarryProp,
    cx: number,
    cy: number,
    scale: number
  ): void {
    const s = Math.max(0.5, scale);
    ctx.save();
    if (prop === 'YellowEnvelope') {
      const w = 18 * s;
      const h = 13 * s;
      drawRoundedRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.45, cy - h * 0.35);
      ctx.lineTo(cx, cy + h * 0.1);
      ctx.lineTo(cx + w * 0.45, cy - h * 0.35);
      ctx.strokeStyle = '#854d0e';
      ctx.stroke();
    } else if (prop === 'ReportBox') {
      const w = 16 * s;
      const h = 15 * s;
      drawRoundedRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 2.5);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(cx - w * 0.42, cy - 1.5 * s, w * 0.84, 3 * s);
    } else if (prop === 'GreenRibbonBox') {
      const w = 17 * s;
      const h = 16 * s;
      drawRoundedRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 3);
      ctx.fillStyle = '#86efac';
      ctx.fill();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(cx - 1.5 * s, cy - h * 0.5, 3 * s, h);
      ctx.fillRect(cx - w * 0.5, cy - 1.5 * s, w, 3 * s);
    } else if (prop === 'RedXDoc') {
      const w = 14 * s;
      const h = 17 * s;
      drawRoundedRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 2);
      ctx.fillStyle = '#fef2f2';
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 3.5 * s, cy - 3.5 * s);
      ctx.lineTo(cx + 3.5 * s, cy + 3.5 * s);
      ctx.moveTo(cx + 3.5 * s, cy - 3.5 * s);
      ctx.lineTo(cx - 3.5 * s, cy + 3.5 * s);
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (prop === 'QuestionMark') {
      const r = 15 * s;
      drawRoundedRect(ctx, cx - r * 0.5, cy - r * 0.5, r, r, r * 0.5);
      ctx.fillStyle = '#dbeafe';
      ctx.fill();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const w = 14 * s;
      const h = 16 * s;
      drawRoundedRect(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintFlyingProp(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    fp: FlyingProp
  ): void {
    const t = fp.duration <= 1e-6 ? 1 : Math.max(0, Math.min(1, fp.elapsed / fp.duration));
    const gx = fp.start[0] + (fp.end[0] - fp.start[0]) * t;
    const gy = fp.start[1] + (fp.end[1] - fp.start[1]) * t;
    const lift = fp.arcHeight * 4 * t * (1 - t);
    const [groundX, groundY] = designToScreen(vt, gx, gy);
    const [x, y] = designToScreen(vt, gx, gy - lift);
    const s = Math.max(0.5, vt.scale);

    ctx.save();
    drawRoundedRect(ctx, groundX - 9 * s, groundY - 3 * s, 18 * s, 6 * s, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fill();

    if (fp.kind.kind === 'PaperAirplane') {
      const dx = fp.end[0] - fp.start[0];
      const dy = fp.end[1] - fp.start[1] - fp.arcHeight * 4 * (1 - 2 * t);
      const len = Math.max(0.001, Math.hypot(dx, dy));
      const fwdX = dx / len;
      const fwdY = dy / len;
      const perpX = -fwdY;
      const perpY = fwdX;
      ctx.beginPath();
      ctx.moveTo(x + fwdX * 13 * s, y + fwdY * 13 * s);
      ctx.lineTo(x - fwdX * 9 * s + perpX * 7.5 * s, y - fwdY * 9 * s + perpY * 7.5 * s);
      ctx.lineTo(x - fwdX * 4 * s, y - fwdY * 4 * s);
      ctx.lineTo(x - fwdX * 9 * s - perpX * 7.5 * s, y - fwdY * 9 * s - perpY * 7.5 * s);
      ctx.closePath();
      ctx.fillStyle = fp.kind.isFloodReplacement ? '#bae6fd' : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (fp.kind.kind === 'BossStamp') {
      const w = 22 * s;
      const h = 16 * s;
      drawRoundedRect(ctx, x - w * 0.5, y - h * 0.5, w, h, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2;
      ctx.stroke();
      const seal = 8 * s;
      drawRoundedRect(ctx, x - seal * 0.5, y - seal * 0.5, seal, seal, seal * 0.5);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const w = 16 * s;
      const h = 19 * s;
      const border = fp.kind.success ? '#16a34a' : '#dc2626';
      drawRoundedRect(ctx, x - w * 0.5, y - h * 0.5, w, h, 2.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      if (fp.kind.success) {
        ctx.moveTo(x - 4 * s, y);
        ctx.lineTo(x - 1 * s, y + 3.5 * s);
        ctx.lineTo(x + 4.5 * s, y - 4 * s);
      } else {
        ctx.moveTo(x - 3.5 * s, y - 3.5 * s);
        ctx.lineTo(x + 3.5 * s, y + 3.5 * s);
        ctx.moveTo(x + 3.5 * s, y - 3.5 * s);
        ctx.lineTo(x - 3.5 * s, y + 3.5 * s);
      }
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintParticle(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    p: Particle
  ): void {
    const alpha = Math.max(0, Math.min(1, 1 - p.age / Math.max(0.01, p.ttl)));
    if (alpha <= 0.02) return;
    const [x, y] = designToScreen(vt, p.x, p.y);
    const sz = p.size * Math.max(0.6, vt.scale);

    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'GreenCheckConfetti' || p.kind === 'GrayArchive' || p.kind === 'MilestoneConfetti') {
      ctx.fillStyle = p.colorHex;
      if (p.kind === 'MilestoneConfetti') {
        ctx.translate(x, y);
        ctx.rotate(p.age * 7 + p.vx * 0.05);
        ctx.fillRect(-sz * 0.55, -sz * 0.35, sz * 1.1, sz * 0.7);
      } else {
        ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz * 0.8);
      }
    } else if (p.kind === 'Sparkle') {
      ctx.beginPath();
      ctx.moveTo(x, y - sz);
      ctx.lineTo(x + sz * 0.55, y);
      ctx.lineTo(x, y + sz);
      ctx.lineTo(x - sz * 0.55, y);
      ctx.closePath();
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else if (p.kind === 'SweatDrop') {
      drawRoundedRect(ctx, x - sz * 0.4, y - sz * 0.6, sz * 0.8, sz * 1.2, sz * 0.5);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
    } else {
      drawRoundedRect(ctx, x - sz * 0.55, y - sz * 0.35, sz * 1.1, sz * 0.9, 2);
      ctx.fillStyle = p.colorHex;
      ctx.fill();
      ctx.beginPath();
      const shift = p.kind === 'LockOpen' ? -sz * 0.25 : 0;
      ctx.moveTo(x - sz * 0.3, y - sz * 0.35);
      ctx.lineTo(x - sz * 0.3, y - sz * 0.8 + shift);
      ctx.lineTo(x + sz * 0.3, y - sz * 0.8 + shift);
      if (p.kind === 'LockOrange') {
        ctx.lineTo(x + sz * 0.3, y - sz * 0.35);
      }
      ctx.strokeStyle = p.colorHex;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintCollabNetworkOverlay(
    ctx: CanvasRenderingContext2D,
    vt: ViewportTransform,
    edges: readonly CollabEdge[],
    layout: MotionDirector['layout'],
    motion: MotionDirector,
    elapsedSecs: number,
    uiScale: number,
    filterSet: ReadonlySet<string> | null
  ): void {
    const resolveNodeDesignPos = (node: CollabEdge['from']): [number, number] | null => {
      if (node.kind === 'bot') {
        const d = layout.botDesks.get(node.botId);
        if (!d) return null;
        const p = this.lastInput?.officeLife?.frame?.bots.get(node.botId) ?? motion.actorPose(`bot:${node.botId}`, [d.x, d.y]);
        return [p.footX, p.footY - 22];
      }
      if (node.kind === 'worker') {
        const w = layout.workerSeats.get(node.dispatchId);
        if (!w) return null;
        const p = motion.actorPose(`worker:${node.dispatchId}`, [w.x, w.y]);
        return [p.footX, p.footY - 16];
      }
      return [layout.automationBoard[0], layout.automationBoard[1] - 12];
    };

    const nodeMatchesFilter = (node: CollabEdge['from']): boolean => {
      if (!filterSet) return true;
      if (node.kind === 'bot') return filterSet.has(node.botId);
      if (node.kind === 'worker') {
        const w = layout.workerSeats.get(node.dispatchId);
        return w ? filterSet.has(w.parentBotId) : false;
      }
      return false;
    };

    const topPillLimit = 5;
    let renderedCount = 0;

    edges.forEach((edge, idx) => {
      const fromD = resolveNodeDesignPos(edge.from);
      const toD = resolveNodeDesignPos(edge.to);
      if (!fromD || !toD) return;
      const [fx, fy] = designToScreen(vt, fromD[0], fromD[1]);
      const [tx, ty] = designToScreen(vt, toD[0], toD[1]);
      const dist = Math.hypot(tx - fx, ty - fy);
      if (dist < 4) return;

      const midX = (fx + tx) * 0.5;
      const midY = (fy + ty) * 0.5;
      const nx = -(ty - fy) / dist;
      const ny = (tx - fx) / dist;
      const bendSign = idx % 2 === 0 ? 1 : -1;
      const bend = Math.min(48 * vt.scale, Math.max(14 * vt.scale, dist * 0.18)) * bendSign;
      const cx = midX + nx * bend;
      const cy = midY + ny * bend;

      const edgeMatched = !filterSet || nodeMatchesFilter(edge.from) || nodeMatchesFilter(edge.to);
      const alphaScale = edgeMatched ? 1 : 0.22;

      const strokeCol =
        edge.kind === 'bot_bot'
          ? `rgba(56, 189, 248, ${0.65 * alphaScale})`
          : edge.kind === 'bot_worker'
            ? `rgba(45, 212, 191, ${0.68 * alphaScale})`
            : `rgba(192, 132, 252, ${0.62 * alphaScale})`;
      const dotCol =
        edge.kind === 'bot_bot'
          ? '#e0f2fe'
          : edge.kind === 'bot_worker'
            ? '#ccfbf1'
            : '#f3e8ff';
      const lineW = Math.min(4.8, 1.35 + Math.log2(edge.weight + 1) * 0.95) * Math.max(0.75, uiScale);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.lineWidth = lineW * 2.2;
      ctx.strokeStyle = strokeCol;
      ctx.globalAlpha = 0.22 * alphaScale;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.lineWidth = lineW;
      ctx.strokeStyle = strokeCol;
      ctx.globalAlpha = 1;
      ctx.stroke();

      // Animated flow dot along active edge
      if (edge.active) {
        const t = (elapsedSecs * 0.45 + idx * 0.23) % 1;
        const omt = 1 - t;
        const dx = omt * omt * fx + 2 * omt * t * cx + t * t * tx;
        const dy = omt * omt * fy + 2 * omt * t * cy + t * t * ty;
        ctx.beginPath();
        ctx.arc(dx, dy, Math.max(2.2, lineW * 1.15), 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.globalAlpha = alphaScale;
        ctx.fill();
      }

      // Unobtrusive anonymized count pill on top-N strongest edges
      if (renderedCount < topPillLimit && edgeMatched) {
        renderedCount += 1;
        const px = 0.25 * fx + 0.5 * cx + 0.25 * tx;
        const py = 0.25 * fy + 0.5 * cy + 0.25 * ty;
        const pillText = `×${edge.weight}`;
        ctx.font = `700 ${Math.round(8.5 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
        const pw = Math.max(20 * uiScale, ctx.measureText(pillText).width + 8 * uiScale);
        const ph = 14 * uiScale;
        drawRoundedRect(ctx, px - pw * 0.5, py - ph * 0.5, pw, ph, 5 * uiScale);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pillText, px, py);
      }

      ctx.restore();
    });
  }

  private paintOwnerAvatar(
    ctx: CanvasRenderingContext2D,
    fx: number,
    fy: number,
    scale: number,
    facing: Facing,
    ownerTag: string,
    uiScale: number,
    turn=0,
    light=1,
    exerciseBody=false,
    holiday?: HolidayTheme,
  ): void {
    const s = Math.max(0.55, scale);
    const dir = facing === 'Left' ? -1 : facing==='Right'?1:0;
    ctx.save();
    ctx.save();
    if(light!==1)ctx.globalAlpha*=Math.min(1,light);
    if(turn){ctx.translate(fx,fy);ctx.rotate(turn);ctx.translate(-fx,-fy);}
    // Crisp pixel-style Owner Avatar (navy coat, warm face, headset/crown badge)
    if(exerciseBody){ctx.beginPath();ctx.rect(fx-14*s,fy-68*s,28*s,58*s);ctx.clip();}
    // Legs / shoes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(fx - 8 * s, fy - 12 * s, 6 * s, 10 * s);
    ctx.fillRect(fx + 2 * s, fy - 12 * s, 6 * s, 10 * s);
    // Coat / torso
    drawRoundedRect(ctx, fx - 12 * s, fy - 33 * s, 24 * s, 22 * s, 5 * s);
    ctx.fillStyle = holiday?.primary ?? '#0f172a';
    ctx.fill();
    ctx.strokeStyle = holiday?.secondary ?? '#38bdf8';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    // Tie / collar accent
    ctx.fillStyle = facing==='Up' ? holiday?.primary ?? '#0f172a' : holiday?.light ?? '#facc15';
    ctx.fillRect(fx - 2 * s, fy - 31 * s, 4 * s, 11 * s);
    if (holiday) {
      ctx.fillStyle = holiday.dark;
      ctx.fillRect(fx-12*s, fy-20*s, 24*s, 4*s);
      ctx.fillStyle = holiday.light;
      ctx.fillRect(fx-9*s, fy-14*s, 18*s, 3*s);
      if (facing !== 'Up') {
        ctx.fillStyle = holiday.accent;
        ctx.fillRect(fx-3*s, fy-21*s, 6*s, 6*s);
        ctx.fillStyle = holiday.dark;
        ctx.fillRect(fx-s, fy-19*s, 2*s, 2*s);
      }
    }
    // Head
    drawRoundedRect(ctx, fx - 11 * s, fy - 53 * s, 22 * s, 20 * s, 7 * s);
    ctx.fillStyle = facing==='Up'?'#334155':'#fde68a';
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    // Hair
    drawRoundedRect(ctx, fx - 11 * s, fy - 55 * s, 22 * s, 8 * s, 4 * s);
    ctx.fillStyle = '#334155';
    ctx.fill();
    // Eyes (shifted slightly toward facing direction)
    ctx.fillStyle = facing==='Up'?'#334155':'#0f172a';
    ctx.fillRect(fx + (dir * 2 - 4) * s, fy - 44 * s, 2.5 * s, 3.2 * s);
    ctx.fillRect(fx + (dir * 2 + 2) * s, fy - 44 * s, 2.5 * s, 3.2 * s);
    if (holiday) {
      paintOwnerOutfit(ctx, holiday, fx, fy, s, false);
    } else {
      // Golden crown accent on top
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(fx - 7 * s, fy - 55 * s);
      ctx.lineTo(fx - 7 * s, fy - 63 * s);
      ctx.lineTo(fx - 3 * s, fy - 59 * s);
      ctx.lineTo(fx, fy - 65 * s);
      ctx.lineTo(fx + 3 * s, fy - 59 * s);
      ctx.lineTo(fx + 7 * s, fy - 63 * s);
      ctx.lineTo(fx + 7 * s, fy - 55 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1 * s;
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    if(!exerciseBody)this.paintOwnerTag(ctx,fx,fy-82*s,ownerTag,uiScale);
  }

  private paintOwnerTag(ctx:CanvasRenderingContext2D,fx:number,tagY:number,ownerTag:string,uiScale:number):void {
    ctx.save();
    // YOU / 나 micro-tag
    ctx.font = `700 ${Math.round(9.5 * uiScale)}px ${CANVAS_FONT_FAMILY}`;
    const tagW = Math.max(28 * uiScale, ctx.measureText(ownerTag).width + 10 * uiScale);
    const tagH = 15 * uiScale;
    const tagX = fx - tagW * 0.5;
    drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 6 * uiScale);
    ctx.fillStyle = 'rgba(202, 138, 4, 0.96)';
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ownerTag, fx, tagY + tagH * 0.52);
    ctx.restore();
  }

  dispose(): void {
    this.qqStatusHelp?.dispose();
    if(this.privateSpeechTimer!==null)clearTimeout(this.privateSpeechTimer);
    this.privateBotSpeech=null;this.privateSpeechTimer=null;
    this.destroyed = true;
    this.discardArtifactMedia();this.artifactPainter.clear();
    this.guestWalk.clear();clearGuestAvatars(this.guestWalk);
    this.ownerVisitor.clear();
    this.scheduleGuestExpiry(undefined,Date.now());
    this.recovery.stop();
    this.watchBackdrop(true);
    this.canvas.removeEventListener('contextlost',this.handleContextLoss);
    this.canvas.removeEventListener('contextrestored',this.handleContextRestore);
    this.cancelChristmas();this.cancelPhotoStudio();this.cancelQqExpiry();this.albumPainter.clear();
    this.abortGesture();
    this.canvas.style.touchAction = this.previousTouchAction;
    this.canvas.removeEventListener('lostpointercapture', this.handlePointerCancel);
    this.cancelScreenWake();
    this.petalWeather.dispose();
    this.reduceStudioMotion?.removeEventListener?.('change',this.handleScreenMotionPreference);
    if(this.studioCrewFocusTimer!==null)clearTimeout(this.studioCrewFocusTimer);
    this.frameClock.dispose();
    this.resizeObserver?.disconnect();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', this.handleWindowResize);
      window.removeEventListener('focus', this.handleWindowResize);
      window.removeEventListener('blur', this.handleBlur);
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.canvas.removeEventListener('click', this.handleClick);
    this.canvas.removeEventListener('dblclick', this.handleDoubleClick);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.cancelCharacterRecovery();this.cancelCharacterPaint();
    this.imageCache.clear();
    this.failedImagePaths.clear();
    this.characterImageFailures.clear();
    this.bgCacheCanvas = null;
    this.bgCacheCtx = null;
    this.bgCacheKey = '';
    this.desktopCache = null;
  }
}
