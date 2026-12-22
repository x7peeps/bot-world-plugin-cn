import type { OfficeInteractions, OfficePoint as Point } from './assets-catalog.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';

export const bikeCrank: Point = [-3, 2];
export const bikeGrips: readonly Point[] = [[23,-38],[17,-33]];
export const bikeSaddle: Point = [-15,-35];
export const cadence = 5.0;
const add = ([x,y]:Point,[dx,dy]:Point):Point=>[x+dx,y+dy];

export function pedalAt(t:number, side:number): Point {
  const a = cadence*t + Math.PI*side;
  return add(bikeCrank,[8*Math.cos(a),8*Math.sin(a)]);
}

// Solve the two equal-length links from the hip to the shoe, bending forward.
function knee([x,y]:Point,[u,v]:Point):Point {
  const d = Math.hypot(u-x,v-y);
  const bend = Math.sqrt(Math.max(0,25*25-d*d/4))/d;
  return [(x+u)/2+(v-y)*bend,(y+v)/2-(u-x)*bend];
}

type Limb = readonly [Point, Point, Point];
type Pose = { hip:Point; neck:Point; turn:number; arms:Limb[]; legs:Limb[]; equipment:'bike'|'mat'|'weights' };

export function fitnessPose(a:OfficeBreakVisual,g:OfficeInteractions,reduced:boolean):Pose|undefined {
  if(a.phase!=='action'||(a.manual&&(a.cargoProgress??0)<1))return;
  const t = reduced ? 0 : a.time;
  const arms:Limb[]=[],legs:Limb[]=[];
  if(a.kind==='cycle'){
    const base=g.spots.cycle.prop;
    const hip=add(base,bikeSaddle);
    const pulse=Math.sin(2*cadence*t);
    const neck=add(hip,[10+1.5*pulse,-17+1.8*pulse]);
    for(const side of [0,1]){
      const grip=add(base,bikeGrips[side]);
      const pedal=add(base,pedalAt(t,side));
      const shoe=add(pedal,[-1,-3]);
      const shoulder=add(neck,[side?-3:4,3]);
      arms.push([shoulder,[(shoulder[0]+grip[0])/2-2,grip[1]+4],grip]);
      legs.push([hip,knee(hip,shoe),shoe]);
    }
    return {hip,neck,turn:.19+pulse*.05,arms,legs,equipment:'bike'};
  }
  if(a.kind==='stretch'||a.kind==='yoga'){
    const flex=(a.kind==='stretch'?1:-1)*(reduced?.85:Math.sin(t*1.55));
    const hip=add(a.position,[0,-19]);
    const neck=add(hip,[12*flex,-19+5*flex*flex]);
    for(const sign of [-1,1]){
      const bend=Math.max(0,sign*flex);
      legs.push([hip,add(hip,[sign*(14+7*bend),9-6*bend]),add(a.position,[sign*26,0])]);
      const reach=Math.max(0,-sign*flex);
      arms.push([add(neck,[sign*6,4]),add(neck,[sign*21,2-20*reach+10*bend]),
        add(neck,[sign*(34-29*reach-24*bend),1-35*reach+25*bend])]);
    }
    return {hip,neck,turn:.5*flex,arms,legs,equipment:'mat'};
  }
  if(a.kind==='dumbbell'){
    const hip=add(a.position,[0,-20]);
    const neck=add(hip,[0,-18+Math.sin(6*t)]);
    for(const sign of [-1,1]){
      const angle=(reduced?1:Math.sin(t*4.2))*sign*1.32;
      const elbow=add(neck,[sign*13,13]);
      arms.push([add(neck,[sign*6,3]),elbow,add(elbow,[sign*(5+10*Math.cos(angle)),14*Math.sin(angle)])]);
      legs.push([hip,add(hip,[sign*8,9]),add(a.position,[sign*10,-2])]);
    }
    return {hip,neck,turn:.06*Math.sin(3*t),arms,legs,equipment:'weights'};
  }
}

// Shared by the owner and all pets. The original head is stamped at the
// moving neck; a tracksuit replaces the baked-in props, arms and legs.
export function paintFitness(c:CanvasRenderingContext2D,pose:Pose,owner:boolean,head:()=>void,outline?:string){
  const {arms,legs,hip,neck,equipment}=pose;
  const ink='#202333',jacket=owner?'#294878':'#42af9f';
  const line=(points:readonly Point[],color:string,w:number)=>{
    c.beginPath(); c.strokeStyle=color;c.lineWidth=w;
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  };
  function limb(points:readonly Point[],color:string,w:number){
    if(outline)line(points,outline,w+4);
    line(points,ink,w+2);line(points,color,w);
  }
  c.save();c.lineCap='round';c.lineJoin='round';
  legs.forEach((leg,i)=>{
    const shoe=leg[2];
    const dir=equipment==='bike'||i?1:-1;
    limb(leg,i?'#506381':'#34435b',6);
    limb([add(shoe,[-dir*2,0]),add(shoe,[dir*5,0])],'#f7db96',4);
    if(equipment==='bike')line([add(shoe,[-4,3]),add(shoe,[6,3])],ink,2.6);
  });
  limb([add(hip,[0,-4]),neck],jacket,15);
  line([add(hip,[0,-3]),neck],'#ffe7a9',2);
  arms.forEach((arm,i)=>{
    const hand=arm[2];
    limb(arm,i?jacket:'#37828c',5);
    if(equipment==='weights'){
      const [x,y]=hand;
      line([[x-8,y],[x+8,y]],ink,5);line([[x-8,y],[x+8,y]],'#e7c594',2);
      for(const dx of [-7,7]){
        limb([[x+dx,y-4],[x+dx,y+4]],'#475369',5);
        line([[x+dx-1,y-4],[x+dx-1,y]],'#c8d5df',1.5);
      }
    }
    limb([hand,add(hand,[.1,0])],'#ffe1b5',6);
  });
  c.translate(...neck);c.rotate(pose.turn);head();c.restore();
}
