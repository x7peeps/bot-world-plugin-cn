import {PHOTO_EXHIBIT_COPY,PHOTO_PLACEMENT_COPY} from './i18n-photo-scene.ts';
export {PHOTO_PLACEMENT_COPY} from './i18n-photo-scene.ts';
import {PHOTO_STUDIO_GEOMETRY} from './photo-studio-backdrops.ts';
import {PHOTO_HOME} from './photo-layout-contract.ts';
import {paintPhotoArtwork} from './photo-media-paint.ts';
import type {PhotoArtwork} from './photo-media.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

/** Base footprint of the old lower cupboard and the local floor swatch used to restore it. */
// The cabinet was entirely on the rug. Preserve the authored wood transition
// beside it, restore only the silhouette, and sample rug pixels at native scale.
const FRAME=[640,449,844,676] as const;
const SAMPLE=[651,397,843,458] as const;
// Local, irregular silhouette including the old cabinet's cast shadow.
// The green carpet has a distinct gold border at x=834..842; only the
// occluded part of that border is reconstructed, at the original x coords.
const DAMAGE:readonly OfficePoint[]=[[642,509],[648,488],[661,472],[681,463],[700,451],[722,453],
  [746,474],[759,480],[777,474],[826,475],[838,490],[843,510],[843,647],
  [831,666],[799,672],[682,672],[650,659],[641,640]];
const floorCache=new WeakMap<HTMLImageElement,HTMLCanvasElement>();
function smooth(a:number){a=Math.max(0,Math.min(1,a));return a*a*(3-2*a);}
function damageOpacity(x:number,y:number){
  let inside=false,nearest=Infinity;
  for(let i=0,j=DAMAGE.length-1;i<DAMAGE.length;j=i++){
    const [a,b]=DAMAGE[i],[c,d]=DAMAGE[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    const dx=c-a,dy=d-b,m=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    nearest=Math.min(nearest,Math.hypot(x-a-dx*m,y-b-dy*m));
  }
  return inside?smooth(nearest/11):0;
}
const reflect=(n:number,size:number)=>{const t=((n%(2*size))+2*size)%(2*size);return t<size?t:2*size-t-1;};
function rugRepair(bg:HTMLImageElement):HTMLCanvasElement|null{
  const cached=floorCache.get(bg);if(cached)return cached;
  if(typeof document==='undefined'||!bg.naturalWidth||!bg.naturalHeight)return null;
  const [l,t,r,b]=FRAME,w=r-l,h=b-t;
  try{
    const swatch=document.createElement('canvas');swatch.width=240;swatch.height=319;
    const sc=swatch.getContext('2d',{willReadFrequently:true});if(!sc)return null;
    const sx=bg.naturalWidth/1376,sy=bg.naturalHeight/768;
    // Native carpet donors and the intact edge above/below the cabinet. No
    // scaled replacement artwork and no external file are involved.
    sc.drawImage(bg,612*sx,389*sy,240*sx,319*sy,0,0,240,319);
    const src=sc.getImageData(0,0,240,319).data;
    const pixel=(x:number,y:number,k:number)=>src[(Math.max(0,Math.min(318,y-389))*240+Math.max(0,Math.min(239,x-612)))*4+k];
    const mean=(x:number,y:number,k:number,rx:number,ry:number)=>{
      let sum=0,n=0;for(let j=-ry;j<=ry;j+=2)for(let i=-rx;i<=rx;i+=2){sum+=pixel(x+i,y+j,k);n++;}
      return sum/n;
    };
    const texture=document.createElement('canvas');texture.width=w;texture.height=h;
    const out=texture.getContext('2d');if(!out)return null;
    const data=out.createImageData(w,h);
    // Precompute smoothly varying local lighting and native carpet detail.
    // Keep motif scale constant; reflected donor strips avoid hard tile joins.
    // The rectangular output has an irregular, feathered alpha silhouette,
    // so clean green floor pixels and the transition on the right stay put.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=l+x,dy=t+y,edge=smooth((dx-827)/5);
      const row=410+reflect(dy-451,43),col=650+reflect(dx-650,176);
      const v=smooth((dy-453)/217),u=smooth((dx-645)/180);
      const blend=smooth((dy-499)/12)*(1-smooth((dy-648)/16));
      const alpha=Math.max(damageOpacity(dx,dy)*(1-edge),blend*edge);
      if(alpha<=0)continue;
      const off=(y*w+x)*4;
      for(let k=0;k<3;k++){
        const top=mean(dx,445,k,5,5),
          bottom=mean(dx,675,k,5,5),
          left=mean(638,Math.max(453,Math.min(675,dy)),k,4,7);
        const topLeft=mean(651,445,k,6,5),bottomLeft=mean(651,675,k,6,5);
        const detail=pixel(col,row,k)-mean(col,row,k,5,5);
        // Match the original diagonal light gradient at the side; its
        // boundary values are already contained in the vertical blend.
        const base=top*(1-v)+bottom*v+(left-(topLeft*(1-v)+bottomLeft*v))*(1-u)*.86;
        const inner=Math.max(0,Math.min(255,base+detail*.98));
        // Rebuild the actual stripe luminance from that same column. A 2D
        // blurred crop would smear the gold line and leave a discontinuity.
        const lineTop=mean(dx,492,k,0,4),lineBottom=mean(dx,667,k,0,4);
        const vertical=smooth((dy-499)/165),stripe=lineTop*(1-vertical)+lineBottom*vertical;
        data.data[off+k]=Math.max(0,Math.min(255,inner*(1-edge)+stripe*edge));
      }
      data.data[off+3]=Math.round(255*alpha);
    }
    out.putImageData(data,0,0);floorCache.set(bg,texture);return texture;
  }catch{return null;}
}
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

