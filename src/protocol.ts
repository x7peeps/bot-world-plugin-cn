import type {DisplayInventory} from '../shared/display-inventory.ts';
import type {CaptureOfficeLayout} from '../shared/capture-office-layout.ts';
import type {OfficeFixturePlacements} from '../shared/office-fixture-placement.ts';
import type {PhotoMediaCommand} from '../shared/photo-media.ts';
import type {CaptureResolution} from '../shared/capture-resolution.ts';
import type {OfficePhotoFrame} from '../shared/office-photo-visits.ts';
import type {OfficeLayout} from '../shared/office-layout.ts';
import type {MovieBoardPlacements} from '../shared/movie-billboards.ts';
import type {AdvisorPublicVisual} from '../shared/advisor-gesture-policy.ts';
import type {LocalReactionArmBlock,LocalReactionCommand,LocalReactionStatus} from './local-reaction-channel.ts';
import type {OperatorReaction,OwnerReactionPulse,RoomAnswerReview} from '../shared/local-reaction-policy.ts';
import type {AutoVoiceCommand,AutoVoiceReply} from './auto-owner-voice-service.ts';
import type {OwnerVoiceCommand,OwnerVoiceReply} from './room-owner-voice-service.ts';
import type {LiveOwnerPose} from '../shared/live-owner-pose.ts';
import type {OwnerSofaSetting} from '../shared/owner-sofa-rest.ts';
import type {QqMusicDisplay} from '../shared/qq-music.ts';
import type {CaptureVisualCommand} from '../shared/live-visual-contract.ts';
import type {VisualStatus} from './live-visual-revisions.ts';
import type {CompanionTestCommand,CompanionTestResponse} from './live-companion-manual.ts';
import type {CompanionPreview} from './live-companion-preview.ts';
import type {CaptureOutputStatus,CaptureStartResult,CaptureResetResult} from './live-output-server.ts';
import type {ReplyKind} from '../shared/live-office-model.ts';
import type {LiveOfficeScene} from '../shared/live-office-model.ts';
import type { DeliverableEntry, DeliverableChunk } from '../shared/deliverable-types.ts';
import type {
  AtmosphereMode,
  BossRaidStats,
  BotRpgProfile,
  BotWorldCreatorPack,
  BotWorldStatePayload,
  CharacterId,
  CreatorAssetsState,
  DeliveryMode,
  DeskPropId,
  FocusTerminalResponse,
  GitRangeDays,
  GitRepoSummary,
  GitTheaterReel,
  ItemReplyResponse,
  LanguageSetting,
  OpenWorkspaceResponse,
  QuickSendResponse,
  RecordRaidOutcomeInput,
  RpgXpAction,
  SoundMode,
  ThemeId,
  UiLocale,
  ViewMode,
  WeatherMode,
} from './types.ts';

export type { DeliveryMode, ItemReplyResponse, QuickSendResponse };

declare module 'orca' {
  interface PluginRequests {
    'botWorld.autoOwnerVoice': {input:AutoVoiceCommand;output:AutoVoiceReply};
    'botWorld.ownerVoice': {input:OwnerVoiceCommand;output:OwnerVoiceReply};
    'botWorld.refreshLocalCompanion': {input?:undefined;output:boolean};
    'botWorld.companionPreview': {input?:undefined;output:CompanionPreview|null};
    'botWorld.companionTestAction':{input:CompanionTestCommand;output:CompanionTestResponse};
    'botWorld.localRoomReaction': {input:LocalReactionCommand;output:{status:LocalReactionStatus;reaction:OperatorReaction|null;pulse?:OwnerReactionPulse;review?:RoomAnswerReview|null;publicReviewEnabled?:boolean;published?:boolean;armBlock?:LocalReactionArmBlock;advisorAssigned?:boolean;advisor?:AdvisorPublicVisual}|null};
    'botWorld.captureVersionBoard':{input:{layout:CaptureOfficeLayout;expected?:CaptureOfficeLayout|null}|{point:readonly [number,number]|null;movieBoardPlacements?:MovieBoardPlacements|null;photoLayout?:OfficeLayout|null;officeFixtures?:OfficeFixturePlacements|null;displayInventory?:DisplayInventory|null;tokenPoint?:readonly [number,number]|null};output:boolean};
    'botWorld.photoAlbumFrame': {input:{id:string};output:import('../shared/studio-photo-album.ts').StudioAlbumImage|null};
    'botWorld.photoMediaEdit': {input:PhotoMediaCommand;output:boolean};
    'botWorld.capturePhotoVisits':{input:{frame:OfficePhotoFrame|null;roster:readonly string[]};output:boolean};
    'botWorld.captureOwnerPose':{input:{theme:ThemeId;pose:LiveOwnerPose|null};output:boolean};
    'botWorld.captureOutputStatus': {input?:undefined;output:CaptureOutputStatus};
    'botWorld.setCaptureResolution': {input:{resolution:CaptureResolution};output:boolean};
    'botWorld.captureOutputLink': {input?:undefined;output:string|null};
    'botWorld.captureOutputStart': {input:{rehearsal:boolean;createNew?:true;layout?:CaptureOfficeLayout};output:CaptureStartResult};
    'botWorld.captureOutputResetLink': {input:{confirm:true};output:CaptureResetResult};
    'botWorld.captureOutputAdopt': {input:{confirm:true;layout?:CaptureOfficeLayout;replaceOffice?:true;matchSavedOffice?:true};output:CaptureStartResult};
    'botWorld.captureOutputImportLink': {input:{confirm:true;url:string};output:CaptureResetResult};
    'botWorld.captureVisual': {input:CaptureVisualCommand;output:VisualStatus|null};
    'botWorld.captureOutputStop': {input?:undefined;output:CaptureOutputStatus};
    'botWorld.captureRehearsalCue': {input:{kind:ReplyKind|null};output:boolean};
    'botWorld.liveOfficeScene': {input?:undefined;output:{scene:LiveOfficeScene;locale:UiLocale;qqMusic?:QqMusicDisplay;publicAnswer?:import('../shared/local-reaction-policy.ts').PublishedRoomAnswer|null}};
    'botWorld.moveTokenBoard':{input:{point:readonly [number,number]|null};output:boolean};
    'botWorld.setOwnerVisits': {input:{enabled:boolean};output:boolean};
    'botWorld.setLiveGuests': {input:{enabled:boolean;capacity?:20|30};output:boolean};
    'botWorld.setDeliveryShowcase': {input:{enabled:boolean};output:boolean};
    'botWorld.setOwnerSofaRest': {input:{resting:boolean};output:OwnerSofaSetting};
    'botWorld.qqMusicStatus': {input?:undefined;output:QqMusicDisplay};

