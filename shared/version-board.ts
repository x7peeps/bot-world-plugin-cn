import type {OfficePoint} from './assets-catalog.ts';
import {exactVersionBoard,releaseBoardBody,VERSION_BOARD_ALT,VERSION_BOARD_HOME} from './office-prop-placement.ts';

const CHANGE_IDS=['versionBoard','advisorGestures','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports','coworkerRoleNames','movieLightboxControls','ownerVoiceDefault','captureResolution','stableCaptureLink','movieImageOnly','rhythmPractice','photoCorner','officeLayout','ledStudio','mapLivePolish','liveConfiguration','cleanBotLabels','displayStock','directStockroom','freeFloorPlacement','studioRugRepair','studioOcclusion','compactLiveConfig','captureLayoutSync','captureLayoutRestore','captureOfficeSelection','preciseFloorPlacement','liveAutoEntry','roomPlay','helperTransfers','approvedLongReports','publicOriginals','twoLineLyrics','visitorPoll','localCatalog','voiceThanksV3','guestProgression','ownerAvatarReplies','deliveryCardBatches','nasStudioAlbum','streamGeneration','ownerStateQuestions','remainingDecor','movingTree','privateAlbumRecovery','spriteRecovery','guestGathering','guestReadableNames','guestSelfWalk','eventCountCompat','guestChatMoments','noIdleGuides','protectedLiveLayout','layoutSaveRecovery','sharedDeskOrnaments','ornamentStockroom','treeStockroom','albumCover','guestDoorRecency','regionNames','deliveryMediaV3','originalZoneStyle'] as const;
type VersionChange=typeof CHANGE_IDS[number];
export const CUMULATIVE_VERSION_BOARD_CHANGES=['advisorGestures','versionBoard','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports'] as const satisfies readonly VersionChange[];
export type VersionBoardDisplay=Readonly<{runningVersion:string;publishedVersion?:string;changes:readonly VersionChange[];currentChanges?:readonly VersionChange[]}>;

const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const semver=(v:unknown):string|null=>typeof v==='string'&&v.length<=14&&v===v.trim()&&/^(?:0|[1-9]\d{0,3})\.(?:0|[1-9]\d{0,3})\.(?:0|[1-9]\d{0,3})$/.test(v)?v:null;
const knownChanges=new Set<unknown>(CHANGE_IDS);

/** Public scene allowlist: stable package versions and predefined change keys, no free-form note text. */
export function readVersionBoardDisplay(raw:unknown):VersionBoardDisplay|null{
  const row=object(raw),runningVersion=semver(row?.runningVersion);
  if(!row||!runningVersion)return null;
  const publishedVersion=semver(row.publishedVersion);
  const changes=Array.isArray(row.changes)?Array.from(new Set(row.changes.slice(0,CHANGE_IDS.length)
    .filter((x):x is VersionChange=>knownChanges.has(x)))):[];
  const currentChanges=Array.isArray(row.currentChanges)?Array.from(new Set(row.currentChanges.slice(0,CHANGE_IDS.length).filter((x):x is VersionChange=>knownChanges.has(x)&&changes.includes(x as VersionChange)))):[];
  return {runningVersion,...(publishedVersion?{publishedVersion}:{}),changes,...(currentChanges.length?{currentChanges}:{})};
}

/** Only call with the plugin's fixed, trusted packaged files; never with bridge or settings data. */
export function versionBoardFromPackage(manifest:unknown,bundled:unknown):VersionBoardDisplay|null{
  const runningVersion=semver(object(manifest)?.version),spec=object(bundled);
  if(!runningVersion)return null;
  if(spec?.packagedFor!==runningVersion)return {runningVersion,changes:[]};
  const receipt=object(spec.receipt);
  return readVersionBoardDisplay({runningVersion,changes:spec.changes,currentChanges:spec.currentChanges,
    publishedVersion:receipt?.source==='catalog-confirmed'&&typeof receipt.releaseId==='string'&&receipt.releaseId===receipt.releaseId.trim()&&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(receipt.releaseId)?receipt.version:undefined});
}

export const versionBoardBody=releaseBoardBody;
/** Keep a saved legal anchor. A newly changed shared prop can occupy that
 * anchor in this document; the display yields without overwriting the save. */
export function versionBoardPoint(tokenPoint?:OfficePoint,preferred?:OfficePoint|null):OfficePoint {
  return exactVersionBoard(preferred,tokenPoint)??exactVersionBoard(VERSION_BOARD_HOME,tokenPoint)??
    exactVersionBoard(VERSION_BOARD_ALT,tokenPoint)??VERSION_BOARD_HOME;
}
