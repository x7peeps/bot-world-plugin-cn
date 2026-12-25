import {ARTIFACT_CAPTURE_ROUTE,isArtifactMediaId,sameArtifactMedia,type ArtifactMediaBytes} from '../shared/delivery-media.ts';
import {decodeStudioAlbumJpeg,hasStudioAlbumImage,isStudioAlbumId} from '../shared/studio-photo-album.ts';
import {parseCaptureSearch,type CaptureResolution} from '../shared/capture-resolution.ts';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {createServer,type IncomingMessage,type Server,type ServerResponse} from 'node:http';
import type {CaptureKeySource,CaptureResumePlan} from './live-capture-key.ts';
import {prepareCaptureAssets,type CaptureAssets} from './live-output-assets.ts';
import {CAPTURE_HEIGHT,CAPTURE_WIDTH,CAPTURE_STATE_MAX_BYTES,safeCaptureState,serializeBoundedCaptureState} from '../shared/live-output-state.ts';

import {CaptureVisualRevisions} from './live-visual-revisions.ts';
import {safeVisualAck,VISUAL_ACK_URL,VISUAL_PAYLOAD_MAX} from '../shared/live-visual-contract.ts';

export const CAPTURE_PORT=18767;
export const CAPTURE_USAGE_ID='bot-world-live-output';
const LOOPBACK='127.0.0.1';
const policy="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'; media-src 'none'; worker-src 'none'";
const encode=new TextEncoder();
type VisualOwner=Readonly<{owner:string;rehearsal:boolean;createNew?:true}>;
type Stats={stateHits:number;notModified:number;refused:number;staticHits:number;errors:number};
type Activity={readonly at:number;readonly kind:'open'|'closing'|'denied'|'projection-failed'};
export type CaptureOutputStatus={phase:'stopped'|'ready'|'closing';width:1920;height:1080;seenAt:number|null;startedAt:number|null;canManage?:boolean;canAdopt?:boolean;canUseOffice?:boolean;canImport?:boolean;linkVerified?:boolean;rehearsal?:boolean;preferredResolution?:CaptureResolution;error?:'occupied'|'unavailable'|'closing'|'key-unavailable'|'stop-unconfirmed'|'choose-link'};
export type CaptureStartResult=CaptureOutputStatus&{url?:string};
export type CaptureResetResult=CaptureOutputStatus&{reset?:true;imported?:true};

function authMatches(header:unknown,key:string){
  if(typeof header!=='string'||header.length!==7+key.length||!header.startsWith('Bearer '))return false;
  const given=encode.encode(header.slice(7)),wanted=encode.encode(key);
  return given.length===wanted.length&&timingSafeEqual(given,wanted);
}
function checkedLoopbackRequest(req:IncomingMessage,host:string){
  return req.socket.remoteAddress===LOOPBACK&&req.headers.host===host&&
    (!req.headers.origin||req.headers.origin==='http://'+host);
}
function readOnlyRequest(req:IncomingMessage){
  return (req.method==='GET'||req.method==='HEAD')&&!req.headers['transfer-encoding']&&
    (req.headers['content-length']===undefined||req.headers['content-length']==='0');
}
function emptyStats():Stats{return {stateHits:0,notModified:0,refused:0,staticHits:0,errors:0};}
const reusableMime = new Set(['image/png','image/jpeg','text/javascript; charset=utf-8','text/css; charset=utf-8']);

