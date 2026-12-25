import type {OfficePoint} from './assets-catalog.ts';
import {startupRoomObjects as room,type LayoutRect,type RoomDecorationId} from './office-layout.ts';
import {displayAnchor,displayVisible,type DisplayInventory} from './display-inventory.ts';
import type {PetalDepthMask} from './petal-depth.ts';

type Artwork=Readonly<{outline:readonly OfficePoint[];samples:readonly {bounds:LayoutRect;source:LayoutRect}[]}>;
// Original bundled pixel art, measured in the 1376x768 design space. Each
// contour follows the table/plant/stand or roll holder, not a rectangular
// patch of carpet. Repairs borrow only the adjacent matching horizontal
// counter and floor bands from the *same* daytime/nighttime source asset.
const leftTable:readonly OfficePoint[]=[[973,455],[987,455],[992,464],[989,476],[997,478],[1006,485],[1008,493],[1001,500],[984,504],[983,533],[993,537],[997,544],[990,551],[968,553],[956,547],[956,541],[972,533],[972,504],[959,502],[949,495],[948,487],[958,480],[969,477],[965,467]];
const eastTable:readonly OfficePoint[]=leftTable.map(([x,y])=>[x+274,y]);
const holder:readonly OfficePoint[]=[[937,126],[947,122],[969,124],[980,128],[983,137],[982,170],[979,184],[972,193],[954,196],[938,191],[931,183],[930,155],[931,135]];
const art:Readonly<Partial<Record<RoomDecorationId,Artwork>>>={
 'decor.cafe-west':{outline:leftTable,samples:[{bounds:[947,454,1009,478],source:[1018,454,1080,478]},{bounds:[947,478,1009,554],source:[1014,478,1080,554]}]},
 'decor.cafe-east':{outline:eastTable,samples:[{bounds:[1221,454,1283,478],source:[1150,454,1217,478]},{bounds:[1221,478,1283,554],source:[1145,478,1217,554]}]},
 'decor.roll-holder':{outline:holder,samples:[{bounds:[929,121,984,197],source:[990,121,1045,197]}]},
};
const treeSilhouette:readonly OfficePoint[]=[[0,-84],[-7,-77],[-4,-69],[-14,-58],[-9,-55],[-20,-39],[-15,-36],[-28,-22],[-20,-20],[-36,-6],[-28,1],[-14,2],[-12,10],[12,10],[14,2],[28,1],[36,-6],[28,-22],[20,-20],[24,-36],[15,-39],[19,-55],[10,-58],[4,-69],[7,-77]];
function shape(c:CanvasRenderingContext2D,poly:readonly OfficePoint[]){c.beginPath();for(let i=0;i<poly.length;i++)i?c.lineTo(...poly[i]):c.moveTo(...poly[i]);c.closePath();}
const shifted=(poly:readonly OfficePoint[],[x,y]:OfficePoint): OfficePoint[]=>poly.map(([a,b])=>[a+x,b+y]);
function bounds(poly:readonly OfficePoint[]):LayoutRect{const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];}
function moved(stock:DisplayInventory|undefined,id:RoomDecorationId){const at=displayAnchor(stock,id),home=room[id].anchor;return at[0]!==home[0]||at[1]!==home[1];}
// Restore the actual material under the removed silhouette. A simple clipped
// donor stamp made a table-shaped patch in warm/cool light. Work in a bounded
// local crop instead: match each horizontal material band to the real clean
// edges, retain high-frequency texture from the nearby clean donor, and blend
// only a narrow margin beyond the silhouette (including its baked shadow).
const REPAIR_MARGIN=7,REPAIR_EDGE=3;
function rowExtent(poly:readonly OfficePoint[],y:number):readonly [number,number]|null{
 const xs:number[]=[];
 for(let i=0;i<poly.length;i++){
  const [x1,y1]=poly[i],[x2,y2]=poly[(i+1)%poly.length];
  if((y1<=y&&y2>y)||(y2<=y&&y1>y))xs.push(x1+(y-y1)*(x2-x1)/(y2-y1));
 }
 return xs.length?[Math.min(...xs),Math.max(...xs)]:null;
}
/** Pure bounded repair; exported to verify edge continuity and preservation of
 * untouched pixels. Output is a transparent overlay, never an opaque tile. */
