import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,open,opendir,realpath} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join,resolve,extname,isAbsolute} from 'node:path';
import type {DeliverableEntry,DeliverableChunk,DeliverableKind} from '../shared/deliverable-types.ts';

export type LocalBotIdentity = {id:string;name:string};
export type DeliverableAccess = {runtimeId:string;roster:readonly LocalBotIdentity[]};
const AUTHORED_DIRS=['deliveries','deliverables','学习交付区','输出','artifacts'] as const;
const BOT_HOME=/^bot-\d{1,12}$/;
const PROFILE_BOT_HOME=/^[a-z0-9][a-z0-9-]{0,119}$/;
export type DeliveryRoot = {path:string;layout:'profile'|'legacy'};
const MAX_HOME_RECORDS=300, MAX_DIR_ENTRIES=600, MAX_OPEN_HANDLES=144, MAX_BYTES_PER_CHUNK=120*1024;
const MAX_TEXT_BYTES=512*1024, MAX_IMAGE_BYTES=8*1024*1024, MAX_PDF_BYTES=8*1024*1024, MAX_VIDEO_BYTES=16*1024*1024;
const TOKEN_TTL_MS=10*60*1000;
const MAX_PARALLEL_READS=3, TRANSFER_BUDGET=24*1024*1024, METADATA_CONCURRENCY=3;
const SAFE_TEXT=/^[^\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069/\\]+$/u;
const TOKEN=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fileTypes:Readonly<Record<string,readonly [DeliverableKind,string,number]>>=Object.freeze({
  '.png':['image','image/png',MAX_IMAGE_BYTES], '.jpg':['image','image/jpeg',MAX_IMAGE_BYTES],
  '.jpeg':['image','image/jpeg',MAX_IMAGE_BYTES], '.webp':['image','image/webp',MAX_IMAGE_BYTES],
  '.gif':['image','image/gif',MAX_IMAGE_BYTES], '.mp4':['video','video/mp4',MAX_VIDEO_BYTES],
  '.webm':['video','video/webm',MAX_VIDEO_BYTES], '.mov':['video','video/quicktime',MAX_VIDEO_BYTES],
  '.pdf':['pdf','application/pdf',MAX_PDF_BYTES], '.md':['markdown','text/markdown',MAX_TEXT_BYTES],
  '.markdown':['markdown','text/markdown',MAX_TEXT_BYTES], '.txt':['text','text/plain',MAX_TEXT_BYTES],
  '.csv':['text','text/plain',MAX_TEXT_BYTES], '.json':['text','text/plain',MAX_TEXT_BYTES],
  '.log':['text','text/plain',MAX_TEXT_BYTES],
});
type Stat=Awaited<ReturnType<typeof fileStat>>;
type BoundHome={id:string;name:string;home:string;stamp:string;identity:string;};
type FileRecord={entry:DeliverableEntry; home:BoundHome; path:string; dir:string; dirStamp:string; version:string; runtimeId:string;expires:number;};
type Proposal=Omit<FileRecord,'expires'|'runtimeId'>;

