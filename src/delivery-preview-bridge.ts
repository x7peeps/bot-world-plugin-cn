import {createHash} from 'node:crypto';
import {ARTIFACT_MEDIA_SOURCE,ARTIFACT_METADATA_MAX,ARTIFACT_MEDIA_WINDOW_MS,ARTIFACT_PRODUCER_ROUTE,ARTIFACT_MEDIA_PART,artifactPartCount,artifactPartSize,readArtifactPartRequest,readArtifactMediaBody,readArtifactMediaRef,isArtifactMediaId,sameArtifactMedia,type ArtifactMediaRef,type ArtifactMediaBytes} from '../shared/delivery-media.ts';
import {PUBLIC_DIALOGUE_LOG_MS,type RegisteredPublicDialogue} from '../shared/public-dialogue-log.ts';
import {publicDialogueDuration,readPublicDialogue,type PublicDialogue} from '../shared/approved-public-content.ts';
import {safeShowcase,type DeliveryShowcase} from '../shared/delivery-showcase.ts';
import {broadcastReportDuration,readBroadcastReport,type BroadcastReport} from '../shared/broadcast-report.ts';
import {DELIVERY_PREVIEW_MS,DELIVERY_CARD_GROUP_MS,DELIVERY_CARD_MAX,DELIVERY_BATCH_MAX,readArtifactThumbnail,previewKind,previewObject,previewPixels,type ArtifactThumbnail,type ArtifactCard,type DeliveryPreview,type PreviewKind} from '../shared/delivery-preview.ts';
import {deliveryPreviewUrl} from '../shared/local-integration-settings.ts';

type RegisteredDelivery=Readonly<{seq:number;at:number;eventId:string;botId:string;kind:PreviewKind;
  scope:'public'|'type'|'private';expiresAt?:number;pixels?:string;thumbnail?:ArtifactThumbnail;wide?:true;media?:ArtifactMediaRef;batch?:Readonly<{id:string;ordinal:number;count:number}>;report?:BroadcastReport;dialogue?:PublicDialogue;transfer?:Readonly<{toBotId:string;kind:'handoff'|'reply'}>}>;
type Batch=Readonly<{epoch:string;cursor:number;events:readonly RegisteredDelivery[];v3?:true}>;
type Scope=Readonly<{runtimeId:string;member?:(botId:string)=>boolean;eligible:(botId:string)=>boolean}>;
type Fetch=(url:string,options:RequestInit)=>Promise<Response>;
type ScheduleExpiry=(wake:()=>void,delay:number)=>()=>void;
const scheduleTimer:ScheduleExpiry=(wake,delay)=>{
 const timer=setTimeout(wake,delay);
 return ()=>clearTimeout(timer);
};
const FRESH_MS=20_000,PERIOD_MS=3000,LIMIT=16_384,V2_LIMIT=168_000,WINDOW_SIZE=24,QUEUE_LIMIT=3;
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=120&&!/[^A-Za-z0-9._:-]/u.test(v);
const natural=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;

