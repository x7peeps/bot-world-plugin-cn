import { assert, describe, test } from 'orca/testing';
import { OWNER_DESK_FOOT, OWNER_DESK_LABEL, paintOwnerFurniture, paintOwnerDesk, paintPartyCue, paintPartyActivity } from '../shared/owner-scene.ts';
import { petalFloorSegmentClear } from '../shared/map-navigation.ts';

function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  let depth = 0;
  const commands: unknown[] = [];
  const ctx = {
    fillStyle: '',
    save() { depth++; },
    restore() { assert.ok(--depth >= 0); },
    translate(x: number, y: number) { commands.push([x, y]); },
    scale(x: number, y: number) { commands.push([x, y]); },
    rotate(a: number) { commands.push(a); },
    fillRect(x: number, y: number, w: number, h: number) {
      assert.ok([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0);
      commands.push([ctx.fillStyle, x, y, w, h]);
    },
  };
  draw(ctx as unknown as CanvasRenderingContext2D);
  assert.equal(depth, 0);
  return JSON.stringify(commands);
}

describe('owner scenes', () => {
  test('chair is reachable behind the desk and actions are distinct at rest and animated', () => {
    assert.ok(petalFloorSegmentClear([800, 108], OWNER_DESK_FOOT));
    const poses = new Set<string>();
    for (const action of ['sit', 'phone', 'drink', 'smoke'] as const) {
      const render = (ms: number) => record(ctx => paintOwnerDesk(ctx, ...OWNER_DESK_FOOT, 1, action, ms));
      poses.add(render(0));
      assert.equal(render(0), render(0));
      assert.ok(render(0) !== render(2100));
    }
    assert.equal(poses.size, 4);
  });
  test('owner faces the keyboard and monitor, with the nameplate centered on the front panel', () => {
    const [x,y]=OWNER_DESK_FOOT;
    assert.equal(x, (610+774)/2);
    assert.equal(OWNER_DESK_LABEL[0],x);
    const draw = (occupied:boolean) => record(ctx=>paintOwnerFurniture(ctx,x,y,1,null,1,occupied));
    const parts=JSON.parse(draw(true)) as Array<[string,number,number,number,number]>;
    const [,kx,ky,kw]=parts.find(([c])=>c==='#849298')!;
    const [,mx,my,mw]=parts.find(([c])=>c==='#465264')!;
    const [,sx,sy,sw]=parts.find(([c])=>c==='#e7dec6')!;
    assert.equal(kx+kw/2,0);
    assert.equal(mx+mw/2,0);
    assert.equal(sx+sw/2,0);
    assert.ok(0<sy && sy<=ky && ky<my && my<OWNER_DESK_LABEL[1]-y);
    assert.ok(draw(true).includes('#98e6fa') && !draw(false).includes('#98e6fa'));
  });
  test('party cues distinguish their intent without text', () => {
    const cues = new Set<string>();
    for (const kind of ['talk', 'meeting', 'game', 'dispatch', 'security'] as const) {
      const render = (ms: number) => record(ctx => paintPartyCue(ctx, 300, 200, 1, kind, ms));
      cues.add(render(0));
      assert.ok(render(0) !== render(180));
    }
    assert.equal(cues.size, 5);
  });
});

test('hold-only activities animate and respect reduced motion for both players and all recipients', () => {
  const person = (footX:number, footY:number) => ({footX, footY, facing:'Left' as const, moving:false});
  for (const kind of ['game','dispatch','security','meeting','talk'] as const) {
    const broadcast = kind === 'dispatch' || kind === 'security';
    const host = kind === 'game' ? person(1206,619) : person(290,169);
    const bots = new Map([['a',kind==='game'?person(1163,619):person(150,115)], ['b',person(440,223)]]);
    if (broadcast) bots.set('lead',host);
    const render = (ms:number, reduced=false, phase:'hold'|'return'='hold') => record(ctx =>
      paintPartyActivity(ctx,{kind,phase,progress:ms/10000,bots,owner:broadcast?undefined:host,
        leaderId:broadcast?'lead':undefined},ms,reduced));
    assert.equal(render(0,false,'return'),'[]');
    assert.equal(render(0,true),render(4000,true));
    assert.ok(render(0)!==render(1700));
    if (broadcast) assert.equal(render(9900).split('#fff7d7').length-1,2);
    if (kind==='game') {
      assert.ok(render(0).includes('#62f9fa'));
      assert.ok(render(0).includes('#ff82af'));
    }
  }
});
