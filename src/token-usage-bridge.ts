import {tokenUsageUrl} from '../shared/local-integration-settings.ts';
import {isUsageDate,safeUsageReadout,type UsageReadout} from '../shared/token-board.ts';

const N=4096;
export const TOKEN_USAGE_PERIOD_MS=45_000;
const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
const rankClock=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u;
const object=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
type Fetch=(url:string,options:RequestInit)=>Promise<Response>;
function rankTime(value:unknown,allowUtcDate=false):number|null{
 if(typeof value!=='string')return null;
 if(allowUtcDate&&isUsageDate(value))return Date.parse(value+'T00:00:00Z');
 return rankClock.test(value)&&isUsageDate(value.slice(0,10))?Date.parse(value):null;
}

export function decodeTokenUsage(raw:unknown,now:number):UsageReadout|null{
 const x=object(raw),today=object(x?.today),total=object(x?.total);
 if(x?.ok!==true||x.source!=='TokenTracker'||x.reason!==null||!isUsageDate(x.date)||!isUsageDate(x.dataThrough)||
    typeof x.timezone!=='string'||typeof x.updatedAt!=='string'||!iso.test(x.updatedAt)||!today||!total)return null;
 return safeUsageReadout({today:today.tokens,total:total.tokens,costUsd:total.costUsd,asOf:Date.parse(x.updatedAt),
  timezone:x.timezone,date:x.date,through:x.dataThrough,rank:x.rank,rankPeriod:x.rankPeriod,
  rankAsOf:rankTime(x.rankAsOf,true),rankStale:x.rankStale,
  ...(Object.hasOwn(x,'rankFetchedAt')?{rankFetchedAt:rankTime(x.rankFetchedAt)}:{})},now);
}
/** No file permissions, discovery, redirects, token header, database or upstream login. */
export async function readTokenUsage(address:unknown,signal:AbortSignal,transport:Fetch=fetch):Promise<unknown>{
 const endpoint=tokenUsageUrl(address);if(!endpoint||signal.aborted)return null;
 try{
  const ret=await transport(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
    headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(2500)])});
  if(!ret.ok||ret.redirected||ret.url&&ret.url!==endpoint||!ret.body||
    !/^application\/json(?:;|$)/iu.test(ret.headers.get('content-type')??''))return null;
  const declared=ret.headers.get('content-length'),r=ret.body.getReader();
  try{
   if(declared!==null&&(!/^\d{1,5}$/u.test(declared)||Number(declared)<1||Number(declared)>N))return null;
   const data=new Uint8Array(N);let seen=0;
   for(;;){
    const bit=await r.read();if(bit.done)break;
    if(!bit.value||seen+bit.value.length>N)return null;
    data.set(bit.value,seen);seen+=bit.value.length;
   }
   if(!seen||signal.aborted||declared!==null&&Number(declared)!==seen)return null;
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,seen)));
  }finally{await r.cancel().catch(()=>{});r.releaseLock();}
 }catch{return null;}
}

export class TokenUsageBridge {
 private endpoint:string|null=null;
 private board=false;
 private pending:AbortController|null=null;
 private next=0;
 private previous:UsageReadout|null=null;
 constructor(private readonly changed:()=>void=()=>{},private readonly transport:Fetch=fetch,private readonly clock=Date.now){}
 get shown(){return this.board;}
 configure(raw:unknown){
  const x=object(raw);
  const board=x?.showTokenUsageBoard===true;
  const endpoint=board&&x?.tokenUsageBridgeEnabled===true?tokenUsageUrl(x.tokenUsageBridgeUrl):null;
  if(this.endpoint!==endpoint){
   this.pending?.abort();this.pending=null;this.next=0;this.previous=null;
  }
  this.endpoint=endpoint;this.board=board;
 }
 snapshot():UsageReadout|null{
  const {endpoint}=this,now=this.clock();
  if(endpoint&&now>=this.next&&!this.pending){
   const c=new AbortController();this.pending=c;this.next=now+TOKEN_USAGE_PERIOD_MS;
   void readTokenUsage(endpoint,c.signal,this.transport).then(raw=>{
    if(c.signal.aborted||this.pending!==c||this.endpoint!==endpoint)return;
    const decoded=decodeTokenUsage(raw,this.clock());
    if(JSON.stringify(decoded)!==JSON.stringify(this.previous)){this.previous=decoded;this.changed();}
   }).finally(()=>{if(this.pending===c)this.pending=null;});
  }
  return this.board?safeUsageReadout(this.previous,now):null;
 }
 dispose(){this.configure(null);}
}
