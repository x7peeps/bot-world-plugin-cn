import type {OfficePoint} from './assets-catalog.ts';
import {boardBody} from './token-board.ts';

const CHANGE_IDS=['versionBoard','advisorGestures','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports'] as const;
type VersionChange=typeof CHANGE_IDS[number];
export type VersionBoardDisplay=Readonly<{runningVersion:string;publishedVersion?:string;changes:readonly VersionChange[]}>;

const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const semver=(v:unknown):string|null=>typeof v==='string'&&v.length<=14&&v===v.trim()&&/^(?:0|[1-9]\d{0,3})\.(?:0|[1-9]\d{0,3})\.(?:0|[1-9]\d{0,3})$/.test(v)?v:null;
function compareVersions(a:string,b:string){
  const [major,minor,patch]=a.split('.').map(Number),[otherMajor,otherMinor,otherPatch]=b.split('.').map(Number);
  return major-otherMajor||minor-otherMinor||patch-otherPatch;
}
const knownChanges=new Set<unknown>(CHANGE_IDS);

/** Public scene allowlist: stable package versions and predefined change keys, no free-form note text. */
export function readVersionBoardDisplay(raw:unknown):VersionBoardDisplay|null{
  const row=object(raw),runningVersion=semver(row?.runningVersion);
  if(!row||!runningVersion)return null;
  const publishedVersion=semver(row.publishedVersion);
  const changes=Array.isArray(row.changes)?Array.from(new Set(row.changes.slice(0,6)
    .filter((x):x is VersionChange=>knownChanges.has(x)))).slice(0,3):[];
  return {runningVersion,...(publishedVersion&&compareVersions(publishedVersion,runningVersion)<=0?{publishedVersion}:{}),changes};
}

/** Only call with the plugin's fixed, trusted packaged files; never with bridge or settings data. */
export function versionBoardFromPackage(manifest:unknown,bundled:unknown):VersionBoardDisplay|null{
  const runningVersion=semver(object(manifest)?.version),spec=object(bundled);
  if(!runningVersion)return null;
  if(spec?.packagedFor!==runningVersion)return {runningVersion,changes:[]};
  const receipt=object(spec.receipt);
  return readVersionBoardDisplay({runningVersion,changes:spec.changes,
    publishedVersion:receipt?.source==='catalog-confirmed'&&typeof receipt.releaseId==='string'&&receipt.releaseId===receipt.releaseId.trim()&&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(receipt.releaseId)?receipt.version:undefined});
}

const VERSION_BOARD_BAYS:readonly OfficePoint[]=[[514,730],[400,728]];
export function versionBoardBody([x,y]:OfficePoint){return [x-57,y-63,x+57,y+4] as const;}
/** Static authored bays; yield next door if the existing draggable token board uses the first bay. */
export function versionBoardPoint(tokenPoint?:OfficePoint):OfficePoint{
  if(!tokenPoint)return VERSION_BOARD_BAYS[0];
  const a=boardBody(tokenPoint);
  return VERSION_BOARD_BAYS.find(q=>{
    const b=versionBoardBody(q);
    return a[2]+4<=b[0]||b[2]+4<=a[0]||a[3]+4<=b[1]||b[3]+4<=a[1];
  })??VERSION_BOARD_BAYS[0]; // Token bays are authored and cannot obstruct both.
}
