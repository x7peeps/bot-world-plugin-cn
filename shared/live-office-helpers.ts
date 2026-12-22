import {STAGE_HELPERS_PER_BOT,workerStagePresence,type WorkerState,type WorldSnapshot} from '../src/types.ts';

export const MAX_UNASSIGNED_LIVE_HELPERS=2;
export type AnonymousOfficeHelper=Readonly<{visual:number;parent:number|null;phase:'working'|'waiting'}>;

/** Each presentation has a memory-only ordinal table. This never publishes a
 * dispatch/session ID, source, timestamps, names, task text, hashes or paths. */
export class AnonymousOfficeHelpers {
 private readonly aliases=new Map<string,number>();
 private next=0;

 project(snapshot:WorldSnapshot,botIds:readonly string[],now:number):AnonymousOfficeHelper[]{
  if(!snapshot.runtime.connected){this.aliases.clear();return [];}
  const parentIndexes=new Map(botIds.map((id,i)=>[id,i]));
  const uniqueNames=new Map<string,string|null>();
  for(const b of Object.values(snapshot.bots))uniqueNames.set(b.name,uniqueNames.has(b.name)?null:b.id);
  const active:Array<{w:WorkerState;parent:number|null;phase:AnonymousOfficeHelper['phase']}>=[];
  for(const w of Object.values(snapshot.workers)){
   const phase=workerStagePresence(w,now);
   if(!phase)continue;
   const parentId=w.parentBotId??(w.parentBotName?uniqueNames.get(w.parentBotName):null);
   const parent=parentId?parentIndexes.get(parentId):null;
   if(parent===undefined||(parent===null&&w.liveness!=='Live'))continue;
   active.push({w,parent,phase});
  }
  const key=(w:WorkerState)=>JSON.stringify([w.dispatchId,w.runId]);
  active.sort((a,b)=>Number(b.phase==='working')-Number(a.phase==='working')||
   Number(this.aliases.has(key(b.w)))-Number(this.aliases.has(key(a.w)))||a.w.dispatchId.localeCompare(b.w.dispatchId));
  const seen=new Set<string>(),counts=new Map<number|null,number>(),out:AnonymousOfficeHelper[]=[];
  for(const {w,parent,phase} of active){
   const cap=parent===null?MAX_UNASSIGNED_LIVE_HELPERS:STAGE_HELPERS_PER_BOT;
   const n=counts.get(parent)??0,k=key(w);
   if(n>=cap||seen.has(k))continue;
   const visual=this.aliases.get(k)??++this.next;
   this.aliases.set(k,visual);seen.add(k);counts.set(parent,n+1);
   out.push({visual,parent,phase});
  }
  for(const k of this.aliases.keys())if(!seen.has(k))this.aliases.delete(k);
  return out.sort((a,b)=>a.visual-b.visual);
 }
}
