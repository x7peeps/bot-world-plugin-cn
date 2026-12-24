import {PHOTO_EXHIBIT_COPY,PHOTO_PLACEMENT_COPY,PHOTO_MEDIA_COPY,PHOTO_STUDIO_COPY} from './i18n-photo-scene.ts';
export {PHOTO_PLACEMENT_COPY} from './i18n-photo-scene.ts';
import {PHOTO_STUDIO_GEOMETRY} from './photo-studio-backdrops.ts';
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
  ctx.save();ctx.translate(...anchor);ctx.beginPath();ctx.rect(0,0,205,180);ctx.clip();
  const stroke=(ink:string,points:readonly (readonly [number,number])[],width=2)=>{
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();for(const [i,p]of points.entries())i?ctx.lineTo(...p):ctx.moveTo(...p);ctx.stroke();
  };
  const studio=PHOTO_STUDIO_COPY[locale],metal=night?'#665d63':'#8a7a73';
  // Matte raised stage, dark modular deck and a warm trim. Existing visitor
  // floor marks and card footprint stay outside the equipment.
  const dark=night?'#25242b':'#3d353f',edge=night?'#65505a':'#78606c',deck=night?'#39303d':'#5c505a';
  box('#221e2848',7,112,121,53);box('#292630',9,108,117,51);
  box(dark,8,105,119,50);box(deck,10,106,115,45);box(edge,11,107,113,1);
  for(let x=21;x<=124;x+=26){stroke('#302d37',[[x,110],[x-10,150]],1);}
  box('#302d36',10,130,115,1);box('#302e36',9,150,117,3);
  box('#c89c62',9,153,117,2);box('#332832',9,156,117,3);
  // Panoramic flat LED panel in a graphite plum frame, with two steel feet.
  box('#211d28',12,22,116,62);box(edge,13,23,114,60);
  box('#242531',14,24,112,58);box('#1b2031',16,26,108,54);
  box('#aa8792',13,23,114,1);box('#74c8d5',119,81,4,1);
  for(const x of [22,108]){
    box('#24232c',x,84,8,11);box(metal,x+1,85,2,8);
    box('#302a33',x-2,93,14,7);box('#77666b',x-1,93,12,2);
  }
  // Symmetric studio panel lights on floor stands with warm, static highlights.
  const light=(x:number,right:boolean)=>{
    box('#2b242d',x,84,13,10);box(edge,x+1,85,11,8);
    box('#ffca78',x+2,86,9,6);box('#ffe4a2',x+3,87,7,4);
    for(let a=x+3;a<x+10;a+=3)box('#d9a769',a,87,1,4);
    box('#38323b',x+5,94,3,5);stroke('#27252d',[[x+6,99],[x+6,123]],2.5);
    stroke('#2a2730',[[x+6,120],[x+1,129]],2);stroke('#2a2730',[[x+6,120],[x+12,129]],2);
    stroke(metal,[[x+6,101],[x+6,120]],1);box('#b3885b',x+5,116,2,1);
    // No animated flashing or full-screen overlay; this is part of the cached prop.
    box(right?'#c8a16d28':'#f3c98c28',right?x-6:x+8,106,12,8);
  };
  light(3,false);light(113,true);
  for(const x of [15,52,89]){
    box('#dec58d',x-7,171,5,1);box('#dec58d',x-7,171,1,3);
    box('#dec58d',x+2,171,5,1);box('#dec58d',x+6,171,1,3);
  }
  label(words.title,15,8,10.5,'#fff0cf',700);
  // Keep the authorised photography as its own side gallery. It never
  // becomes part of the rotating set or disappears behind the product card.
  const [gl,gt,gr,gb]=PHOTO_STUDIO_GEOMETRY.gallery;
  box(wood[0],gl-2,gt-2,gr-gl+4,gb-gt+3);
  box(wood[2],gl,gt,gr-gl,37);box('#302b32',gl+2,gt+2,gr-gl-4,33);
  const custom=paintPhotoArtwork(ctx,artwork,gl+3,gt+3,gr-gl-6,31);
  if(!custom){ctx.save();ctx.translate(gl+3,gt+3);ctx.scale((gr-gl-6)/103,31/48);pixelLandscape(ctx,0,0);ctx.restore();}
  label(custom?PHOTO_MEDIA_COPY[locale].galleryCredit:studio.gallery,gl+2,gt+42,6,'#f3d8a7',600);
  // Pixel prop at the front-right edge, facing toward the three visitor
  // seats (its lens points diagonally left/up toward the backdrop).
  const [cl,ct,cr,cb]=PHOTO_STUDIO_GEOMETRY.camera;
  box('#231e2445',cl+6,cb-4,cr-cl-9,3);
  stroke('#211e23',[[164,ct+14],[146,cb-3]],3);
  stroke('#211e23',[[164,ct+14],[182,cb-3]],3);
  stroke('#4b4445',[[164,ct+12],[171,cb-4]],2.6);
  stroke(metal,[[163,ct+15],[149,cb-4]],1);
  stroke(metal,[[166,ct+15],[180,cb-4]],1);
  box('#655b54',155,ct+14,18,3);box('#2e2830',158,ct+12,12,4);
  box('#22262f',154,ct+2,27,12);box('#8b8079',155,ct+1,25,2);
  box('#374452',155,ct+4,24,8);box('#18232d',168,ct+4,11,7);
  box('#5f7b78',169,ct+5,8,4);box('#8fb2aa',170,ct+5,5,1);
  box('#282e38',148,ct+4,8,8);box('#171c26',143,ct+3,7,9);
  box('#73848a',143,ct+4,3,6);box('#bccac0',143,ct+5,1,3);
  box('#35333d',163,ct,11,4);box('#bda58a',166,ct,5,1);
  box('#e4bd87',158,ct+5,2,2);
  box('#4d4847',144,cb-3,6,2);box('#4d4847',179,cb-3,6,2);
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
