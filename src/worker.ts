import {StudioPhotoAlbum} from './studio-photo-album-reader.ts';
import {studioAlbumMarker,privateStudioAlbumFrame} from '../shared/studio-photo-album.ts';
import {formatOwnerStateAnswer,formatOwnerMoveAnswer} from '../shared/owner-virtual-action.ts';
import {readDisplayInventory,type DisplayInventory} from '../shared/display-inventory.ts';
import {recentOwnerReceipts} from './owner-receipts.ts';
import {LiveTransferWindow} from '../shared/live-transfers.ts';
import {OwnerVisits} from '../shared/owner-visit.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {PHOTO_MEDIA_STORE,applyPhotoMedia,publicPhotoMedia,readPhotoMedia,readPhotoMediaCommand,photoMediaCommandAllowed,visibleStudioSetting} from '../shared/photo-media.ts';
import {CAPTURE_OFFICE_LAYOUT_STORE,readCaptureOfficeLayout,sameCaptureOfficeLayout,captureLayoutUpdateAllowed,captureLayoutToken,type CaptureOfficeLayout} from '../shared/capture-office-layout.ts';
import {CAPTURE_RESOLUTION_STORE,DEFAULT_CAPTURE_RESOLUTION,readCaptureResolution,type CaptureResolution} from '../shared/capture-resolution.ts';
import {MOVIE_POSTER_STORE,readMoviePosterStore,moviePosterDisplay,readMoviePosterCommand,applyMoviePosterCommand} from '../shared/movie-poster-store.ts';
import {type OfficePhotoFrame,safeOfficePhotoFrame} from '../shared/office-photo-visits.ts';
import {DEFAULT_PHOTO_LAYOUT} from '../shared/photo-layout-contract.ts';
import {idleForOfficeBreak,officeWorkItemOwners} from '../shared/office-breaks.ts';
import {officeThemeWithLayout,photoOfficeFloorPlan,withInventoryFloor,type PhotoOfficeFloorPlan} from '../shared/office-floor-plan.ts';
import {DeliveryPreviewBridge} from './delivery-preview-bridge.ts';
import {safeMovieBoardPlacements,type MovieBoardPlacements} from '../shared/movie-billboards.ts';
import {exactVersionBoard,officePropClear,STATIC_OFFICE_PROPS} from '../shared/office-prop-placement.ts';
import {loadVersionBoardPackage} from './version-board-package.ts';
import type {VersionBoardDisplay} from '../shared/version-board.ts';
import {AdvisorLiveController} from './advisor-live-controller.ts';
import {AnonymousOfficeHelpers} from '../shared/live-office-helpers.ts';
import {publicQqMusic} from '../shared/qq-music.ts';
import {safeLocalReaction} from '../shared/local-reaction-policy.ts';
import {LocalReactionChannel,readLocalReactionCommand,type LocalReactionArmBlock} from './local-reaction-channel.ts';
import {createHash,randomUUID} from 'node:crypto';
import {AutoRoomVoiceService,autoSilent,readAutoVoiceCommand} from './auto-owner-voice-service.ts';
import {autoVoiceLine,type AutoVoiceKind} from '../shared/auto-owner-voice.ts';
import {NativeOwnerVoicePlayer} from './native-owner-voice.ts';
import {DefaultOwnerVoiceConsent} from './auto-owner-voice-default.ts';
import {DefaultPublicGuestDisplay} from './default-public-guests.ts';
import {DefaultLiveRoomConsent} from './default-live-room.ts';
import {RoomOwnerVoiceService,readOwnerVoiceCommand,type OwnerVoiceKind} from './room-owner-voice-service.ts';
import {LOCAL_REACTION_LINES} from '../shared/i18n-local-reactions.ts';
import {OWNER_VOICE_COPY} from '../shared/i18n-owner-voice.ts';
import {TokenUsageBridge} from './token-usage-bridge.ts';
import {TOKEN_BOARD_DEFAULT,TOKEN_BOARD_STORE,exactTokenBoard,tokenBoardPoint,type TokenBoardDisplay} from '../shared/token-board.ts';
import {ConfiguredLocalServices} from './configured-local-services.ts';
import {LiveOwnerChannel} from '../shared/live-owner-pose.ts';
import {DEFAULT_OWNER_SOFA_SETTING,nextOwnerSofaSetting,readOwnerSofaSetting} from '../shared/owner-sofa-rest.ts';
import {approvedLivePreset} from '../shared/i18n-live-office.ts';
import {fileURLToPath} from 'node:url';
import {safeVisualCommand} from '../shared/live-visual-contract.ts';
import {LiveOutputServer,type CaptureOutputStatus,type CaptureStartResult} from './live-output-server.ts';
import {CaptureKeyStore,importedCaptureKey} from './live-capture-key.ts';
import {CAPTURE_HEIGHT,CAPTURE_WIDTH,type CaptureCue} from '../shared/live-output-state.ts';
import {liveOfficeCoworkerIds,projectOfficeForLive} from '../shared/live-office-model.ts';
import {BotDeliverableStore,defaultDeliveryRoots,type DeliverableAccess,type LocalBotIdentity} from './bot-deliverables.ts';
import { localOwnerHistory, ownerContacts } from './owner-contacts.ts';
import { DESK_KEEPSAKE_STORAGE_KEY, awardDeskKeepsakes, sanitizeDeskKeepsakes, visibleDeskKeepsakes, type DeskKeepsake } from './desk-keepsakes.ts';
import type { JsonValue, OrcaWorkerApi } from 'orca/worker';
import {
  applyRaidOutcomeToStats,
  createEmptyBossRaidStats,
  sanitizeBossRaidStats,
  validateRecordRaidOutcomeInput,
} from '../shared/boss-raid.ts';
import {
  applyRpgActionToStore,
  applyWorldEventsToRpgStore,
  buildRpgProfilesForSnapshot,
  createEmptyBotRpgStore,
  equipDeskPropInStore,
  sanitizeBotRpgStore,
} from '../shared/bot-rpg.ts';
import {
  MAX_CREATOR_AVATARS,
  MAX_STORED_CREATOR_BYTES,
  createEmptyCreatorAssetsState,
  parseAndValidateCreatorPack,
  sanitizeCreatorAssetsState,
  sanitizePackName,
  utf8JsonBytes,
  validateCustomAssetDataUrl,
} from '../shared/creator-studio.ts';
import {
  effectiveLocale,
  localizeBotErrorMessage,
  normalizeLanguageSetting,
  tStrings,
} from '../shared/i18n.ts';
import {
  DEFAULT_STUCK_THRESHOLD_MIN,
  StuckWatchdogTracker,
  clampStuckThresholdMin,
  stuckAlertsSignature,
} from '../shared/watchdog.ts';
import { DesktopNotificationManager } from './desktop-notify.ts';
import {
  diffSnapshots,
  extractWorkerSeq,
  formatEventSummaries,
  redactWorldEvent,
  resolveHandle,
} from './events.ts';
import {
  type GitExecRunner,
  GitHistoryError,
  GitRepoRegistry,
  type LocalRepoCandidate,
  redactGitRepoSummaries,
  redactGitTheaterReel,
  summarizeGitFailure,
  validateGetGitHistoryReelInput,
} from './git-history.ts';
import {
  type CliEnvelope,
  MAX_ITEM_NUMBER,
  OrcaCli,
  OrcaCliError,
  type OrcaClient,
  normalizeAgentSessionId,
  normalizeChatId,
  normalizeDeliveryFailureCode,
  openBotChat,
  replyNeedsOwnerItem,
  sendQuickBotMessage,
  validateQuickMessageBody,
} from './orca-cli.ts';
import { PollerSession } from './poller.ts';
import './protocol.ts';
import { redactLabel, scrubAll } from './redact.ts';
import { TimelineBuffer, scrubFullSnapshot } from './timeline.ts';
import {
  type ActorRef,
  type AtmosphereMode,
  type BossRaidMode,
  type BossRaidStats,
  type BotItemState,
  type BotRpgStore,
  type BotState,
  type BotWorldStatePayload,
  type CharacterId,
  type CreatorAssetsState,
  DEFAULT_ALLOW_QUICK_SEND,
  type FocusTerminalResponse,
  type ItemReplyResponse,
  type LanguageSetting,
  MAX_BOT_APPEARANCES,
  type OpenWorkspaceResponse,
  type QuickSendResponse,
  type SafeDeliveryFailureCode,
  type SoundMode,
  type StuckAlert,
  type ThemeId,
  type UiLocale,
  type ViewMode,
  type WeatherMode,
  type WorkerState,
  type WorldEventRecord,
  type WorldSnapshot,
  botStatusLabel,
  createEmptySnapshot,
  isPoolCharacterId,
  isSafeKey,
  isValidAtmosphereMode,
  isValidBossRaidMode,
  isValidDeskPropId,
  isValidLanguageSetting,
  isValidRpgXpAction,
  isValidSoundMode,
  isValidThemeId,
  isValidViewMode,
  isValidWeatherMode,
  isWorkerActive,
  isWorkerVisibleOnStage,
  stripDangerousKeys,
  toPlainSafeRecord,
} from './types.ts';
import {
  type WeeklyTrendStore,
  getLastSevenDaysTrend,
  hydrateWeeklyTrendStore,
  mergeWeeklyTrendStore,
} from './weekly-trend.ts';

const STORAGE_PREFS_KEY = 'botWorld.prefs';
const OWNER_SOFA_STORAGE_KEY='botWorld.ownerSofaRest.v1';
const STORAGE_TIMELINE_KEY = 'botWorld.timeline';
const STORAGE_WEEKLY_TREND_KEY = 'botWorld.weeklyTrend';
const STORAGE_RPG_KEY = 'botWorld.rpg.v1';
const STORAGE_CREATOR_KEY = 'botWorld.creator.v1';
const STORAGE_RAID_KEY = 'botWorld.raid.v1';
export const MAX_IPC_PAYLOAD_BYTES = 220 * 1024;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const LOCALE_TAG_RE = /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{1,8}){0,6}$/;
const utf8Encoder = new TextEncoder();

// Orca validates the structured-clone result as strict JSON before delivering
// it to the editor. Optional own properties with undefined fail that check.
// Use the same wire representation as the byte budget, after privacy filtering.
function panelJson<T>(payload:T):T {
  return JSON.parse(JSON.stringify(payload));
}

function utf8ByteLength(value: unknown): number {
  return utf8Encoder.encode(JSON.stringify(value)).byteLength;
}

function truncateUiText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  return `${chars.slice(0, maxChars).join('')}…`;
}

function redactSafeHandle(actor: ActorRef, locale: UiLocale = 'en'): string {
  switch (actor.kind) {
    case 'Bot':
      return actor.botId;
    case 'Worker':
      return `dispatch:${actor.dispatchId}`;
    case 'BossDesk':
      return 'orca:items';
    case 'AutomationBoard':
      return 'orca:automations';
    case 'OfficeDoor':
      return 'orca:door';
    case 'Unknown':
    default:
      return tStrings(locale).privateLabel;
  }
}

type StoredPrefs = {
  activeTheme: ThemeId;
  atmosphereMode: AtmosphereMode;
  weatherMode: WeatherMode;
  soundMode: SoundMode;
  viewMode: ViewMode;
  redactMode: boolean;
  botAppearances: Record<string, CharacterId>;
  languageSetting: LanguageSetting;
  hasThemeOverride: boolean;
  hasAtmosphereOverride: boolean;
  hasWeatherOverride: boolean;
  hasViewModeOverride: boolean;
  hasRedactOverride: boolean;
  hasLanguageOverride: boolean;
};

export type QuickSendFn = (sessionId: string, message: string) => Promise<CliEnvelope<unknown>>;
export type ItemReplyFn = (
  sessionId: string,
  itemNumber: number,
  answerText: string
) => Promise<CliEnvelope<unknown>>;
export type OpenBotChatFn = (chatId: string, botName: string) => Promise<CliEnvelope<unknown>>;
export const QUICK_SEND_COOLDOWN_MS = 2_000;
const CHAT_UNAVAILABLE: FocusTerminalResponse = { ok: true, focused: false, reason: 'chat_unavailable' };

const STALE_TERMINAL_ERROR_RE = /no live terminal has this id|terminal_handle_stale|terminal_gone|terminal_not_found|terminal_exited/i;
const SESSION_TARGET_PREFIXES = ['orca_session_id:', 'chat:'] as const;
const STRUCTURED_SESSION_PREFIX = 'structworker_';

function isStaleTerminalTargetError(message: string): boolean {
  return STALE_TERMINAL_ERROR_RE.test(message);
}

function isSessionLikeTargetId(targetId: string): boolean {
  return SESSION_TARGET_PREFIXES.some((prefix) => targetId.startsWith(prefix));
}

/** `structworker_…` is a structured-chat worker: a chat session that has no terminal at all. */
function isStructuredSessionTargetId(targetId: string): boolean {
  return targetId.startsWith(STRUCTURED_SESSION_PREFIX);
}

function optionalSafeKey(raw: unknown): string | null {
  return typeof raw === 'string' && isSafeKey(raw) ? raw : null;
}

function resolveChatIdFromTarget(targetId: string): string {
  return targetId.replace(/^chat:/, '').replace(/^orca_session_id:/, '');
}

function validateHostTargetId(raw: unknown, fieldName: string): string {
  if (typeof raw !== 'string') {
    throw makeHostError('invalid_params', `Invalid ${fieldName}`);
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 128 || CONTROL_CHAR_RE.test(trimmed)) {
    throw makeHostError('invalid_params', `Invalid ${fieldName}`);
  }
  return trimmed;
}

