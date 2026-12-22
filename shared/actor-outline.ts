/**
 * Actor body outlines replace the old floor ellipses / rounded rectangles.
 *
 * Every status ring is painted as a tinted alpha silhouette of the character
 * sprite, stamped behind the sprite itself. The silhouette is cached on an
 * offscreen canvas per (source, colour, quantised size) and the cache is LRU
 * bounded so repeated frames never allocate per-frame resources.
 */

export type ActorOutlineRole =
  | 'error'
  | 'working'
  | 'dragging'
  | 'selected'
  | 'needsOwner'
  | 'crew'
  | 'nearby'
  | 'spotlight'
  | 'filter';

export interface ActorOutlineState {
  selected?: boolean;
  error?: boolean;
  working?: boolean;
  needsOwner?: boolean;
  filterHighlighted?: boolean;
  spotlighted?: boolean;
  nearbyHighlight?: boolean;
  isDragging?: boolean;
  crewFamily?: boolean;
  dimmed?: boolean;
}

export interface ActorOutlineStyle {
  role: ActorOutlineRole;
  color: string;
  lineWidth: number;
  dashed: boolean;
  glow: boolean;
  pulse: boolean;
}

export const ACTOR_OUTLINE_COLORS = Object.freeze({
  selected: '#38bdf8',
  error: '#ff6275',
  working: '#52e3ba',
  filter: '#38bdf8',
  needsOwner: '#facc15',
  needsOwnerAlt: '#f59e0b',
  nearby: '#fbbf24',
  spotlight: '#facc15',
  dragging: '#38bdf8',
  crew: '#90ffe0',
  crewHalo: 'rgba(144, 255, 224, 0.28)',
});

export const OUTLINE_CACHE_LIMIT = 48;
const OUTLINE_PAD = 4;

/**
 * Single deterministic role for an actor. Higher-priority states win so a
 * selected bot stays blue even while a yellow "needs you" or filter state is
 * also active. Crew family highlighting is lower priority than per-bot states.
 */
export function resolveActorOutline(
  state: ActorOutlineState,
  pulseHigh = false,
): ActorOutlineStyle | null {
  if (state.dimmed) return null;
  if (state.isDragging) {
    return {
      role: 'dragging',
      color: ACTOR_OUTLINE_COLORS.dragging,
      lineWidth: 2.2,
      dashed: true,
      glow: false,
      pulse: false,
    };
  }
  if (state.selected) {
    return {
      role: 'selected',
      color: ACTOR_OUTLINE_COLORS.selected,
      lineWidth: 2.4,
      dashed: false,
      glow: true,
      pulse: false,
    };
  }
  if (state.error) {
    return { role:'error', color:ACTOR_OUTLINE_COLORS.error, lineWidth:2.4, dashed:false, glow:true, pulse:false };
  }
  if (state.needsOwner) {
    return {
      role: 'needsOwner',
      color: pulseHigh ? ACTOR_OUTLINE_COLORS.needsOwner : ACTOR_OUTLINE_COLORS.needsOwnerAlt,
      lineWidth: 2.4,
      dashed: false,
      glow: true,
      pulse: true,
    };
  }
  if (state.crewFamily) {
    return {
      role: 'crew',
      color: ACTOR_OUTLINE_COLORS.crew,
      lineWidth: 2,
      dashed: false,
      glow: false,
      pulse: false,
    };
  }
  if (state.nearbyHighlight) {
    return {
      role: 'nearby',
      color: ACTOR_OUTLINE_COLORS.nearby,
      lineWidth: 2.2,
      dashed: false,
      glow: true,
      pulse: false,
    };
  }
  if (state.spotlighted) {
    return {
      role: 'spotlight',
      color: ACTOR_OUTLINE_COLORS.spotlight,
      lineWidth: 2.4,
      dashed: false,
      glow: true,
      pulse: true,
    };
  }
  if (state.filterHighlighted) {
    return {
      role: 'filter',
      color: ACTOR_OUTLINE_COLORS.filter,
      lineWidth: 1.8,
      dashed: false,
      glow: false,
      pulse: false,
    };
  }
  if (state.working) {
    return { role:'working', color:ACTOR_OUTLINE_COLORS.working, lineWidth:1.65, dashed:false, glow:false, pulse:false };
  }
  return null;
}

type CanvasFactory = () => HTMLCanvasElement | null;

function defaultCanvasFactory(): HTMLCanvasElement | null {
  const doc = (globalThis as { document?: { createElement?: (tag: string) => unknown } }).document;
  if (!doc || typeof doc.createElement !== 'function') return null;
  try {
    const canvas = doc.createElement('canvas') as HTMLCanvasElement | null;
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    return canvas;
  } catch {
    return null;
  }
}