export function defaultDeliveryRoots(env:NodeJS.ProcessEnv=process.env):DeliveryRoot[]{
  const roots:DeliveryRoot[]=[{path:join(homedir(),'.orca','bots'),layout:'legacy'}];
  const path=env.ORCA_USER_DATA_PATH;
  // This value comes from the trusted Orca worker launch, never from panel input.
  if(path&&isAbsolute(path)&&!/[\u0000-\u001f\u007f]/.test(path))
    roots.unshift({path:join(path,'bots'),layout:'profile'});
  return roots;
}
const owned=(s:{uid:number;mode:number})=>(typeof process.getuid!=='function'||s.uid===process.getuid()) && (s.mode&0o022)===0;
const version=(s:NonNullable<Stat>)=>[s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs].join(':');
const identityKey=(s:{ino:number;dev:number})=>s.dev+':'+s.ino;
function safeTitle(s:string){return s.length>0&&s.length<=200&&SAFE_TEXT.test(s);}
function safeFileName(n:string){
  return safeTitle(n)&&!n.startsWith('.')&&!/^(?:secret|credentials?|tokens?|passwords?|id_rsa)(?:[. _-]|$)/i.test(n) &&
    !/\.(?:pem|key|p12|pfx|env|kdbx|sqlite3?|db)$/i.test(n);
}
function readType(name:string,size:number):[DeliverableKind,string]{
  const ext=extname(name).toLowerCase();
  const row=Object.hasOwn(fileTypes,ext)?fileTypes[ext]:undefined;
  return row && size>0 && size<=row[2]?[row[0],row[1]]:['info','application/octet-stream'];
}
async function dirStamp(path:string):Promise<string|null>{
  try{
    const s=await lstat(path);
    if(!s.isDirectory()||s.isSymbolicLink()||!owned(s)||await realpath(path)!==path)return null;
    return identityKey(s);
  }catch{return null;}
}
async function fileStat(path:string){
  try{
    const s=await lstat(path);
    return s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&owned(s)&&await realpath(path)===path?s:null;
  }catch{return null;}
}
async function dirEntries(path:string,max:number){
  try{
    const dir=await opendir(path);
    try{
      const entries=[];
      while(entries.length<=max){
        const row=await dir.read();
        if(!row)return entries;
        entries.push(row);
      }
      return null;
    }finally{await dir.close();}
  }catch{return null;}
}
function matchesHeader(mime:string,data:Uint8Array){
  const lead=(s:string,off=0)=>[...s].every((c,i)=>data[off+i]===c.charCodeAt(0));
  switch(mime){
    case 'image/png': {
      if(data.length<24||!lead('\u0089PNG\r\n\u001a\n')||!lead('IHDR',12))return false;
      const read32=(n:number)=>data[n]*16_777_216+data[n+1]*65_536+data[n+2]*256+data[n+3];
      const width=read32(16),height=read32(20);
      return !!width&&!!height&&width<=8192&&height<=8192&&width*height<=28_000_000;
    }
    case 'image/jpeg': return data[0]===0xff&&data[1]===0xd8&&data[2]===0xff;
    case 'image/webp': return lead('RIFF')&&lead('WEBP',8);
    case 'image/gif': {
      const w=data[6]+256*data[7],h=data[8]+256*data[9];
      return (lead('GIF87a')||lead('GIF89a'))&&w>0&&h>0&&w<=8192&&h<=8192&&w*h<=28_000_000;
    }
    case 'video/mp4': case 'video/quicktime': return lead('ftyp',4);
    case 'video/webm': return data[0]===0x1a&&data[1]===0x45&&data[2]===0xdf&&data[3]===0xa3;
    case 'application/pdf': return lead('%PDF-');
    case 'text/markdown': case 'text/plain': return !data.includes(0);
    default:return false;
  }
}
async function readIdentity(path:string,home:string,stamp:string){
  const s=await fileStat(path);
  if(!s||s.size<2||s.size>32768)return null;
  try{
    const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try {
      if(version(await fd.stat())!==version(s)||await dirStamp(home)!==stamp)return null;
      const buf=Buffer.alloc(s.size);
      const res=await fd.read(buf,0,s.size,0);
      const after=await fileStat(path);
      if(res.bytesRead!==s.size||!after||version(after)!==version(s)||await dirStamp(home)!==stamp)return null;
      const raw:unknown=JSON.parse(buf.toString('utf8'));
      if(!raw||typeof raw!=='object'||!('id' in raw)||!('name' in raw)||
         typeof raw.id!=='string'||typeof raw.name!=='string'||!safeTitle(raw.id)||!safeTitle(raw.name))return null;
      return {id:raw.id,name:raw.name,marker:version(s)};
    }finally{await fd.close();}
  }catch{return null;}
}

/** Read only authored delivery folders for a proven local identity.
 * No caller paths; all content is read by a verified descriptor, not a path read. */
