import {ARTIFACT_MEDIA_WINDOW_MS,readArtifactMediaRef,type ArtifactMediaRef} from './delivery-media.ts';
import {publicDialogueDuration,readPublicDialogue,type PublicDialogue} from './approved-public-content.ts';
import {broadcastReportDuration,readBroadcastReport,type BroadcastReport} from './broadcast-report.ts';

export const PREVIEW_W=24,PREVIEW_H=16,PREVIEW_PIXEL_COUNT=PREVIEW_W*PREVIEW_H;
export const DELIVERY_PREVIEW_MS=5000;
export const DELIVERY_CARD_GROUP_MS=5000,DELIVERY_CARD_MAX=4,DELIVERY_BATCH_MAX=24;
export const ARTIFACT_THUMBNAIL_MAX_PIXELS=2304;
export type ArtifactThumbnail=Readonly<{codec:'rgb565-v1';width:number;height:number;data:string}>;
export type ArtifactCard=Readonly<{kind:PreviewKind;thumbnail?:ArtifactThumbnail;pixels?:string;media?:ArtifactMediaRef}>;
export type PreviewKind='image'|'report'|'audio'|'video'|'text'|'file';
export type PreviewVisual=Readonly<{kind:PreviewKind;startsAt:number;until:number;pixels?:string;report?:BroadcastReport;dialogue?:PublicDialogue;cards?:readonly ArtifactCard[];remaining?:number;format?:'media-v3'}>;
export type DeliveryPreview=PreviewVisual&Readonly<{botId:string;publicCue:boolean}>;
export type PublicDeliveryPreview=PreviewVisual&Readonly<{slot:number}>;
/** The authoritative worker update is an edge-trigger for the visible
 * operator, not an additional polling loop. No private cue can wake it. */
export function deliveryMediaCueChanged(previous:DeliveryPreview|null|undefined,next:DeliveryPreview|null|undefined){
 const key=(v:DeliveryPreview|null|undefined)=>v?.format==='media-v3'&&v.publicCue===true?JSON.stringify(v):null;
 return key(previous)!==key(next);
}
// The stamp identifies an already selected private scene, not a bearer or
// permission. Both private worker reads must carry the same fresh stamp.
export function sameOperatorMediaScope(a:unknown,b:unknown):boolean{
 return typeof a==='string'&&/^[a-f0-9]{64}$/u.test(a)&&a===b;
}
export function sameOperatorMediaRoster(a:readonly string[],b:readonly string[]):boolean{
 return a.length>0&&a.length===b.length&&a.every((id,i)=>id===b[i]);
}
export function approvedOperatorMediaCue(cue:DeliveryPreview|null|undefined,sourceIds:readonly string[],confirmedIds:readonly string[],
 sourceScope:unknown,confirmedScope:unknown,now:number):PublicDeliveryPreview|undefined{
 if(!sameOperatorMediaScope(sourceScope,confirmedScope)||!sameOperatorMediaRoster(sourceIds,confirmedIds)||cue?.format!=='media-v3'||cue.publicCue!==true)return undefined;
 const slot=sourceIds.indexOf(cue.botId),visual=readPreviewVisual(cue,now);
 return slot>=0&&visual?{...visual,slot}:undefined;
}


