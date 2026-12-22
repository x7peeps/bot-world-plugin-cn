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

/** Keep every candidate adjacent to this frame's sprite, even in a crowded scene.
 * Rectangles here use left, top, width, height in screen coordinates. */
export function placeSpeechBubble(
  sprite: Rect, width: number, height: number, viewport: Rect, obstacles: readonly Rect[],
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
    [cx - width / 2, above], [cx - width + 6, above], [cx - 6, above],
    [cx - width / 2, above - 14],
    [left, y], [right, y], [left, y + (h - height) / 2], [right, y + (h - height) / 2],
    [cx - width / 2, y + h + 3],
  ];
  for (const [index, [px, py]] of candidates.entries()) {
    const bx = clamp(px, vx, vw - width);
    const by = clamp(py, vy, vh - height);
    let cost = index;
    for (const [ox, oy, ow, oh] of obstacles) {
      const dx = Math.min(bx + width, ox + ow) - Math.max(bx, ox);
      const dy = Math.min(by + height, oy + oh) - Math.max(by, oy);
      if (dx > 0 && dy > 0) cost += dx * dy;
    }
    if (cost < lowest) {
      best = [bx, by, width, height];
      lowest = cost;
      if (cost === 0) break;
    }
  }
  return best;
}
