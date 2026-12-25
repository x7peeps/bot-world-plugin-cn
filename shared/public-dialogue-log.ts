import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {approvedDialogueText} from './approved-public-content.ts';
import {wrapActorName} from './actor-labels.ts';
import {placeBroadcastReport,type ReportBox} from './broadcast-report.ts';
import type {UiLocale} from '../src/types.ts';

export const PUBLIC_DIALOGUE_LOG_MS=60_000;
export type RegisteredPublicDialogue=Readonly<{botId:string;at:number;text:string}>;
export type PublicDialogueLog=readonly Readonly<{slot:number;at:number;text:string}>[];
export function safePublicDialogueLog(raw:unknown,slots:ReadonlyMap<number,number>,now:number):PublicDialogueLog|undefined{
 if(!Array.isArray(raw)||raw.length>3)return;
 const accepted:PublicDialogueLog[number][]=[];
 for(const row of raw){
  if(!row||typeof row!=='object'||Array.isArray(row)||!Number.isInteger(row.slot)||!Number.isSafeInteger(row.at)||row.at>now+250||now-row.at>=PUBLIC_DIALOGUE_LOG_MS)continue;
  const slot=slots.get(row.slot),text=approvedDialogueText(row.text);
  if(slot!==undefined&&text!==null)accepted.push({slot,at:row.at,text});
 }
 return accepted.length?accepted.sort((a,b)=>a.at-b.at):undefined;
}
/** Bounded live-only reading shelf, no screen partition or input controls.
 * Role labels are separate; never shorten or rewrite the actual message. */
export function paintPublicDialogueLog(ctx:CanvasRenderingContext2D,log:PublicDialogueLog,role:(slot:number)=>string,now:number,
 view:ReportBox,obstacles:readonly ReportBox[],locale:UiLocale,painted?:(box:ReportBox)=>void):boolean{
 const rows=log.filter(r=>r.at<=now&&now-r.at<PUBLIC_DIALOGUE_LOG_MS).slice(-2);
 if(!rows.length||view[2]<280||view[3]<295)return false;
 const k=Math.max(.82,Math.min(1.35,view[2]/1000)),width=Math.floor(view[2]<500?Math.min(view[2]-24,view[2]*.72):Math.min(680,view[2]*.4)),available=width-26*k;
 ctx.save();ctx.font='550 '+Math.round(13*k)+'px system-ui,sans-serif';
 while(rows.length){
  let content=rows.map(row=>({name:role(row.slot),lines:row.text.split(/\r?\n/).flatMap(line=>wrapActorName(line,available,s=>ctx.measureText(s).width))}));
  let pageLabel='';
  if(content.length>1&&content.reduce((sum,row)=>sum+row.lines.length+1,0)>8){rows.shift();continue;}
  if(content.length===1&&content[0].lines.length>6){
   const all=content[0].lines,parts:readonly string[][]=Array.from({length:Math.ceil(all.length/6)},(_,i)=>all.slice(i*6,i*6+6));
   const page=Math.floor(Math.max(0,now-rows[0].at)/6500)%parts.length;
   content=[{name:content[0].name,lines:parts[page]}];pageLabel=' · '+(page+1)+'/'+parts.length;
  }
  const num=content.reduce((sum,row)=>sum+row.lines.length+1,0);
  const box=placeBroadcastReport(view,num,obstacles,true);
  if(!box){rows.shift();continue;}
  const [x,y,w,h]=box,inset=13*k;
  ctx.fillStyle='#211c2deF';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#caa976';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.font='700 '+Math.round(15*k)+'px system-ui,sans-serif';ctx.fillStyle='#fff3d8';ctx.fillText(LIVE_CONTENT_COPY[locale].dialogueLogTitle+pageLabel,x+inset,y+20*k);
  ctx.fillStyle='#68576d';ctx.fillRect(x+inset,y+32*k,w-2*inset,1);
  let lineY=y+48*k;
  for(const row of content){
   ctx.font='650 '+Math.round(11*k)+'px system-ui,sans-serif';ctx.fillStyle='#e3c593';ctx.fillText(row.name,x+inset,lineY,w-2*inset);lineY+=19*k;
   ctx.font='550 '+Math.round(13*k)+'px system-ui,sans-serif';ctx.fillStyle='#fff4e6';
   for(const line of row.lines){ctx.fillText(line,x+inset,lineY);lineY+=19*k;}
  }
  ctx.restore();painted?.(box);return true;
 }
 ctx.restore();return false;
}
