import type {UiLocale} from '../src/types.ts';
import type {DeliveryShowcase} from './delivery-showcase.ts';
import {palette} from './delivery-preview-paint.ts';
import {PUBLIC_WORK_COPY} from './i18n-public-work.ts';

// Reserve a separate strip in screen space, outside the office.
export function boardArea(w:number,h:number,n:number){
 const side=w>=830&&h>=360;
 const width=side?Math.min(310,Math.round(w*.185)):w;
 const height=side?h:Math.min(Math.floor(h*.40),32+Math.ceil(Math.max(1,n)/Math.max(1,Math.floor(w/185)))*72);
 return {x:w-width,y:h-height,width,height,stageW:side?w-width:w,stageH:side?h:h-height,side};
}
export function paintShowcase(ctx:CanvasRenderingContext2D,box:ReturnType<typeof boardArea>,rows:DeliveryShowcase,locale:UiLocale){
 const {x,y,width:w,height:h,side}=box,c=PUBLIC_WORK_COPY[locale];
 ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
 ctx.fillStyle='#261e26';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#b58755';ctx.fillRect(0,0,side?3:w,side?h:3);
 const pad=side?Math.round(w*.06):8;
 const head=side?Math.min(82,Math.round(h*.10)):27;
 const cols=side?1:Math.max(1,Math.min(rows.length,Math.floor(w/185)));
 const cellW=(w-pad)/cols-pad;
 const count=Math.ceil(Math.max(1,rows.length)/cols);
 const cellH=Math.min(side?Math.round(w*.51):80,(h-head-5)/count);
 const font=Math.max(10,Math.min(17,Math.round(cellW/14),Math.floor((cellH-7)/3.6)));
 const text=(s:string,tx:number,ty:number,size:number,color:string,limit:number,bold=false)=>{
  ctx.font=(bold?'700 ':'500 ')+size+'px system-ui,sans-serif';
  ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='middle';
  const chars=Array.from(s);
  if(ctx.measureText(s).width>limit){
   while(chars.length&&ctx.measureText(chars.join('')+'…').width>limit)chars.pop();
   s=chars.join('')+'…';
  }
  ctx.fillText(s,tx,ty);
 };
 ctx.fillStyle='#ebba73';ctx.fillRect(pad,head/2-7,4,14);
 text(c.title,pad+12,head/2,side?font+3:14,'#ffdf9e',w-2*pad-12,true);
 if(!rows.length)text(c.empty,pad,head+18,font,'#ded8ce',w-2*pad);
 rows.forEach((row,i)=>{
  const left=pad+i%cols*(cellW+pad),top=head+Math.floor(i/cols)*cellH;
  const ch=cellH-(cellH>90?12:4);
  ctx.save();ctx.translate(left,top);ctx.beginPath();ctx.rect(0,0,cellW,ch);ctx.clip();
  ctx.fillStyle='#42323a';ctx.fillRect(0,0,cellW,ch);
  ctx.strokeStyle='#795743';ctx.lineWidth=1;ctx.strokeRect(.5,.5,cellW-1,ch-1);
  ctx.fillStyle=row.kind==='report'?'#83d2b8':'#e5ac72';ctx.fillRect(0,0,3,ch);
  if(row.kind==='image'){
   ctx.font='700 '+(font-1)+'px system-ui,sans-serif';
   const labelWidth=Math.ceil(ctx.measureText(c.image).width);
   const scale=Math.max(1,Math.min(8,Math.floor((ch-6)/16),Math.floor((cellW-28-labelWidth)/24)));
   for(let j=0;j<384;j++){
    ctx.fillStyle=palette[parseInt(row.pixels[j],16)];
    ctx.fillRect(10+j%24*scale,Math.round(ch/2)-8*scale+Math.floor(j/24)*scale,scale,scale);
   }
   text(c.image,18+24*scale,ch/2,font-1,'#fff0d6',cellW-22-24*scale,true);
  }else{
   const extra=ch>font*5;
   const lines=row.lines.slice(0,ch>=font*3.6?2:1);
   const step=Math.min(font*1.45,ch/(1+lines.length+(extra?1:0)));
   let cy=ch/2-(lines.length+(extra?1:0))*step/2;
   if(extra){text(c.report,12,cy,font-2,'#9fdacb',cellW-22);cy+=step;}
   ctx.fillStyle='#9fdacb';ctx.fillRect(12,cy-5,8,10);ctx.fillStyle='#42323a';ctx.fillRect(14,cy-2,4,1);ctx.fillRect(14,cy+1,4,1);
   text(row.title,26,cy,font,'#fff8e8',cellW-34,true);
   for(const line of lines)text(line,12,cy+=step,font-1,'#f2ddc7',cellW-20);
  }
  ctx.restore();
 });
 ctx.restore();
}
