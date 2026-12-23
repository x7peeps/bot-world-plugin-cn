import {parseCaptureSearch,type CaptureResolution} from '../shared/capture-resolution.ts';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {createServer,type IncomingMessage,type Server,type ServerResponse} from 'node:http';
import {prepareCaptureAssets,type CaptureAssets} from './live-output-assets.ts';
import {CAPTURE_HEIGHT,CAPTURE_WIDTH,CAPTURE_STATE_MAX_BYTES,safeCaptureState} from '../shared/live-output-state.ts';

import {CaptureVisualRevisions} from './live-visual-revisions.ts';
import {safeVisualAck,VISUAL_ACK_URL,VISUAL_PAYLOAD_MAX} from '../shared/live-visual-contract.ts';

export const CAPTURE_PORT=18767;
export const CAPTURE_USAGE_ID='bot-world-live-output';
const LOOPBACK='127.0.0.1', DRAIN_MS=34000;
const policy="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'; media-src 'none'; worker-src 'none'";
const encode=new TextEncoder();
type VisualOwner=Readonly<{owner:string;rehearsal:boolean}>;
type Stats={stateHits:number;notModified:number;refused:number;staticHits:number;errors:number};
type Activity={readonly at:number;readonly kind:'open'|'closing'|'denied'|'projection-failed'};
export type CaptureOutputStatus={phase:'stopped'|'ready'|'closing';width:1920;height:1080;seenAt:number|null;startedAt:number|null;canManage?:boolean;preferredResolution?:CaptureResolution};
export type CaptureStartResult=CaptureOutputStatus&{url?:string;error?:'occupied'|'unavailable'|'closing'};

function authMatches(header:unknown,key:string){
  if(typeof header!=='string'||header.length!==7+key.length||!header.startsWith('Bearer '))return false;
  const given=encode.encode(header.slice(7)),wanted=encode.encode(key);
  return given.length===wanted.length&&timingSafeEqual(given,wanted);
}
function emptyStats():Stats{return {stateHits:0,notModified:0,refused:0,staticHits:0,errors:0};}
const reusableMime = new Set(['image/png','image/jpeg','text/javascript; charset=utf-8','text/css; charset=utf-8']);

