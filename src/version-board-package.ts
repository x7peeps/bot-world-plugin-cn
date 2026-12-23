import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {versionBoardFromPackage,type VersionBoardDisplay} from '../shared/version-board.ts';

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
