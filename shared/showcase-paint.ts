import type {UiLocale} from '../src/types.ts';
import type {DeliveryShowcase} from './delivery-showcase.ts';
import type {LayoutPoint} from './office-layout.ts';
import {startupRoomObjects} from './office-layout.ts';
import {palette} from './delivery-preview-paint.ts';
import {PUBLIC_WORK_COPY} from './i18n-public-work.ts';
import type {ViewportTransform} from './camera.ts';
export const SHOWCASE_WIDTH=146,SHOWCASE_HEIGHT=89;
/** Physical prop in the office viewport. Never shrink the scene or make a column. */
export function boardArea(w:number,h:number,_n:number,at:LayoutPoint=startupRoomObjects['showcase-board'].anchor,vt?:ViewportTransform){
 const s=vt?.scale??Math.min(w/1376,h/768),ox=vt?.originX??(w-1376*s)/2,oy=vt?.originY??(h-768*s)/2;
 return {x:ox+(at[0]-73)*s,y:oy+(at[1]-84)*s,width:SHOWCASE_WIDTH*s,height:SHOWCASE_HEIGHT*s,stageW:w,stageH:h,side:false,scale:s};
}
export function paintShowcase(ctx:CanvasRenderingContext2D,box:ReturnType<typeof boardArea>,rows:DeliveryShowcase,locale:UiLocale,connected=true,night=false){
 const {x,y,scale}=box,c=PUBLIC_WORK_COPY[locale];
 const rect=(ink:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);};
 const line=(s:string,tx:number,ty:number,size:number,color:string,limit:number,bold=false)=>{
  ctx.font=(bold?'700 ':'500 ')+size+'px system-ui,sans-serif';ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='middle';
  const chars=Array.from(s);if(ctx.measureText(s).width>limit){while(chars.length&&ctx.measureText(chars.join('')+'…').width>limit)chars.pop();s=chars.join('')+'…';}
  ctx.fillText(s,tx,ty);
 };
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 // Same warm wood, brass, beveled edges and low feet as the room furniture.
 ctx.fillStyle='#34201940';ctx.beginPath();ctx.ellipse(73,86,66,4,0,0,Math.PI*2);ctx.fill();
 rect('#4c3027',10,76,10,12);rect('#926140',10,85,13,3);rect('#4c3027',126,76,10,12);rect('#926140',123,85,13,3);
 rect('#38231e',1,0,144,78);rect(night?'#80573a':'#a37448',2,1,142,75);
 rect('#d6ab70',3,2,140,1);rect('#5e4230',6,5,134,68);rect(night?'#473828':'#604b36',7,6,132,66);
 line(c.title,12,12,8.2,'#ffe2aa',125,true);
 rect('#b48a5b',11,18,124,1);
 if(!rows.length){line(connected?c.empty:c.offline,12,41,7.8,'#ead6af',125);}
 else {
  const visible=rows.slice(0,5),h=visible.length===1?46:visible.length===2?24:10;
  visible.forEach((r,i)=>{
   const yy=21+i*h;
   rect('#c9a774',11,yy,124,h-2);rect('#ead1a4',12,yy+1,122,h-4);
   if(r.kind==='image'){
    const zoom=Math.max(.36,Math.min(2,(h-4)/16));
    for(let j=0;j<384;j++)rect(palette[parseInt(r.pixels[j],16)],15+j%24*zoom,yy+2+Math.floor(j/24)*zoom,zoom,zoom);
    line(c.image,18+24*zoom,yy+h/2-1,6.9,'#4a3027',110-24*zoom,true);
   } else {
    rect('#9c754d',15,yy+2,5,Math.max(4,h-6));
    line(r.title,24,yy+(visible.length>2?4:7),7,'#422d25',105,true);
    if(h>=24)r.lines.slice(0,h>=40?(r.original?3:2):1).forEach((l,j)=>line(l,24,yy+14+j*8,6.5,'#654331',105));
   }
  });
 }
 ctx.restore();
}
export function paintOptionalDisplay(ctx:CanvasRenderingContext2D,id:'display-rack'|'whiteboard',at:LayoutPoint,night:boolean){
 ctx.save();ctx.translate(...at);
 const rect=(ink:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);};
 ctx.fillStyle='#301f1839';ctx.beginPath();ctx.ellipse(0,1,id==='whiteboard'?42:29,3,0,0,Math.PI*2);ctx.fill();
 if(id==='display-rack'){
  rect('#463128',-30,-63,60,63);rect(night?'#76543d':'#a3754d',-29,-62,58,5);
  rect('#cda372',-28,-61,56,1);rect('#9c6841',-27,-57,5,58);rect('#9c6841',22,-57,5,58);
  for(const y of [-40,-19,-3]){rect('#63402b',-25,y,50,4);rect('#c69762',-25,y,50,1);}
 }else{
  rect('#4b3326',-40,-67,80,54);rect('#aa7b50',-39,-66,78,52);rect('#e9dcbf',-37,-64,74,48);
  rect('#a68059',-37,-17,74,3);rect('#674630',-31,-15,5,15);rect('#674630',26,-15,5,15);
  rect('#bd9461',-35,-2,13,3);rect('#bd9461',22,-2,13,3);rect('#a66f49',25,-20,10,2);
 }
 ctx.restore();
}
