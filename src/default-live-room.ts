import type {JsonValue,OrcaWorkerApi} from 'orca/worker';
import {localReactionUrl} from '../shared/local-reaction-policy.ts';
export const DEFAULT_LIVE_ROOM_KEY='botWorld.defaultLiveRoom.v1';
type Storage=Pick<OrcaWorkerApi['storage'],'get'|'set'>;
type Grant={version:1;room:string;pausedAt:number|null;welcomedAt?:number|null};
const record=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
function decode(v:unknown):Grant|null{
 const r=record(v),room=localReactionUrl(r?.room),at=r?.pausedAt,w=r?.welcomedAt;
 return r&&Object.keys(r).every(k=>['version','room','pausedAt','welcomedAt'].includes(k))&&r.version===1&&room&&(at===null||typeof at==='number'&&Number.isSafeInteger(at)&&at>=0)&&(w===undefined||w===null||typeof w==='number'&&Number.isSafeInteger(w)&&w>=0)?{version:1,room,pausedAt:at,...(w===undefined?{}:{welcomedAt:w as number|null})}:null;
}
/** Only a configured loopback source plus a trusted Live Mode entry grants
 * anonymous visuals. This is not consent to publish viewer identities/text. */
export class DefaultLiveRoomConsent{
 private room:string|null=null;private known=false;private loaded=false;
 private invalidStoredGrant=false;private stored:Grant|null=null;private desired:Grant|null=null;private serial=Promise.resolve();private revision=0;
 constructor(private store:Storage,private now=Date.now){}
 async load(){
  try{const raw=await this.store.get(DEFAULT_LIVE_ROOM_KEY);this.stored=decode(raw);this.invalidStoredGrant=raw!==undefined&&raw!==null&&!this.stored;}catch{this.stored=null;this.invalidStoredGrant=true;}
  this.desired=this.stored;this.loaded=true;
  if(this.known&&this.stored&&this.stored.room!==this.room)await this.replace(null);
 }
 async configure(raw:unknown){
  const r=record(raw);this.known=!!r;
  this.room=r?.localRoomReactionsEnabled===true&&r?.publicRoomFixedActionsEnabled!==false?localReactionUrl(r.localRoomReactionsUrl):null;
  if(this.loaded&&this.known&&this.desired&&this.desired.room!==this.room)await this.replace(null);
 }
 get granted(){return this.loaded&&!!this.room&&this.stored?.room===this.room;}
 get paused(){return this.loaded&&!!this.room&&this.desired?.room===this.room&&this.desired.pausedAt!==null;}
 get autoRecoveryAllowed(){return this.loaded&&!this.invalidStoredGrant;}
 get needsEndedProof(){return this.granted&&(this.paused||this.stored!.welcomedAt!=null);}
 async claimWelcome(){return this.granted&&!this.paused&&this.stored!.welcomedAt==null?this.replace({...this.stored!,welcomedAt:this.now()}):false;}
 async allow(){if(!this.loaded||!this.room)return false;if(this.granted&&!this.paused)return true;return this.replace({version:1,room:this.room,pausedAt:null,welcomedAt:this.desired?.room===this.room?this.desired.welcomedAt??null:null});}
 async pause(){
  const current=this.desired;
  return !this.loaded||!current||current.room!==this.room||current.pausedAt!==null?true:this.replace({...current,pausedAt:this.now()});
 }
 async observeEnded(at:number){
  const now=this.now();
  if(!this.needsEndedProof||!Number.isSafeInteger(at)||at<Math.max(this.stored!.pausedAt??0,this.stored!.welcomedAt??0)||at<now-6500||at>now+1500)return false;
  return this.replace({...this.stored!,pausedAt:null,welcomedAt:null});
 }
 private async replace(next:Grant|null){
  const id=++this.revision;this.desired=next;this.stored=null;
  let ok=false;
  const task=this.serial.then(async()=>{try{await this.store.set(DEFAULT_LIVE_ROOM_KEY,next as unknown as JsonValue);ok=true;}catch{try{await this.store.set(DEFAULT_LIVE_ROOM_KEY,null);}catch{}}});
  this.serial=task.catch(()=>{});await task;
  if(this.revision===id){this.invalidStoredGrant=!ok;this.stored=ok?next:null;this.desired=this.stored;}
  return ok&&this.revision===id;
 }
}