    'botWorld.deliveryCatalog': {input?:undefined;output:string[]};
    'botWorld.deliveryList': {input:{botId:string};output:DeliverableEntry[]};
    'botWorld.deliveryPart': {input:{botId:string;token:string;offset:number};output:DeliverableChunk|null};
    'botWorld.deliveryValid': {input:{botId:string;token:string};output:boolean};

    'botWorld.getState': {
      input?: { sinceMs?: number; locale?: string };
      output: BotWorldStatePayload;
    };
    'botWorld.refresh': {
      input?: { locale?: string };
      output: BotWorldStatePayload;
    };
    'botWorld.setTheme': {
      input: { themeId: string };
      output: { themeId: ThemeId };
    };
    'botWorld.setAtmosphereMode': {
      input: { atmosphereMode: AtmosphereMode };
      output: { atmosphereMode: AtmosphereMode };
    };
    'botWorld.setWeatherMode': {
      input: { weatherMode: WeatherMode };
      output: { weatherMode: WeatherMode };
    };
    'botWorld.setSoundMode': {
      input: { soundMode: SoundMode };
      output: { soundMode: SoundMode };
    };
    'botWorld.setViewMode': {
      input: { viewMode: ViewMode };
      output: { viewMode: ViewMode };
    };
    'botWorld.setRedactMode': {
      input: { redactMode: boolean };
      output: { redactMode: boolean };
    };
    'botWorld.setBotAppearance': {
      input: { botId: string; characterId: string };
      output: { botAppearances: Record<string, CharacterId> };
    };
    'botWorld.setLanguage': {
      input: { language: LanguageSetting; hostLocale?: string };
      output: { languageSetting: LanguageSetting; locale: UiLocale };
    };
    'botWorld.reportUiError': {
      input: { surface: 'panel' | 'editor'; message: string };
      output: { logged: boolean };
    };
    'botWorld.sendConfirmedBrief': {
      input: { botIds: string[]; message: string; confirmed: true };
      output: { accepted: string[]; unconfirmed: string[] };
    };
    'botWorld.sendQuickMessage': {
      input: { botId: string; message: string };
      output: QuickSendResponse;
    };
    'botWorld.replyNeedsOwnerItem': {
      input: { botId: string; itemNumber: number; answerText: string };
      output: ItemReplyResponse;
    };
    'botWorld.focusTerminal': {
      input: { terminalId: string; botId?: string; workerId?: string };
      output: FocusTerminalResponse;
    };
    'botWorld.openWorkspace': {
      input: { workspaceId: string };
      output: OpenWorkspaceResponse;
    };
    'botWorld.awardRpgXp': {
      input: { botId: string; action: RpgXpAction };
      output: {
        ok: boolean;
        reason?: 'unknown_bot' | 'cooldown';
        profile?: BotRpgProfile;
        xpAwarded: number;
        leveledUp: boolean;
        cooldownRemainingMs?: number;
        rpgProfiles: Record<string, BotRpgProfile>;
      };
    };
    'botWorld.equipDeskProp': {
      input: { botId: string; propId: DeskPropId };
      output: {
        ok: boolean;
        reason?: 'unknown_bot' | 'prop_locked';
        profile?: BotRpgProfile;
        rpgProfiles: Record<string, BotRpgProfile>;
      };
    };
    'botWorld.getCreatorAssets': {
      input?: undefined;
      output: CreatorAssetsState;
    };
    'botWorld.setCustomAvatar': {
      input: { botId: string; dataUrl: string | null };
      output: CreatorAssetsState;
    };
    'botWorld.setCustomBackground': {
      input: { dataUrl: string | null };
      output: CreatorAssetsState;
    };
    'botWorld.importCreatorPack': {
      input: { pack: BotWorldCreatorPack };
      output: CreatorAssetsState;
    };
    'botWorld.resetCustomAssets': {
      input?: { target?: 'all' | 'background' | 'avatars' };
      output: CreatorAssetsState;
    };
    'botWorld.setUiActive': {
      input: { active: boolean; clientId?: string };
      output: { uiActive: boolean; fastIntervalMs: number };
    };
    'botWorld.getRaidStats': {
      input?: undefined;
      output: BossRaidStats;
    };
    'botWorld.recordRaidOutcome': {
      input: RecordRaidOutcomeInput;
      output: BossRaidStats;
    };
    'botWorld.listGitRepos': {
      input?: { locale?: string };
      output: { repos: GitRepoSummary[] };
    };
    'botWorld.getGitHistoryReel': {
      input: {
        repoId: string;
        rangeDays?: GitRangeDays;
        maxCommits?: number;
        locale?: string;
      };
      output: GitTheaterReel;
    };
  }

  interface PluginPanelEvents {
    'botWorld.stateUpdated': BotWorldStatePayload;
  }
}

export {};