/** Accept only registry records belonging to the authenticated current Orca runtime. */
export function decodePreviewBatch(value:unknown,runtimeId:string,showReports=true):Batch|null{
 const r=previewObject(value);
 if(!r||r.source!=='registered-deliverables-v1'&&r.source!=='registered-deliverables-v2'&&r.source!==ARTIFACT_MEDIA_SOURCE||r.runtimeId!==runtimeId||!id(r.epoch)||!natural(r.cursor)||
    !Array.isArray(r.events)||r.events.length>WINDOW_SIZE)return null;
 const events:RegisteredDelivery[]=[];
 const seqs=new Set<number>(),ids=new Set<string>(),batchOrdinals=new Set<string>(),batchCounts=new Map<string,number>();
 const v2=r.source==='registered-deliverables-v2',v3=r.source===ARTIFACT_MEDIA_SOURCE,mediaIds=new Set<string>();
 for(const item of r.events){
  const e=previewObject(item);
  if(!e||!natural(e.seq)||e.seq===0||e.seq>r.cursor||seqs.has(e.seq))return null;
  seqs.add(e.seq);
  if(!natural(e.at)||!id(e.eventId)||!id(e.botId)||!previewKind(e.kind)||
    e.scope!=='public'&&e.scope!=='type'&&e.scope!=='private')continue;
  if(ids.has(e.eventId))return null;
  ids.add(e.eventId);
  if(e.revoked!==undefined&&e.revoked!==false||e.expiresAt!==undefined&&(!natural(e.expiresAt)||e.expiresAt<=e.at))continue;
  let report=showReports&&e.kind==='report'&&e.scope==='public'&&e.reportApproved===true?
    readBroadcastReport({...previewObject(e.report),original:e.reportOriginalApproved===true}):null;
  let dialogue=e.kind==='text'&&e.scope==='public'&&e.dialogueApproved===true?readPublicDialogue(e.dialogue):null;
  const noIds=(text:string)=>![e.eventId,e.botId,runtimeId].some(v=>v.length>=8&&text.toLowerCase().includes(v.toLowerCase()));
  if(report?.original&&![report.title,...report.lines].every(noIds))report=null;
  if(dialogue&&!noIds(dialogue.text))dialogue=null;
  const edge=previewObject(e.transfer);
  const transfer=dialogue&&e.transferApproved===true&&edge?.source==='approved-bot-transfer-v1'&&Object.keys(edge).length===3&&
    id(edge.toBotId)&&edge.toBotId!==e.botId&&(edge.kind==='handoff'||edge.kind==='reply')?{toBotId:edge.toBotId,kind:edge.kind} as const:null;
  let group:RegisteredDelivery['batch'];
  if((v2||v3)&&e.scope!=='private'&&!report&&!dialogue&&id(e.batchId)&&natural(e.ordinal)&&natural(e.batchCount)&&
    e.batchCount>=1&&e.batchCount<=DELIVERY_BATCH_MAX&&e.ordinal>=1&&e.ordinal<=e.batchCount){
   const key=JSON.stringify([e.botId,e.batchId]),ordinal=JSON.stringify([key,e.ordinal]);
   if(batchOrdinals.has(ordinal)||batchCounts.has(key)&&batchCounts.get(key)!==e.batchCount)return null;
   batchOrdinals.add(ordinal);batchCounts.set(key,e.batchCount);
   group={id:e.batchId,ordinal:e.ordinal,count:e.batchCount};
  }
  const thumbnail=v2&&group&&e.scope==='public'&&e.thumbnailApproved===true&&(e.kind==='image'||e.kind==='video')?readArtifactThumbnail(e.thumbnail):null;
  const wide=v3&&(e.kind==='image'||e.kind==='video'||e.kind==='file')&&!report&&!dialogue;
  const media=wide&&e.scope==='public'&&e.mediaApproved===true&&natural(e.expiresAt)?readArtifactMediaRef(e.media,e.kind):null;
  if(media){if(mediaIds.has(media.id))return null;mediaIds.add(media.id);}
  events.push({seq:e.seq,at:e.at,eventId:e.eventId,botId:e.botId,kind:e.kind,scope:e.scope,...(natural(e.expiresAt)?{expiresAt:e.expiresAt}:{}),...(report?{report}:{}),...(dialogue?{dialogue}:{}),...(transfer?{transfer}:{}),...(group?{batch:group}:{}),...(thumbnail?{thumbnail}:{}),...(wide?{wide:true as const}:{}),...(media?{media}:{}),
    ...(!v3&&e.scope==='public'&&e.previewApproved===true&&previewPixels(e.pixels)?{pixels:e.pixels}:{})});
 }
 events.sort((a,b)=>a.seq-b.seq);
 return {epoch:r.epoch,cursor:r.cursor,events,...(v3?{v3:true as const}:{})};
}

