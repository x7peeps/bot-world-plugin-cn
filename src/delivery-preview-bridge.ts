import {broadcastReportDuration,readBroadcastReport,type BroadcastReport} from '../shared/broadcast-report.ts';
import {DELIVERY_PREVIEW_MS,previewKind,previewObject,previewPixels,type DeliveryPreview,type PreviewKind} from '../shared/delivery-preview.ts';
import {deliveryPreviewUrl} from '../shared/local-integration-settings.ts';

type RegisteredDelivery=Readonly<{seq:number;at:number;eventId:string;botId:string;kind:PreviewKind;
  scope:'public'|'type'|'private';pixels?:string;report?:BroadcastReport}>;
type Batch=Readonly<{epoch:string;cursor:number;events:readonly RegisteredDelivery[]}>;
type Scope=Readonly<{runtimeId:string;eligible:(botId:string)=>boolean}>;
type Fetch=(url:string,options:RequestInit)=>Promise<Response>;
type ScheduleExpiry=(wake:()=>void,delay:number)=>()=>void;
const scheduleTimer:ScheduleExpiry=(wake,delay)=>{
 const timer=setTimeout(wake,delay);
 return ()=>clearTimeout(timer);
};
const FRESH_MS=20_000,PERIOD_MS=3000,LIMIT=16_384,WINDOW_SIZE=24,QUEUE_LIMIT=3;
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=120&&!/[^A-Za-z0-9._:-]/u.test(v);
const natural=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;

/** Accept only registry records belonging to the authenticated current Orca runtime. */
export function decodePreviewBatch(value:unknown,runtimeId:string,showReports=true):Batch|null{
 const r=previewObject(value);
 if(!r||r.source!=='registered-deliverables-v1'||r.runtimeId!==runtimeId||!id(r.epoch)||!natural(r.cursor)||
    !Array.isArray(r.events)||r.events.length>WINDOW_SIZE)return null;
 const events:RegisteredDelivery[]=[];
 const seqs=new Set<number>();
 for(const item of r.events){
  const e=previewObject(item);
  if(!e||!natural(e.seq)||e.seq===0||e.seq>r.cursor||seqs.has(e.seq))return null;
  seqs.add(e.seq);
  if(!natural(e.at)||!id(e.eventId)||!id(e.botId)||!previewKind(e.kind)||
    e.scope!=='public'&&e.scope!=='type'&&e.scope!=='private')continue;
  const report=showReports&&e.kind==='report'&&e.scope==='public'&&e.reportApproved===true?readBroadcastReport(e.report):null;
  events.push({seq:e.seq,at:e.at,eventId:e.eventId,botId:e.botId,kind:e.kind,scope:e.scope,...(report?{report}:{}),
    ...(e.scope==='public'&&e.previewApproved===true&&previewPixels(e.pixels)?{pixels:e.pixels}:{})});
 }
 events.sort((a,b)=>a.seq-b.seq);
 return {epoch:r.epoch,cursor:r.cursor,events};
}

/** No history replay, unbounded dedupe or simultaneous overlays. */
export class DeliveryPreviewQueue{
 private epoch:string|null=null;
 private cursor=0;
 private oldIds=new Set<string>();
 private waiting:RegisteredDelivery[]=[];
 private active:DeliveryPreview|null=null;
 reset(){
  this.epoch=null;this.cursor=0;this.oldIds.clear();this.waiting=[];this.active=null;
 }
 private remember(key:string){
  this.oldIds.add(key);
  if(this.oldIds.size>96){const first=this.oldIds.values().next().value;if(first!==undefined)this.oldIds.delete(first);}
 }
 consume(batch:Batch,now:number,eligible:Scope['eligible']){
  if(this.epoch!==batch.epoch){
   this.reset();this.epoch=batch.epoch;this.cursor=batch.cursor;
   for(const e of batch.events)this.remember(e.eventId);
   return;
  }
  this.read(now,eligible);
  if(batch.cursor<=this.cursor)return;
  for(const e of batch.events){
   if(e.seq<=this.cursor||this.oldIds.has(e.eventId))continue;
   this.remember(e.eventId);
   if(e.at>now||now-e.at>FRESH_MS||!eligible(e.botId)||e.botId===this.active?.botId||
      this.waiting.some(q=>q.botId===e.botId)||this.waiting.length+(this.active?1:0)>=QUEUE_LIMIT)continue;
   this.waiting.push(e);
  }
  this.cursor=batch.cursor;
  this.read(now,eligible);
 }
 read(now:number,eligible:Scope['eligible']):DeliveryPreview|null{
  if(this.active?.until!==undefined&&(this.active.until<=now||!eligible(this.active.botId)))this.active=null;
  if(this.active)return this.active;
  while(this.waiting.length){
   const e=this.waiting.shift()!;
   if(now-e.at>FRESH_MS||now<e.at||!eligible(e.botId))continue;
   return this.active={botId:e.botId,kind:e.kind,publicCue:e.scope!=='private',startsAt:now,until:now+(e.report?broadcastReportDuration(e.report):DELIVERY_PREVIEW_MS),...(e.report?{report:e.report}:{}),...(e.pixels?{pixels:e.pixels}:{})};
  }
  return null;
 }
}

