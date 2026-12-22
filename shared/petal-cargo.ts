import type { UiLocale } from '../src/types.ts';
import type { OfficeBreakKind } from './office-breaks.ts';
import type { DeskOrnament } from './desk-display.ts';
import { paintDeskOrnament } from './desk-keepsake-paint.ts';

export type CargoKind = DeskOrnament | 'folder' | 'gamepad';
export type PetalCargo = { kind:CargoKind; placed:number; mood:'lift'|'happy'|'return'; time:number; facility?:OfficeBreakKind };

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
  sofa:['好舒服～','So cozy!','포근해!'],cycle:['加把劲！','Let’s go!','힘내자!'],
};
export function cargoText(cargo:PetalCargo, locale:UiLocale):string {
  const i=locale==='zh-CN'?0:locale==='ko'?2:1;
  const key=cargo.facility;
  if(cargo.mood==='lift')return ['出发啦！','Off we go!','출발!'][i];
  if(!key || key==='nap' || key==='slack')return '';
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
  c.translate(x,y);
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
  if(cargo.mood==='return'||(cargo.mood==='happy' && grip>.05))return;
  c.save();
  c.translate(23,-62+(reduced?0:Math.sin(cargo.time*4)*1.6));
  const label=cargoText(cargo,locale);
  if(label && (cargo.mood==='lift'||cargo.time<4||cargo.time%9<3)){
    c.font='bold 12px sans-serif';c.textAlign='left';c.textBaseline='middle';
    const w=c.measureText(label).width+16;
    box(0,-11,w+7,22,ink);box(0,-9.5,w+5.5,19,'#fff5dc');
    c.fillStyle=ink;c.fillText(label,15,0);
  }
  dot(-8,10,3,3,ink);dot(0,0,14,12,ink);dot(0,0,12.6,10.6,'#fff5dc');
  if(cargo.mood==='lift'){
    box(-2,-7,4,9,'#c66522');box(-2,4,4,3,'#c66522');
  }else{
    for(const sign of [-1,1]){box(sign*5-2,-3,4,2,ink);box(sign*7-1,-1,2,2,ink);}
    box(-3,2,6,3,'#bf5345');box(-2,5,4,1,'#bf5345');
  }
  c.restore();
}
