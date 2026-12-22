import {companionBase,safeCompanionSecret} from '../shared/local-integration-settings.ts';
import {isSafeLiveReply} from '../shared/live-reply-policy.ts';
import {displayText,type LiveRoomBatch} from '../shared/live-office-model.ts';
import {scrubAll} from './redact.ts';

const BOUND=40*1024, AGE=90_000, LIMIT=20;
const ID=/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
const CURSOR=/^\d{1,15}$/;
const TEST_ALIAS=/^测试观众#[A-Za-z0-9]{1,10}$/u;
const LIVE_ALIAS=/^观众#[A-Fa-f0-9]{3,12}$/u;
const states=new Set(['ok','preview_only','empty','disconnected','fail_closed']);
export type CompanionMode='preview_offline'|'live_readonly';
export type FeedAuthority=Readonly<{mode:'preview_offline';room:'preview-room'}|{mode:'live_readonly';room:string;ownerArmed:true}>;
export type CompanionRead=Readonly<{ok:boolean;status:'ready'|'empty'|'blocked'|'retry';retryMs:number;batch:LiveRoomBatch|null}>;
type Fetch=(url:string,init:RequestInit)=>Promise<Response>;
const obj=(x:unknown):Record<string,unknown>|null=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
function retry(r:Response){const value=r.headers.get('Retry-After');return value&&/^\d{1,4}$/.test(value)?Math.max(1000,Math.min(60_000,Number(value)*1000)):4000;}
const unavailable=(status:CompanionRead['status']='retry',retryMs=4000):CompanionRead=>({ok:false,status,retryMs,batch:null});
function privateText(v:unknown,max:number){
  if(typeof v!=='string'||Array.from(v).length>max)return '';
  return displayText(scrubAll(v),max);
}
/** Only understands the documented poll schema. Server hints, identity fields and risk details do not leave this boundary. */
export function decodeCompanionFeed(
  value:unknown, authority:FeedAuthority, now:number,
):{status:CompanionRead['status'];cursor:string;batch:LiveRoomBatch|null}|null{
  const r=obj(value);
  if(!r||r.ok!==true||r.mode!==authority.mode||r.room!==authority.room||
     typeof r.cursor!=='string'||!CURSOR.test(r.cursor)||typeof r.hasMore!=='boolean'||
     typeof r.streamStatus!=='string'||!states.has(r.streamStatus)||!Array.isArray(r.items)||r.items.length>50)return null;
  const schema=authority.mode==='live_readonly'?LIVE_ALIAS:TEST_ALIAS;
  if(r.streamStatus==='fail_closed')return {status:'blocked',cursor:r.cursor,batch:null};
  if(r.streamStatus==='disconnected')return {status:'retry',cursor:r.cursor,batch:null};
  if(authority.mode==='live_readonly'&&r.streamStatus==='preview_only')return null;
  if(authority.mode==='preview_offline'&&r.streamStatus==='ok')return null;
  const preview=authority.mode==='preview_offline',rows:LiveRoomBatch['events'][number][]=[];
  for(const value of r.items){
    const x=obj(value);
    if(!x||typeof x.eventId!=='string'||!ID.test(x.eventId)||!Number.isSafeInteger(x.seq)||Number(x.seq)<0||Number(x.seq)>Number(r.cursor)||
      typeof x.tsMs!=='number'||!Number.isSafeInteger(x.tsMs)||x.tsMs<now-AGE||x.tsMs>now+5000||
      x.isPreview!==preview||(x.type!=='danmu'&&x.type!=='gift')||typeof x.alias!=='string'||!schema.test(x.alias)||
      x.status!=='normal'||!Array.isArray(x.riskTags)||x.riskTags.length!==0)continue;
    const text=privateText(x.text,80);
    if(!text)continue;
    // Gifts are only a fixed event type. Do not forward an amount even if an upstream adapter supplies one.
    rows.push({id:x.eventId,at:x.tsMs,kind:x.type==='gift'?'reaction':'message',alias:x.alias,text:x.type==='gift'?'':text});
  }
  return {status:rows.length?'ready':'empty',cursor:r.cursor,batch:{room:authority.room,cursor:r.cursor,events:rows}};
}
async function readBody(r:Response){
  const advertised=r.headers.get('content-length');
  if(advertised&&Number(advertised)>BOUND){await r.body?.cancel().catch(()=>{});return null;}
  const read=r.body?.getReader();if(!read)return null;
  let total=0;const blocks:Uint8Array[]=[];
  try{
    for(;;){const row=await read.read();if(row.done)break;if(!row.value)return null;
      total+=row.value.length;if(total>BOUND){await read.cancel().catch(()=>{});return null;}blocks.push(row.value);
    }
    const bytes=new Uint8Array(total);let offset=0;
    for(const block of blocks){bytes.set(block,offset);offset+=block.length;}
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as unknown;
  }finally{read.releaseLock();}
}
function validAuthority(x:FeedAuthority){
  return (x.mode==='preview_offline'&&x.room==='preview-room')||
    (x.mode==='live_readonly'&&x.ownerArmed===true&&ID.test(x.room)&&x.room!=='preview-room');
}

