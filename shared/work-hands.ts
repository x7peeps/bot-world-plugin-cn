/**
 * Procedural desk hands for working bots.
 *
 * Working bots get either a typing animation (alternating left/right paws on a
 * small keyboard) or a mouse animation (resting left paw + moving/clicking
 * right paw). Assignment is stable per actor ID and cached in a bounded LRU.
 * Nothing here reads or paints task titles, tool names or any text; reduced
 * motion and degraded performance render static hands resting on the desk.
 */

export type WorkHandKind = 'typing' | 'mouse';

export const WORK_HAND_CACHE_LIMIT = 128;

function hashId(value: string): number {
  let n = 2166136261;
  for (let i = 0; i < value.length; i++) {
    n = Math.imul(n ^ value.charCodeAt(i), 16777619);
  }
  return (n ^ (n >>> 16)) >>> 0;
}

/** Only `Working` actors get a hand animation; every other status returns null. */
export function workHandKindFor(id: string, statusKind: string | null | undefined): WorkHandKind | null {
  if (statusKind !== 'Working') return null;
  return hashId(id) % 2 === 0 ? 'typing' : 'mouse';
}

export interface WorkHandAssignment {
  kind: WorkHandKind;
  offset: number;
}

/** Bounded LRU so per-frame actor loops never allocate a fresh animation record. */
export class WorkHandCache {
  private readonly entries = new Map<string, WorkHandAssignment>();
  private readonly maxEntries: number;

  constructor(maxEntries = WORK_HAND_CACHE_LIMIT) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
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

  resolve(id: string, statusKind: string | null | undefined): WorkHandAssignment | null {
    const kind = workHandKindFor(id, statusKind);
    if (!kind) return null;
    const existing = this.entries.get(id);
    if (existing && existing.kind === kind) {
      this.entries.delete(id);
      this.entries.set(id, existing);
      return existing;
    }
    const assignment: WorkHandAssignment = {
      kind,
      offset: (hashId(`${id}:hand`) % 1000) / 1000,
    };
    this.entries.set(id, assignment);
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    return assignment;
  }
}

export interface WorkHandPose {
  kind: WorkHandKind;
  frame: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  leftPress: boolean;
  rightPress: boolean;
  mouseDx: number;
  mouseDy: number;
  click: boolean;
  static: boolean;
}

const TYPING_REST = { leftX: -8.2, leftY: 0.2, rightX: 8.2, rightY: 0.2 } as const;
const MOUSE_REST = { leftX: -8.6, leftY: 0.2, rightX: 8.4, rightY: 0.1 } as const;

/**
 * Deterministic hand pose at a quantised frame (~12 fps) so low frame rates
 * stay cheap. `reduced` or `degraded` returns the same static resting pose.
 */
export function workHandPose(
  kind: WorkHandKind,
  elapsedSecs: number,
  offset: number,
  reduced = false,
  degraded = false,
): WorkHandPose {
  const safeOffset = Number.isFinite(offset) ? offset : 0;
  if (reduced || degraded) {
    const rest = kind === 'typing' ? TYPING_REST : MOUSE_REST;
    return {
      kind,
      frame: 0,
      leftX: rest.leftX,
      leftY: rest.leftY,
      rightX: rest.rightX,
      rightY: rest.rightY,
      leftPress: false,
      rightPress: false,
      mouseDx: 0,
      mouseDy: 0,
      click: false,
      static: true,
    };
  }
  const safeTime = Number.isFinite(elapsedSecs) ? Math.max(0, elapsedSecs) : 0;
  const frame = Math.floor(safeTime * 12) % 720;
  if (kind === 'typing') {
    const beat = Math.floor((safeTime + safeOffset * 0.4) * 7) % 2;
    const alternate = beat === 0;
    return {
      kind,
      frame,
      leftX: TYPING_REST.leftX + (alternate ? 0.55 : -0.25),
      leftY: TYPING_REST.leftY + (alternate ? -1.55 : 0.35),
      rightX: TYPING_REST.rightX + (alternate ? -0.25 : 0.55),
      rightY: TYPING_REST.rightY + (alternate ? 0.35 : -1.55),
      leftPress: alternate,
      rightPress: !alternate,
      mouseDx: 0,
      mouseDy: 0,
      click: false,
      static: false,
    };
  }
  const phase = safeTime * 3.1 + safeOffset * Math.PI * 2;
  const clickCycle = Math.floor((safeTime + safeOffset) * 2.4);
  const click = clickCycle % 4 === 2;
  return {
    kind,
    frame,
    leftX: MOUSE_REST.leftX,
    leftY: MOUSE_REST.leftY + (clickCycle % 2 === 0 ? 0.1 : -0.1),
    rightX: MOUSE_REST.rightX + Math.sin(phase) * 1.7,
    rightY: MOUSE_REST.rightY + Math.cos(phase * 0.8) * 0.85 - (click ? 0.55 : 0),
    leftPress: false,
    rightPress: click,
    mouseDx: Math.sin(phase) * 1.7,
    mouseDy: Math.cos(phase * 0.8) * 0.85,
    click,
    static: false,
  };
}

export interface WorkHandAnchor {
  x: number;
  y: number;
  /** Local design-unit scale for hand geometry. */
  scale: number;
}

/**
 * Place hands on the desk surface just in front of the seated body:
 * horizontally centred on the seat and slightly above the sprite's foot point.
 */
