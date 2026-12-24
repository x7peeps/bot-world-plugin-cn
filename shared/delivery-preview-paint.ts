import {DELIVERY_PREVIEW_COPY} from './i18n-delivery-preview.ts';
import {PREVIEW_W,PREVIEW_H,type PreviewVisual} from './delivery-preview.ts';
import type {UiLocale} from '../src/types.ts';

export const palette=['#211b29','#3d2a3b','#574462','#807292','#c6a6bf','#f7e6de','#612949','#a65455',
 '#d98558','#f2c177','#526352','#7f9d71','#283c56','#3d6687','#6bafbf','#eef9db'] as const;
type Box=readonly [number,number,number,number];

export class DeliveryPreviewPainter{
 private pixels:string|null=null;
 private drawing:HTMLCanvasElement|null=null;
 clear(){this.pixels=null;this.drawing=null;}
 private thumbnail(pixels:string|undefined):HTMLCanvasElement|null{
  if(!pixels){this.clear();return null;}
  if(pixels===this.pixels)return this.drawing;
  this.clear();this.pixels=pixels;
  const img=document.createElement('canvas');img.width=PREVIEW_W;img.height=PREVIEW_H;
  const c=img.getContext('2d');if(!c)return null;
  for(let i=0;i<pixels.length;i++){
   c.fillStyle=palette[Number.parseInt(pixels[i],16)];
   c.fillRect(i%PREVIEW_W,Math.floor(i/PREVIEW_W),1,1);
  }
  return this.drawing=img;
 }
 draw(ctx:CanvasRenderingContext2D,visual:PreviewVisual,locale:UiLocale,box:Box,alpha:number){
  const [x,y,w,h]=box,mediaH=h*.73,s=w/58;
  ctx.save();ctx.globalAlpha*=alpha;
  ctx.fillStyle='#17102572';ctx.fillRect(x+1,y+2,w,h);
  ctx.fillStyle='#2b2337';ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='#e3c28a';ctx.lineWidth=Math.max(1,s);ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  ctx.fillStyle='#423651';ctx.fillRect(x+3,y+3,w-6,mediaH-3);
  const img=this.thumbnail(visual.pixels);
  if(img){
   ctx.imageSmoothingEnabled=false;
   const ih=mediaH-5,iw=ih*PREVIEW_W/PREVIEW_H;
   ctx.drawImage(img,x+(w-iw)*.5,y+3,iw,ih);
  }else{
   const ix=x+w/2,iy=y+mediaH*.53,d=Math.max(1,Math.round(s*2));
   ctx.fillStyle='#fdde9e';
   if(visual.kind==='audio'){
    for(const [i,hh] of [2,4,6,3,5].entries())ctx.fillRect(ix+(i*2-4)*d,iy-hh*d*.5,d,hh*d);
   }else if(visual.kind==='video'){
    ctx.beginPath();ctx.moveTo(ix-3*d,iy-4*d);ctx.lineTo(ix+4*d,iy);ctx.lineTo(ix-3*d,iy+4*d);ctx.closePath();ctx.fill();
   }else if(visual.kind==='image'){
    ctx.strokeRect(ix-5*d,iy-3*d,10*d,6*d);ctx.fillRect(ix-2*d,iy-d,4*d,3*d);ctx.fillRect(ix+2*d,iy-2*d,d,d);
   }else{
    ctx.strokeRect(ix-4*d,iy-4*d,8*d,8*d);
    for(let i=-1;i<=2;i++)ctx.fillRect(ix-2*d,iy+i*1.6*d,4*d,d*.65);
   }
  }
  ctx.fillStyle='#fff2d8';ctx.font='700 '+Math.max(8,Math.round(9*s))+'px system-ui,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(DELIVERY_PREVIEW_COPY[locale][visual.kind],x+w/2,y+(mediaH+h)/2,w-6);
  ctx.restore();
 }
}
