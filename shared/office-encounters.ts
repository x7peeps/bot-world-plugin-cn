import { OFFICE_ACTIVITIES } from './i18n-office-activities.ts';
import type { UiLocale } from '../src/types.ts';
import type { OfficePoint } from './assets-catalog.ts';
import type { PetalFacility } from './petal-recreation.ts';

export type Visitor = { id:string; at:OfficePoint; activity:PetalFacility|'walk' };
type Topic = Exclude<Visitor['activity'],'stretch'>;
export type EncounterKey = { topic:Topic; index:number; turn:0|1 };
export function encounterText(locale:UiLocale, key:EncounterKey) {
  return OFFICE_ACTIVITIES[locale].encounters[key.topic][key.index][key.turn];
}

function topic(a:Visitor,b:Visitor):Topic|undefined {
  const dx=a.at[0]-b.at[0], dy=a.at[1]-b.at[1];
  const d=Math.hypot(dx,dy);
  if (a.activity==='walk' || b.activity==='walk')
    return a.activity===b.activity && d<=84 ? 'walk' : undefined;
  if (d>121) return;
  const x=a.activity==='stretch'?'yoga':a.activity, y=b.activity==='stretch'?'yoga':b.activity;
  if (x===y) return x;
  if ([x,y].every(k=>k==='yoga'||k==='cycle'||k==='dumbbell')) {
    return x==='cycle'||y==='cycle'?'cycle':'dumbbell';
  }
}

export class OfficeEncounters {
  private near = new Set<string>();
  private nextAt = 0;
  private cooldown = new Map<string,number>();
  private indices = new Map<Topic,number>();
  private reply?:{a:string;b:string;at:number;topic:Topic;index:number};

  constructor(private readonly random:()=>number = Math.random) {}

  cancel() { this.reply=undefined; }
  reset() {
    this.cancel();
    this.near.clear();
    this.cooldown.clear();
    this.indices.clear();
    this.nextAt=0;
  }

  step(now:number, actors:Visitor[], locale:UiLocale) {
    for (const [id,t] of this.cooldown) if (now>=t) this.cooldown.delete(id);
    const reply=this.reply;
    if (reply) {
      const a=actors.find(v=>v.id===reply.a), b=actors.find(v=>v.id===reply.b);
      if (!a || !b || topic(a,b)!==reply.topic) this.cancel();
      else if (now>=reply.at) {
        this.cancel();
        const key:EncounterKey={topic:reply.topic,index:reply.index,turn:1};
        return {speaker:b,key,line:encounterText(locale,key),ttl:1.6};
      }
    }
    const near=new Set<string>();
    let result;
    for (let i=0;i<actors.length;i++) for(let j=i+1;j<actors.length;j++) {
      const a=actors[i],b=actors[j];
      const kind=topic(a,b);
      if (!kind) continue;
      const key=JSON.stringify([kind,...[a.id,b.id].sort()]);
      near.add(key);
      if (now<this.nextAt || this.near.has(key) || this.cooldown.has(a.id) || this.cooldown.has(b.id)) continue;
      // Roll once on contact. Remaining close must not turn a miss into a certainty.
      if (this.random() >= (kind==='walk'?.30:.68)) continue;
      const pool=OFFICE_ACTIVITIES[locale].encounters[kind];
      const idx=this.indices.get(kind)??Math.floor(this.random()*pool.length);
      this.indices.set(kind,(idx+1)%pool.length);
      const [line]=pool[idx];
      const passing=kind==='walk';
      result={speaker:a,key:{topic:kind,index:idx,turn:0 as const},line,ttl:passing?1.15:1.55};
      if (!passing) this.reply={a:a.id,b:b.id,topic:kind,at:now+1.7,index:idx};
      this.nextAt=now+(passing?5:10);
      for(const id of [a.id,b.id])this.cooldown.set(id,now+(passing?7:24));
    }
    this.near=near;
    return result;
  }
}