export function workHandAnchor(
  footScreenX: number,
  footScreenY: number,
  viewScale: number,
  spriteScreenPx: number,
  isWorker: boolean,
): WorkHandAnchor {
  const safeX = Number.isFinite(footScreenX) ? footScreenX : 0;
  const safeY = Number.isFinite(footScreenY) ? footScreenY : 0;
  const safeScale = Number.isFinite(viewScale) && viewScale > 0 ? viewScale : 1;
  const petalBotPx = 63 * safeScale;
  const rawUnit = Number.isFinite(spriteScreenPx) && spriteScreenPx > 0
    ? spriteScreenPx / petalBotPx
    : isWorker ? 0.56 : 1;
  const unit = Math.max(0.5, Math.min(1.5, rawUnit));
  return {
    x: safeX,
    y: safeY - 27 * safeScale * unit,
    scale: safeScale * unit,
  };
}

export interface WorkHandPaintInput {
  kind: WorkHandKind;
  elapsedSecs: number;
  offset: number;
  footX: number;
  footY: number;
  viewScale: number;
  spriteScreenPx: number;
  isWorker: boolean;
  backView?: boolean;
  facing: 'Left' | 'Right';
  reduced: boolean;
  degraded?: boolean;
}

function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x, y, w, h);
  }
}

function paw(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  pressed: boolean,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = pressed ? '#fff3d6' : '#ffe4c4';
  ctx.fill();
  ctx.strokeStyle = '#3f2e27';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // Two tiny finger strokes keep the paw readable as a hand at default zoom.
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.35, y - ry * 0.25);
  ctx.lineTo(x - rx * 0.15, y + ry * 0.35);
  ctx.moveTo(x + rx * 0.2, y - ry * 0.3);
  ctx.lineTo(x + rx * 0.35, y + ry * 0.3);
  ctx.strokeStyle = 'rgba(63, 46, 39, 0.55)';
  ctx.lineWidth = 0.55;
  ctx.stroke();
}

/** Procedural canvas 2D paint only: no external assets, text or DOM reads. */
export function paintWorkHands(ctx: CanvasRenderingContext2D, input: WorkHandPaintInput): void {
  const pose = workHandPose(input.kind, input.elapsedSecs, input.offset, input.reduced, input.degraded);
  const anchor = workHandAnchor(
    input.footX,
    input.footY,
    input.viewScale,
    input.spriteScreenPx,
    input.isWorker,
  );
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  if (input.facing === 'Left') ctx.scale(-anchor.scale, anchor.scale);
  else ctx.scale(anchor.scale, anchor.scale);

  if (input.backView) {
    // Behind the chair, the centre of the sprite is the actor's back.
    // Keep equipment at desk height and reveal the paws on either shoulder.
    ctx.translate(0,-10);
    for (const side of [-1,1]) {
      const mouse = side === 1 && pose.kind === 'mouse';
      const press = side === 1 ? pose.rightPress : pose.leftPress;
      const x = side*20 + (mouse ? pose.mouseDx : 0);
      const y = side === 1 ? pose.rightY : pose.leftY;
      if (mouse) {
        box(ctx,x-3,-4+y,8,11,'#dbe7f2','#162333');
        box(ctx,x,-3+y,2,3,pose.click ? '#34d399' : '#475569');
      } else {
        box(ctx,x-6,-4,12,9,'#233444','#0f172a');
        for (let col=-1;col<=1;col++) {
          box(ctx,x+col*3.6-1.35,-3,2.7,2.1,press?'#58edc8':'#cbd5e1');
          box(ctx,x+col*3.6-1.35,.4,2.7,2.1,'#94a3b8');
        }
      }
      paw(ctx,x-side*1.8,3+y*1.45,4.4,3.6,press);
    }
    ctx.restore();
    return;
  }
  if (pose.kind === 'typing') {
    // Low-profile keyboard tucked into the desk edge in front of the pet.
    box(ctx, -13.5, -2.2, 27, 6.4, '#27323c', '#0f172a');
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        const keyX = -10.6 + col * 4.9;
        const keyY = -1.1 + row * 2.6;
        const pressed =
          row === 1 && ((pose.leftPress && col < 2) || (pose.rightPress && col > 2));
        box(ctx, keyX, keyY, 3.6, 1.9, pressed ? '#7dd3fc' : '#cbd5e1');
      }
    }
    paw(ctx, pose.leftX, pose.leftY - 0.6, 3.7, 2.9, pose.leftPress);
    paw(ctx, pose.rightX, pose.rightY - 0.6, 3.7, 2.9, pose.rightPress);
  } else {
    // Short keyboard edge for the resting left paw, mouse under the moving right paw.
    box(ctx, -13.5, -1.8, 10.5, 5.6, '#27323c', '#0f172a');
    box(ctx, -12.4, -0.8, 3.4, 1.8, '#cbd5e1');
    box(ctx, -8.4, -0.8, 3.4, 1.8, '#cbd5e1');
    box(ctx, 6.6 + pose.mouseDx * 0.45, -2.4 + pose.mouseDy * 0.25, 7.4, 8.4, '#dbe7f2', '#1e293b');
    box(ctx, 9.6 + pose.mouseDx * 0.45, -1.4 + pose.mouseDy * 0.25, 1.2, 2.1, '#64748b');
    if (pose.click) {
      ctx.beginPath();
      ctx.ellipse(10.3 + pose.mouseDx * 0.45, 4.1 + pose.mouseDy * 0.25, 4.4, 1.7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    paw(ctx, pose.leftX, pose.leftY - 0.4, 3.5, 2.7, false);
    paw(ctx, pose.rightX + pose.mouseDx * 0.55, pose.rightY - 1.3 + pose.mouseDy * 0.25, 3.4, 2.8, pose.click);
  }
  ctx.restore();
}