/** Read-only local projection. Its only POST is a bounded renderer receipt, not an operator control. */
export class LiveOutputServer{
  private server:Server|null=null;
  private assets:CaptureAssets|null=null;
  private opening:Promise<CaptureStartResult>|null=null;
  private resetting=false;
  private stopRequested=false;
  private currentPort=0;
  private activeKey='';
  private activeRehearsal=false;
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
    private readonly options:{port?:number;clock?:()=>number;rehearsalFixtures?:boolean;keyStore?:CaptureKeySource;readArtifactMedia?:(id:string)=>ArtifactMediaBytes|null}={}){}
  private now(){return (this.options.clock??Date.now)();}
  status():CaptureOutputStatus{
    return {phase:this.activeKey?'ready':this.resetting?'closing':'stopped',
      width:CAPTURE_WIDTH,height:CAPTURE_HEIGHT,seenAt:this.seenAt,startedAt:this.startedAt};
  }
  /** Bounded diagnostics. Never stores tokens, URLs, request paths, user text or source state. */
  diagnostics(){return {stats:{...this.stats},activity:this.activities.slice()};}
  private add(kind:Activity['kind']){
    this.activities.push({at:this.now(),kind});if(this.activities.length>64)this.activities.shift();
  }
  async start(visual?:VisualOwner):Promise<CaptureStartResult>{return this.beginOpen(visual);}
  /** Worker startup can restore only the already verified persisted plan. The
   * caller does not receive a link; no private operator is authorized here. */
  async restore(plan:CaptureResumePlan):Promise<CaptureOutputStatus>{
    const {url:_private,...status}=await this.beginOpen({owner:'',rehearsal:plan.rehearsal},plan);
    return status;
  }
  private async beginOpen(visual?:VisualOwner,plan?:CaptureResumePlan):Promise<CaptureStartResult>{
    if(this.resetting)return {...this.status(),error:'closing'};
    if(this.opening)return this.opening;
    if(this.activeKey)return this.withUrl();
    if(this.disposed)return {...this.status(),error:'unavailable'};
    this.stopRequested=false;
    const job=this.open(visual,plan);this.opening=job;
    try{return await job;}finally{if(this.opening===job)this.opening=null;}
  }
  /** The worker, not an HTTP request, must authenticate the private owning panel before calling. */
  currentOwnerLink():string|null{return this.activeKey?this.withUrl().url??null:null;}
  /** Non-secret readback evidence for the private operator window. A proof
   * never exposes the current capability, nonce or storage contents. */
  async verifyPersistedLink():Promise<boolean>{
    const key=this.activeKey,rehearsal=this.activeRehearsal;
    if(!key||this.disposed)return false;
    try{
      const plan=await this.options.keyStore?.readResume();
      return !!plan&&plan.key===key&&plan.rehearsal===rehearsal&&this.activeKey===key&&!this.disposed;
    }catch{return false;}
  }
  adopt(visual:VisualOwner):CaptureStartResult{
    if(!this.activeKey||!visual.owner||this.disposed)return {...this.status(),error:'unavailable'};
    this.revisions.begin(randomBytes(12).toString('hex'),visual.owner,!!this.options.rehearsalFixtures&&visual.rehearsal);
    return this.withUrl();
  }
  private withUrl():CaptureStartResult{
    return {...this.status(),url:'http://'+LOOPBACK+':'+this.currentPort+'/capture/#key='+this.activeKey};
  }
  private async open(visual?:VisualOwner,plan?:CaptureResumePlan):Promise<CaptureStartResult>{
    let bound:Server|null=null;
    try{
      const keyStore=this.options.keyStore;
      // A second read of the two durable intent records avoids resuming stale
      // plans after a stop, migration or reset was requested.
      const verified=plan?await keyStore?.readResume():null;
      const key=plan?verified?.key===plan.key&&verified.rehearsal===plan.rehearsal?plan.key:null:await keyStore?.loadOrCreate(visual?.createNew===true);
      if(typeof key!=='string'||!/^[a-f0-9]{48}$/.test(key))return {...this.status(),error:'key-unavailable'};
      this.assets??=await prepareCaptureAssets(this.root);
      if(this.disposed||this.stopRequested)return {...this.status(),error:'unavailable'};
      // After Stop retain only a black 410 observer in this process. No active
      // state is accessible. Only a genuine private Start may reuse it.
      const previous=this.server;
      if(previous)bound=previous;
      else{
        const server=createServer({maxHeaderSize:8192,requestTimeout:4000,headersTimeout:3500,keepAliveTimeout:1600},(req,res)=>{
          // listen() may complete before the protected running intent is
          // durable. A retryable, empty status must not revoke the old URL.
          if(this.server!==server){this.handleOpening(req,res,server);return;}
          void this.handle(req,res).catch(()=>{
            this.stats.errors++;
            if(res.headersSent)res.destroy();else this.end(res,500);
          });
        });
        bound=server;server.maxConnections=16;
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
      }
      const address=bound.address();
      if(!address||typeof address==='string'||address.address!==LOOPBACK||this.disposed||this.stopRequested){
        if(!previous){bound.close();bound.closeAllConnections();}return {...this.status(),error:'unavailable'};
      }
      // Explicit start is not successful until both durable run records agree.
      if(!plan&&!await keyStore?.rememberRunning(key,visual?.rehearsal===true)){
        if(!previous){bound.close();bound.closeAllConnections();}return {...this.status(),error:'key-unavailable'};
      }
      if(this.disposed||this.stopRequested){if(!previous){bound.close();bound.closeAllConnections();}return {...this.status(),error:'unavailable'};}
      this.server=bound;this.activeKey=key;this.activeRehearsal=visual?.rehearsal===true;this.retiredKey='';this.currentPort=address.port;
      this.stats=emptyStats();this.activities=[];
      this.startedAt=this.now();this.seenAt=null;this.currentProjection=null;this.currentProjectionBody=null;this.etag='';
      this.revisions.begin(randomBytes(12).toString('hex'),visual?.owner??'',!!this.options.rehearsalFixtures&&visual?.rehearsal===true);
      this.add('open');return this.withUrl();
    }catch{
      if(bound&&bound!==this.server){bound.close();bound.closeAllConnections();}
      this.stats.errors++;return {...this.status(),error:'unavailable'};
    }
  }
  async stop():Promise<CaptureOutputStatus>{
    this.stopRequested=true;
    // Immediately mask any active projection, before a possibly slow durable write.
    this.clearActive(true);
    if(this.opening)await this.opening;
    this.clearActive(true);
    const saved=await this.options.keyStore?.rememberStopped().catch(()=>false);
    return saved?this.status():{...this.status(),error:'stop-unconfirmed'};
  }
  private clearActive(preserveKey:boolean){
    this.revisions.close();
    if(this.activeKey){this.retiredKey=preserveKey?this.activeKey:'';this.activeKey='';this.add('closing');}
    if(!preserveKey)this.retiredKey='';
    this.activeRehearsal=false;
    this.startedAt=null;this.seenAt=null;this.currentProjection=null;this.currentProjectionBody=null;this.etag='';
  }
  /** Explicit private owner revocation, never a public HTTP route. The old
   * source receives 401, rather than a normal reversible Stop's 410. */
  async resetLink():Promise<CaptureResetResult>{
    if(this.disposed)return {...this.status(),error:'unavailable'};
    if(this.opening||this.resetting)return {...this.status(),error:'closing'};
    this.resetting=true;this.stopRequested=true;
    this.clearActive(false);
    let ok=false;
    try{
      const key=await this.options.keyStore?.rotate();ok=typeof key==='string'&&/^[a-f0-9]{48}$/.test(key);
    }catch{}
    finally{this.resetting=false;}
    return ok?{...this.status(),reset:true}:{...this.status(),error:'key-unavailable'};
  }
  private finishClose(){
    this.clearActive(false);this.currentPort=0;
    this.currentProjection=null;this.currentProjectionBody=null;
    const s=this.server;this.server=null;
    if(s){s.close();s.closeAllConnections();}
  }
  dispose(){this.disposed=true;this.finishClose();this.assets=null;}
  private end(res:ServerResponse,status:number,mime?:string,body?:Uint8Array,head=false,etag?:string,privateFrame=false){
    res.statusCode=status;
    res.setHeader('Cache-Control',!privateFrame&&mime&&reusableMime.has(mime)?'private, max-age=60':'no-store');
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
  private handleOpening(req:IncomingMessage,res:ServerResponse,server:Server){
    const address=server.address();
    if(!address||typeof address==='string'||address.address!==LOOPBACK||
      !checkedLoopbackRequest(req,LOOPBACK+':'+address.port)){this.deny(res,403);return;}
    if(!readOnlyRequest(req)){this.deny(res,405);return;}
    const path=req.url;
    const page=path==='/capture/'||path?.startsWith('/capture/?')&&parseCaptureSearch(path.slice('/capture/'.length));
    if(path!=='/capture-state'&&!page){this.deny(res,404);return;}
    this.end(res,503);
  }
  private async handle(req:IncomingMessage,res:ServerResponse){
    const host=LOOPBACK+':'+this.currentPort,requestPath=req.url;
    // A validated resolution query is only a different view of the same static capture page.
    const path=requestPath?.startsWith('/capture/?')&&parseCaptureSearch(requestPath.slice('/capture/'.length))?'/capture/':requestPath;
    if(!checkedLoopbackRequest(req,host)){this.deny(res,403);return;}
    if(path===VISUAL_ACK_URL){await this.acceptVisualReceipt(req,res,'http://'+host);return;}
    if(!readOnlyRequest(req)){this.deny(res,405);return;}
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
      const projection=serializeBoundedCaptureState(visual?{...scene,visual}:scene,this.now());
      if(this.currentProjection!==projection){
        this.currentProjection=projection;this.currentProjectionBody=encode.encode(projection);
        this.etag='"'+createHash('sha256').update(projection).digest('hex').slice(0,24)+'"';
      }
      if(!this.currentProjectionBody||this.currentProjectionBody.length>CAPTURE_STATE_MAX_BYTES){this.end(res,500);return;}
      this.stats.stateHits++;this.seenAt=this.now();
      if(req.headers['if-none-match']===this.etag){this.stats.notModified++;this.end(res,304,undefined,undefined,false,this.etag);return;}
      this.end(res,200,'application/json; charset=utf-8',this.currentProjectionBody,head,this.etag);return;
    }
    // One exact currently approved photo, never a directory/file route. The
    // existing capture bearer and same-origin guard apply; don't cache photos.
    if(path.startsWith('/capture-studio-image/')){
      const auth=req.headers.authorization,id=path.slice('/capture-studio-image/'.length);
      if(this.retiredKey&&authMatches(auth,this.retiredKey)){this.end(res,410);return;}
      if(!this.activeKey||!authMatches(auth,this.activeKey)){this.deny(res,401);return;}
      if(req.headers['sec-fetch-site']!==undefined&&req.headers['sec-fetch-site']!=='same-origin'){this.deny(res,403);return;}
      if(!isStudioAlbumId(id)){this.deny(res,404);return;}
      let raw:unknown=null;
      try{raw=this.readProjection();}catch{}
      const photo=safeCaptureState(raw,this.now(),!!this.options.rehearsalFixtures).scene.photoAlbum;
      const bytes=hasStudioAlbumImage(photo)&&photo.id===id?decodeStudioAlbumJpeg(photo.jpeg):null;
      if(!bytes||createHash('sha256').update(bytes).digest('hex')!==id){this.deny(res,404);return;}
      this.end(res,200,'image/jpeg',bytes,head,undefined,true);return;
    }
    // A current public delivery preview is a bounded inert pixel packet,
    // not a source file, external URL, image/video player or audio route.
    // Same existing bearer, Host/Origin, read-only policy and no-store.
    if(path.startsWith(ARTIFACT_CAPTURE_ROUTE)){
      const auth=req.headers.authorization,id=path.slice(ARTIFACT_CAPTURE_ROUTE.length);
      if(this.retiredKey&&authMatches(auth,this.retiredKey)){this.end(res,410);return;}
      if(!this.activeKey||!authMatches(auth,this.activeKey)){this.deny(res,401);return;}
      if(req.headers['sec-fetch-site']!==undefined&&req.headers['sec-fetch-site']!=='same-origin'){this.deny(res,403);return;}
      if(!isArtifactMediaId(id)){this.deny(res,404);return;}
      let raw:unknown=null;
      try{raw=this.readProjection();}catch{}
      const scene=safeCaptureState(raw,this.now(),!!this.options.rehearsalFixtures).scene,cue=scene.deliveryPreview;
      const ref=scene.connected&&scene.theme==='startup_office'&&cue?.format==='media-v3'?cue.cards?.find(c=>c.media?.id===id)?.media:undefined;
      const value=ref?this.options.readArtifactMedia?.(id):null;
      if(!value||!sameArtifactMedia(ref,value.ref)||value.bytes.length!==ref!.bytes||
        createHash('sha256').update(value.bytes).digest('hex')!==ref!.sha256){this.deny(res,404);return;}
      this.end(res,200,'application/octet-stream',value.bytes,head,undefined,true);return;
    }
    const assets=this.assets;
    const local=assets?.static.get(path)??(assets?.images.has(path)?await assets.resolveImage(path):null);
    if(!local){this.deny(res,404);return;}
    this.stats.staticHits++;
    this.end(res,200,local.mime,local.body,head);
  }
}