/** Read-only local projection. Its only POST is a bounded renderer receipt, not an operator control. */
export class LiveOutputServer{
  private server:Server|null=null;
  private assets:CaptureAssets|null=null;
  private opening:Promise<CaptureStartResult>|null=null;
  private drain:ReturnType<typeof setTimeout>|null=null;
  private currentPort=0;
  private activeKey='';
  private retiredKey='';
  private startedAt:number|null=null;
  private seenAt:number|null=null;
  private activities:Activity[]=[];
  private stats=emptyStats();
  private disposed=false;
  private currentProjection:string|null=null;
  private currentProjectionBody:Uint8Array|null=null;
  private etag='';
  private readonly revisions=new CaptureVisualRevisions(()=>this.now());
  visualStatus(owner:string){return this.revisions.status(owner);}
  visualPropose(owner:string,proposal:unknown){return this.revisions.propose(owner,proposal);}
  visualCommit(owner:string,revision:unknown){return this.revisions.commit(owner,revision);}
  visualCancel(owner:string,revision:unknown){return this.revisions.cancel(owner,revision);}
  pauseVisualChanges(){this.revisions.suspend();}
  constructor(private readonly root:string,private readonly readProjection:()=>unknown,
    private readonly options:{port?:number;clock?:()=>number;rehearsalFixtures?:boolean}={}){}
  private now(){return (this.options.clock??Date.now)();}
  status():CaptureOutputStatus{
    return {phase:this.activeKey?'ready':this.server&&this.retiredKey?'closing':'stopped',
      width:CAPTURE_WIDTH,height:CAPTURE_HEIGHT,seenAt:this.seenAt,startedAt:this.startedAt};
  }
  /** Bounded diagnostics. Never stores tokens, URLs, request paths, user text or source state. */
  diagnostics(){return {stats:{...this.stats},activity:this.activities.slice()};}
  private add(kind:Activity['kind']){
    this.activities.push({at:this.now(),kind});if(this.activities.length>64)this.activities.shift();
  }
  async start(visual?:VisualOwner):Promise<CaptureStartResult>{
    if(this.opening)return this.opening;
    if(this.activeKey)return this.withUrl();
    if(this.retiredKey)return {...this.status(),error:'closing'};
    if(this.disposed)return {...this.status(),error:'unavailable'};
    const job=this.open(visual);
    this.opening=job;
    try{return await job;}finally{if(this.opening===job)this.opening=null;}
  }
  /** The worker, not an HTTP request, must authenticate the private owning panel before calling. */
  currentOwnerLink():string|null{return this.activeKey?this.withUrl().url??null:null;}
  private withUrl():CaptureStartResult{
    return {...this.status(),url:'http://'+LOOPBACK+':'+this.currentPort+'/capture/#key='+this.activeKey};
  }
  private async open(visual?:VisualOwner):Promise<CaptureStartResult>{
    try{
      this.assets??=await prepareCaptureAssets(this.root);
      if(this.disposed)return {...this.status(),error:'unavailable'};
      const server=createServer({maxHeaderSize:8192,requestTimeout:4000,headersTimeout:3500,keepAliveTimeout:1600},(req,res)=>{
        void this.handle(req,res).catch(()=>{
          this.stats.errors++;
          if(res.headersSent)res.destroy();else this.end(res,500);
        });
      });
      server.maxConnections=16;
      server.on('clientError',(_error,conn)=>conn.destroy());
      server.on('error',()=>{this.stats.errors++;});
      try{
        await new Promise<void>((ok,fail)=>{
          const error=(reason:Error)=>{server.off('listening',ready);fail(reason);};
          const ready=()=>{server.off('error',error);ok();};
          server.once('error',error);server.once('listening',ready);
          server.listen({host:LOOPBACK,port:this.options.port??CAPTURE_PORT,exclusive:true});
        });
      }catch(e){
        server.close();
        const name=typeof e==='object'&&e&&'code' in e?e.code:'';
        return {...this.status(),error:name==='EADDRINUSE'?'occupied':'unavailable'};
      }
      if(this.disposed){server.close();return {...this.status(),error:'unavailable'};}
      const address=server.address();
      if(!address||typeof address==='string'||address.address!==LOOPBACK){server.close();return {...this.status(),error:'unavailable'};}
      this.server=server;this.activeKey=randomBytes(24).toString('hex');this.currentPort=address.port;
      this.stats=emptyStats();this.activities=[];
      this.startedAt=this.now();this.seenAt=null;this.currentProjection=null;this.currentProjectionBody=null;this.etag='';
      this.revisions.begin(randomBytes(12).toString('hex'),visual?.owner??'',!!this.options.rehearsalFixtures&&visual?.rehearsal===true);
      this.add('open');return this.withUrl();
    }catch{this.stats.errors++;return {...this.status(),error:'unavailable'};}
  }
  async stop(){
    if(this.opening)await this.opening;
    if(!this.activeKey)return this.status();
    this.revisions.close();this.retiredKey=this.activeKey;this.activeKey='';this.add('closing');
    // An attached page can see the revoked capability and black out before the port closes.
    this.drain=setTimeout(()=>this.finishClose(),DRAIN_MS);
    return this.status();
  }
  private finishClose(){
    this.revisions.close();
    if(this.drain!==null)clearTimeout(this.drain);
    this.drain=null;this.activeKey='';this.retiredKey='';this.startedAt=null;this.seenAt=null;this.currentPort=0;
    this.currentProjection=null;this.currentProjectionBody=null;
    const s=this.server;this.server=null;
    if(s){s.close();s.closeAllConnections();}
  }
  dispose(){this.disposed=true;this.finishClose();this.assets=null;}
  private end(res:ServerResponse,status:number,mime?:string,body?:Uint8Array,head=false,etag?:string){
    res.statusCode=status;
    res.setHeader('Cache-Control',mime&&reusableMime.has(mime)?'private, max-age=60':'no-store');
    res.setHeader('Content-Security-Policy',policy);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), display-capture=(), clipboard-read=(), clipboard-write=()');
    if(etag)res.setHeader('ETag',etag);
    if(mime)res.setHeader('Content-Type',mime);
    if(body)res.setHeader('Content-Length',body.length);
    res.end(head?undefined:body);
  }
  private deny(res:ServerResponse,code:number){this.stats.refused++;this.add('denied');this.end(res,code);}
  private async acceptVisualReceipt(req:IncomingMessage,res:ServerResponse,origin:string){
    if(req.method!=='POST'){this.deny(res,405);return;}
    if(req.headers.origin!==origin||req.headers['sec-fetch-site']!==undefined&&req.headers['sec-fetch-site']!=='same-origin'){
      this.deny(res,403);return;
    }
    const auth=req.headers.authorization;
    if(this.retiredKey&&authMatches(auth,this.retiredKey)){this.end(res,410);return;}
    if(!this.activeKey||!authMatches(auth,this.activeKey)){this.deny(res,401);return;}
    const length=req.headers['content-length'];
    if(req.headers['transfer-encoding']!==undefined||req.headers['content-type']!=='application/json'||
      typeof length!=='string'||!/^\d{1,3}$/.test(length)||Number(length)<1||Number(length)>VISUAL_PAYLOAD_MAX){
      this.deny(res,400);return;
    }
    const body=new Uint8Array(Number(length));
    let offset=0;
    for await(const bytes of req){
      if(!(bytes instanceof Uint8Array)||offset+bytes.length>body.length){this.deny(res,400);return;}
      body.set(bytes,offset);offset+=bytes.length;
    }
    let ack;
    try{if(offset===body.length)ack=safeVisualAck(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body)));}
    catch{}
    if(!ack){this.deny(res,400);return;}
    if(!this.revisions.ack(ack)){this.deny(res,409);return;}
    this.end(res,204);
  }
  private async handle(req:IncomingMessage,res:ServerResponse){
    const host=LOOPBACK+':'+this.currentPort,requestPath=req.url;
    // A validated resolution query is only a different view of the same static capture page.
    const path=requestPath?.startsWith('/capture/?')&&parseCaptureSearch(requestPath.slice('/capture/'.length))?'/capture/':requestPath;
    if(req.socket.remoteAddress!==LOOPBACK||req.headers.host!==host||
       (req.headers.origin&&req.headers.origin!=='http://'+host)){
      this.deny(res,403);return;
    }
    if(path===VISUAL_ACK_URL){await this.acceptVisualReceipt(req,res,'http://'+host);return;}
    if((req.method!=='GET'&&req.method!=='HEAD')||req.headers['transfer-encoding']||
      (req.headers['content-length']!==undefined&&req.headers['content-length']!=='0')){
      this.deny(res,405);return;
    }
    if(!path||path.length>180||!/^\/[a-z0-9_./-]*$/u.test(path)||path.includes('//')||path.split('/').some(p=>p==='.'||p==='..')){
      this.deny(res,404);return;
    }
    const head=req.method==='HEAD';
    if(path==='/capture-state'){
      const auth=req.headers.authorization;
      if(this.retiredKey&&authMatches(auth,this.retiredKey)){this.end(res,410);return;}
      if(!this.activeKey||!authMatches(auth,this.activeKey)){this.deny(res,401);return;}
      let raw:unknown=null;
      try{raw=this.readProjection();}catch{this.stats.errors++;this.add('projection-failed');}
      // Only the local controller can attach visual directives.
      const {visual:_untrusted,...scene}=safeCaptureState(raw,this.now(),!!this.options.rehearsalFixtures);
      const visual=this.revisions.projection();
      const projection=JSON.stringify(visual?{...scene,visual}:scene);
      if(this.currentProjection!==projection){
        this.currentProjection=projection;this.currentProjectionBody=encode.encode(projection);
        this.etag='"'+createHash('sha256').update(projection).digest('hex').slice(0,24)+'"';
      }
      if(!this.currentProjectionBody||this.currentProjectionBody.length>CAPTURE_STATE_MAX_BYTES){this.end(res,500);return;}
      this.stats.stateHits++;this.seenAt=this.now();
      if(req.headers['if-none-match']===this.etag){this.stats.notModified++;this.end(res,304,undefined,undefined,false,this.etag);return;}
      this.end(res,200,'application/json; charset=utf-8',this.currentProjectionBody,head,this.etag);return;
    }
    const assets=this.assets;
    const local=assets?.static.get(path)??(assets?.images.has(path)?await assets.resolveImage(path):null);
    if(!local){this.deny(res,404);return;}
    this.stats.staticHits++;
    this.end(res,200,local.mime,local.body,head);
  }
}