export class BotDeliverableStore{
  private entries=new Map<string,FileRecord>();
  private activeReads=0;
  private activeMetadata=0;
  private bytesInWindow=0;
  private windowStart=0;
  private discovery:Promise<BoundHome[]>|null=null;
  private revoked=0;
  private readonly roots:readonly DeliveryRoot[];
  constructor(root:string|readonly DeliveryRoot[],private readonly access:()=>DeliverableAccess|null,private readonly clock=Date.now){
    const roots:readonly DeliveryRoot[]=typeof root==='string'?[{path:root,layout:'legacy'}]:root;
    const canonical=roots.map(r=>({path:resolve(r.path),layout:r.layout}));
    this.roots=canonical.filter((r,i)=>canonical.findIndex(x=>x.path===r.path)===i);
  }
  clear(){this.revoked++;this.entries.clear();this.discovery=null;}
  private current(){return this.access();}
  private async findHomes(guard:DeliverableAccess):Promise<BoundHome[]>{
    if(!guard.runtimeId||guard.roster.length>MAX_HOME_RECORDS)return [];
    const homes:BoundHome[]=[];
    const ids=new Map<string,number>(),names=new Map<string,number>();
    let examined=0;
    for(const root of this.roots){
      const rootStamp=await dirStamp(root.path);
      if(!rootStamp)continue;
      const rows=await dirEntries(root.path,MAX_HOME_RECORDS);
      if(!rows)return [];  // Could not bound the identity query.
      const pattern=root.layout==='profile'?PROFILE_BOT_HOME:BOT_HOME;
      for(const d of rows){
        if(!d.isDirectory()||!pattern.test(d.name))continue;
        if(++examined>MAX_HOME_RECORDS)return [];
        const home=join(root.path,d.name),stamp=await dirStamp(home);
        if(!stamp)continue;
        const meta=await readIdentity(join(home,'bot.json'),home,stamp);
        if(!meta)continue;
        ids.set(meta.id,(ids.get(meta.id)??0)+1);
        names.set(meta.name,(names.get(meta.name)??0)+1);
        homes.push({id:meta.id,name:meta.name,home,stamp,identity:meta.marker});
      }
      if(await dirStamp(root.path)!==rootStamp)return [];
    }
    return homes.filter(h=>ids.get(h.id)===1&&names.get(h.name)===1&&
      guard.roster.filter(b=>b.id===h.id).length===1&&guard.roster.filter(b=>b.name===h.name).length===1&&
      guard.roster.some(b=>b.id===h.id&&b.name===h.name));
  }

  async catalog():Promise<string[]>{
    const guard=this.current(),gen=this.revoked;
    if(!guard)return [];
    const job=this.discovery??this.findHomes(guard);
    this.discovery=job;
    try {
      const homes=await job,result:string[]=[];
      for(const h of homes){
        for(const base of AUTHORED_DIRS)if(await dirStamp(join(h.home,base))){ result.push(h.id); break; }
      }
      const now=this.current();
      return now&&now.runtimeId===guard.runtimeId&&this.revoked===gen
        ?result.filter(id=>now.roster.some(x=>x.id===id&&guard.roster.some(b=>b.id===id&&b.name===x.name))):[];
    }finally{if(this.discovery===job)this.discovery=null;}
  }

  async list(botId:string):Promise<DeliverableEntry[]>{
    if(this.activeMetadata>=METADATA_CONCURRENCY)return [];
    this.activeMetadata++;
    try{return await this.listVerified(botId);}
    finally{this.activeMetadata--;}
  }

  private async listVerified(botId:string):Promise<DeliverableEntry[]>{
    const guard=this.current(),gen=this.revoked;
    if(!guard||typeof botId!=='string'||!safeTitle(botId)||!guard.roster.some(b=>b.id===botId))return [];
    const home=(await this.findHomes(guard)).find(x=>x.id===botId);
    if(!home)return [];
    const candidates:Proposal[]=[];
    for(const base of AUTHORED_DIRS){
      const dir=join(home.home,base),stamp=await dirStamp(dir);
      if(!stamp)continue;
      const start=candidates.length;
      for(const e of await dirEntries(dir,MAX_DIR_ENTRIES)??[]){
        if(!e.isFile()||!safeFileName(e.name))continue;
        const path=join(dir,e.name),s=await fileStat(path);
        if(!s)continue;
        const [kind,mime]=readType(e.name,s.size);
        candidates.push({entry:{token:randomUUID(),name:e.name,kind,mime,size:s.size,modifiedMs:s.mtimeMs},
          home,path,dir,dirStamp:stamp,version:version(s)});
      }
      if(await dirStamp(dir)!==stamp)candidates.splice(start);
    }
    const now=this.current();
    if(!now||this.revoked!==gen||now.runtimeId!==guard.runtimeId||
      !now.roster.some(b=>b.id===botId&&b.name===home.name)||
      await this.sameHome(home)===false)return [];
    // Nothing below this point suspends between a policy check and returning entries.
    const final=this.current();
    if(!final||final.runtimeId!==now.runtimeId||this.revoked!==gen)return [];
    candidates.sort((a,b)=>b.entry.modifiedMs-a.entry.modifiedMs||a.entry.name.localeCompare(b.entry.name));
    const top=candidates.slice(0,12);
    for(const record of top)this.entries.set(record.entry.token,{...record,runtimeId:guard.runtimeId,expires:this.clock()+TOKEN_TTL_MS});
    for(const [key,row] of this.entries)if(row.expires<=this.clock()||this.entries.size>MAX_OPEN_HANDLES)this.entries.delete(key);
    return top.map(x=>x.entry);
  }

