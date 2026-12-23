import {randomBytes} from 'node:crypto';
import type {OrcaWorkerApi} from 'orca/worker';
import {CAPTURE_TOKEN_PATTERN,checkedCaptureLink} from '../shared/capture-resolution.ts';

/** Internal plugin-owned credential. Ordinary storage only sees a non-secret
 * stop marker / random intent nonce; never the URL or capability. */
export const CAPTURE_KEY_SECRET='capture-link-v1';
export const CAPTURE_INTENT_MARKER='bot-world:capture-intent:v1';
type Host=Pick<OrcaWorkerApi,'host'|'secrets'|'storage'|'grantedCapabilities'>;
type Stored={version:1;key:string;mode:'stopped'|'live'|'rehearsal';nonce:string|null};
type Marker={version:1;nonce:string|null};
export type CaptureResumePlan={key:string;rehearsal:boolean};
const stopped=(key:string):Stored=>({version:1,key,mode:'stopped',nonce:null});
const noncePattern=/^[a-f0-9]{24}$/;
const object=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
function readSecret(raw:string):Stored|null{
 try{
  const r=object(JSON.parse(raw));
  if(!r||Object.keys(r).length!==4||r.version!==1||typeof r.key!=='string'||!CAPTURE_TOKEN_PATTERN.test(r.key))return null;
  if(r.mode==='stopped'&&r.nonce===null)return stopped(r.key);
  if((r.mode==='live'||r.mode==='rehearsal')&&typeof r.nonce==='string'&&noncePattern.test(r.nonce))
   return {version:1,key:r.key,mode:r.mode,nonce:r.nonce};
 }catch{}
 return null;
}
function readMarker(raw:unknown):Marker|null{
 const r=object(raw);
 return r&&Object.keys(r).length===2&&r.version===1&&(r.nonce===null||typeof r.nonce==='string'&&noncePattern.test(r.nonce))
  ?{version:1,nonce:r.nonce as string|null}:null;
}
export function importedCaptureKey(raw:unknown):string|null{
 if(typeof raw!=='string'||!raw.startsWith('http://127.0.0.1:18767/capture/'))return null;
 const link=checkedCaptureLink(raw);
 if(!link||link!==raw)return null;
 const hash=new URL(link).hash;
 return /^#key=[a-f0-9]{48}$/.test(hash)?hash.slice(5):null;
}
export interface CaptureKeySource{
 loadOrCreate(confirmedFirstCreation?:boolean):Promise<string|null>;
 readResume():Promise<CaptureResumePlan|null>;
 rememberRunning(key:string,rehearsal:boolean):Promise<boolean>;
 rememberStopped():Promise<boolean>;
 rotate():Promise<string|null>;
 importOnce(key:string):Promise<boolean>;
 canImport():Promise<boolean>;
}
/** Auto-resume requires both durable records to agree on the exact run nonce.
 * Explicit Stop clears both independently, even if one system is unavailable.
 * Initial reads never create a capability or start a capture. */
export class CaptureKeyStore implements CaptureKeySource{
 private work:Promise<unknown>=Promise.resolve();
 constructor(private readonly host:Host){}
 private serial<T>(action:()=>Promise<T>):Promise<T>{
  const next=this.work.then(action,action);this.work=next;return next;
 }
 private async protected():Promise<boolean>{
  try{return !!this.host.grantedCapabilities?.includes('secrets:own')&&!!this.host.host?.has('secrets.protection')&&
    !!this.host.host?.has('secrets.get')&&!!this.host.host?.has('secrets.set')&&
    (await this.host.host.call('secrets.protection')).status==='os-keyring';}
  catch{return false;}
 }
 private async read(){if(!await this.protected())throw Error('capture key unavailable');return this.host.secrets.get(CAPTURE_KEY_SECRET);}
 private async write(value:Stored):Promise<boolean>{
  try{if(!await this.protected())return false;const exact=JSON.stringify(value);
   await this.host.secrets.set(CAPTURE_KEY_SECRET,exact);return await this.host.secrets.get(CAPTURE_KEY_SECRET)===exact;}catch{return false;}
 }
 private async mark(nonce:string|null):Promise<boolean>{
  try{await this.host.storage.set(CAPTURE_INTENT_MARKER,{version:1,nonce});const saved=readMarker(await this.host.storage.get(CAPTURE_INTENT_MARKER));return !!saved&&saved.nonce===nonce;}catch{return false;}
 }
 private async fresh():Promise<boolean>{
  try{return await this.read()===null&&await this.host.storage.get(CAPTURE_INTENT_MARKER)===null;}
  catch{return false;}
 }
 canImport(){return this.serial(()=>this.fresh());}
 hasPendingRunMarker(){return this.serial(async()=>{try{return !!readMarker(await this.host.storage.get(CAPTURE_INTENT_MARKER))?.nonce;}catch{return false;}});}
 loadOrCreate(confirmedFirstCreation=false){return this.serial(async()=>{
  try{
   const raw=await this.read();
   if(raw!==null)return readSecret(raw)?.key??null;
   if(!confirmedFirstCreation||await this.host.storage.get(CAPTURE_INTENT_MARKER)!==null)return null;
   const key=randomBytes(24).toString('hex');
   return await this.write(stopped(key))&&await this.mark(null)?key:null;
  }catch{return null;}
 });}
 readResume(){return this.serial(async()=>{
  try{
   const raw=await this.read();const r=raw===null?null:readSecret(raw);
   const marker=readMarker(await this.host.storage.get(CAPTURE_INTENT_MARKER));
   return r&&r.mode!=='stopped'&&r.nonce&&marker?.nonce===r.nonce?{key:r.key,rehearsal:r.mode==='rehearsal'}:null;
  }catch{return null;}
 });}
 rememberRunning(key:string,rehearsal:boolean){return this.serial(async()=>{
  try{
   const raw=await this.read(),r=raw===null?null:readSecret(raw);
   if(!r||r.key!==key)return false;
   const nonce=randomBytes(12).toString('hex'),next={version:1 as const,key,mode:rehearsal?'rehearsal' as const:'live' as const,nonce};
   if(await this.write(next)&&await this.mark(nonce))return true;
   // A new nonce never agrees with any previous marker. In addition, clear
   // both independently in case a partial write actually succeeded.
   await this.mark(null);await this.write(stopped(key));return false;
  }catch{return false;}
 });}
 rememberStopped(){return this.serial(async()=>{
  // A stale Stop from an old pane on a never-configured installation must
  // not write a marker and inadvertently disable the original-link import.
  if(await this.fresh())return true;
  const marker=await this.mark(null);
  let secret=false;
  try{
   const raw=await this.read(),r=raw===null?null:readSecret(raw);
   secret=raw===null||!!r&&await this.write(stopped(r.key));
  }catch{}
  return marker||secret; // either verified stop is enough to defeat auto-resume
 });}
 rotate(){return this.serial(async()=>{
  if(await this.fresh())return null;
  const key=randomBytes(24).toString('hex');
  await this.mark(null);
  return await this.write(stopped(key))?key:null;
 });}
 importOnce(key:string){return this.serial(async()=>{
  if(!CAPTURE_TOKEN_PATTERN.test(key)||!await this.fresh())return false;
  return await this.write(stopped(key))&&await this.mark(null);
 });}
}
