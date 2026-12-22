import { assert, describe, test } from 'orca/testing';
import { createStageViewport, worldToScreen } from '../shared/camera.ts';
import { speechBody, speechHeadVisible, speechTail, speechFont, speechLayout, placeSpeechBubble } from '../shared/speech-layout.ts';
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
      const [left, top] = placeSpeechBubble(body, 40, 16, viewport, [body])!;
      assert.equal(left + 20, x + w / 2);
      assert.equal(top + 16, y - 4);
      const [bx, by] = placeSpeechBubble(body, 40, 16, viewport, [body, [x, y - 13, w, 13]])!;
      assert.ok(by + 16 <= y - 13);
      assert.equal(bx,left);
      assert.ok(Math.abs(by-top)<=16);
    }
  });
  test('above the top-right viewport edge there is no room for a bubble', () => {
    const actor: Rect = [378, 4, 40, 50];
    assert.equal(placeSpeechBubble(actor, 100, 16, viewport, [actor]),null);
  });
});

describe('Speech stays attached during office transitions', () => {
  test('moving anchors use current CSS coordinates after pan, zoom and panel resize', () => {
    for (const [width,height,zoom,panX,panY,wx,wy] of [
      [1376,768,1,0,0,172,396],
      [440,350,1.8,-185,-102,452,302],
      [960,540,2.4,209,80,901,512],
      [520,340,1,0,0,812,160],
    ]) {
      const vp = createStageViewport(width,height,[1376,768]);
      const [x,y] = worldToScreen(wx,wy,vp,{zoom,panX,panY});
      const size = 66*zoom*vp.baseScale;
      const body = speechBody([x-size/2,y-size*.9,size,size],false);
      const view:Rect = [0,0,width,height];
      const bubble = placeSpeechBubble(body,88,16,view,[body])!;
      assert.ok(speechHeadVisible(body,view));
      assert.ok(Math.abs(bubble[0]+44-x)<.01);
      assert.ok(Math.abs(bubble[1]+16+4-body[1])<.01);
    }
  });
  test('a bank of screens above and a neighbor on the right never move speech beside the actor', () => {
    const actor:Rect = [200,110,46,63];
    const neighbor:Rect = [246,85,46,63];
    assert.equal(placeSpeechBubble(actor,90,16,[0,0,480,300],
      [[20,50,400,60],[249,100,122,80]], [actor,neighbor]),null);
  });
  test('a scrolled-out head cannot leave a floating box over another row', () => {
    const viewport:Rect = [0,0,440,220];
    assert.ok(!speechHeadVisible([185,-38,40,54],viewport));
    assert.ok(speechHeadVisible([185,8,40,54],viewport));
  });
});

test('colliding bubbles reduce or wait above the speaker, never pop up beside a head',()=>{
  const view:Rect=[0,0,480,300], head:Rect=[195,116,36,55];
  const first=placeSpeechBubble(head,90,16,view,[],[head]);
  assert.ok(first);
  assert.equal(first[0]+first[2]/2,213);
  assert.equal(placeSpeechBubble(head,90,16,view,[[0,0,480,116]],[head]),null);
  const next=placeSpeechBubble([202,116,36,55],90,16,view,[first],[head]);
  assert.equal(next,null);
});

test('a clipped side keeps the tail tip pointed at the visible head with no literal side placement',()=>{
  const view:Rect=[24,19,400,280], head:Rect=[396,82,43,58];
  const bubble=placeSpeechBubble(head,104,16,view,[],[head]);
  assert.ok(bubble);
  const [x,y,w,h]=bubble;
  assert.ok(y+h<head[1] && x+w<=424 && x>24);
  assert.deepEqual(speechTail(head,bubble).slice(2),[417.5,82]);
  assert.equal(placeSpeechBubble([395,20,35,50],100,16,view,[]),null);
});
