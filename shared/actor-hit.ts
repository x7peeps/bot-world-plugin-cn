import type { ViewportTransform } from './camera.ts';
import { behindPetalFurniture,type PetalDepthMask } from './petal-depth.ts';

export type ActorHit = {
  botId: string;
  rect: readonly [number,number,number,number];
  body?: {
    x:number; y:number; viewport?:ViewportTransform;
    source?:CanvasImageSource; flip:boolean; turn:number; pivot:number; squash:number; fit:number;
  };
};

// Sample immutable local sprites only when the pointer actually enters one.
// Never read the full stage (which would also include desks, labels and weather).
const masks = new WeakMap<CanvasImageSource, Uint8ClampedArray | null>();
const size = 64;
function opaque(source:CanvasImageSource,u:number,v:number):boolean {
  let pixels = masks.get(source);
  if (pixels === undefined) {
    pixels = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx?.getImageData) {
        ctx.drawImage(source,0,0,size,size);
        pixels = ctx.getImageData(0,0,size,size).data;
      }
    } catch { /* Canvas readback can be unavailable in embedded views. */ }
    masks.set(source,pixels);
  }
  return pixels ? pixels[4*(Math.floor(v*size)*size+Math.floor(u*size))+3] >= 32
    : Math.hypot(u-.5,v-.5) <= .41;
}

export function actorAt(boxes:readonly ActorHit[],x:number,y:number,depth?:readonly PetalDepthMask[]):ActorHit|null {
  let label:ActorHit|null = null;
  let nearest:ActorHit|null = null;
  let distance = Infinity;
  for (let i=boxes.length-1;i>=0;i--) {
    const box=boxes[i], [l,t,w,h]=box.rect;
    if (x<l || x>=l+w || y<t || y>=t+h) continue;
    const body=box.body;
    if (!body) { label ??= box; continue; }
    const {viewport:vt,pivot,turn,fit,squash}=body;
    if (vt && behindPetalFurniture(body.x,body.y,(x-vt.originX)/vt.scale,(y-vt.originY)/vt.scale,depth)) continue;
    const dx=(x-l)/w-.5, dy=(y-t)/h-pivot;
    const u=.5+(Math.cos(turn)*dx+Math.sin(turn)*dy)*(body.flip?-1:1)/fit;
    const v=pivot+(Math.cos(turn)*dy-Math.sin(turn)*dx)/(fit*squash);
    if (u>=0 && v>=0 && u<1 && v<1 && (body.source ? opaque(body.source,u,v) : Math.hypot(u-.5,v-.5)<.4)) return box;
    // Retain a forgiving touch target, but never steal another visible body or label.
    const d=Math.hypot(x-l-w/2,y-t-h/2);
    if (d<distance) { distance=d; nearest=box; }
  }
  return label ?? nearest;
}