export type PhotoExhibitStyle=Readonly<{locale:UiLocale;night:boolean;anchor?:OfficePoint;artwork?:PhotoArtwork;floorRestored?:boolean}>;

/** Restore the original floor before painting any relocated prop, so a
 * later fixture repair can never erase a moved studio. */
export function restorePhotoFloor(ctx:CanvasRenderingContext2D,backdrop:HTMLImageElement){
  const [l,t,r,b]=FRAME,[sl,st,sr,sb]=SAMPLE;
  const w=backdrop.naturalWidth,h=backdrop.naturalHeight;
  const repair=rugRepair(backdrop);
  if(repair)ctx.drawImage(repair,l,t,r-l,b-t);
  else{
    // Headless painter fallback stays inside the former cabinet footprint.
    ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();ctx.imageSmoothingEnabled=false;
    if(w>0&&h>0){
      const sx=w/1376,sy=h/768,tw=sr-sl,th=sb-st;
      for(let y=t,i=0;y<b;y+=th,i++){
        ctx.save();if(i%2){ctx.translate(0,2*y+th);ctx.scale(1,-1);}
        ctx.drawImage(backdrop,sl*sx,st*sy,tw*sx,th*sy,l,y,tw,th);ctx.restore();
      }
    }
    ctx.restore();
  }
}

/** Local pixel art and the existing map's rug. Called when the backdrop
 * cache is rebuilt, not by a per-actor or per-frame animation. */