  private record(botId:string,token:string){
    if(typeof token!=='string'||!TOKEN.test(token))return null;
    const found=this.entries.get(token),guard=this.current();
    if(!guard||!found||found.runtimeId!==guard.runtimeId||found.expires<=this.clock()||
      found.home.id!==botId||!guard.roster.some(b=>b.id===botId&&b.name===found.home.name))return null;
    return found;
  }
  private async sameHome(home:BoundHome){
    if(await dirStamp(home.home)!==home.stamp)return false;
    const meta=await readIdentity(join(home.home,'bot.json'),home.home,home.stamp);
    return meta?.id===home.id&&meta.name===home.name&&meta.marker===home.identity;
  }
  private async verify(row:FileRecord){
    if(!await this.sameHome(row.home)||await dirStamp(row.dir)!==row.dirStamp)return false;
    const s=await fileStat(row.path);
    return !!s&&version(s)===row.version;
  }
  private async uniqueNow(row:FileRecord){
    const guard=this.current();
    if(!guard)return false;
    return (await this.findHomes(guard)).some(h=>h.id===row.home.id&&h.home===row.home.home&&h.identity===row.home.identity);
  }
  async valid(botId:string,token:string){
    const row=this.record(botId,token);
    const ok=!!row&&await this.verify(row)&&await this.uniqueNow(row)&&this.record(botId,token)===row;
    if(!ok&&row)this.entries.delete(token);
    return ok;
  }
  async part(botId:string,token:string,offset:number):Promise<DeliverableChunk|null>{
    const row=this.record(botId,token);
    if(!row||row.entry.kind==='info'||!Number.isSafeInteger(offset)||offset<0||offset>=row.entry.size||
      offset%MAX_BYTES_PER_CHUNK!==0||this.activeReads>=MAX_PARALLEL_READS||process.platform==='win32')return null;
    const count=Math.min(MAX_BYTES_PER_CHUNK,row.entry.size-offset);
    const now=this.clock();
    if(now<this.windowStart||now-this.windowStart>=60_000){this.windowStart=now;this.bytesInWindow=0;}
    if(this.bytesInWindow+count>TRANSFER_BUDGET)return null;
    this.bytesInWindow+=count;
    this.activeReads++;
    try{
      if(offset===0&&!await this.uniqueNow(row))return null;
      if(!await this.verify(row)||this.record(botId,token)!==row)return null;
      const fd=await open(row.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      try{
        const own=await fd.stat();
        if(!own.isFile()||own.nlink!==1||version(own)!==row.version||
          !await this.verify(row)||this.record(botId,token)!==row)return null;
        const header=Buffer.alloc(Math.min(32,row.entry.size));
        const {bytesRead:head}=await fd.read(header,0,header.length,0);
        if(head!==header.length||!matchesHeader(row.entry.mime,header)||this.record(botId,token)!==row)return null;
        const chunk=Buffer.alloc(count);
        const {bytesRead}=await fd.read(chunk,0,count,offset);
        if(bytesRead!==count||!await this.verify(row)||this.record(botId,token)!==row||
          version(await fd.stat())!==row.version||this.record(botId,token)!==row)return null;
        return {base64:chunk.toString('base64'),offset,size:count,done:offset+count===row.entry.size};
      }finally{await fd.close();}
    }catch{return null;}
    finally{this.activeReads--;}
  }
}
