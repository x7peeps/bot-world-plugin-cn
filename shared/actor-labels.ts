// Measure whole strings first. Only break long names, and never split a joined emoji.
const segments = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function wrapActorName(text: string, limit: number, width: (s: string) => number): string[] {
  const total = width(text);
  if (total <= limit) return [text];
  const target = Math.min(limit, Math.ceil(total / Math.ceil(total / Math.max(limit,1))) + 4);
  const units = segments ? Array.from(segments.segment(text), part => part.segment) : Array.from(text);
  const lines: string[] = [];
  let start = 0;
  while (start < units.length) {
    let end = start+1, boundary = 0, closest = target*.45, balanced = end;
    while (end < units.length) {
      const measured = width(units.slice(start,end+1).join(''));
      if (measured > limit) break;
      if (measured <= target) balanced = end+1;
      if (/\s/.test(units[end]) || (/[a-z]/.test(units[end-1]) && /[A-Z]/.test(units[end]))) {
        const diff = Math.abs(measured-target);
        if (diff < closest) { closest = diff; boundary = end; }
      }
      end++;
    }
    if (end < units.length) {
      // Prefer a word boundary unless it would strand a suffix on a third line.
      if (start===0 && total<=2*limit && boundary && width(units.slice(boundary).join(''))>limit) boundary=0;
      end = boundary || balanced;
    }
    lines.push(units.slice(start,end).join(''));
    start=end;
  }
  return lines;
}

// Bound per-stage measurement work when long names stay on screen for many frames.
export class ActorNameMetrics {
  private cache = new Map<string, {lines: string[], width: number}>();
  measure(ctx: CanvasRenderingContext2D, text: string, limit: number) {
    const key = ctx.font+'|'+Math.floor(limit)+'|'+text;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const measure = (s:string) => ctx.measureText(s).width;
    const lines = wrapActorName(text, Math.floor(limit), measure);
    const result = { lines, width: Math.max(...lines.map(measure)) };
    if (this.cache.size >= 256) this.cache.clear();
    this.cache.set(key, result);
    return result;
  }
}