export function paintPhotoExhibit(ctx:CanvasRenderingContext2D,backdrop:HTMLImageElement,{locale,night,anchor=PHOTO_HOME,artwork,floorRestored=false}:PhotoExhibitStyle){
  const box=(color:string,x:number,y:number,wide:number,tall:number)=>{ctx.fillStyle=color;ctx.fillRect(x,y,wide,tall);};
  const poly=(ink:string|CanvasGradient,points:readonly (readonly [number,number])[])=>{
    ctx.fillStyle=ink;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
  };
  const stroke=(ink:string,points:readonly (readonly [number,number])[],width=1)=>{
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();for(const [i,p]of points.entries())i?ctx.lineTo(...p):ctx.moveTo(...p);ctx.stroke();
  };
  const oval=(ink:string,x:number,y:number,rx:number,ry:number)=>{
    ctx.fillStyle=ink;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
  };
  if(!floorRestored)restorePhotoFloor(ctx,backdrop);
  ctx.save();ctx.translate(...anchor);ctx.beginPath();ctx.rect(0,0,205,180);ctx.clip();
  const ink='#221c20',bronze=night?'#957050':'#b99162';
  // A low, beveled modular platform rather than a separate gray carpet.
  oval('#251c203d',107,116,84,9);
  poly('#2b2225',[[32,96],[176,96],[193,111],[193,120],[18,120],[18,111]]);
  poly('#51413e',[[34,97],[175,97],[190,111],[21,111]]);
  poly('#6b5047',[[36,99],[173,99],[186,109],[25,109]]);
  const light=ctx.createLinearGradient(20,99,190,111);
  light.addColorStop(0,'#e6b67566');light.addColorStop(.22,'#e0b07b32');
  light.addColorStop(.48,'#57404712');light.addColorStop(.78,'#dcad7333');light.addColorStop(1,'#ffd28a77');
  poly(light,[[36,99],[173,99],[186,109],[25,109]]);
  for(const x of [68,107,146])stroke('#382d30',[[x,98],[x+(x-107)*.18,111]],.8);
  box('#3e3030',20,112,171,6);box(bronze,21,112,169,1);box('#8b5e3b',21,118,169,1);box('#211b21',21,119,169,1);
  // Small readable map sign. Attached to the saved studio anchor, not the
  // moving LED content or editor UI; kept inside the existing art footprint.
  box('#211b20',48,1,114,18);box(night?'#805d43':'#ac8459',49,2,112,16);
  box('#382b2c',50,3,110,14);box('#cfa879',50,3,110,1);
  ctx.fillStyle='#f9e5bc';ctx.font='bold 12px sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(PHOTO_EXHIBIT_COPY[locale].area,105,10,106);
  // Full-width triptych: thin gold/rosewood rim, graphite face, beveled sides.
  box(ink,31,20,148,81);box('#513c39',32,21,146,79);
  box('#bd9377',33,22,144,1);box('#7c524a',33,23,144,2);
  box('#201a21',34,25,142,73);box('#342831',35,26,140,71);
  box('#b98b66',35,97,140,1);box('#3d2828',32,99,146,2);
  box('#77c8dd',169,98,5,1);box('#c2eceb',170,98,3,1);
  // Steel feet meet the gold-trimmed deck; separate shadows retain depth.
  for(const x of [45,157]){
    poly(ink,[[x,96],[x+8,96],[x+8,102],[x+3,108],[x-6,108],[x-7,105]]);
    poly('#67534d',[[x+1,97],[x+7,97],[x+7,102],[x+2,106],[x-5,106]]);
    box('#b5916b',x+1,98,5,1);box('#ceaa78',x-4,106,6,1);
    box('#1d191c',x+3,99,2,2);box('#e8d0a3',x+3,99,1,1);
  }
  // Opposing warm trapezoid softboxes, with top barn doors and tripods.
  const softbox=(x:number,right:boolean)=>{
    ctx.save();ctx.translate(x,0);ctx.scale(right?-1:1,1);
    const beam=ctx.createRadialGradient(20,60,1,20,60,31);
    beam.addColorStop(0,'#ffe29a55');beam.addColorStop(.48,'#ffba6e28');beam.addColorStop(1,'#f9bc6600');
    ctx.fillStyle=beam;ctx.fillRect(-6,34,57,58);
    oval('#251b2038',8,112,17,4);
    stroke(ink,[[8,86],[8,109]],3);
    stroke(ink,[[8,88],[-5,110]],3);stroke(ink,[[8,88],[22,111]],3);
    stroke('#775747',[[7,89],[-4,108]],.9);stroke('#a27f65',[[9,89],[20,108]],.9);
    stroke('#62534c',[[8,88],[8,108]],.85);
    box('#212024',5,55,5,32);box('#7d6859',6,57,1,28);box('#aa8360',5,66,5,2);box('#a38468',5,81,5,2);
    box('#1f1b22',4,52,8,6);box('#ac8766',5,53,6,1);
    poly(ink,[[4,30],[12,25],[26,24],[25,29],[32,30],[23,54],[8,57],[1,51]]);
    poly('#4a3935',[[5,31],[12,26],[25,25],[24,29],[11,31]]);
    stroke('#cc9e75',[[11,26],[24,25]],1);
    poly('#6c5142',[[8,32],[30,31],[22,53],[6,55]]);
    poly('#df9b53',[[11,33],[27,33],[20,51],[9,52]]);
    poly('#ffe2a0',[[12,34],[25,34],[19,49],[10,50]]);
    for(let y=36;y<=47;y+=4)for(let i=0;i<4;i++){
      const px=12+i*3-Math.floor((y-34)/6);box(i%2?'#ffecc4':'#fff5db',px,y,2,2.5);
    }
    poly('#382b2a',[[6,54],[22,52],[24,55],[9,57]]);
    box('#b68a55',-6,109,4,2);box('#ca9e62',19,109,4,2);box('#b68a55',6,108,4,2);
    ctx.restore();
  };
  softbox(7,false);softbox(200,true);
  // Three seats remain; two subtle crop marks match the concept.
  for(const x of [69,115]){
    for(const d of [-1,1])for(const e of [-1,1]){
      box('#e6c88a',x+d*11+(d<0?0:-4),144+e*4,5,1.2);
      box('#e6c88a',x+d*11,144+e*4+(e<0?0:-3),1.2,4);
    }
  }
  // Approved artwork remains a small easel set into the set, not a right sidebar.
  const [gl,gt,gr,gb]=PHOTO_STUDIO_GEOMETRY.gallery;
  stroke(ink,[[gl+5,gb],[gl+1,gb+8]],2);stroke(ink,[[gr-5,gb],[gr-2,gb+8]],2);
  box(ink,gl,gt,gr-gl,gb-gt);box('#b18660',gl+1,gt+1,gr-gl-2,gb-gt-2);
  box('#382623',gl+2,gt+2,gr-gl-4,gb-gt-4);
  const custom=paintPhotoArtwork(ctx,artwork,gl+3,gt+3,gr-gl-6,gb-gt-6);
  if(!custom){ctx.save();ctx.translate(gl+3,gt+3);ctx.scale((gr-gl-6)/103,(gb-gt-6)/48);pixelLandscape(ctx,0,0);ctx.restore();}
  // Film camera in front-left: dual round reels, lens ring, red tally and brass tripod.
  const [cl,ct,cr,cb]=PHOTO_STUDIO_GEOMETRY.camera,cx=cl+17;
  oval('#211a193d',cx,cb,19,5);
  stroke(ink,[[cx,ct+21],[cl,cb-2]],3.5);stroke(ink,[[cx,ct+21],[cr-2,cb-2]],3.5);
  stroke(ink,[[cx,ct+21],[cx-1,cb-3]],3.1);
  stroke('#795b49',[[cx-1,ct+22],[cl+1,cb-4]],1);
  stroke('#9b7658',[[cx+1,ct+22],[cr-3,cb-4]],1);
  stroke('#695347',[[cx,ct+24],[cx-1,cb-4]],1);
  box('#c08c44',cx-6,ct+19,12,4);box('#f0bc73',cx-5,ct+19,10,1);box('#352623',cx-5,ct+23,10,2);
  for(const rx of [cl+10,cl+22]){
    oval(ink,rx,ct-2,7,7);oval('#63524d',rx,ct-2,5.8,5.8);
    oval('#403233',rx,ct-2,4.8,4.8);oval('#251e24',rx,ct-2,1.9,1.9);
    oval('#b89a7d',rx,ct-3,1.2,.9);stroke('#b39a79',[[rx-5,ct-6],[rx-2,ct-8]],1);
  }
  box(ink,cl+2,ct+5,28,14);box('#6f5750',cl+3,ct+6,26,12);
  box('#43343a',cl+5,ct+7,22,10);box('#94564a',cl+7,ct+9,5,4);box('#ff735c',cl+8,ct+10,3,2);
  box('#b89070',cl+18,ct+9,4,4);box('#35292b',cl+19,ct+10,2,2);
  box('#30262a',cl+30,ct+6,6,12);box('#785b49',cl+31,ct+6,2,12);
  oval(ink,cl+36,ct+12,5,8);oval('#566677',cl+36,ct+12,3.5,6.2);
  oval('#53bdde',cl+36,ct+12,2,5);box('#b8f6ff',cl+35,ct+9,1.1,4);
  box('#c19150',cl,cb-5,4,2);box('#c19150',cr-5,cb-5,4,2);box('#a47d49',cx-3,cb-6,4,2);
  // No separate text on the platform; the prop stays recognizable at phone scale.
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
