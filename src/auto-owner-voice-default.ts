import type {JsonValue,OrcaWorkerApi} from 'orca/worker';
import {AUTO_VOICE_SCOPE,autoVoiceScope,type AutoVoiceKind} from '../shared/auto-owner-voice.ts';
import {localReactionUrl} from '../shared/local-reaction-policy.ts';
import {autoVoiceEndpoint} from './auto-owner-voice-service.ts';

/** Private worker-only preference. It identifies the two approved endpoints,
 * exact categories and an explicit stop, not a gateway credential or receipt. */
export const AUTO_OWNER_VOICE_DEFAULT_KEY='botWorld.autoOwnerVoiceDefault.v1';
type Binding={voice:string;room:string};
type Stored={version:1;voice:string;room:string;scope:AutoVoiceKind[];pausedAt:number|null;welcomedAt?:number|null;forgotten?:true};
type Storage=Pick<OrcaWorkerApi['storage'],'get'|'set'>;
const obj=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const equal=(a:Binding|null,b:Binding|null)=>!!a&&!!b&&a.voice===b.voice&&a.room===b.room;
function binding(raw:unknown):Binding|null{
 const r=obj(raw),voice=r?.ownerRoomAutoVoiceEnabled===true?autoVoiceEndpoint(r.ownerRoomAutoVoiceUrl):null,
  room=r?.localRoomReactionsEnabled===true?localReactionUrl(r.localRoomReactionsUrl):null;
 return voice&&room?{voice,room}:null;
}
function read(raw:unknown):Stored|null{
 const r=obj(raw),scope=r?.forgotten===true&&Array.isArray(r.scope)&&r.scope.length===0?[]:autoVoiceScope(r?.scope),voice=autoVoiceEndpoint(r?.voice),room=localReactionUrl(r?.room),pausedAt=r?.pausedAt;
 const welcomedAt=r?.welcomedAt;
 if(!r||Object.keys(r).some(k=>!['version','voice','room','scope','pausedAt','welcomedAt','forgotten'].includes(k))||r.version!==1||!scope||!voice||!room||
  r.forgotten!==undefined&&(r.forgotten!==true||scope.length!==0)||
  welcomedAt!==undefined&&welcomedAt!==null&&(typeof welcomedAt!=='number'||!Number.isSafeInteger(welcomedAt)||welcomedAt<0)||
  pausedAt!==null&&(typeof pausedAt!=='number'||!Number.isSafeInteger(pausedAt)||pausedAt<0))return null;
 return {version:1,voice,room,scope,pausedAt:pausedAt as number|null,...(welcomedAt!==undefined?{welcomedAt:welcomedAt as number|null}:{}),...(r.forgotten===true?{forgotten:true as const}:{})};
}
export class DefaultOwnerVoiceConsent{
 private configured:Binding|null=null;
 private known=false;
 private loaded=false;
 private invalidStoredGrant=false;
 private stored:Stored|null=null;
 private desired:Stored|null=null;
 private revision=0;
 private writes=Promise.resolve();
 constructor(private readonly storage:Storage,private readonly now=Date.now){}
 async load(){
  try{
   const raw=await this.storage.get(AUTO_OWNER_VOICE_DEFAULT_KEY);
   this.stored=read(raw);this.invalidStoredGrant=raw!==undefined&&raw!==null&&!this.stored;
  }catch{this.stored=null;this.invalidStoredGrant=true;}
  this.desired=this.stored;this.loaded=true;
  if(this.known&&this.stored&&!equal(this.stored,this.configured))await this.replace(null);
 }
 async configure(raw:unknown){
  // An unavailable settings read is not a user's revocation. It still disables
  // every resume until the exact saved configuration can be verified again.
  this.known=!!obj(raw);this.configured=binding(raw);
  if(this.loaded&&this.known&&this.desired&&!equal(this.desired,this.configured))await this.replace(null);
 }
 get scope():readonly AutoVoiceKind[]{return this.loaded&&equal(this.stored,this.configured)?[...this.stored!.scope]:[];}
 get paused(){return this.loaded&&equal(this.desired,this.configured)&&this.desired!.scope.length>0&&this.desired!.pausedAt!==null;}
 get needsEndedProof(){return this.scope.length>0&&(this.paused||this.stored!.welcomedAt!=null);}
 get ready(){return this.loaded&&!!this.configured;}
 get canEnrollFromEntry(){return this.ready&&!this.desired&&!this.invalidStoredGrant;}
 async enrollFromEntry(){return this.canEnrollFromEntry?this.save(AUTO_VOICE_SCOPE):false;}
 /** The marker is written before queueing a local greeting, preventing replay
  * on reload, control renewal or temporary loss of focus/bridge connection. */
 async claimWelcome(){
  const r=this.stored;
  if(!r||!this.scope.includes('welcome')||this.paused||r.welcomedAt!=null)return false;
  return this.replace({...r,welcomedAt:this.now()});
 }
 async save(raw:unknown){
  const scope=autoVoiceScope(raw),config=this.configured;
  if(!this.loaded||!scope||!config)return false;
  return this.replace({version:1,...config,scope,pausedAt:null,welcomedAt:equal(this.desired,config)?this.desired?.welcomedAt??null:null});
 }
 async resume(){return this.scope.length&&this.paused?this.replace({...this.stored!,pausedAt:null}):false;}
 async pause(){
  const pending=this.desired;
  if(!pending)return this.ready&&this.configured?this.replace({version:1,...this.configured,scope:[...AUTO_VOICE_SCOPE],pausedAt:this.now(),welcomedAt:null}):true;
  if(!equal(pending,this.configured))return true;
  if(pending.pausedAt!==null)return true;
  return this.replace({...pending,pausedAt:this.now()});
 }
 /** Only a fresh, verified off-air observation newer than the saved stop can
  * release it. Missing permission, network failure or a reboot are not proof. */
 async observeEnded(at:number){
  const now=this.now();
  if(!this.scope.length||!this.stored||this.stored.pausedAt===null&&this.stored.welcomedAt==null||!Number.isSafeInteger(at)||at<Math.max(this.stored.pausedAt??0,this.stored.welcomedAt??0)||at<now-6500||at>now+1500)return false;
  return this.replace({...this.stored,pausedAt:null,welcomedAt:null});
 }
 async forget(){return this.configured&&this.loaded?this.replace({version:1,...this.configured,scope:[],pausedAt:null,forgotten:true}):this.replace(null);}
 private async replace(next:Stored|null){
  const revision=++this.revision;
  // Block automatic starts immediately while storage is changing. A rejected
  // write must never grant in-memory consent or arm a fresh session.
  this.stored=null;this.desired=next;
  let ok=false;
  const work=this.writes.then(async()=>{
   try{await this.storage.set(AUTO_OWNER_VOICE_DEFAULT_KEY,next as unknown as JsonValue);ok=true;}
   catch{
    // Best-effort invalidate any older on-disk grant; stay silent in memory.
    try{await this.storage.set(AUTO_OWNER_VOICE_DEFAULT_KEY,null);}catch{}
   }
  });
  this.writes=work.catch(()=>{});await work;
  if(this.revision===revision){this.invalidStoredGrant=!ok;this.stored=ok?next:null;this.desired=this.stored;}
  return ok&&this.revision===revision;
 }
}