async function readRegistry(url:string,signal:AbortSignal,fetcher:Fetch):Promise<unknown>{
 try{
  const response=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
   headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(2200)])});
  if(!response.ok||response.redirected||response.url&&response.url!==url||!response.body||
     !/^application\/json(?:;|$)/iu.test(response.headers.get('content-type')??''))return null;
  const reader=response.body.getReader();
  try{
   const header=response.headers.get('content-length');
   if(header!==null&&(!/^\d{1,5}$/u.test(header)||Number(header)<1||Number(header)>LIMIT))return null;
   const bytes=new Uint8Array(LIMIT);let used=0;
   while(!signal.aborted){
    const p=await reader.read();if(p.done)break;
    if(!p.value||used+p.value.length>LIMIT)return null;
    bytes.set(p.value,used);used+=p.value.length;
   }
   if(signal.aborted||!used||header!==null&&used!==Number(header))return null;
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 }catch{return null;}
}

export class DeliveryPreviewBridge{
 private address:string|null=null;
 private showReports=true;
 private pending:AbortController|null=null;
 private nextPoll=0;
 private scopeId:string|null=null;
 private feed=new DeliveryPreviewQueue();
 private current:DeliveryPreview|null=null;
 private reported:DeliveryPreview|null=null;
 private noticeQueued=false;
 private disposed=false;
 private expiry:{cue:DeliveryPreview;cancel?:()=>void}|null=null;
 constructor(private readonly changed:()=>void,private readonly scope:()=>Scope|null,
             private readonly fetcher:Fetch=fetch,private readonly clock=Date.now,
             private readonly scheduleExpiry:ScheduleExpiry=scheduleTimer){}
 configure(settings:unknown){
  if(this.disposed)return;
  const s=previewObject(settings);
  const address=s?.showDeliveryPreviews!==false&&s?.deliveryPreviewBridgeEnabled===true?deliveryPreviewUrl(s.deliveryPreviewBridgeUrl):null;
  const reports=s?.showBroadcastReports!==false;
  if(this.address!==address||this.showReports!==reports){this.address=address;this.showReports=reports;this.reset();}
 }
 get enabled(){return this.address!==null;}
 private reset(){
  this.pending?.abort();this.pending=null;this.feed.reset();this.scopeId=null;this.nextPoll=0;
  this.observe(null,this.clock());
 }
 private observe(cue:DeliveryPreview|null,now:number){
  this.current=cue;
  // The same queue serves capture and the private office. A read, not just a
  // registry response, can promote the next cue. Publish that edge once, off
  // the read stack, since the private state builder itself calls read().
  if(!this.disposed&&!this.noticeQueued&&this.current!==this.reported){
   this.noticeQueued=true;
   queueMicrotask(()=>{
    this.noticeQueued=false;
    if(this.disposed||this.current===this.reported)return;
    this.reported=this.current;this.changed();
   });
  }
  if((this.expiry?.cue??null)!==cue){
   this.expiry?.cancel?.();this.expiry=null;
   if(cue&&!this.disposed){
    const wake:{cue:DeliveryPreview;cancel?:()=>void}={cue};
    this.expiry=wake;
    wake.cancel=this.scheduleExpiry(()=>{
     if(this.disposed||this.expiry!==wake)return;
     this.expiry=null;
     // Bounded, one shot per active cue. The next cue must reach the
     // ordinary office even with no capture client or new bot-state packet.
     // This is a local queue read, not an extra HTTP poll.
     this.read(false);
    },Math.max(1,cue.until-now));
   }
  }
  return cue;
 }
 read(pollRegistry=true):DeliveryPreview|null{
  if(this.disposed)return null;
  const url=this.address,s=url?this.scope():null,now=this.clock();
  if(!url||!s){if(this.scopeId!==null)this.reset();return null;}
  if(s.runtimeId!==this.scopeId){this.reset();this.scopeId=s.runtimeId;}
  if(pollRegistry&&!this.pending&&now>=this.nextPoll){
   const p=new AbortController();
   this.pending=p;this.nextPoll=now+PERIOD_MS;
   void readRegistry(url,p.signal,this.fetcher).then(raw=>{
    const current=this.scope(),at=this.clock();
    if(this.pending!==p||p.signal.aborted||this.address!==url)return;
    if(!current||current.runtimeId!==s.runtimeId){this.reset();return;}
    const batch=decodePreviewBatch(raw,current.runtimeId,this.showReports);
    if(batch)this.feed.consume(batch,at,current.eligible);else this.feed.reset();
    this.observe(this.feed.read(at,current.eligible),at);
   }).finally(()=>{if(this.pending===p)this.pending=null;});
  }
  return this.observe(this.feed.read(now,s.eligible),now);
 }
 dispose(){this.disposed=true;this.address=null;this.reset();this.reported=null;}
}
