import {randomUUID} from 'node:crypto';
import {companionPreviewToken} from './live-companion-preview.ts';
import {ownerApprovedLocalTracks} from './record-local-library.ts';
import {decodePendingQa} from './live-companion-v1.ts';
import {isSafeLiveReply} from '../shared/live-reply-policy.ts';
import {matchApprovedVoice} from '../shared/live-audio-player.ts';
import {DALU_WAV_MAX,isDaluWav} from '../shared/live-wav.ts';

const ROOT='http://127.0.0.1:18765/api/botworld/v1';
const HEALTH='/health', QA='/qa-review/pending?includePreview=true', QA_AUDIT='/qa-review/audit?limit=20', CATALOG='/music/catalog?mode=preview_offline';
const REPLY_CHECK='/reply/preview', REPLY_SEND='/reply', MUSIC_CHECK='/music/select/preview', MUSIC_SEND='/music/select';
const DALU_HEALTH='/tts/health', DALU_SPEAK='/tts/speak';
const PANEL_LEASE=5*60_000, TICKET_MAX=60_000, QA_DRAFT_MAX=30_000, OWN_MUSIC_MAX=15*60_000;
const ROOT_TOKEN=/^[A-Za-z0-9._~+/-]{24,250}={0,2}$/u;
const TRACK=/^[a-zA-Z0-9_:\p{Script=Han}-]{1,64}$/u;
const PREVIEW_EVENT=/^(?:bw-prev-|qa-prev-)[a-zA-Z0-9_-]{1,54}$/u;
const SHA=/^[a-f0-9]{64}$/u;
// Fixed backend audit identities, not UI copy.
const SENDER='\u4e3b\u4eba', REVIEWER='\u5c0f\u52a9\u7406\uff08\u4ee3\u4e3b\u4eba\uff09';
type QaId='qa-prev-001'|'qa-prev-002';
type QaAction='approve'|'edit_and_approve'|'reject';
type MusicAction='play_2better'|'stop';
type Path=typeof HEALTH|typeof QA|typeof QA_AUDIT|typeof CATALOG|typeof REPLY_CHECK|typeof REPLY_SEND|typeof MUSIC_CHECK|typeof MUSIC_SEND|
  typeof DALU_HEALTH|typeof DALU_SPEAK|`/qa-review/${QaId}/decision`;
type Row=Record<string,unknown>;
type Requester=(url:string,options:RequestInit)=>Promise<Response>;
type Failed='invalid'|'expired'|'denied'|'already'|'busy'|'locked'|'offline'|'unverified';
type Failure=Readonly<{status:Failed}>;
export type CompanionTestDraft=Readonly<{handle:string;expiresAt:number;kind:'reply'|'qa'|'music';text?:string;
  reviewId?:QaId;review?:QaAction;music?:MusicAction;title?:string}>;
export type CompanionTestPrepare=Readonly<{status:'ready';draft:CompanionTestDraft}>|Failure;
export type CompanionTestResult=Failure|Readonly<
  {status:'accepted';kind:'reply';voiceReady:boolean}|
  {status:'accepted';kind:'qa';decision:QaAction;previewHud:boolean}|
  {status:'accepted';kind:'music';muted:true}
>;
export type CompanionTestVoice=Failure|Readonly<{status:'text-only'}|{status:'wav';milliseconds:number}>;
export type CompanionTestCommand=
  {op:'prepare';value:unknown}|{op:'commit';handle:unknown}|{op:'voice'}|{op:'close'};
