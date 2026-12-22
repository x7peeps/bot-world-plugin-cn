import fs from 'node:fs';
import { assert, describe, test } from 'orca/testing';
import {
  paintWorkHands,
  WORK_HAND_CACHE_LIMIT,
  WorkHandCache,
  workHandAnchor,
  workHandKindFor,
  workHandPose,
} from '../shared/work-hands.ts';

function recordingCtx() {
  let translateX = 0;
  let translateY = 0;
  let scaleX = 1;
  let scaleY = 1;
  const boxes: Array<{ kind: 'fill' | 'stroke'; x: number; y: number; w: number; h: number }> = [];
  const draws: unknown[] = [];
  const texts: string[] = [];
  const stack: Array<{ tx: number; ty: number; sx: number; sy: number }> = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    save() {
      stack.push({ tx: translateX, ty: translateY, sx: scaleX, sy: scaleY });
    },
    restore() {
      const prev = stack.pop();
      if (prev) {
        translateX = prev.tx;
        translateY = prev.ty;
        scaleX = prev.sx;
        scaleY = prev.sy;
      }
    },
    translate(x: number, y: number) {
      translateX += x * scaleX;
      translateY += y * scaleY;
    },
    scale(x: number, y = x) {
      scaleX *= x;
      scaleY *= y;
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    ellipse(x: number, y: number, rx: number, ry: number) {
      boxes.push({
        kind: 'fill',
        x: translateX + x * scaleX - rx * Math.abs(scaleX),
        y: translateY + y * scaleY - ry * Math.abs(scaleY),
        w: rx * 2 * Math.abs(scaleX),
        h: ry * 2 * Math.abs(scaleY),
      });
    },
    fill() {},
    stroke() {},
    fillRect(x: number, y: number, w: number, h: number) {
      boxes.push({
        kind: 'fill',
        x: translateX + x * scaleX,
        y: translateY + y * scaleY,
        w: w * scaleX,
        h: h * scaleY,
      });
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      boxes.push({
        kind: 'stroke',
        x: translateX + x * scaleX,
        y: translateY + y * scaleY,
        w: w * scaleX,
        h: h * scaleY,
      });
    },
    drawImage() {
      draws.push(true);
    },
    fillText(t: string) {
      texts.push(t);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, boxes, draws, texts };
}

describe('working employees get typing / mouse desk hand animations (1.3.0)', () => {
  test('only Working selects a hand animation; every other state has none', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const id = `bot-${i}`;
      const first = workHandKindFor(id, 'Working');
      const second = workHandKindFor(id, 'Working');
      assert.ok(first === 'typing' || first === 'mouse');
      assert.equal(first, second, 'assignment is fixed per actor');
      kinds.add(first);
    }
    assert.deepEqual([...kinds].sort(), ['mouse', 'typing'], 'actors alternate between keyboard and mouse work');
    for (const status of ['Idle', 'NeedsOwner', 'Error', 'Blocked', 'Paused', null, undefined, '']) {
      assert.equal(workHandKindFor('bot-0', status), null, `${String(status)} must not show working hands`);
    }
  });

  test('animation cache returns stable records and stays LRU bounded', () => {
    const cache = new WorkHandCache(5);
    const a = cache.resolve('bot-1', 'Working');
    const b = cache.resolve('bot-1', 'Working');
    assert.ok(a);
    assert.equal(a, b, 'per-frame reads reuse the cached assignment object');
    assert.equal(cache.size, 1);
    assert.equal(cache.resolve('bot-2', 'Idle'), null);
    assert.equal(cache.size, 1, 'non-working actors are not added to the hand cache');
    for (let i = 0; i < 50; i++) cache.resolve(`bot-${i}`, 'Working');
    assert.equal(cache.size, 5);
    assert.ok(cache.size <= cache.limit && cache.limit <= WORK_HAND_CACHE_LIMIT);
    cache.clear();
    assert.equal(cache.size, 0);
  });

  test('typing alternates left/right paws and mouse moves/clicks deterministically', () => {
    const t0 = workHandPose('typing', 0.02, 0.1, false);
    const t1 = workHandPose('typing', 0.2, 0.1, false);
    assert.equal(t0.kind, 'typing');
    assert.ok(t0.leftPress !== t0.rightPress, 'exactly one paw presses a key at a time');
    assert.ok(t1.leftPress !== t1.rightPress);
    assert.notDeepEqual(t0, t1, 'typing moves over time');
    assert.ok(t0.leftY < t0.rightY || t0.rightY < t0.leftY, 'keys are struck at different heights');

    const m0 = workHandPose('mouse', 0.1, 0.2, false);
    const m1 = workHandPose('mouse', 0.45, 0.2, false);
    const m2 = workHandPose('mouse', 0.8, 0.2, false);
    assert.equal(m0.kind, 'mouse');
    assert.ok([m0, m1, m2].some((p) => p.mouseDx !== 0 || p.mouseDy !== 0));
    assert.ok([m0, m1, m2].some((p) => p.click), 'mouse eventually clicks');
    assert.deepEqual(workHandPose('mouse', 0.45, 0.2, false), m1, 'deterministic for the same clock');
    for (const pose of [t0, t1, m0, m1, m2]) {
      for (const value of [pose.leftX, pose.leftY, pose.rightX, pose.rightY, pose.mouseDx, pose.mouseDy]) {
        assert.ok(Number.isFinite(value));
      }
      assert.ok(Math.abs(pose.leftX) <= 12 && Math.abs(pose.rightX) <= 12, 'hands stay near the desk center');
      assert.ok(Math.abs(pose.leftY) <= 4 && Math.abs(pose.rightY) <= 4);
    }
  });

  test('reduced motion and degraded performance keep static hands resting on the desk', () => {
    for (const kind of ['typing', 'mouse'] as const) {
      const a = workHandPose(kind, 0.2, 0.3, true);
      const b = workHandPose(kind, 9.7, 0.3, true);
      assert.deepEqual(a, b);
      assert.equal(a.static, true);
      assert.equal(a.leftPress, false);
      assert.equal(a.rightPress, false);
      assert.equal(a.click, false);
      assert.equal(a.mouseDx, 0);
      assert.equal(a.mouseDy, 0);
      const degradedA = workHandPose(kind, 0.2, 0.3, false, true);
      const degradedB = workHandPose(kind, 8.4, 0.3, false, true);
      assert.deepEqual(degradedA, degradedB);
      assert.equal(degradedA.static, true);
    }
  });

  test('hand anchors sit on the desk just above each workstation foot and scale by seat size', () => {
    const bot = workHandAnchor(200, 300, 0.75, 63 * 0.75, false);
    assert.equal(bot.x, 200);
    assert.ok(bot.y < 300 && bot.y > 300 - 40, 'hands are near the desk surface, not at the feet');
    assert.ok(Math.abs(bot.y - (300 - 27 * 0.75)) < 1e-6);
    assert.ok(Math.abs(bot.scale - 0.75) < 1e-6);
    const worker = workHandAnchor(200, 300, 0.75, 34.8 * 0.75, true);
    assert.ok(worker.y > bot.y, 'smaller sub-assistant hands sit closer to its foot');
    assert.ok(worker.scale < bot.scale);
    const zoomed = workHandAnchor(200, 300, 1.5, 63 * 1.5, false);
    assert.ok(Math.abs(zoomed.y - (300 - 27 * 1.5)) < 1e-6);
    assert.ok(Math.abs(zoomed.scale - 1.5) < 1e-6);
    // Invalid inputs still produce finite coordinates instead of poisoning the canvas.
    const safe = workHandAnchor(Number.NaN, Number.NaN, 0, Number.NaN, false);
    assert.ok(Number.isFinite(safe.x) && Number.isFinite(safe.y) && Number.isFinite(safe.scale));
  });

  test('paintWorkHands uses only procedural Canvas 2D geometry near the workstation', () => {
    for (const kind of ['typing', 'mouse'] as const) {
      const { ctx, boxes, draws, texts } = recordingCtx();
      paintWorkHands(ctx, {
        kind,
        elapsedSecs: 0.3,
        offset: 0.15,
        footX: 200,
        footY: 320,
        viewScale: 0.75,
        spriteScreenPx: 63 * 0.75,
        isWorker: false,
        facing: 'Right',
        reduced: false,
      });
      assert.ok(boxes.length >= 6, `${kind} draws keyboard/mouse + paws`);
      assert.equal(draws.length, 0, 'no external images or offscreen resources per frame');
      assert.equal(texts.length, 0, 'no text or task content is drawn');
      for (const b of boxes) {
        assert.ok(b.x > 200 - 30 && b.x < 200 + 30, `${kind} hand x stays near the workstation`);
        assert.ok(b.y > 320 - 55 && b.y < 320 + 5, `${kind} hand y stays on the desk, below the face`);
      }
    }
  });

  test('back-facing equipment flanks the chair at desk height, leaving the back visible', () => {
    for (const kind of ['typing','mouse'] as const) {
      const {ctx, boxes} = recordingCtx();
      paintWorkHands(ctx, {kind, elapsedSecs:0.2, offset:0, footX:173, footY:313,
        viewScale:1, spriteScreenPx:63, isWorker:false, facing:'Right', backView:true, reduced:false});
      assert.ok(boxes.some(b => b.x < 160) && boxes.some(b => b.x > 186));
      assert.ok(boxes.every(b => (b.x+b.w < 163 || b.x > 183) && b.y >= 260 && b.y+b.h < 294));
    }
  });

  test('renderer attaches hands only for Working status and passes reduced-motion / degradation flags', () => {
    const src = fs.readFileSync(new URL('../shared/stage-renderer.ts', import.meta.url), 'utf8');
    assert.ok(src.includes('paintWorkHands(ctx'), 'renderer paints working hands');
    assert.ok(src.includes('new WorkHandCache'), 'renderer owns the bounded hand cache');
    assert.ok(src.includes("bot.status.kind === 'Working' && !isDraggingBot && !pose.isWalking && !visit"),
      'bots only get hands while Working at their desk, not on breaks/walking/dragging');
    assert.ok(src.includes("worker.activity === 'working' && workerSeated"), 'seated working sub-workers get hands');
    assert.ok(src.includes('workHand: seated ? this.workHands.resolve'), 'working studio assistants get hands');
    assert.ok(src.includes('reduced: reducedPetal'), 'reduced motion forces static hands');
    assert.ok(src.includes('degraded: this.handAnimationsDegraded'), 'low frame-rate hosts degrade hands');
  });
});
