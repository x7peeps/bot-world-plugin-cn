import {PHOTO_EXHIBIT_COPY,PHOTO_PLACEMENT_COPY,PHOTO_MEDIA_COPY} from './i18n-photo-scene.ts';
export {PHOTO_PLACEMENT_COPY} from './i18n-photo-scene.ts';
import {PHOTO_HOME} from './photo-layout-contract.ts';
import {paintPhotoArtwork} from './photo-media-paint.ts';
import type {PhotoArtwork} from './photo-media.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

/** Base footprint of the old lower cupboard and the local floor swatch used to restore it. */
const FRAME=[655,470,860,650] as const;
const SAMPLE=[665,402,845,468] as const;

function pixelLandscape(ctx:CanvasRenderingContext2D,x:number,y:number){
  const box=(color:string,l:number,t:number,w:number,h:number)=>{ctx.fillStyle=color;ctx.fillRect(x+l,y+t,w,h);};
  box('#40536a',0,0,103,48);
  box('#637086',0,0,103,13);box('#a77f79',0,13,103,8);
  box('#d8a47b',61,10,10,10);box('#d8a47b',63,8,6,14);box('#edd1a4',64,10,5,4);
  const hills=[21,17,18,13,9,13,19,15,11,16,21,24,27,21,16,10,6,11,17,21,24,27,23,21,26,29];
  for(const [i,h] of hills.entries()) box(i%3===0?'#374552':'#3b4951',i*4,10+h,Math.min(4,103-i*4),38-h);
  box('#4e655e',0,39,103,9);box('#667b6c',0,41,102,2);box('#8d9a80',42,44,31,1);
  box('#b1a280',22,44,10,1);box('#b0b499',61,42,20,1);
}

export type PhotoExhibitStyle=Readonly<{locale:UiLocale;night:boolean;anchor?:OfficePoint;artwork?:PhotoArtwork}>;

/** Local pixel art and the existing map's rug. Called when the backdrop
 * cache is rebuilt, not by a per-actor or per-frame animation. */
export function paintPhotoExhibit(ctx:CanvasRenderingContext2D,backdrop:HTMLImageElement,{locale,night,anchor=PHOTO_HOME,artwork}:PhotoExhibitStyle){
  const [l,t,r,b]=FRAME,[sl,st,sr,sb]=SAMPLE;
  const w=backdrop.naturalWidth,h=backdrop.naturalHeight;
  const box=(color:string,x:number,y:number,wide:number,tall:number)=>{ctx.fillStyle=color;ctx.fillRect(x,y,wide,tall);};
  const words=PHOTO_EXHIBIT_COPY[locale];
  const wood=night?['#322c2d','#4b3a35','#81613f'] as const:['#604336','#7f5641','#ac7f55'] as const;
  const label=(text:string,x:number,y:number,size:number,color:string,weight=600)=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui, sans-serif';
    ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(text,x,y);
  };
  ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
  ctx.imageSmoothingEnabled=false;
  box('#453f32',l,t,r-l,b-t);
  if(w>0&&h>0){
    const sx=w/1376,sy=h/768;
    ctx.drawImage(backdrop,sl*sx,st*sy,(sr-sl)*sx,(sb-st)*sy,l,t,r-l,b-t);
  }
  ctx.restore();
  ctx.save();ctx.translate(anchor[0]-PHOTO_HOME[0],anchor[1]-PHOTO_HOME[1]);
  ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
  box('#211d1b',663,483,190,151);
  box(wood[0],666,480,184,147);
  box(wood[1],667,482,180,141);
  box(wood[2],667,482,181,2);
  box(wood[0],670,502,174,61);
  box(wood[2],674,505,110,55);
  box('#211c20',677,507,106,51);
  const custom=paintPhotoArtwork(ctx,artwork,678,508,103,48);
  if(!custom)pixelLandscape(ctx,678,508);
  // Secondary miniature print; physically part of the display, not a product.
  box('#211c20',788,506,52,49);
  box(wood[2],789,507,50,46);
  box('#2e3546',792,510,44,39);
  box('#555066',792,510,44,14);
  box('#c89277',820,515,6,6);
  box('#515062',792,524,44,8);
  box('#354955',792,532,44,8);
  box('#395950',792,540,44,9);
  box('#959573',800,544,13,1);
  box(wood[2],670,568,172,2);
  box(wood[0],670,570,171,34);
  box('#574f3d',666,606,182,17);
  box('#655941',667,607,178,13);
  box(wood[2],666,623,182,2);
  box(wood[0],666,625,182,4);
  box('#3d362e',670,631,96,7);
  label(words.title,678,493,11,'#f8e4b6',700);
  label(custom?PHOTO_MEDIA_COPY[locale].galleryCredit:words.subtitle,674,581,8,'#d0a773');
  if(!custom)label(words.detail,792,574,8,'#d0a773');
  ctx.restore();
}

export function photoGripPart([x,y]:OfficePoint,[px,py]:OfficePoint):'grab'|'reset'|null{
  const dx=px-x,dy=py-y;
  if(dx>=11&&dx<=34&&dy>=11&&dy<=35)return 'grab';
  if(dx>=170&&dx<=197&&dy>=141&&dy<=165)return 'reset';
  return null;
}
export function paintPhotoGrip(ctx:CanvasRenderingContext2D,[x,y]:OfficePoint,guide?:'valid'|'invalid'){
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#efd390';
  for(const col of [13,17])for(const row of [15,19])ctx.fillRect(col,row,2,2);
  ctx.fillStyle='#442f28';ctx.fillRect(174,143,21,17);
  ctx.fillStyle='#efd390';ctx.fillRect(180,147,10,2);ctx.fillRect(180,147,2,9);ctx.fillRect(182,153,8,2);
  if(guide){ctx.strokeStyle=guide==='valid'?'#c3ee9b':'#ff968f';ctx.lineWidth=2;ctx.strokeRect(8,9,190,156);}
  ctx.restore();
}
