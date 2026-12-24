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
/** Paint only when a baked prop leaves its authored home. Default untouched
 * pixels remain byte-identical to the original room background. */
export function paintMovedDecorations(c:CanvasRenderingContext2D,img:CanvasImageSource,stock:DisplayInventory|undefined,phase:'restore'|'draw'){
 for(const [id,a] of Object.entries(art) as [RoomDecorationId,Artwork][]){
  const visible=displayVisible(stock,id),changed=moved(stock,id);if(visible&&!changed)continue;
  if(phase==='restore'){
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
