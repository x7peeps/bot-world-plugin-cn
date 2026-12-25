import {artifactFrameIndex,artifactMediaKey,sameArtifactMedia,type ArtifactMediaBytes} from './delivery-media.ts';
import {DELIVERY_PREVIEW_COPY} from './i18n-delivery-preview.ts';
import {PREVIEW_W,PREVIEW_H,type ArtifactCard,type ArtifactThumbnail} from './delivery-preview.ts';
import type {UiLocale} from '../src/types.ts';

export const palette=['#211b29','#3d2a3b','#574462','#807292','#c6a6bf','#f7e6de','#612949','#a65455',
 '#d98558','#f2c177','#526352','#7f9d71','#283c56','#3d6687','#6bafbf','#eef9db'] as const;
type Box=readonly [number,number,number,number];

export class DeliveryPreviewPainter{
 private pixels:string|null=null;
 private drawing:HTMLCanvasElement|null=null;
 private readonly rasterCache=new Map<string,HTMLCanvasElement>();
 private readonly mediaCache=new Map<string,{canvas:HTMLCanvasElement;frame:number}>();
 clear(){this.pixels=null;this.drawing=null;this.rasterCache.clear();this.mediaCache.clear();}
 private raster(thumb:ArtifactThumbnail|undefined):HTMLCanvasElement|null{
  if(!thumb)return null;
  const key=thumb.width+'x'+thumb.height+':'+thumb.data;
  const old=this.rasterCache.get(key);if(old)return old;
  const img=document.createElement('canvas');img.width=thumb.width;img.height=thumb.height;
  const c=img.getContext('2d');if(!c)return null;
  const bytes=atob(thumb.data),frame=c.createImageData(thumb.width,thumb.height);
  for(let i=0,p=0;i<bytes.length;i+=2,p+=4){
   const v=bytes.charCodeAt(i)|(bytes.charCodeAt(i+1)<<8);
   frame.data[p]=Math.round((v>>11)*255/31);frame.data[p+1]=Math.round(((v>>5)&63)*255/63);
   frame.data[p+2]=Math.round((v&31)*255/31);frame.data[p+3]=255;
  }
  c.putImageData(frame,0,0);
  if(this.rasterCache.size>=8)this.rasterCache.delete(this.rasterCache.keys().next().value!);
  this.rasterCache.set(key,img);return img;
 }
 private approvedRaster(visual:ArtifactCard,media:ArtifactMediaBytes|null|undefined,elapsedMs:number,reduced:boolean):HTMLCanvasElement|null{
  const ref=visual.media;if(!media||!ref||!sameArtifactMedia(ref,media.ref)||media.bytes.length!==ref.bytes)return null;
  const key=artifactMediaKey(ref),frameIndex=artifactFrameIndex(ref,elapsedMs,reduced);
  let raster=this.mediaCache.get(key);
  if(raster?.frame===frameIndex)return raster.canvas;
  if(!raster){
   const canvas=document.createElement('canvas');canvas.width=ref.w;canvas.height=ref.h;
   raster={canvas,frame:-1};
   if(this.mediaCache.size>=4)this.mediaCache.delete(this.mediaCache.keys().next().value!);
   this.mediaCache.set(key,raster);
  }
  const ctx=raster.canvas.getContext('2d');if(!ctx)return null;
  const pixels=ctx.createImageData(ref.w,ref.h),frameBytes=ref.w*ref.h*2,offset=frameIndex*frameBytes;
  for(let i=0,p=0;i<frameBytes;i+=2,p+=4){
   const v=media.bytes[offset+i]|media.bytes[offset+i+1]<<8;
   pixels.data[p]=Math.round((v>>11)*255/31);pixels.data[p+1]=Math.round(((v>>5)&63)*255/63);
   pixels.data[p+2]=Math.round((v&31)*255/31);pixels.data[p+3]=255;
  }
  ctx.putImageData(pixels,0,0);raster.frame=frameIndex;
  return raster.canvas;
 }
 private thumbnail(pixels:string|undefined):HTMLCanvasElement|null{
  if(!pixels)return null;
  if(pixels===this.pixels)return this.drawing;
  this.pixels=pixels;this.drawing=null;
  const img=document.createElement('canvas');img.width=PREVIEW_W;img.height=PREVIEW_H;
  const c=img.getContext('2d');if(!c)return null;
  for(let i=0;i<pixels.length;i++){
   c.fillStyle=palette[Number.parseInt(pixels[i],16)];
   c.fillRect(i%PREVIEW_W,Math.floor(i/PREVIEW_W),1,1);
  }
  return this.drawing=img;
 }
 draw(ctx:CanvasRenderingContext2D,visual:ArtifactCard,locale:UiLocale,box:Box,alpha:number,remaining=0,approved?:ArtifactMediaBytes|null,elapsedMs=0,reduced=false){
  const [x,y,w,h]=box,mediaH=Math.min(h-9,(w-6)*9/16+5),s=w/64;
  ctx.save();ctx.globalAlpha*=alpha;
  ctx.fillStyle='#17102572';ctx.fillRect(x+1,y+2,w,h);
  ctx.fillStyle='#2b2337';ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='#e3c28a';ctx.lineWidth=Math.max(1,s);ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  ctx.fillStyle='#423651';ctx.fillRect(x+3,y+3,w-6,mediaH-3);
  const real=this.approvedRaster(visual,approved,elapsedMs,reduced),raster=real??this.raster(visual.thumbnail),img=raster??this.thumbnail(visual.pixels);
  if(img){
   // Real licensed/approved thumbnails use smooth aspect-fit; pixel-art stays nearest.
   ctx.imageSmoothingEnabled=!!raster;
   if(raster)ctx.imageSmoothingQuality='high';
   const width=raster?.width??PREVIEW_W,height=raster?.height??PREVIEW_H;
   const scale=Math.min((w-6)/width,(mediaH-5)/height);
   const iw=width*scale,ih=height*scale;
   ctx.drawImage(img,x+(w-iw)*.5,y+3+(mediaH-5-ih)*.5,iw,ih);
   if(visual.kind==='video'){
    // Actual silent source frames remain unobscured. The small play
    // badge signals video type; legacy stills keep the centered mark.
    const d=Math.max(3,Math.min(w,h)*(real&&!reduced ? .095 : .18)),cx=real&&!reduced?x+8+d:x+w/2,cy=real&&!reduced?y+7+d:y+mediaH/2;
    ctx.fillStyle='#1a142ddd';ctx.beginPath();ctx.arc(cx,cy,d,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff2d8';ctx.beginPath();ctx.moveTo(cx-d*.3,cy-d*.55);ctx.lineTo(cx+d*.5,cy);ctx.lineTo(cx-d*.3,cy+d*.55);ctx.closePath();ctx.fill();
   }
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
  ctx.fillStyle='#fff2d8';ctx.font='700 '+Math.max(9,Math.round(10*s))+'px system-ui,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(DELIVERY_PREVIEW_COPY[locale][visual.kind],x+w/2,y+(mediaH+h)/2,w-6);
  if(remaining>0){
   const badge='+'+remaining,bw=Math.min(w*.65,Math.max(17,ctx.measureText(badge).width+6)),bh=Math.max(12,Math.min(16,h*.32));
   ctx.fillStyle='#171025f0';ctx.fillRect(x+w-bw-2,y+2,bw,bh);ctx.fillStyle='#ffdf9e';
   ctx.fillText(badge,x+w-bw/2-2,y+2+bh/2,bw-3);
  }
  ctx.restore();
 }
}
