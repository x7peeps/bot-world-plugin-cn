import {OWNER_VISIT_LABEL,stacked} from './i18n-guest-scene.ts';
import type {UiLocale} from '../src/types.ts';
import type {OwnerVisit} from './owner-visit.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {ViewportTransform} from './camera.ts';
import type {Rect} from './motion.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {petalClosestFloor,petalWalkRoute,type PetalFloorObstacles} from './map-navigation.ts';
import {clipPetalFurniture} from './petal-depth.ts';

type Ctx=CanvasRenderingContext2D;
type Actor={botId:string|null;isWorker:boolean;footX:number;footY:number};
type Journey={route:readonly OfficePoint[];distance:number};
export type VisitPose={point:OfficePoint;target:OfficePoint;phase:'out'|'talk'|'back';alpha:number;tick:number;reduced:boolean};
const WALK=2600,LIFE=12000;
export {OWNER_VISIT_LABEL};

const distance=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
function trip(target:OfficePoint,floor:PetalFloorObstacles):Journey|null{
  // Start on the aisle immediately in front of the owner's desk. Stand beside
  // the recipient, never on their desk or exactly on top of their feet.
  const start=petalClosestFloor([692,190],floor);
  const [x,y]=target;
  const side=x>1110?-1:1;
  for(const dx of [48*side,-48*side,68*side,-68*side]){
    const end=petalClosestFloor([x+dx,y+12],floor);
    if(distance(end,target)>115||Math.abs(end[0]-x)<32)continue;
    const route=petalWalkRoute(start,end,floor);
    if(!route)continue;
    return {route,distance:route.reduce((sum,p,i)=>sum+(i?distance(route[i-1],p):0),0)};
  }
  return null;
}
function sample({route,distance:total}:Journey,progress:number):OfficePoint{
  let remain=total*progress;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=distance(a,b);
    if(remain<d)return [a[0]+(b[0]-a[0])*remain/d,a[1]+(b[1]-a[1])*remain/d];
    remain-=d;
  }
  return route[route.length-1];
}

// A single visual visitor. No identifiers are kept in the cache and the
// recipient's work state, navigation, furniture and hitboxes are never changed.
export class OwnerVisitor{
  private cached:{key:string;target:OfficePoint;trip:Journey|null}|null=null;
  clear(){this.cached=null;}
  pose(v:OwnerVisit,order:readonly string[],actors:readonly Actor[],plan:PhotoOfficeFloorPlan,boards:PetalFloorObstacles,
       now:number,reduced:boolean):VisitPose|null{
    if(!Number.isInteger(v.slot)||v.slot<0||v.slot>=order.length||!Number.isSafeInteger(v.start)||!Number.isSafeInteger(v.at)||
      v.start>v.at||v.at>now||now>=v.at+LIFE)return null;
    const actor=actors.find(a=>!a.isWorker&&a.botId===order[v.slot]);
    if(!actor||!Number.isFinite(actor.footX)||!Number.isFinite(actor.footY))return null;
    const target:OfficePoint=[actor.footX,actor.footY];
    const key=JSON.stringify([v.start,v.slot,plan.placement.positions,plan.fixtures.positions,boards]);
    if(!this.cached||this.cached.key!==key||distance(this.cached.target,target)>85){
      const floor:PetalFloorObstacles=[...plan.floor,...boards.map(([l,t,r,b])=>[l-13,t,r+13,b+34] as const)];
      this.cached={key,target,trip:trip(target,floor)};
    }
    if(!this.cached.trip)return null;
    const age=now-v.start,left=v.at+LIFE-now;
    const progress=reduced?1:Math.min(1,age/WALK,left/WALK);
    return {point:sample(this.cached.trip,progress),target,phase:progress===1?'talk':age<WALK?'out':'back',
      alpha:reduced?1:Math.min(1,left/700),tick:reduced?0:age,reduced};
  }
}

