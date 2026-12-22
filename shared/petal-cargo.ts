import type { UiLocale } from '../src/types.ts';
import type { OfficeBreakKind } from './office-breaks.ts';
import type { DeskOrnament } from './desk-display.ts';
import { paintDeskOrnament } from './desk-keepsake-paint.ts';

export type CargoKind = DeskOrnament | 'folder' | 'gamepad';
export type PetalCargo = { kind:CargoKind; placed:number; mood:'lift'|'happy'|'return'; time:number; facility?:OfficeBreakKind; quiet?:boolean; slot?:number; sharing?:boolean; rise?:number };

/** Use the actual exhibit first. Unfurnished desks get a deterministic studio prop. */
export function petalCargoKind(id:string, exhibit?:DeskOrnament):CargoKind {
  if (exhibit) return exhibit;
  let seed=0;
  for (let i=0;i<id.length;i++) seed=(seed*31+id.charCodeAt(i))>>>0;
  return (['folder','keyboard','gamepad'] as const)[seed%3];
}

export function cargoPosition(placed:number) {
  const p=Math.min(1,Math.max(0,placed)), t=p*p*(3-2*p);
  return {x:32*t,y:-23+21*t-5*Math.sin(Math.PI*t), grip:1-t};
}

const remarks = {
  tea:['好香呀！','Smells good!','향이 좋아!'],books:['翻两页～','One chapter!','한 장만!'],
  arcade:['再来一局！','One more!','한 판 더!'],stretch:['伸伸腰～','Stretch!','쭉쭉!'],
  yoga:['深呼吸～','Breathe!','심호흡!'],dumbbell:['再举一次！','One more rep!','하나 더!'],
  sofa:['好舒服～','So cozy!','포근해!'],cycle:['加把劲！','Let’s go!','힘내자!'],
};
// Respond to the neighbour without quoting live tasks or chat text.
const replies = {
  tea:[['来一杯！','Me too!','나도 한 잔!'],['慢慢喝～','Sip slowly!','천천히~']],
  books:[['这本妙！','Great read!','재밌다!'],['借我看～','Me next!','다음엔 나!']],
  sofa:[['靠一靠～','So soft!','푹신해!'],['眯一会～','Nap time!','졸려~']],
  arcade:[['接招吧！','Game on!','덤벼!']],
  dumbbell:[['一起练！','Together!','같이 해!']],
};
export function cargoText(cargo:PetalCargo, locale:UiLocale):string {
  const i=locale==='zh-CN'?0:locale==='ko'?2:1;
  const key=cargo.facility;
  if(cargo.mood==='lift')return ['出发啦！','Off we go!','출발!'][i];
  if(!key || key==='nap' || key==='slack')return '';
  if(cargo.sharing && cargo.slot && key!=='cycle' && key!=='stretch' && key!=='yoga') {
    return replies[key][cargo.slot-1]?.[i] ?? remarks[key][i];
  }
  return remarks[key][i];
}

export function paintPetalCargo(c:CanvasRenderingContext2D, cargo:PetalCargo, reduced:boolean,locale:UiLocale):void {
  const {x,y,grip}=cargoPosition(cargo.placed);
  const ink='#482e29';
  const dot=(x:number,y:number,w:number,h:number,color:string)=>{
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=color; c.fill();
  };
  const box=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color; c.fillRect(x,y,w,h);
  };
  c.save();
  const mat=cargo.facility==='stretch'||cargo.facility==='yoga';
  const slot=cargo.slot??0;
  const shared=cargo.sharing && cargo.mood==='happy';
  const bench=shared && (cargo.facility==='sofa'||cargo.facility==='books'||cargo.facility==='arcade');
  // Foot-level bags sit in front of close seats. Keep both players' hands clear.
  const side=slot===1?1:slot===2||cargo.facility==='arcade'?-1:0;
  c.translate(bench?side*12*(1-grip):x+(mat?6:0)*(1-grip),y+(bench?23:mat?18:0)*(1-grip));
  if(grip<.5)dot(0,1,14,3,'rgba(50,28,22,.24)');
  if(cargo.kind==='folder'){
    box(-14,-14,28,16,ink);box(-13,-13,26,14,'#c07e43');
    box(-11,-16,14,6,ink);box(-10,-15,12,7,'#eab458');
    box(-11,-11,22,9,'#fff4de');box(-14,-8,28,10,ink);box(-13,-7,26,8,'#ffcc6a');
    box(-4,-5,8,3,'#fff5d5');
  }else if(cargo.kind==='gamepad'){
    for(const k of [-1,1])dot(k*8,-5,7,8,ink);
    box(-8,-13,16,13,ink);
    for(const k of [-1,1])dot(k*8,-5,5.5,6,'#e0d9f6');
    box(-8,-11,16,9,'#e0d9f6');
    box(-11,-7,7,2,ink);box(-8.5,-9.5,2,7,ink);
    dot(6,-5,1.8,1.8,'#068982');dot(10,-8,1.8,1.8,'#e74646');
  }else paintDeskOrnament(c,cargo.kind,0,0,1.12,grip>.5);
  if(grip>.2){
    c.globalAlpha*=grip;
    for(const sign of [-1,1]){
      dot(sign*12,-3,5,4.4,ink);dot(sign*12,-3,3.8,3.2,'#ffe3ba');
    }
  }
  c.restore();
  if(cargo.quiet||cargo.mood==='return'||(cargo.mood==='happy' && grip>.05))return;
  c.save();
  // Clear the raised hand, grips and head at every point of a repetition.
  const height=mat?68:cargo.facility==='cycle'?91:cargo.facility==='dumbbell'?67:54;
  const label=cargoText(cargo,locale);
  c.font='bold 10px sans-serif';
  const w=c.measureText(label).width+17;
  const outward=bench?side:cargo.facility==='dumbbell'?(slot===1?-1:1):0;
  const dx=outward<0?-w+2:outward>0?16:5-w/2;
  const recline=cargo.facility==='sofa'?(cargo.rise??0):0;
  c.translate(shared?dx:mat?-39:19,-height-recline-(shared?7:0)+(reduced?0:Math.sin(cargo.time*4+slot)));
  if(label && (cargo.mood==='lift'||cargo.time<4||cargo.time%9<3)){
    c.textAlign='left';c.textBaseline='middle';
    box(0,-8,w,16,ink);box(0,-7,w-1,14,'#fff5dc');
    c.fillStyle=ink;c.fillText(label,12,0);
  }
  dot(-7,8,2,2,ink);dot(0,0,10,9,ink);dot(0,0,9,8,'#fff5dc');
  if(cargo.mood==='lift'){
    box(-1.5,-5,3,6,'#c66522');box(-1.5,3,3,2,'#c66522');
  }else{
    for(const sign of [-1,1]){
      if(shared && slot===2) box(sign*4-2,-2,4,1.5,ink);
      else if(shared && slot===1 && sign===1) box(2,-3,4,1.5,ink);
      else {box(sign*4-1.5,-3,3,2,ink);box(sign*5-1,-1,2,1,ink);}
    }
    box(-3,1,6,2,'#bf5345');box(-2,3,4,1,'#bf5345');
  }
  c.restore();
}
