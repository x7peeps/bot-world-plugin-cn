import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,open,realpath} from 'node:fs/promises';
import {userInfo} from 'node:os';
import {join,resolve} from 'node:path';
import {localCandidateTracks,parseRecordLrc,recordText,verifiedLiveTrack,type LyricCue,type RecordCandidate} from '../shared/record-player.ts';

const EXPANDED_CANDIDATE_SHA='cf648c829da09262c277f9523b22e1c92ef0e38fab8b7a9c83752b8fb1821076';
const VERIFIED_OWNER_CATALOG_SHA='be01106e6c7922b7d273388c4de4e99064b1d33fee8e49e54da9a6e2baad2a55';
const APPROVED_CANDIDATE_SHA=new Set(['e69b8736e8f25323ee59c3a1cf64aaf4e5188e9cf4ad8b5b1e67f2a089c8a14e','0301c85e13b82994ccad78aa989d3bc744dce82f60b8acd9190820d744cbd94c']);
const MAX_INVENTORY_BYTES=768*1024;
const MAX_LRC_BYTES=48*1024;
export type PrivateRecordClip=Readonly<{title:string;cues:readonly LyricCue[]}>;
/** No filesystem browsing and never open audio, static lyrics, or cover art. */
async function readPinnedText(path:string,max:number){
  const s=await lstat(path);
  if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.uid!==process.getuid?.()||s.size<=0||s.size>max||await realpath(path)!==path)return null;
  const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const n=await f.stat();
    if(n.dev!==s.dev||n.ino!==s.ino||n.size!==s.size||n.mtimeMs!==s.mtimeMs)return null;
    const b=new Uint8Array(s.size);
    const read=await f.read(b,0,b.length,0);
    if(read.bytesRead!==b.length)return null;
    const after=await f.stat();
    return after.size===s.size&&after.mtimeMs===s.mtimeMs?b:null;
  }finally{await f.close();}
}
async function acceptedInventory(source:'candidate'|'expanded'|'approved'='candidate'){
  const home=await realpath(userInfo().homedir);
  const inventory=join(home,'orca','projects','\u8d5a\u94b1\u4f5c\u6218\u5ba4','\u66f2\u5e93',source==='approved'?'2_better-live-library-20261223.json':
    source==='expanded'?'2_better-live-library-expanded-20261223.json':'2_better-live-library-2026-12-22.json');
  const bytes=await readPinnedText(inventory,MAX_INVENTORY_BYTES);
  if(!bytes)return null;
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(source==='approved'?digest!==VERIFIED_OWNER_CATALOG_SHA:source==='expanded'?digest!==EXPANDED_CANDIDATE_SHA:!APPROVED_CANDIDATE_SHA.has(digest))return null;
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  return {home,data,digest,list:localCandidateTracks(data,source),rows:source==='expanded'?data.candidates:data.tracks};
}
const safeInventory=async(source:'candidate'|'expanded'|'approved')=>acceptedInventory(source).catch(()=>null);
export async function privateRecordCatalog():Promise<readonly RecordCandidate[]>{
  const formal=await safeInventory('approved');
  if(formal?.list.length)return formal.list;
  const expanded=await safeInventory('expanded');
  return expanded?.list.length?expanded.list:(await safeInventory('candidate'))?.list??[];
}
export async function privateRecordClip(id:string):Promise<PrivateRecordClip|null>{
  const parts=/^(candidate|expanded|approved)-(0|[1-9][0-9]{0,2})$/u.exec(id);
  if(!parts||Number(parts[2])>=512)return null;
  try{
    const source=await safeInventory(parts[1] as 'candidate'|'expanded'|'approved'), row=source?.list.find(x=>x.id===id);
    if(!source||!row)return null;
    const raw=source.rows[Number(parts[2])];
    const path=raw.lrc_path;
    const root=join(source.home,'Documents','Music')+'/';
    if(row.instrumental||typeof path!=='string'||path.length>900||!path.startsWith(root)||!path.endsWith('.lrc')||resolve(path)!==path)
      return {title:row.title,cues:[]};
    const data=await readPinnedText(path,MAX_LRC_BYTES);
    if(!data)return {title:row.title,cues:[]};
    // Private preview only: transfer an initial sample, not the full text of a track.
    const lyrics=parseRecordLrc(new TextDecoder('utf-8',{fatal:true}).decode(data)).filter(x=>recordText(x.text,46)).slice(0,4);
    return {title:row.title,cues:lyrics};
  }catch{return null;}
}

/** Still metadata only. No network, audio files or playback are reachable from this adapter. */
export async function ownerApprovedLocalTracks(){
  try{
    const r=await safeInventory('approved');
    if(!r||r.digest!==VERIFIED_OWNER_CATALOG_SHA||!Array.isArray(r.data.tracks)||!Array.isArray(r.data.live_whitelist))return [];
    const ids=new Set<string>();
    const permittedRows=r.data.tracks.flatMap((row:Record<string,unknown>)=>{
      if(!row||typeof row.id!=='string'||ids.has(row.id)||row.confirmedVia!=='owner_chat_item400'||
        typeof row.confirmedBy!=='string'||!row.confirmedBy.includes('item 400')||typeof row.confirmedAt!=='string'||
        !Array.isArray(row.allowedUse)||row.live_whitelist_eligible!==true)return [];
      if(row.risk_class!=='A'&&row.risk_class!=='B'||row.risk_class==='B'&&
        (typeof row.confirmationNote!=='string'||!row.confirmationNote.trim())||typeof row.sha256!=='string'||!/^[0-9a-f]{64}$/u.test(row.sha256))return [];
      const allowed=row.allowedUse;
      if(allowed.length!==2||!allowed.includes('live')||!allowed.includes('24h_replay'))return [];
      const scope: string[]=[];
      if(allowed.includes('live'))scope.push('stream');
      if(allowed.includes('24h_replay'))scope.push('replay24h');
      const permitted=verifiedLiveTrack(r.data,{id:row.id,title:row.title,licenseScope:row.licenseScope,liveAllowed:row.liveAllowed,
        confirmedBy:'owner_chat_item400',confirmedAt:Date.parse(row.confirmedAt),scopes:scope},row.id);
      if(!permitted)return [];
      ids.add(row.id);return [{...permitted,sha256:row.sha256}];
    });
    const order=Array.isArray(r.data.default_order?.whitelist_order)?r.data.default_order.whitelist_order:r.data.live_whitelist;
    const indexed=new Map(permittedRows.map(v=>[v.id,v]));
    const output:typeof permittedRows=[];
    for(const id of order.slice(0,512)){
      if(typeof id!=='string')continue;
      const row=indexed.get(id);if(row){output.push(row);indexed.delete(id);}
    }
    return [...output,...indexed.values()];
  }catch{return [];}
}
