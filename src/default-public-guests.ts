import type {JsonValue,OrcaWorkerApi} from 'orca/worker';
import {createHash} from 'node:crypto';
import {localReactionUrl} from '../shared/local-reaction-policy.ts';
import type {CaptureOfficeLayout} from '../shared/capture-office-layout.ts';

export const DEFAULT_PUBLIC_GUEST_DISPLAY_KEY='botWorld.defaultPublicGuestDisplay.v1';
type Storage=Pick<OrcaWorkerApi['storage'],'get'|'set'>;
type Grant={version:1;room:string;office:string;paused:boolean};
const object=(raw:unknown):raw is Record<string,unknown>=>!!raw&&typeof raw==='object'&&!Array.isArray(raw);
const canonical=(v:unknown):unknown=>Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const layoutDigests=new WeakMap<CaptureOfficeLayout,string>();
const digest=(layout:CaptureOfficeLayout|null)=>{
 if(!layout)return null;
 const old=layoutDigests.get(layout);if(old)return old;
 const value=createHash('sha256').update(JSON.stringify(canonical(layout))).digest('hex');layoutDigests.set(layout,value);return value;
};
function read(raw:unknown):Grant|null{
 if(!object(raw)||Object.keys(raw).length!==4||raw.version!==1||!localReactionUrl(raw.room)||
    typeof raw.office!=='string'||!/^[a-f0-9]{64}$/u.test(raw.office)||typeof raw.paused!=='boolean')return null;
 return {version:1,room:raw.room as string,office:raw.office,paused:raw.paused};
}
/** One expressly configured scope, local to the verified selected capture.
 * Only the owner of that same capture can move an approved layout binding.
 * Merely opening a different office or changing a bridge never grants it. */
export class DefaultPublicGuestDisplay{
 private room:string|null=null;
 private known=false;
 private loaded=false;
 private invalid=false;
 private stored:Grant|null=null;
 private desired:Grant|null=null;
 private serial=Promise.resolve();
 private revision=0;
 private writing=false;
 constructor(private readonly store:Storage){}
 async load(){
  try{const raw=await this.store.get(DEFAULT_PUBLIC_GUEST_DISPLAY_KEY);this.stored=read(raw);this.invalid=raw!=null&&!this.stored;}
  catch{this.invalid=true;}
  this.desired=this.stored;this.loaded=true;
  if(this.known&&!this.room&&(this.stored||this.invalid))await this.replace(null);
 }
 async configure(raw:unknown){
  this.known=object(raw);
  this.room=this.known&&(raw as Record<string,unknown>).publicRoomGuestDisplayEnabled===true&&(raw as Record<string,unknown>).localRoomReactionsEnabled===true?
    localReactionUrl((raw as Record<string,unknown>).localRoomReactionsUrl):null;
  // An unavailable settings read suppresses display without discarding a valid saved consent.
  if(this.known&&!this.room&&this.loaded&&(this.desired||this.invalid||this.writing))await this.replace(null);
 }
 get configured(){return !!this.room&&this.loaded;}
 paused(layout:CaptureOfficeLayout|null){const r=this.desired;return this.configured&&!!r&&r.paused&&r.room===this.room&&r.office===digest(layout);}
 active(layout:CaptureOfficeLayout|null){
  return this.configured&&!this.writing&&!this.invalid&&!!this.stored&&!this.stored.paused&&this.stored.room===this.room&&this.stored.office===digest(layout);
 }
 async ensure(layout:CaptureOfficeLayout|null,allowed:()=>boolean){
  if(!this.configured||!layout||!allowed()||this.invalid||this.writing)return false;
  if(this.stored)return this.active(layout);
  // Explicit default-ON config is enrollment permission for the currently selected, eligible scope only.
  return this.replace({version:1,room:this.room!,office:digest(layout)!,paused:false}).then(ok=>ok&&allowed()&&this.active(layout));
 }
 async allowSelected(layout:CaptureOfficeLayout|null,allowed:()=>boolean){
  return this.configured&&!!layout&&allowed()?this.replace({version:1,room:this.room!,office:digest(layout)!,paused:false}):false;
 }
 async pause(layout:CaptureOfficeLayout|null){
  if(!this.configured||!layout)return false;
  const current=this.desired;
  if(current&&current.room===this.room&&current.office===digest(layout))return current.paused?true:this.replace({...current,paused:true});
  // Prevent a first pending enrollment from reopening against an explicit hide.
  return !current?this.replace({version:1,room:this.room!,office:digest(layout)!,paused:true}):false;
 }
 async move(previous:CaptureOfficeLayout|null,next:CaptureOfficeLayout,allowed:()=>boolean){
  const current=this.desired;
  if(!this.configured||!current||current.room!==this.room||current.office!==digest(previous)||!allowed())return false;
  return this.replace({...current,office:digest(next)!});
 }
 private async replace(next:Grant|null){
  const revision=++this.revision;this.writing=true;this.stored=null;this.desired=next;
  let ok=false;
  const task=this.serial.then(async()=>{try{await this.store.set(DEFAULT_PUBLIC_GUEST_DISPLAY_KEY,next as unknown as JsonValue);ok=true;}
   catch{try{await this.store.set(DEFAULT_PUBLIC_GUEST_DISPLAY_KEY,null);}catch{}}});
  this.serial=task.catch(()=>{});await task;
  if(this.revision===revision){this.invalid=!ok;this.writing=false;this.stored=ok?next:null;this.desired=this.stored;}
  return ok&&this.revision===revision;
 }
}
