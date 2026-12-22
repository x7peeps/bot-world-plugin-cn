import {constants} from 'node:fs';
import {userInfo} from 'node:os';
import {join} from 'node:path';
import {lstat,open,realpath} from 'node:fs/promises';
import {LocalCompanionV1ReadOnly,decodePendingQa,type CompanionRead} from './live-companion-v1.ts';
import type {LiveRoomBatch} from '../shared/live-office-model.ts';

const ROOT='http://127.0.0.1:18765/api/botworld/v1';
const QA=ROOT+'/qa-review/pending?includePreview=true';
const DALU=ROOT+'/tts/health';
const TOKEN=/^[A-Za-z0-9._~+/-]{24,250}={0,2}$/;
const previewAuthority={mode:'preview_offline',room:'preview-room'} as const;
type Requester=(url:string,options:RequestInit)=>Promise<Response>;
type Health='ready'|'offline'|'unknown';
export type CompanionPreview=Readonly<{status:CompanionRead['status'];retryMs:number;
  batch:LiveRoomBatch|null;pending:number;blocked:number;takeover:boolean;dalu:Health}>;
const INACTIVE={status:'blocked',retryMs:5000,batch:null,pending:0,blocked:0,takeover:false,dalu:'unknown'} as const;
type Checks=Pick<CompanionPreview,'pending'|'blocked'|'takeover'|'dalu'>;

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
async function smallObject(path:typeof QA|typeof DALU,key:string,signal:AbortSignal,transport:Requester){
  try{
    const r=await transport(path,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',
      headers:{'X-Local-Token':key,Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(3000)])});
    if(signal.aborted||r.redirected||(r.url&&r.url!==path)||!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))return null;
    const stream=r.body?.getReader();if(!stream)return null;
    const max=24*1024,buf=new Uint8Array(max);let at=0;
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

/** Deliberately no live mode, POST, approvals, audio synthesis, session writer or action dispatch. */
export class CompanionPreviewReader{
  private readonly feed:LocalCompanionV1ReadOnly;
  private checks:Checks=INACTIVE;
  private until=0;
  private reading=false;
  constructor(private readonly credential=companionPreviewToken,private readonly transport:Requester=fetch,
    private readonly now=Date.now){
    this.feed=new LocalCompanionV1ReadOnly(credential,transport,now);
  }
  async read(signal:AbortSignal):Promise<CompanionPreview>{
    if(signal.aborted||this.reading)return INACTIVE;
    this.reading=true;
    try{
      const cursor=await this.feed.read(previewAuthority,signal);
      if(signal.aborted)return INACTIVE;
      if(!cursor.ok){
        this.checks=INACTIVE;this.until=0;
        return {...INACTIVE,status:cursor.status,retryMs:cursor.retryMs};
      }
      if(this.now()>=this.until){
        this.until=this.now()+15_000;
        const key=await this.credential();
        if(!key||!TOKEN.test(key)||signal.aborted)return INACTIVE;
        // Serial local GETs only; readiness never triggers synthesis or writes.
        const q=await smallObject(QA,key,signal,this.transport);
        const d=signal.aborted?null:await smallObject(DALU,key,signal,this.transport);
        if(signal.aborted)return INACTIVE;
        const pending=q?.mode==='preview_offline'?decodePendingQa(q,true):[];
        const takeover=q?.mode==='preview_offline'&&q.takeoverLocked===true;
        this.checks={pending:pending.length,blocked:pending.filter(x=>x.shouldReject).length,takeover,
          dalu:d?.ok===true&&d.voice==='dalu'&&d.circuitOpen!==true?'ready':'offline'};
      }
      return {...this.checks,status:cursor.status,retryMs:cursor.retryMs,batch:this.checks.takeover?null:cursor.batch};
    }catch{return INACTIVE;}finally{this.reading=false;}
  }
}
