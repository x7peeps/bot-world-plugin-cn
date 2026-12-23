import {readPhotoStudioSetting,type PhotoStudioSetting} from './photo-studio-backdrops.ts';
import {isSafeLiveDisplayText,LIVE_REPLY_MAX} from './live-reply-policy.ts';

/** Small opaque pixels, not a file path, URL, filename, raw photo or image metadata. */
export const PHOTO_MEDIA_STORE='bot-world:photo-media:v1';
export const PHOTO_PIXELS_W=36,PHOTO_PIXELS_H=24,PHOTO_PIXELS_BASE64=PHOTO_PIXELS_W*PHOTO_PIXELS_H*4/3;
export const PHOTO_PRODUCT_TITLE_MAX=24;
export const PHOTO_PRODUCT_SLOTS=[0,1,2] as const;
export type PhotoProductSlot=typeof PHOTO_PRODUCT_SLOTS[number];
export type PhotoMediaMode='demo'|'custom'|'off';
export type PhotoArtwork=Readonly<{approved:true;pixels:string}>;
export type PhotoProduct=PhotoArtwork&Readonly<{title:string;intro:string}>;
export type PhotoMediaStore=Readonly<{version:1;mode:PhotoMediaMode;gallery:PhotoArtwork|null;products:readonly [PhotoProduct|null,PhotoProduct|null,PhotoProduct|null];studio?:PhotoStudioSetting}>;
export type PhotoMediaView=Readonly<{mode:PhotoMediaMode;gallery?:PhotoArtwork;product?:PhotoProduct}>;
export type PhotoMediaCommand=Readonly<
  {op:'studio';setting:PhotoStudioSetting}|{op:'mode';mode:PhotoMediaMode}|{op:'gallery';image:PhotoArtwork|null}|{op:'product';slot:PhotoProductSlot;value:PhotoProduct|null}>;
const rec=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const mode=(v:unknown):v is PhotoMediaMode=>v==='demo'||v==='custom'||v==='off';
const pixels=(v:unknown):v is string=>typeof v==='string'&&v.length===PHOTO_PIXELS_BASE64&&/^[A-Za-z0-9+/]+$/.test(v);
const text=(v:unknown,max:number)=>typeof v==='string'&&v===v.trim()&&!/[\\/\n\r]/u.test(v)&&isSafeLiveDisplayText(v,max);
export function validPhotoDescription(title:unknown,intro:unknown):boolean{return text(title,PHOTO_PRODUCT_TITLE_MAX)&&text(intro,LIVE_REPLY_MAX);}
function readArtwork(v:unknown):PhotoArtwork|null{
  const r=rec(v);return r?.approved===true&&pixels(r.pixels)?{approved:true,pixels:r.pixels}:null;
}
function readProduct(v:unknown):PhotoProduct|null{
  const r=rec(v),art=readArtwork(r);
  return r&&art&&validPhotoDescription(r.title,r.intro)?{...art,title:r.title as string,intro:r.intro as string}:null;
}
const blank=():PhotoMediaStore=>({version:1,mode:'demo',gallery:null,products:[null,null,null]});
export function readPhotoMedia(v:unknown):PhotoMediaStore{
  const r=rec(v);
  if(r?.version!==1)return blank();
  const products=Array.isArray(r.products)?r.products:[];
  const studio=readPhotoStudioSetting(r.studio);
  return {version:1,mode:mode(r.mode)?r.mode:'demo',gallery:readArtwork(r.gallery),
    products:[readProduct(products[0]),readProduct(products[1]),readProduct(products[2])],...(studio?{studio}:{})};
}
export function readPhotoMediaCommand(v:unknown):PhotoMediaCommand|null{
  const r=rec(v);if(!r)return null;
  const count=Object.keys(r).length;
  if(r.op==='studio'&&count===2){const setting=readPhotoStudioSetting(r.setting);return setting?{op:'studio',setting}:null;}
  if(r.op==='mode'&&count===2&&mode(r.mode))return {op:'mode',mode:r.mode};
  if(r.op==='gallery'&&count===2){
    const image=readArtwork(r.image);
    if(r.image===null)return {op:'gallery',image:null};
    return image&&Object.keys(r.image as object).length===2?{op:'gallery',image}:null;
  }
  if(r.op==='product'&&count===3&&(r.slot===0||r.slot===1||r.slot===2)){
    const value=readProduct(r.value);
    if(r.value===null)return {op:'product',slot:r.slot,value:null};
    return value&&Object.keys(r.value as object).length===4?{op:'product',slot:r.slot,value}:null;
  }
  return null;
}
export function applyPhotoMedia(before:PhotoMediaStore,action:PhotoMediaCommand):PhotoMediaStore{
  if(action.op==='studio')return {...before,studio:action.setting};
  if(action.op==='mode')return {...before,mode:action.mode};
  if(action.op==='gallery')return {...before,gallery:action.image};
  const products=[...before.products] as [PhotoProduct|null,PhotoProduct|null,PhotoProduct|null];
  products[action.slot]=action.value;return {...before,products};
}
export function publicPhotoMedia(store:PhotoMediaStore,index?:number):PhotoMediaView{
  const items=store.products.filter((item):item is PhotoProduct=>!!item);
  const product=store.mode==='custom'&&typeof index==='number'&&Number.isSafeInteger(index)&&index>=0&&items.length?items[index%items.length]:null;
  return {mode:store.mode,...(store.gallery?{gallery:store.gallery}:{}),...(product?{product}:{})};
}
export function readPublicPhotoMedia(v:unknown,showProduct:boolean):PhotoMediaView|null{
  const r=rec(v);if(!r||!mode(r.mode))return null;
  const gallery=readArtwork(r.gallery),product=showProduct&&r.mode==='custom'?readProduct(r.product):null;
  return {mode:r.mode,...(gallery?{gallery}:{}),...(product?{product}:{})};
}
export function encodePhotoPixels(rgba:Uint8ClampedArray):string|null{
  if(rgba.length!==PHOTO_PIXELS_W*PHOTO_PIXELS_H*4)return null;
  const gold=new Uint8Array(PHOTO_PIXELS_W*PHOTO_PIXELS_H);
  for(let i=0,j=0;i<rgba.length;i+=4,j++){
    gold[j]=(rgba[i]&0xe0)|((rgba[i+1]&0xe0)>>3)|(rgba[i+2]>>6);
  }
  return btoa(String.fromCharCode(...gold));
}
export function decodePhotoPixels(data:unknown):Uint8ClampedArray|null{
  if(!pixels(data))return null;
  const src=atob(data),rgba=new Uint8ClampedArray(src.length*4);
  for(let i=0,p=0;i<src.length;i++,p+=4){
    const b=src.charCodeAt(i);rgba[p]=Math.round((b>>5)*255/7);rgba[p+1]=Math.round(((b>>2)&7)*255/7);
    rgba[p+2]=(b&3)*85;rgba[p+3]=255;
  }
  return rgba;
}