/** Poll-only transport. In particular there is NO sender, token issuer, shell, webhook or arbitrary route. */
export class LocalCompanionV1ReadOnly{
  private reading=false;
  private fingerprint='';
  private cursor='0';
  private lastRequest=-Infinity;
  private itemSeen=new Map<string,number>();
  private contentSeen=new Map<string,number>();
  private readonly base:string|null;
  constructor(base:unknown,private readonly credential:()=>Promise<string|null>,private readonly transport:Fetch=fetch,private readonly clock=Date.now){
    this.base=companionBase(base);
  }
  reset(){this.fingerprint='';this.cursor='0';this.itemSeen.clear();this.contentSeen.clear();}
  async read(authority:FeedAuthority,signal:AbortSignal):Promise<CompanionRead>{
    const now=this.clock();
    if(!this.base||!validAuthority(authority)||signal.aborted)return unavailable('blocked');
    if(this.reading||now-this.lastRequest<1000)return unavailable('retry',1000);
    this.reading=true;
    try{
      this.lastRequest=now;
      const name=authority.mode+':'+authority.room;
      if(this.fingerprint!==name){this.reset();this.fingerprint=name;}
      const token=safeCompanionSecret(await this.credential());
      if(signal.aborted||!token)return unavailable('blocked');
      const own=String(this.cursor);
      const query=new URLSearchParams({room:authority.room,cursor:own,limit:String(LIMIT)});
      const url=this.base+'/danmu?'+query.toString();
      const r=await this.transport(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',headers:{'X-Local-Token':token,'Accept':'application/json'},
        signal:AbortSignal.any([signal,AbortSignal.timeout(3500)])});
      if(signal.aborted||this.fingerprint!==name||r.redirected||(r.url&&r.url!==url))return unavailable('blocked');
      if(r.status===429)return unavailable('retry',retry(r));
      if(r.status===401||r.status===403||r.status===409||r.status===503)return unavailable('blocked',4000);
      if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))return unavailable();
      const adapted=decodeCompanionFeed(await readBody(r),authority,this.clock());
      if(signal.aborted||this.fingerprint!==name)return unavailable('blocked');
      if(!adapted||Number(adapted.cursor)<Number(own))return unavailable('blocked');
      if(!adapted.batch)return unavailable(adapted.status);
      this.cursor=adapted.cursor;
      const events:LiveRoomBatch['events'][number][]=[];
      for(const [k,ts] of this.contentSeen)if(ts<now-10_000)this.contentSeen.delete(k);
      for(const e of adapted.batch.events){
        if(this.itemSeen.has(e.id))continue;
        this.itemSeen.set(e.id,e.at);
        if(this.itemSeen.size>512)this.itemSeen.delete(this.itemSeen.keys().next().value!);
        const shape=e.kind+'|'+e.alias+'|'+e.text;
        const before=this.contentSeen.get(shape);
        if(before!==undefined&&Math.abs(e.at-before)<5000)continue;
        this.contentSeen.set(shape,e.at);
        if(this.contentSeen.size>512)this.contentSeen.delete(this.contentSeen.keys().next().value!);
        events.push(e);
      }
      return {ok:true,status:events.length?'ready':'empty',retryMs:2000,batch:{...adapted.batch,events}};
    }catch{return unavailable();}
    finally{this.reading=false;}
  }
}

export type PrivateQaReview=Readonly<{id:string;question:string;suggestedAnswer:string;isPreview:boolean;shouldReject:boolean}>;
const BLOCK=/命令|执行|隐私|密码|文件|微信|手机号|二维码|扫码|链接|广告|转发|https?:|\b(?:sudo|shell|password|exec|token|curl|qq)\b|명령|비밀번호|개인정보|전화번호|링크/iu;
export function decodePendingQa(raw:unknown,preview:boolean):readonly PrivateQaReview[]{
  const envelope=obj(raw);
  if(!envelope||envelope.ok!==true||!Array.isArray(envelope.items)||envelope.items.length>50)return [];
  return envelope.items.flatMap(value=>{
    const row=obj(value);
    if(!row||typeof row.id!=='string'||!ID.test(row.id)||row.status!=='pending'||row.isPreview!==preview||
      (preview?row.source!=='preview_test'&&row.source!=='manual_input':row.source!=='douyin_ax')||!Array.isArray(row.riskTags))return [];
    const question=privateText(row.rawQuestion,160);
    if(!question)return [];
    const suggestedAnswer=isSafeLiveReply(row.suggestedAnswer)?row.suggestedAnswer:'';
    return [{id:row.id,question,suggestedAnswer,isPreview:preview,
      shouldReject:row.riskTags.length>0||!suggestedAnswer||BLOCK.test(question)||BLOCK.test(suggestedAnswer)}];
  });
}