/** No history replay, unbounded dedupe or simultaneous overlays. */
type PendingMedia=Readonly<{records:readonly RegisteredDelivery[];refs:readonly ArtifactMediaRef[]}>;
export class DeliveryPreviewQueue{
 private epoch:string|null=null;
 private cursor=0;
 private oldIds=new Set<string>();
 private oldOrdinals=new Set<string>();
 private waiting:RegisteredDelivery[]=[];
 private active:DeliveryPreview|null=null;
 private activeEvents:RegisteredDelivery[]=[];
 private loading:PendingMedia|null=null;
 /** A complete window can remove or amend a record without raising its cursor. */
 reconcile(batch:Batch){
  const retained=(e:RegisteredDelivery)=>batch.events.some(x=>x.seq===e.seq&&JSON.stringify(x)===JSON.stringify(e));
  this.waiting=this.waiting.filter(retained);
  if(this.loading?.records.some(e=>!retained(e)))this.loading=null;
  if(this.activeEvents.some(e=>!retained(e))){this.active=null;this.activeEvents=[];}
 }
 reset(){
  this.epoch=null;this.cursor=0;this.oldIds.clear();this.oldOrdinals.clear();this.waiting=[];this.active=null;this.activeEvents=[];this.loading=null;
 }
 private remember(key:string,ordinals=false){
  const seen=ordinals?this.oldOrdinals:this.oldIds;
  seen.add(key);
  if(seen.size>96){const first=seen.values().next().value;if(first!==undefined)seen.delete(first);}
 }
 private ordinalKey(e:RegisteredDelivery){return e.batch?JSON.stringify([e.botId,e.batch.id,e.batch.ordinal]):null;}
 consume(batch:Batch,now:number,eligible:Scope['eligible']){
  if(this.epoch!==batch.epoch){
   this.reset();this.epoch=batch.epoch;this.cursor=batch.cursor;
   for(const e of batch.events){this.remember(e.eventId);const key=this.ordinalKey(e);if(key)this.remember(key,true);}
   return;
  }
  this.read(now,eligible);
  if(batch.cursor<=this.cursor)return;
  for(const e of batch.events){
   if(e.seq<=this.cursor||this.oldIds.has(e.eventId))continue;
   this.remember(e.eventId);
   const ordinal=this.ordinalKey(e);if(ordinal){if(this.oldOrdinals.has(ordinal))continue;this.remember(ordinal,true);}
   if(e.at>now||now-e.at>(e.dialogue||e.report?.original||e.batch||e.wide?30_000:FRESH_MS)||!eligible(e.botId))continue;
   // Explicit v2 groups use a separate bounded admission budget; legacy behavior and report queues stay compatible.
   if(e.batch||e.wide){
    if(this.waiting.filter(q=>q.batch||q.wide).length+this.activeEvents.filter(q=>q.batch||q.wide).length+(this.loading?.records.length??0)>=DELIVERY_BATCH_MAX)continue;
   }else if(!e.dialogue&&e.botId===this.active?.botId||this.waiting.some(q=>!q.batch&&q.botId===e.botId)||
      this.waiting.filter(q=>!q.batch).length+(this.active&&!this.active.cards?1:0)>=QUEUE_LIMIT)continue;
   this.waiting.push(e);
  }
  this.cursor=batch.cursor;
  this.read(now,eligible);
 }
 private mediaRemaining(records:readonly RegisteredDelivery[],now:number,eligible:Scope['eligible']){
  const e=records[0];
  if(!e?.batch||e.scope==='private')return 0;
  const nextUntil=now+ARTIFACT_MEDIA_WINDOW_MS;
  return Math.min(DELIVERY_BATCH_MAX-records.length,this.waiting.filter(q=>q.wide&&q.scope!=='private'&&q.botId===e.botId&&q.batch?.id===e.batch!.id&&
    q.at<=now&&now-q.at<=210_000&&eligible(q.botId)&&(q.expiresAt===undefined||q.expiresAt>=nextUntil)).length);
 }
 read(now:number,eligible:Scope['eligible']):DeliveryPreview|null{
  if(this.active?.until!==undefined&&(this.active.until<=now||!eligible(this.active.botId)))this.active=null;
  if(this.active){
   if(this.active.format==='media-v3'){
    const remaining=this.mediaRemaining(this.activeEvents,now,eligible);
    if(remaining!==this.active.remaining)this.active={...this.active,remaining};
   }
   return this.active;
  }
  if(this.loading){if(this.loading.records.some(e=>!eligible(e.botId)||e.expiresAt!==undefined&&e.expiresAt<now))this.loading=null;else return null;}
  this.activeEvents=[];
  const fresh=(e:RegisteredDelivery)=>now-e.at<=(e.wide?210_000:e.dialogue||e.report?.original||e.batch?30_000:FRESH_MS)&&now>=e.at&&eligible(e.botId);
  while(this.waiting.length){
   const e=this.waiting.shift()!;
   if(!fresh(e))continue;
   if(e.wide){
    const until=now+ARTIFACT_MEDIA_WINDOW_MS;
    if(e.expiresAt!==undefined&&until>e.expiresAt)continue;
    const same=(q:RegisteredDelivery)=>e.batch&&q.wide&&q.scope!=='private'&&q.botId===e.botId&&q.batch?.id===e.batch.id&&fresh(q)&&(q.expiresAt===undefined||q.expiresAt>=until);
    const records=[e];
    // At most one actual animated preview in an ordered group, with the
    // second video (and following records) held for its own full window.
    while(e.scope!=='private'&&records.length<DELIVERY_CARD_MAX&&this.waiting.length&&same(this.waiting[0])){
      const next=this.waiting[0];
      if(next.media?.codec==='rgb565-le-frames-v1'&&records.some(r=>r.media?.codec==='rgb565-le-frames-v1'))break;
      records.push(this.waiting.shift()!);
    }
    const refs=records.flatMap(r=>r.media?[r.media]:[]);
    const job={records,refs};this.loading=job;
    if(!refs.length)return this.completeMedia(job,new Set(),now,eligible);
    return null;
   }
   if(e.batch){
    const until=now+DELIVERY_CARD_GROUP_MS;
    if(e.expiresAt!==undefined&&until>e.expiresAt)continue;
    const same=(q:RegisteredDelivery)=>q.botId===e.botId&&q.batch?.id===e.batch!.id&&fresh(q)&&
      (q.expiresAt===undefined||q.expiresAt>=until);
    const group=[e];
    // Keep original registry sequence. Only consecutive records of the same approved batch form a group.
    while(group.length<DELIVERY_CARD_MAX&&this.waiting.length&&same(this.waiting[0]))group.push(this.waiting.shift()!);
    const cards:ArtifactCard[]=group.map(q=>({kind:q.kind,...(q.thumbnail?{thumbnail:q.thumbnail}:q.pixels&&(q.kind==='image'||q.kind==='video')?{pixels:q.pixels}:{})}));
    const remaining=Math.min(DELIVERY_BATCH_MAX-cards.length,this.waiting.filter(same).length);
    this.activeEvents=group;
    return this.active={botId:e.botId,kind:cards[0].kind,publicCue:true,startsAt:now,until,cards,remaining};
   }
   const until=now+(e.dialogue?publicDialogueDuration(e.dialogue):e.report?broadcastReportDuration(e.report):DELIVERY_PREVIEW_MS);
   if(e.expiresAt!==undefined&&until>e.expiresAt)continue;
   this.activeEvents=[e];
   return this.active={botId:e.botId,kind:e.kind,publicCue:e.scope!=='private',startsAt:now,until,...(e.report?{report:e.report}:{}),...(e.dialogue?{dialogue:e.dialogue}:{}),...(e.pixels?{pixels:e.pixels}:{})};
  }
  return null;
 }
 mediaPending(){return this.loading;}
 completeMedia(job:PendingMedia,ready:ReadonlySet<string>,now:number,eligible:Scope['eligible']):DeliveryPreview|null{
  if(this.loading!==job)return null;
  this.loading=null;
  const until=now+ARTIFACT_MEDIA_WINDOW_MS;
  const records=job.records.filter(e=>e.at<=now&&now-e.at<=210_000&&eligible(e.botId)&&(e.expiresAt===undefined||e.expiresAt>=until));
  if(!records.length)return null;
  const cards:ArtifactCard[]=records.map(e=>({kind:e.kind,...(e.media&&ready.has(e.media.id)?{media:e.media}:{})}));
  this.activeEvents=records.slice();
  return this.active={botId:records[0].botId,kind:cards[0].kind,publicCue:records[0].scope!=='private',format:'media-v3',startsAt:now,until,cards,remaining:this.mediaRemaining(records,now,eligible)};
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
   if(header!==null&&(!/^\d{1,6}$/u.test(header)||Number(header)<1||Number(header)>V2_LIMIT))return null;
   const bytes=new Uint8Array(V2_LIMIT);let used=0;
   while(!signal.aborted){
    const p=await reader.read();if(p.done)break;
    if(!p.value||used+p.value.length>V2_LIMIT)return null;
    bytes.set(p.value,used);used+=p.value.length;
   }
   if(signal.aborted||!used||header!==null&&used!==Number(header))return null;
   const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
   const source=previewObject(parsed)?.source;
   return source===ARTIFACT_MEDIA_SOURCE?used<=ARTIFACT_METADATA_MAX?parsed:null:used<=LIMIT||source==='registered-deliverables-v2'?parsed:null;
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 }catch{return null;}
}

