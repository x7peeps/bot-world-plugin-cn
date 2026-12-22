import {classifyLocalReaction,LOCAL_REACTION_KINDS,localReactionUrl,REACTION_DURATION_MS,safeLocalReaction,
 type LocalReaction, type LocalReactionKind} from '../shared/local-reaction-policy.ts';

const BODY_LIMIT=24_576, EVENT_LIMIT=50, KNOWN_IDS=512, FRESH_MS=6500, FUTURE_MS=1500;
export const REACTION_POLL_MS=2000;
export const REACTION_COOLDOWN_MS=9750;
export const REACTION_LEASE_MS=12_000;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
type DecodedItem={id:string;seq:number;at:number;kind:LocalReactionKind|null};
type DecodedBatch={mode:'waiting'|'live';at:number;items:DecodedItem[]};
export type LocalReactionStatus=Readonly<{configured:boolean;armed:boolean;mode:'off'|'waiting'|'live'|'preview'}>;
export type LocalReactionCommand={op:'status'|'preview'|'lease'|'pause'}|{op:'arm';confirmLive:true};
const obj=(raw:unknown):Record<string,unknown>|null=>raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
const clockPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const eventPattern=/^ax-(dm|gift)-\d{5,12}$/u;
const aliasHash=/^[0-9a-f]{12}$/iu;

export async function readReactionBatch(address:unknown,signal:AbortSignal,read:Fetch=fetch):Promise<unknown>{
 const endpoint=localReactionUrl(address);if(!endpoint||signal.aborted)return null;
 try{
  const response=await read(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
   headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(2200)])});
  if(!response.ok||response.redirected||response.url&&response.url!==endpoint||!response.body||
    !/^application\/json(?:;|$)/iu.test(response.headers.get('content-type')??''))return null;
  const cap=response.headers.get('content-length'),r=response.body.getReader();
  try{
   if(cap!==null&&(!/^\d{1,5}$/u.test(cap)||Number(cap)>BODY_LIMIT||Number(cap)<1))return null;
   const buffer=new Uint8Array(BODY_LIMIT);let loaded=0;
   for(;;){
    const chunk=await r.read();if(chunk.done)break;
    if(!chunk.value||loaded+chunk.value.length>BODY_LIMIT)return null;
    buffer.set(chunk.value,loaded);loaded+=chunk.value.length;
   }
   if(!loaded||signal.aborted||cap!==null&&Number(cap)!==loaded)return null;
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,loaded)));
  }finally{void r.cancel().catch(()=>{});r.releaseLock();}
 }catch{return null;}
}
/** Raw bridge fields are consumed and discarded here. The service state only
 * contains time, event watermarks and enum actions. It has no raw message API. */
function parse(raw:unknown,now:number):DecodedBatch|null{
 const r=obj(raw);if(!r||r.ok!==true||typeof r.updatedAt!=='string'||!clockPattern.test(r.updatedAt)||
   !Array.isArray(r.items)||r.items.length>EVENT_LIMIT)return null;
 const at=Date.parse(r.updatedAt);
 if(!Number.isFinite(at)||at<now-FRESH_MS||at>now+FUTURE_MS)return null;
 if(r.roomStatus==='idle'||r.roomStatus==='not_running'||r.roomStatus==='permission_denied'||r.roomStatus==='unavailable')
    return {mode:'waiting',at,items:[]};
 if(r.roomStatus!=='live'||r.reason!==null)return null;
 const items:DecodedItem[]=[];
 for(const rawItem of r.items){
  const i=obj(rawItem);if(!i||typeof i.eventId!=='string'||!eventPattern.test(i.eventId)||typeof i.aliasHash!=='string'||!aliasHash.test(i.aliasHash)||
    typeof i.seq!=='number'||!Number.isSafeInteger(i.seq)||i.seq<0||
    typeof i.tsMs!=='number'||!Number.isSafeInteger(i.tsMs)||i.tsMs<now-FRESH_MS||i.tsMs>now+FUTURE_MS||
    i.source!=='webcast_mate_ax'||i.type!=='gift'&&i.type!=='danmu'||
    i.eventId.startsWith('ax-gift-')!==(i.type==='gift'))continue;
  // Gifts do not consume their original name, text, amount or account.
  items.push({id:i.eventId,seq:i.seq,at:i.tsMs,kind:i.type==='gift'?'thanks':classifyLocalReaction(i.text)});
 }
 return {mode:'live',at,items:items.sort((a,b)=>a.seq-b.seq)};
}
export function readLocalReactionCommand(raw:unknown):LocalReactionCommand|null{
 const x=obj(raw);
 if(!x||!Object.hasOwn(x,'op'))return null;
 return x.op==='arm'&&Object.keys(x).length===2&&x.confirmLive===true?{op:'arm',confirmLive:true}:
  Object.keys(x).length===1&&(x.op==='status'||x.op==='preview'||x.op==='lease'||x.op==='pause')?{op:x.op}:null;
}

/** Manual, single-panel activation. At most one GET is pending, no output queue.
 * New windows after disconnection/restart are always seeded, never replayed. */
