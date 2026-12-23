import {decodePhotoPixels,PHOTO_PIXELS_H,PHOTO_PIXELS_W,type PhotoArtwork} from './photo-media.ts';

const cache=new Map<string,HTMLCanvasElement>();
function source(image:PhotoArtwork):HTMLCanvasElement|null{
  const old=cache.get(image.pixels);if(old)return old;
  if(typeof document==='undefined')return null;
  const rgba=decodePhotoPixels(image.pixels);if(!rgba)return null;
  const canvas=document.createElement('canvas');canvas.width=PHOTO_PIXELS_W;canvas.height=PHOTO_PIXELS_H;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const data=ctx.createImageData(PHOTO_PIXELS_W,PHOTO_PIXELS_H);
  data.data.set(rgba);ctx.putImageData(data,0,0);
  if(cache.size>=6){const key=cache.keys().next().value;if(key!==undefined)cache.delete(key);}
  cache.set(image.pixels,canvas);return canvas;
}
export function paintPhotoArtwork(ctx:CanvasRenderingContext2D,image:PhotoArtwork|undefined,x:number,y:number,w:number,h:number):boolean{
  if(!image)return false;
  const canvas=source(image);if(!canvas)return false;
  const s=Math.min(w/PHOTO_PIXELS_W,h/PHOTO_PIXELS_H),sw=PHOTO_PIXELS_W*s,sh=PHOTO_PIXELS_H*s;
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.drawImage(canvas,x+(w-sw)/2,y+(h-sh)/2,sw,sh);ctx.restore();return true;
}