async function readRegisteredMedia(address:string,ref:ArtifactMediaRef,signal:AbortSignal,fetcher:Fetch):Promise<ArtifactMediaBytes|null>{
 try{
  // Only this exact configured IPv4 loopback origin, not a producer-
  // supplied path/URL; no credentials, redirects, or source file access.
  const url=new URL(address).origin+ARTIFACT_PRODUCER_ROUTE+ref.id;
  const response=await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
    headers:{Accept:'application/octet-stream'},signal});
  const bytes=await readArtifactMediaBody(response,ref,signal,url);
  return bytes&&createHash('sha256').update(bytes).digest('hex')===ref.sha256&&!signal.aborted?{ref,bytes}:null;
 }catch{return null;}
}

const SHOWCASE_URL='http://127.0.0.1:18797/artifact-previews';
const LEASE_MS=2*PERIOD_MS;
function approvedKind(e:RegisteredDelivery){
 return e.scope==='public'&&((e.kind==='report'&&!!e.report)||(e.kind==='image'&&!!e.pixels));
}
function boardItem(e:RegisteredDelivery):DeliveryShowcase[number]|undefined{
 if(!approvedKind(e))return undefined;
 if(e.kind==='image'&&e.pixels)return {kind:'image',pixels:e.pixels};
 if(!e.report)return undefined;
 const {title,lines}=e.report;
 for(const text of [title,...lines]){
  const lower=text.normalize('NFKC').toLowerCase();
  if([e.botId,e.eventId].some(id=>id.length>=3&&lower.includes(id.toLowerCase())))return undefined;
 }
 return safeShowcase([{kind:'report',title,lines:e.report.original?lines:lines.slice(0,2),...(e.report.original?{original:true}: {})}])?.[0];
}

