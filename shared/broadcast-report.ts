import {isSafeLiveDisplayText} from './live-reply-policy.ts';

export type ReportCategory='news'|'analysis'|'report';
import {approvedPublicText} from './approved-public-content.ts';
export type BroadcastReport=Readonly<{category:ReportCategory;title:string;lines:readonly string[];original?:true}>;
export type ReportBox=readonly [number,number,number,number];
const unusual=/(?:[\\\/]|[\p{Cf}\p{Co}]|\b[A-Fa-f0-9]{12,}\b)/u;
function safeLine(v:unknown,max:number):v is string{
 return isSafeLiveDisplayText(v,max)&&v===v.trim()&&!unusual.test(v.normalize('NFKC'));
}
/** A conservative format check in addition to, never instead of, the registry's explicit approval. */
export function readBroadcastReport(raw:unknown):BroadcastReport|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 const original=r.original===true;
 const valid=(v:unknown,max:number)=>original?approvedPublicText(v,max)!==null:safeLine(v,max);
 if(r.category!=='news'&&r.category!=='analysis'&&r.category!=='report'||!valid(r.title,36)||
    !Array.isArray(r.lines)||r.lines.length<1||r.lines.length>3||!r.lines.every(line=>valid(line,original?96:44)))return null;
 return {category:r.category,title:r.title as string,lines:r.lines.slice(),...(original?{original:true as const}:{})};
}
export function broadcastReportDuration(report:BroadcastReport):number{
 const characters=Array.from(report.title+report.lines.join('')).length;
 return (report.original?Math.max(12,Math.min(30,8+Math.ceil(characters/12))):Math.max(8,Math.min(15,6+Math.ceil(characters/18))))*1000;
}
export function reportBoxClear(a:ReportBox,obstacles:readonly ReportBox[]):boolean{
 const [x,y,w,h]=a;
 return !obstacles.some(([bx,by,bw,bh])=>x<bx+bw+7&&x+w+7>bx&&y<by+bh+6&&y+h+6>by);
}
/** Yield to the scene. Never put the report in the label/header or subtitle strip. */
export function placeBroadcastReport(view:ReportBox,lines:number,obstacles:readonly ReportBox[],original=false):ReportBox|null{
 const [x,y,w,h]=view;
 if(w<(original?280:450)||h<295||!Number.isInteger(lines)||lines<1||lines>(original?8:3))return null;
 const width=Math.floor(original&&w<500?Math.min(w-24,w*.72):Math.min(680,w*.4));
 const ratio=Math.max(.82,Math.min(1.35,w/1000));
 const height=Math.round((55+19*lines)*ratio);
 const left=x+12,right=x+w-12,top=y+44,bottom=y+h-92;
 if(bottom-top<height||right-left<width)return null;
 for(const cy of [.51,.39,.63,.27,.75,.15,.87,.06,.94]){
  for(const cx of [.76,.24,.56,.44,.83,.17]){
   const candidate:ReportBox=[
    Math.round(Math.max(left,Math.min(right-width,x+w*cx-width/2))),
    Math.round(Math.max(top,Math.min(bottom-height,top+(bottom-top)*cy-height/2))),
    width,height,
   ];
   if(reportBoxClear(candidate,obstacles))return candidate;
  }
 }
 return null;
}
