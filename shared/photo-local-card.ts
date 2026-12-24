import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {PHOTO_LOCAL_CARD,PHOTO_MEDIA_COPY} from './i18n-photo-scene.ts';
export {PHOTO_LOCAL_CARD} from './i18n-photo-scene.ts';
import {paintPhotoArtwork} from './photo-media-paint.ts';
import type {PhotoProduct} from './photo-media.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

export const PHOTO_LOCAL_CARD_SCALE=.73;
/** Draw only an approved bounded product or the labeled in-package example. No commerce or platform action. */
export function paintPhotoLocalCard(ctx:CanvasRenderingContext2D,[x,y]:OfficePoint,locale:UiLocale,product?:PhotoProduct,waiting=false){
  const copy=PHOTO_LOCAL_CARD[locale];
  const rect=(ink:string,l:number,t:number,w:number,h:number)=>{ctx.fillStyle=ink;ctx.fillRect(l,t,w,h);};
  const text=(content:string,ty:number,max:number,size:number,bold=false)=>{
    ctx.fillStyle='#f0dbb7';ctx.font=(bold?700:500)+' '+size+'px system-ui,sans-serif';
    ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(content,5,ty,max);
  };
  ctx.save();ctx.translate(x,y);ctx.scale(PHOTO_LOCAL_CARD_SCALE,PHOTO_LOCAL_CARD_SCALE);
  rect('#2b211e',-1,-1,74,56);rect('#a37a5c',0,0,72,54);rect('#4d382d',2,2,68,50);
  if(product){
    rect('#221b20',40,4,29,21);
    paintPhotoArtwork(ctx,product,41,5,27,19);
    text(PHOTO_MEDIA_COPY[locale].card,7,34,6.6,true);
    text(product.title,17,33,6.7,true);
    ctx.font='500 5.6px system-ui,sans-serif';
    const parts:string[]=[];let row='';
    for(const character of product.intro){
      if(row&&ctx.measureText(row+character).width>62){parts.push(row);row='';}
      row+=character;
    }
    if(row)parts.push(row);
    if(parts.length>5)parts.splice(4,parts.length-4,parts.slice(4).join(''));
    parts.forEach((line,i)=>text(line.trim(),28+5.2*i,62,5.6));
    ctx.restore();return;
  }
  if(waiting){
    rect('#b08c69',20,10,32,19);rect('#4c3a2f',22,12,28,15);rect('#8e7964',28,16,16,7);
    text(LIVE_CONTENT_COPY[locale].catalogWaiting,37,62,6.7,true);
    text(LIVE_CONTENT_COPY[locale].catalogOffline,45,62,5.8);
    ctx.restore();return;
  }
  rect('#b08c69',5,12,62,19);
  rect('#513d36',15,26,40,2);rect('#745747',18,20,34,5);
  rect('#e9bd82',19,19,32,2);rect('#4a332f',19,26,7,3);rect('#4a332f',45,26,7,3);
  text(copy.label,7,62,6.6,true);
  text(copy.title,36,62,7.3,true);
  text(copy.intro,45,62,6.0);
  ctx.restore();
}
