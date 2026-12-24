import { getThemeConfig } from './assets-catalog.ts';
import type { ViewportTransform } from './camera.ts';

// The room is one painted image. Its silhouettes start above the blocked floor
// tiles. Use the front edge for depth and the painted top edge for occlusion.
export type PetalDepthMask = readonly [left:number, top:number, right:number, front:number, outline?:readonly (readonly [number,number])[]];
const rows: readonly PetalDepthMask[] = [
  [78,246,599,294], [71,328,608,379], [71,411,608,465],
  [72,502,611,554], [71,590,615,645],
];
const masks: PetalDepthMask[] = [
  ...rows,
  // Raised planters and upholstered backrests above the north aisle.
  [104,236,338,294], [178,220,333,294], [194,203,313,294],
  [379,236,577,294], [397,219,564,294], [413,203,551,294],
  [92,222,124,294], [72,312,126,379], [568,300,593,379],
  [658,257,823,384], [665,529,839,635],
  [609,113,778,172], [639,98,680,172],
  [926,413,1287,470],
];
for (const [i,[x,y,w]] of getThemeConfig('startup_office').officeInteractions!.screens.entries()) {
  masks.push([x-5,y-4,x+w+5,rows[Math.floor(i/4)][3]]);
}

export const PETAL_DEPTH_MASKS:readonly PetalDepthMask[]=Object.freeze(masks.map(box=>Object.freeze([...box] as const)));

/** Exclude nearer furniture from the current actor's entire paint pass,
 * including its shadow, alpha outline, carried items and hands. Each hole
 * intersects the last clip so overlapping monitor and desk pixels stay hidden.
 * The caller saves/restores the canvas around this pass. */
export function clipPetalFurniture(ctx:CanvasRenderingContext2D, vt:ViewportTransform,
    footX:number, footY:number, width:number, height:number,masks:readonly PetalDepthMask[]=PETAL_DEPTH_MASKS):void {
  for (const [left,top,right,front,outline] of masks) {
    if (footY >= front || footY+24 < top || footX+68 < left || footX-68 > right) continue;
    ctx.beginPath();
    ctx.rect(0,0,width,height);
    if(outline){for(const [i,[x,y]] of outline.entries()){const a=vt.originX+x*vt.scale,b=vt.originY+y*vt.scale;i?ctx.lineTo(a,b):ctx.moveTo(a,b);}ctx.closePath();}
    else ctx.rect(vt.originX+left*vt.scale,vt.originY+top*vt.scale,(right-left)*vt.scale,(front-top)*vt.scale);
    ctx.clip('evenodd');
  }
}

function pointInPolygon(x:number,y:number,outline:readonly (readonly [number,number])[]):boolean{
  let inside=false;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const [a,b]=outline[i],[c,d]=outline[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside;
}

/** Match the holes in clipPetalFurniture when picking an actor behind a desk. */
export function behindPetalFurniture(footX:number,footY:number,x:number,y:number,masks:readonly PetalDepthMask[]=PETAL_DEPTH_MASKS):boolean {
  return masks.some(([left,top,right,front,outline])=>footY<front && footY+24>=top &&
    footX+68>=left && footX-68<=right && x>=left && x<right && y>=top && y<front&&(!outline||pointInPolygon(x,y,outline)));
}
