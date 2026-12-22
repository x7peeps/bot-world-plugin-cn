import type { Rect } from './motion.ts';

import { wrapActorName } from './actor-labels.ts';

export function speechFont(scale: number) {
  return Math.min(10, Math.max(9, 9.5 * scale));
}

/** CSS pixels. Measure the same font that is painted. */
export function speechLayout(
  text: string, fontPx: number, available: number, measure: (line: string) => number,
) {
  const lineHeight = Math.ceil(fontPx + 2);
  const limit = Math.max(1, Math.min(144, available - 16));
  const lines = text.split(/\r?\n/).flatMap(paragraph => wrapActorName(paragraph, limit, measure));
  const width = Math.max(...lines.map(measure));
  return { lines, lineHeight, width: Math.ceil(width) + 10, height: lines.length * lineHeight + 4 };
}

/** Use the current frame's CSS bounds, never a saved desk or the previous camera.
 * Native 192px pets have ~36px transparent gutters. Allow for tilt and outlines. */
export function speechBody([x,y,w,h]:Rect, custom:boolean):Rect {
  const pad = custom ? .08 : .16;
  const top = custom ? .08 : .025;
  return [x+w*pad,y+h*top,w*(1-pad*2),h*(1-top)];
}

/** A visible foot at the top of the viewport does not make the head visible. */
export function speechHeadVisible([x,y,w,h]:Rect,[vx,vy,vw,vh]:Rect):boolean {
  return x+w>vx && x<vx+vw && y+h*.25>vy && y<vy+vh;
}

/** Keep the box over the head; edge clamping is the only horizontal adjustment.
 * Crowding suppresses a bubble for this frame instead of moving it to another bot. */
export function placeSpeechBubble(
  sprite: Rect, width: number, height: number, viewport: Rect, obstacles: readonly Rect[],
  bodies: readonly Rect[] = [], aboveMonitorGap?:number,
): Rect | null {
  const [x,y,w] = sprite;
  const [vx,vy,vw,vh] = viewport;
  if (!speechHeadVisible(sprite,viewport) || !Number.isFinite(width) || !Number.isFinite(height) ||
      width<10 || height<1 || vw<width+6) return null;
  const cx=x+w/2;
  const left=Math.max(vx+3,Math.min(vx+vw-width-3,cx-width/2));
  // If the head centre is actually outside the viewport, don't point elsewhere.
  if(cx<vx || cx>=vx+vw || y>=vy+vh)return null;
  const collides=([ox,oy,ow,oh]:Rect,top:number) =>
    left < ox+ow && left+width > ox && top < oy+oh && top+height > oy;
  // A seated head sits directly below its own monitor. Reserve at most
  // one extra slot just above that screen, not arbitrary far-away positions.
  const gaps=[4,8,12,16];
  if(aboveMonitorGap!==undefined&&aboveMonitorGap>16&&aboveMonitorGap<=Math.max(21,sprite[3]*.6)) gaps.push(aboveMonitorGap);
  for(const gap of gaps){
    const top=y-height-gap;
    if(top<vy+3)break;
    if(!bodies.some(b=>collides(b,top))&&!obstacles.some(r=>collides(r,top)))return [left,top,width,height];
  }
  return null;
}

/** The tail points at the live head, even when the viewport clamps the bubble. */
export function speechTail([x,y,w]:Rect,[left,top,width,height]:Rect):[number,number,number,number] {
  const head=x+w/2;
  return [Math.max(left+5,Math.min(left+width-5,head)),top+height,head,y];
}
