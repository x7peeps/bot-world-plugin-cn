import {constants} from 'node:fs';
import {userInfo} from 'node:os';
import {join} from 'node:path';
import {lstat,open,realpath} from 'node:fs/promises';
import {LocalCompanionV1ReadOnly,decodePendingQa,type CompanionRead} from './live-companion-v1.ts';
import {ownerApprovedLocalTracks} from './record-local-library.ts';
import {decodeCompanionExtras,type PreviewDetails} from './live-companion-preview-details.ts';
import type {LiveRoomBatch} from '../shared/live-office-model.ts';

const ROOT='http://127.0.0.1:18765/api/botworld/v1';
const HEALTH=ROOT+'/health';
const CATALOG=ROOT+'/music/catalog?mode=preview_offline';
const REQUESTS=ROOT+'/music/requests?cursor=0&limit=20';
const ARCHIVE=ROOT+'/archive/stats';
const FEEDBACK=ROOT+'/feedback?cursor=0&limit=20';
const QA=ROOT+'/qa-review/pending?includePreview=true';
const DALU=ROOT+'/tts/health';
const TOKEN=/^[A-Za-z0-9._~+/-]{24,250}={0,2}$/;
const previewAuthority={mode:'preview_offline',room:'preview-room'} as const;
type Requester=(url:string,options:RequestInit)=>Promise<Response>;
type Health='ready'|'offline'|'unknown';
export type CompanionPreview=Readonly<{status:CompanionRead['status'];retryMs:number;
  batch:LiveRoomBatch|null;pending:number;blocked:number;takeover:boolean;dalu:Health;details:PreviewDetails|null}>;
const INACTIVE={status:'blocked',retryMs:5000,batch:null,pending:0,blocked:0,takeover:false,dalu:'unknown',details:null} as const;
type Checks=Pick<CompanionPreview,'pending'|'blocked'|'takeover'|'dalu'|'details'>;

/** Token policy is pinned to the operator-specified file. No search, shell or wider credential access. */
export async function companionPreviewToken(){
  try{
    const h=await realpath(userInfo().homedir);
    const path=join(h,'.orca','bots','bot-12','runtime','local_token');
    const s=await lstat(path);
    if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.uid!==process.getuid?.()||(s.mode&0o7777)!==0o600||
      s.size<24||s.size>256||await realpath(path)!==path)return null;
    const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const p=await f.stat();
      if(p.ino!==s.ino||p.dev!==s.dev||p.size!==s.size||p.mtimeMs!==s.mtimeMs||(p.mode&0o7777)!==0o600)return null;
      const bytes=new Uint8Array(p.size);
      if((await f.read(bytes,0,bytes.length,0)).bytesRead!==p.size)return null;
      const done=await f.stat();
      if(done.mtimeMs!==p.mtimeMs||done.size!==p.size||(done.mode&0o7777)!==0o600)return null;
      const key=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r?\n$/u,'');
      return TOKEN.test(key)?key:null;
    }finally{await f.close();}
  }catch{return null;}
}
async function smallObject(path:typeof QA|typeof DALU|typeof HEALTH|typeof CATALOG|typeof REQUESTS|typeof ARCHIVE|typeof FEEDBACK,key:string,signal:AbortSignal,transport:Requester){
  try{
    const r=await transport(path,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',
      headers:{'X-Local-Token':key,Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(3000)])});
    if(signal.aborted||r.redirected||(r.url&&r.url!==path)||!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))return null;
    const stream=r.body?.getReader();if(!stream)return null;
    const max=(path===CATALOG?512:24)*1024;
    if(Number(r.headers.get('content-length'))>max){await stream.cancel().catch(()=>{});stream.releaseLock();return null;}
    const buf=new Uint8Array(max);let at=0;
    try{
      for(;;){
        const row=await stream.read();if(row.done)break;
        if(!row.value||at+row.value.length>max){await stream.cancel().catch(()=>{});return null;}
        buf.set(row.value,at);at+=row.value.length;
      }
    }finally{stream.releaseLock();}
    const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,at))) as Record<string,unknown>;
    return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:null;
  }catch{return null;}
}

/** No live feed, POST, approvals, voice synthesis, file export or audio playback. */
export class CompanionPreviewReader{
  private readonly feed:LocalCompanionV1ReadOnly;
  private checks:Checks=INACTIVE;
  private until=0;
  private lastRequest=-Infinity;
  private reading=false;
  constructor(private readonly credential=companionPreviewToken,private readonly transport:Requester=fetch,
    private readonly now=Date.now,private readonly proof=ownerApprovedLocalTracks,private readonly legacyMusic=false){
    this.feed=new LocalCompanionV1ReadOnly(credential,transport,now);
  }
  private clear(status:CompanionRead['status'],takeover=false,retryMs=5000):CompanionPreview{
    this.checks=INACTIVE;this.until=0;this.feed.reset();
    return {...INACTIVE,status,retryMs,takeover};
  }
  async read(signal:AbortSignal):Promise<CompanionPreview>{
    if(signal.aborted||this.reading)return INACTIVE;
    if(this.now()-this.lastRequest<1000)return {...INACTIVE,status:'retry',retryMs:1000};
    this.lastRequest=this.now();
    this.reading=true;
    try{
      const key=await this.credential();
      if(!key||!TOKEN.test(key)||signal.aborted)return this.clear('blocked');
      const h=await smallObject(HEALTH,key,signal,this.transport);
      if(!h||signal.aborted)return this.clear('retry');
      if(h.ok!==true||h.mode!=='preview_offline'||h.recordingEnabled!==false||h.outboundDanmuEnabled!==false||
        h.complianceHealthy!==true||h.takeoverLocked!==false)return this.clear('blocked',true);
      const cursor=await this.feed.read(previewAuthority,signal);
      if(signal.aborted)return INACTIVE;
      if(!cursor.ok)return this.clear(cursor.status,false,cursor.retryMs);
      if(this.now()>=this.until){
        // Abort/mode checks precede panel exposure. Credentials and raw data never leave this worker.
        const run=(path:Parameters<typeof smallObject>[0])=>signal.aborted?Promise.resolve(null):smallObject(path,key,signal,this.transport);
        const q=await run(QA);
        if(signal.aborted)return INACTIVE;
        if(!q)return this.clear('retry');
        if(q.mode!=='preview_offline'||q.takeoverLocked!==false||q.ok!==true)return this.clear('blocked',true);
        const d=await run(DALU);
        const catalog=this.legacyMusic?await run(CATALOG):null;
        if(catalog&&(catalog.mode!=='preview_offline'||catalog.recordingEnabled!==false))return this.clear('blocked',true);
        const requests=await run(REQUESTS),archive=await run(ARCHIVE),feedback=await run(FEEDBACK);
        const grants=signal.aborted||!this.legacyMusic?[]:await this.proof();
        if(signal.aborted)return INACTIVE;
        const pending=decodePendingQa(q,true);
        this.checks={pending:pending.length,blocked:pending.filter(x=>x.shouldReject).length,takeover:false,
          dalu:d?.ok===true&&d.voice==='dalu'&&d.circuitOpen!==true?'ready':'offline',
          details:decodeCompanionExtras(catalog,requests,archive,feedback,grants)};
        this.until=this.now()+15_000;
      }
      return {...this.checks,status:cursor.status,retryMs:2000,batch:cursor.batch};
    }catch{return this.clear('retry');}finally{this.reading=false;}
  }
}