export class LocalReactionChannel{
 private address:string|null=null;
 private holder:string|null=null;
 private previewHolder:string|null=null;
 private armedAt=0;
 private holdUntil=0;
 private lastNow=0;
 private nextPoll=0;
 private nextCue=0;
 private recent=new Set<string>();
 private watermark=-1;
 private lastPacket=-1;
 private bridgeReady=false;
 private pending:AbortController|null=null;
 private cue:LocalReaction|null=null;
 private previewRound=0;
 constructor(private readonly transport:Fetch=fetch,private readonly now=Date.now){}
 configure(raw:unknown){
  const r=obj(raw),address=r?.localRoomReactionsEnabled===true?localReactionUrl(r.localRoomReactionsUrl):null;
  if(this.address!==address)this.stop();
  this.address=address;
 }
 private expire(now:number){
  if(this.holder&&(now>=this.holdUntil||now<this.lastNow))this.stop();
  this.lastNow=now;
  if(this.cue&&this.cue.endsAt<=now){this.cue=null;this.previewHolder=null;}
 }
 arm(owner:string,approved:boolean){
  const now=this.now();this.expire(now);
  if(!this.address||!approved||!owner||this.holder&&this.holder!==owner)return false;
  if(this.holder===owner)return true;
  this.stop();this.holder=owner;this.armedAt=now;this.holdUntil=now+REACTION_LEASE_MS;return true;
 }
 lease(owner:string,allowed:boolean){
  const now=this.now();this.expire(now);
  if(this.holder!==owner)return false;
  if(!allowed){this.stop();return false;}
  this.holdUntil=now+REACTION_LEASE_MS;return true;
 }
 pause(owner:string){
  if(this.holder&&this.holder!==owner||this.previewHolder&&this.previewHolder!==owner)return false;
  this.stop();return true;
 }
 stop(){
  this.holder=this.previewHolder=null;this.pending?.abort();this.pending=null;
  this.cue=null;this.nextCue=0;this.nextPoll=0;this.holdUntil=0;this.recent.clear();this.clearWindow();
 }
 private clearWindow(){
  if(this.cue?.scope==='live')this.cue=null;
  this.bridgeReady=false;this.watermark=-1;this.lastPacket=-1;
 }
 preview(owner:string,allowed:boolean):LocalReaction|null{
  const now=this.now();this.expire(now);
  if(!allowed||!owner||this.holder||this.previewHolder&&this.previewHolder!==owner)return null;
  if(this.cue)return this.cue;
  // Explicit and clearly synthetic, regardless of bridge configuration.
  this.previewHolder=owner;
  this.cue=Object.freeze({kind:LOCAL_REACTION_KINDS[this.previewRound++%LOCAL_REACTION_KINDS.length],scope:'preview',
    startsAt:now,endsAt:now+REACTION_DURATION_MS});
  return this.cue;
 }
 status():LocalReactionStatus{
  this.expire(this.now());return {configured:!!this.address,armed:!!this.holder,
    mode:this.holder?(this.bridgeReady?'live':'waiting'):this.cue?.scope==='preview'?'preview':'off'};
 }
 private remember(id:string){
  if(this.recent.has(id))return false;
  if(this.recent.size>=KNOWN_IDS){const oldest=this.recent.values().next().value;if(oldest)this.recent.delete(oldest);}
  this.recent.add(id);
  return true;
 }
 private apply(data:unknown,now:number){
  const b=parse(data,now);
  if(!b||b.mode!=='live'){this.clearWindow();return;}
  const highest=b.items[b.items.length-1]?.seq??-1;
  if(!this.bridgeReady||b.at<this.lastPacket||highest>=0&&this.watermark>=0&&highest<this.watermark){
   this.clearWindow();this.bridgeReady=true;this.lastPacket=b.at;
   for(const i of b.items){this.remember(i.id);this.watermark=Math.max(this.watermark,i.seq);}
   return;
  }
  let best:LocalReactionKind|null=null;this.lastPacket=b.at;
  for(const i of b.items){
   if(i.seq<=this.watermark)continue;
   this.watermark=i.seq;
   if(!this.remember(i.id))continue;
   if(!best&&i.at>=this.armedAt&&i.kind)best=i.kind;
  }
  // Discard excess events, even during cooldown. Never store a pending reply.
  if(best&&now>=this.nextCue){
   this.cue=Object.freeze({kind:best,scope:'live',startsAt:now,endsAt:now+REACTION_DURATION_MS});this.nextCue=now+REACTION_COOLDOWN_MS;
  }
 }
 read():LocalReaction|null{
  const now=this.now();this.expire(now);
  const address=this.address,owner=this.holder;
  if(address&&owner&&now>=this.nextPoll&&!this.pending){
   const c=new AbortController();this.pending=c;this.nextPoll=now+REACTION_POLL_MS;
   void readReactionBatch(address,c.signal,this.transport).then(raw=>{
    const receipt=this.now();this.expire(receipt);
    if(!c.signal.aborted&&this.pending===c&&this.address===address&&this.holder===owner)this.apply(raw,receipt);
   }).finally(()=>{if(this.pending===c)this.pending=null;});
  }
  return safeLocalReaction(this.cue,now);
 }
 dispose(){this.stop();this.address=null;}
}
