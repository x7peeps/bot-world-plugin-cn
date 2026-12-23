import {fixtureAt,fixtureDelta,fixtureShift,isOfficeFixtureId} from './office-fixture-placement.ts';
import {facilitySeats,fitnessEquipment} from './facility-seats.ts';
import { bikeCrank, bikeGrips, bikeSaddle, cadence, pedalAt, fitnessPhase } from './fitness-motion.ts';
import type { OfficeInteractions, OfficePoint } from './assets-catalog.ts';
import { activityProgress } from './office-break-effects.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';
import { petalFacilityLabel, PETAL_FACILITIES, type PetalFacility, type PetalSocial } from './petal-recreation.ts';
import type { UiLocale } from '../src/types.ts';

const clamp = (n:number) => Math.max(0,Math.min(1,n));
const lerp = (a:number,b:number,t:number) => a+(b-a)*t;
const smooth = (v:number) => { const t=clamp(v); return t*t*(3-2*t); };
function line(c:CanvasRenderingContext2D,points:readonly OfficePoint[],color:string,width=1) {
  c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function oval(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,fill:string) {
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function shape(c:CanvasRenderingContext2D,points:readonly OfficePoint[],fill:string) {
  c.fillStyle=fill;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function box(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string) {
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}

function spinBike(c:CanvasRenderingContext2D,[x,y]:OfficePoint,t:number,active:boolean,night:boolean) {
  const A=active?t*cadence:0;
  c.save();c.translate(x,y);
  oval(c,0,15,30,7,'#251b14a0');
  line(c,[[-26,12],[-16,7],[25,12]],'#1d2929',4);
  line(c,[[-26,11],[-17,6],[25,11]],night?'#807064':'#a6a296',1.2);
  oval(c,15,0,15,15,'#293537');
  oval(c,15,-1,12.5,12.5,'#bc8c54');
  oval(c,15,-1,10.5,10.5,'#384744');
  for(let i=0;i<5;i++){
    const a=A+i*Math.PI/2.5;
    line(c,[[15+Math.sin(a)*2,-1+Math.cos(a)*2],[15+Math.sin(a)*10,-1+Math.cos(a)*10]],'#d4ab7388',1);
  }
  line(c,[[-18,8],[-8,-17],[15,-1],[-18,8]],'#263634',5);
  line(c,[[-18,7],[-8,-17],[15,-1],[-18,7]],'#8f9d82',2.1);
  line(c,[[-8,-17],[-10,-18],bikeSaddle],'#35413b',4);
  box(c,bikeSaddle[0]-11,bikeSaddle[1],21,6,2.5,'#5a3d2b');
  line(c,[[16,-4],[23,-26],[24,-34],bikeGrips[0]],'#263936',4);
  line(c,[[21,-21],[25,-31],[24,-34],bikeGrips[0]],'#94aa91',1.6);
  box(c,11,-37,10,6,2,active?'#ecca83':'#536752');
  line(c,bikeGrips,'#1e343d',4);
  for(const side of [0,1]){
    const pedal=pedalAt(active?t:0,side);
    line(c,[bikeCrank,pedal],'#d4a665',2.5);
    line(c,[[pedal[0]-5,pedal[1]],[pedal[0]+5,pedal[1]]],'#172733',3);
  }
  c.restore();
}

function arcade(c:CanvasRenderingContext2D,[x,y]:OfficePoint,t:number,sides:number,night:boolean) {
  c.save();c.translate(x,y);
  oval(c,0,16,31,7,'#241715aa');
  shape(c,[[-28,-30],[23,-30],[28,-22],[28,13],[21,17],[-25,17],[-29,12]],'#29272b');
  shape(c,[[22,-30],[28,-22],[28,13],[21,17],[21,-26]],'#191b24');
  shape(c,[[-26,-28],[22,-28],[18,10],[-24,12]],night?'#514443':'#725541');
  shape(c,[[-25,-38],[20,-38],[24,-30],[-28,-30]],'#221c28');
  box(c,-23,-36,42,5,2,sides?'#e5bf79':'#9c784a');
  shape(c,[[-24,-28],[20,-28],[19,-8],[-21,-8]],'#e3bf82');
  box(c,-21,-26,39,16,3,sides?'#172b4f':'#232c38');
  if(sides){
    for(let i=0;i<5;i++){
      const z=((i*9+t*8)%40)-20;
      box(c,z,-15,3,2,0,i%2?'#e7a595':'#a3d5cb');
    }
    box(c,-9+Math.sin(t*5)*4,-21,5,3,0,'#8be3cf');
    if(sides>1)box(c,8+Math.sin(t*4)*4,-19,5,3,0,'#f6c382');
  }
  shape(c,[[-23,-7],[19,-7],[25,1],[-24,2]],night?'#825938':'#b4784c');
  oval(c,-14,-4,3.5,2.6,'#402324');oval(c,8,-4,3.2,2.4,'#402324');
  oval(c,-14,-6-(sides?Math.sin(t*7)*.7:0),2.3,2.3,'#e08372');
  oval(c,8,-6-(sides>1?Math.sin(t*6)*.7:0),2.2,2.2,'#91b9a2');
  box(c,-17,5,34,3,1,'#96714d');
  box(c,-14,12,8,2,0,'#d9a66a');box(c,7,12,8,2,0,'#d9a66a');
  c.restore();
}

export function paintPetalFacilities(
  c:CanvasRenderingContext2D, geometry:OfficeInteractions, active:readonly OfficeBreakVisual[],
  night:boolean,reduced:boolean,
):void {
  const at=(k:PetalFacility)=>active.filter(a=>a.kind===k&&a.phase==='action');
  const cycles=at('cycle').filter(a=>!a.manual||(a.cargoProgress??0)>=1), games=at('arcade');
  for(const [index] of facilitySeats('cycle',geometry).entries()){
    const base=fitnessEquipment('cycle',geometry,index);
    if(!base)continue;
    const rider=cycles.find(a=>(a.slot??0)===index);
    spinBike(c,base,fitnessPhase('cycle',rider?.time??0,index,reduced),!!rider,night);
  }
  for(const type of ['yoga','stretch'] as const){
    for(const [[x,y],slot] of facilitySeats(type,geometry).map((p,i)=>[p,i] as const)){
      // Each station gets its own woven pad insert inside the painted big mat.
      box(c,x-19,y-13,38,19,4,night?'#26352e':'#617168');
      c.beginPath();c.roundRect(x-18,y-12,36,16,4);c.strokeStyle=night?'#a18d54':'#c0b082';c.lineWidth=.75;c.stroke();
      for(const offset of [-11,11])line(c,[[x+offset,y-10],[x+offset,y+2]],slot?'#8c835b55':'#b69a5d55',.8);
    }
  }
  for(const [i,[x,y]] of facilitySeats('dumbbell',geometry).entries()){
    oval(c,x-12,y+1,10,3,'#201c1bcc');
    const visitor=active.find(v=>v.kind==='dumbbell'&&v.phase==='action'&&(v.slot??0)===i&&(!v.manual||(v.cargoProgress??0)>=1));
    if(!visitor){
      line(c,[[x-18,y],[x-7,y]],'#c59153',2);
      box(c,x-20,y-3,4,6,1,'#3c3c36');box(c,x-8,y-3,4,6,1,'#3c3c36');
    }
  }
  arcade(c,geometry.spots.arcade.prop,reduced?0:games[0]?.time??0,games.length,night);
}

export function paintPetalFacilityHints(c:CanvasRenderingContext2D,g:OfficeInteractions,
  locale:UiLocale,occupied?:string|readonly string[],pending?:PetalFacility):void {
  c.save();
  c.font='600 9.5px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  const positions:Record<PetalFacility,OfficePoint>={
    tea:[985,377],books:[740,280],sofa:[1119,643],yoga:[1000,302],stretch:[1098,302],dumbbell:[1199,116],cycle:[1204,311],arcade:[1186,529],
  };
  for(const k of PETAL_FACILITIES) {
    const [x,y]=g.fixtures&&isOfficeFixtureId(k)?fixtureShift(positions[k],fixtureDelta(k,fixtureAt(g.fixtures,k))):positions[k],label=petalFacilityLabel(k,locale);
    // The mats sit 98 design pixels apart. Fit translated labels without clipping them.
    const width=Math.min(c.measureText(label).width,k==='stretch'||k==='yoga'?84:140);
    const w=width+10;
    const state=k===pending?'#dfb377':(typeof occupied==='string'?k===occupied:occupied?.includes(k))&&k!=='arcade'?'#a99176':'#f1d7ac';
    box(c,x-w/2,y-7,w,14,5,'#282224e6');
    c.fillStyle=state;c.fillText(label,x,y+.2,width);
  }
  c.restore();
}

function book(c:CanvasRenderingContext2D,[x,y]:OfficePoint,open:number):void {
  oval(c,x,y+5,13,3,'#30221555');
  shape(c,[[x-12,y-4],[x-1,y-6],[x+10,y-1],[x+11,y+5],[x+3,y+8],[x-11,y+5]],'#8d4937');
  shape(c,[[x-11,y-5],[x-1,y-8],[x+8+open*4,y-4],[x+8+open*4,y+2],[x+1,y+6],[x-10,y+3]],'#f6dfad');
  line(c,[[x-1,y-7],[x+1,y+5]],'#b88968',.9);
  line(c,[[x-8,y-2],[x-2,y-3]],'#ac8363',.65);
  line(c,[[x+2,y-3],[x+6+open*4,y-1]],'#b08d64',.65);
}

export function paintPetalFacilityAction(c:CanvasRenderingContext2D,a:OfficeBreakVisual,g:OfficeInteractions,
  layer:'below'|'above',reduced:boolean):void {
  if(a.phase!=='action' || (a.manual && (a.cargoProgress ?? 0)<1))return;
  const [x,y]=a.position,p=activityProgress(a),t=reduced?0:a.time+.47*(a.slot??0);
  if(a.kind==='books'&&layer==='above') {
    const [sx,by]=g.spots.books.detail;
    const bx=sx+x-g.spots.books.foot[0];
    const taking=smooth(p/.08)*smooth((1-p)/.08);
    const open=.6+.4*Math.sin(t*3);
    box(c,bx-3,by-8,6,14,1.2,taking>.5?'#49352c':'#c58461');
    book(c,[lerp(bx,x-12,taking),lerp(by,y-37,taking)-Math.sin(Math.PI*taking)*7],open);
  } else if(a.kind==='sofa'&&layer==='above'&&p>.22&&p<.82) {
    c.save();c.translate(x+9,y-40);c.rotate(-.17);
    box(c,-11,-8,22,16,5,'#e3b37c');box(c,-8,-5,16,10,3,'#a8624d');
    line(c,[[-6,-3],[6,3]],'#ebba8b',.7);c.restore();
  } else if(a.kind==='arcade'&&layer==='above') {
    const pulse=.7+.3*Math.sin(t*10);
    const tx=x+(x<g.spots.arcade.prop[0]?12:-12);
    c.save();c.globalAlpha*=smooth(p/.14)*smooth((1-p)/.12);
    box(c,tx-9,y-31,18,8,4,'#2b2b35');
    oval(c,tx-4,y-27,1.5,1.5,'#85af9a');
    oval(c,tx+4,y-27,1.4+pulse*.45,1.4+pulse*.45,'#f5c378');
    c.restore();
  }
}

function hand(c:CanvasRenderingContext2D,origin:OfficePoint,tip:OfficePoint,coat:string) {
  line(c,[origin,[lerp(origin[0],tip[0],.58),tip[1]+4],tip],coat,4.6);
  oval(c,tip[0],tip[1],3.4,3,'#ffe0a4');
}

export function paintPetalSocial(c:CanvasRenderingContext2D,a:PetalSocial,reduced:boolean):void {
  const [ax,ay]=a.from,[bx,by]=a.to,t=reduced?.67:a.age;
  const d=bx>=ax?1:-1;
  const owner:OfficePoint=[ax+d*12,ay-28],bot:OfficePoint=[bx-d*18,by-31];
  const blend=smooth(t/.30)*smooth((1.75-t)/.43);
  c.save();c.globalAlpha*=blend;
  if(a.kind==='coffee'){
    const p=smooth((t-.24)/.65),x=lerp(owner[0],bot[0],p),y=lerp(owner[1],bot[1],p)-Math.sin(p*Math.PI)*21;
    hand(c,[ax,ay-28],[owner[0],owner[1]-6],'#31425b');
    hand(c,[bx,by-26],[bot[0],bot[1]-4],'#987b5e');
    box(c,x-6,y-3,12,9,3,'#dfc18b');oval(c,x,y-2,6,1.8,'#704127');
    c.beginPath();c.ellipse(x+6,y+1,3.1,2.5,0,0,Math.PI*2);c.strokeStyle='#ffd99b';c.lineWidth=1.4;c.stroke();
    line(c,[[x-2,y-6],[x-4,y-11],[x,y-13]],'#fae1be',1);
  } else {
    const p=smooth(t/.62)*smooth((1.74-t)/.56), mx=lerp(owner[0],bot[0],.5),my=Math.min(owner[1],bot[1])-13;
    hand(c,owner,[lerp(owner[0],mx,p),lerp(owner[1],my,p)],'#344360');
    hand(c,bot,[lerp(bot[0],mx,p),lerp(bot[1],my,p)],'#9a7d64');
    if(t>.46&&t<1.26){
      const g=1+Math.sin((t-.46)*5.3)*7;
      for(let i=0;i<6;i++){
        const turn=i*Math.PI/3,dx=Math.cos(turn),dy=Math.sin(turn);
        line(c,[[mx+dx*g,my+dy*g],[mx+dx*(g+4),my+dy*(g+4)]],'#ffe39b',1.35);
      }
    }
  }
  c.restore();
}