export function repairDecorPixels(source:Uint8ClampedArray,area:LayoutRect,outline:readonly OfficePoint[],samples:Artwork['samples']):Uint8ClampedArray{
 const [ox,oy,rx,by]=area,w=rx-ox,h=by-oy,out=new Uint8ClampedArray(w*h*4);
 const [,t,,b]=bounds(outline),clamp=(v:number,a:number,z:number)=>Math.max(a,Math.min(z,v));
 const sample=(x:number,y:number,k:number)=>source[((clamp(y,oy,by-1)-oy)*w+clamp(x,ox,rx-1)-ox)*4+k];
 for(let y=Math.max(oy,Math.floor(t)-REPAIR_MARGIN);y<Math.min(by,Math.ceil(b)+REPAIR_MARGIN);y++){
  const insideY=clamp(y+.5,t+.1,b-.1),extent=rowExtent(outline,insideY);if(!extent)continue;
  // The margin is deliberately small, but includes the antialiased silhouette
  // and cast shadow. Horizontal runs preserve plank/cabinet seam alignment.
  const lo=Math.max(ox+4,Math.floor(extent[0])-REPAIR_MARGIN),hi=Math.min(rx-5,Math.ceil(extent[1])+REPAIR_MARGIN);
  if(hi<=lo)continue;
  const donor=samples.find(a=>y>=a.bounds[1]&&y<a.bounds[3])??(y<t?samples[0]:samples[samples.length-1]);
  const [dl,,dr]=donor.source,verticalAlpha=clamp((REPAIR_MARGIN-Math.max(t-(y+.5),y+.5-b,0))/REPAIR_EDGE,0,1);
  for(let x=lo;x<=hi;x++){
   const u=(x-lo)/(hi-lo),dx=clamp(Math.round(dl+u*Math.max(0,dr-dl-1)),dl,dr-1),i=((y-oy)*w+x-ox)*4;
   const a=verticalAlpha*clamp(Math.min(x-lo+1,hi-x+1)/REPAIR_EDGE,0,1);
   for(let k=0;k<3;k++){
    // Adjacent clean pixels constrain the low-frequency illumination; only
    // donor micro-texture is transferred (no donor object, broad shadow or
    // brightly lit stripe). A matched material row has its own true colour.
    const left=(sample(lo-1,y,k)*2+sample(lo-2,y,k)+sample(lo-3,y,k))/4;
    const right=(sample(hi+1,y,k)*2+sample(hi+2,y,k)+sample(hi+3,y,k))/4;
    let mean=0;for(let q=-3;q<=3;q++)mean+=sample(clamp(dx+q,dl,dr-1),y,k);mean/=7;
    const grain=clamp(sample(dx,y,k)-mean,-12,12);
    out[i+k]=Math.round(left+(right-left)*u+grain);
   }
   out[i+3]=Math.round(255*a);
  }
 }
 return out;
}
type Repair={canvas:HTMLCanvasElement;left:number;top:number};
const repairCache=new WeakMap<object,Map<RoomDecorationId,Repair>>();
function seamlessRepair(img:CanvasImageSource,id:RoomDecorationId,a:Artwork):Repair|null{
 if(typeof document==='undefined'||!img||typeof img!=='object')return null;
 let cache=repairCache.get(img);if(!cache){cache=new Map();repairCache.set(img,cache);}
 const old=cache.get(id);if(old)return old;
 const [l,t,r,b]=bounds(a.outline),padding=REPAIR_MARGIN+5;
 const area:LayoutRect=[Math.floor(Math.min(l-padding,...a.samples.map(s=>s.source[0]))),Math.floor(t-padding),Math.ceil(Math.max(r+padding,...a.samples.map(s=>s.source[2]))),Math.ceil(b+padding)];
 const [x,y,u,v]=area,w=u-x,h=v-y;
 try{
  const sampleCanvas=document.createElement('canvas');sampleCanvas.width=w;sampleCanvas.height=h;
  const sc=sampleCanvas.getContext('2d',{willReadFrequently:true});if(!sc)return null;
  sc.drawImage(img,x,y,w,h,0,0,w,h);
  const pixels=repairDecorPixels(sc.getImageData(0,0,w,h).data,area,a.outline,a.samples);
  const overlay=document.createElement('canvas');overlay.width=w;overlay.height=h;
  const oc=overlay.getContext('2d');if(!oc)return null;
  const frame=oc.createImageData(w,h);frame.data.set(pixels);oc.putImageData(frame,0,0);
  const result={canvas:overlay,left:x,top:y};cache.set(id,result);return result;
 }catch{return null;}
}

/** Paint only when a baked prop leaves its authored home. Default untouched
 * pixels remain byte-identical to the original room background. */
export function paintMovedDecorations(c:CanvasRenderingContext2D,img:CanvasImageSource,stock:DisplayInventory|undefined,phase:'restore'|'draw'){
 for(const [id,a] of Object.entries(art) as [RoomDecorationId,Artwork][]){
  const visible=displayVisible(stock,id),changed=moved(stock,id);if(visible&&!changed)continue;
  if(phase==='restore'){
    const overlay=seamlessRepair(img,id,a);if(overlay){c.drawImage(overlay.canvas,overlay.left,overlay.top);continue;}
    c.save();shape(c,a.outline);c.clip();
    for(const {bounds:[l,t,r,b],source:[x,y,u,v]} of a.samples){
      // Matching horizontal stripes, no resizing a full backdrop or
      // replacement of pixels beyond the original object silhouettes.
      c.save();c.beginPath();c.rect(l,t,r-l,b-t);c.clip();
      for(let xx=l;xx<r;xx+=u-x)c.drawImage(img,x,y,u-x,v-y,xx,t,u-x,b-t);
      c.restore();
    }c.restore();
  }else if(visible){
    const [x,y]=displayAnchor(stock,id),[ox,oy]=room[id].anchor,delta:OfficePoint=[x-ox,y-oy];
    const [l,t,r,b]=bounds(a.outline);
    c.save();shape(c,shifted(a.outline,delta));c.clip();c.drawImage(img,l,t,r-l,b-t,l+delta[0],t+delta[1],r-l,b-t);c.restore();
  }
 }
}
export function decorationOcclusionMasks(stock:DisplayInventory|undefined):PetalDepthMask[]{
 const masks:PetalDepthMask[]=[];
 const add=(poly:readonly OfficePoint[])=>{const [l,t,r,b]=bounds(poly);masks.push([l,t,r,b,poly]);};
 for(const [id,a] of Object.entries(art) as [RoomDecorationId,Artwork][]){if(!displayVisible(stock,id))continue;const at=displayAnchor(stock,id),home=room[id].anchor;add(shifted(a.outline,[at[0]-home[0],at[1]-home[1]]));}
 if(displayVisible(stock,'decor.tree'))add(shifted(treeSilhouette,displayAnchor(stock,'decor.tree')));
 return masks;
}
