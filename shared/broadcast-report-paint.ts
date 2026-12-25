import {wrapActorName} from './actor-labels.ts';
import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {BROADCAST_REPORT_COPY} from './i18n-broadcast-report.ts';
import {placeBroadcastReport,reportBoxClear,type BroadcastReport,type ReportBox} from './broadcast-report.ts';
import type {UiLocale} from '../src/types.ts';

/** One position per report and viewport. Crossing actors hide rather than sweep a panel across the screen. */
export class BroadcastReportPainter{
 private key:string|null=null;
 private box:ReportBox|null=null;
 clear(){this.key=null;this.box=null;}
 paintedBox(){return this.box;}
 draw(ctx:CanvasRenderingContext2D,report:BroadcastReport,startsAt:number,until:number,now:number,
   viewport:ReportBox,obstacles:readonly ReportBox[],locale:UiLocale,reduced:boolean):boolean{
  const key=startsAt+':'+viewport.join(',');
  if(this.key!==key){this.key=key;this.box=null;}
  const k=Math.max(.82,Math.min(1.35,viewport[2]/1000));
  const availableWidth=Math.floor(report.original&&viewport[2]<500?Math.min(viewport[2]-24,viewport[2]*.72):Math.min(680,viewport[2]*.4))-26*k;
  let lines=report.lines;
  if(report.original){
   ctx.save();ctx.font='550 '+Math.round(13*k)+'px system-ui,sans-serif';
   lines=report.lines.flatMap(line=>wrapActorName(line,Math.max(20,availableWidth),s=>ctx.measureText(s).width));ctx.restore();
  }
  if(lines.length>(report.original?8:3))return false;
  this.box??=placeBroadcastReport(viewport,lines.length,obstacles,report.original===true);
  if(!this.box||!reportBoxClear(this.box,obstacles)||now<startsAt||now>=until)return false;
  const [x,y,w,h]=this.box,
    words=BROADCAST_REPORT_COPY[locale],heading=words[report.category]+' · '+(report.original?LIVE_CONTENT_COPY[locale].approvedDialogue:words.approved);
  ctx.save();
  if(!reduced)ctx.globalAlpha*=Math.min(1,.4+(now-startsAt)/150,(until-now)/450);
  ctx.fillStyle='#110f1a7a';ctx.fillRect(x+2,y+3,w,h);
  ctx.fillStyle='#211c2deF';ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='#caa976';ctx.lineWidth=Math.max(1,k);ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  ctx.fillStyle='#caa976';ctx.fillRect(x+1,y+1,Math.max(2,k*2),h-2);
  ctx.beginPath();ctx.rect(x+4,y+2,w-7,h-4);ctx.clip();
  ctx.textAlign='left';ctx.textBaseline='middle';
  const inset=13*k,available=w-2*inset;
  ctx.font='650 '+Math.round(9*k)+'px system-ui,sans-serif';ctx.fillStyle='#eee0bc';
  ctx.fillText(heading,x+inset,y+12*k,available);
  ctx.font='750 '+Math.round(17*k)+'px system-ui,sans-serif';ctx.fillStyle='#fff4e6';
  ctx.fillText(report.title,x+inset,y+32*k,available);
  ctx.fillStyle='#68576d';ctx.fillRect(x+inset,y+43*k,available,Math.max(1,k*.75));
  ctx.font='550 '+Math.round(13*k)+'px system-ui,sans-serif';ctx.fillStyle='#f0eaf3';
  for(const [i,line] of lines.entries()){
   ctx.fillText(line,x+inset,y+(54+19*i)*k,available);
  }
  ctx.restore();
  return true;
 }
}
