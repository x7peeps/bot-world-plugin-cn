import type {ViewportTransform} from './camera.ts';
import type {UiLocale} from '../src/types.ts';
import {CHRISTMAS_DELIVERY_COPY} from './i18n-holiday.ts';
import {CHRISTMAS_TREE,churchGlassY,type DeliveryFrame} from './studio-christmas.ts';

type Brush=CanvasRenderingContext2D;
type Light='day'|'sunset'|'night';
const panes=[[105,88,225,13],[266,87,424,9],[459,87,567,18],[604,87,820,10],[930,98,1172,10]] as const;
const snowColors=['#effbff','#b7dbeb','#e8f8f9'] as const;
const ribbons=[['#a62d45','#e47169','#ffe8a1'],['#235551','#55a884','#f8d892'],['#584877','#a596bc','#f9e2a3'],['#965028','#e1a45c','#e8f4e4']] as const;
const boxes=(c:Brush,fill:string|CanvasGradient,x:number,y:number,w:number,h:number)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
function shape(c:Brush,color:string,...coords:number[]){
  c.beginPath();c.moveTo(coords[0],coords[1]);for(let i=2;i+1<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function oval(c:Brush,color:string|CanvasGradient,x:number,y:number,rx:number,ry:number){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function star(c:Brush,x:number,y:number,r:number,color:string){
  const points:number[]=[];
  for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,d=i%2?r*.42:r;points.push(x+Math.cos(a)*d,y+Math.sin(a)*d);}
  shape(c,color,...points);
}
function windowPath(c:Brush){
  c.beginPath();
  for(const [l,b,r,t] of panes){
    c.moveTo(l,b);c.lineTo(l,t+25);c.quadraticCurveTo(l+6,t+1,(l+r)/2,t);
    c.quadraticCurveTo(r-10,t+1,r,t+22);c.lineTo(r,b);c.closePath();
  }
}
function glass(c:Brush,light:Light){
  c.save();windowPath(c);c.clip();
  const night=light==='night';
  for(const [l,b,r,t] of panes){
    const g=c.createLinearGradient(0,t,0,b);
    g.addColorStop(0,night?'#28568d32':light==='sunset'?'#cef2ff17':'#c2f3ff32');
    g.addColorStop(1,night?'#7fb9e95d':'#e9fbff47');
    boxes(c,g,l,t,r-l,b-t);
    for(let x=l+3;x<r;x+=7){
      const i=x*29%17;
      oval(c,x%3?'#deeef6de':'#7baaafb8',x,b-2-(i%3),4+i*.1,2+i*.12);
      if(x%2)boxes(c,'#e7f8ff65',x,b-7-i%6,1,3+i%6);
    }
    for(let k=0;k<18;k++){
      const x=l+4+(k*37+l)%(r-l-9),y=t+8+(k*13+l)%Math.max(7,(b-t-14));
      const rr=k%5===0?1.4:.7;
      oval(c,night?'#dff9ffc0':'#eefcffba',x,y,rr,rr);
      if(k%7===0)star(c,x+.5,y-1,2.8,night?'#f6ffffbb':'#ffffff95');
    }
  }
  c.restore();
}
function threshold(c:Brush,night:boolean){
  // Shoe marks stay on the snow decal; the entrance route and selection regions are unchanged.
  const ink=night?'#9fb9d4a8':'#add4e3a8',shine=night?'#dcefffcb':'#f1fcffc9';
  for(let i=0;i<11;i++)oval(c,i%3===0?shine:ink,1265+i*6,656+Math.sin(i*1.1)*2,4.2,2.5);
  for(let i=0;i<4;i++){
    const x=1301+(i%2?6:-5)-i*1.1,y=666+7*i;
    c.save();c.translate(x,y);c.rotate(i%2?-.23:.2);
    oval(c,'#73929f92',0,0,2.5,3.6);oval(c,'#73929f80',0,4,1.7,1.7);c.restore();
    oval(c,shine,x+3,y+2,2.2,1.4);
  }
}
function parcel(c:Brush,x:number,y:number,index:number,scale=1){
  const [dark,body,ribbon]=ribbons[index%ribbons.length];
  c.save();c.translate(x,y);c.scale(scale,scale);
  oval(c,'#18212654',0,1.7,9,2.9);
  shape(c,dark,-8,-8,0,-12,8,-8,8,-1,0,2,-8,-1);
  shape(c,body,-8,-8,0,-12,8,-8,0,-4);
  shape(c,body+'aa',0,-4,7,-7,7,-2,0,1);
  shape(c,ribbon,-3,-10,-1,-11,6,-7,4,-6,4,0,2,1,2,-5);
  shape(c,ribbon,1,-9,-6,-5,-6,-.2,-4,.5,-4,-4,3,-8);
  oval(c,ribbon,-2,-10,2,1.3);oval(c,ribbon,2,-11,2,1.1);
  c.restore();
}
function tree(c:Brush,light:Light){
  const {x,y}=CHRISTMAS_TREE,night=light==='night';
  const halo=c.createRadialGradient(x,y-17,6,x,y-17,54);
  halo.addColorStop(0,night?'#ffc56940':'#ffe4a12a');halo.addColorStop(1,'#ffce6400');
  oval(c,halo,x,y-17,54,53);
  oval(c,'#23252668',x,y+8,33,8);
  shape(c,'#423037',x-16,y-4,x+16,y-4,x+11,y+9,x-10,y+10);
  shape(c,'#955138',x-13,y-3,x+12,y-3,x+9,y+7,x-9,y+7);
  boxes(c,'#c18b51',x-13,y-4,26,3);
  boxes(c,'#6f492a',x-4,y-17,8,16);
  for(const [i,w,h] of [[0,32,25],[1,25,27],[2,18,24],[3,11,21]] as const){
    const b=y-6-i*16,crown=b-h;
    shape(c,'#19362f',x,crown-1,x-w,b-5,x-w-4,b-1,x-w*.53,b+4,x,b+2,x+w*.57,b+5,x+w+4,b-1,x+w,b-5);
    shape(c,night?'#286c57':'#398361',x,crown,x-w+4,b-5,x-w*.6,b,x,b-3,x+w*.70,b+1,x+w,b-1,x+w-8,b-8);
    shape(c,night?'#5c9970':'#71a97c',x,crown+2,x-w+8,b-8,x-w*.57,b-7,x-2,b-15,x+7,b-9,x+w-6,b-7,x+8,b-15);
    shape(c,'#f1fff4c0',x-w+5,b-7,x-w+9,b-9,x-w*.36,b-8,x-5,b-11,x-9,b-6,x-w*.62,b-4);
    c.beginPath();c.moveTo(x-w*.72,b-9);c.quadraticCurveTo(x,b+1,x+w*.65,b-12);
    c.strokeStyle='#866741';c.lineWidth=1;c.stroke();
    for(let k=0;k<3;k++){
      const px=x+(k-1)*(w-5)*.66,py=b-7-(k===2?2:0);
      oval(c,night?'#ffd58435':'#fffaad29',px,py,4,4);
      oval(c,k%2?'#ffdf88':i%2?'#eaa669':'#ef8f8a',px,py,2.1,2.5);
      oval(c,'#fff7d4',px-.6,py-.8,.7,.8);
    }
  }
  const tip=y-76;
  oval(c,'#ffc46f43',x,tip,12,12);star(c,x,tip,8,'#865638');star(c,x,tip-1,6,'#ffe7a2');
  parcel(c,x-23,y+8,1,.72);parcel(c,x+22,y+9,0,.83);
  parcel(c,x+27,y+6,2,.57);
}
type Patch={surface:HTMLCanvasElement;x:number;y:number};
const staticCache=new WeakMap<Brush,{light:Light;patches:Patch[]}>();
function patch(c:Brush,x:number,y:number,w:number,h:number,paint:(target:Brush)=>void):Patch|null{
  const s=c.canvas?.ownerDocument?.createElement('canvas');if(!s)return null;
  s.width=w;s.height=h;const t=s.getContext('2d');if(!t)return null;
  t.translate(-x,-y);paint(t);return {surface:s,x,y};
}
function baked(c:Brush,light:Light){
  const old=staticCache.get(c);if(old?.light===light)return old.patches;
  const result=[
    patch(c,98,0,1080,109,t=>glass(t,light)),
    patch(c,1255,646,82,61,t=>threshold(t,light==='night')),
    patch(c,710,608,128,114,t=>tree(t,light)),
  ].filter((x):x is Patch=>x!==null);
  staticCache.set(c,{light,patches:result});return result;
}
function deer(c:Brush,x:number,y:number,leg:number){
  c.save();c.translate(x,y);
  shape(c,'#543448',-13,3,-12,-4,-7,-7,2,-8,6,-5,10,-16,17,-17,22,-13,19,-8,13,-8,8,0,2,5,-8,7);
  shape(c,'#c28c66',-12,-2,-8,-5,4,-6,7,-2,11,-14,17,-15,20,-12,18,-9,13,-10,7,1,2,4,-8,6);
  shape(c,'#f1d1a0',-9,-2,-1,-4,5,-3,2,1,-6,2);
  shape(c,'#de554c',8,-4,11,-5,11,-2,6,0,4,-1);
  oval(c,'#fff0cd',7,0,1.2,1.6);
  c.strokeStyle='#523a4a';c.lineWidth=1.3;c.beginPath();
  c.moveTo(11,-14);c.lineTo(8,-23);c.lineTo(4,-24);c.moveTo(9,-19);c.lineTo(11,-25);
  c.moveTo(15,-15);c.lineTo(15,-23);c.lineTo(12,-25);c.moveTo(15,-21);c.lineTo(19,-23);c.stroke();
  for(const [x,d] of [[-6,-1],[3,1]] as const){
    c.beginPath();c.moveTo(x,3);c.lineTo(x+leg*d*5,9);c.lineTo(x+d*4+leg*d*3,11);c.stroke();
  }
  oval(c,'#241f31',16,-12,1.1,1);oval(c,'#fc765d',20,-10,1.9,1.4);
  c.restore();
}
function sleigh(c:Brush,progress:number,night:boolean){
  const x=-130+progress*1590,y=churchGlassY(x);
  c.save();windowPath(c);c.clip();c.translate(x,y);
  const energy=progress*155;
  for(let i=0;i<10;i++){
    const a=(i*17+energy)%100,dy=((i*11)%17)-6;
    star(c,-28-a,dy,1.4+i%3*.4,(night?'#ffe6a3':'#fff7d1')+'b3');
  }
  c.lineWidth=1.2;c.strokeStyle='#f6d388';
  c.beginPath();c.moveTo(10,4);c.quadraticCurveTo(47,17,69,1);c.stroke();
  deer(c,42,Math.sin(energy)*2,Math.sin(energy));deer(c,76,Math.sin(energy+.7)*2,Math.sin(energy+.7));
  shape(c,'#713644',-24,-3,-26,7,-18,14,6,14,19,3,21,-3,14,-3,8,3);
  shape(c,'#bd3952',-23,-2,-22,6,-16,11,7,11,17,2,19,-2,14,-1,8,5);
  oval(c,'#dbad69',-10,-5,9,8.5);oval(c,'#aa743f',-11,-3,8,6);
  oval(c,'#ad3a4d',2,-8,6,8);oval(c,'#ffe0b3',6,-16,4.6,4.5);
  shape(c,'#bc2c47',1,-18,2,-25,8,-26,12,-21,10,-19,8,-21,5,-19);
  oval(c,'#fff2da',11,-22,2,1.8);
  shape(c,'#fff3e6',5,-15,10,-16,12,-13,7,-10,4,-11);
  c.strokeStyle='#ffda91';c.lineWidth=2;
  c.beginPath();c.moveTo(-27,14);c.quadraticCurveTo(2,23,17,13);c.quadraticCurveTo(27,8,24,5);c.stroke();
  c.restore();
}
/** The tree remains an owner-managed decorative prop even when the seasonal
 * effects are not running; only snow, sleigh and gift animation are seasonal. */
export function paintStudioTree(c:Brush,vt:ViewportTransform,light:Light,at:readonly [number,number]|null){
 if(!at||vt.scale<=0)return;const p=baked(c,light).find(x=>x.y===608);if(!p)return;
 c.save();c.translate(vt.originX,vt.originY);c.scale(vt.scale,vt.scale);c.drawImage(p.surface,p.x+at[0]-CHRISTMAS_TREE.x,p.y+at[1]-CHRISTMAS_TREE.y);c.restore();
}
export function paintStudioChristmas(c:Brush,vt:ViewportTransform,light:Light,frame:DeliveryFrame,at:readonly [number,number]|null=[CHRISTMAS_TREE.x,CHRISTMAS_TREE.y]){
  if(vt.scale<=0)return;
  c.save();c.translate(vt.originX,vt.originY);c.scale(vt.scale,vt.scale);
  const patches=baked(c,light);
  for(const p of patches){if(p.y===608){if(at)c.drawImage(p.surface,p.x+at[0]-CHRISTMAS_TREE.x,p.y+at[1]-CHRISTMAS_TREE.y);}else c.drawImage(p.surface,p.x,p.y);}
  if(frame.flight!==null)sleigh(c,frame.flight,light==='night');
  for(const g of frame.gifts)parcel(c,g.point.x,g.point.y,g.colour,1);
  if(frame.drop){
    const {point,progress:t,colour}=frame.drop;
    const x=point.x+Math.sin(t*Math.PI*3)*(1-t)*13,y=point.y-(1-t)*(1-t)*82;
    c.save();c.translate(x,y);
    c.strokeStyle='#d3e9f4';c.lineWidth=.9;c.beginPath();c.moveTo(-10,-17);c.lineTo(0,-5);c.lineTo(10,-17);c.stroke();
    c.beginPath();c.moveTo(-13,-16);c.quadraticCurveTo(-11,-29,0,-29);c.quadraticCurveTo(11,-29,13,-16);c.quadraticCurveTo(0,-21,-13,-16);
    c.fillStyle='#f4e1dc';c.fill();c.strokeStyle='#a44e62';c.stroke();
    c.beginPath();c.moveTo(-6,-20);c.quadraticCurveTo(-4,-27,0,-29);c.quadraticCurveTo(4,-27,6,-20);c.stroke();
    for(let i=0;i<4;i++)star(c,17-i*6,-29-i*5,1.8,'#eafaffd5');
    parcel(c,0,0,colour,.9);c.restore();
  }
  c.restore();
}
export function paintChristmasCheer(c:Brush,vt:ViewportTransform,frame:DeliveryFrame,locale:UiLocale){
  const msg=frame.cheer;
  if(!msg||msg.point.zone!=='tree'||vt.scale<.42)return;
  c.save();c.translate(vt.originX,vt.originY);c.scale(vt.scale,vt.scale);
  const a=Math.min(1,msg.progress*8,(1-msg.progress)*3);
  c.globalAlpha*=Math.max(0,a);
  c.font='650 11px system-ui';c.textAlign='center';
  c.strokeStyle='#243334';c.lineWidth=3;
  c.strokeText(CHRISTMAS_DELIVERY_COPY[locale].thanks,msg.point.x,msg.point.y+20);
  c.fillStyle='#fff2c3';c.fillText(CHRISTMAS_DELIVERY_COPY[locale].thanks,msg.point.x,msg.point.y+20);
  star(c,msg.point.x+15,msg.point.y-8-msg.progress*14,5,'#ffe3ab');
  c.restore();
}
