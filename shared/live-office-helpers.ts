import {STAGE_HELPERS_PER_BOT,workerStagePresence,type WorkerState,type WorldSnapshot} from '../src/types.ts';

export const MAX_UNASSIGNED_LIVE_HELPERS=2;
export const LIVE_HELPER_KINDS=['dot','codex','claude','gemini','antigravity','orca'] as const;
export type LiveHelperKind=typeof LIVE_HELPER_KINDS[number];
export function liveHelperKind(provider:unknown,model?:unknown,native=false):LiveHelperKind|undefined{
 const p=typeof provider==='string'?provider.toLowerCase().trim():'',m=typeof model==='string'?model.toLowerCase().trim():'';
 if(p==='dot')return 'dot';
 if(p==='codex'||p==='openai'&&/^gpt-[0-9.]+-codex(?:-|$)/u.test(m))return 'codex';
 if(p==='claude'||p==='anthropic'&&/^claude-(?:sonnet|opus|haiku)(?:-|$)/u.test(m))return 'claude';
 if(p==='gemini'||p==='google'&&/^gemini-/u.test(m))return 'gemini';
 if(p==='antigravity')return 'antigravity';
 if(native||p==='orca')return 'orca';
 return undefined;
}
export function liveHelperLabel(kind:LiveHelperKind|undefined,phase:'working'|'waiting',locale:'zh-CN'|'en'|'ko'){
 const name=kind==='dot'?'Dot':kind==='codex'?'Codex':kind==='claude'?'Claude':kind==='gemini'?'Gemini':kind==='antigravity'?'AG':kind==='orca'?'Orca':locale==='zh-CN'?'助理':locale==='ko'?'보조':'Helper';
 const state=phase==='working'?(locale==='zh-CN'?'工作':locale==='ko'?'작업':'Work'):(locale==='zh-CN'?'等待':locale==='ko'?'대기':'Wait');
 return name+' · '+state;
}
export type AnonymousOfficeHelper=Readonly<{visual:number;parent:number|null;phase:'working'|'waiting';kind?:LiveHelperKind}>;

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
   const parent=parentId?parentIndexes.get(parentId)??null:null;
   if(parent===null&&w.liveness!=='Live')continue;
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
   const kind=liveHelperKind(w.provider,w.model,w.source==='native_child');
   out.push({visual,parent,phase,...(kind?{kind}:{})});
  }
  for(const k of this.aliases.keys())if(!seen.has(k))this.aliases.delete(k);
  return out.sort((a,b)=>a.visual-b.visual);
 }
}
