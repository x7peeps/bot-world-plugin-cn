import {companionBase,safeCompanionSecret} from '../shared/local-integration-settings.ts';
import {LocalCompanionV1ReadOnly,decodePendingQa,type CompanionRead} from './live-companion-v1.ts';
import {decodeCompanionExtras,type PreviewDetails} from './live-companion-preview-details.ts';
import type {LiveRoomBatch} from '../shared/live-office-model.ts';

const HEALTH='/health',REQUESTS='/music/requests?cursor=0&limit=20',ARCHIVE='/archive/stats',FEEDBACK='/feedback?cursor=0&limit=20',
  QA='/qa-review/pending?includePreview=true',DALU='/tts/health';
const previewAuthority={mode:'preview_offline',room:'preview-room'} as const;
type Requester=(url:string,options:RequestInit)=>Promise<Response>;
type Health='ready'|'offline'|'unknown';
export type CompanionPreview=Readonly<{status:CompanionRead['status'];retryMs:number;
  batch:LiveRoomBatch|null;pending:number;blocked:number;takeover:boolean;dalu:Health;details:PreviewDetails|null}>;
const INACTIVE={status:'blocked',retryMs:5000,batch:null,pending:0,blocked:0,takeover:false,dalu:'unknown',details:null} as const;
type Checks=Pick<CompanionPreview,'pending'|'blocked'|'takeover'|'dalu'|'details'>;

async function smallObject(path:string,key:string,signal:AbortSignal,transport:Requester){
  try{
    const r=await transport(path,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',
      headers:{'X-Local-Token':key,Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(3000)])});
    if(signal.aborted||r.redirected||(r.url&&r.url!==path)||!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))return null;
    const stream=r.body?.getReader();if(!stream)return null;
    const max=24*1024;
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
  private readonly base:string|null;
  constructor(base:unknown,private readonly credential:()=>Promise<string|null>,private readonly transport:Requester=fetch,private readonly now=Date.now){
    this.base=companionBase(base);
    this.feed=new LocalCompanionV1ReadOnly(this.base,credential,transport,now);
  }
  private clear(status:CompanionRead['status'],takeover=false,retryMs=5000):CompanionPreview{
    this.checks=INACTIVE;this.until=0;this.feed.reset();
    return {...INACTIVE,status,retryMs,takeover};
  }
  async read(signal:AbortSignal):Promise<CompanionPreview>{
    if(!this.base||signal.aborted||this.reading)return INACTIVE;
    if(this.now()-this.lastRequest<1000)return {...INACTIVE,status:'retry',retryMs:1000};
    this.lastRequest=this.now();
    this.reading=true;
    try{
      const key=safeCompanionSecret(await this.credential());
      if(!key||signal.aborted)return this.clear('blocked');
      const h=await smallObject(this.base+HEALTH,key,signal,this.transport);
      if(!h||signal.aborted)return this.clear('retry');
      if(h.ok!==true||h.mode!=='preview_offline'||h.recordingEnabled!==false||h.outboundDanmuEnabled!==false||
        h.complianceHealthy!==true||h.takeoverLocked!==false)return this.clear('blocked',true);
      const cursor=await this.feed.read(previewAuthority,signal);
      if(signal.aborted)return INACTIVE;
      if(!cursor.ok)return this.clear(cursor.status,false,cursor.retryMs);
      if(this.now()>=this.until){
        // Abort/mode checks precede panel exposure. Credentials and raw data never leave this worker.
        const run=(path:string)=>signal.aborted?Promise.resolve(null):smallObject(this.base+path,key,signal,this.transport);
        const q=await run(QA);
        if(signal.aborted)return INACTIVE;
        if(!q)return this.clear('retry');
        if(q.mode!=='preview_offline'||q.takeoverLocked!==false||q.ok!==true)return this.clear('blocked',true);
        const d=await run(DALU);
        const requests=await run(REQUESTS),archive=await run(ARCHIVE),feedback=await run(FEEDBACK);
        if(signal.aborted)return INACTIVE;
        const pending=decodePendingQa(q,true);
        this.checks={pending:pending.length,blocked:pending.filter(x=>x.shouldReject).length,takeover:false,
          dalu:d?.ok===true&&d.voice==='dalu'&&d.circuitOpen!==true?'ready':'offline',
          details:decodeCompanionExtras(requests,archive,feedback)};
        this.until=this.now()+15_000;
      }
      return {...this.checks,status:cursor.status,retryMs:2000,batch:cursor.batch};
    }catch{return this.clear('retry');}finally{this.reading=false;}
  }
}
