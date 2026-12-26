import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {versionBoardFromPackage,staticVersionBoard,releaseVersion,compareReleaseVersions,VERSION_BOARD_SWAP_MS,type VersionBoardDisplay} from '../shared/version-board.ts';

async function readBundledJson(file:URL,maxBytes:number):Promise<unknown>{
  try{
    const handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const stat=await handle.stat();
      if(!stat.isFile()||stat.size<2||stat.size>maxBytes)return null;
      const bytes=Buffer.allocUnsafe(stat.size+1);
      const {bytesRead}=await handle.read(bytes,0,bytes.length,0);
      return bytesRead===stat.size?JSON.parse(bytes.subarray(0,bytesRead).toString('utf8')):null;
    }finally{await handle.close();}
  }catch{return null;}
}

/** Startup-only read of two fixed paths relative to this plugin, with no settings or network input. */
export async function loadVersionBoardPackage():Promise<VersionBoardDisplay|null>{
  const [manifest,board]=await Promise.all([
    readBundledJson(new URL('../orca-plugin.json',import.meta.url),128*1024),
    readBundledJson(new URL('../assets/release-board.json',import.meta.url),2048),
  ]);
  return versionBoardFromPackage(manifest,board);
}

// The installed worker remembers only versions it actually observed in its own
// storage, not a catalog/tag guess. Persist the high-water before allowing the
// one shared visual cue; a failed write or first installation is static.
export const VERSION_BOARD_SEEN_STORE='botWorld.versionBoardSeen.v1';
type VersionStore={get(key:string):Promise<unknown>;set(key:string,value:{schema:1;version:string;highest:string}):Promise<unknown>};
export async function prepareVersionBoardSwap(board:VersionBoardDisplay|null,store:VersionStore,now:number,visible=true):Promise<VersionBoardDisplay|null>{
 if(!board)return null;
 const current=staticVersionBoard(board),version=releaseVersion(current.runningVersion);
 if(!version)return current;
 try{
  const raw=await store.get(VERSION_BOARD_SEEN_STORE),r=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
  const prior=r?.schema===1&&Object.keys(r).length===3?releaseVersion(r.version):null,highest=prior?releaseVersion(r?.highest):null;
  const valid=prior&&highest&&compareReleaseVersions(highest,prior)>=0;
  const forward=!!valid&&compareReleaseVersions(version,highest!)>0;
  const nextHigh=valid&&compareReleaseVersions(highest!,version)>0?highest!:version;
  if(!valid||prior!==version||highest!==nextHigh){
   const saved=await store.set(VERSION_BOARD_SEEN_STORE,{schema:1,version,highest:nextHigh});
   if(saved===false)return current;
   const confirmed=await store.get(VERSION_BOARD_SEEN_STORE);
   const proof=confirmed&&typeof confirmed==='object'?confirmed as Record<string,unknown>:null;
   if(proof?.schema!==1||proof.version!==version||proof.highest!==nextHigh)return current;
  }
  if(!forward||!visible)return current;
  const startsAt=now+1000;
  return {...current,swap:{from:prior!,startsAt,until:startsAt+VERSION_BOARD_SWAP_MS}};
 }catch{return current;}
}
