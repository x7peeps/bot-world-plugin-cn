import {publicDialogueDuration,readPublicDialogue,type PublicDialogue} from './approved-public-content.ts';
import {broadcastReportDuration,readBroadcastReport,type BroadcastReport} from './broadcast-report.ts';

export const PREVIEW_W=24,PREVIEW_H=16,PREVIEW_PIXEL_COUNT=PREVIEW_W*PREVIEW_H;
export const DELIVERY_PREVIEW_MS=5000;
export type PreviewKind='image'|'report'|'audio'|'video'|'text'|'file';
export type PreviewVisual=Readonly<{kind:PreviewKind;startsAt:number;until:number;pixels?:string;report?:BroadcastReport;dialogue?:PublicDialogue}>;
export type DeliveryPreview=PreviewVisual&Readonly<{botId:string;publicCue:boolean}>;
export type PublicDeliveryPreview=PreviewVisual&Readonly<{slot:number}>;

const kinds=new Set<unknown>(['image','report','audio','video','text','file'] satisfies PreviewKind[]);
export function previewObject(v:unknown):Record<string,unknown>|null{
 return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
}
export function previewKind(v:unknown):v is PreviewKind{return kinds.has(v);}
export function previewPixels(v:unknown):v is string{
 return typeof v==='string'&&v.length===PREVIEW_PIXEL_COUNT&&!/[^0-9a-f]/u.test(v);
}
export function readPreviewVisual(v:unknown,now:number):PreviewVisual|null{
 const r=previewObject(v);
 if(!r||!previewKind(r.kind)||typeof r.startsAt!=='number'||!Number.isSafeInteger(r.startsAt)||
    typeof r.until!=='number'||!Number.isSafeInteger(r.until)||r.startsAt<0||r.startsAt>now||
    r.until<=now)return null;
 const report=r.kind==='report'?readBroadcastReport(r.report):null;
 const dialogue=r.kind==='text'?readPublicDialogue(r.dialogue):null;
 const duration=dialogue?publicDialogueDuration(dialogue):report?broadcastReportDuration(report):DELIVERY_PREVIEW_MS;
 if(r.until!==r.startsAt+duration)return null;
 return {kind:r.kind,startsAt:r.startsAt,until:r.until,...(report?{report}:{}),...(dialogue?{dialogue}:{}),...(previewPixels(r.pixels)?{pixels:r.pixels}:{})};
}
export function deliveryPreviewEffect(v:PreviewVisual,now:number,reduced:boolean){
 if(now<v.startsAt||now>=v.until)return null;
 if(reduced)return {rise:0,alpha:1};
 const p=(now-v.startsAt)/(v.until-v.startsAt);
 return {rise:18*p,alpha:Math.min(1,.35+p*14,Math.max(0,(1-p)/.42))};
}

type Box=readonly [number,number,number,number];
/** A compact upward card may clear its own monitor but may not move to a neighboring bot. */
export function placeDeliveryPreview(
 head:Box,viewport:Box,obstacles:readonly Box[],zoom:number,rise:number,
):Box|null{
 const [x,y,w,h]=head,[vx,vy,vw,vh]=viewport,cx=x+w*.5;
 if(cx<vx||cx>=vx+vw||y+h*.25<=vy||y>=vy+vh)return null;
 const overlaps=([ax,ay,aw,ah]:Box,[bx,by,bw,bh]:Box)=>ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;
 for(const [nw,nh] of [[58,44],[52,37]]){
  const cw=nw*zoom,ch=nh*zoom;
  if(cw>vw-6)continue;
  for(const d of [4,10,16,22,28,36,44,55]){
   const top=y-ch-d*zoom-rise;
   if(top<vy+3)break;
   for(const side of [0,-1,1]){
    const left=Math.max(vx+3,Math.min(vx+vw-cw-3,cx-cw*.5+side*Math.min(10,w*.18)));
    const box:Box=[left,top,cw,ch];
    if(!obstacles.some(r=>overlaps(r,box)))return box;
   }
  }
 }
 return null;
}