export type CompanionTestResponse=CompanionTestPrepare|CompanionTestResult|CompanionTestVoice|null;
type Pending={public:CompanionTestDraft;token?:string;eventId?:string;track?:string};
type Reply={id:string;token:string;body:string;until:number};
type Session={until:number;draft:Pending|null;reply:Reply|null};
type OwnMusic={track:string;at:string;until:number;title:string};
const fail=(status:Failed):Failure=>({status});
const obj=(v:unknown):Row|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:null;
const finiteDate=(t:unknown)=>typeof t==='string'&&t.length<44&&Number.isFinite(Date.parse(t));
const bodyKeys=(row:Row,list:readonly string[])=>Object.keys(row).every(k=>list.includes(k));
const validStage=(r:Row|null)=>r?.ok===true&&r.mode==='preview_offline'&&r.recordingEnabled===false&&
  r.outboundDanmuEnabled===false&&r.complianceHealthy===true&&r.takeoverLocked===false;
const previewReceipt=(v:Row|null)=>v?.ok===true&&v.isPreview===true;
const previewTicket=(r:Row|null,prefix:'ctok'|'mctok',now:number)=>{
  if(!r||!previewReceipt(r)||r.mode!=='preview_offline'||r.expiresInSec!==60||!finiteDate(r.expiresAt)||
     typeof r.confirmToken!=='string'||!new RegExp('^'+prefix+'_[A-Za-z0-9_-]{12,160}$','u').test(r.confirmToken))return null;
  const at=Date.parse(r.expiresAt as string);
  return at>now&&at<=now+TICKET_MAX+1_000?{token:r.confirmToken,expiresAt:Math.min(at,now+TICKET_MAX)}:null;
};
async function bytes(r:Response,max:number){
  if(Number(r.headers.get('content-length'))>max){await r.body?.cancel().catch(()=>{});return null;}
  const stream=r.body?.getReader();if(!stream)return null;
  const chunks:Uint8Array[]=[];let n=0;
  try{
    for(;;){
      const chunk=await stream.read();if(chunk.done)break;
      if(!chunk.value||n+chunk.value.length>max){await stream.cancel().catch(()=>{});return null;}
      chunks.push(chunk.value);n+=chunk.value.length;
    }
  }finally{stream.releaseLock();}
  const all=new Uint8Array(n);let i=0;
  for(const c of chunks){all.set(c,i);i+=c.length;}
  return all;
}
function statusFor(code:number,row:Row|null):Failed{
  if(code===429)return 'busy';
  if(code===403)return 'denied';
  if(code===409)return row?.code==='ALREADY_REVIEWED'?'already':'locked';
  if(code===422)return row?.code==='TAKEOVER_LOCKED'?'locked':row?.code==='INVALID_CONFIRM_TOKEN'?'expired':'denied';
  if(code===400)return 'invalid';
  return 'offline';
}
type Message={r:Row|null;status:number};
const unreachable={r:null,status:0} as const;

/** Live writes are structurally absent. Even a valid credential only authorizes
 * a visible private panel's bounded, independently confirmed preview fixture.
 * Neither service token, TTS media nor remote playback URL is projected. */
