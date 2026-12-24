import type {OfficePoint} from './assets-catalog.ts';
import {PHOTO_STUDIO_GEOMETRY,PHOTO_STUDIO_SCENES,PHOTO_STUDIO_CUSTOM,STUDIO_PIXELS_W,STUDIO_PIXELS_H,decodeStudioPixels,isStudioCustomScene,type StudioArt,type PhotoStudioFrame,type PhotoStudioScene,type PhotoStudioRef} from './photo-studio-backdrops.ts';

/** Original panoramic 2:1 pixel paintings; the same aspect as imported tiles. */
export const PHOTO_STUDIO_ART_SIZE=[STUDIO_PIXELS_W,STUDIO_PIXELS_H] as const;
type Ink=CanvasRenderingContext2D;
const W=STUDIO_PIXELS_W,H=STUDIO_PIXELS_H;
type PixelRect=readonly [number,number,number,number];
const rect=(c:Ink,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
const rows=(c:Ink,colors:readonly string[],top:number,height:number)=>{
  for(const [i,color]of colors.entries())rect(c,color,0,top+Math.floor(i*height/colors.length),W,
    Math.floor((i+1)*height/colors.length)-Math.floor(i*height/colors.length));
};
function profile(c:Ink,color:string,points:readonly number[],base:number){
  for(const [i,y]of points.entries()){
    const x=Math.floor(i*W/points.length),next=Math.floor((i+1)*W/points.length);
    if(y<base)rect(c,color,x,y,next-x,base-y);
  }
}
function pixelOrb(c:Ink,color:string,x:number,y:number,r:number){
  for(let n=-r;n<=r;n++){const a=Math.floor(Math.sqrt(r*r-n*n));rect(c,color,x-a,y+n,2*a+1,1);}
}
function spruce(c:Ink,x:number,y:number,color:string,light:string){
  rect(c,'#62504a',x,y-3,1,3);
  for(let i=0;i<7;i++){const w=1+Math.floor(i/2);rect(c,color,x-w,y-9+i,w*2+1,1);if(i%2===1)rect(c,light,x-w,y-9+i,w,1);}
}
function stars(c:Ink,points:readonly (readonly [number,number])[],color:string){for(const [x,y] of points)rect(c,color,x,y,1,1);}
function sunset(c:Ink){
  rows(c,['#616692','#837fa3','#a786a4','#d0a198','#efb88b'],0,20);
  pixelOrb(c,'#ffe6ae',41,9,5);
  for(const [x,y,w] of [[4,5,13],[10,9,10],[28,3,15],[45,14,10]] as const)rect(c,'#ddaba5',x,y,w,1);
  profile(c,'#77819a',[17,14,12,10,14,11,8,12,15,11,14,17,13,9,15],22);
  profile(c,'#535c76',[20,18,15,13,16,19,17,18,17,13,15,16,17,18,19],24);
  rows(c,['#7d9997','#688d89','#587c77'],22,8);
  for(const [x,y,w]of [[39,22,8],[31,24,18],[37,26,15],[28,28,22],[3,25,11]] as const)rect(c,'#d3b69b',x,y,w,1);
  profile(c,'#304b4a',[22,24,26,28,30,30,30,30,30,30,30,29,26,25,23],30);
  spruce(c,3,28,'#203f43','#47705c');spruce(c,54,29,'#284847','#52715a');
}
function garden(c:Ink){
  rows(c,['#94beac','#bed5b6','#e9dfba'],0,22);
  rect(c,'#b7d3b0',10,2,40,21);rect(c,'#789b7b',11,3,1,21);rect(c,'#789b7b',48,3,1,21);
  rect(c,'#a3b79a',12,4,36,1);rect(c,'#97ad8e',28,4,2,20);
  for(const [x,y]of [[2,4],[13,10],[44,3],[52,10],[58,4]] as const){
    for(let i=0;i<4;i++)pixelOrb(c,i%2?'#488568':'#4f9466',x+(i%2?1:-1),y+i*3,2+i%2);
  }
  stars(c,[[4,6],[11,9],[13,12],[45,9],[50,10],[55,8],[17,6],[43,5]],'#ead4de');
  rect(c,'#879b80',0,22,60,8);
  for(let y=22;y<30;y+=3)for(let x=0;x<60;x+=7)rect(c,((x/7+y)%2?'#b1b69a':'#d0c6a4'),x,y,6,2);
  rect(c,'#9a624e',4,24,7,4);pixelOrb(c,'#5b835d',8,21,4);
  rect(c,'#a7805b',47,24,8,4);pixelOrb(c,'#4c7859',51,20,4);
}
function city(c:Ink){
  rows(c,['#28316b','#363879','#554587','#76538f','#956da2','#ad81a6','#9c729e'],0,22);
  for(let y=-4;y<=4;y+=.5){const a=Math.floor(Math.sqrt(Math.max(0,17-y*y))*2)/2;rect(c,'#ffda90',38-a,7+y,2*a+.5,.5);}
  rect(c,'#ffebaf',36,5,4,2);rect(c,'#edba7c',40,8,1.5,.5);rect(c,'#ffe8a6',37,9,3,.5);
  for(const [x,y,w]of [[3,4,11],[17,8,7],[29,9,9],[49,5,6],[51,13,9]] as const){
    rect(c,'#996eac',x,y+1,w,1);rect(c,'#b184b4',x+2,y,w-4,1);
  }
  stars(c,[[4,2],[13,5],[25,3],[33,1],[47,3],[57,5],[19,10]],'#f1d7ae');
  const buildings=[[0,5,16],[6,5,13],[12,5,19],[18,5,15],[24,5,11],[30,5,17],[36,5,18],[42,7,15],[50,5,10],[56,4,16]] as const;
  for(const [i,[x,w,y]]of buildings.entries()){
    rect(c,i%2?'#363763':'#383665',x,y,w,25-y);
    rect(c,i%3?'#5c5287':'#655584',x,y,w,1);
    for(let a=x+1;a<x+w-1;a+=2)for(let b=y+2;b<24;b+=3)
      if((i+a+b)%4!==1){rect(c,b%2?'#f0bc8c':'#da99a4',a,b,1.25,.9);rect(c,'#ffe3b2',a,b,.5,.5);}
    for(let a=x+.5;a<x+w-.5;a+=2)rect(c,'#615288',a,y+.5,.5,.5);
  }
  rect(c,'#463f77',26,7,1,4);rect(c,'#dda1b1',26,6,1,1);
  rect(c,'#4a447a',52,6,1,5);rect(c,'#e8adbd',52,4,1,2);
  rows(c,['#56528b','#4a4d8a','#414b83','#37416f'],25,5);
  for(const [x,y,w]of [[4,26,8],[8,28,9],[17,25,7],[24,27,12],[33,26,8],[36,28,9],[43,26,7]] as const){
    rect(c,y%2?'#9c81ae':'#d8a6a7',x,y,w,1);
  }
  profile(c,'#2d3d68',[19,21,24,26,30,30,30,30,30,30,30,30,30,30,27,24,21,20,18,17],30);
  rect(c,'#49618b',1,24,2,2);rect(c,'#405b86',5,26,2,2);rect(c,'#435884',56,22,2,2);rect(c,'#48628c',58,20,2,2);
  for(const [x,y,w]of [[7,26.5,8],[19,27.5,5],[27,26.5,8],[33,28.5,9],[43,27.5,8]] as const)rect(c,'#e5acb4',x,y,w,.5);
}
function snow(c:Ink){
  rows(c,['#738ba6','#9db3c7','#c2d5dc','#e3e5df'],0,21);
  pixelOrb(c,'#fff1d1',15,6,4);
  profile(c,'#819baa',[18,15,12,7,11,14,16,12,8,12,17,14,12,17,18],25);
  profile(c,'#c3d2d1',[20,16,15,13,17,16,19,17,18,19,21,18,19,22,20],26);
  rows(c,['#e6e6dc','#d7dcdb','#c5d3d6'],23,7);
  for(const [x,y] of [[4,25],[9,27],[49,25],[55,28]] as const)spruce(c,x,y,'#54787c','#b8ced1');
  rect(c,'#886962',37,22,8,4);rect(c,'#c9947e',38,23,6,3);rect(c,'#e3dbcb',36,21,10,1);
  rect(c,'#e4ded1',38,20,6,1);rect(c,'#f4d49b',42,23,2,2);
  stars(c,[[2,6],[7,4],[26,3],[30,8],[54,4],[47,10],[22,12],[10,13]],'#f4f2e8');
  for(const [x,y,w] of [[12,26,9],[18,28,16],[36,27,9],[40,29,10]] as const)rect(c,'#b6c7cf',x,y,w,1);
}
const art:Readonly<Record<PhotoStudioScene,(c:Ink)=>void>>={sunset,garden,city,snow};
export function paintPhotoStudioArt(c:Ink,scene:PhotoStudioScene){art[scene]?.(c);}
const surfaces=new Map<PhotoStudioScene,HTMLCanvasElement>(),imported=new Map<string,HTMLCanvasElement>();
function getSurface(scene:PhotoStudioScene):HTMLCanvasElement|null{
  const old=surfaces.get(scene);if(old)return old;
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*2;
  const c=canvas.getContext('2d');if(!c)return null;
  c.scale(2,2);paintPhotoStudioArt(c,scene);surfaces.set(scene,canvas);return canvas;
}
function approvedSurface(pixels:string|undefined):HTMLCanvasElement|null{
  if(!pixels||typeof document==='undefined')return null;
  const old=imported.get(pixels);if(old)return old;
  const rgba=decodeStudioPixels(pixels);if(!rgba)return null;
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');if(!c)return null;
  const data=c.createImageData(W,H);data.data.set(rgba);c.putImageData(data,0,0);
  if(imported.size>=6)imported.delete(imported.keys().next().value!);
  imported.set(pixels,canvas);return canvas;
}
const draw=(c:Ink,ref:PhotoStudioRef,[l,t,r,b]:PixelRect,custom?:StudioArt)=>{
  const customRef=isStudioCustomScene(ref),fallback=customRef?PHOTO_STUDIO_SCENES[PHOTO_STUDIO_CUSTOM.indexOf(ref)]:ref;
  const image=(customRef?approvedSurface(custom?.[ref]?.pixels):null)??getSurface(fallback);
  if(image)c.drawImage(image,l,t,r-l,b-t);
  else{c.save();c.translate(l,t);c.scale((r-l)/W,(b-t)/H);paintPhotoStudioArt(c,fallback);c.restore();}
};
/** Paint only the LED aperture. No gallery, product card, input UI or camera feed in this layer. */
export function paintPhotoStudioBackdrop(c:Ink,anchor:OfficePoint,frame:PhotoStudioFrame,_sceneLabel?:string,custom?:StudioArt){
  const [l,t,r,b]=PHOTO_STUDIO_GEOMETRY.backdrop;
  c.save();c.translate(...anchor);c.beginPath();c.rect(l,t,r-l,b-t);c.clip();
  c.imageSmoothingEnabled=false;draw(c,frame.scene,[l,t,r,b],custom);
  if(frame.next&&frame.mix>0){c.save();c.globalAlpha*=frame.mix;draw(c,frame.next,[l,t,r,b],custom);c.restore();}
  // Discreet mullions remain physically fixed while all three panels share the scene.
  for(const x of [l+(r-l)/3,l+(r-l)*2/3])rect(c,'#171927a0',x,t,1,b-t);
  rect(c,'#b8d6ff28',l,t,r-l,1);
  c.restore();
}
