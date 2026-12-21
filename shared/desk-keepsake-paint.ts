import type { DeskOrnament } from './desk-display.ts';
import type { ThemeId } from '../src/types.ts';

const ink = '#302420';
/** Small painted objects in local design pixels following the furniture light from upper left. */
export function paintDeskOrnament(
  ctx: CanvasRenderingContext2D, item: DeskOrnament, x: number, y: number, size = 1, carrier = false,
): void {
  ctx.save(); ctx.translate(x,y); ctx.scale(size,size);
  const oval=(x0:number,y0:number,rx:number,ry:number,fill:string,outline=false)=>{
    ctx.beginPath();ctx.ellipse(x0,y0,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
    if(outline){ctx.strokeStyle=ink;ctx.lineWidth=.85;ctx.stroke();}
  };
  const box=(x0:number,y0:number,w:number,h:number,r:number,fill:string,outline=true)=>{
    ctx.beginPath();ctx.roundRect(x0,y0,w,h,r);ctx.fillStyle=fill;ctx.fill();
    if(outline){ctx.strokeStyle=ink;ctx.lineWidth=.85;ctx.stroke();}
  };
  const line=(color:string,width:number,coords:number[])=>{
    ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  };
  if(!carrier)oval(1,2,11,2.7,'#30201f62');
  switch(item) {
    case 'duck':
      oval(-2,-3,7.7,4.5,'#e5a531',true);oval(3,-9,4.6,4.7,'#ffd655',true);
      oval(7,-7.7,2.7,1.45,'#ed8547',true);oval(4.5,-10,0.9,1.0,ink);
      oval(-4,-4,3.6,1.9,'#ffdc72');oval(2.2,-11.5,1.55,1,'#fff1a0');
      break;
    case 'keyboard':
      box(-11,-8,22,9,2,'#617982');box(-10,-8,20,6,1.4,'#b5bcb1');
      for(let col=0;col<7;col++)for(let row=0;row<2;row++)
        box(-8.9+col*2.56,-7+row*2.27,2.1,1.68,.45,row&&col===5?'#dd996b':'#4e5d67',false);
      break;
    case 'camera':
      box(-9,-10,18,12,2,'#6a6257');box(-6,-12.5,7,3,1.3,'#c9a473');
      line('#ccc0a1',.8,[-8,-8,7,-8]);oval(1,-4,5.4,5.2,'#7d8a89',true);
      oval(1,-4,3.6,3.4,'#263743',true);oval(-.4,-5.2,1.35,1,'#83cbc9');
      box(5,-8,2.5,1.5,.3,'#efb485',false);
      break;
    case 'film':
      oval(-2,-4,7.6,6.3,'#9ea8a5',true);oval(-2,-5,7.45,5.5,'#d3c5a4',true);
      for(let i=0;i<5;i++){ const t=i*Math.PI*2/5; oval(-2+Math.cos(t)*4,-5+Math.sin(t)*3,1.35,1.1,'#665650'); }
      oval(-2,-5,.9,.8,'#7a6457');line('#423844',2,[4,-2,7,0,10,-1,12,-.5]);
      break;
    case 'headphones':
      ctx.beginPath();ctx.arc(0,-6,7.1,Math.PI,2*Math.PI);ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke();
      ctx.strokeStyle='#c0927d';ctx.lineWidth=1.4;ctx.stroke();
      box(-9,-6,4.9,7,1.65,'#68708c');box(4,-6,4.9,7,1.65,'#68708c');
      line('#d1abcd',.85,[-8,-4,-8,-1]);line('#d1abcd',.85,[6,-4,6,-1]);
      break;
    case 'record':
      box(-9,-10,16,12,1.5,'#7d4e63');box(-8,-9,14,10,1.1,'#9a6e82');
      oval(3,-4,6.3,5.5,'#313546',true);oval(3,-4,2.45,2,'#e2976f');
      oval(3,-4,.55,.55,'#3c3541');line('#bc9da5',.7,[-7,-7,-2,-7]);
      break;
    case 'toolbox':
      line(ink,3,[-4,-8,-4,-11,4,-11,4,-8]);line('#d3ad88',1.15,[-3,-8,-3,-10,3,-10,3,-8]);
      box(-10,-8,20,9,2,'#a95d46');box(-10,-8,20,4,1,'#cd805b');box(-2,-5,4,3,1,'#e7ca83');
      break;
    case 'router':
      line(ink,1.7,[-8,-6,-10,-13]);line(ink,1.7,[7,-6,9,-12]);
      box(-10,-7,20,8,1.8,'#57777d');box(-9,-7,18,3.6,1.1,'#859d99');
      for(let i=0;i<4;i++)oval(-6+3*i,-1.7,.55,.55,i%2?'#f2c577':'#b6dd91');
      break;
    case 'lens':
      line(ink,3,[2,-3,9,1]);line('#b08364',1.7,[2,-3,9,1]);
      oval(-2,-6,6.4,5.4,'#bc9c62',true);oval(-2,-6,4.8,3.85,'#84a8a7',true);
      oval(-3.35,-7.3,1.8,.9,'#e3ebcd');
      break;
    case 'notes':
      box(-9,-8,15,9,1,'#b0976d');box(-7,-10,16,9,1,'#dfc49a');box(-5,-12,15,9,1,'#e9ddbd');
      box(-4,-10.5,4.8,5,0.7,'#74898e',false);
      line('#8d7462',.75,[2,-10,8,-10]);line('#8d7462',.75,[2,-8.4,7,-8.4]);line('#8d7462',.75,[2,-6.7,8,-6.7]);
      break;
    case 'palette':
      oval(0,-5,9.8,6.2,'#e0b77e',true);oval(4,-5,1.8,1.3,'#765149');
      for(const [u,v,c] of [[-6,-5,'#ba644b'],[-4,-8,'#ebc360'],[0,-9,'#75a68b'],[-3,-2,'#767baa'],[1,-1.6,'#ca8c9a']] as const)
        oval(u,v,1.5,1.25,c);
      line('#d1a274',1.25,[1,0,7,-9]);line('#dacba3',.8,[7,-9,8,-11]);
      break;
    case 'swatch':
      for(const [a,c] of [[-.45,'#b2b889'],[-.15,'#92b4ae'],[.2,'#c67c6f'],[.53,'#dba46b']] as const){
        ctx.save();ctx.rotate(a);box(-2,-12,5,12,1.1,'#e8d5b1');box(-1.5,-11,4,7,0.6,c,false);ctx.restore();
      }
      oval(0,-1,.9,.9,'#9b8062');
      break;
    case 'cup':
      oval(5,-4,3,2.1,'#ddc886',true);box(-6,-8,11,9,2,'#ba7654');
      oval(-.5,-8,5.6,2.3,'#f5d5a6',true);oval(-.5,-8,4,1.25,'#794b3a');
      line('#efd9b2',.85,[-4,-4,-4,-1]);
      break;
    case 'sprout':
      box(-5,-6,10,7,2,'#a16a51');oval(0,-6,5.5,2,'#d19c76',true);
      line('#527046',1.2,[0,-7,0,-13]);oval(-2.8,-11,2.7,1.65,'#8eaa60',true);
      oval(2.8,-13,3.1,1.7,'#b0c47a',true);
      break;
    case 'side_monitor':
      // An amber, idle sunset ornament, intentionally the opposite of the split work atlas.
      box(-5,-.1,10,2.4,1,'#ab7650');box(-2,-5,4,6,1,'#79513e');
      box(-10,-14,20,10.5,2,'#705043');box(-8.1,-12.2,16.2,6.9,.75,'#322630',false);
      line('#b57961',.95,[-6,-7.6,6,-7.6]);
      oval(-.1,-9.45,2.4,1.8,'#edbb75');
      oval(7,-4,1,.55,'#bb8249');break;
    case 'cat_plush':
      ctx.beginPath();ctx.moveTo(4,0);ctx.quadraticCurveTo(13,-2,8,-8);ctx.strokeStyle=ink;ctx.lineWidth=2.8;ctx.stroke();
      ctx.strokeStyle='#bf876b';ctx.lineWidth=1.5;ctx.stroke();
      oval(0,-4,7.1,4.8,'#c38973',true);
      box(-6.2,-12.5,12.2,9.7,3.2,'#e7b08c');
      line(ink,1.2,[-5.8,-10.5,-5.1,-15,-1.8,-12.7]);line(ink,1.2,[2,-12.4,5,-15,5.9,-10.4]);
      oval(-2.4,-8.7,.75,.9,ink);oval(2.1,-8.7,.75,.9,ink);oval(-.1,-7.2,.7,.7,'#78424a');break;
    case 'gold_trophy':
      oval(-6,-8,3.4,3,'#b57a40',true);oval(6,-8,3.4,3,'#916337',true);
      oval(-6,-8,1.9,1.55,'#4d3d31');oval(6,-8,1.9,1.55,'#4d3d31');
      box(-6,-12,12,7.8,2.7,'#e5ae58');oval(0,-12,6.1,1.9,'#ffdb8e',true);
      box(-1.6,-5,3.2,5.6,.7,'#d49751');box(-6,0,12,2.5,1,'#7d5140');
      line('#fff0b9',.8,[-3.5,-10,-3,-7]);line('#ebc280',.8,[-3,1,3,1]);break;
  }
  ctx.restore();
}


/** Real visible support for off-grid desks, in the visual language of each office. */
export function paintDeskDisplayShelf(ctx:CanvasRenderingContext2D,x:number,y:number,width:number,
  scale:number,theme:ThemeId):void {
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  const finish=theme==='cyber_ops'?['#364b61','#657788','#283949']:
    theme==='corporate_office'?['#907c6b','#c6b9a8','#605957']:['#916349','#cca576','#5f4c46'];
  ctx.beginPath();ctx.ellipse(0,11,width*.51,3.1,0,0,Math.PI*2);ctx.fillStyle='#281e2760';ctx.fill();
  ctx.fillStyle=finish[2];
  ctx.fillRect(-width/2+3,1,2.1,10);
  ctx.fillRect(width/2-5,1,2.2,10);
  ctx.beginPath();ctx.roundRect(-width/2,-5,width,10,3);ctx.fillStyle=finish[0];ctx.fill();
  ctx.beginPath();ctx.roundRect(-width/2,-6.4,width,8,3);ctx.fillStyle=finish[1];ctx.fill();
  ctx.beginPath();ctx.moveTo(-width/2+4,-4.8);ctx.lineTo(width/2-4,-4.8);
  ctx.strokeStyle='#ead4b178';ctx.lineWidth=.8;ctx.stroke();
  ctx.restore();
}
