import {fitnessEquipment} from './facility-seats.ts';
import type { OfficeInteractions, OfficePoint as Point } from './assets-catalog.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';

// Bring equipment to the seated pet instead of lengthening its legs to the floor.
export const bikeCrank: Point = [-5,-6];
export const bikeGrips: readonly Point[] = [[15,-36],[11,-31]];
export const bikeSaddle: Point = [-10,-20];
export const crankRadius = 4.5;
export const cadence = 5.0;
const add = ([x,y]:Point,[dx,dy]:Point):Point=>[x+dx,y+dy];

export function pedalAt(t:number, side:number): Point {
  const a = cadence*t + Math.PI*side;
  return add(bikeCrank,[crankRadius*Math.cos(a),crankRadius*Math.sin(a)]);
}

type Limb = readonly [Point,Point,Point];
type Pose = { hip:Point; neck:Point; turn:number; arms:Limb[]; legs:Limb[]; equipment:'bike'|'mat'|'weights' };

export function fitnessPhase(kind:OfficeBreakVisual['kind'],time:number,slot:number,reduced:boolean){
  return reduced?0:time+((kind==='cycle'||kind==='dumbbell'||kind==='yoga'||kind==='stretch') ? .47*slot : 0);
}
export function fitnessPose(a:OfficeBreakVisual,g:OfficeInteractions,reduced:boolean):Pose|undefined {
  if(a.phase!=='action'||(a.manual&&(a.cargoProgress??0)<1))return;
  const t = fitnessPhase(a.kind,a.time,a.slot??0,reduced);
  const arms:Limb[]=[],legs:Limb[]=[];
  if(a.kind==='cycle'){
    const base=fitnessEquipment('cycle',g,a.slot??0);
    if(!base)return;
    const hip=add(base,bikeSaddle);
    const turn=.15+.056*Math.sin(2*cadence*t);
    const neck=add(hip,[24*Math.sin(turn),-24*Math.cos(turn)]);
    for(const side of [0,1]){
      const grip=add(base,bikeGrips[side]);
      const shoe=add(base,add(pedalAt(t,side),[-1,-3]));
      const shoulder=add(hip,[side?9:13,-17+Math.sin(2*cadence*t)]);
      arms.push([shoulder,add(shoulder,[5,5]),grip]);
      // Compact folded legs. The knee lifts as its pedal crosses the top.
      const lift=(shoe[1]-hip[1]-11)/crankRadius;
      legs.push([hip,add(hip,[7-lift,3+3*lift]),shoe]);
    }
    return {hip,neck,turn,arms,legs,equipment:'bike'};
  }
  const mat=a.kind==='stretch'||a.kind==='yoga';
  if(!mat && a.kind!=='dumbbell') return;
  const flex=mat?(a.kind==='stretch'?1:-1)*(reduced?.85:Math.sin(t*1.55)):0;
  const turn=mat?.32*flex:.04*Math.sin(3*t);
  const hip=add(a.position,[0,-8]);
  const neck=add(hip,[24*Math.sin(turn),-24*Math.cos(turn)]);
  for(const sign of [-1,1]){
    const shoulder=add(hip,[sign*11+16*Math.sin(turn),-16+sign*4*flex]);
    legs.push([add(hip,[sign*6,-2]),add(hip,[sign*9,2]),add(a.position,[sign*(mat?12:8),-3])]);
    if(mat){
      // Roll the shoulders into a side stretch with short, bent paws.
      const reach=-sign*flex;
      arms.push([shoulder,add(shoulder,[sign*7,-4*reach]),
        add(shoulder,[sign*(11-6*reach*reach),-12*reach])]);
    }else{
      const angle=(reduced?1:Math.sin(t*4.2))*sign*1.24;
      const elbow=add(shoulder,[sign*5,4]);
      arms.push([shoulder,elbow,add(elbow,[sign*(3+5*Math.cos(angle)),8*Math.sin(angle)])]);
    }
  }
  return {hip,neck,turn,arms,legs,equipment:mat?'mat':'weights'};
}

const coats: Record<string,string> = {
  ddochi:'#81d5bf',security:'#555883',iac:'#bd8ec6',cloud_ops:'#91c5e9',
  cost:'#48ad88',internal_tools:'#be6525',personal_assist:'#4fb3ad',cve:'#b74b68',
  doc_review:'#883252',bot_world:'#d2a6d6',owner:'#263957',
};

// Some idle art includes an inseparable hand gripping a tool. Match each
// animal's own belly colours and width below the chin so the new paw isn't
// superimposed on an extra hand or a second tool.
const bibs: Record<string,[number,string]> = {
  ddochi:[15,'#c8f0d4'], security:[15,'#ffe1a9'], iac:[14,'#e9ace5'],
  cloud_ops:[14,'#def9ff'], cost:[15,'#c8e698'], internal_tools:[14,'#ffd18b'],
  personal_assist:[15,'#ffad8e'], cve:[15,'#ee8c98'], doc_review:[13,'#ffedbc'],
  bot_world:[14,'#efd4ec'],
};

export function maskIdleGrip(c:CanvasRenderingContext2D,character:string) {
  const bib=bibs[character];
  if(!bib)return;
  const [w,fill]=bib;
  c.beginPath();c.roundRect(-w,-25,w*2,26,11);
  c.fillStyle=coats[character];c.fill();
  c.strokeStyle='#372532';c.lineWidth=1.25;c.stroke();
  c.beginPath();c.ellipse(0,-10,w*.63,9,0,0,Math.PI*2);
  c.fillStyle=fill;c.fill();
  c.beginPath();
  c.roundRect(character==='cve'?-14:-25,-52,character==='cve'?28:50,character==='cve'?32:34,[0,0,9,9]);
  c.clip();
}

// The supplied body is the actual standing sprite at its desk scale. Rotate
// around the pelvis and replace only the fixed feet and foreground grip.
export function paintFitness(c:CanvasRenderingContext2D,pose:Pose,character:string,body:()=>void,outline?:string){
  const {arms,legs,hip,equipment}=pose;
  const ink='#292232',coat=coats[character]??'#666f8d';
  const line=(points:readonly Point[],color:string,w:number)=>{
    c.beginPath(); c.strokeStyle=color;c.lineWidth=w;
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
  };
  function limb(points:readonly Point[],color:string,w:number){
    if(outline)line(points,outline,w+3);
    line(points,ink,w+2);line(points,color,w);
  }
  c.save();c.lineCap='round';c.lineJoin='round';
  legs.forEach((leg,i)=>{
    const shoe=leg[2];
    const dir=equipment==='bike'||i?1:-1;
    limb(leg,coat,5);
    limb([add(shoe,[-dir*2,0]),add(shoe,[dir*3,0])],'#ffcc88',4);
    if(equipment==='bike')line([add(shoe,[-4,3]),add(shoe,[6,3])],ink,2.6);
  });
  c.save();c.translate(...hip);c.rotate(pose.turn);body();c.restore();
  arms.forEach(arm=>{
    const hand=arm[2];
    limb(arm,coat,6);
    if(equipment==='weights'){
      const [x,y]=hand;
      line([[x-6,y],[x+6,y]],ink,4);line([[x-6,y],[x+6,y]],'#e7c594',2);
      for(const dx of [-6,6]){
        limb([[x+dx,y-3],[x+dx,y+3]],'#475369',4);
        line([[x+dx-1,y-3],[x+dx-1,y]],'#c8d5df',1.5);
      }
    }
    limb([hand,add(hand,[.1,0])],character==='owner'?'#ffe1b5':coat,6);
  });
  c.restore();
}