export class CompanionManualWriter{
  private sessions=new Map<string,Session>();
  private requesting=false;
  private ownedMusic:OwnMusic|null=null;
  constructor(private readonly credential=companionPreviewToken,private readonly transport:Requester=fetch,
    private readonly now=Date.now,private readonly grants=ownerApprovedLocalTracks){}
  arm(panel:string){
    if(!panel||panel.length>160)return;
    const s=this.sessions.get(panel);
    if(s){s.until=this.now()+PANEL_LEASE;return;}
    for(const [id,row] of this.sessions)if(row.until<=this.now())this.sessions.delete(id);
    if(this.sessions.size>=16)return;
    this.sessions.set(panel,{until:this.now()+PANEL_LEASE,draft:null,reply:null});
  }
  close(panel:string){this.sessions.delete(panel);}
  private valid(panel:string,s:Session,signal:AbortSignal){
    return !signal.aborted&&this.sessions.get(panel)===s&&this.now()<s.until;
  }
  private async fetch(path:Path,key:string,signal:AbortSignal,body?:Row,deadline=3_500){
    if(signal.aborted)return null;
    const url=ROOT+path;
    const headers:Record<string,string>={'X-Local-Token':key,Accept:path===DALU_SPEAK?'audio/wav, application/json':'application/json'};
    if(body){
      headers['Content-Type']='application/json';
      if(typeof body.idempotencyKey==='string')headers['Idempotency-Key']=body.idempotencyKey;
    }
    const r=await this.transport(url,{method:body?'POST':'GET',redirect:'error',credentials:'omit',cache:'no-store',headers,
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.any([signal,AbortSignal.timeout(deadline)])});
    if(signal.aborted||r.redirected||r.url&&r.url!==url){await r.body?.cancel().catch(()=>{});return null;}
    return r;
  }
  private async json(path:Path,key:string,signal:AbortSignal,body?:Row,max=24*1024):Promise<Message>{
    try{
      const r=await this.fetch(path,key,signal,body);
      if(!r)return unreachable;
      if(!r.headers.get('content-type')?.toLowerCase().startsWith('application/json')){
        await r.body?.cancel().catch(()=>{});return {r:null,status:r.status};
      }
      const b=await bytes(r,max);
      if(!b||signal.aborted)return {r:null,status:r.status};
      return {r:obj(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))),status:r.status};
    }catch{return unreachable;}
  }
  private async key(){
    try{const raw=await this.credential();return raw&&ROOT_TOKEN.test(raw)?raw:null;}catch{return null;}
  }
  private async scope(key:string,signal:AbortSignal){
    const check=await this.json(HEALTH,key,signal);
    return validStage(check.r)?null:fail(check.r?'locked':'offline');
  }
  private async qa(id:QaId,key:string,signal:AbortSignal){
    const q=await this.json(QA,key,signal);
    if(!q.r||q.status!==200)return {error:fail(statusFor(q.status,q.r))} as const;
    if(q.r.mode!=='preview_offline'||q.r.takeoverLocked!==false||q.r.ok!==true)return {error:fail('locked')} as const;
    const found=decodePendingQa(q.r,true).find(x=>x.id===id);
    return found?{found}:{error:fail('already')} as const;
  }
  private async catalog(key:string,signal:AbortSignal){
    const v=await this.json(CATALOG,key,signal,undefined,512*1024);
    if(v.status!==200||!v.r)return null;
    const playback=obj(v.r.playback);
    if(!playback||v.r.ok!==true||v.r.mode!=='preview_offline'||v.r.recordingEnabled!==false||
       !Array.isArray(v.r.items)||v.r.items.length>512)return null;
    return {playback,items:v.r.items};
  }
  private async allowMusic(p:Pending,key:string,signal:AbortSignal){
    const remote=await this.catalog(key,signal);
    if(!remote)return {error:fail('offline')} as const;
    const {playback:s}=remote;
    if(s.muted!==true)return {error:fail('busy')} as const;
    if(p.public.music==='stop'){
      const own=this.ownedMusic;
      if(!own||own.until<=this.now()||p.track!==undefined&&p.track!==own.track||s.playing!==true||s.currentTrackId!==own.track||
        s.selectedBy!==SENDER||s.selectedAt!==own.at)return {error:fail('busy')} as const;
      return {title:own.title} as const;
    }
    if(s.playing!==false||s.ownerSelectedActive!==false||s.currentTrackId!==null)return {error:fail('busy')} as const;
    const allow=(await this.grants()).find(x=>x.id===p.track);
    if(!allow||!isSafeLiveReply(allow.title,49)||!remote.items.some(x=>{
      const row=obj(x);
      return row?.trackId===p.track&&typeof row.sha256==='string'&&SHA.test(row.sha256)&&row.sha256===allow.sha256&&
        row.liveAllowed===true&&row.licenseScope==='2_better_owned'&&Array.isArray(row.allowedUse)&&row.allowedUse.length===2&&
        row.allowedUse.includes('live')&&row.allowedUse.includes('24h_replay');
    }))return {error:fail('denied')} as const;
    return {title:allow.title} as const;
  }
  async prepare(panel:string,input:unknown,signal:AbortSignal):Promise<CompanionTestPrepare>{
    const s=this.sessions.get(panel),a=obj(input);
    if(!s||!a||!this.valid(panel,s,signal))return fail('invalid');
    const p:Pending={public:{kind:'reply',handle:randomUUID(),expiresAt:0}};
    let next:CompanionTestDraft;
    if(a.kind==='reply'&&bodyKeys(a,['kind','text','eventId'])&&isSafeLiveReply(a.text)){
      if(a.eventId!==undefined&&(typeof a.eventId!=='string'||!PREVIEW_EVENT.test(a.eventId)))return fail('invalid');
      next={...p.public,text:a.text};p.eventId=a.eventId as string|undefined;
    }else if(a.kind==='qa'&&bodyKeys(a,['kind','id','action','text'])){
      if(a.id==='qa-prev-001'&&(a.action==='approve'||a.action==='edit_and_approve')&&isSafeLiveReply(a.text)){
        next={...p.public,kind:'qa',review:a.action,reviewId:a.id,text:a.text};
      }else if(a.id==='qa-prev-002'&&a.action==='reject'&&a.text===undefined)next={...p.public,kind:'qa',review:a.action,reviewId:a.id};
      else return fail('invalid');
    }else if(a.kind==='music'&&bodyKeys(a,['kind','action','trackId'])&&(
      a.action==='play_2better'&&typeof a.trackId==='string'&&TRACK.test(a.trackId)||a.action==='stop'&&a.trackId===undefined)){
      next={...p.public,kind:'music',music:a.action as MusicAction};p.track=a.trackId as string|undefined;
    }else return fail('invalid');
    if(this.requesting)return fail('busy');
    p.public=next;s.draft=null;this.requesting=true;
    try{
      const key=await this.key();
      if(!key||!this.valid(panel,s,signal))return fail('offline');
      const auth=await this.scope(key,signal);if(auth)return auth;
      if(!this.valid(panel,s,signal))return fail('invalid');
      if(p.public.kind==='reply'){
        const reply=await this.json(REPLY_CHECK,key,signal,{text:p.public.text,...(p.eventId?{replyToEventId:p.eventId}:{})});
        if(reply.status!==200)return fail(statusFor(reply.status,reply.r));
        const r=reply.r, ticket=previewTicket(r,'ctok',this.now());
        if(!r||!ticket||!isSafeLiveReply(r.previewText)||String(r.replyToEventId??'')!==(p.eventId??''))return fail('unverified');
        p.public={...p.public,text:r.previewText,expiresAt:ticket.expiresAt};p.token=ticket.token;
      }else if(p.public.kind==='qa'){
        const q=await this.qa(p.public.reviewId!,key,signal);
        if(q.error)return q.error;
        if(p.public.reviewId==='qa-prev-001'&&(q.found.shouldReject||!isSafeLiveReply(p.public.text)))return fail('denied');
        p.public={...p.public,expiresAt:this.now()+QA_DRAFT_MAX};
      }else{
        const m=await this.allowMusic(p,key,signal);if(m.error)return m.error;
        if(!this.valid(panel,s,signal))return fail('invalid');
        const music=await this.json(MUSIC_CHECK,key,signal,{action:p.public.music,...(p.track?{trackId:p.track}:{})});
        if(music.status!==200)return fail(statusFor(music.status,music.r));
        const r=music.r,ticket=previewTicket(r,'mctok',this.now());
        if(!r||!ticket||r.action!==p.public.music||String(r.trackId??'')!==(p.track??''))return fail('unverified');
        p.public={...p.public,title:m.title,expiresAt:ticket.expiresAt};p.token=ticket.token;
      }
      if(!this.valid(panel,s,signal))return fail('invalid');
      s.draft=p;return {status:'ready',draft:p.public};
    }catch{return fail('offline');}finally{this.requesting=false;}
  }
  async commit(panel:string,handle:unknown,signal:AbortSignal):Promise<CompanionTestResult>{
    const s=this.sessions.get(panel),p=s?.draft;
    if(!s||!p||!this.valid(panel,s,signal)||typeof handle!=='string'||handle!==p.public.handle)return fail('invalid');
    if(this.requesting)return fail('busy');
    s.draft=null;
    if(this.now()>=p.public.expiresAt)return fail('expired');
    this.requesting=true;
    try{
      const key=await this.key();
      if(!key||!this.valid(panel,s,signal))return fail('offline');
      const auth=await this.scope(key,signal);if(auth)return auth;
      const current=()=>this.valid(panel,s,signal)&&this.now()<p.public.expiresAt;
      if(!current())return fail('expired');
      const idem=randomUUID(),previewConfirm={confirm:true,confirmToken:p.token,idempotencyKey:idem};
      if(p.public.kind==='reply'){
        if(!p.token||!isSafeLiveReply(p.public.text))return fail('invalid');
        const res=await this.json(REPLY_SEND,key,signal,{...previewConfirm,text:p.public.text,...(p.eventId?{replyToEventId:p.eventId}:{}),
          deliveryTarget:'preview_local_only',confirmedBy:SENDER,speakTts:false});
        if(res.status!==200)return fail(statusFor(res.status,res.r));
        const r=res.r;
        if(!r||!previewReceipt(r)||r.delivery!=='preview_local_only'||r.confirmedBy!==SENDER||r.ttsQueued!==false||
          !finiteDate(r.confirmedAt)||typeof r.replyId!=='string'||!/^rep-[a-f0-9]{12}$/u.test(r.replyId))return fail('unverified');
        const voiceReady=current()&&matchApprovedVoice(p.public.text)!==null;
        s.reply=voiceReady?{id:r.replyId,token:p.token,body:p.public.text,until:this.now()+PANEL_LEASE}:null;
        return {status:'accepted',kind:'reply',voiceReady};
      }
      if(p.public.kind==='qa'){
        const id=p.public.reviewId!,decision=p.public.review!;
        const q=await this.qa(id,key,signal);
        if(q.error)return q.error;
        if(id==='qa-prev-001'&&(q.found.shouldReject||!isSafeLiveReply(p.public.text)))return fail('denied');
        if(!current())return fail('expired');
        const res=await this.json(`/qa-review/${id}/decision`,key,signal,{action:decision,reviewer:REVIEWER,delegatedForOwner:true,
          idempotencyKey:idem,...(decision==='reject'?{}:{approvedAnswer:p.public.text})});
        if(res.status!==200)return fail(statusFor(res.status,res.r));
        const r=res.r,item=obj(r?.item)??r,expected=decision==='reject'?'rejected':decision==='approve'?'approved':'edited_approved';
        const verifies=(a:Row|null):a is Row&{pushedToR4:boolean}=>!!a&&a.id===id&&a.action===decision&&a.idempotencyKey===idem&&
          a.reviewer===REVIEWER&&a.delegatedForOwner===true&&a.isPreview===true&&a.status===expected&&finiteDate(a.reviewedAt)&&
          typeof a.pushedToR4==='boolean'&&(decision!=='reject'||!a.pushedToR4);
        const direct=obj(r?.audit);
        if(r?.ok===true&&item?.id===id&&item.isPreview===true&&item.reviewer===REVIEWER&&item.status===expected&&
           verifies(direct)&&r.pushedToR4===direct.pushedToR4)return {status:'accepted',kind:'qa',decision,previewHud:direct.pushedToR4};
        // The deployed v1.3 route is flat, while early v1.4 documentation
        // described a nested item. Either way, only a correlated preview
        // audit receipt can rescue an unverified success. Never resend a POST.
        if(!this.valid(panel,s,signal))return fail('unverified');
        const audit=await this.json(QA_AUDIT,key,signal);
        const proof=audit.status===200&&audit.r?.ok===true&&Array.isArray(audit.r.items)&&audit.r.items.length<=20?
          audit.r.items.map(obj).find(verifies):null;
        return proof?{status:'accepted',kind:'qa',decision,previewHud:proof.pushedToR4}:fail('unverified');
      }
      const m=await this.allowMusic(p,key,signal);if(m.error)return m.error;
      if(!p.token||!current())return fail('expired');
      const res=await this.json(MUSIC_SEND,key,signal,{...previewConfirm,action:p.public.music,
        ...(p.track?{trackId:p.track}:{}),selectedBy:SENDER,isBotEgg:false});
      if(res.status!==200)return fail(statusFor(res.status,res.r));
      const r=res.r,state=obj(r?.playback),playing=p.public.music==='play_2better';
      if(!r||!previewReceipt(r)||!state||r.action!==p.public.music||r.selectedBy!==SENDER||
         r.interruptedOwner!==false||r.outboundDanmuSent!==false||r.queued!==false||r.muted!==true||
         state.muted!==true||r.playing!==playing||state.playing!==playing)return fail('unverified');
      if(playing){
        if(!p.track||r.trackId!==p.track||state.currentTrackId!==p.track||state.selectedBy!==SENDER||!finiteDate(state.selectedAt))return fail('unverified');
        this.ownedMusic={track:p.track,at:state.selectedAt as string,title:m.title,until:this.now()+OWN_MUSIC_MAX};
      }else this.ownedMusic=null;
      return {status:'accepted',kind:'music',muted:true};
    }catch{return fail('offline');}finally{this.requesting=false;}
  }
  async voice(panel:string,signal:AbortSignal):Promise<CompanionTestVoice>{
    const s=this.sessions.get(panel),r=s?.reply;
    if(!s||!r||!this.valid(panel,s,signal)||!isSafeLiveReply(r.body)||!matchApprovedVoice(r.body))return fail('invalid');
    if(this.requesting)return fail('busy');
    if(this.now()>=r.until){s.reply=null;return fail('expired');}
    this.requesting=true;
    try{
      const key=await this.key();
      if(!key||!this.valid(panel,s,signal))return fail('offline');
      const auth=await this.scope(key,signal);if(auth)return auth;
      const h=await this.json(DALU_HEALTH,key,signal);
      if(!this.valid(panel,s,signal)||this.now()>=r.until)return fail('expired');
      if(h.r?.ok!==true||h.r.voice!=='dalu'||h.r.circuitOpen!==false)return {status:'text-only'};
      if(h.r.queueDepth!==0||h.r.active===true||h.r.speaking===true)return fail('busy');
      s.reply=null; // No repeat after a service request, even if its outcome is uncertain.
      const resp=await this.fetch(DALU_SPEAK,key,signal,{replyId:r.id,confirmToken:r.token,text:r.body},23_000);
      if(!resp)return {status:'text-only'};
      if(resp.status!==200){await resp.body?.cancel().catch(()=>{});return {status:'text-only'};}
      if(!resp.headers.get('content-type')?.startsWith('audio/wav')){await resp.body?.cancel().catch(()=>{});return {status:'text-only'};}
      const wav=await bytes(resp,DALU_WAV_MAX);
      if(!wav||!this.valid(panel,s,signal)||!isDaluWav(wav))return {status:'text-only'};
      const v=new DataView(wav.buffer,wav.byteOffset,wav.byteLength);
      for(let at=12;at+8<=wav.length;){
        const n=v.getUint32(at+4,true);
        if(v.getUint8(at)===100&&v.getUint8(at+1)===97&&v.getUint8(at+2)===116&&v.getUint8(at+3)===97)
          return {status:'wav',milliseconds:Math.round(n/48)};
        at+=8+n+(n%2);
      }
      return {status:'text-only'};
    }catch{return {status:'text-only'};}finally{this.requesting=false;}
  }
}