export function paintOwnerVisitor(c:Ctx,vt:ViewportTransform,p:VisitPose,plan:PhotoOfficeFloorPlan,w:number,h:number){
  const [x,y]=p.point,talking=p.phase==='talk',facing=p.target[0]<x?-1:1;
  const step=talking?0:Math.sin(p.tick/85);
  const nod=talking&&!p.reduced?Math.max(0,Math.sin(p.tick/220))*2:0;
  const ink='#2e183a',gold='#ffca50',shine='#fff0ab',coat='#973358',skin='#ffdfb9';
  function box(col:string,x:number,y:number,w:number,h:number){
    c.fillStyle=col;c.fillRect(x,y,w,h);
  }
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
  clipPetalFurniture(c,vt,x,y,w,h,plan.masks);
  c.translate(Math.round(vt.originX+x*vt.scale),Math.round(vt.originY+y*vt.scale));
  c.scale(facing*vt.scale,vt.scale);c.globalAlpha*=p.alpha;
  box('rgba(29,16,29,.4)',-12,-2,24,4);
  for(const dir of [-1,1])box(ink,dir*5-3,-4-Math.max(0,Math.round(step*dir*3)),6,5);
  c.translate(0,-Math.round(Math.abs(step)*2));
  box(ink,-10,-16,20,13);box(coat,-8,-15,16,10);box(gold,-8,-7,16,2);
  box(shine,-2,-13,4,6);box(ink,-3,-13,6,3);
  box(ink,7,-14,6,7);box(skin,8,-13,4,4);
  c.translate(0,Math.round(nod));
  box(ink,-11,-26,22,13);box(ink,-8,-28,16,17);box(skin,-8,-24,17,10);
  box('#6d3b59',-9,-26,16,4);box('#6d3b59',-10,-23,4,5);
  box(ink,-3,-21,2,nod>1.5?1:3);box(ink,5,-21,2,nod>1.5?1:3);
  box('#df8176',-5,-17,3,1);box(coat,1,-16,3,1);
  box(ink,-11,-32,22,7);box(gold,-10,-31,20,5);
  for(const dx of [-9,-1,7]){
    box(ink,dx-1,-35,5,5);box(gold,dx,-34,3,5);box(shine,dx,-34,2,2);
  }
  box('#59f0ed',-1,-30,3,3);
  // A listening beat alternates with three fixed dots, never conversation text.
  if(talking){
    box(ink,11,-34,18,12);box(shine,12,-33,16,10);box(shine,13,-23,4,3);
    for(let i=0;i<3;i++)box(ink,15+i*4,-29-(!p.reduced&&Math.floor(p.tick/240)%4===i?2:0),2,2);
  }
  c.restore();
}

export function visitLabelArea(cx:number,foot:number,scale:number,w:number,h:number,view:Rect,blocked:readonly Rect[]):Rect|null{
  const [vx,vy,vw,vh]=view;
  for(const y of [foot-39*scale-h,foot+4,foot-44*scale-2*h,foot+h+7,foot-50*scale-3*h]){
    for(const bias of [0,.35,-.35,.65,-.65]){
      const x=Math.round(cx-w/2+bias*w);
      if(x<vx+2||x+w>vx+vw-2||y<vy+2||y+h>vy+vh-2)continue;
      if(!blocked.some(([l,t,r,b])=>l<x+w+1&&l+r>x-1&&t<y+h+1&&t+b>y-1))return [x,Math.round(y),w,h];
    }
  }
  return null;
}
export function paintVisitLabel(c:Ctx,vt:ViewportTransform,p:VisitPose,locale:UiLocale,view:Rect,blocked:Rect[]){
  const [x,y]=p.point,s=vt.scale,cx=vt.originX+x*s,foot=vt.originY+y*s;
  const size=Math.max(10,Math.min(15,Math.round(12*s))),text=OWNER_VISIT_LABEL[locale];
  c.save();c.font='700 '+size+'px system-ui,sans-serif';
  let lines=[text],lineHeight=size+1;
  let area=visitLabelArea(cx,foot,s,Math.ceil(c.measureText(text).width)+14,size+7,view,blocked);
  if(!area){
    // In narrow aisles use the gap between two monitors, without truncating
    // the owner label or pushing the neighbouring bot's work status aside.
    lines=stacked[locale];lineHeight=Math.max(10,Math.min(13,size));
    c.font='700 '+(lineHeight-1)+'px system-ui,sans-serif';
    const short=Math.ceil(Math.max(...lines.map(line=>c.measureText(line).width)))+6;
    area=visitLabelArea(cx,foot,s,short,2*lineHeight+5,view,blocked);
  }
  if(area){
    const [left,top,w,h]=area;
    c.globalAlpha*=p.alpha;c.fillStyle='#5c2440';c.strokeStyle='#ffd366';c.lineWidth=1;
    c.beginPath();c.roundRect(left,top,w,h,5);c.fill();c.stroke();
    c.fillStyle='#fff0bc';c.textBaseline='middle';c.textAlign='center';
    lines.forEach((line,index)=>c.fillText(line,left+w/2,top+h/2+(index-(lines.length-1)/2)*lineHeight));
    blocked.push(area);
  }
  blocked.push([cx-30*s,foot-36*s,60*s,38*s]);
  c.restore();
}
