import { assert, describe, test } from 'orca/testing';
import { speechFont, speechLayout, placeSpeechBubble } from '../shared/speech-layout.ts';
import type { Rect } from '../shared/motion.ts';

describe('Compact speech follows the visible actor', () => {
  const viewport: Rect = [0, 0, 420, 300];
  const measure = (s: string) => Array.from(s).length * 10;
  test('short status uses content width and remains readable across zoom levels', () => {
    for (const scale of [.5, 1, 1.6]) {
      const px = speechFont(scale);
      assert.ok(px >= 9 && px <= 10);
      const box = speechLayout('工作中', px, 420, measure);
      assert.equal(box.width, 40);
      assert.ok(box.height <= 16);
    }
  });
  test('handoff text with long names and joined emoji survives narrow layouts', () => {
    const text = '交接：产品经理👩‍💻阿敏 → InternationalGrowthSupport小助手';
    const box = speechLayout(text, 9.5, 115, measure);
    assert.ok(box.width <= 109 && box.lines.length > 1);
    assert.equal(box.lines.join(''), text);
    assert.ok(box.lines.some(line => line.includes('👩‍💻')));
  });
  test('the gap tracks actual sprite top and stays small when avoiding a nameplate', () => {
    for (const body of [[60, 100, 30, 30], [110, 142, 60, 60]] as Rect[]) {
      const [x, y, w] = body;
      const [left, top] = placeSpeechBubble(body, 40, 16, viewport, [body]);
      assert.equal(left + 20, x + w / 2);
      assert.equal(top + 16, y - 3);
      const [bx, by] = placeSpeechBubble(body, 40, 16, viewport, [body, [x, y - 13, w, 13]]);
      assert.ok(by + 16 <= y - 13 || bx + 40 <= x || bx >= x + w);
      assert.ok(Math.abs(bx - left) <= 55 && Math.abs(by - top) <= 24);
    }
  });
  test('near the top-right viewport edge a side option avoids covering the speaker', () => {
    const actor: Rect = [378, 4, 40, 50];
    const [x, y, w, h] = placeSpeechBubble(actor, 100, 16, viewport, [actor]);
    assert.ok(x + w < actor[0] && x > 0 && y >= 3 && y + h <= 300);
  });
});
