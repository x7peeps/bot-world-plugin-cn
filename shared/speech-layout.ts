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

/** Place above the head or alongside its upper edge. Never jump down to the feet.
 * Separate faces from furniture so a screen cannot push text across a neighbor. */
export function placeSpeechBubble(
  sprite: Rect, width: number, height: number, viewport: Rect, obstacles: readonly Rect[],
  bodies: readonly Rect[] = [],
): Rect {
  const [x, y, w, h] = sprite;
  const cx = x + w / 2;
  const above = y - height - 3;
  const left = x - width - 3;
  const right = x + w + 3;
  const [vx, vy, vw, vh] = viewport;
  const clamp = (p: number, origin: number, span: number) =>
    Math.max(origin + 3, Math.min(origin + span - 3, p));
  let best: Rect = [0, 0, width, height];
  let lowest = Infinity;
  const candidates = [
    [cx - width / 2, above], [cx - width * .75, above], [cx - width * .25, above],
    [cx - width + 6, above], [cx - 6, above],
    [left, y-height/2], [right, y-height/2], [left, y], [right, y],
    [left, y+h*.14], [right, y+h*.14],
  ];
  for (const [index, [px, py]] of candidates.entries()) {
    const bx = clamp(px, vx, vw - width);
    const by = clamp(py, vy, vh - height);
    const overlap = ([ox, oy, ow, oh]:Rect) =>
      Math.max(0, Math.min(bx + width, ox + ow) - Math.max(bx, ox)) *
      Math.max(0, Math.min(by + height, oy + oh) - Math.max(by, oy));
    let cost = index + overlap(sprite)*10000;
    for (const body of bodies) cost += overlap(body)*1000;
    for (const rect of obstacles) cost += overlap(rect);
    if (cost < lowest) {
      best = [bx, by, width, height];
      lowest = cost;
      if (cost === 0) break;
    }
  }
  return best;
}

/** The tip stays on the near side even if the bubble shifts against the viewport. */
export function speechTail([x,y,w,h]:Rect,[l,t,bw,bh]:Rect):[number,number,number,number] {
  if (t+bh<=y) {
    const tx=Math.max(l+5,Math.min(l+bw-5,x+w/2));
    return [tx,t+bh,x+w/2,y];
  }
  const right=l>=x+w;
  const ty=Math.max(t+4,Math.min(t+bh-4,y+h*.14));
  return [right?l:l+bw,ty,right?x+w:x,Math.max(y,Math.min(y+h*.25,ty))];
}