function makeHostError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function validatePrefs(
  raw: unknown,
  defaults: {
    theme: ThemeId;
    atmosphere: AtmosphereMode;
    weather: WeatherMode;
    viewMode: ViewMode;
    redact: boolean;
    language: LanguageSetting;
  }
): StoredPrefs {
  const base: StoredPrefs = {
    activeTheme: defaults.theme,
    atmosphereMode: defaults.atmosphere,
    weatherMode: defaults.weather,
    soundMode: 'off',
    viewMode: defaults.viewMode,
    redactMode: defaults.redact,
    botAppearances: {},
    languageSetting: defaults.language,
    hasThemeOverride: false,
    hasAtmosphereOverride: false,
    hasWeatherOverride: false,
    hasViewModeOverride: false,
    hasRedactOverride: false,
    hasLanguageOverride: false,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const clean = stripDangerousKeys(raw as Record<string, unknown>);
  if (isValidThemeId(clean.activeTheme)) {
    base.activeTheme = clean.activeTheme;
    base.hasThemeOverride = clean.hasThemeOverride === true;
  }
  if (isValidAtmosphereMode(clean.atmosphereMode)) {
    base.atmosphereMode = clean.atmosphereMode;
    base.hasAtmosphereOverride = clean.hasAtmosphereOverride === true;
  }
  if (isValidWeatherMode(clean.weatherMode)) {
    base.weatherMode = clean.weatherMode;
    base.hasWeatherOverride = clean.hasWeatherOverride === true;
  }
  if (isValidSoundMode(clean.soundMode)) {
    base.soundMode = clean.soundMode;
  }
  if (isValidViewMode(clean.viewMode)) {
    base.viewMode = clean.viewMode;
    base.hasViewModeOverride = clean.hasViewModeOverride === true;
  }
  if (typeof clean.redactMode === 'boolean') {
    base.redactMode = clean.redactMode;
    base.hasRedactOverride = clean.hasRedactOverride === true;
  }
  if (isValidLanguageSetting(clean.languageSetting)) {
    base.languageSetting = clean.languageSetting;
    base.hasLanguageOverride = clean.hasLanguageOverride === true;
  }
  if (clean.botAppearances && typeof clean.botAppearances === 'object' && !Array.isArray(clean.botAppearances)) {
    const map = new Map<string, CharacterId>();
    for (const [botId, charId] of Object.entries(clean.botAppearances as Record<string, unknown>)) {
      if (map.size >= MAX_BOT_APPEARANCES) break;
      if (
        isSafeKey(botId) &&
        botId.length <= 128 &&
        !CONTROL_CHAR_RE.test(botId) &&
        isPoolCharacterId(charId)
      ) {
        map.set(botId, charId);
      }
    }
    base.botAppearances = toPlainSafeRecord(map);
  }
  return base;
}

export function prepareSnapshotForUi(
  snapshot: WorldSnapshot,
  redactMode: boolean,
  locale: UiLocale = 'en'
): WorldSnapshot {
  const s = tStrings(locale);
  const scrubbed = scrubFullSnapshot(snapshot);
  if (!redactMode) {
    const bots: WorldSnapshot['bots'] = {};
    for (const [id, bot] of Object.entries(scrubbed.bots)) {
      if (!isSafeKey(id)) continue;
      const localizedStatus =
        bot.status.kind === 'Error' && bot.status.message !== null
          ? {
              kind: 'Error' as const,
              message: localizeBotErrorMessage(bot.status.message, locale),
            }
          : bot.status;
      Object.defineProperty(bots, id, {
        value: {
          ...bot,
          status: localizedStatus,
          specialty: truncateUiText(bot.specialty, 200),
          currentTaskTitle:
            bot.currentTaskTitle !== null ? truncateUiText(bot.currentTaskTitle, 200) : null,
          currentTool: bot.currentTool !== null ? truncateUiText(bot.currentTool, 80) : null,
        },
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    const items: WorldSnapshot['items'] = {};
    for (const [id, it] of Object.entries(scrubbed.items)) {
      if (!isSafeKey(id)) continue;
      const safeOptions = Array.isArray(it.questionOptions)
        ? it.questionOptions.slice(0, 6).map((opt) => ({
            label: truncateUiText(opt.label, 100),
            ...(opt.detail ? { detail: truncateUiText(opt.detail, 200) } : {}),
            ...(opt.recommended === true ? { recommended: true } : {}),
          }))
        : [];
      Object.defineProperty(items, id, {
        value: {
          ...it,
          title: truncateUiText(it.title, 200),
          questionPrompt:
            it.questionPrompt !== null ? truncateUiText(it.questionPrompt, 300) : null,
          questionOptions: safeOptions,
        },
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    const automations: WorldSnapshot['automations'] = {};
    for (const [id, auto] of Object.entries(scrubbed.automations)) {
      if (!isSafeKey(id)) continue;
      Object.defineProperty(automations, id, {
        value: {
          ...auto,
          name: truncateUiText(auto.name, 120),
          lastError: auto.lastError !== null ? truncateUiText(auto.lastError, 240) : null,
        },
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return {
      ...scrubbed,
      runtime: {
        ...scrubbed.runtime,
        errorMessage:
          scrubbed.runtime.errorMessage !== null
            ? truncateUiText(scrubbed.runtime.errorMessage, 240)
            : null,
      },
      bots,
      items,
      automations,
      inboxCursor: {
        ...scrubbed.inboxCursor,
        seenIds: [],
      },
      recentMessages: scrubbed.recentMessages.map((m) => ({
        ...m,
        subject: truncateUiText(m.subject, 200),
        body: truncateUiText(m.body, 240),
        payload: null,
      })),
    };
  }

  const bots: WorldSnapshot['bots'] = {};
  for (const [id, bot] of Object.entries(scrubbed.bots)) {
    if (!isSafeKey(id)) continue;
    const statusLabel = botStatusLabel(bot.status, locale);
    let maskedStatus = bot.status;
    if (bot.status.kind === 'Working') {
      maskedStatus = { kind: 'Working', tool: null };
    } else if (bot.status.kind === 'NeedsOwner') {
      maskedStatus = {
        kind: 'NeedsOwner',
        count: bot.status.count,
        prompt: null,
        optionsCount: bot.status.optionsCount,
      };
    } else if (bot.status.kind === 'Blocked') {
      maskedStatus = { kind: 'Blocked', reason: null };
    } else if (bot.status.kind === 'Error') {
      maskedStatus = {
        kind: 'Error',
        message: bot.status.message !== null ? s.errorHiddenLabel : null,
      };
    }

    Object.defineProperty(bots, id, {
      value: {
        ...bot,
        agent: s.privateLabel,
        specialty: '',
        status: maskedStatus,
        currentTaskTitle: redactLabel(bot.name, statusLabel),
        currentTool: null,
        terminalHandle: null,
      },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  const workers: WorldSnapshot['workers'] = {};
  let workerIdx = 1;
  for (const [id, w] of Object.entries(scrubbed.workers)) {
    if (!isSafeKey(id)) continue;
    Object.defineProperty(workers, id, {
      value: {
        ...w,
        provider: s.workerNumbered(workerIdx++),
        model: null,
        toolName: null,
        taskTitle: null,
        worktreeId: null,
      },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  const items: WorldSnapshot['items'] = {};
  for (const [id, it] of Object.entries(scrubbed.items)) {
    if (!isSafeKey(id)) continue;
    const { chatId: _omitChatId, ...restIt } = it;
    Object.defineProperty(items, id, {
      value: {
        ...restIt,
        title: `#${it.number}`,
        questionPrompt: null,
        questionOptions: [],
      },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  const automations: WorldSnapshot['automations'] = {};
  const autoEntries = Object.entries(scrubbed.automations)
    .filter(([id]) => isSafeKey(id))
    .sort((a, b) => a[1].name.localeCompare(b[1].name, locale, { numeric: true }));
  let autoIdx = 1;
  for (const [id, auto] of autoEntries) {
    Object.defineProperty(automations, id, {
      value: {
        ...auto,
        name: s.automationNumbered(autoIdx++),
        lastError: auto.lastError ? s.errorHiddenLabel : null,
      },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  return {
    ...scrubbed,
    runtime: {
      ...scrubbed.runtime,
      errorMessage: scrubbed.runtime.errorMessage !== null ? s.errorHiddenLabel : null,
    },
    bots,
    workers,
    items,
    automations,
    inboxCursor: {
      ...scrubbed.inboxCursor,
      seenIds: [],
    },
    recentMessages: scrubbed.recentMessages.map((m) => {
      const fromActor = resolveHandle(m.fromHandle, m.runId, scrubbed, scrubbed, locale);
      const toActor = resolveHandle(m.toHandle, m.runId, scrubbed, scrubbed, locale);
      return {
        ...m,
        fromHandle: redactSafeHandle(fromActor, locale),
        toHandle: redactSafeHandle(toActor, locale),
        subject: '',
        body: '',
        threadId: null,
        payload: null,
      };
    }),
  };
}

export function buildStatusBarText(
  snapshot: WorldSnapshot,
  redactMode: boolean,
  locale: UiLocale = 'en'
): string {
  const s = tStrings(locale);
  const bots = Object.values(snapshot.bots);
  const botCount = bots.length;
  const workingCount = bots.filter((b) => b.status.kind === 'Working').length;
  const needsOwnerCount = bots.filter((b) => b.status.kind === 'NeedsOwner').length;
  const activeWorkerCount = Object.values(snapshot.workers).filter((w) => isWorkerActive(w)).length;

  if (!snapshot.runtime.connected && botCount === 0) {
    return redactMode ? s.statusBarOfflineRedacted : s.statusBarOffline;
  }

  if (locale === 'zh-CN') {
    if (redactMode) {
      const parts = [s.statusBarBrand, s.statusBarRedactedTag, `工作中 ${workingCount}`];
      if (activeWorkerCount > 0) parts.push(`子工作者 +${activeWorkerCount}`);
      if (needsOwnerCount > 0) parts.push(`需要你 ${needsOwnerCount}`);
      return parts.join(' · ');
    }
    if (needsOwnerCount > 0) {
      const parts = [s.statusBarBrand, `需要你 ${needsOwnerCount}`];
      if (workingCount > 0) parts.push(`工作中 ${workingCount}`);
      if (activeWorkerCount > 0) parts.push(`子工作者 +${activeWorkerCount}`);
      return parts.join(' · ');
    }
    if (workingCount > 0 || activeWorkerCount > 0) {
      const parts = [s.statusBarBrand, `工作中 ${workingCount}`];
      if (activeWorkerCount > 0) parts.push(`子工作者 +${activeWorkerCount}`);
      return parts.join(' · ');
    }
    return `${s.statusBarBrand} · 空闲 ${botCount}`;
  }

  if (locale === 'ko') {
    if (redactMode) {
      const parts = [s.statusBarBrand, s.statusBarRedactedTag, `작업 ${workingCount}`];
      if (activeWorkerCount > 0) parts.push(`워커 +${activeWorkerCount}`);
      if (needsOwnerCount > 0) parts.push(`결정 ${needsOwnerCount}`);
      return parts.join(' · ');
    }
    if (needsOwnerCount > 0) {
      const parts = [s.statusBarBrand, `결정 ${needsOwnerCount}`];
      if (workingCount > 0) parts.push(`작업 ${workingCount}`);
      if (activeWorkerCount > 0) parts.push(`워커 +${activeWorkerCount}`);
      return parts.join(' · ');
    }
    if (workingCount > 0 || activeWorkerCount > 0) {
      const parts = [s.statusBarBrand, `작업 ${workingCount}`];
      if (activeWorkerCount > 0) parts.push(`워커 +${activeWorkerCount}`);
      return parts.join(' · ');
    }
    return `${s.statusBarBrand} · 대기 ${botCount}`;
  }

  if (redactMode) {
    return `${s.statusBarBrand} · ${s.statusBarRedactedTag} · ${workingCount}/${botCount} active`;
  }
  if (needsOwnerCount > 0) {
    const parts = [s.statusBarBrand, `${needsOwnerCount} needs you`];
    if (workingCount > 0) parts.push(`${workingCount} working`);
    if (activeWorkerCount > 0) parts.push(`+${activeWorkerCount} workers`);
    return parts.join(' · ');
  }
  if (workingCount > 0 || activeWorkerCount > 0) {
    const parts = [s.statusBarBrand, `${workingCount} working`];
    if (activeWorkerCount > 0) parts.push(`+${activeWorkerCount} workers`);
    return parts.join(' · ');
  }
  return `${s.statusBarBrand} · ${botCount} idle`;
}

export function formatStatusBarParams(
  snapshot: WorldSnapshot,
  redactMode: boolean,
  locale: UiLocale = 'en'
): {
  id: 'bot-world-status';
  text: string;
  icon: 'bot';
  tone: 'neutral' | 'accent' | 'warning';
  tooltip: string;
} {
  const s = tStrings(locale);
  const bots = Object.values(snapshot.bots);
  const botCount = bots.length;
  const workingCount = bots.filter((b) => b.status.kind === 'Working').length;
  const needsOwnerCount = bots.filter((b) => b.status.kind === 'NeedsOwner').length;
  const activeWorkerCount = Object.values(snapshot.workers).filter((w) => isWorkerActive(w)).length;
  const text = buildStatusBarText(snapshot, redactMode, locale);

  if (!snapshot.runtime.connected && botCount === 0) {
    return {
      id: 'bot-world-status',
      text,
      icon: 'bot',
      tone: 'warning',
      tooltip: redactMode ? s.statusBarOfflineTooltipRedacted : s.statusBarOfflineTooltip,
    };
  }

  const tone: 'neutral' | 'accent' | 'warning' =
    needsOwnerCount > 0
      ? 'warning'
      : workingCount > 0 || activeWorkerCount > 0
        ? 'accent'
        : 'neutral';

  if (locale === 'zh-CN') {
    const tooltip = redactMode
      ? `隐藏模式已开启 · 工作中 ${workingCount} · 子工作者 ${activeWorkerCount} · 需要你 ${needsOwnerCount}`
      : needsOwnerCount > 0
        ? `需要你 ${needsOwnerCount} · 工作中 ${workingCount} · 活跃子工作者 ${activeWorkerCount}`
        : workingCount > 0 || activeWorkerCount > 0
          ? `工作中 ${workingCount} · 活跃子工作者 ${activeWorkerCount} · 机器人总数 ${botCount}`
          : `机器人总数 ${botCount} · 全部空闲`;
    return { id: 'bot-world-status', text, icon: 'bot', tone, tooltip };
  }

  if (locale === 'ko') {
    const tooltip = redactMode
      ? `가림 모드 활성 · 작업 ${workingCount} · 워커 ${activeWorkerCount} · 결정 대기 ${needsOwnerCount}`
      : needsOwnerCount > 0
        ? `결정 대기 ${needsOwnerCount} · 작업 중 ${workingCount} · 활성 워커 ${activeWorkerCount}`
        : workingCount > 0 || activeWorkerCount > 0
          ? `작업 중 ${workingCount} · 활성 워커 ${activeWorkerCount} · 전체 봇 ${botCount}`
          : `전체 봇 ${botCount} · 모두 대기 중`;
    return { id: 'bot-world-status', text, icon: 'bot', tone, tooltip };
  }

  const tooltip = redactMode
    ? `Redact mode active · ${workingCount} working · ${activeWorkerCount} workers · ${needsOwnerCount} needs you`
    : needsOwnerCount > 0
      ? `${needsOwnerCount} needs you · ${workingCount} working · ${activeWorkerCount} active workers`
      : workingCount > 0 || activeWorkerCount > 0
        ? `${workingCount} working · ${activeWorkerCount} active workers · ${botCount} total bots`
        : `${botCount} total bots · All idle`;
  return { id: 'bot-world-status', text, icon: 'bot', tone, tooltip };
}

/** Longest frame error line kept for the plugin logs. */
const MAX_UI_ERROR_LOG_CHARS = 600;

const closedCapture=():CaptureOutputStatus=>({phase:'stopped',width:CAPTURE_WIDTH,height:CAPTURE_HEIGHT,seenAt:null,startedAt:null});
function canControlCapture(c:{id:string;surface:string;contributionId:string}|undefined):boolean{
  return !!c?.id&&(c.surface==='panel'&&c.contributionId==='bot-world'||c.surface==='editor'&&c.contributionId==='bot-world-stage');
}

export class BotWorldWorkerController {
  private readonly orca: OrcaWorkerApi;
  private readonly integrations:ConfiguredLocalServices;
  private readonly roomOwnerVoice:RoomOwnerVoiceService;
  private readonly autoOwnerVoice:AutoRoomVoiceService;
  private readonly defaultOwnerVoice:DefaultOwnerVoiceConsent;
  private readonly defaultLiveRoom:DefaultLiveRoomConsent;
  private readonly defaultPublicGuests:DefaultPublicGuestDisplay;
  private publicGuestPending=false;
  private defaultVoiceResume:{owner:string;controlId:string;epoch:string;openedRoom:boolean}|null=null;
  private readonly cli: OrcaClient;
  private readonly quickSendFn: QuickSendFn;
  private readonly itemReplyFn: ItemReplyFn;
  private readonly openBotChatFn: OpenBotChatFn;
  private readonly nowMs: () => number;
  private readonly acceptedContacts: string[] = [];
  private sendingBrief = false;
  private contactHistory: { botId: string; count: number }[] = [];
  private nextContactRead = 0;

  private readonly transfers=new LiveTransferWindow();
  private readonly visits=new OwnerVisits();
  private receiptWatermark=0;
  private async readOwnerVisits(s:WorldSnapshot,now:number){
    if(this.disposed||!this.visits.enabled||this.prefs.redactMode||this.companionTakeover||
       this.prefs.viewMode!=='office'||this.prefs.activeTheme!=='startup_office'||!s.initialSyncComplete||
       !s.runtime.connected||!s.runtime.runtimeId||!(this.cli instanceof OrcaCli)){
      this.receiptWatermark=0;return;
    }
    const since=this.receiptWatermark;
    if(!since||now<since||now-since>8000){this.receiptWatermark=now;return;}
    if(now-since<3000)return;
    this.receiptWatermark=now;
    const items=await recentOwnerReceipts(s,now);
    if(this.disposed||!this.visits.enabled||this.receiptWatermark!==now||this.prefs.redactMode||this.companionTakeover||
       this.session.snapshot.runtime.runtimeId!==s.runtime.runtimeId)return;
    for(const item of items)if(item.at>since)this.visits.record(item.botId,item.at);
    if(items.some(item=>item.at>since))this.postStateUpdated();
  }
  private visualState(capture:boolean){
    const s=this.session.snapshot,now=this.nowMs();
    const visible=!this.disposed&&!this.prefs.redactMode&&!this.companionTakeover&&s.runtime.connected&&
      s.initialSyncComplete&&this.captureTheme()==='startup_office'&&this.prefs.viewMode==='office';
    if(!visible){this.visits.clear();this.transfers.clear();}
    if(!visible||!this.liveReactionAllowed(undefined,true))this.localReactions.clearGuests();
    const ids=liveOfficeCoworkerIds(s);
    const {liveGuests,...controls}=this.localReactions.guestView();
    const flights=[...this.transfers.read(ids,now)??[]];
    for(const e of this.deliveryPreviews.dialogueTransfers??[]){
      const from=ids.indexOf(e.botId),to=ids.indexOf(e.toBotId);
      if(from<0||to<0||from===to||flights.some(f=>f.from===from&&f.to===to&&Math.abs(f.at-e.at)<9000))continue;
      flights.push({from,to,kind:'paper_plane',at:e.at});
    }
    // Publicly identified guest content travels only through the selected live
    // scene. Ordinary editors receive only a paint-safe anonymous copy and
    // display it only for the currently selected matching office.
    const anonymous=liveGuests?.map(({nickname,avatar,speech,speechAt,badgeLevel,giftLabel,...guest})=>guest);
    return {...controls,...(!capture?{roomAnonymousGuests:visible?anonymous:undefined,roomViewerWelcome:visible?this.localReactions.publicViewerWelcome()??undefined:undefined,roomPublishedAnswer:visible&&this.liveReactionAllowed(undefined,true)?this.localReactions.publishedAnswer()??undefined:undefined}:{}),...(!capture?{roomBackgroundActive:this.backgroundVisualActive(),roomVirtualOwnerActive:visible&&this.captureOwner.virtualActive,roomBackgroundPaused:this.backgroundEligible()&&this.defaultLiveRoom.paused,roomBackgroundVoice:this.defaultOwnerVoice.paused?'muted':this.nativeVoiceStatus,roomBackgroundVoiceConfigured:this.autoOwnerVoice.configured&&this.nativeVoicePlayer.available}:{}),liveGuests:capture?liveGuests:undefined,liveTransfers:flights.length?flights.slice(-6):undefined,
      reactionFeedback:visible?this.localReactions.feedback()??undefined:undefined,
      roomVote:visible&&capture?this.localReactions.voteView().view:undefined,
      ownerVisit:this.visits.read(capture?ids:s.botOrder,now)};
  }
  private recordOwnerContact(id: string): void {
    if(!this.disposed&&!this.prefs.redactMode&&!this.companionTakeover)this.visits.record(id,this.nowMs());
    this.acceptedContacts.push(id);
    if (this.acceptedContacts.length > 256) this.acceptedContacts.shift();
  }

  private readonly quickSendCooldowns = new Map<string, number>();
  private readonly itemReplyCooldowns = new Map<string, number>();
  private readonly rpgActionCooldowns = new Map<string, number>();
  private readonly seenRpgEventIds = new Set<string>();
  private readonly desktopNotifier = new DesktopNotificationManager();
  private readonly watchdogTracker = new StuckWatchdogTracker();
  private readonly gitRepoRegistry: GitRepoRegistry;
  private readonly deliverables: BotDeliverableStore;
  private captureOutput:LiveOutputServer|null=null;
  private readonly captureKeys:CaptureKeyStore;
  private tokenPoint:readonly [number,number]=TOKEN_BOARD_DEFAULT;
  private tokenPositionQueue:Promise<unknown>=Promise.resolve();
  private moviePosters=readMoviePosterStore(null);
  private moviePosterQueue:Promise<unknown>=Promise.resolve();
  private photoMedia=readPhotoMedia(null);
  private photoMediaQueue:Promise<unknown>=Promise.resolve();
  private readonly photoAlbum=new StudioPhotoAlbum(()=>{if(!this.disposed)this.postStateUpdated(false);},()=>!this.disposed&&!this.prefs.redactMode&&!this.companionTakeover&&
    this.prefs.viewMode==='office'&&(this.prefs.activeTheme==='startup_office'||this.captureOutput?.status().phase==='ready'&&this.captureTheme()==='startup_office'),{clock:()=>this.nowMs()});
  private readonly deliveryPreviews=new DeliveryPreviewBridge(()=>{if(!this.disposed)this.postStateUpdated(false);},()=>{
    const {runtime,initialSyncComplete,bots}=this.session.snapshot;
    if(this.disposed||this.prefs.redactMode||this.companionTakeover||this.prefs.activeTheme!=='startup_office'||
       this.prefs.viewMode!=='office'||!runtime.connected||!runtime.runtimeId||!initialSyncComplete)return null;
    return {runtimeId:runtime.runtimeId,member:(id:string)=>Object.hasOwn(bots,id),
      eligible:(id:string)=>Object.hasOwn(bots,id)&&!bots[id].paused&&
      !bots[id].needsYouCount&&(bots[id].status.kind==='Idle'||bots[id].status.kind==='Working')};
  },undefined,()=>this.nowMs());
  private readonly tokenUsage=new TokenUsageBridge(()=>{if(!this.disposed)this.postStateUpdated();});
  private readonly captureOwner=new LiveOwnerChannel();
  private readonly localReactions=new LocalReactionChannel(undefined,()=>this.nowMs(),()=>liveOfficeCoworkerIds(this.session.snapshot).length,()=>liveOfficeCoworkerIds(this.session.snapshot).map(id=>({id,name:this.session.snapshot.bots[id].name})),()=>this.currentLocale());
  private ownerSofa=DEFAULT_OWNER_SOFA_SETTING;
  private ownerSofaQueue:Promise<void>=Promise.resolve();
  private companionTakeover=false;
  private captureRehearsal=false;
  private capturePanelId:string|null=null;
  private readonly backgroundRoomId=randomUUID();
  private backgroundEpoch=0;
  private backgroundPending=false;
  private nextBackgroundAttempt=0;
  private operatorDeadline=0;
  private operatorSuspended=false;
  private backgroundTimer:ReturnType<typeof setInterval>|null=null;
  private readonly nativeVoicePlayer=new NativeOwnerVoicePlayer();
  private nativeVoiceRun:{holder:string;controlId:string;epoch:string;scope:readonly AutoVoiceKind[];capture:number;source:string|null;abort:AbortController}|null=null;
  private nativeVoicePending=false;
  private nativeVoiceNext=0;
  private anonymousRoomSignature='';
  private nativeVoiceStatus:'waiting'|'active'|'played'|'unavailable'='waiting';
  private voiceCaptureEpoch:string|null=null;
  private captureCue:CaptureCue|null=null;
  private captureGeneration=0;
  private readonly mediaViewInstance=randomUUID();
  private captureStarting=false;
  private captureRecoveryError:CaptureStartResult['error'];
  private preferredCaptureResolution:CaptureResolution=DEFAULT_CAPTURE_RESOLUTION;
  private captureResolutionQueue:Promise<unknown>=Promise.resolve();
  private localDeliverableRoster:{scope:DeliverableAccess;until:number}|null=null;
  private localRosterInFlight:Promise<void>|null=null;

  private readonly injectedRepoRoots: LocalRepoCandidate[];
  private lastStuckAlerts: StuckAlert[] = [];
  private lastStuckSig = '';
  private readonly session = new PollerSession();
  private timeline = new TimelineBuffer();
  private weeklyTrendStore: WeeklyTrendStore = { days: [], seenIds: [] };
  private deskKeepsakes: Readonly<Record<string, DeskKeepsake>> = {};
  private rpgStore: BotRpgStore = createEmptyBotRpgStore();
  private creatorStore: CreatorAssetsState = createEmptyCreatorAssetsState();
  private raidStats: BossRaidStats = createEmptyBossRaidStats();
  private prefs: StoredPrefs = {
    activeTheme: 'startup_office',
    atmosphereMode: 'auto',
    weatherMode: 'auto',
    soundMode: 'off',
    viewMode: 'office',
    redactMode: false,
    botAppearances: {},
    languageSetting: 'auto',
    hasThemeOverride: false,
    hasAtmosphereOverride: false,
    hasWeatherOverride: false,
    hasViewModeOverride: false,
    hasRedactOverride: false,
    hasLanguageOverride: false,
  };
  private pollIntervalSec = 5;
  private hostLocale = 'en';
  private lastSettings: {
    defaultTheme: ThemeId;
    atmosphereMode: AtmosphereMode;
    weatherMode: WeatherMode;
    viewMode: ViewMode;
    allowQuickSend: boolean;
    desktopNotifications: boolean;
    stuckThresholdMin: number;
    bossRaidMode: BossRaidMode;
    redactMode: boolean;
    showDeliveryShowcase:boolean;
    showBotLevels:boolean;
    showOfficeRegionLabels:boolean;
    showVersionBoard:boolean;
    showMovieBillboards:boolean;
    pollIntervalSec: number;
    language: LanguageSetting;
  } = {
    defaultTheme: 'startup_office',
    atmosphereMode: 'auto',
    weatherMode: 'auto',
    viewMode: 'office',
    allowQuickSend: DEFAULT_ALLOW_QUICK_SEND,
    desktopNotifications: false,
    stuckThresholdMin: DEFAULT_STUCK_THRESHOLD_MIN,
    bossRaidMode: 'auto',
    redactMode: false,
    showDeliveryShowcase:false,
    showBotLevels:true,
    showOfficeRegionLabels:true,
    showVersionBoard:true,
    showMovieBillboards:true,
    pollIntervalSec: 5,
    language: 'auto',
  };
  private versionBoard:VersionBoardDisplay|null=null;
  private captureOfficeLayout:CaptureOfficeLayout|null=null;
  private captureLayoutQueue:Promise<unknown>=Promise.resolve();
  private captureDisplayInventory:DisplayInventory|null=null;
  private captureVersionBoardPoint:readonly [number,number]|null=null;
  private captureTokenPoint:readonly [number,number]|null=null;
  private captureMovieBoardPlacements:MovieBoardPlacements|null=null;
  private capturePhotoLayout:PhotoOfficeFloorPlan|null=null;
  private capturePhotoVisits:{frame:OfficePhotoFrame;roster:readonly string[]}|null=null;
  private visibleVersionBoard(){return this.lastSettings.showVersionBoard?this.versionBoard:null;}
  private prevSnapshot: WorldSnapshot = createEmptySnapshot();
  private workerSeqCounter = 0;
  private readonly workerSeqMap = new Map<string, number>();
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private eventDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollInFlight: Promise<void> | null = null;
  private settingsUpdateQueue: Promise<void> = Promise.resolve();
  private readonly activeUiClients = new Set<string>();
  private autoLoopEnabled = false;
  private disposed = false;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(
    orca: OrcaWorkerApi,
    cli?: OrcaClient,
    options?: {
      quickSend?: QuickSendFn;
      replyNeedsOwnerItem?: ItemReplyFn;
      openBotChat?: OpenBotChatFn;
      nowMs?: () => number;
      gitExec?: GitExecRunner;
      localRepoRoots?: readonly LocalRepoCandidate[];
      testDeliveryRoot?:string;
    }
  ) {
    this.orca = orca;
    this.integrations=new ConfiguredLocalServices(orca);
    this.cli = cli ?? new OrcaCli();
    this.quickSendFn =
      options?.quickSend ?? ((sessionId, message) => sendQuickBotMessage(sessionId, message));
    this.itemReplyFn =
      options?.replyNeedsOwnerItem ??
      ((sessionId, itemNumber, answerText) => replyNeedsOwnerItem(sessionId, itemNumber, answerText));
    this.openBotChatFn =
      options?.openBotChat ?? ((chatId, botName) => openBotChat(chatId, botName));
    this.nowMs = options?.nowMs ?? (() => Date.now());
    this.roomOwnerVoice=new RoomOwnerVoiceService(orca,undefined,this.nowMs);
    this.autoOwnerVoice=new AutoRoomVoiceService(orca,undefined,this.nowMs);
    this.defaultOwnerVoice=new DefaultOwnerVoiceConsent(orca.storage,this.nowMs);
    this.defaultLiveRoom=new DefaultLiveRoomConsent(orca.storage,this.nowMs);
    this.defaultPublicGuests=new DefaultPublicGuestDisplay(orca.storage);
    this.captureKeys=new CaptureKeyStore(orca);
    this.deliverables=new BotDeliverableStore(options?.testDeliveryRoot??defaultDeliveryRoots(),()=>this.deliveryAccess(),this.nowMs);
    this.gitRepoRegistry = new GitRepoRegistry({ execRunner: options?.gitExec });
    this.injectedRepoRoots = options?.localRepoRoots ? [...options.localRepoRoots] : [];
    try {
      this.hostLocale = Intl.DateTimeFormat().resolvedOptions().locale || 'en';
    } catch {
      this.hostLocale = 'en';
    }
  }

  currentLocale(): UiLocale {
    return effectiveLocale(this.prefs.languageSetting, this.hostLocale);
  }

  private setHostLocale(rawLocale: unknown): boolean {
    if (rawLocale === undefined || rawLocale === null) return false;
    if (
      typeof rawLocale !== 'string' ||
      rawLocale.length > 64 ||
      CONTROL_CHAR_RE.test(rawLocale)
    ) {
      throw makeHostError('invalid_params', 'Invalid locale');
    }
    const trimmed = rawLocale.trim();
    if (trimmed.length === 0 || trimmed !== rawLocale || !LOCALE_TAG_RE.test(trimmed)) {
      throw makeHostError('invalid_params', 'Invalid locale');
    }
    const prevEffective = this.currentLocale();
    this.hostLocale = trimmed;
    return this.currentLocale() !== prevEffective;
  }

  async init(options?: { disableAutoLoop?: boolean }): Promise<void> {
    const [settings,versionBoard] = await Promise.all([this.readSettings(),loadVersionBoardPackage()]);
    this.versionBoard=versionBoard;
    await this.defaultOwnerVoice.load();
    await this.defaultLiveRoom.load();
    await this.defaultPublicGuests.load();
    this.lastSettings = settings;
    this.pollIntervalSec = settings.pollIntervalSec;
    this.session.setPollIntervalSec(this.pollIntervalSec);

    const storedPrefs = await this.orca.storage.get(STORAGE_PREFS_KEY);
    this.prefs = validatePrefs(storedPrefs, {
      theme: settings.defaultTheme,
      atmosphere: settings.atmosphereMode,
      weather: settings.weatherMode,
      viewMode: settings.viewMode,
      redact: settings.redactMode,
      language: settings.language,
    });

    try{this.ownerSofa=readOwnerSofaSetting(await this.orca.storage.get(OWNER_SOFA_STORAGE_KEY));}
    catch{this.ownerSofa=DEFAULT_OWNER_SOFA_SETTING;}
    try{this.tokenPoint=tokenBoardPoint(await this.orca.storage.get(TOKEN_BOARD_STORE));}
    catch{this.tokenPoint=TOKEN_BOARD_DEFAULT;}
    try{this.moviePosters=readMoviePosterStore(await this.orca.storage.get(MOVIE_POSTER_STORE));}
    catch{this.moviePosters=readMoviePosterStore(null);}
    try{this.photoMedia=readPhotoMedia(await this.orca.storage.get(PHOTO_MEDIA_STORE));}
    catch{this.photoMedia=readPhotoMedia(null);}
    this.photoAlbum.setPreference(this.photoMedia.album);
    // Load the last explicitly selected office before restoring the read-only
    // listener. No panel identity, document path or speech grant is restored.
    try{const layout=readCaptureOfficeLayout(await this.orca.storage.get(CAPTURE_OFFICE_LAYOUT_STORE));if(layout)this.applyCaptureOfficeLayout(layout);}
    catch{/* legacy installation: leave the unbound selection empty */}
    try{this.preferredCaptureResolution=readCaptureResolution(await this.orca.storage.get(CAPTURE_RESOLUTION_STORE))??DEFAULT_CAPTURE_RESOLUTION;}
    catch{this.preferredCaptureResolution=DEFAULT_CAPTURE_RESOLUTION;}
    const storedTimeline = await this.orca.storage.get(STORAGE_TIMELINE_KEY);
    const initNowMs = Date.now();
    this.timeline = TimelineBuffer.hydrate(storedTimeline, initNowMs);
    const storedWeeklyTrend = await this.orca.storage.get(STORAGE_WEEKLY_TREND_KEY);
    this.weeklyTrendStore = hydrateWeeklyTrendStore(storedWeeklyTrend, initNowMs);
    this.deskKeepsakes = sanitizeDeskKeepsakes(await this.orca.storage.get(DESK_KEEPSAKE_STORAGE_KEY));
    const storedRpg = await this.orca.storage.get(STORAGE_RPG_KEY);
    this.rpgStore = sanitizeBotRpgStore(storedRpg, initNowMs);
    const storedCreator = await this.orca.storage.get(STORAGE_CREATOR_KEY);
    this.creatorStore = sanitizeCreatorAssetsState(storedCreator, 0);
    const storedRaid = await this.orca.storage.get(STORAGE_RAID_KEY);
    this.raidStats = sanitizeBossRaidStats(storedRaid, 0);
    if (this.timeline.eventLog.length > 0) {
      const mergedInit = mergeWeeklyTrendStore(
        this.weeklyTrendStore,
        this.timeline.eventLog,
        initNowMs
      );
      this.weeklyTrendStore = mergedInit.store;
      if (mergedInit.changed) {
        await this.persistWeeklyTrend();
      }
    }
    for (const rec of this.timeline.eventLog) {
      if (rec.event.kind === 'WorkerStart') {
        const seq = extractWorkerSeq(rec);
        if (seq !== undefined) {
          if (!this.workerSeqMap.has(rec.event.dispatchId)) {
            if (this.workerSeqMap.size >= 512) {
              const oldest = this.workerSeqMap.keys().next().value;
              if (oldest !== undefined) this.workerSeqMap.delete(oldest);
            }
            this.workerSeqMap.set(rec.event.dispatchId, seq);
          }
          if (seq > this.workerSeqCounter) {
            this.workerSeqCounter = seq;
          }
        }
      }
    }

    this.registerHandlers();
    await this.updateStatusBar();

    if (!options?.disableAutoLoop) {
      this.autoLoopEnabled = true;
      this.backgroundTimer=setInterval(()=>{if(this.captureOutput?.status().phase==='ready')this.currentReaction();},2000);
      this.backgroundTimer.unref?.();
      void this.restoreSavedCapture();
      void this.executeScheduledPoll();
    }
  }

  private async readSettings(): Promise<{
    defaultTheme: ThemeId;
    atmosphereMode: AtmosphereMode;
    weatherMode: WeatherMode;
    viewMode: ViewMode;
    allowQuickSend: boolean;
    desktopNotifications: boolean;
    stuckThresholdMin: number;
    bossRaidMode: BossRaidMode;
    redactMode: boolean;
    showDeliveryShowcase:boolean;
    showBotLevels:boolean;
    showOfficeRegionLabels:boolean;
    showVersionBoard:boolean;
    showMovieBillboards:boolean;
    pollIntervalSec: number;
    language: LanguageSetting;
  }> {
    let defaultTheme: ThemeId = 'startup_office';
    let atmosphereMode: AtmosphereMode = 'auto';
    let weatherMode: WeatherMode = 'auto';
    let viewMode: ViewMode = 'office';
    let allowQuickSend = DEFAULT_ALLOW_QUICK_SEND;
    let desktopNotifications = false;
    let stuckThresholdMin = DEFAULT_STUCK_THRESHOLD_MIN;
    let bossRaidMode: BossRaidMode = 'auto';
    let redactMode = false;
    let showDeliveryShowcase=false;
    let showOfficeRegionLabels=this.lastSettings.showOfficeRegionLabels,showBotLevels=this.lastSettings.showBotLevels,showVersionBoard=this.lastSettings.showVersionBoard;
    let showMovieBillboards=this.lastSettings.showMovieBillboards;
    let pollIntervalSec = 5;
    let language: LanguageSetting = 'auto';
    try {
      const all = await this.orca.settings.get();
      const priorNames=this.localReactions.publicThanksNamesConfigured;
      this.integrations.configure(all);this.photoAlbum.configure(all);this.tokenUsage.configure(all);this.deliveryPreviews.configure(all);this.localReactions.configure({...all,publicRoomThanksV3Enabled:all?.publicRoomThanksV3Enabled!==false});this.roomOwnerVoice.configure(all);this.autoOwnerVoice.configure(all);
      if(priorNames&&!this.localReactions.publicThanksNamesConfigured){this.stopNativeVoice();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();}
      await this.defaultOwnerVoice.configure(all);
      await this.defaultLiveRoom.configure(all);
      if(all?.publicRoomGuestDisplayEnabled!==true)this.localReactions.setDurablePublicGuests(false);
      await this.defaultPublicGuests.configure(all);
      if(!this.autoOwnerVoice.configured)this.localReactions.clearAutomaticVoice();
      if (all && typeof all === 'object') {
        showDeliveryShowcase=all.showDeliveryShowcase===true||all.showDeliveryShowcase===undefined&&all.deliveryPreviewBridgeEnabled===true;
        showBotLevels=all.showBotLevels!==false;
        showOfficeRegionLabels=all.showOfficeRegionLabels!==false;
        showVersionBoard=all.showVersionBoard!==false;
        showMovieBillboards=all.showMovieBillboards!==false;
        if (isValidThemeId(all.defaultTheme)) {
          defaultTheme = all.defaultTheme;
        }
        if (isValidAtmosphereMode(all.atmosphereMode)) {
          atmosphereMode = all.atmosphereMode;
        }
        if (isValidWeatherMode(all.weatherMode)) {
          weatherMode = all.weatherMode;
        }
        if (isValidViewMode(all.viewMode)) {
          viewMode = all.viewMode;
        }
        if (typeof all.allowQuickSend === 'boolean') {
          allowQuickSend = all.allowQuickSend;
        }
        if (typeof all.desktopNotifications === 'boolean') {
          desktopNotifications = all.desktopNotifications;
        }
        if (all.stuckThresholdMin !== undefined) {
          stuckThresholdMin = clampStuckThresholdMin(all.stuckThresholdMin);
        }
        if (isValidBossRaidMode(all.bossRaidMode)) {
          bossRaidMode = all.bossRaidMode;
        }
        if (typeof all.redactMode === 'boolean') {
          redactMode = all.redactMode;
        }
        if (typeof all.pollIntervalSec === 'number' && Number.isFinite(all.pollIntervalSec)) {
          pollIntervalSec = Math.max(2, Math.min(60, Math.trunc(all.pollIntervalSec)));
        }
        language = normalizeLanguageSetting(all.language);
      }
    } catch {
      this.localReactions.setDurablePublicGuests(false);void this.defaultPublicGuests.configure(null);this.integrations.configure(null);this.tokenUsage.configure(null);this.deliveryPreviews.configure(null);this.localReactions.configure(null);this.roomOwnerVoice.configure(null);this.autoOwnerVoice.configure(null);
      await this.defaultOwnerVoice.configure(null);
      await this.defaultLiveRoom.configure(null);
      // Fallback to defaults if settings cannot be read
    }
    return {
      defaultTheme,
      atmosphereMode,
      weatherMode,
      viewMode,
      allowQuickSend,
      desktopNotifications,
      stuckThresholdMin,
      bossRaidMode,
      redactMode,
      showDeliveryShowcase,showBotLevels,showOfficeRegionLabels,showVersionBoard,showMovieBillboards,
      pollIntervalSec,
      language,
    };
  }

  private assignWorkerSeq(dispatchId: string): number {
    const existing = this.workerSeqMap.get(dispatchId);
    if (existing !== undefined) return existing;
    this.workerSeqCounter += 1;
    if (this.workerSeqMap.size >= 512) {
      const oldest = this.workerSeqMap.keys().next().value;
      if (oldest !== undefined) this.workerSeqMap.delete(oldest);
    }
    this.workerSeqMap.set(dispatchId, this.workerSeqCounter);
    return this.workerSeqCounter;
  }

  private mediaViewScope():string|undefined{
    const runtime=this.session.snapshot.runtime;
    if(!runtime.connected||!runtime.runtimeId||!this.captureOfficeLayout||this.captureStarting||this.captureRehearsal||this.companionTakeover||this.prefs.redactMode||
      this.captureTheme()!=='startup_office'||this.captureOutput?.status().phase!=='ready')return undefined;
    // Private, ephemeral equality stamp: changes on worker restart, capture
    // selection/ownership, generation or source/geometry changes. No token
    // or raw identifiers are sent to the operator or the public renderer.
    return createHash('sha256').update(JSON.stringify([this.mediaViewInstance,runtime.runtimeId,this.captureGeneration,this.backgroundEpoch,
      this.capturePanelId,this.captureOfficeLayout])).digest('hex');
  }
  buildStatePayload(sinceMs?: number,pollDelivery=true): BotWorldStatePayload {
    const redact = this.prefs.redactMode;
    const locale = this.currentLocale();
    const s = tStrings(locale);
    const safeSnapshot = prepareSnapshotForUi(this.session.snapshot, redact, locale);
    const trendNowMs = this.session.snapshot.capturedAt > 0 ? this.session.snapshot.capturedAt : Date.now();
    const stuckAlerts = this.watchdogTracker.getAlerts(this.session.snapshot, {
      thresholdMin: this.lastSettings.stuckThresholdMin,
      nowMs: this.nowMs(),
      redactMode: redact,
      locale,
    });
    const {liveGuests:_omitted,...visuals}=this.visualState(false);
    const mediaViewScope=this.mediaViewScope();
    const payload: BotWorldStatePayload = {
      snapshot: safeSnapshot,
      ownerSofaRest:this.ownerSofa,tokenBoard:this.currentTokenBoard('startup_office'),versionBoard:this.visibleVersionBoard(),showMovieBillboards:this.lastSettings.showMovieBillboards,approvedMoviePosters:moviePosterDisplay(this.moviePosters),photoMedia:this.prefs.redactMode?undefined:this.photoMedia,photoStudio:visibleStudioSetting(this.photoMedia,!redact),...(!redact&&this.photoAlbum.configured?{photoAlbumConfigured:true,photoAlbum:this.photoAlbum.view()}:{}),deliveryPreview:this.deliveryPreviews.read(pollDelivery),publicDialogues:this.deliveryPreviews.dialogues,roomPublicDialogueReady:this.deliveryPreviews.enabled,
      ...visuals,...(mediaViewScope?{mediaViewScope}:{}),showOwnerVisits:this.visits.enabled,
      showDeliveryShowcase:this.lastSettings.showDeliveryShowcase,
      ...(this.captureDisplayInventory?{displayInventory:this.captureDisplayInventory}:{}),
      ...(this.captureOfficeLayout?{captureOfficeLayout:this.captureOfficeLayout}:{}),
      deliveryShowcase:this.lastSettings.showDeliveryShowcase&&this.deliveryPreviews.showcase!==undefined&&!redact&&!this.companionTakeover&&this.prefs.viewMode==='office'?(this.deliveryPreviews.showcase??[]):undefined,
      ownerContacts: redact ? [] : ownerContacts(this.session.snapshot, this.acceptedContacts, this.contactHistory),
      events: [],
      keyframes: [],
      activeTheme: this.prefs.activeTheme,
      atmosphereMode: this.prefs.atmosphereMode,
      weatherMode: this.prefs.weatherMode,
      soundMode: this.prefs.soundMode,
      viewMode: this.prefs.viewMode,
      allowQuickSend: this.lastSettings.allowQuickSend,
      desktopNotifications: this.lastSettings.desktopNotifications,
      stuckThresholdMin: this.lastSettings.stuckThresholdMin,
      stuckAlerts,
      bossRaidMode: this.lastSettings.bossRaidMode,
      bossRaidStats: { ...this.raidStats },
      redactMode: redact,
      botAppearances: { ...this.prefs.botAppearances },
      deskKeepsakes: visibleDeskKeepsakes(this.deskKeepsakes, safeSnapshot.bots),
      rpgProfiles: buildRpgProfilesForSnapshot(this.rpgStore, safeSnapshot),
      showBotLevels:this.lastSettings.showBotLevels,showOfficeRegionLabels:this.lastSettings.showOfficeRegionLabels,
      pollIntervalSec: this.pollIntervalSec,
      locale,
      languageSetting: this.prefs.languageSetting,
      weeklyTrend: getLastSevenDaysTrend(this.weeklyTrendStore.days, trendNowMs),
      creatorUpdatedAtMs: this.creatorStore.updatedAtMs,
    };

    const baseBytes = utf8ByteLength(payload);
    const timelineBudget = Math.max(0, MAX_IPC_PAYLOAD_BYTES - baseBytes - 1024);
    const { events, keyframes } = this.timeline.exportBounded(sinceMs, timelineBudget);

    const safeEvents = events.map((ev): WorldEventRecord => {
      const seqHint =
        ev.event.kind === 'WorkerStart'
          ? (extractWorkerSeq(ev) ?? this.assignWorkerSeq(ev.event.dispatchId))
          : 1;
      const [summary, redactedSummary] = formatEventSummaries(ev.event, seqHint, locale);
      const out: WorldEventRecord = redact
        ? {
            timestampMs: ev.timestampMs,
            summary: redactedSummary,
            redactedSummary,
            event: redactWorldEvent(
              ev.event,
              (dispatchId) =>
                s.workerNumbered(
                  ev.event.kind === 'WorkerStart' && dispatchId === ev.event.dispatchId
                    ? seqHint
                    : this.assignWorkerSeq(dispatchId)
                ),
              locale
            ),
          }
        : {
            timestampMs: ev.timestampMs,
            summary,
            redactedSummary,
            event: ev.event,
          };
      if (ev.event.kind === 'WorkerStart') {
        out.workerSeq = seqHint;
      }
      return out;
    });
    const safeKeyframes = keyframes.map((kf) => ({
      timestampMs: kf.timestampMs,
      snapshot: prepareSnapshotForUi(kf.snapshot, redact, locale),
    }));

    payload.events = safeEvents;
    payload.keyframes = safeKeyframes;

    this.trimPayloadToBudget(payload);

    return panelJson(payload);
  }

  private trimPayloadToBudget(payload: BotWorldStatePayload): void {
    let totalBytes = utf8ByteLength(payload);
    while (
      totalBytes > MAX_IPC_PAYLOAD_BYTES &&
      (payload.keyframes.length > 0 || payload.events.length > 0)
    ) {
      if (payload.keyframes.length > 0) {
        payload.keyframes.splice(0, Math.max(1, Math.floor(payload.keyframes.length / 4)));
      } else if (payload.events.length > 0) {
        payload.events.splice(0, Math.max(1, Math.floor(payload.events.length / 4)));
      }
      totalBytes = utf8ByteLength(payload);
    }

    // If snapshot alone still exceeds MAX_IPC_PAYLOAD_BYTES, trim non-critical snapshot tails
    while (totalBytes > MAX_IPC_PAYLOAD_BYTES && payload.snapshot.recentMessages.length > 0) {
      payload.snapshot.recentMessages.splice(
        0,
        Math.max(1, Math.floor(payload.snapshot.recentMessages.length / 2))
      );
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      for (const [uid, it] of Object.entries(payload.snapshot.items)) {
        if (it.status === 'done' || it.status === 'canceled' || it.status === 'closed') {
          delete payload.snapshot.items[uid];
        }
      }
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      for (const [id, w] of Object.entries(payload.snapshot.workers)) {
        if (!isWorkerVisibleOnStage(w)) {
          delete payload.snapshot.workers[id];
        }
      }
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      payload.snapshot.chatIndex = {};
      payload.snapshot.runBotIndex = {};
      totalBytes = utf8ByteLength(payload);
    }

    // The current approved photograph is an active office scene, not
    // historical timeline data. Preserve it while trimming stale message,
    // completed item and invisible-worker tails first. Extreme fleets can
    // still use the bounded private current-image RPC rather than sacrificing
    // active bot state or exceeding the host IPC cap.
    if(totalBytes>MAX_IPC_PAYLOAD_BYTES&&payload.photoAlbum){
      payload.photoAlbum=studioAlbumMarker(payload.photoAlbum,this.nowMs())??undefined;
      totalBytes=utf8ByteLength(payload);
    }

    // Large-fleet defense (e.g., 40+ bots): strip bot specialties, shorten task titles, and prune remaining items
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      for (const bot of Object.values(payload.snapshot.bots)) {
        bot.specialty = '';
        if (bot.currentTaskTitle !== null) {
          bot.currentTaskTitle = truncateUiText(bot.currentTaskTitle, 48);
        }
        if (bot.currentTool !== null) {
          bot.currentTool = truncateUiText(bot.currentTool, 24);
        }
        if (bot.status.kind === 'NeedsOwner' && bot.status.prompt !== null) {
          bot.status = { ...bot.status, prompt: truncateUiText(bot.status.prompt, 48) };
        } else if (bot.status.kind === 'Blocked' && bot.status.reason !== null) {
          bot.status = { ...bot.status, reason: truncateUiText(bot.status.reason, 48) };
        } else if (bot.status.kind === 'Error' && bot.status.message !== null) {
          bot.status = { ...bot.status, message: truncateUiText(bot.status.message, 48) };
        }
      }
      for (const [uid, it] of Object.entries(payload.snapshot.items)) {
        if (it.status !== 'needs_you') {
          delete payload.snapshot.items[uid];
        } else {
          it.title = truncateUiText(it.title, 48);
          if (it.questionPrompt !== null) {
            it.questionPrompt = truncateUiText(it.questionPrompt, 48);
          }
          it.questionOptions = [];
        }
      }
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      for (const bot of Object.values(payload.snapshot.bots)) {
        bot.currentTaskTitle = null;
        bot.currentTool = null;
      }
      payload.snapshot.items = {};
      for (const auto of Object.values(payload.snapshot.automations)) {
        auto.name = truncateUiText(auto.name, 32);
        auto.lastError = null;
      }
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      payload.snapshot.automations = {};
      payload.snapshot.workers = {};
      payload.botAppearances = {};
      payload.deskKeepsakes = {};
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      payload.rpgProfiles = {};
      payload.stuckAlerts = [];
      totalBytes = utf8ByteLength(payload);
    }
    while (totalBytes > MAX_IPC_PAYLOAD_BYTES && payload.snapshot.botOrder.length > 0) {
      const removedId = payload.snapshot.botOrder.pop();
      if (removedId && isSafeKey(removedId)) {
        delete payload.snapshot.bots[removedId];
      }
      totalBytes = utf8ByteLength(payload);
    }
    if (totalBytes > MAX_IPC_PAYLOAD_BYTES) {
      const keys = Object.keys(payload.snapshot.bots);
      while (totalBytes > MAX_IPC_PAYLOAD_BYTES && keys.length > 0) {
        const k = keys.pop();
        if (k && isSafeKey(k)) delete payload.snapshot.bots[k];
        totalBytes = utf8ByteLength(payload);
      }
    }
  }

  private async collectLocalRepoCandidates(): Promise<LocalRepoCandidate[]> {
    const candidates: LocalRepoCandidate[] = [...this.injectedRepoRoots];
    if (this.orca.host.has('project.list')) {
      try {
        const res = await this.orca.host.call('project.list');
        if (res && Array.isArray(res.projects)) {
          for (const proj of res.projects) {
            if (proj && typeof proj.path === 'string' && !proj.hidden) {
              candidates.push({ path: proj.path, hostId: proj.hostId ?? null });
            }
          }
        }
      } catch {
        // Ignore host refusal or unavailability
      }
    }
    if (this.orca.host.has('workspace.list')) {
      try {
        const res = await this.orca.host.call('workspace.list');
        if (res && Array.isArray(res.workspaces)) {
          for (const ws of res.workspaces) {
            if (ws && typeof ws.path === 'string') {
              candidates.push({ path: ws.path, hostId: ws.hostId ?? null });
            }
          }
        }
      } catch {
        // Ignore host refusal or unavailability
      }
    }
    return candidates;
  }

  private async persistPrefs(): Promise<void> {
    await this.orca.storage.set(STORAGE_PREFS_KEY, this.prefs as unknown as JsonValue);
  }

  private async persistTimeline(): Promise<void> {
    const data = this.timeline.serialize();
    await this.orca.storage.set(STORAGE_TIMELINE_KEY, data as unknown as JsonValue);
  }

  private async persistWeeklyTrend(): Promise<void> {
    await this.orca.storage.set(
      STORAGE_WEEKLY_TREND_KEY,
      this.weeklyTrendStore as unknown as JsonValue
    );
  }

  private async persistRpgStore(): Promise<void> {
    await this.orca.storage.set(STORAGE_RPG_KEY, this.rpgStore as unknown as JsonValue);
  }

  private async persistCreatorStore(): Promise<void> {
    if (utf8JsonBytes(this.creatorStore) > MAX_STORED_CREATOR_BYTES) {
      throw makeHostError('invalid_params', 'Creator assets exceed storage cap');
    }
    await this.orca.storage.set(STORAGE_CREATOR_KEY, this.creatorStore as unknown as JsonValue);
  }

  private async persistRaidStats(): Promise<void> {
    await this.orca.storage.set(STORAGE_RAID_KEY, this.raidStats as unknown as JsonValue);
  }

  private nextCreatorTimestamp(): number {
    return Math.max(this.creatorStore.updatedAtMs + 1, this.nowMs());
  }

  private cloneCreatorState(): CreatorAssetsState {
    return {
      packName: this.creatorStore.packName,
      customBackground: this.creatorStore.customBackground,
      customAvatars: { ...this.creatorStore.customAvatars },
      updatedAtMs: this.creatorStore.updatedAtMs,
    };
  }

  private resolveSessionIdCandidates(bot: BotState, item?: BotItemState): string | null {
    const rawCandidates: Array<string | null | undefined> = [item?.chatId, bot.homeChatId];
    if (
      bot.terminalHandle &&
      (bot.terminalHandle.startsWith('orca_session_id:') || bot.terminalHandle.startsWith('chat:'))
    ) {
      rawCandidates.push(bot.terminalHandle);
    }
    for (const raw of rawCandidates) {
      if (typeof raw !== 'string' || raw.length === 0) continue;
      try {
        return normalizeAgentSessionId(raw);
      } catch {
        // Skip invalid candidate and fall through
      }
    }
    return null;
  }

  private resolveChatIdsForOpen(bot: BotState, item?: BotItemState): string[] {
    const out: string[] = [];
    for (const raw of [item?.chatId, bot.homeChatId]) {
      if (typeof raw !== 'string' || raw.length === 0) continue;
      try {
        const clean = normalizeChatId(raw);
        if (!out.includes(clean)) {
          out.push(clean);
        }
      } catch {
        // Skip invalid candidate
      }
    }
    return out;
  }

  private async tryFocusFallbackTarget(
    snapshot: WorldSnapshot,
    bot: BotState,
    chatIdsForOpen: readonly string[]
  ): Promise<boolean> {
    for (const chatId of chatIdsForOpen) {
      try {
        const openRes = await this.openBotChatFn(chatId, bot.name);
        if (openRes && openRes.ok) {
          return true;
        }
      } catch {
        // Continue to next chat candidate or workspace:write Host API fallback
      }
    }

    const botWorkers = Object.values(snapshot.workers)
      .filter((w) => w.parentBotId === bot.id || w.parentBotName === bot.name)
      .sort(
        (a, b) =>
          Number(isWorkerActive(b)) - Number(isWorkerActive(a)) ||
          (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
      );

    if (this.orca.host.has('terminal.focus')) {
      const termCandidates: string[] = [];
      if (
        typeof bot.terminalHandle === 'string' &&
        bot.terminalHandle.length > 0 &&
        !bot.terminalHandle.startsWith('orca_session_id:') &&
        !bot.terminalHandle.startsWith('chat:')
      ) {
        termCandidates.push(bot.terminalHandle);
      }
      for (const w of botWorkers) {
        if (w.terminalHandle && !termCandidates.includes(w.terminalHandle)) {
          termCandidates.push(w.terminalHandle);
        }
      }
      for (const rawTid of termCandidates) {
        try {
          const terminalId = validateHostTargetId(rawTid, 'terminalId');
          const res = await this.orca.host.call('terminal.focus', { terminalId });
          if (res?.focused) {
            return true;
          }
        } catch {
          // Try next terminal or workspace fallback
        }
      }
    }

    if (this.orca.host.has('workspace.open')) {
      for (const w of botWorkers) {
        if (!w.worktreeId) continue;
        try {
          const workspaceId = validateHostTargetId(w.worktreeId, 'workspaceId');
          const res = await this.orca.host.call('workspace.open', { workspaceId });
          if (res?.opened) {
            return true;
          }
        } catch {
          // Try next workspace
        }
      }
    }

    return false;
  }

  private async deliverWithFallback(params: {
    snapshot: WorldSnapshot;
    bot: BotState;
    item?: BotItemState;
    clipboardText: string;
    sendDirect: (sessionId: string) => Promise<CliEnvelope<unknown>>;
  }): Promise<{
    deliveryMode: 'direct' | 'fallback_chat_copy';
    chatFocused?: boolean;
    clipboardText?: string;
    fallbackReason?: SafeDeliveryFailureCode;
  }> {
    const sessionId = this.resolveSessionIdCandidates(params.bot, params.item);
    let fallbackReason: SafeDeliveryFailureCode = 'no_chat_session';

    if (sessionId !== null) {
      try {
        const env = await params.sendDirect(sessionId);
        if (env && env.ok) {
          this.recordOwnerContact(params.bot.id);
          try {
            await this.runPollTick(true);
          } catch {
            // Best-effort immediate refresh after successful direct send
          }
          return { deliveryMode: 'direct' };
        }
        fallbackReason = normalizeDeliveryFailureCode(env?.error ?? 'delivery_failed', 'agent_send');
      } catch (err) {
        fallbackReason = normalizeDeliveryFailureCode(err, 'agent_send');
      }
    }

    const chatIdsForOpen = this.resolveChatIdsForOpen(params.bot, params.item);
    const chatFocused = await this.tryFocusFallbackTarget(params.snapshot, params.bot, chatIdsForOpen);
    return {
      deliveryMode: 'fallback_chat_copy',
      chatFocused,
      clipboardText: params.clipboardText,
      fallbackReason,
    };
  }

  /** Opens one of the bot's chats in its tab (`orca bot chats open --focus`), never a terminal. */
  private async focusBotChat(
    chatId: string,
    botId: string | null
  ): Promise<FocusTerminalResponse> {
    const snapshot = this.session.getLatestSnapshot();
    const chatBotId = snapshot.chatIndex[chatId] ?? botId;
    const chatBot = chatBotId ? (snapshot.bots[chatBotId] ?? null) : null;
    if (!chatBot) return CHAT_UNAVAILABLE;
    return (
      (await this.openBotChat(chatId, chatBot.name, {
        ok: true,
        focused: false,
        reason: 'chat_focused',
      })) ?? CHAT_UNAVAILABLE
    );
  }

  /**
   * A structured-chat worker is a chat session without a terminal, and Orca has no interface that
   * opens that particular session from a plugin. So the owner is taken to the chat of the bot the
   * worker belongs to, which is where that worker was dispatched from.
   */
  private async focusWorkerSession(
    terminalId: string,
    bot: BotState | null,
    workerId: string | null
  ): Promise<FocusTerminalResponse> {
    const snapshot = this.session.getLatestSnapshot();
    const worker = this.resolveClickedWorker(terminalId, bot, workerId);
    const bots = Object.values(snapshot.bots);
    const ownerBot =
      bot ??
      (worker?.parentBotId ? (snapshot.bots[worker.parentBotId] ?? null) : null) ??
      bots.find((b) => b.name === worker?.parentBotName) ??
      null;
    const homeChatId = ownerBot?.homeChatId;
    if (!ownerBot || !homeChatId) return CHAT_UNAVAILABLE;
    return (
      (await this.openBotChat(homeChatId, ownerBot.name, {
        ok: true,
        focused: false,
        reason: 'worker_chat_opened',
        botName: ownerBot.name,
      })) ?? CHAT_UNAVAILABLE
    );
  }

  /** Runs `orca bot chats open --focus`; null when the chat could not be opened. */
  private async openBotChat(
    chatId: string,
    botName: string,
    opened: FocusTerminalResponse
  ): Promise<FocusTerminalResponse | null> {
    try {
      const res = await this.openBotChatFn(chatId, botName);
      return res?.ok ? opened : null;
    } catch {
      return null;
    }
  }

  /** Asks the host to focus one terminal id and classifies a refusal. */
  private async focusTerminalTarget(targetId: string): Promise<FocusTerminalResponse> {
    if (!this.orca.host.has('terminal.focus')) {
      return { ok: false, focused: false, reason: 'unavailable' };
    }
    try {
      const res = await this.orca.host.call('terminal.focus', { terminalId: targetId });
      return Boolean(res?.focused)
        ? { ok: true, focused: true }
        : { ok: true, focused: false, reason: 'not_focused' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'refused';
      return isStaleTerminalTargetError(msg)
        ? { ok: false, focused: false, reason: 'no_live_terminal' }
        : { ok: false, focused: false, reason: scrubAll(msg) };
    }
  }

  /** Focuses the clicked worker's terminal; a stale id is retried only inside its own worktree. */
  private async jumpToWorkerTerminal(
    terminalId: string,
    bot: BotState | null,
    workerId: string | null
  ): Promise<FocusTerminalResponse> {
    const direct = await this.focusTerminalTarget(terminalId);
    if (direct.focused || direct.reason !== 'no_live_terminal') return direct;
    const clickedWorker = this.resolveClickedWorker(terminalId, bot, workerId);
    const replacement = await this.resolveLiveTerminalHandle(clickedWorker);
    return replacement ? this.focusTerminalTarget(replacement) : direct;
  }

  /**
   * Finds a live terminal in the clicked worker's OWN worktree, and nowhere else: a stale handle
   * must never send the owner to a terminal that belongs to another worker or workspace.
   */
  private async resolveLiveTerminalHandle(worker: WorkerState | null): Promise<string | null> {
    const worktreeId = worker?.worktreeId;
    if (typeof worktreeId !== 'string' || worktreeId.length === 0 || !this.cli.terminalList) {
      return null;
    }
    try {
      const env = await this.cli.terminalList();
      const rows = Array.isArray(env.result) ? env.result : (env.result as { terminals?: unknown })?.terminals;
      if (!Array.isArray(rows)) return null;
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const record = row as { handle?: unknown; id?: unknown; worktreeId?: unknown; verdict?: unknown };
        const handle = typeof record.handle === 'string' ? record.handle : record.id;
        if (typeof handle !== 'string' || handle.length === 0) continue;
        if (record.verdict !== undefined && record.verdict !== 'live') continue;
        if (record.worktreeId !== worktreeId) continue;
        return handle;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * The worker whose button was clicked: by dispatch id when the UI sends one, otherwise the one
   * worker whose terminal handle is the requested id. An id that could belong to several
   * workers in different worktrees resolves to nobody, so nothing is substituted for it.
   */
  private resolveClickedWorker(
    terminalId: string,
    bot: BotState | null,
    workerId: string | null
  ): WorkerState | null {
    const workers = Object.values(this.session.getLatestSnapshot().workers);
    const scoped = bot
      ? workers.filter((w) => w.parentBotId === bot.id || w.parentBotName === bot.name)
      : workers;
    if (workerId !== null) {
      return scoped.find((w) => w.dispatchId === workerId) ?? null;
    }
    const matching = scoped.filter((w) => w.terminalHandle === terminalId);
    const worktreeIds = new Set(matching.map((w) => w.worktreeId));
    return worktreeIds.size === 1 ? (matching[0] ?? null) : null;
  }

  private async updateStatusBar(): Promise<void> {
    if (!this.orca.host.has('statusBar.update')) return;
    try {
      const params = formatStatusBarParams(
        this.session.snapshot,
        this.prefs.redactMode,
        this.currentLocale()
      );
      await this.orca.host.call('statusBar.update', params);
    } catch {
      // Ignore status bar refusal in headless/non-desktop tests
    }
  }

  private postStateUpdated(pollDelivery=true): void {
    try {
      // Queue edges need an ordinary-office update, not another registry read.
      const payload = this.buildStatePayload(undefined,pollDelivery);
      this.orca.panels.post('botWorld.stateUpdated', payload);
    } catch {
      // Never throw from fire-and-forget post
    }
  }

  async runPollTick(
    options: boolean | { forceFull?: boolean; forceFast?: boolean } = false
  ): Promise<void> {
    const forceFull = typeof options === 'boolean' ? options : Boolean(options.forceFull);
    const forceFast = typeof options === 'boolean' ? false : Boolean(options.forceFast);
    if (this.disposed) return;
    if (this.pollInFlight) {
      let coalesced = false;
      while (this.pollInFlight) {
        if (!forceFull && !forceFast) {
          coalesced = true;
        }
        try {
          await this.pollInFlight;
        } catch {
          // Prior failure does not block queued poll
        }
        if (this.disposed) return;
      }
      if (coalesced) return;
    }
    if (this.disposed) return;

    const work = (async () => {
      const nowMs = this.nowMs();
      // A stopped remembered grant may watch only for verified off-air proof,
      // even between captures. This never starts a room, synthesizes or plays.
      if(this.defaultOwnerVoice.needsEndedProof||this.defaultLiveRoom.needsEndedProof)void this.observeDefaultVoiceRoomEnd();
      const hadPrevBots = Object.keys(this.prevSnapshot.bots).length > 0;
      const { snapshot } = await this.session.step(this.cli, { forceFull, forceFast, nowMs });
      if (this.disposed) return;

      const latestOffice=snapshot??this.session.getLatestSnapshot();
      if(this.prevSnapshot.runtime.runtimeId!==latestOffice.runtime.runtimeId)this.receiptWatermark=0;
      await this.readOwnerVisits(latestOffice,nowMs);
      if(this.disposed)return;
      const locale = this.currentLocale();
      if (!snapshot) {
        const latest = this.session.getLatestSnapshot();
        if (latest.initialSyncComplete && Object.keys(latest.bots).length > 0) {
          const nextAlerts = this.watchdogTracker.evaluate(latest, {
            thresholdMin: this.lastSettings.stuckThresholdMin,
            nowMs,
            redactMode: this.prefs.redactMode,
            locale,
          });
          const nextSig = stuckAlertsSignature(nextAlerts);
          if (nextSig !== this.lastStuckSig) {
            this.lastStuckAlerts = nextAlerts;
            this.lastStuckSig = nextSig;
            if (nextAlerts.length > 0) {
              await this.desktopNotifier.notifyStuckAlerts({
                alerts: nextAlerts,
                snapshot: latest,
                enabled: this.lastSettings.desktopNotifications,
                thresholdMin: this.lastSettings.stuckThresholdMin,
                redactMode: this.prefs.redactMode,
                locale,
                nowMs,
                orca: this.orca,
              });
            }
            this.postStateUpdated();
          }
        }
        return;
      }

      if (snapshot.initialSyncComplete && snapshot.runtime.connected) {
        const nextKeepsakes = awardDeskKeepsakes(this.deskKeepsakes, snapshot.bots);
        if (nextKeepsakes !== this.deskKeepsakes) {
          try {
            await this.orca.storage.set(DESK_KEEPSAKE_STORAGE_KEY, nextKeepsakes);
            this.deskKeepsakes = nextKeepsakes;
          } catch {
            // A decoration must never stop polling or alter a task. Retry on a later good poll.
          }
        }
      }

      if (this.prevSnapshot.runtime.runtimeId !== snapshot.runtime.runtimeId) {
        this.acceptedContacts.length = 0;
        this.contactHistory = [];
        this.nextContactRead = 0;
      }
      if (!this.prefs.redactMode && this.cli instanceof OrcaCli && snapshot.initialSyncComplete &&
          snapshot.runtime.connected && nowMs >= this.nextContactRead) {
        this.nextContactRead = nowMs + 60_000;
        this.contactHistory = await localOwnerHistory(snapshot, nowMs);
        if (this.disposed) return;
      }
      const suppressDiff = !hadPrevBots || !snapshot.initialSyncComplete;
      const newEvents = diffSnapshots(this.prevSnapshot, snapshot, suppressDiff, locale);
      const reset=suppressDiff||!snapshot.runtime.connected||!this.prevSnapshot.runtime.connected||
        snapshot.runtime.runtimeId!==this.prevSnapshot.runtime.runtimeId||this.prefs.redactMode||this.companionTakeover;
      if(reset){this.transfers.clear();this.visits.clear();this.localReactions.clearGuests();}
      else if(snapshot.rebaselineNeeded||this.prevSnapshot.inboxCursor.needsBackfill)this.transfers.clear();
      else this.transfers.observe(newEvents,liveOfficeCoworkerIds(snapshot),nowMs);
      for (const ev of newEvents) {
        const seqHint = ev.kind === 'WorkerStart' ? this.assignWorkerSeq(ev.dispatchId) : 1;
        this.timeline.pushEvent(ev, nowMs, seqHint, locale);
      }

      const keyframeRecorded = this.timeline.maybeRecordLiveKeyframe(
        snapshot,
        nowMs,
        newEvents.length > 0
      );

      let rpgChanged = false;
      if (!suppressDiff && newEvents.length > 0) {
        const rpgRes = applyWorldEventsToRpgStore(
          this.rpgStore,
          newEvents,
          this.seenRpgEventIds,
          nowMs
        );
        rpgChanged = rpgRes.changed;
      }

      const stuckAlerts = this.watchdogTracker.evaluate(snapshot, {
        thresholdMin: this.lastSettings.stuckThresholdMin,
        nowMs,
        redactMode: this.prefs.redactMode,
        locale,
      });
      this.lastStuckAlerts = stuckAlerts;
      this.lastStuckSig = stuckAlertsSignature(stuckAlerts);

      if (!suppressDiff) {
        await this.desktopNotifier.evaluateAndNotify({
          prevSnapshot: this.prevSnapshot,
          nextSnapshot: snapshot,
          enabled: this.lastSettings.desktopNotifications,
          redactMode: this.prefs.redactMode,
          locale,
          nowMs,
          orca: this.orca,
        });
        await this.desktopNotifier.notifyStuckAlerts({
          alerts: stuckAlerts,
          snapshot,
          enabled: this.lastSettings.desktopNotifications,
          thresholdMin: this.lastSettings.stuckThresholdMin,
          redactMode: this.prefs.redactMode,
          locale,
          nowMs,
          orca: this.orca,
        });
      }

      this.prevSnapshot = structuredClone(snapshot);

      if (newEvents.length > 0 || keyframeRecorded) {
        await this.persistTimeline();
      }
      if (rpgChanged) {
        await this.persistRpgStore();
      }
      if (newEvents.length > 0) {
        const mergedTrend = mergeWeeklyTrendStore(
          this.weeklyTrendStore,
          this.timeline.eventLog,
          nowMs
        );
        this.weeklyTrendStore = mergedTrend.store;
        if (mergedTrend.changed) {
          await this.persistWeeklyTrend();
        }
      }
      await this.updateStatusBar();
      this.postStateUpdated();
    })();

    this.pollInFlight = work;
    try {
      await work;
    } finally {
      if (this.pollInFlight === work) {
        this.pollInFlight = null;
      }
    }
  }

  private async executeScheduledPoll(): Promise<void> {
    try {
      await this.runPollTick(false);
    } catch {
      // Never let a single poll exception permanently halt the polling loop
    } finally {
      if (!this.disposed) {
        const retrySecs = this.session.snapshot.runtime.retryAfterSecs;
        const nextDelay = retrySecs !== null ? retrySecs * 1000 : this.session.getFastIntervalMs();
        this.scheduleNextPoll(nextDelay);
      }
    }
  }

  private scheduleNextPoll(delayMs: number): void {
    if (this.disposed) return;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    const clamped = Math.max(50, Math.min(60_000, delayMs));
    this.pollTimer = setTimeout(() => {
      void this.executeScheduledPoll();
    }, clamped);
  }

  private deliveryAccess():DeliverableAccess|null {
    const snap=this.session.snapshot,cached=this.localDeliverableRoster;
    if(this.disposed||this.prefs.redactMode||!snap.runtime.connected||!snap.initialSyncComplete||
      !cached||cached.until<=this.nowMs()||!snap.runtime.runtimeId||cached.scope.runtimeId!==snap.runtime.runtimeId)return null;
    return {runtimeId:cached.scope.runtimeId,roster:cached.scope.roster.filter(b=>
      Object.hasOwn(snap.bots,b.id)&&snap.bots[b.id].name===scrubAll(b.name))};
  }

  private async refreshDeliveryAccess():Promise<boolean>{
    const snap=this.session.snapshot;
    if(this.disposed||this.prefs.redactMode||!snap.runtime.connected||!snap.initialSyncComplete||
      !snap.runtime.runtimeId||!this.cli.botListLocal)return false;
    if(this.deliveryAccess())return true;
    const job=this.localRosterInFlight??(async()=>{
      try{
        const env=await this.cli.botListLocal!(),runtimeId=env._meta?.runtimeId;
        const result=env.result as {bots?:unknown}|undefined;
        if(!env.ok||!runtimeId||runtimeId!==this.session.snapshot.runtime.runtimeId||this.prefs.redactMode||
          !result||!Array.isArray(result.bots)||result.bots.length>300)return;
        const roster:LocalBotIdentity[]=[];
        for(const bot of result.bots){
          if(!bot||typeof bot.id!=='string'||typeof bot.name!=='string')return;
          roster.push({id:bot.id,name:bot.name});
        }
        this.localDeliverableRoster={scope:{runtimeId,roster},until:this.nowMs()+45_000};
      }catch{
        // Refuse instead of probing another host or opening an arbitrary workspace.
      }
    })();
    this.localRosterInFlight=job;
    try{await job;return !!this.deliveryAccess();}
    finally{if(this.localRosterInFlight===job)this.localRosterInFlight=null;}
  }

  private captureTheme(){return this.captureOfficeLayout?.theme??this.prefs.activeTheme;}
  private currentTokenBoard(theme=this.prefs.activeTheme):TokenBoardDisplay|null{
    if(!this.tokenUsage.shown||theme!=='startup_office')return null;
    const readout=this.tokenUsage.snapshot();
    return {point:this.tokenPoint,...(readout?{readout}:{})};
  }

  private captureServer(){
    return this.captureOutput??=new LiveOutputServer(fileURLToPath(new URL('../',import.meta.url)),()=>({
      ...this.currentLiveProjection(),feed:'offline',rehearsal:this.captureRehearsal,cue:this.captureCue,
    }),{rehearsalFixtures:true,keyStore:this.captureKeys,readArtifactMedia:id=>this.deliveryPreviews.mediaBytes(id)});
  }
  private applyCaptureOfficeLayout(layout:CaptureOfficeLayout){
    this.captureOfficeLayout=layout;this.captureTokenPoint=layout.tokenPoint;this.captureVersionBoardPoint=layout.versionBoardPlacement;
    this.captureMovieBoardPlacements=layout.movieBoardPlacements;this.captureDisplayInventory=layout.displayInventory;
    this.capturePhotoLayout=withInventoryFloor(photoOfficeFloorPlan(layout.photoLayout??DEFAULT_PHOTO_LAYOUT,layout.officeFixtures,layout.displayInventory),layout.displayInventory);
    // A visit trace or roaming pose from the old geometry cannot be replayed.
    this.capturePhotoVisits=null;this.captureOwner.clear();
    if(layout.theme!=='startup_office'){this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();this.localReactions.clearGuests();}
  }
  private writeCaptureOfficeLayout(layout:CaptureOfficeLayout,allowed:()=>boolean,retainGuestScope=false):Promise<boolean>{
    const write=this.captureLayoutQueue.then(async()=>{
      if(this.disposed||!allowed())return false;
      if(JSON.stringify(this.captureOfficeLayout)===JSON.stringify(layout))return true;
      // Serialize accepted owner proposals against explicit source selection;
      // a storage failure leaves the previously selected scene untouched.
      try{await this.orca.storage.set(CAPTURE_OFFICE_LAYOUT_STORE,layout as unknown as JsonValue);}catch{return false;}
      if(this.disposed)return false;
      const previous=this.captureOfficeLayout;
      this.localReactions.setDurablePublicGuests(false);
      this.applyCaptureOfficeLayout(layout);
      if(retainGuestScope)await this.defaultPublicGuests.move(previous,layout,allowed);
      this.postStateUpdated(false);return true;
    });
    this.captureLayoutQueue=write.then(()=>{},()=>{});return write;
  }
  private clearCaptureOwner(preserveAnonymous=false){
    // Releasing a controller is not a reset of the selected visual office.
    this.stopNativeVoice();this.backgroundEpoch++;this.nextBackgroundAttempt=0;this.operatorDeadline=0;this.operatorSuspended=false;
    this.liveAdvisor.reset();this.captureCue=null;this.capturePanelId=null;this.capturePhotoVisits=null;this.voiceCaptureEpoch=null;this.defaultVoiceResume=null;if(preserveAnonymous)this.captureOwner.cancelVirtual(this.nowMs());else this.captureOwner.clear();
    if(preserveAnonymous)this.localReactions.dropPrivateAuthority();else this.localReactions.stop();
    this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.captureRehearsal=false;
  }
  private assignCaptureOwner(owner:string,rehearsal:boolean,preserveAnonymous=false){
    const keep=preserveAnonymous&&!rehearsal&&this.localReactions.transferAutomaticOwner(owner);
    this.clearCaptureOwner(keep);this.capturePanelId=owner;this.operatorDeadline=this.nowMs()+20_000;
    this.voiceCaptureEpoch=randomUUID();this.captureRehearsal=rehearsal;this.operatorSuspended=true;
  }
  /** The already selected office is scoped by its persisted layout, not the
   * currently focused Orca page. This never grants an audio or public-name
   * permission, opens a room, changes the capture capability or chooses a
   * different document. */
  private backgroundEligible(){
    return !this.captureStarting&&!!this.captureOfficeLayout&&this.liveReactionAllowed(undefined,true)&&
      this.localReactions.status().configured&&this.localReactions.publicFixedEnabled;
  }
  private canMaintainBackground(){return this.backgroundEligible()&&this.defaultLiveRoom.autoRecoveryAllowed&&!this.defaultLiveRoom.paused;}
  private nativeVoiceContext(){
    return this.autoLoopEnabled&&this.nativeVoicePlayer.available&&(!this.capturePanelId||this.operatorSuspended)&&
      this.canMaintainBackground()&&this.defaultLiveRoom.granted&&this.localReactions.status().mode==='live'&&
      this.localReactions.status().automatic===true&&this.autoOwnerVoice.configured&&!this.defaultOwnerVoice.paused&&!this.roomOwnerVoice.busy;
  }
  private stopNativeVoice(){
    const run=this.nativeVoiceRun;
    if(run){
      this.nativeVoiceRun=null;run.abort.abort();
      this.autoOwnerVoice.stop(this.backgroundRoomId,run.controlId);this.localReactions.clearAutomaticVoice(run.holder,run.controlId);
    }
    this.nativeVoicePlayer.stop();this.nativeVoiceStatus='waiting';
  }
  private maintainNativeVoice(){
    const pref=this.defaultOwnerVoice,voice=this.autoOwnerVoice,now=this.nowMs();
    if(!this.nativeVoiceContext()){
      this.stopNativeVoice();return;
    }
    if(this.nativeVoicePending||now<this.nativeVoiceNext)return;
    const prior=this.nativeVoiceStatus;this.nativeVoicePending=true;this.nativeVoiceNext=now+2000;
    const holder=this.capturePanelId??this.backgroundRoomId,capture=this.captureGeneration,source=this.localReactions.sourceBinding;
    const authority=this.backgroundEpoch;
    const stable=()=>this.nativeVoiceContext()&&authority===this.backgroundEpoch&&capture===this.captureGeneration&&source===this.localReactions.sourceBinding&&holder===(this.capturePanelId??this.backgroundRoomId);
    void (async()=>{
      // A configured automatic-voice opt-in plus its protected dedicated
      // credential and an already-selected genuinely live capture is the
      // durable default; never override forgotten categories or a room stop.
      if(pref.canEnrollFromEntry&&!voice.busy&&await voice.canRemember(AbortSignal.timeout(3500))&&stable()){
        if(!await pref.enrollFromEntry()){this.nativeVoiceStatus='unavailable';return;}
      }
      const scope=pref.scope;
      if(!stable()||!scope.length){this.stopNativeVoice();return;}
      let run=this.nativeVoiceRun;
      if(run&&(!voice.active(this.backgroundRoomId,run.epoch,run.controlId)||run.scope.join(',')!==scope.join(',')||run.capture!==capture||run.source!==source||run.holder!==holder)){
        this.stopNativeVoice();run=null;
      }
      if(!run){
        if(voice.busy||this.nativeVoicePlayer.active)return; // never overlap the web player
        const next={holder,controlId:randomUUID(),epoch:randomUUID(),scope,capture,source,abort:new AbortController()};
        this.nativeVoiceRun=next;
        const allowed=()=>stable()&&this.nativeVoiceRun===next&&!next.abort.signal.aborted&&pref.scope.join(',')===scope.join(',');
        if(!this.localReactions.authorizeAutomaticVoice(holder,next.controlId,scope)||
          !await voice.start(this.backgroundRoomId,next.epoch,next.controlId,scope,next.abort.signal,allowed)){
          if(this.nativeVoiceRun===next){this.stopNativeVoice();this.nativeVoiceStatus='unavailable';this.nativeVoiceNext=this.nowMs()+5000;}
          return;
        }
        if(!allowed()){this.stopNativeVoice();return;}
        // Once per real room only. A restart or a native/web handoff never
        // replays an old introduction, viewer event or previously sent WAV.
        const greet=scope.includes('welcome')&&await pref.claimWelcome();
        if(greet&&allowed())this.localReactions.welcomeOwner(holder,next.controlId,false);
        run=next;
      }
      const active=run;
      const allowed=()=>stable()&&this.nativeVoiceRun===active&&!active.abort.signal.aborted&&pref.scope.join(',')===active.scope.join(',');
      if(!await voice.ping(this.backgroundRoomId,active.epoch,active.controlId,allowed)){this.stopNativeVoice();return;}
      if(this.nativeVoiceStatus!=='played')this.nativeVoiceStatus='active';
      const result=await voice.next(this.backgroundRoomId,active.epoch,active.controlId,()=>{
        const event=this.localReactions.nextAutomaticVoice(holder,active.controlId);return event?autoVoiceLine(event,this.currentLocale()):null;
      },active.abort.signal,allowed);
      if(result.status!=='wave'){if(result.status==='silent'&&result.reason)this.nativeVoiceStatus='unavailable';return;}
      const bytes=voice.takeNativeWave(this.backgroundRoomId,active.controlId,result.handle,allowed);
      try{
        if(bytes&&allowed()){
          const ok=await this.nativeVoicePlayer.play(bytes,active.abort.signal,allowed);
          if(allowed())this.nativeVoiceStatus=ok?'played':'unavailable';
        }
      }finally{voice.done(this.backgroundRoomId,active.controlId,result.handle);}
    })().catch(()=>{this.stopNativeVoice();this.nativeVoiceStatus='unavailable';}).finally(()=>{
      this.nativeVoicePending=false;if(prior!==this.nativeVoiceStatus&&!this.disposed)this.postStateUpdated(false);
    });
  }
  private backgroundVisualActive(){
    const status=this.localReactions.status();
    return this.canMaintainBackground()&&status.automatic===true&&status.mode==='live'&&(!this.capturePanelId||this.operatorSuspended);
  }
  private touchCaptureOperator(owner:string){
    if(owner===this.capturePanelId)this.operatorDeadline=this.nowMs()+20_000;
  }
  private maintainBackground(){
    const now=this.nowMs();
    if(this.capturePanelId&&this.operatorDeadline&&now>this.operatorDeadline&&this.captureOutput?.status().phase==='ready'){
      const rehearsal=this.captureRehearsal;
      const keep=this.canMaintainBackground()&&this.localReactions.transferAutomaticOwner(this.backgroundRoomId);
      this.clearCaptureOwner(keep);this.captureRehearsal=rehearsal;this.captureOutput.pauseVisualChanges?.();this.postStateUpdated(false);
    }
    if(!this.canMaintainBackground()){
      if(this.defaultLiveRoom.paused&&this.localReactions.status().automatic)this.localReactions.stop();
      return;
    }
    const owner=this.capturePanelId??this.backgroundRoomId,epoch=this.backgroundEpoch,generation=this.captureGeneration,source=this.localReactions.sourceBinding;
    if(this.defaultLiveRoom.granted&&this.localReactions.transferAutomaticOwner(owner))return;
    if(this.localReactions.status().armed&&!this.localReactions.status().automatic||this.backgroundPending||now<this.nextBackgroundAttempt)return;
    this.backgroundPending=true;this.nextBackgroundAttempt=now+4000;
    const allowed=()=>epoch===this.backgroundEpoch&&generation===this.captureGeneration&&source===this.localReactions.sourceBinding&&
      owner===(this.capturePanelId??this.backgroundRoomId)&&this.canMaintainBackground();
    void (async()=>{
      const observed=await this.localReactions.verifyDefaultRoom();
      if(!allowed()||observed.mode!=='live')return;
      // Migrate older opted-in installations which already selected and
      // started today's capture. The user's anonymous interaction preference
      // is not a speech credential or permission to expose names.
      if(!this.defaultLiveRoom.granted&&!await this.defaultLiveRoom.allow())return;
      if(allowed()&&this.defaultLiveRoom.granted&&await this.localReactions.resumeDefaultRoom(owner,()=>allowed()&&this.defaultLiveRoom.granted)){
        if((!this.capturePanelId||this.operatorSuspended)&&await this.defaultLiveRoom.claimWelcome()&&allowed())this.localReactions.greetOwnerVisual(owner);
        this.postStateUpdated(false);
      }
    })().catch(()=>{}).finally(()=>{this.backgroundPending=false;});
  }
  private defaultSelectedOffice(){
    return readCaptureOfficeLayout({schema:1,theme:this.prefs.activeTheme,atmosphere:this.prefs.atmosphereMode,weather:this.prefs.weatherMode,
      tokenPoint:this.tokenPoint,versionBoardPlacement:null,movieBoardPlacements:null,photoLayout:null,officeFixtures:null,displayInventory:null});
  }
  /** An explicitly saved running intent can activate only the local read-only
   * projection. Restarts never recreate an owner panel or a speech grant. */
  private async restoreSavedCapture(){
    if(this.captureStarting||this.disposed)return;
    const generation=++this.captureGeneration;this.captureStarting=true;
    try{
      const plan=await this.captureKeys.readResume();
      if(this.disposed||generation!==this.captureGeneration)return;
      if(!plan){if(await this.captureKeys.hasPendingRunMarker())this.captureRecoveryError='key-unavailable';return;}
      this.clearCaptureOwner();this.captureRehearsal=plan.rehearsal;
      const output=this.captureServer(),result=await output.restore(plan);
      if(this.disposed||generation!==this.captureGeneration)return;
      this.captureRecoveryError=result.error;
      if(result.phase!=='ready'){this.clearCaptureOwner();await this.captureKeys.rememberStopped();}
      else if(!plan.rehearsal&&!this.captureOfficeLayout&&this.localReactions.status().configured&&this.localReactions.publicFixedEnabled){
        // Legacy generic-office capture had no saved editor geometry. Preserve
        // exactly its pre-existing default projection; do not choose or inspect a
        // different document. Existing explicit editor layouts are untouched.
        const defaultOffice=this.defaultSelectedOffice();
        if(defaultOffice)await this.writeCaptureOfficeLayout(defaultOffice,()=>generation===this.captureGeneration&&this.captureOutput?.status().phase==='ready');
      }
    }catch{this.captureRecoveryError='key-unavailable';}
    finally{this.captureStarting=false;}
  }
  private reactionRoomBlock(phase=this.captureOutput?.status().phase):LocalReactionArmBlock|null{
    if(this.companionTakeover)return 'takeover';
    if(this.captureTheme()!=='startup_office'||this.prefs.viewMode!=='office'||this.prefs.redactMode)return 'office-required';
    if(phase!=='ready')return 'capture-not-ready';
    if(this.captureRehearsal)return 'rehearsal';
    return null;
  }
  private liveReactionAllowed(phase=this.captureOutput?.status().phase,automatic=false){
    return !this.disposed&&this.reactionRoomBlock(phase)===null&&
      (!automatic||this.session.snapshot.runtime.connected&&this.session.snapshot.initialSyncComplete);
  }
  private async observeDefaultVoiceRoomEnd(){
    if(this.disposed||!this.defaultOwnerVoice.needsEndedProof&&!this.defaultLiveRoom.needsEndedProof)return;
    const observed=await this.localReactions.verifyDefaultRoom();
    if(!this.disposed&&observed.mode==='ended'){await this.defaultOwnerVoice.observeEnded(observed.at);await this.defaultLiveRoom.observeEnded(observed.at);}
  }
  private observedVoiceNameEpoch=0;
  private maintainPublicGuestDisplay(){
    const current=this.captureOfficeLayout;
    const allowed=()=>!!current&&this.captureOfficeLayout===current&&this.canMaintainBackground()&&this.defaultLiveRoom.granted&&
      this.localReactions.status().automatic===true&&this.localReactions.status().mode==='live';
    const active=allowed()&&this.defaultPublicGuests.active(current);
    this.localReactions.setRememberedGuestHidden(allowed()&&this.defaultPublicGuests.paused(current));
    this.localReactions.setDurablePublicGuests(active);
    if(active||!allowed()||!this.defaultPublicGuests.configured||this.publicGuestPending)return;
    this.publicGuestPending=true;void this.defaultPublicGuests.ensure(current,allowed).then(ok=>{
      if(ok&&allowed()){this.localReactions.setDurablePublicGuests(true);this.postStateUpdated(false);}
    }).catch(()=>{}).finally(()=>{this.publicGuestPending=false;});
  }
  private currentReaction(){
    this.maintainBackground();this.maintainPublicGuestDisplay();
    const phase=this.captureOutput?.status().phase;
    const status=this.localReactions.status(),allowed=this.liveReactionAllowed(phase,status.automatic===true);
    if(!allowed&&status.armed)this.localReactions.stop();
    if(this.autoOwnerVoice.busy&&(!allowed||!status.automatic||status.mode!=='live'||!this.localReactions.publicFixedEnabled)){
      this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();
    }
    const cue=this.localReactions.read();
    const nameEpoch=this.localReactions.publicNameEpoch;
    if(nameEpoch!==this.observedVoiceNameEpoch){
      this.observedVoiceNameEpoch=nameEpoch;this.stopNativeVoice();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();
    }
    this.maintainNativeVoice();
    const room=this.localReactions.status(),now=this.nowMs(),theme=this.captureTheme();
    if(!allowed||!room.automatic||room.mode!=='live'||!this.localReactions.publicFixedEnabled){
      if(this.captureOwner.cancelVirtual(now))this.postStateUpdated(false);
    }else if(this.captureOfficeLayout&&theme==='startup_office'){
      if(this.ownerSofa.resting&&this.captureOwner.cancelVirtual(now))this.postStateUpdated(false);
      const holder=this.capturePanelId??this.backgroundRoomId;
      const move=this.localReactions.takeOwnerVirtualMove(holder);
      if(move){
        const result=this.captureOwner.requestVirtualMove(move.facility,theme,now,this.capturePhotoLayout?.floor,
          officeThemeWithLayout(getThemeConfig(theme),this.capturePhotoLayout).officeInteractions,this.ownerSofa.resting);
        const status=this.captureOwner.virtualStatus(theme,now,this.ownerSofa.resting);
        this.localReactions.publishOwnerVirtualAnswer(holder,formatOwnerMoveAnswer(result,move.facility,status,this.currentLocale(),move.nickname));
        this.postStateUpdated(false);
      }
      const question=this.localReactions.takeOwnerStateQuestion(holder);
      if(question&&this.localReactions.publishOwnerVirtualAnswer(holder,
        formatOwnerStateAnswer(this.captureOwner.virtualStatus(theme,now,this.ownerSofa.resting),this.currentLocale(),question.nickname))){
        this.postStateUpdated(false);
      }
    }
    if(this.captureOfficeLayout){
      const guest=this.localReactions.guestView().liveGuests;
      const signature=JSON.stringify([this.localReactions.publicViewerWelcome()?.startsAt,guest?.map(g=>[g.slot,g.code,g.enteredAt,g.expiresAt,g.effectAt])]);
      if(signature!==this.anonymousRoomSignature){this.anonymousRoomSignature=signature;this.postStateUpdated(false);}
    }
    return cue;
  }

  private readonly liveAdvisor=new AdvisorLiveController();
  private advisorContext(){
    const owner=this.capturePanelId,now=this.nowMs(),snapshot=this.session.snapshot;
    const room=owner&&this.liveReactionAllowed(undefined,true)?this.localReactions.advisorRoom(owner):null;
    const visibleIds=room?liveOfficeCoworkerIds(snapshot):[];
    const stock=room&&owner?this.localReactions.readFixed(owner,visibleIds):null;
    return {now,owner,capture:this.captureGeneration,room,snapshot,visibleIds,
      occupied:!!stock||this.autoOwnerVoice.audioInFlight||this.roomOwnerVoice.busy||Boolean(this.localReactions.publishedAnswer())};
  }
  private readonly captureHelperAliases=new AnonymousOfficeHelpers();
  private publicPhotoVisits(now:number){
    const source=this.capturePhotoVisits,snapshot=this.session.snapshot;
    if(!source||this.photoMedia.mode==='off'||!snapshot.runtime.connected||!snapshot.initialSyncComplete||this.companionTakeover||this.prefs.redactMode||
      this.captureTheme()!=='startup_office'||this.prefs.viewMode!=='office'||this.captureOutput?.status().phase!=='ready')return null;
    const roster=liveOfficeCoworkerIds(snapshot);
    if(roster.length!==source.roster.length||roster.some((id,i)=>id!==source.roster[i]))return null;
    const plan=this.capturePhotoLayout??photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT);
    if(!plan)return null;
    const frame=safeOfficePhotoFrame(source.frame,plan,now);
    if(!frame)return null;
    const busy=officeWorkItemOwners(snapshot);
    const traces=frame.traces.filter(t=>t.phase==='return'||idleForOfficeBreak(snapshot.bots[roster[t.slot-1]],snapshot,busy));
    return traces.length?{at:frame.at,anchor:frame.anchor,traces,...(traces.some(t=>t.phase==='out'&&t.slot===frame.cardSlot)?{cardSlot:frame.cardSlot,productIndex:frame.productIndex}:{})}:null;
  }
  private currentLiveProjection(){
    const room=safeLocalReaction(this.currentReaction(),this.nowMs());
    const allowed=this.liveReactionAllowed()&&this.localReactions.publicFixedEnabled;
    if(!allowed)this.localReactions.clearFixed();
    const manual=allowed&&this.capturePanelId?this.localReactions.readFixed(this.capturePanelId,liveOfficeCoworkerIds(this.session.snapshot)):null;
    const reaction=allowed?(manual??(room?.kind==='enter'&&!this.localReactions.publicWelcome()?null:room)??this.localReactions.publicAnswerFallback()):null;
    const photoVisitors=this.publicPhotoVisits(this.nowMs());
    const theme=this.captureTheme(),sharedToken=this.currentTokenBoard(theme),tokenBoard=captureLayoutToken(this.captureOfficeLayout,sharedToken);
    const photoMedia=!this.prefs.redactMode&&!this.companionTakeover?publicPhotoMedia(this.photoMedia,photoVisitors?.productIndex,this.nowMs()):undefined;
    const {liveGuests,liveTransfers,ownerVisit,reactionFeedback,roomVote}=this.visualState(true);
    const projectedOwner=this.captureOwner.get(theme,this.nowMs());
    const ownerPose=this.ownerSofa.resting&&!(projectedOwner?.kind==='roam'&&projectedOwner.sofa)?null:projectedOwner;
    return {locale:this.currentLocale(),qqMusic:publicQqMusic(this.integrations.music(),this.nowMs()),publicAnswer:allowed?this.localReactions.publishedAnswer():null,scene:projectOfficeForLive(this.session.snapshot,{
      theme,atmosphere:this.captureOfficeLayout?.atmosphere??this.prefs.atmosphereMode,weather:this.captureOfficeLayout?.weather??this.prefs.weatherMode,appearances:this.prefs.botAppearances,
      showBotLevels:this.lastSettings.showBotLevels,showOfficeRegionLabels:this.lastSettings.showOfficeRegionLabels,rpgProfiles:this.rpgStore.profiles,deskKeepsakes:this.deskKeepsakes,
      liveGuests,liveTransfers,ownerVisit,reactionFeedback,roomVote,festivePaused:this.companionTakeover,ownerSofaRest:this.ownerSofa.resting,
      owner:ownerPose,tokenBoard,versionBoard:this.visibleVersionBoard(),versionBoardPlacement:this.captureVersionBoardPoint,movieBoardPlacements:this.captureMovieBoardPlacements,photoLayout:this.capturePhotoLayout?.placement,officeFixtures:this.capturePhotoLayout?.fixtures,displayInventory:this.captureDisplayInventory,photoVisitors,photoMedia,photoStudio:visibleStudioSetting(this.photoMedia,!this.prefs.redactMode&&!this.companionTakeover),photoAlbum:!this.prefs.redactMode&&!this.companionTakeover&&theme==='startup_office'?this.photoAlbum.view():undefined,showMovieBillboards:this.lastSettings.showMovieBillboards,approvedMoviePosters:moviePosterDisplay(this.moviePosters),deliveryPreview:this.deliveryPreviews.read(),publicDialogues:this.deliveryPreviews.dialogues,
      deliveryShowcase:this.lastSettings.showDeliveryShowcase&&this.deliveryPreviews.showcase!==undefined&&!this.prefs.redactMode&&!this.companionTakeover&&theme==='startup_office'&&this.prefs.viewMode==='office'?(this.deliveryPreviews.showcase??[]):undefined,
      deliveryPreviewReady:this.deliveryPreviews.enabled&&!this.prefs.redactMode&&!this.companionTakeover,reaction,viewerWelcome:allowed?this.localReactions.publicViewerWelcome():null,
      reactionPulse:allowed&&!manual?this.localReactions.ownerPulse():null,
      advisor:this.liveAdvisor.read(this.advisorContext()),
    },this.captureHelperAliases,this.nowMs())};
  }

  private registerHandlers(): void {
    this.disposables.push(
      this.orca.panels.handle('botWorld.liveOfficeScene',(_input,ctx)=>{
        const scene=this.currentLiveProjection();
        const mediaViewScope=canControlCapture(ctx?.panel)&&!ctx.signal?.aborted?this.mediaViewScope():undefined;
        return panelJson({...scene,...(mediaViewScope?{mediaViewScope}:{})});
      }),
      this.orca.panels.handle('botWorld.deliveryMediaPart',(input,ctx)=>{
        if(this.disposed||this.prefs.redactMode||this.companionTakeover||!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return null;
        return this.deliveryPreviews.mediaPart(input);
      }),
      this.orca.panels.handle('botWorld.photoAlbumFrame',(input,ctx)=>{
        if(this.disposed||this.prefs.redactMode||this.companionTakeover||!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!this.photoAlbum.configured)return null;
        return privateStudioAlbumFrame(input,this.photoAlbum.view(),this.nowMs());
      }),
      this.orca.panels.handle('botWorld.photoMediaEdit',(input,ctx)=>{
        const action=readPhotoMediaCommand(input);
        if(!action||!canControlCapture(ctx?.panel)||ctx.signal?.aborted||this.disposed||this.prefs.redactMode)return false;
        const write=this.photoMediaQueue.then(async()=>{
          if(this.disposed||ctx.signal?.aborted||this.prefs.redactMode||!photoMediaCommandAllowed(this.photoMedia,action))return false;
          if(action.op==='albumMode'&&!this.photoAlbum.configured)return false;
          let next=applyPhotoMedia(this.photoMedia,action);
          if(action.op==='albumMode'&&action.mode==='paused'){
            const pin=this.photoAlbum.pin();if(!pin)return false;
            next={...next,album:{mode:'paused',pin}};
          }else if(action.op==='studio'&&this.photoAlbum.configured)next={...next,album:{mode:'manual'}};
          try{await this.orca.storage.set(PHOTO_MEDIA_STORE,next as unknown as JsonValue);}
          catch{return false;}
          this.photoMedia=next;this.photoAlbum.setPreference(next.album);
          if(next.mode==='off')this.capturePhotoVisits=null;
          this.postStateUpdated();return true;
        });
        this.photoMediaQueue=write.then(()=>{},()=>{});
        return write;
      }),
      this.orca.panels.handle('botWorld.moviePosterEdit',(input,ctx)=>{
        const cmd=readMoviePosterCommand(input);
        if(!cmd||!canControlCapture(ctx?.panel)||ctx.signal?.aborted||this.disposed||this.prefs.redactMode)return false;
        const write=this.moviePosterQueue.then(async()=>{
          if(this.disposed||ctx.signal?.aborted||this.prefs.redactMode)return false;
          const next=applyMoviePosterCommand(this.moviePosters,cmd);
          try{await this.orca.storage.set(MOVIE_POSTER_STORE,next as unknown as JsonValue);}
          catch{return false;}
          this.moviePosters=next;this.postStateUpdated();return true;
        });
        this.moviePosterQueue=write.then(()=>{},()=>{});
        return write;
      }),
      this.orca.panels.handle('botWorld.moveTokenBoard',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!this.tokenUsage.shown||this.prefs.activeTheme!=='startup_office'||
          !input||Object.keys(input).length!==1||!Object.hasOwn(input,'point'))return false;
        const next=input.point===null?TOKEN_BOARD_DEFAULT:exactTokenBoard(input.point);
        if(!next)return false;
        const write=this.tokenPositionQueue.then(async()=>{
          if(this.disposed||ctx.signal?.aborted||!this.tokenUsage.shown||this.prefs.activeTheme!=='startup_office')return false;
          if(this.capturePhotoLayout&&this.captureOutput?.status().phase==='ready'&&
            !officePropClear(STATIC_OFFICE_PROPS.tokenBoard,next,[this.capturePhotoLayout.photo.depth]))return false;
          if(this.tokenPoint[0]===next[0]&&this.tokenPoint[1]===next[1])return true;
          try{await this.orca.storage.set(TOKEN_BOARD_STORE,[next[0],next[1]]);}
          catch{return false;}
          this.tokenPoint=next;this.postStateUpdated();return true;
        });
        this.tokenPositionQueue=write.then(()=>{},()=>{});
        return write;
      }),
      this.orca.panels.handle('botWorld.setOwnerVisits',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||this.disposed||ctx.signal?.aborted||!input||typeof input!=='object'||
           Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'enabled')||typeof input.enabled!=='boolean')return false;
        this.receiptWatermark=0;this.visits.enabled=input.enabled;this.visits.clear();
        this.postStateUpdated();return true;
      }),
      this.orca.panels.handle('botWorld.setLiveGuests',async(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.panel.id!==this.capturePanelId||this.disposed||ctx.signal?.aborted||
          !input||typeof input!=='object'||Array.isArray(input)||!Object.hasOwn(input,'enabled')||typeof input.enabled!=='boolean'||
          Object.keys(input).some(k=>k!=='enabled'&&k!=='capacity')||
          input.capacity!==undefined&&input.capacity!==20&&input.capacity!==30)return false;
        if(!input.enabled){this.localReactions.setDurablePublicGuests(false);this.localReactions.setGuests(ctx.panel.id,false);this.localReactions.clearGuests();
          if(this.defaultPublicGuests.configured)await this.defaultPublicGuests.pause(this.captureOfficeLayout);
          if(!this.localReactions.publicThanksNamesConfigured){this.stopNativeVoice();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();}}
        else{
          if(!this.liveReactionAllowed(undefined,true)||!this.localReactions.setGuests(ctx.panel.id,true,input.capacity))return false;
          if(this.defaultPublicGuests.configured)await this.defaultPublicGuests.allowSelected(this.captureOfficeLayout,()=>!ctx.signal?.aborted&&ctx.panel.id===this.capturePanelId&&this.liveReactionAllowed(undefined,true));
        }
        this.postStateUpdated();return true;
      }),
      this.orca.panels.handle('botWorld.setDeliveryShowcase',async(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||this.disposed||ctx.signal?.aborted||!input||typeof input!=='object'||
          Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'enabled')||typeof input.enabled!=='boolean')return false;
        if(input.enabled&&(this.prefs.redactMode||this.companionTakeover||this.prefs.activeTheme!=='startup_office'||this.prefs.viewMode!=='office'))return false;
        // Only change this persistent opt-in. Never enable a registry or expand its approval scope.
        try{
          await this.orca.settings.set('showDeliveryShowcase',input.enabled);
          // Some hosts deliver the settings event after the request resolves.
          // Serialize the readback with that event; never derive consent from the click alone.
          this.settingsUpdateQueue=this.settingsUpdateQueue.then(async()=>{
            if(this.disposed||this.lastSettings.showDeliveryShowcase===input.enabled)return;
            const saved=await this.orca.settings.get().catch(()=>null);
            if(this.disposed)return;
            this.lastSettings.showDeliveryShowcase=saved?.showDeliveryShowcase===true;
            this.deliveryPreviews.configure(saved);
            this.postStateUpdated();
          }).catch(()=>{});
          await this.settingsUpdateQueue;
          return !this.disposed&&this.lastSettings.showDeliveryShowcase===input.enabled;
        }catch{return false;}
      }),
      this.orca.panels.handle('botWorld.setOwnerSofaRest',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!input||
          typeof input.resting!=='boolean'||Object.keys(input).length!==1)
          throw makeHostError('invalid_params','Private manual sofa action only');
        const resting=input.resting;
        const write=this.ownerSofaQueue.then(async()=>{
          if(ctx.signal?.aborted)return this.ownerSofa;
          const next=nextOwnerSofaSetting(this.ownerSofa,resting);
          if(next===this.ownerSofa)return next;
          await this.orca.storage.set(OWNER_SOFA_STORAGE_KEY,next as unknown as JsonValue);
          this.ownerSofa=next;this.postStateUpdated();return next;
        });
        this.ownerSofaQueue=write.then(()=>{},()=>{});
        return write;
      }),
      this.orca.panels.handle('botWorld.qqMusicStatus',(_input,ctx)=>canControlCapture(ctx?.panel)&&!ctx.signal?.aborted?this.integrations.music():{state:'offline'}),
      this.orca.panels.handle('botWorld.refreshLocalCompanion',(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return false;
        this.integrations.resetCompanion();return true;
      }),
      this.orca.panels.handle('botWorld.companionPreview',async(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return null;
        const service=this.integrations.companion;
        const signal=ctx.signal?AbortSignal.any([ctx.signal,service.signal]):service.signal;
        const result=await service.preview.read(signal);
        if(signal.aborted)return null;
        if(result.takeover){this.companionTakeover=true;this.localReactions.stop();this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.captureCue=null;this.captureOutput?.pauseVisualChanges();service.manual.close(ctx.panel.id);}
        else if(result.status==='ready'||result.status==='empty'){this.companionTakeover=false;service.manual.arm(ctx.panel.id);}
        return result;
      }),
      this.orca.panels.handle('botWorld.companionTestAction',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||!input||typeof input!=='object'||Array.isArray(input)||ctx.signal?.aborted)return null;
        const {manual,signal:settingsSignal}=this.integrations.companion;
        const id=ctx.panel.id,signal=ctx.signal?AbortSignal.any([ctx.signal,settingsSignal]):settingsSignal;
        if(input.op==='close'&&Object.keys(input).length===1){manual.close(id);return null;}
        if(this.companionTakeover)return {status:'locked'};
        if(input.op==='prepare'&&Object.keys(input).length===2&&Object.hasOwn(input,'value')){
          if(input.value?.kind==='music')return {status:'invalid'};
          return manual.prepare(id,input.value,signal);
        }
        if(input.op==='commit'&&Object.keys(input).length===2&&Object.hasOwn(input,'handle'))return manual.commit(id,input.handle,signal);
        if(input.op==='voice'&&Object.keys(input).length===1)return manual.voice(id,signal);
        return {status:'invalid'};
      }),
      this.orca.panels.handle('botWorld.ownerVoice',(input,ctx)=>{
        const cmd=readOwnerVoiceCommand(input),silent={status:'silent' as const};
        if(!cmd||this.disposed||!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return silent;
        const owner=ctx.panel.id,service=this.roomOwnerVoice,signal=ctx.signal??new AbortController().signal;
        const allow=(kind:OwnerVoiceKind)=>{
          if(this.disposed||signal.aborted||this.autoOwnerVoice.busy||this.nativeVoicePlayer.active||this.companionTakeover||this.prefs.activeTheme!=='startup_office'||
            this.prefs.viewMode!=='office'||this.prefs.redactMode)return false;
          const phase=this.captureOutput?.status().phase;
          if(kind==='manual')return (!phase||phase==='stopped')&&!this.localReactions.status().armed;
          return owner===this.capturePanelId&&this.liveReactionAllowed(phase)&&this.localReactions.status().mode==='live';
        };
        if(cmd.op==='cancel'){service.cancel(owner);return silent;}
        if(cmd.op==='status')return {status:'status' as const,configured:service.configured===true,canManual:allow('manual'),canRoom:allow('gift')};
        if(cmd.op==='prepare'){
          if(cmd.kind==='manual')return service.prepare(owner,{kind:'manual',text:OWNER_VOICE_COPY[this.currentLocale()].line},allow);
          const slot=this.localReactions.voiceOffer(owner,cmd.at);
          if(!slot)return silent;
          const text=slot.kind==='gift'?LOCAL_REACTION_LINES[this.currentLocale()].gift:slot.answer;
          if(!text)return silent;
          const prepared=service.prepare(owner,{kind:slot.kind,text},allow);
          if(prepared.status==='prepared')this.localReactions.consumeVoiceOffer(owner,cmd.at);
          return prepared;
        }
        if(cmd.op==='commit')return service.commit(owner,cmd.ticket,signal,allow);
        if(cmd.op==='part')return service.part(owner,cmd.handle,cmd.offset,allow);
        return silent;
      }),
      this.orca.panels.handle('botWorld.autoOwnerVoice',async(input,ctx)=>{
        const cmd=readAutoVoiceCommand(input),voice=this.autoOwnerVoice,pref=this.defaultOwnerVoice;
        if(!cmd||this.disposed||!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return autoSilent;
        const owner=ctx.panel.id,epoch=this.voiceCaptureEpoch,signal=ctx.signal??new AbortController().signal;
        const baseAllowed=()=>!this.disposed&&!signal.aborted&&!!epoch&&epoch===this.voiceCaptureEpoch&&owner===this.capturePanelId&&!this.nativeVoicePlayer.active&&
          this.liveReactionAllowed(undefined,true)&&this.localReactions.publicFixedEnabled;
        const allowed=()=>{
          const status=this.localReactions.status();
          return baseAllowed()&&status.automatic===true&&status.mode==='live';
        };
        const stopAll=()=>{
          this.stopNativeVoice();this.backgroundEpoch++;this.defaultVoiceResume=null;voice.stop();this.localReactions.clearAutomaticVoice();
        };
        if(cmd.op==='resumeDefault'){
          const capture=this.captureGeneration,epoch=this.backgroundEpoch;
          const canResume=()=>baseAllowed()||!signal.aborted&&capture===this.captureGeneration&&epoch===this.backgroundEpoch&&this.backgroundVisualActive()&&(!this.capturePanelId||owner===this.capturePanelId);
          if(!canResume()||this.defaultLiveRoom.paused||!voice.configured||!pref.paused||!await voice.canRemember(signal)||!canResume())return autoSilent;
          return await pref.resume()?{status:'saved' as const}:autoSilent;
        }
        if(cmd.op==='enrollEntry'){
          // This first-run request is sent only from the trusted private Live
          // Mode entry gesture, after the remembered office is owned.
          if(!baseAllowed()||!voice.configured||!pref.canEnrollFromEntry||!await voice.canRemember(signal)||!baseAllowed())return autoSilent;
          return await pref.enrollFromEntry()?{status:'saved' as const}:autoSilent;
        }
        if(cmd.op==='saveDefault'){
          // Only the private configuration surface sends this after the owner's
          // explicit durable consent. It can be configured quietly when off air.
          if(!voice.configured||!pref.ready||!await voice.canRemember(signal)||signal.aborted)return autoSilent;
          stopAll();return await pref.save(cmd.scope)&&!signal.aborted?{status:'saved' as const}:autoSilent;
        }
        if(cmd.op==='forgetDefault'){
          stopAll();return await pref.forget()?{status:'saved' as const}:autoSilent;
        }
        if(cmd.op==='pauseDefault'){
          if((owner!==this.capturePanelId||!epoch)&&!(this.capturePanelId===null&&this.backgroundVisualActive()))return autoSilent;
          stopAll();return await pref.pause()?{status:'saved' as const}:autoSilent;
        }
        if(cmd.op==='status'){
          // This only returns the private category preference and room readiness;
          // unlike autoResume it never arms visuals or creates a gateway session.
          let resumeReady=false;
          if(pref.scope.length&&baseAllowed()&&voice.configured){
            const observed=await this.localReactions.verifyDefaultRoom();
            if(observed.mode==='ended'&&pref.paused)await pref.observeEnded(observed.at);
            resumeReady=baseAllowed()&&!pref.paused&&!this.defaultLiveRoom.paused&&observed.mode==='live';
          }
          const phase=this.captureOutput?.status().phase;
          const captureGate=phase!=='ready'?'not-ready':!this.capturePanelId?'unowned':owner!==this.capturePanelId?'other':baseAllowed()?'owner':'blocked';
          return {status:'autoStatus' as const,configured:voice.configured,eligible:allowed(),active:allowed()&&voice.active(owner,epoch),
            captureGate,defaultScope:[...pref.scope],pausedForRoom:pref.paused,resumeReady,canEnrollEntry:baseAllowed()&&voice.configured&&pref.canEnrollFromEntry};
        }
        if(!('controlId' in cmd))return autoSilent;
        const controlId=cmd.controlId;
        const stop=()=>{
          if(this.defaultVoiceResume?.owner===owner&&this.defaultVoiceResume.controlId===controlId){
            if(this.defaultVoiceResume.openedRoom&&!this.defaultLiveRoom.granted)this.localReactions.pause(owner);
            this.defaultVoiceResume=null;
          }
          voice.stop(owner,controlId);this.localReactions.clearAutomaticVoice(owner,controlId);return autoSilent;
        };
        if(cmd.op==='autoStop'||!epoch)return stop();
        if(cmd.op==='autoResume'){
          const scope=pref.scope;
          if(!scope.length||pref.paused||this.defaultLiveRoom.paused||!baseAllowed()||!voice.configured||this.roomOwnerVoice.busy||this.defaultVoiceResume||voice.active(owner,epoch))return autoSilent;
          const run={owner,controlId,epoch,openedRoom:false};this.defaultVoiceResume=run;
          const stillAllowed=()=>this.defaultVoiceResume===run&&baseAllowed()&&!pref.paused&&!this.defaultLiveRoom.paused&&pref.scope.join(',')===scope.join(',')&&!this.roomOwnerVoice.busy;
          const alreadyAutomatic=allowed();
          let success=false;
          try{
            if(!await this.localReactions.resumeDefaultRoom(owner,stillAllowed))return autoSilent;
            run.openedRoom=!alreadyAutomatic;
            if(!stillAllowed()||!allowed()||!await voice.start(owner,epoch,controlId,scope,signal,()=>stillAllowed()&&allowed()))return autoSilent;
            if(!stillAllowed()||!allowed()||!this.localReactions.authorizeAutomaticVoice(owner,controlId,scope))return stop();
            success=true;
            if(scope.includes('welcome')&&await pref.claimWelcome()&&baseAllowed())this.localReactions.welcomeOwner(owner,controlId,!this.defaultLiveRoom.granted);
            return {status:'active' as const};
          }finally{
            if(this.defaultVoiceResume===run){
              this.defaultVoiceResume=null;
              if(!success&&run.openedRoom&&!this.defaultLiveRoom.granted)this.localReactions.pause(owner);
            }
          }
        }
        if(!allowed())return stop();
        // Retain the explicit session-only request for legacy private clients.
        if(cmd.op==='autoStart'){
          const startAllowed=()=>allowed()&&!this.roomOwnerVoice.busy;
          if(!await voice.start(owner,epoch,controlId,cmd.scope,signal,startAllowed))return autoSilent;
          if(!allowed()||!this.localReactions.authorizeAutomaticVoice(owner,controlId,cmd.scope))return stop();
          return {status:'active' as const};
        }
        if(cmd.op==='autoPing')return await voice.ping(owner,epoch,controlId,allowed)?{status:'active' as const}:stop();
        if(cmd.op==='autoNext')return voice.next(owner,epoch,controlId,()=>{
          const event=this.localReactions.nextAutomaticVoice(owner,controlId);
          return event?autoVoiceLine(event,this.currentLocale()):null;
        },signal,allowed);
        if(cmd.op==='autoPart')return voice.part(owner,controlId,cmd.handle,cmd.offset,allowed);
        if(cmd.op==='autoDone')voice.done(owner,controlId,cmd.handle);
        return autoSilent;
      }),
      this.orca.panels.handle('botWorld.localRoomReaction',async(input,ctx)=>{
        // Only the operator controls this independent display. No capture HTTP
        // method, audience event, backend confirmation, or raw input can arm it.
        const cmd=readLocalReactionCommand(input);
        if(!cmd||this.disposed||!canControlCapture(ctx?.panel)||ctx.signal?.aborted)return null;
        const owner=ctx.panel.id,phase=this.captureOutput?.status().phase;
        const owns=owner===this.capturePanelId;
        if(owns)this.touchCaptureOperator(owner);
        if(cmd.op==='pauseBackground'){
          if(!this.canMaintainBackground()||!this.backgroundVisualActive()||this.capturePanelId!==null&&!owns)return null;
          this.stopNativeVoice();this.backgroundEpoch++;this.localReactions.stop();this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();
          await this.defaultLiveRoom.pause();this.postStateUpdated(false);return {status:this.localReactions.status(),reaction:null};
        }
        if(cmd.op==='resumeBackground'){
          const generation=this.captureGeneration,epoch=this.backgroundEpoch,source=this.localReactions.sourceBinding;
          const allowed=()=>!ctx.signal?.aborted&&generation===this.captureGeneration&&epoch===this.backgroundEpoch&&source===this.localReactions.sourceBinding&&this.backgroundEligible()&&(!this.capturePanelId||owns);
          if(!allowed()||!this.defaultLiveRoom.paused||(await this.localReactions.verifyDefaultRoom()).mode!=='live'||!allowed())return null;
          if(!await this.defaultLiveRoom.allow()||!allowed())return null;
          this.nextBackgroundAttempt=0;this.maintainBackground();this.postStateUpdated(false);return {status:this.localReactions.status(),reaction:null};
        }
        const status=this.localReactions.status();
        if(cmd.op==='setAdvisor'){
          if(!owns||!cmd.confirmVisuals)return null;
          const input=this.advisorContext();
          if(!this.liveAdvisor.set(input,cmd.botId))return null;
          return {status,reaction:this.currentReaction(),advisorAssigned:this.liveAdvisor.assigned(input)};
        }
        if(cmd.op==='clearFixed'){this.localReactions.clearFixed(owner);return null;}
        if(cmd.op==='showFixed'){
          if(!owns||!this.liveReactionAllowed(phase)||!this.session.snapshot.runtime.connected||!this.session.snapshot.initialSyncComplete)return null;
          const ids=liveOfficeCoworkerIds(this.session.snapshot);
          const botId=cmd.action==='office'?(cmd.botId??ids[0]):undefined;
          if(botId&&!ids.includes(botId)||!this.localReactions.showFixed(owner,cmd.action,botId))return null;
          return {status,reaction:this.localReactions.readFixed(owner,ids)};
        }
        const denied=(armBlock:LocalReactionArmBlock)=>({armBlock,reaction:null,
          status:{configured:status.configured,armed:false,mode:'off' as const}});
        // Tell a trusted operator why they cannot arm, without revealing the
        // other window's identity, link, status, cues or review. Never call the
        // bridge or transfer capture ownership in this branch.
        if(phase==='ready'&&!owns)return cmd.op==='status'||cmd.op==='arm'||cmd.op==='autoArm'||cmd.op==='autoEnter'||cmd.op==='autoRestore'?denied('different-capture-owner'):null;
        const armBlock=this.reactionRoomBlock(phase)??(!status.configured?'bridge-not-configured':null);
        const allowed=owns&&armBlock===null;
        if(armBlock&&(cmd.op==='arm'||cmd.op==='autoArm'||cmd.op==='status'&&status.mode!=='preview')){
          if(owns&&status.armed)this.localReactions.stop();
          return denied(armBlock);
        }
        if(cmd.op==='voteStart'||cmd.op==='voteStop'){
          if(!allowed||!this.liveReactionAllowed(phase,true)||!this.localReactions.setVote(owner,cmd.op==='voteStart'))return null;
        }
        if(cmd.op==='autoEnter'||cmd.op==='autoRestore'){
          const epoch=this.voiceCaptureEpoch;
          const stillAllowed=()=>!!epoch&&epoch===this.voiceCaptureEpoch&&owner===this.capturePanelId&&!ctx.signal?.aborted&&
            this.liveReactionAllowed(undefined,true)&&this.localReactions.publicFixedEnabled;
          if(!stillAllowed())return denied(armBlock??'office-required');
          this.stopNativeVoice();this.operatorSuspended=false;
          if(cmd.op==='autoEnter'&&!this.defaultLiveRoom.granted&&!await this.defaultLiveRoom.allow())return null;
          if(this.defaultLiveRoom.granted&&!this.defaultLiveRoom.paused&&await this.localReactions.resumeDefaultRoom(owner,()=>stillAllowed()&&this.defaultLiveRoom.granted&&!this.defaultLiveRoom.paused)&&
            stillAllowed()&&await this.defaultLiveRoom.claimWelcome()&&stillAllowed())this.localReactions.greetOwnerVisual(owner);
        }
        if(cmd.op==='autoArm'){
          if(!this.localReactions.startAuto(owner,cmd.confirmLive&&allowed&&this.liveReactionAllowed(phase,true)))return null;
          this.stopNativeVoice();this.operatorSuspended=false;
          if(!await this.defaultLiveRoom.allow()){this.localReactions.pause(owner);return null;}
        }
        if(cmd.op==='arm'&&!this.localReactions.arm(owner,cmd.confirmLive&&allowed))return null;
        if(cmd.op==='lease'&&!this.localReactions.lease(owner,allowed&&!status.automatic))return null;
        if(cmd.op==='autoLease'&&(!status.automatic||!this.localReactions.lease(owner,allowed&&this.liveReactionAllowed(phase,true)))){
          this.currentReaction();return null;
        }
        if(cmd.op==='pause'||cmd.op==='suspend'){
          if(cmd.op==='suspend'&&owns&&status.automatic&&this.canMaintainBackground()){
            this.operatorSuspended=true;this.localReactions.dropPrivateAuthority();
          }else{
            this.stopNativeVoice();this.backgroundEpoch++;
            if(!this.localReactions.pause(owner))return null;
            if(cmd.op==='pause'&&owns)await this.defaultLiveRoom.pause();
          }
          this.roomOwnerVoice.cancel(owner);this.autoOwnerVoice.stop(owner);this.liveAdvisor.reset();
          if(cmd.op==='suspend'&&owns)this.postStateUpdated(false);
        }
        const published=cmd.op==='publishAnswer'&&allowed&&this.localReactions.publishAnswer(owner,cmd.reviewId);
        if(cmd.op==='preview'&&!this.localReactions.preview(owner,!this.companionTakeover&&
           this.prefs.activeTheme==='startup_office'&&(!phase||phase==='stopped'||phase==='ready'&&owns&&this.captureRehearsal)))return null;
        const reaction=this.currentReaction(),pulse=allowed?this.localReactions.ownerPulse():null;
        const observation=this.advisorContext();
        const advisor=owns?this.liveAdvisor.read(observation):null;
        const poll=owns?this.localReactions.voteView():null;
        return {reaction,status:this.localReactions.status(),...(poll?.supported?{voteSupported:true,...(poll.view?{vote:poll.view}:{})}:{}),...(pulse?{pulse}:{}),...(armBlock?{armBlock}:{}),
          ...(owns?{advisorAssigned:this.liveAdvisor.assigned(observation),...(advisor?{advisor}:{})}:{}),
          ...(owns?{review:this.localReactions.review(owner),publicReviewEnabled:this.localReactions.publicReviewEnabled}:{}),
          ...(cmd.op==='publishAnswer'?{published}:{})};
      }),
      this.orca.panels.handle('botWorld.captureVersionBoard',(input,ctx)=>{
        // Only the owning .botworld editor mirrors a saved office. The
        // anonymous capture player and other editors are never writers.
        if(!canControlCapture(ctx?.panel)||ctx.panel.surface!=='editor'||ctx.signal?.aborted||this.captureStarting||
          ctx.panel.id!==this.capturePanelId||this.captureOutput?.status().phase!=='ready'||!input||typeof input!=='object'||Array.isArray(input))return false;
        const raw=input as Record<string,unknown>;let candidate:CaptureOfficeLayout|null=null,expected:CaptureOfficeLayout|null=null;
        if(Object.hasOwn(raw,'layout')&&Object.keys(raw).every(k=>k==='layout'||k==='expected')){
          candidate=readCaptureOfficeLayout(raw.layout);
          if(raw.expected!==undefined&&raw.expected!==null){expected=readCaptureOfficeLayout(raw.expected);if(!expected)return false;}
        }
        else if(Object.hasOwn(raw,'point')&&
          !Object.keys(raw).some(key=>key!=='point'&&key!=='movieBoardPlacements'&&key!=='photoLayout'&&key!=='officeFixtures'&&key!=='tokenPoint'&&key!=='displayInventory')){
          // An older mounted editor may only send the version-board point.
          // Omitted fields are preserved; explicit null remains a real reset.
          const before=this.captureOfficeLayout;
          const old=(key:string,fallback:unknown)=>Object.hasOwn(raw,key)?raw[key]??null:fallback??null;
          candidate=readCaptureOfficeLayout({schema:1,theme:before?.theme??this.prefs.activeTheme,atmosphere:before?.atmosphere??this.prefs.atmosphereMode,
            weather:before?.weather??this.prefs.weatherMode,tokenPoint:old('tokenPoint',before?.tokenPoint)??this.tokenPoint,versionBoardPlacement:raw.point,
            movieBoardPlacements:old('movieBoardPlacements',before?.movieBoardPlacements),photoLayout:old('photoLayout',before?.photoLayout),
            officeFixtures:old('officeFixtures',before?.officeFixtures),displayInventory:old('displayInventory',before?.displayInventory)});
        }
        if(!candidate||!captureLayoutUpdateAllowed(this.captureOfficeLayout,expected,candidate))return false;
        const generation=this.captureGeneration,proposed=candidate;
        // Compare the expected visual snapshot again INSIDE the serialized
        // writer so queued or stale old panels cannot overwrite newer layout.
        return this.writeCaptureOfficeLayout(proposed,()=>!ctx.signal?.aborted&&!this.captureStarting&&generation===this.captureGeneration&&ctx.panel.id===this.capturePanelId&&this.captureOutput?.status().phase==='ready'&&captureLayoutUpdateAllowed(this.captureOfficeLayout,expected,proposed),true);
      }),
      this.orca.panels.handle('botWorld.capturePhotoVisits',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.panel.surface!=='editor'||ctx.signal?.aborted||ctx.panel.id!==this.capturePanelId||
          this.captureOutput?.status().phase!=='ready'||this.companionTakeover||this.prefs.redactMode||
          !input||Object.keys(input).length!==2||!Object.hasOwn(input,'frame')||!Array.isArray(input.roster)||input.roster.length>20)return false;
        if(input.frame===null){this.capturePhotoVisits=null;return true;}
        const roster=liveOfficeCoworkerIds(this.session.snapshot);
        if(roster.length!==input.roster.length||roster.some((id,i)=>id!==input.roster[i]))return false;
        const plan=this.capturePhotoLayout??photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT);
        const frame=plan?safeOfficePhotoFrame(input.frame,plan,this.nowMs()):null;
        if(!frame||frame.at-(this.capturePhotoVisits?.frame.at??-120)<120)return false;
        this.capturePhotoVisits={frame,roster};
        return true;
      }),
      this.orca.panels.handle('botWorld.captureOwnerActivity',(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||ctx.panel.id!==this.capturePanelId||
          this.captureOutput?.status().phase!=='ready')return false;
        this.captureOwner.noteManual(this.nowMs());this.postStateUpdated(false);return true;
      }),
      this.orca.panels.handle('botWorld.captureOwnerPose',(input,ctx)=>{
        // An existing capability holder can mirror its own visuals. No viewer/HTTP
        // route, identity, party participant or task text is accepted.
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||ctx.panel.id!==this.capturePanelId||
          this.captureOutput?.status().phase!=='ready'||!input||Object.keys(input).length!==2||input.theme!==this.captureTheme()||
          !Object.hasOwn(input,'pose'))return false;
        return this.captureOwner.publish(input.pose,input.theme,this.nowMs(),this.capturePhotoLayout?.floor,officeThemeWithLayout(getThemeConfig(input.theme),this.capturePhotoLayout).officeInteractions);
      }),
      this.orca.panels.handle('botWorld.captureOperatorHeartbeat',(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||ctx.panel.id!==this.capturePanelId)return false;
        this.touchCaptureOperator(ctx.panel.id);return true;
      }),
      this.orca.panels.handle('botWorld.captureOutputStatus',async(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel))throw makeHostError('invalid_params','Private control panel only');
        this.maintainBackground();this.touchCaptureOperator(ctx.panel.id);
        const s=this.captureOutput?.status()??closedCapture();
        const canImport=s.phase==='stopped'&&!this.captureStarting&&await this.captureKeys.canImport();
        const linkVerified=s.phase==='ready'?await this.captureOutput?.verifyPersistedLink?.():undefined;
        return {...s,...(typeof linkVerified==='boolean'?{linkVerified}:{}),preferredResolution:this.preferredCaptureResolution,
          ...(this.captureRecoveryError?{error:this.captureRecoveryError}:{}),
          ...(canImport?{canImport:true}:{}),
          ...(s.phase==='ready'?{rehearsal:this.captureRehearsal,canManage:ctx.panel.id===this.capturePanelId,...(this.capturePanelId===null?{canAdopt:true}:ctx.panel.surface==='editor'&&ctx.panel.id!==this.capturePanelId?{canUseOffice:true}:{})}:{})};
      }),
      this.orca.panels.handle('botWorld.setCaptureResolution',(input,ctx)=>{
        const preset=input&&Object.keys(input).length===1?readCaptureResolution(input.resolution):null;
        if(!preset||!canControlCapture(ctx?.panel)||ctx.signal?.aborted||this.disposed||
          this.capturePanelId!==null&&ctx.panel.id!==this.capturePanelId)return false;
        const write=this.captureResolutionQueue.then(async()=>{
          if(this.disposed||ctx.signal?.aborted||this.capturePanelId!==null&&ctx.panel.id!==this.capturePanelId)return false;
          try{await this.orca.storage.set(CAPTURE_RESOLUTION_STORE,preset);}catch{return false;}
          this.preferredCaptureResolution=preset;return true;
        });
        this.captureResolutionQueue=write.then(()=>{},()=>{});return write;
      }),
      this.orca.panels.handle('botWorld.captureOutputLink',(_input,ctx)=>{
        // Only an explicit owner-panel copy action can obtain the still-valid private link.
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!this.capturePanelId||ctx.panel.id!==this.capturePanelId||
          this.captureOutput?.status().phase!=='ready')return null;
        return this.captureOutput.currentOwnerLink();
      }),
      this.orca.panels.handle('botWorld.captureOutputStart',async(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||this.disposed||
          !input||typeof input.rehearsal!=='boolean'||
          Object.keys(input).some(k=>k!=='rehearsal'&&k!=='createNew'&&k!=='layout')||
          (Object.hasOwn(input,'createNew')&&input.createNew!==true))
          throw makeHostError('invalid_params','Private capture control only');
        const layout=Object.hasOwn(input,'layout')&&ctx.panel.surface==='editor'?readCaptureOfficeLayout(input.layout):null;
        if(Object.hasOwn(input,'layout')&&!layout)throw makeHostError('invalid_params','Invalid selected office layout');
        const current=this.captureOutput?.status();
        if(this.captureStarting)return current??closedCapture();
        if(current?.phase==='ready'&&
          (input.rehearsal!==this.captureRehearsal||ctx.panel.id!==this.capturePanelId))
          return {...current,canManage:ctx.panel.id===this.capturePanelId}; // Never reveal the capability to another panel.
        if(current?.phase==='closing')return {...current,error:'closing'};
        const generation=++this.captureGeneration;this.captureStarting=true;this.captureRecoveryError=undefined;
        try{
          if(!this.captureOutput||current?.phase==='stopped'){
            // Old mounted UI/IPC clients only send {rehearsal}. That is
            // sufficient to reuse a saved key, never to create the first key
            // and silently consume the one-time migration choice.
            if(input.createNew!==true&&await this.captureKeys.canImport())
              return {...closedCapture(),canImport:true,error:'choose-link' as const,preferredResolution:this.preferredCaptureResolution};
            if(generation!==this.captureGeneration||ctx.signal?.aborted||this.disposed)return closedCapture();
            const selected=this.captureOfficeLayout??layout??(this.localReactions.status().configured&&this.localReactions.publicFixedEnabled?this.defaultSelectedOffice():null);
            if(selected&&!await this.writeCaptureOfficeLayout(selected,()=>generation===this.captureGeneration&&!ctx.signal?.aborted))return {...closedCapture(),error:'unavailable'};
            this.assignCaptureOwner(ctx.panel.id,input.rehearsal);
          }
          // Repeated start is a transport control, not a document switch.
          // An existing selected visual snapshot survives an unrelated editor.
          if(current?.phase==='ready'&&!this.captureOfficeLayout&&layout&&
             !await this.writeCaptureOfficeLayout(layout,()=>generation===this.captureGeneration&&!ctx.signal?.aborted&&ctx.panel.id===this.capturePanelId,true))return {...current,error:'unavailable'};
          const output=this.captureServer();
          const result=await output.start({owner:ctx.panel.id,rehearsal:input.rehearsal,...(input.createNew===true?{createNew:true as const}:{})});
          if(generation!==this.captureGeneration)return output.status();
          if(ctx.signal?.aborted){await output.stop();this.clearCaptureOwner();return output.status();}
          if(result.phase!=='ready')this.clearCaptureOwner();
          return {...result,preferredResolution:this.preferredCaptureResolution};
        }finally{this.captureStarting=false;}
      }),
      this.orca.panels.handle('botWorld.captureVisual',(input,ctx)=>{
        const output=this.captureOutput;
        if(!output||!canControlCapture(ctx?.panel)||ctx.signal?.aborted||ctx.panel.id!==this.capturePanelId||
          !this.captureRehearsal||this.companionTakeover||output.status().phase!=='ready')return null;
        const cmd=safeVisualCommand(input);
        if(!cmd)return null;
        if(cmd.action==='status')return output.visualStatus(ctx.panel.id);
        // An unavailable layout cannot certify these coordinates. Rollback and
        // cancellation remain available and can only remove an overlay.
        if((cmd.action==='propose'||cmd.action==='commit')&&this.currentLiveProjection().scene.theme!=='startup_office'){
          output.pauseVisualChanges();return null;
        }
        if(cmd.action==='propose')return output.visualPropose(ctx.panel.id,{id:cmd.id,reviewed:cmd.reviewed});
        if(cmd.action==='rollback')return output.visualPropose(ctx.panel.id,{rollback:true,reviewed:cmd.reviewed});
        if(cmd.action==='commit')return output.visualCommit(ctx.panel.id,cmd.revision);
        return output.visualCancel(ctx.panel.id,cmd.revision);
      }),
      this.orca.panels.handle('botWorld.captureOutputStop',async(_input,ctx)=>{
        if(!canControlCapture(ctx?.panel))throw makeHostError('invalid_params','Private capture control only');
        const current=this.captureOutput?.status();
        if(this.capturePanelId!==null&&ctx.panel.id!==this.capturePanelId)
          return {...(current??closedCapture()),canManage:false};
        this.captureGeneration++;this.clearCaptureOwner();this.captureRecoveryError=undefined;
        const stopped=this.captureOutput?await this.captureOutput.stop():await this.captureKeys.rememberStopped()?closedCapture():{...closedCapture(),error:'stop-unconfirmed' as const};
        this.captureRecoveryError=stopped.error;return {...stopped,preferredResolution:this.preferredCaptureResolution};
      }),
      this.orca.panels.handle('botWorld.captureOutputResetLink',async(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!input||Object.keys(input).length!==1||input.confirm!==true)
          throw makeHostError('invalid_params','Explicit private capture link reset only');
        const current=this.captureOutput?.status();
        if(this.capturePanelId!==null&&ctx.panel.id!==this.capturePanelId)
          return {...(current??closedCapture()),canManage:false};
        if(this.captureStarting)return {...(current??closedCapture()),error:'closing' as const};
        this.captureGeneration++;this.clearCaptureOwner();this.captureRecoveryError=undefined;this.captureStarting=true;
        try{
          if(await this.captureKeys.canImport())return {...closedCapture(),canImport:true,error:'choose-link' as const,preferredResolution:this.preferredCaptureResolution};
          const result=await this.captureServer().resetLink();this.captureRecoveryError=result.error;return {...result,preferredResolution:this.preferredCaptureResolution};
        }
        finally{this.captureStarting=false;}
      }),
      this.orca.panels.handle('botWorld.captureOutputAdopt',async(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.signal?.aborted||!input||input.confirm!==true||
          Object.keys(input).some(k=>k!=='confirm'&&k!=='layout'&&k!=='replaceOffice'&&k!=='matchSavedOffice')||
          (Object.hasOwn(input,'replaceOffice')&&input.replaceOffice!==true)||(Object.hasOwn(input,'matchSavedOffice')&&(input.matchSavedOffice!==true||input.replaceOffice===true)))
          throw makeHostError('invalid_params','Explicit private capture ownership only');
        const layout=Object.hasOwn(input,'layout')&&ctx.panel.surface==='editor'?readCaptureOfficeLayout(input.layout):null;
        if(Object.hasOwn(input,'layout')&&!layout||input.replaceOffice===true&&(!layout||ctx.panel.surface!=='editor'))
          throw makeHostError('invalid_params','Explicit selected editor only');
        const output=this.captureOutput;
        if(input.matchSavedOffice===true&&(this.capturePanelId!==null||!this.captureOfficeLayout||
          ctx.panel.surface==='editor'&&!sameCaptureOfficeLayout(this.captureOfficeLayout,layout)))return {...(output?.status()??closedCapture()),canManage:false};
        // Normal recovery/adopt cannot silently replace the saved office.
        // Only the existing explicit switch-office action may choose another.
        if(layout&&this.captureOfficeLayout&&input.replaceOffice!==true&&!sameCaptureOfficeLayout(this.captureOfficeLayout,layout))
          return {...(output?.status()??closedCapture()),canManage:false};
        if(!output||this.captureStarting||output.status().phase!=='ready'||
          this.capturePanelId!==null&&(!input.replaceOffice||this.capturePanelId===ctx.panel.id))
          return {...(output?.status()??closedCapture()),canManage:false};
        // A user may explicitly select another editor for the same running
        // link. Its geometry is committed before the authority changes;
        // the existing voice/guest grants are not inherited by the new pane.
        const rehearsal=this.captureRehearsal,generation=++this.captureGeneration;this.captureStarting=true;
        try{
          if(layout&&input.matchSavedOffice!==true&&!await this.writeCaptureOfficeLayout(layout,()=>generation===this.captureGeneration&&!ctx.signal?.aborted))
            return {...output.status(),canManage:false,error:'unavailable'};
          if(this.disposed||ctx.signal?.aborted||generation!==this.captureGeneration)return {...output.status(),canManage:false};
          const matching=!!this.captureOfficeLayout&&input.matchSavedOffice===true;
          this.assignCaptureOwner(ctx.panel.id,rehearsal,matching);
          const result=output.adopt({owner:ctx.panel.id,rehearsal});
          if(result.phase!=='ready')this.clearCaptureOwner();
          return {...result,rehearsal,canManage:result.phase==='ready',preferredResolution:this.preferredCaptureResolution};
        }finally{this.captureStarting=false;}
      }),
      this.orca.panels.handle('botWorld.captureOutputImportLink',async(input,ctx)=>{
        const key=input&&Object.keys(input).length===2&&input.confirm===true?importedCaptureKey(input.url):null;
        if(!key||this.disposed||!canControlCapture(ctx?.panel)||ctx.signal?.aborted)
          throw makeHostError('invalid_params','Explicit private local link import only');
        if(this.captureStarting||this.captureOutput?.status().phase==='ready'||this.capturePanelId!==null)
          return {...(this.captureOutput?.status()??closedCapture()),error:'closing' as const};
        const generation=++this.captureGeneration;this.captureStarting=true;this.clearCaptureOwner();this.captureRecoveryError=undefined;
        try{
          if(!await this.captureKeys.importOnce(key))return {...closedCapture(),error:'key-unavailable' as const};
          if(this.disposed||ctx.signal?.aborted||generation!==this.captureGeneration)return {...closedCapture(),imported:true as const};
          const output=this.captureServer();
          // The original source resumes anonymously, without revealing the
          // input key in an IPC response or acquiring private owner powers.
          const {url:_private,...result}=await output.start({owner:'',rehearsal:false});
          if(this.disposed)return {...closedCapture(),imported:true as const};
          if(ctx.signal?.aborted||generation!==this.captureGeneration){await output.stop();return {...output.status(),imported:true as const};}
          return {...result,imported:true as const,...(result.phase==='ready'?{canManage:false,canAdopt:true}:{}),preferredResolution:this.preferredCaptureResolution};
        }finally{this.captureStarting=false;}
      }),
      this.orca.panels.handle('botWorld.captureRehearsalCue',(input,ctx)=>{
        if(!canControlCapture(ctx?.panel)||ctx.panel.id!==this.capturePanelId||!this.captureRehearsal||
          this.captureOutput?.status().phase!=='ready'||!input||Object.keys(input).length!==1)return false;
        if(input.kind===null){this.captureCue=null;return true;}
        if(this.companionTakeover)return false;
        if(!approvedLivePreset(this.currentLiveProjection().locale,input.kind))return false;
        // The only local writable HUD is explicitly marked rehearsal and uses preset safe IDs.
        this.captureCue={kind:input.kind,expiresAt:Date.now()+18_000,scope:'rehearsal'};
        return true;
      }),
      this.orca.panels.handle('botWorld.deliveryCatalog',async()=>(
        await this.refreshDeliveryAccess()?this.deliverables.catalog():[])),
      this.orca.panels.handle('botWorld.deliveryList',async(input)=>(
        input&&typeof input.botId==='string'&&await this.refreshDeliveryAccess()?this.deliverables.list(input.botId):[])),
      this.orca.panels.handle('botWorld.deliveryPart',async(input)=>(
        input&&typeof input.botId==='string'&&typeof input.token==='string'&&await this.refreshDeliveryAccess()
          ?this.deliverables.part(input.botId,input.token,input.offset):null)),
      this.orca.panels.handle('botWorld.deliveryValid',async(input)=>(
        !!input&&typeof input.botId==='string'&&typeof input.token==='string'&&await this.refreshDeliveryAccess()&&
          await this.deliverables.valid(input.botId,input.token))),

      this.orca.panels.handle('botWorld.getState', async (input) => {
        if (input !== undefined && input !== null) {
          if (typeof input !== 'object' || Array.isArray(input)) {
            throw makeHostError('invalid_params', 'input must be an object');
          }
          const clean = stripDangerousKeys(input as Record<string, unknown>);
          if (
            clean.sinceMs !== undefined &&
            (typeof clean.sinceMs !== 'number' || !Number.isFinite(clean.sinceMs) || clean.sinceMs < 0)
          ) {
            throw makeHostError('invalid_params', 'sinceMs must be a non-negative finite number');
          }
          if (this.setHostLocale(clean.locale)) {
            await this.updateStatusBar();
          }
          return this.buildStatePayload(clean.sinceMs as number | undefined);
        }
        return this.buildStatePayload();
      }),

      this.orca.panels.handle('botWorld.refresh', async (input) => {
        if (input !== undefined && input !== null) {
          if (typeof input !== 'object' || Array.isArray(input)) {
            throw makeHostError('invalid_params', 'input must be an object');
          }
          const clean = stripDangerousKeys(input as Record<string, unknown>);
          this.setHostLocale(clean.locale);
        }
        await this.runPollTick(true);
        return this.buildStatePayload();
      }),

      this.orca.panels.handle('botWorld.setLanguage', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidLanguageSetting(clean.language)) {
          throw makeHostError('invalid_params', 'Invalid language');
        }
        if (clean.hostLocale !== undefined) {
          this.setHostLocale(clean.hostLocale);
        }
        this.prefs.languageSetting = clean.language;
        this.prefs.hasLanguageOverride = true;
        await this.persistPrefs();
        await this.updateStatusBar();
        this.postStateUpdated();
        return {
          languageSetting: this.prefs.languageSetting,
          locale: this.currentLocale(),
        };
      }),

      // A panel or editor frame reporting a render failure, so it reaches `orca plugin logs`
      // instead of dying in a frame console nobody has open.
      this.orca.panels.handle('botWorld.reportUiError', (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (clean.surface !== 'panel' && clean.surface !== 'editor') {
          throw makeHostError('invalid_params', 'surface must be panel or editor');
        }
        if (typeof clean.message !== 'string' || clean.message.length === 0) {
          throw makeHostError('invalid_params', 'message must be a non-empty string');
        }
        const message = clean.message.replace(/\s+/g, ' ').trim().slice(0, MAX_UI_ERROR_LOG_CHARS);
        // The text is the plugin's own; scrubbed anyway before it lands in a shared log.
        this.orca.log(`bot-world ${clean.surface} error: ${scrubAll(message)}`);
        return { logged: true };
      }),

      this.orca.panels.handle('botWorld.setTheme', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidThemeId(clean.themeId)) {
          throw makeHostError('invalid_params', 'Invalid themeId');
        }
        this.prefs.activeTheme = clean.themeId;
        if(this.captureTheme()!=='startup_office'){this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();}
        this.prefs.hasThemeOverride = true;
        await this.persistPrefs();
        this.postStateUpdated();
        return { themeId: this.prefs.activeTheme };
      }),

      this.orca.panels.handle('botWorld.setAtmosphereMode', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidAtmosphereMode(clean.atmosphereMode)) {
          throw makeHostError('invalid_params', 'Invalid atmosphereMode');
        }
        this.prefs.atmosphereMode = clean.atmosphereMode;
        this.prefs.hasAtmosphereOverride = true;
        await this.persistPrefs();
        this.postStateUpdated();
        return { atmosphereMode: this.prefs.atmosphereMode };
      }),

      this.orca.panels.handle('botWorld.setWeatherMode', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidWeatherMode(clean.weatherMode)) {
          throw makeHostError('invalid_params', 'Invalid weatherMode');
        }
        this.prefs.weatherMode = clean.weatherMode;
        this.prefs.hasWeatherOverride = true;
        await this.persistPrefs();
        this.postStateUpdated();
        return { weatherMode: this.prefs.weatherMode };
      }),

      this.orca.panels.handle('botWorld.setSoundMode', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidSoundMode(clean.soundMode)) {
          throw makeHostError('invalid_params', 'Invalid soundMode');
        }
        this.prefs.soundMode = clean.soundMode;
        await this.persistPrefs();
        this.postStateUpdated();
        return { soundMode: this.prefs.soundMode };
      }),

      this.orca.panels.handle('botWorld.setViewMode', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!isValidViewMode(clean.viewMode)) {
          throw makeHostError('invalid_params', 'Invalid viewMode');
        }
        this.prefs.viewMode = clean.viewMode;
        if(clean.viewMode!=='office'){this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();}
        this.prefs.hasViewModeOverride = true;
        await this.persistPrefs();
        this.postStateUpdated();
        return { viewMode: this.prefs.viewMode };
      }),

      this.orca.panels.handle('botWorld.focusTerminal', async (input): Promise<FocusTerminalResponse> => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const terminalId = validateHostTargetId(clean.terminalId, 'terminalId');
        const botId = optionalSafeKey(clean.botId);
        const workerId = optionalSafeKey(clean.workerId);
        const bot = botId ? (this.session.getLatestSnapshot().bots[botId] ?? null) : null;

        // A structured-chat worker (structworker_…) is a chat session with no PTY: never a
        // terminal to focus, so take the owner to its bot's chat instead.
        if (isStructuredSessionTargetId(terminalId)) {
          return this.focusWorkerSession(terminalId, bot, workerId);
        }
        if (isSessionLikeTargetId(terminalId)) {
          return this.focusBotChat(resolveChatIdFromTarget(terminalId), botId);
        }
        return this.jumpToWorkerTerminal(terminalId, bot, workerId);
      }),

      this.orca.panels.handle('botWorld.openWorkspace', async (input): Promise<OpenWorkspaceResponse> => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const workspaceId = validateHostTargetId(clean.workspaceId, 'workspaceId');
        if (!this.orca.host.has('workspace.open')) {
          return { ok: false, opened: false, reason: 'unavailable' };
        }
        try {
          const res = await this.orca.host.call('workspace.open', { workspaceId });
          return { ok: true, opened: Boolean(res?.opened) };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'refused';
          return { ok: false, opened: false, reason: scrubAll(msg) };
        }
      }),

      this.orca.panels.handle('botWorld.sendConfirmedBrief', async (input) => {
        await this.settingsUpdateQueue;
        const enabled = () => !this.disposed && this.lastSettings.allowQuickSend && !this.prefs.redactMode;
        const initial = this.session.getLatestSnapshot();
        if (!enabled() || this.sendingBrief || !initial.initialSyncComplete || !initial.runtime.connected ||
            input?.confirmed !== true || !Array.isArray(input.botIds) || !input.botIds.length ||
            input.botIds.length > Object.keys(initial.bots).length ||
            new Set(input.botIds).size !== input.botIds.length) {
          throw makeHostError('invalid_params', 'Brief unavailable or unconfirmed');
        }
        let message: string;
        try {
          message = validateQuickMessageBody(input.message);
        } catch {
          throw makeHostError('invalid_params', 'Invalid brief');
        }
        const runtimeId = initial.runtime.runtimeId;
        const sessions = new Set<string>();
        const targets = input.botIds.map((id) => {
          if (typeof id !== 'string' || !isSafeKey(id) || id.length > 128 || CONTROL_CHAR_RE.test(id) ||
              !Object.hasOwn(initial.bots, id)) throw makeHostError('invalid_params', 'Unknown recipient');
          const session = this.resolveSessionIdCandidates(initial.bots[id]);
          if (session && sessions.has(session)) throw makeHostError('invalid_params', 'Duplicate target');
          if (session) sessions.add(session);
          return { id, session };
        });
        const accepted: string[] = [];
        const unconfirmed: string[] = [];
        this.sendingBrief = true;
        try {
          // Direct only. Never focus a fallback chat, copy text or retry an ambiguous result.
          for (const { id, session } of targets) {
            const latest = this.session.getLatestSnapshot();
            const previous = this.quickSendCooldowns.get(id);
            if (session && enabled() && latest.runtime.connected && latest.runtime.runtimeId === runtimeId &&
                Object.hasOwn(latest.bots, id) && this.resolveSessionIdCandidates(latest.bots[id]) === session &&
                (previous === undefined || this.nowMs() - previous >= QUICK_SEND_COOLDOWN_MS)) {
              if (this.quickSendCooldowns.size >= 256) {
                const first = this.quickSendCooldowns.keys().next().value;
                if (first !== undefined) this.quickSendCooldowns.delete(first);
              }
              this.quickSendCooldowns.set(id, this.nowMs());
              try {
                if ((await this.quickSendFn(session, message))?.ok === true) {
                  accepted.push(id);
                  this.recordOwnerContact(id);
                  continue;
                }
              } catch { /* Keep CLI details and the message out of UI errors. */ }
            }
            unconfirmed.push(id);
          }
          return { accepted, unconfirmed };
        } finally {
          this.sendingBrief = false;
        }
      }),

      this.orca.panels.handle('botWorld.sendQuickMessage', async (input): Promise<QuickSendResponse> => {
        await this.settingsUpdateQueue;
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const s = tStrings(this.currentLocale());
        if (!this.lastSettings.allowQuickSend) {
          return { ok: false, code: 'disabled', error: s.quickSendDisabledError };
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const rawBotId = clean.botId;
        if (
          typeof rawBotId !== 'string' ||
          !isSafeKey(rawBotId) ||
          rawBotId.length > 128 ||
          CONTROL_CHAR_RE.test(rawBotId)
        ) {
          return { ok: false, code: 'invalid_params', error: s.quickSendUnknownBotError };
        }
        let cleanMessage: string;
        try {
          cleanMessage = validateQuickMessageBody(clean.message as string);
        } catch {
          return {
            ok: false,
            code: 'invalid_params',
            error: s.quickSendInvalidError,
          };
        }

        const latestSnap = this.session.getLatestSnapshot();
        if (!Object.hasOwn(latestSnap.bots, rawBotId)) {
          return { ok: false, code: 'unknown_bot', error: s.quickSendUnknownBotError };
        }
        const bot = latestSnap.bots[rawBotId];

        const now = this.nowMs();
        const prevSentAt = this.quickSendCooldowns.get(rawBotId);
        if (prevSentAt !== undefined && now - prevSentAt < QUICK_SEND_COOLDOWN_MS) {
          return { ok: false, code: 'rate_limited', error: s.quickSendRateLimitedError };
        }

        if (this.quickSendCooldowns.size >= 256) {
          const oldestKey = this.quickSendCooldowns.keys().next().value;
          if (oldestKey !== undefined) this.quickSendCooldowns.delete(oldestKey);
        }
        this.quickSendCooldowns.set(rawBotId, now);

        const delivery = await this.deliverWithFallback({
          snapshot: latestSnap,
          bot,
          clipboardText: cleanMessage,
          sendDirect: (sessionId) => this.quickSendFn(sessionId, cleanMessage),
        });

        return {
          ok: true,
          botId: bot.id,
          botName: scrubAll(bot.name),
          ...delivery,
        };
      }),

      this.orca.panels.handle('botWorld.replyNeedsOwnerItem', async (input): Promise<ItemReplyResponse> => {
        await this.settingsUpdateQueue;
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const s = tStrings(this.currentLocale());
        if (!this.lastSettings.allowQuickSend) {
          return { ok: false, code: 'disabled', error: s.needsYouReplyDisabledError };
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const rawBotId = clean.botId;
        if (
          typeof rawBotId !== 'string' ||
          !isSafeKey(rawBotId) ||
          rawBotId.length > 128 ||
          CONTROL_CHAR_RE.test(rawBotId)
        ) {
          return { ok: false, code: 'invalid_params', error: s.quickSendUnknownBotError };
        }
        const rawItemNumber = clean.itemNumber;
        if (
          typeof rawItemNumber !== 'number' ||
          !Number.isSafeInteger(rawItemNumber) ||
          rawItemNumber < 1 ||
          rawItemNumber > MAX_ITEM_NUMBER
        ) {
          return { ok: false, code: 'invalid_params', error: s.quickSendInvalidError };
        }
        let cleanAnswer: string;
        try {
          cleanAnswer = validateQuickMessageBody(clean.answerText as string);
        } catch {
          return { ok: false, code: 'invalid_params', error: s.quickSendInvalidError };
        }

        const latestSnap = this.session.getLatestSnapshot();
        if (!Object.hasOwn(latestSnap.bots, rawBotId)) {
          return { ok: false, code: 'unknown_bot', error: s.quickSendUnknownBotError };
        }
        const bot = latestSnap.bots[rawBotId];
        const matchingItem = Object.values(latestSnap.items).find(
          (it) =>
            it.status === 'needs_you' &&
            it.number === rawItemNumber &&
            (it.ownerBotId === bot.id || it.ownerBotName === bot.name)
        );
        if (!matchingItem) {
          return { ok: false, code: 'unknown_item', error: s.needsYouUnknownItemError };
        }

        const now = this.nowMs();
        const prevSentAt = this.itemReplyCooldowns.get(rawBotId);
        if (prevSentAt !== undefined && now - prevSentAt < QUICK_SEND_COOLDOWN_MS) {
          return { ok: false, code: 'rate_limited', error: s.quickSendRateLimitedError };
        }
        if (this.itemReplyCooldowns.size >= 256) {
          const oldestKey = this.itemReplyCooldowns.keys().next().value;
          if (oldestKey !== undefined) this.itemReplyCooldowns.delete(oldestKey);
        }
        this.itemReplyCooldowns.set(rawBotId, now);

        const delivery = await this.deliverWithFallback({
          snapshot: latestSnap,
          bot,
          item: matchingItem,
          clipboardText: `[Item #${rawItemNumber}] ${cleanAnswer}`,
          sendDirect: (sessionId) => this.itemReplyFn(sessionId, rawItemNumber, cleanAnswer),
        });

        return {
          ok: true,
          botId: bot.id,
          botName: scrubAll(bot.name),
          itemNumber: rawItemNumber,
          ...delivery,
        };
      }),

      this.orca.panels.handle('botWorld.awardRpgXp', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const botId = clean.botId;
        const action = clean.action;
        if (
          typeof botId !== 'string' ||
          !isSafeKey(botId) ||
          botId.length > 128 ||
          CONTROL_CHAR_RE.test(botId)
        ) {
          throw makeHostError('invalid_params', 'Invalid botId');
        }
        if (!isValidRpgXpAction(action)) {
          throw makeHostError('invalid_params', 'Invalid action');
        }
        const latestSnap = this.session.getLatestSnapshot();
        if (!Object.hasOwn(latestSnap.bots, botId)) {
          return {
            ok: false,
            reason: 'unknown_bot' as const,
            xpAwarded: 0,
            leveledUp: false,
            rpgProfiles: buildRpgProfilesForSnapshot(this.rpgStore, latestSnap),
          };
        }
        const res = applyRpgActionToStore(
          this.rpgStore,
          botId,
          action,
          this.nowMs(),
          this.rpgActionCooldowns
        );
        if (res.ok) {
          await this.persistRpgStore();
          this.postStateUpdated();
        }
        return {
          ...res,
          rpgProfiles: buildRpgProfilesForSnapshot(this.rpgStore, latestSnap),
        };
      }),

      this.orca.panels.handle('botWorld.equipDeskProp', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const botId = clean.botId;
        const propId = clean.propId;
        if (
          typeof botId !== 'string' ||
          !isSafeKey(botId) ||
          botId.length > 128 ||
          CONTROL_CHAR_RE.test(botId)
        ) {
          throw makeHostError('invalid_params', 'Invalid botId');
        }
        if (!isValidDeskPropId(propId)) {
          throw makeHostError('invalid_params', 'Invalid propId');
        }
        const latestSnap = this.session.getLatestSnapshot();
        if (!Object.hasOwn(latestSnap.bots, botId)) {
          return {
            ok: false,
            reason: 'unknown_bot' as const,
            rpgProfiles: buildRpgProfilesForSnapshot(this.rpgStore, latestSnap),
          };
        }
        const res = equipDeskPropInStore(this.rpgStore, botId, propId, this.nowMs());
        if (res.ok) {
          await this.persistRpgStore();
          this.postStateUpdated();
        }
        return {
          ...res,
          rpgProfiles: buildRpgProfilesForSnapshot(this.rpgStore, latestSnap),
        };
      }),

      this.orca.panels.handle('botWorld.setRedactMode', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (typeof clean.redactMode !== 'boolean') {
          throw makeHostError('invalid_params', 'redactMode must be a boolean');
        }
        this.prefs.redactMode = clean.redactMode;
        if(clean.redactMode){this.roomOwnerVoice.cancel();this.autoOwnerVoice.stop();this.localReactions.clearAutomaticVoice();}
        if(this.prefs.redactMode){this.deliverables.clear();this.localDeliverableRoster=null;}
        this.prefs.hasRedactOverride = true;
        await this.persistPrefs();
        await this.updateStatusBar();
        this.postStateUpdated();
        return { redactMode: this.prefs.redactMode };
      }),

      this.orca.panels.handle('botWorld.setBotAppearance', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const botId = clean.botId;
        const characterId = clean.characterId;
        if (
          typeof botId !== 'string' ||
          !isSafeKey(botId) ||
          botId.length > 128 ||
          CONTROL_CHAR_RE.test(botId)
        ) {
          throw makeHostError('invalid_params', 'Invalid botId');
        }
        if (!isPoolCharacterId(characterId)) {
          throw makeHostError('invalid_params', 'Invalid characterId');
        }
        if (
          !Object.hasOwn(this.prefs.botAppearances, botId) &&
          Object.keys(this.prefs.botAppearances).length >= MAX_BOT_APPEARANCES
        ) {
          throw makeHostError('invalid_params', 'Too many botAppearances entries');
        }
        Object.defineProperty(this.prefs.botAppearances, botId, {
          value: characterId,
          enumerable: true,
          writable: true,
          configurable: true,
        });
        await this.persistPrefs();
        this.postStateUpdated();
        return { botAppearances: { ...this.prefs.botAppearances } };
      }),

      this.orca.panels.handle('botWorld.getCreatorAssets', async () => {
        return this.cloneCreatorState();
      }),

      this.orca.panels.handle('botWorld.setCustomAvatar', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        const botId = clean.botId;
        if (
          typeof botId !== 'string' ||
          !isSafeKey(botId) ||
          botId.length > 128 ||
          CONTROL_CHAR_RE.test(botId)
        ) {
          throw makeHostError('invalid_params', 'Invalid botId');
        }
        const nextAvatars = { ...this.creatorStore.customAvatars };
        if (clean.dataUrl === null) {
          delete nextAvatars[botId];
        } else {
          const valid = validateCustomAssetDataUrl(clean.dataUrl, 'avatar');
          if (!valid) {
            throw makeHostError('invalid_params', 'Invalid custom avatar dataUrl');
          }
          if (
            !Object.hasOwn(nextAvatars, botId) &&
            Object.keys(nextAvatars).length >= MAX_CREATOR_AVATARS
          ) {
            throw makeHostError('invalid_params', 'Too many custom avatars');
          }
          Object.defineProperty(nextAvatars, botId, {
            value: valid,
            enumerable: true,
            writable: true,
            configurable: true,
          });
        }
        const candidate: CreatorAssetsState = {
          packName: this.creatorStore.packName,
          customBackground: this.creatorStore.customBackground,
          customAvatars: nextAvatars,
          updatedAtMs: this.nextCreatorTimestamp(),
        };
        if (utf8JsonBytes(candidate) > MAX_STORED_CREATOR_BYTES) {
          throw makeHostError('invalid_params', 'Creator assets exceed storage cap');
        }
        this.creatorStore = candidate;
        await this.persistCreatorStore();
        this.postStateUpdated();
        return this.cloneCreatorState();
      }),

      this.orca.panels.handle('botWorld.setCustomBackground', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        let nextBg: string | null = null;
        if (clean.dataUrl !== null) {
          const valid = validateCustomAssetDataUrl(clean.dataUrl, 'background');
          if (!valid) {
            throw makeHostError('invalid_params', 'Invalid custom background dataUrl');
          }
          nextBg = valid;
        }
        const candidate: CreatorAssetsState = {
          packName: this.creatorStore.packName,
          customBackground: nextBg,
          customAvatars: { ...this.creatorStore.customAvatars },
          updatedAtMs: this.nextCreatorTimestamp(),
        };
        if (utf8JsonBytes(candidate) > MAX_STORED_CREATOR_BYTES) {
          throw makeHostError('invalid_params', 'Creator assets exceed storage cap');
        }
        this.creatorStore = candidate;
        await this.persistCreatorStore();
        this.postStateUpdated();
        return this.cloneCreatorState();
      }),

      this.orca.panels.handle('botWorld.importCreatorPack', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (!clean.pack || typeof clean.pack !== 'object' || Array.isArray(clean.pack)) {
          throw makeHostError('invalid_params', 'Invalid pack');
        }
        const parsed = parseAndValidateCreatorPack(JSON.stringify(clean.pack));
        if (!parsed.ok) {
          throw makeHostError('invalid_params', `Invalid creator pack: ${parsed.error}`);
        }
        const candidate: CreatorAssetsState = {
          packName: sanitizePackName(parsed.pack.packName, 'Custom Pack'),
          customBackground: parsed.pack.customBackground ?? null,
          customAvatars: { ...parsed.pack.customAvatars },
          updatedAtMs: this.nextCreatorTimestamp(),
        };
        if (utf8JsonBytes(candidate) > MAX_STORED_CREATOR_BYTES) {
          throw makeHostError('invalid_params', 'Creator pack exceeds storage cap');
        }
        this.creatorStore = candidate;
        await this.persistCreatorStore();
        this.postStateUpdated();
        return this.cloneCreatorState();
      }),

      this.orca.panels.handle('botWorld.resetCustomAssets', async (input) => {
        let target: 'all' | 'background' | 'avatars' = 'all';
        if (input && typeof input === 'object' && !Array.isArray(input)) {
          const clean = stripDangerousKeys(input as Record<string, unknown>);
          if (clean.target === 'background' || clean.target === 'avatars' || clean.target === 'all') {
            target = clean.target;
          }
        }
        this.creatorStore = {
          packName: target === 'all' ? 'Custom Pack' : this.creatorStore.packName,
          customBackground: target === 'avatars' ? this.creatorStore.customBackground : null,
          customAvatars: target === 'background' ? { ...this.creatorStore.customAvatars } : {},
          updatedAtMs: this.nextCreatorTimestamp(),
        };
        await this.persistCreatorStore();
        this.postStateUpdated();
        return this.cloneCreatorState();
      }),

      this.orca.panels.handle('botWorld.setUiActive', async (input) => {
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
          throw makeHostError('invalid_params', 'input must be an object');
        }
        const clean = stripDangerousKeys(input as Record<string, unknown>);
        if (typeof clean.active !== 'boolean') {
          throw makeHostError('invalid_params', 'active must be a boolean');
        }
        let clientId = 'default';
        if (clean.clientId !== undefined) {
          clientId = validateHostTargetId(clean.clientId, 'clientId');
          if (!isSafeKey(clientId)) {
            throw makeHostError('invalid_params', 'Invalid clientId');
          }
        }
        const wasActive = this.session.isUiActive();
        if (clean.active) {
          if (!this.activeUiClients.has(clientId) && this.activeUiClients.size >= 64) {
            const oldest = this.activeUiClients.values().next().value;
            if (oldest !== undefined) this.activeUiClients.delete(oldest);
          }
          this.activeUiClients.add(clientId);
        } else {
          this.activeUiClients.delete(clientId);
        }
        const uiActive = this.activeUiClients.size > 0;
        this.session.setUiActive(uiActive);
        if (!wasActive && uiActive && !this.disposed && this.autoLoopEnabled) {
          this.scheduleNextPoll(50);
        }
        return {
          uiActive,
          fastIntervalMs: this.session.getFastIntervalMs(),
        };
      }),

      this.orca.panels.handle('botWorld.getRaidStats', async () => {
        return { ...this.raidStats };
      }),

      this.orca.panels.handle('botWorld.recordRaidOutcome', async (input) => {
        const validated = validateRecordRaidOutcomeInput(input);
        if (!validated.ok) {
          throw makeHostError('invalid_params', validated.error);
        }
        this.raidStats = applyRaidOutcomeToStats(
          this.raidStats,
          validated.value,
          this.nowMs()
        );
        await this.persistRaidStats();
        this.postStateUpdated();
        return { ...this.raidStats };
      }),

      this.orca.panels.handle('botWorld.listGitRepos', async (input) => {
        let reqLocale = this.currentLocale();
        if (input !== undefined && input !== null) {
          if (typeof input !== 'object' || Array.isArray(input)) {
            throw makeHostError('invalid_params', 'input must be an object');
          }
          const clean = stripDangerousKeys(input as Record<string, unknown>);
          if (clean.locale !== undefined && clean.locale !== null) {
            if (
              typeof clean.locale !== 'string' ||
              clean.locale.length > 64 ||
              CONTROL_CHAR_RE.test(clean.locale) ||
              !LOCALE_TAG_RE.test(clean.locale.trim())
            ) {
              throw makeHostError('invalid_params', 'Invalid locale');
            }
            reqLocale = effectiveLocale(this.prefs.languageSetting, clean.locale.trim());
          }
        }
        const candidates = await this.collectLocalRepoCandidates();
        const repos = await this.gitRepoRegistry.refreshFromCandidates(candidates);
        return {
          repos: this.prefs.redactMode ? redactGitRepoSummaries(repos, reqLocale) : repos,
        };
      }),

      this.orca.panels.handle('botWorld.getGitHistoryReel', async (input) => {
        let parsed;
        try {
          parsed = validateGetGitHistoryReelInput(input);
        } catch (err) {
          if (err instanceof GitHistoryError) {
            throw makeHostError('invalid_params', err.message);
          }
          throw makeHostError('invalid_params', 'Invalid git history request');
        }
        if (!this.gitRepoRegistry.getVerifiedRepo(parsed.repoId)) {
          throw makeHostError('invalid_params', 'Unknown or disallowed repoId');
        }
        const reqLocale = parsed.locale
          ? effectiveLocale(this.prefs.languageSetting, parsed.locale)
          : this.currentLocale();
        let reel;
        try {
          reel = await this.gitRepoRegistry.getHistoryReel({
            repoId: parsed.repoId,
            rangeDays: parsed.rangeDays,
            maxCommits: parsed.maxCommits,
            nowMs: this.nowMs(),
            locale: reqLocale,
          });
        } catch (err) {
          if (err instanceof GitHistoryError && err.code === 'invalid_params') {
            throw makeHostError('invalid_params', err.message);
          }
          const safeError =
            err instanceof Error
              ? summarizeGitFailure(err.message)
              : 'Failed to read git history';
          throw makeHostError('action_failed', safeError);
        }
        if (this.prefs.redactMode) {
          reel = redactGitTheaterReel(
            reel,
            reqLocale,
            this.gitRepoRegistry.getRepoIndex1Based(parsed.repoId)
          );
        }
        let trimmed = false;
        while (utf8ByteLength(reel) > MAX_IPC_PAYLOAD_BYTES && reel.commits.length > 0) {
          reel.commits.shift();
          trimmed = true;
        }
        if (trimmed) {
          reel.totalCommits = reel.commits.length;
          reel.totalInsertions = reel.commits.reduce((sum, c) => sum + c.insertions, 0);
          reel.totalDeletions = reel.commits.reduce((sum, c) => sum + c.deletions, 0);
        }
        return reel;
      }),

      this.orca.events.on('agent.status.changed', () => {
        if (this.disposed) return;
        if (this.eventDebounceTimer) clearTimeout(this.eventDebounceTimer);
        this.eventDebounceTimer = setTimeout(() => {
          this.eventDebounceTimer = null;
          void this.runPollTick({ forceFast: true })
            .catch(() => {})
            .finally(() => {
              if (!this.disposed && this.autoLoopEnabled) {
                const retrySecs = this.session.snapshot.runtime.retryAfterSecs;
                const nextDelay =
                  retrySecs !== null ? retrySecs * 1000 : this.session.getFastIntervalMs();
                this.scheduleNextPoll(nextDelay);
              }
            });
        }, 250);
      }),

      this.orca.settings.onDidChange(() => {
        this.settingsUpdateQueue = this.settingsUpdateQueue.then(async () => {
          if (this.disposed) return;
          const next = await this.readSettings();
          const prev = this.lastSettings;
          this.lastSettings = next;
          this.pollIntervalSec = next.pollIntervalSec;
          this.session.setPollIntervalSec(this.pollIntervalSec);

          let prefsChanged = false;
          if (next.defaultTheme !== prev.defaultTheme || !this.prefs.hasThemeOverride) {
            this.prefs.activeTheme = next.defaultTheme;
            if (next.defaultTheme !== prev.defaultTheme) {
              this.prefs.hasThemeOverride = false;
            }
            prefsChanged = true;
          }
          if (next.atmosphereMode !== prev.atmosphereMode || !this.prefs.hasAtmosphereOverride) {
            this.prefs.atmosphereMode = next.atmosphereMode;
            if (next.atmosphereMode !== prev.atmosphereMode) {
              this.prefs.hasAtmosphereOverride = false;
            }
            prefsChanged = true;
          }
          if (next.weatherMode !== prev.weatherMode || !this.prefs.hasWeatherOverride) {
            this.prefs.weatherMode = next.weatherMode;
            if (next.weatherMode !== prev.weatherMode) {
              this.prefs.hasWeatherOverride = false;
            }
            prefsChanged = true;
          }
          if (next.viewMode !== prev.viewMode || !this.prefs.hasViewModeOverride) {
            this.prefs.viewMode = next.viewMode;
            if (next.viewMode !== prev.viewMode) {
              this.prefs.hasViewModeOverride = false;
            }
            prefsChanged = true;
          }
          if (next.redactMode !== prev.redactMode || !this.prefs.hasRedactOverride) {
            this.prefs.redactMode = next.redactMode;
            if(this.prefs.redactMode){this.deliverables.clear();this.localDeliverableRoster=null;}
            if (next.redactMode !== prev.redactMode) {
              this.prefs.hasRedactOverride = false;
            }
            prefsChanged = true;
          }
          if (next.language !== prev.language || !this.prefs.hasLanguageOverride) {
            this.prefs.languageSetting = next.language;
            if (next.language !== prev.language) {
              this.prefs.hasLanguageOverride = false;
            }
            prefsChanged = true;
          }
          if (prefsChanged) {
            await this.persistPrefs();
          }
          await this.updateStatusBar();
          this.postStateUpdated();
        }).catch(() => {});
        return this.settingsUpdateQueue;
      }),

      this.orca.commands.register('bot-world.open', async () => {
        await this.runPollTick(false);
        const botCount = Object.keys(this.session.snapshot.bots).length;
        return tStrings(this.currentLocale()).cmdOpenResult(botCount);
      }),

      this.orca.commands.register('bot-world.refresh', async () => {
        await this.runPollTick(true);
        const botCount = Object.keys(this.session.snapshot.bots).length;
        return tStrings(this.currentLocale()).cmdRefreshResult(botCount);
      })
    );
  }

  dispose(): void {
    this.disposed = true;
    if(this.backgroundTimer){clearInterval(this.backgroundTimer);this.backgroundTimer=null;}
    this.stopNativeVoice();
    this.deliverables.clear();
    this.integrations.dispose();this.photoAlbum.dispose();this.tokenUsage.dispose();this.deliveryPreviews.dispose();this.localReactions.dispose();this.roomOwnerVoice.dispose();this.autoOwnerVoice.dispose();this.captureOutput?.dispose();this.captureOutput=null;this.captureCue=null;this.capturePanelId=null;this.captureVersionBoardPoint=null;this.captureDisplayInventory=null;this.captureTokenPoint=null;this.captureMovieBoardPlacements=null;this.capturePhotoLayout=null;this.capturePhotoVisits=null;this.captureOwner.clear();
    this.localDeliverableRoster=null;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.eventDebounceTimer) {
      clearTimeout(this.eventDebounceTimer);
      this.eventDebounceTimer = null;
    }
    if (this.cli instanceof OrcaCli) {
      this.cli.stop();
    }
    while (this.disposables.length > 0) {
      this.disposables.pop()?.dispose();
    }
    this.orca.log('bot-world worker deactivated');
  }
}

let activeController: BotWorldWorkerController | null = null;

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  if (activeController) {
    activeController.dispose();
    activeController = null;
  }
  const controller = new BotWorldWorkerController(orca);
  activeController = controller;
  await controller.init();
  orca.log('bot-world worker activated');
}

export async function deactivate(): Promise<void> {
  if (activeController) {
    activeController.dispose();
    activeController = null;
  }
}