export class DeliveryPreviewBridge{
 private count=0;
 private board:DeliveryShowcase|undefined;
 private reportedBoard:DeliveryShowcase|undefined;
 private watermark:{epoch:string;cursor:number}|null=null;
 private window:{botId:string;expiresAt?:number;item:DeliveryShowcase[number]}[]|null=null;
 private leaseUntil=0;
 private dialogueWindow:RegisteredDelivery[]=[];
 private dialogueLease=0;
 private refresh:{due:number;cancel?:()=>void}|null=null;
 private address:string|null=null;
 private showReports=true;
 private pending:AbortController|null=null;
 private nextPoll=0;
 private scopeId:string|null=null;
 private feed=new DeliveryPreviewQueue();
 private current:DeliveryPreview|null=null;
 private mediaLeaseUntil=0;
 private mediaJob:{job:PendingMedia;abort:AbortController}|null=null;
 private mediaCue:DeliveryPreview|null=null;
 private media=new Map<string,ArtifactMediaBytes>();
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
  const n=s?.deliveryShowcaseCount;
  const count=(s?.showDeliveryShowcase===undefined||s?.showDeliveryShowcase===true)&&address===SHOWCASE_URL?(natural(n)&&n>=1&&n<=5?n:3):0;
  if(this.address!==address||this.showReports!==reports||this.count!==count){
   this.address=address;this.showReports=reports;this.count=count;this.reset();
  }
 }
 get enabled(){return this.address!==null;}
 get dialogues():readonly RegisteredPublicDialogue[]|undefined{
  const now=this.clock(),scope=this.address?this.scope():null;
  if(!scope||scope.runtimeId!==this.scopeId||now>=this.dialogueLease)return;
  const lines=this.dialogueWindow.filter(e=>e.dialogue&&e.at<=now&&now-e.at<PUBLIC_DIALOGUE_LOG_MS&&
    (e.expiresAt===undefined||e.expiresAt>now)&&(scope.member??scope.eligible)(e.botId));
  return lines.length?lines.map(e=>({botId:e.botId,at:e.at,text:e.dialogue!.text})):undefined;
 }
 get dialogueTransfers():readonly Readonly<{botId:string;toBotId:string;at:number}>[]|undefined{
  const now=this.clock(),scope=this.address?this.scope():null;
  if(!scope||scope.runtimeId!==this.scopeId||now>=this.dialogueLease)return;
  const member=scope.member??scope.eligible;
  const edges=this.dialogueWindow.filter(e=>e.transfer&&e.at<=now&&now-e.at<9000&&(e.expiresAt===undefined||e.expiresAt>now)&&member(e.botId)&&member(e.transfer.toBotId));
  return edges.length?edges.map(e=>({botId:e.botId,toBotId:e.transfer!.toBotId,at:e.at})):undefined;
 }
 get showcase():DeliveryShowcase|undefined{
  if(!this.count||this.disposed)return undefined;
  this.read(false);
  return this.board;
 }
 private setBoard(next:DeliveryShowcase|undefined){
  if(this.board&&next&&this.board.length===next.length&&this.board.every((e,i)=>e===next[i]))return;
  if(JSON.stringify(next)!==JSON.stringify(this.board))this.board=next;
 }
 // v1 is an authoritative recent window, not an infinite local archive.
 // A successful fetch renews its lease; 304 capture traffic cannot renew it.
 private updateBoard(now:number,s:Scope){
  if(!this.count&&!this.mediaLeaseUntil){this.refresh?.cancel?.();this.refresh=null;return;}
  if(this.mediaLeaseUntil&&now>=this.mediaLeaseUntil){
    // A media approval snapshot has a short, actual freshness lease.
    // Stop the current cue and clear in-flight bytes even without a poll.
    this.mediaLeaseUntil=0;this.feed.reset();this.dropMedia();
  }
  if(this.count&&this.window&&now>=this.leaseUntil){this.window=null;this.feed.reset();}
  const items:DeliveryShowcase[number][]=[];
  let due=this.pending?Infinity:this.nextPoll;
  if(this.mediaLeaseUntil)due=Math.min(due,this.mediaLeaseUntil);
  if(this.count&&this.window){
   due=Math.min(due,this.leaseUntil);
   for(let i=this.window.length-1;i>=0&&items.length<this.count;i--){
    const e=this.window[i];
    if(!(s.member??s.eligible)(e.botId)||e.expiresAt!==undefined&&now>=e.expiresAt)continue;
    items.push(e.item);
    if(e.expiresAt!==undefined)due=Math.min(due,e.expiresAt);
   }
  }
  if(this.count)this.setBoard(items);
  if(this.refresh?.due===due)return;
  this.refresh?.cancel?.();this.refresh=null;
  if(!Number.isFinite(due))return;
  const alarm:{due:number;cancel?:()=>void}={due};
  this.refresh=alarm;
  alarm.cancel=this.scheduleExpiry(()=>{
   if(this.refresh!==alarm||this.disposed)return;
   this.refresh=null;this.read();
  },Math.max(1,due-now));
 }
 private reset(){
  this.refresh?.cancel?.();this.refresh=null;this.window=null;this.watermark=null;this.leaseUntil=0;this.dialogueWindow=[];this.dialogueLease=0;
  this.setBoard(this.count&&!this.disposed?[]:undefined);
  this.pending?.abort();this.pending=null;this.feed.reset();this.scopeId=null;this.nextPoll=0;this.mediaLeaseUntil=0;this.dropMedia();
  this.observe(null,this.clock());
 }
 private dropMedia(){
  this.mediaJob?.abort.abort();this.mediaJob=null;this.mediaCue=null;this.media.clear();
 }
 /** Current cue only; no arbitrary registry references or older data can
  * be resolved through the private or capture-output read channels. */
 mediaBytes(id:unknown):ArtifactMediaBytes|null{
  if(!isArtifactMediaId(id))return null;
  const cue=this.read(false),media=this.media.get(id);
  return cue&&cue===this.mediaCue&&cue.publicCue&&cue.format==='media-v3'&&this.clock()<this.mediaLeaseUntil&&media&&
    cue.cards?.some(c=>sameArtifactMedia(c.media,media.ref))?media:null;
 }
 mediaPart(raw:unknown){
  const request=readArtifactPartRequest(raw);if(!request)return null;
  const value=this.mediaBytes(request.id);if(!value)return null;
  const size=artifactPartSize(value.ref,request.part);if(!size)return null;
  const offset=request.part*ARTIFACT_MEDIA_PART;
  return {id:value.ref.id,sha256:value.ref.sha256,part:request.part,parts:artifactPartCount(value.ref),data:Buffer.from(value.bytes.subarray(offset,offset+size)).toString('base64')};
 }
 private advance(now:number,s:Scope){
  const cue=this.feed.read(now,s.eligible);
  if(this.mediaCue!==cue){
   // A live +N change must not restart the active approved frame clock or
   // evict the exact currently approved media. A different/revoked cue does.
   if(cue?.format==='media-v3'&&cue.publicCue&&this.mediaCue?.format==='media-v3'&&cue.startsAt===this.mediaCue.startsAt&&cue.until===this.mediaCue.until&&cue.botId===this.mediaCue.botId){
    for(const [id,media] of this.media)if(!cue.cards?.some(c=>sameArtifactMedia(c.media,media.ref)))this.media.delete(id);
    this.mediaCue=cue;
   }else{this.mediaCue=null;this.media.clear();}
  }
  const job=this.feed.mediaPending();
  if(this.mediaJob&&this.mediaJob.job!==job){this.mediaJob.abort.abort();this.mediaJob=null;}
  const url=this.address;
  if(job&&!this.mediaJob&&url&&now<this.mediaLeaseUntil){
   const abort=new AbortController(),pending={job,abort};
   this.mediaJob=pending;
   const runtime=s.runtimeId,allowed=()=>this.mediaJob===pending&&!abort.signal.aborted&&!this.disposed&&this.address===url&&
      this.scope()?.runtimeId===runtime&&this.feed.mediaPending()===job&&this.clock()<this.mediaLeaseUntil;
   void (async()=>{
     const frames=new Map<string,ArtifactMediaBytes>();
     // One bounded fetch at a time, with a total load deadline. A failed or
     // unavailable frame simply uses its existing generic type icon.
     const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(3500)]);
     for(const ref of job.refs){
      if(!allowed()||signal.aborted)break;
      const value=await readRegisteredMedia(url,ref,signal,this.fetcher);
      if(!allowed())return;
      if(value)frames.set(ref.id,value);
     }
     if(!allowed())return;
     this.mediaJob=null;
     const currentScope=this.scope();if(!currentScope||currentScope.runtimeId!==runtime)return;
     const at=this.clock(),next=this.feed.completeMedia(job,new Set(frames.keys()),at,currentScope.eligible);
     if(next){this.mediaCue=next;this.media=new Map([...frames].filter(([,media])=>next.cards?.some(c=>sameArtifactMedia(c.media,media.ref))));}
     this.updateBoard(at,currentScope);this.observe(next,at);
     // If the whole pending batch expired meanwhile, the next read can
     // promote a genuinely new still-approved record, never this old job.
     if(!next)this.advance(at,currentScope);
   })().catch(()=>{if(this.mediaJob===pending){this.mediaJob=null;const current=this.scope();if(current?.runtimeId===runtime){const at=this.clock();this.observe(this.feed.completeMedia(job,new Set(),at,current.eligible),at);}}});
  }
  return this.observe(cue,now);
 }
 private observe(cue:DeliveryPreview|null,now:number){
  this.current=cue;
  // The same queue serves capture and the private office. A read, not just a
  // registry response, can promote the next cue. Publish that edge once, off
  // the read stack, since the private state builder itself calls read().
  if(!this.disposed&&!this.noticeQueued&&(this.current!==this.reported||this.board!==this.reportedBoard)){
   this.noticeQueued=true;
   queueMicrotask(()=>{
    this.noticeQueued=false;
    if(this.disposed||this.current===this.reported&&this.board===this.reportedBoard)return;
    this.reported=this.current;this.reportedBoard=this.board;this.changed();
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
    this.pending=null;
    const batch=decodePreviewBatch(raw,current.runtimeId,this.showReports);
    if(batch&&!(this.watermark?.epoch===batch.epoch&&batch.cursor<this.watermark.cursor)){
     const prior=this.watermark;
     if(!prior||prior.epoch!==batch.epoch)this.dialogueWindow=[];
     else{
      this.dialogueWindow=this.dialogueWindow.filter(e=>batch.events.some(next=>next.seq===e.seq&&JSON.stringify(next)===JSON.stringify(e)));
      for(const e of batch.events)if(e.seq>prior.cursor&&e.dialogue&&e.at<=at&&at-e.at<=30_000&&
        (e.expiresAt===undefined||e.expiresAt>at)&&(current.member??current.eligible)(e.botId)){
        this.dialogueWindow.push(e);
      }
      this.dialogueWindow=this.dialogueWindow.slice(-3);
     }
     this.dialogueLease=at+LEASE_MS;
     this.watermark={epoch:batch.epoch,cursor:batch.cursor};
     this.mediaLeaseUntil=batch.v3?at+LEASE_MS:0;
     // Public reports keep their independent showcase policy. New image artifacts
     // also float over their author, even when the persistent board is enabled.
     const cues=this.count?{...batch,events:batch.events.filter(e=>!!e.batch||e.kind==='image'||!approvedKind(e)||e.report?.original===true)}:batch;
     this.feed.reconcile(cues);
     this.feed.consume(cues,at,current.eligible);
     if(this.count){
      this.window=[];
      for(const e of batch.events){
       if(e.at>at||e.expiresAt!==undefined&&e.expiresAt<=at||!(current.member??current.eligible)(e.botId))continue;
       const item=boardItem(e);
       if(item)this.window.push({botId:e.botId,expiresAt:e.expiresAt,item});
      }
      this.leaseUntil=at+LEASE_MS;
     }
    }else{this.feed.reset();this.window=null;this.dialogueWindow=[];this.dialogueLease=0;this.mediaLeaseUntil=0;this.dropMedia();}
    this.updateBoard(at,current);
    this.advance(at,current);
   });
  }
  this.updateBoard(now,s);
  return this.advance(now,s);
 }
 dispose(){this.disposed=true;this.address=null;this.reset();this.reported=null;this.reportedBoard=undefined;}
}