/**
 * Bounded LRU cache of tinted sprite silhouettes.
 * The cache stores `null` for sources that cannot be rasterised in this host,
 * so a missing DOM never triggers a per-frame offscreen allocation attempt.
 */
export class ActorOutlineCache {
  private readonly entries = new Map<string, HTMLCanvasElement | null>();
  private readonly maxEntries: number;
  private readonly createCanvas: CanvasFactory;

  constructor(maxEntries = OUTLINE_CACHE_LIMIT, createCanvas: CanvasFactory = defaultCanvasFactory) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
    this.createCanvas = createCanvas;
  }

  get size(): number {
    return this.entries.size;
  }

  get limit(): number {
    return this.maxEntries;
  }

  clear(): void {
    this.entries.clear();
  }

  private remember(key: string, value: HTMLCanvasElement | null): HTMLCanvasElement | null {
    if (this.entries.has(key)) this.entries.delete(key);
    this.entries.set(key, value);
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    return value;
  }

  silhouette(
    source: CanvasImageSource,
    sourceKey: string,
    color: string,
    width: number,
    height: number,
  ): HTMLCanvasElement | null {
    const qw = Math.max(8, Math.round(width / 4) * 4);
    const qh = Math.max(8, Math.round(height / 4) * 4);
    const key = `${sourceKey}|${color}|${qw}x${qh}`;
    if (this.entries.has(key)) {
      const cached = this.entries.get(key) ?? null;
      // Touch for LRU order.
      this.entries.delete(key);
      this.entries.set(key, cached);
      return cached;
    }

    const canvas = this.createCanvas();
    if (!canvas) return this.remember(key, null);
    canvas.width = qw + OUTLINE_PAD * 2;
    canvas.height = qh + OUTLINE_PAD * 2;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return this.remember(key, null);

    try {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, OUTLINE_PAD, OUTLINE_PAD, qw, qh);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'source-over';
    } catch {
      return this.remember(key, null);
    }
    return this.remember(key, canvas);
  }
}

export interface OutlineStampOptions {
  cache: ActorOutlineCache;
  source: CanvasImageSource;
  sourceKey: string;
  color: string;
  /** Destination rectangle of the sprite in the current canvas transform. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Outline thickness in CSS pixels (already multiplied by UI scale). */
  lineWidth?: number;
  alpha?: number;
  dashed?: boolean;
  glow?: boolean;
}

/**
 * Stamp the cached alpha silhouette around the sprite rectangle. Call this
 * before drawing the sprite with the same canvas transform so flips, turns,
 * sitting offsets, squash and y-bob all carry the outline with the body.
 */
export function paintActorOutline(
  ctx: CanvasRenderingContext2D,
  opts: OutlineStampOptions,
): boolean {
  const { cache, source, sourceKey, color, x, y, width, height } = opts;
  if (!(width > 0) || !(height > 0)) return false;
  const silhouette = cache.silhouette(source, sourceKey, color, width, height);
  if (!silhouette) return false;

  const qw = Math.max(8, Math.round(width / 4) * 4);
  const qh = Math.max(8, Math.round(height / 4) * 4);
  const padX = OUTLINE_PAD * (width / qw);
  const padY = OUTLINE_PAD * (height / qh);
  const radius = Math.max(1.1, opts.lineWidth ?? 2.2);
  const alpha = Math.max(0, Math.min(1, opts.alpha ?? 1));
  if (alpha <= 0) return false;

  const stamp = (dx: number, dy: number): void => {
    ctx.drawImage(
      silhouette,
      x + dx - padX,
      y + dy - padY,
      width + padX * 2,
      height + padY * 2,
    );
  };

  ctx.save();
  ctx.globalAlpha *= alpha;
  const angles = opts.dashed ? 8 : 12;
  for (let i = 0; i < angles; i++) {
    if (opts.dashed && i % 2 === 1) continue;
    const angle = (i / angles) * Math.PI * 2;
    stamp(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  if (opts.glow) {
    const glowRadius = radius * 2.1;
    ctx.globalAlpha *= 0.22;
    for (let i = 0; i < angles; i++) {
      if (opts.dashed && i % 2 === 1) continue;
      const angle = (i / angles) * Math.PI * 2;
      stamp(Math.cos(angle) * glowRadius, Math.sin(angle) * glowRadius);
    }
  }
  ctx.restore();
  return true;
}

/** Stable non-cryptographic key for custom data-URL avatars (never logs content). */
export function outlineSourceKey(sourcePath: string, isCustomAvatar: boolean): string {
  if (!isCustomAvatar) return sourcePath;
  let n = 2166136261;
  for (let i = 0; i < sourcePath.length; i++) {
    n = Math.imul(n ^ sourcePath.charCodeAt(i), 16777619);
  }
  return `avatar:${(n >>> 0).toString(36)}:${sourcePath.length}`;
}
