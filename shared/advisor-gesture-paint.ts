import type {OfficePoint} from './assets-catalog.ts';
import type {AdvisorGestureFrame,AdvisorMotion,AdvisorPublicVisual} from './advisor-gesture-policy.ts';

type Visual=AdvisorPublicVisual|AdvisorGestureFrame['privateVisual'];
export type AdvisorRect=Readonly<{x:number;y:number;w:number;h:number}>;
export type AdvisorPose=Readonly<{motion:AdvisorMotion;phase:'look'|'write'|'ponder'|'return'|'stretch'|'nod'|'wave'|'raise'|'up';
  head:number;hands:number;facing:'normal'|'board'|'desk'|'owner';iconOffset:number}>;

const ART={
 'look-board':['11111111','10000001','10100101','10101101','10111101','11111111','00011000'],
 note:['01111110','01000110','01101010','01010010','01100010','01000010','01111110'],
 think:['00011100','00100010','00000110','00001100','00001000','00000000','00001000'],
 'return-desk':['00100000','01100000','11111110','01100110','00100110','00000110','00011110'],
 stretch:['10000001','11000011','01100110','00111100','00011000','00011000','00111100'],
 thanks:['00110110','01111111','00111110','00011100','00001000','00000000','00000000'],
 wave:['00010000','01011000','01111110','00111110','00111110','00011100','00000000'],
 'look-up':['00011000','00111100','01111110','00011000','00011000','00011000','00000000'],
 'raise-card':['01111110','01000010','01111010','01000010','01011010','01111110','00011000'],
 celebrate:['00010000','00010010','11111100','01111100','00111000','01101100','01000100'],
} as const satisfies Record<AdvisorMotion,readonly string[]>;

const inside=(a:AdvisorRect,b:AdvisorRect)=>a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h;
const intersects=(a:AdvisorRect,b:AdvisorRect)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const finite=(r:AdvisorRect)=>[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>0&&r.h>0;
const boxWidth=32,boxHeight=28;

/** Local pose hints only: never mutate feet, seating, routing or work state.
 * An eventual host can use board/desk facing and actor poses, but actual
 * movement needs a verified route between real map anchors first. */
export function advisorPose(visual:Visual,now:number):AdvisorPose|null{
 if(!Number.isFinite(now)||now<visual.startsAt||now>=visual.endsAt)return null;
 const motion=visual.motion;
 const t=(now-visual.startsAt)/(visual.endsAt-visual.startsAt);
 const move=visual.reducedMotion?0:Math.sin(Math.PI*t);
 const nod=visual.reducedMotion?0:Math.sin(Math.PI*Math.min(1,t*2))*2;
 const wave=visual.reducedMotion?0:Math.sin(t*5*Math.PI)*move*3;
 const iconOffset=visual.reducedMotion?0:Math.round(move*3);
 switch(motion){
 case 'look-board':return {motion,phase:'look',head:-move,hands:0,facing:'board',iconOffset};
 case 'note':return {motion,phase:'write',head:move,hands:wave,facing:'desk',iconOffset};
 case 'think':return {motion,phase:'ponder',head:-move,hands:0,facing:'desk',iconOffset};
 case 'return-desk':return {motion,phase:'return',head:0,hands:0,facing:'desk',iconOffset};
 case 'stretch':return {motion,phase:'stretch',head:-move,hands:-move*3,facing:'normal',iconOffset};
 case 'thanks':return {motion,phase:visual.reducedMotion||t<.44?'nod':'wave',head:nod,hands:t<.44?0:wave,facing:'normal',iconOffset};
 case 'wave':return {motion,phase:'wave',head:0,hands:wave,facing:'normal',iconOffset};
 case 'look-up':return {motion,phase:'up',head:-move*3,hands:0,facing:'normal',iconOffset};
 case 'raise-card':return {motion,phase:'raise',head:-move,hands:-move*3,facing:'owner',iconOffset};
 case 'celebrate':return {motion,phase:'raise',head:0,hands:-move*3,facing:'normal',iconOffset};
 }
}

/** This small anonymous ornament accepts a caller-supplied safe area and
 * protected overlay boxes. If they consume the space, draw nothing. It never
 * prints text and therefore does not expose a private reminder to capture. */
export function advisorBadgePlacement(foot:OfficePoint,offset:number,viewport:AdvisorRect,reserved:readonly AdvisorRect[]):AdvisorRect|null{
 if(!Array.isArray(foot)||!foot.every(Number.isFinite)||!Number.isFinite(offset)||!finite(viewport)||
    !Array.isArray(reserved)||reserved.length>12||reserved.some(r=>!r||!finite(r)))return null;
 const y=Math.round(foot[1]-94-Math.max(0,Math.min(offset,3)));
 for(const x of [foot[0]-16,foot[0]+24,foot[0]-56]){
  const rect={x:Math.round(x),y,w:boxWidth,h:boxHeight};
  if(inside(rect,viewport)&&!reserved.some(r=>intersects(rect,r)))return rect;
 }
 return null;
}
export function paintAdvisorGesture(ctx:CanvasRenderingContext2D,visual:Visual,foot:OfficePoint,now:number,
  viewport:AdvisorRect,reserved:readonly AdvisorRect[]):boolean{
 const pose=advisorPose(visual,now);
 if(!pose)return false;
 const place=advisorBadgePlacement(foot,pose.iconOffset,viewport,reserved);
 if(!place)return false;
 const art=ART[pose.phase==='wave'&&visual.motion==='thanks'?'wave':visual.motion];
 ctx.save();ctx.translate(place.x,place.y);
 ctx.globalAlpha*=visual.reducedMotion?1:Math.min(1,.3+(now-visual.startsAt)/200,(visual.endsAt-now)/480);
 ctx.fillStyle='#183832';ctx.fillRect(0,0,boxWidth,boxHeight);
 ctx.fillStyle='#74c6b3';ctx.fillRect(1,1,boxWidth-2,1);
 ctx.fillStyle=visual.motion==='celebrate'?'#ffe086':'#c3f1c8';
 art.forEach((line,y)=>[...line].forEach((bit,x)=>{if(bit==='1')ctx.fillRect(8+x*2,6+y*2,2,2);}));
 ctx.restore();return true;
}
