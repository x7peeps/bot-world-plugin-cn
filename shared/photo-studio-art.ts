import type {OfficePoint} from './assets-catalog.ts';
import {PHOTO_STUDIO_GEOMETRY,PHOTO_STUDIO_SCENES,type PhotoStudioFrame,type PhotoStudioScene} from './photo-studio-backdrops.ts';

/** Small procedural 60x64 pixel paintings, originally drawn for Bot World.
 * All four can be cached, with no file load, decoding or real camera. */
export const PHOTO_STUDIO_ART_SIZE=[60,64] as const;
type Ink=CanvasRenderingContext2D;
const W=60,H=64;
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
  for(let n=-r;n<=r;n++){
    const a=Math.floor(Math.sqrt(r*r-n*n));rect(c,color,x-a,y+n,2*a+1,1);
  }
}
function spruce(c:Ink,x:number,y:number,scale:number,color:string,light:string){
  const h=14*scale;
  rect(c,'#62504a',x-scale,y-h+10*scale,2*scale,6*scale);
  for(let tier=0;tier<3;tier++){
    const t=y-h+tier*4*scale;
    for(let i=0;i<6*scale;i+=scale){
      const w=Math.floor(i/(2*scale))*scale+scale+tier*scale;
      rect(c,color,x-w,t+i,w*2+scale,scale);
      if((i/scale+tier)%3===2)rect(c,light,x-w,t+i,Math.max(scale,w),scale);
    }
  }
}
function stars(c:Ink,points:readonly (readonly [number,number])[],color:string){
  for(const [x,y] of points){rect(c,color,x,y,1,1);}
}
function sunset(c:Ink){
  rows(c,['#6b789a','#8d8aa8','#c391a4','#ddab95','#f3c896'],0,32);
  pixelOrb(c,'#ffe6ae',42,18,7);rect(c,'#fff1ce',40,13,5,2);
  for(const [x,y,w] of [[4,9,13],[10,15,10],[33,6,18],[45,27,10]] as const)rect(c,'#dfb1a5',x,y,w,1);
  profile(c,'#788097',[31,25,21,26,18,13,21,26,20,15,23,28,22,17,28],44);
  profile(c,'#535c72',[34,32,27,22,28,31,32,36,31,30,34,24,21,27,31],46);
  profile(c,'#34485a',[38,35,33,39,35,36,42,41,43,38,34,33,39,37,34],48);
  rows(c,['#779894','#6f9086','#527c77','#4e716a'],46,18);
  for(const [x,y,w]of [[39,47,14],[31,51,20],[38,54,14],[24,57,13],[32,61,18],[7,52,9]] as const)
    rect(c,'#d3b69b',x,y,w,1);
  profile(c,'#304b4a',[50,53,54,58,64,64,64,64,64,64,64,64,64,58,54],64);
  spruce(c,3,56,1,'#203f43','#47705c');spruce(c,56,61,1,'#284847','#52715a');
}
function garden(c:Ink){
  rows(c,['#9ac9b2','#b5d8bc','#dae5c9','#dfe2b7'],0,47);
  rect(c,'#bad4b1',7,5,46,38);
  rect(c,'#6b8b71',8,3,2,40);rect(c,'#6b8b71',50,3,2,40);
  rect(c,'#789d82',10,7,40,2);rect(c,'#a0ae8b',29,7,2,38);
  for(const [x,y]of [[0,10],[9,30],[44,5],[50,27],[57,13]] as const){
    for(let i=0;i<4;i++){pixelOrb(c,i%2?'#488568':'#4f9466',x+(i%2?2:-1),y+i*4,4-i%2);}
    rect(c,'#517153',x+1,y,1,18);
  }
  for(const [x,y]of [[13,16],[43,21],[7,35],[51,31],[18,11],[40,12]] as const){
    rect(c,'#f5de92',x,y,2,2);rect(c,'#fcf0c9',x+1,y,2,1);
  }
  rect(c,'#80947d',0,45,60,19);
  for(let y=46;y<64;y+=5)for(let x=0;x<60;x+=8)rect(c,((x/8+y)%2?'#a8b69b':'#b5c3a4'),x,y,7,4);
  rect(c,'#637e63',3,42,10,6);rect(c,'#c98b70',4,47,9,7);
  rect(c,'#825846',5,52,7,2);pixelOrb(c,'#537b57',8,39,7);
  rect(c,'#a7805b',47,47,10,8);rect(c,'#755f4d',48,53,8,2);pixelOrb(c,'#537b57',52,40,7);
}
function city(c:Ink){
  rows(c,['#283044','#343747','#53506a','#926c83','#c5989a'],0,38);
  pixelOrb(c,'#f2c9a6',44,13,6);pixelOrb(c,'#f7d8b6',44,13,4);
  stars(c,[[4,4],[13,7],[25,2],[32,17],[57,5],[19,20]],'#edd8b8');
  const buildings=[[0,7,26],[8,6,20],[15,8,29],[24,7,16],[32,6,30],[40,9,24],[50,10,19]] as const;
  for(const [i,[x,w,y]]of buildings.entries()){
    rect(c,i%2?'#39475d':'#303d53',x,y,w,50-y);
    rect(c,'#56657e',x,y,w,1);
    for(let a=x+2;a<x+w-1;a+=3)for(let b=y+4;b<48;b+=5)
      if((i+a+b)%4!==1)rect(c,(a+b)%3?'#e1be8c':'#91b6b2',a,b,2,2);
  }
  rect(c,'#283a49',25,12,1,4);rect(c,'#edc296',25,11,1,1);
  rect(c,'#423f55',0,50,60,14);
  for(let y=52;y<64;y+=4)rect(c,'#535166',0,y,60,1);
  for(const [x,y,w] of [[4,52,10],[8,57,9],[30,54,14],[37,61,15]] as const)rect(c,'#a5878d',x,y,w,1);
  for(const x of [3,56]){rect(c,'#6a6572',x,37,1,22);rect(c,'#e6c49f',x-2,37,5,3);rect(c,'#fff1b7',x-1,38,3,1);}
}
function snow(c:Ink){
  rows(c,['#718997','#95adbe','#c1d4db','#e6e7dc'],0,42);
  pixelOrb(c,'#fff1d1',16,13,5);
  profile(c,'#819baa',[36,28,24,29,16,21,32,26,14,21,29,24,22,31,34],49);
  profile(c,'#c3d2d1',[39,32,29,34,30,32,38,36,32,35,41,37,34,43,40],51);
  rows(c,['#e6e6dc','#d7dcdb','#c6d4d7'],48,16);
  for(const [x,y] of [[4,43],[9,47],[48,44],[55,48]] as const)spruce(c,x,y+6,1,'#54787c','#d5e0d9');
  rect(c,'#725e5f',38,42,11,10);rect(c,'#c28b76',39,44,9,8);rect(c,'#d8c3ba',37,41,13,2);
  rect(c,'#e4ded1',39,39,9,2);rect(c,'#f4d49b',44,45,3,3);
  stars(c,[[2,11],[7,4],[26,9],[30,17],[54,10],[47,25],[22,28],[10,31]],'#f4f2e8');
  for(const [x,y,w] of [[12,54,9],[18,58,16],[36,55,9],[40,62,10]] as const)rect(c,'#b6c7cf',x,y,w,1);
}
const art:Readonly<Record<PhotoStudioScene,(c:Ink)=>void>>={sunset,garden,city,snow};
export function paintPhotoStudioArt(c:Ink,scene:PhotoStudioScene){
  art[scene]?.(c);
}
const surfaces=new Map<PhotoStudioScene,HTMLCanvasElement>();
function getSurface(scene:PhotoStudioScene):HTMLCanvasElement|null{
  const old=surfaces.get(scene);if(old)return old;
  if(typeof document==='undefined'||!PHOTO_STUDIO_SCENES.includes(scene))return null;
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');if(!c)return null;
  paintPhotoStudioArt(c,scene);surfaces.set(scene,canvas);return canvas;
}
const draw=(c:Ink,scene:PhotoStudioScene,[l,t,r,b]:PixelRect)=>{
  const image=getSurface(scene);
  if(image)c.drawImage(image,l,t,r-l,b-t);
  else{c.save();c.translate(l,t);c.scale((r-l)/W,(b-t)/H);paintPhotoStudioArt(c,scene);c.restore();}
};
/** Draw over the empty fixed frame, before actor sprites. Crossfade only
 * the four bounded paintings, never approved photographs or product cards. */
export function paintPhotoStudioBackdrop(c:Ink,anchor:OfficePoint,frame:PhotoStudioFrame,sceneLabel?:string){
  const [l,t,r,b]=PHOTO_STUDIO_GEOMETRY.backdrop;
  c.save();c.translate(...anchor);c.beginPath();c.rect(l,t,r-l,b-t);c.clip();
  c.imageSmoothingEnabled=false;draw(c,frame.scene,[l,t,r,b]);
  if(frame.next&&frame.mix>0){c.globalAlpha*=frame.mix;draw(c,frame.next,[l,t,r,b]);}
  c.restore();
  if(sceneLabel){c.save();c.translate(...anchor);rect(c,'#2f303bd9',l+3,t+3,Math.min(72,r-l-6),11);
    c.fillStyle='#f9e6ca';c.font='600 7.5px system-ui,sans-serif';c.textAlign='left';c.textBaseline='middle';
    c.fillText(sceneLabel,l+6,t+8.5,Math.min(66,r-l-12));c.restore();}
}
