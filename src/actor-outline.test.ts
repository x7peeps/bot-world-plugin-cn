import fs from 'node:fs';
import { assert, describe, test } from 'orca/testing';
import {
  ACTOR_OUTLINE_COLORS,
  ActorOutlineCache,
  OUTLINE_CACHE_LIMIT,
  outlineSourceKey,
  paintActorOutline,
  resolveActorOutline,
} from '../shared/actor-outline.ts';

function makeSilhouetteCanvas() {
  const calls: string[] = [];
  const ctx = {
    globalCompositeOperation: 'source-over',
    fillStyle: '',
    clearRect: () => { calls.push('clearRect'); },
    drawImage: () => { calls.push('drawImage'); },
    fillRect: () => { calls.push('fillRect'); },
  } as unknown as CanvasRenderingContext2D;
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

describe('actor body outlines replace floor status rings (1.3.0)', () => {
  test('status colour mapping is deterministic and priority ordered', () => {
    assert.equal(ACTOR_OUTLINE_COLORS.selected, '#38bdf8');
    assert.equal(ACTOR_OUTLINE_COLORS.filter, '#38bdf8');
    assert.equal(ACTOR_OUTLINE_COLORS.needsOwner, '#facc15');
    assert.equal(ACTOR_OUTLINE_COLORS.needsOwnerAlt, '#f59e0b');
    assert.equal(ACTOR_OUTLINE_COLORS.nearby, '#fbbf24');
    assert.equal(ACTOR_OUTLINE_COLORS.spotlight, '#facc15');
    assert.equal(ACTOR_OUTLINE_COLORS.crew, '#90ffe0');

    assert.equal(resolveActorOutline({}), null);
    assert.equal(resolveActorOutline({ selected: true })?.role, 'selected');
    assert.equal(resolveActorOutline({ selected: true })?.color, '#38bdf8');
    assert.equal(resolveActorOutline({ selected: true, needsOwner: true })?.role, 'selected', 'selection wins for blue');
    assert.equal(resolveActorOutline({ needsOwner: true }, false)?.color, '#f59e0b');
    assert.equal(resolveActorOutline({ needsOwner: true }, true)?.color, '#facc15');
    assert.equal(resolveActorOutline({ filterHighlighted: true })?.color, '#38bdf8');
    assert.equal(resolveActorOutline({ filterHighlighted: true, spotlighted: true })?.role, 'spotlight');
    assert.equal(resolveActorOutline({ nearbyHighlight: true })?.role, 'nearby');
    assert.equal(resolveActorOutline({ crewFamily: true })?.role, 'crew');
    assert.equal(resolveActorOutline({ crewFamily: true })?.color, '#90ffe0');
    assert.equal(resolveActorOutline({ crewFamily: true, needsOwner: true })?.role, 'needsOwner');
    assert.equal(resolveActorOutline({ isDragging: true, selected: true })?.role, 'dragging');
    assert.equal(resolveActorOutline({ isDragging: true })?.dashed, true);
    assert.equal(resolveActorOutline({ dimmed: true, selected: true }), null);
    assert.equal(resolveActorOutline({ nearbyHighlight: true })?.dashed, false);
  });

  test('silhouette cache reuses entries and stays bounded under many sprites/colours/zooms', () => {
    let created = 0;
    const cache = new ActorOutlineCache(4, () => {
      created += 1;
      return makeSilhouetteCanvas().canvas;
    });
    const source = {} as CanvasImageSource;
    const a = cache.silhouette(source, 'sprite:a', '#38bdf8', 63, 63);
    const b = cache.silhouette(source, 'sprite:a', '#38bdf8', 64, 64);
    assert.ok(a);
    assert.equal(a, b, 'same source, colour and quantised size reuse the cached silhouette');
    assert.equal(created, 1);
    const c = cache.silhouette(source, 'sprite:a', '#facc15', 63, 63);
    assert.notEqual(a, c, 'colours get separate tinted silhouettes');
    assert.equal(created, 2);
    assert.equal(cache.size, 2);

    for (let i = 0; i < 20; i++) {
      cache.silhouette(source, `sprite:${i}`, '#38bdf8', 40 + i * 4, 40 + i * 4);
    }
    assert.equal(cache.size, 4);
    assert.ok(cache.size <= cache.limit && cache.limit <= OUTLINE_CACHE_LIMIT);
    assert.ok(created >= 2);

    const unavailable = new ActorOutlineCache(2, () => null);
    assert.equal(unavailable.silhouette(source, 'sprite:x', '#38bdf8', 50, 50), null);
    assert.equal(unavailable.size, 1, 'unavailable host caches null instead of retrying every frame');
  });

  test('outline helper stamps the cached silhouette and handles solid/glow/dashed styles', () => {
    const cache = new ActorOutlineCache(8, () => makeSilhouetteCanvas().canvas);
    const source = {} as CanvasImageSource;
    const draws: Array<[number, number, number, number]> = [];
    const ctx = {
      globalAlpha: 1,
      save() {},
      restore() {},
      drawImage: (_img: unknown, x: number, y: number, w: number, h: number) => {
        draws.push([x, y, w, h]);
      },
    } as unknown as CanvasRenderingContext2D;
    const drew = paintActorOutline(ctx, {
      cache,
      source,
      sourceKey: 'sprite:a',
      color: '#38bdf8',
      x: 100,
      y: 120,
      width: 63,
      height: 63,
      lineWidth: 2.4,
      glow: true,
    });
    assert.equal(drew, true);
    assert.ok(draws.length >= 16, 'solid contour + glow halo stamps are drawn');

    draws.length = 0;
    paintActorOutline(ctx, {
      cache,
      source,
      sourceKey: 'sprite:a',
      color: '#38bdf8',
      x: 100,
      y: 120,
      width: 63,
      height: 63,
      dashed: true,
    });
    const dashedCount = draws.length;
    assert.ok(dashedCount > 0 && dashedCount < 16, 'dashed dragging outline uses fewer stamps');

    const unavailable = new ActorOutlineCache(2, () => null);
    assert.equal(paintActorOutline(ctx, {
      cache: unavailable,
      source,
      sourceKey: 'sprite:a',
      color: '#38bdf8',
      x: 0,
      y: 0,
      width: 63,
      height: 63,
    }), false);
  });

  test('custom avatar cache keys are opaque and deterministic', () => {
    const dataUrl = 'data:image/png;base64,AAAA_PRIVATE_AVATAR_PAYLOAD';
    const key = outlineSourceKey(dataUrl, true);
    assert.equal(key, outlineSourceKey(dataUrl, true));
    assert.ok(key.startsWith('avatar:'));
    assert.ok(!key.includes('PRIVATE'));
    assert.equal(outlineSourceKey('../assets/characters/ddochi/sit-back.png', false),
      '../assets/characters/ddochi/sit-back.png');
  });

  test('stage renderer uses body outlines and no longer paints ground ellipse/rounded status rings', () => {
    const src = fs.readFileSync(new URL('../shared/stage-renderer.ts', import.meta.url), 'utf8');
    assert.ok(src.includes('paintActorOutline'), 'renderer stamps the silhouette outline');
    assert.ok(src.includes('resolveActorOutline'), 'renderer resolves status outline colours');
    assert.ok(src.includes('new ActorOutlineCache'), 'silhouette cache lives on the renderer');
    assert.ok(src.includes('paintWorkHands'), 'renderer paints working hands');
    assert.ok(src.includes('petalMonitorStates') && src.includes('paintPetalMonitors'), 'renderer paints monitor states');
    // Old floor status rings: spotlight ellipse, filter/nearby/drag/selected/needsOwner rounded rects, crew ellipse.
    assert.ok(!src.includes('ctx.ellipse(fx, fy - 2 * vt.scale'), 'no spotlight ground ellipse');
    assert.ok(!src.includes('rgba(56, 189, 248, 0.14)'), 'no filter ground rounded rect fill');
    assert.ok(!src.includes('rgba(56, 189, 248, 0.2)'), 'no selected ground rounded rect fill');
    assert.ok(!src.includes('rgba(250, 204, 21, 0.18)'), 'no needsOwner ground rounded rect fill');
    assert.ok(!src.includes('Foot markers share a color'), 'no crew ground foot ellipses');
    assert.ok(!src.includes('ctx.ellipse(x,y+2*vt.scale'), 'no crew ground ellipse');
    assert.ok(src.includes("rgba(15, 23, 42, 0.28)"), 'soft foot shadow retained');
  });
});
