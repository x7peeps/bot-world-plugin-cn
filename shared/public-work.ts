import type {BotActivityStatus,UiLocale} from '../src/types.ts';
import {PUBLIC_WORK_COPY} from './i18n-public-work.ts';
type Status=BotActivityStatus['kind'];
export type PublicWork={status:Status;phase?:'writing'|'checking'|'review';progressPct?:number;speechKey?:Status};
// Only explicit structured values on the selected working agent are eligible.
export function workDetails(raw:Record<string,unknown>){
 const {phase,progressPct}=raw;
 const out:Pick<PublicWork,'phase'|'progressPct'>={};
 if(phase==='writing'||phase==='checking'||phase==='review')out.phase=phase;
 if(typeof progressPct==='number'&&Number.isInteger(progressPct)&&progressPct>=0&&progressPct<=100)out.progressPct=progressPct;
 return out;
}
export function readPublicWork(status:Status,raw:Record<string,unknown>):PublicWork{
 const out:PublicWork={status};
 if(raw.speechKey===status)out.speechKey=status;
 if(status==='Working')Object.assign(out,workDetails(raw));
 return out;
}
export function workLabel(work:PublicWork,locale:UiLocale){
 return PUBLIC_WORK_COPY[locale][work.phase??work.status]+(work.progressPct===undefined?'':' '+work.progressPct+'%');
}
export class PublicLines{
 private nextSlot=0;
 private previous:readonly PublicWork[]=[];
 private active=new Map<number,number>();
 private last=new Map<number,number>();
 update(rows:readonly PublicWork[],now:number){
  if(!rows.length){this.last.clear();this.active.clear();this.nextSlot=0;}
  for(const i of this.active.keys())if(!rows[i]?.speechKey||rows[i].speechKey!==this.previous[i]?.speechKey)this.active.delete(i);
  this.read(now);
  const offer=(i:number)=>{
   if(this.active.size>=2||!rows[i].speechKey||now-(this.last.get(i)??-Infinity)<12000)return;
   this.last.set(i,now);this.active.set(i,now+3400);
  };
  rows.forEach((row,i)=>{if(this.previous[i]&&row.status!==this.previous[i].status)offer(i);});
  const first=!this.previous.length;
  this.previous=rows;
  if(first)this.pulse(now,false);
 }
 pulse(now:number,includeIdle=true){
  if(this.read(now).length)return;
  const rows=this.previous;
  for(let k=0;k<rows.length;k++){
   const i=(this.nextSlot+k)%rows.length;
   const row=rows[i];
   if(!row.speechKey||row.status!=='Working'&&(!includeIdle||row.status!=='Idle')||
     now-(this.last.get(i)??-Infinity)<12000)continue;
   this.last.set(i,now);this.active.set(i,now+3400);this.nextSlot=(i+1)%rows.length;
   break;
  }
 }
 read(now:number){
  for(const [i,end] of this.active)if(end<=now)this.active.delete(i);
  return [...this.active.keys()];
 }
}
