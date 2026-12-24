import type {LayoutPoint,LayoutRect} from './office-layout.ts';
import type {PetalDepthMask} from './petal-depth.ts';
import {PHOTO_STUDIO_GEOMETRY} from './photo-studio-backdrops.ts';

type Poly=readonly LayoutPoint[];
const rect=(l:number,t:number,r:number,b:number):Poly=>[[l,t],[r,t],[r,b],[l,b]];
const leg=(a:LayoutPoint,b:LayoutPoint,width:number):Poly=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1,ox=dy/n*width/2,oy=-dx/n*width/2;
  return [[a[0]+ox,a[1]+oy],[b[0]+ox,b[1]+oy],[b[0]-ox,b[1]-oy],[a[0]-ox,a[1]-oy]];
};
const circle=(cx:number,cy:number,rx:number,ry=rx):Poly=>Array.from({length:12},(_,i)=>[cx+Math.cos(i*Math.PI/6)*rx,cy+Math.sin(i*Math.PI/6)*ry] as const);
type Solid={front:number;outline:Poly};
// Match the actual locally drawn pixel-art geometry, not its bounding box.
// The offscreen light spill, shadow, rug and floor marks never occlude a
// person. Each solid has its own floor depth, so a foreground visitor is
// visible, and a visitor genuinely behind a monitor is still hidden.
const solids:Solid[]=[
  {front:108,outline:rect(31,20,179,101)},
  {front:120,outline:[[32,96],[176,96],[193,111],[193,120],[18,120],[18,111]]},
];
for(const x of [45,157])solids.push({front:108,outline:[[x,96],[x+8,96],[x+8,102],[x+3,108],[x-6,108],[x-7,105]]});
for(const [origin,sign] of [[7,1],[200,-1]] as const){
  const at=(p:LayoutPoint):LayoutPoint=>[Math.max(0,Math.min(205,origin+p[0]*sign)),p[1]];
  const light:Poly=[[4,30],[12,25],[26,24],[25,29],[32,30],[23,54],[8,57],[1,51]];
  for(const outline of [light,rect(4,52,12,87),leg([8,86],[8,109],3.2),
    leg([8,88],[-5,110],3.2),leg([8,88],[22,111],3.2)])
    solids.push({front:112,outline:outline.map(at)});
}
const [gl,gt,gr,gb]=PHOTO_STUDIO_GEOMETRY.gallery;
for(const outline of [rect(gl,gt,gr,gb),leg([gl+5,gb],[gl+1,gb+8],2.2),leg([gr-5,gb],[gr-2,gb+8],2.2)])
  solids.push({front:gb+8,outline});
const [cl,ct,cr,cb]=PHOTO_STUDIO_GEOMETRY.camera,cx=cl+17;
for(const outline of [circle(cl+10,ct-2,7.1),circle(cl+22,ct-2,7.1),rect(cl+2,ct+5,cl+30,ct+19),
  rect(cl+30,ct+6,cl+36,ct+18),circle(cl+36,ct+12,5.1,8.1),rect(cx-6,ct+19,cx+6,ct+25),
  leg([cx,ct+21],[cl,cb-2],3.8),leg([cx,ct+21],[cr-2,cb-2],3.8),leg([cx,ct+21],[cx-1,cb-3],3.4),
  rect(cl,cb-5,cl+4,cb-3),rect(cr-5,cb-5,cr-1,cb-3)])
  solids.push({front:cb,outline});

export function photoOcclusionMasks([x,y]:LayoutPoint):PetalDepthMask[]{
  return solids.map(s=>{
    const outline=s.outline.map(([a,b])=>[x+a,y+b] as const),xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),y+s.front,outline];
  });
}

/** Tight visible bounds for label and bubble placement. Keep gaps between
 * equipment available, rather than reserving the whole photography area. */
export function photoVisibleSolidRects(anchor:LayoutPoint):LayoutRect[]{
  return photoOcclusionMasks(anchor).flatMap(mask=>mask[4]?[ [mask[0],mask[1],mask[2],Math.max(...mask[4].map(p=>p[1]))] as const ]:[]);
}