const kinds=new Set<unknown>(['image','report','audio','video','text','file'] satisfies PreviewKind[]);
export function previewObject(v:unknown):Record<string,unknown>|null{
 return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
}
export function previewKind(v:unknown):v is PreviewKind{return kinds.has(v);}
export function previewPixels(v:unknown):v is string{
 return typeof v==='string'&&v.length===PREVIEW_PIXEL_COUNT&&!/[^0-9a-f]/u.test(v);
}
/** Bounded, inert RGB565 pixels. No image decoder, EXIF, paths, external or active formats. */
export function readArtifactThumbnail(v:unknown):ArtifactThumbnail|null{
 const r=previewObject(v);
 if(!r||Object.keys(r).length!==4||r.codec!=='rgb565-v1'||typeof r.width!== 'number'||typeof r.height!=='number'||
   !Number.isSafeInteger(r.width)||!Number.isSafeInteger(r.height)||r.width<1||r.height<1||r.width>64||r.height>64||
   r.width*r.height>ARTIFACT_THUMBNAIL_MAX_PIXELS||typeof r.data!=='string')return null;
 const size=r.width*r.height*2;
 if(r.data.length!==Math.ceil(size/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/u.test(r.data))return null;
 try{const bytes=atob(r.data);if(bytes.length!==size||btoa(bytes)!==r.data)return null;}catch{return null;}
 return {codec:'rgb565-v1',width:r.width,height:r.height,data:r.data};
}
function readArtifactCard(v:unknown,wide=false):ArtifactCard|null{
 const r=previewObject(v);if(!r||!previewKind(r.kind))return null;
 const media=wide?readArtifactMediaRef(r.media,r.kind):null;
 const thumb=!wide&&(r.kind==='image'||r.kind==='video')?readArtifactThumbnail(r.thumbnail):null;
 return {kind:r.kind,...(media?{media}:{}),...(thumb?{thumbnail:thumb}:!wide&&previewPixels(r.pixels)&&(r.kind==='image'||r.kind==='video')?{pixels:r.pixels}:{})};
}
export function readPreviewVisual(v:unknown,now:number):PreviewVisual|null{
 const r=previewObject(v);
 if(!r||!previewKind(r.kind)||typeof r.startsAt!=='number'||!Number.isSafeInteger(r.startsAt)||
    typeof r.until!=='number'||!Number.isSafeInteger(r.until)||r.startsAt<0||r.startsAt>now||
    r.until<=now)return null;
 if(r.format!==undefined&&r.format!=='media-v3')return null;
 if(r.cards!==undefined){
  const wide=r.format==='media-v3';
  if(!Array.isArray(r.cards)||r.cards.length<1||r.cards.length>DELIVERY_CARD_MAX||
    typeof r.remaining!=='number'||!Number.isSafeInteger(r.remaining)||r.remaining<0||
    r.remaining+r.cards.length>DELIVERY_BATCH_MAX||
    (wide?r.until!==r.startsAt+ARTIFACT_MEDIA_WINDOW_MS:r.until!==r.startsAt+DELIVERY_CARD_GROUP_MS&&r.until!==r.startsAt+2500))return null;
  const cards=r.cards.map(c=>readArtifactCard(c,wide));
  const ids=cards.flatMap(c=>c?.media?[c.media.id]:[]);
  if(cards.some(c=>!c)||cards[0]?.kind!==r.kind||wide&&cards.some(c=>c?.kind!=='image'&&c?.kind!=='video'&&c?.kind!=='file')||
    cards.filter(c=>c?.media?.codec==='rgb565-le-frames-v1').length>1||new Set(ids).size!==ids.length)return null;
  return {kind:r.kind,startsAt:r.startsAt,until:r.until,cards:cards as ArtifactCard[],remaining:r.remaining,...(wide?{format:'media-v3' as const}:{})};
 }
 if(r.format!==undefined)return null;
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
 for(const [nw,nh] of [[64,49],[58,45],[52,41]]){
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

/** Keep the group close to its own actor and place the entire group or none.
 * Never displace the neighboring actor, signs, or a public report. */
export function placeDeliveryCards(head:Box,viewport:Box,obstacles:readonly Box[],zoom:number,rise:number,count:number):readonly Box[]|null{
 if(!Number.isSafeInteger(count)||count<1||count>DELIVERY_CARD_MAX)return null;
 if(count===1){const one=placeDeliveryPreview(head,viewport,obstacles,zoom,rise);return one?[one]:null;}
 const [x,y,w,h]=head,[vx,vy,vw,vh]=viewport,cx=x+w*.5;
 if(cx<vx||cx>=vx+vw||y+h*.25<=vy||y>=vy+vh)return null;
 const overlaps=([ax,ay,aw,ah]:Box,[bx,by,bw,bh]:Box)=>ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;
 for(const [nw,nh] of [[64,49],[58,45],[52,41]]){
  const cw=nw*zoom,ch=nh*zoom,gap=3*zoom;
  for(const cols of [Math.min(2,count),count]){
   const rows=Math.ceil(count/cols),gw=cols*cw+(cols-1)*gap,gh=rows*ch+(rows-1)*gap;
   if(gw>vw-6)continue;
   for(const d of [4,10,16,22,28,36,44,55]){
    const top=y-gh-d*zoom-rise;
    if(top<vy+3)break;
    const left=Math.max(vx+3,Math.min(vx+vw-gw-3,cx-gw*.5));
    const boxes:Box[]=Array.from({length:count},(_,i)=>[left+(i%cols)*(cw+gap),top+Math.floor(i/cols)*(ch+gap),cw,ch]);
    if(boxes.every(box=>!obstacles.some(o=>overlaps(o,box))))return boxes;
   }
  }
 }
 return null;
}
