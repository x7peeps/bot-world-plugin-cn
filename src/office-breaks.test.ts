import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { MotionDirector } from '../shared/motion.ts';
import { OFFICE_BREAKS, type OfficeBreakKind } from '../shared/office-breaks.ts';
import { officeBreakActorMotion } from '../shared/office-break-effects.ts';
import { createEmptySnapshot, type BotState, type WorldSnapshot } from './types.ts';

const theme = getThemeConfig('startup_office');
function fixture(count = 1) {
  const snap = createEmptySnapshot();
  snap.runtime.connected = true;
  for (let i = 0; i < count; ++i) {
    const id = `b${i}`;
    snap.botOrder.push(id);
    snap.bots[id] = {
      id, name: id, agent: 'claude', specialty: 'Triage', paused: false, status: { kind: 'Idle' },
      currentTaskTitle: null, currentTool: null, lastActivityAt: 1000, homeChatId: '',
      needsYouCount: 0, activeWorkerCount: 0,
    } as BotState;
  }
  const motion = new MotionDirector();
  motion.banterEnabled = false;
  return { snap, motion };
}

function waitFor(motion: MotionDirector, snap: WorldSnapshot, kind: OfficeBreakKind) {
  for (let frame = 0; frame < 800; ++frame) {
    motion.step(.25, snap, theme, undefined, true);
    const a = motion.officeBreak;
    if (a?.kind === kind && a.phase === 'action' && a.progress > .42) return a;
  }
  throw new Error(`No production scheduled interaction: ${kind}`);
}

test('production idle scheduler runs all facilities and desk breaks in bounded occupancy, includes both walk phases, and never mutates the snapshot', () => {
  const { snap, motion } = fixture(20);
  const initial = JSON.stringify(snap);
  const phases = new Map<OfficeBreakKind, Set<string>>();
  for (let i = 0; i < 680; ++i) {
    motion.step(.25, snap, theme, undefined, true);
    const fx = motion.officeBreak;
    const walking = snap.botOrder.filter((id) => {
      const d = motion.layout.botDesks.get(id)!;
      return motion.actorPose(`bot:${id}`, [d.x, d.y]).isWalking;
    });
    assert.ok(walking.length <= 1);
    if (!fx) { assert.equal(walking.length, 0); continue; }
    const p = phases.get(fx.kind) ?? new Set();
    p.add(fx.phase);
    phases.set(fx.kind, p);
    const d = motion.layout.botDesks.get(fx.botId)!;
    if (fx.kind === 'slack' || fx.kind === 'nap') {
      assert.deepEqual(fx.screen, d.screen);
      assert.deepEqual(fx.position, [d.x, d.y]);
      assert.deepEqual(walking, []);
    } else if (fx.phase === 'action') {
      assert.deepEqual(fx.position, theme.officeInteractions!.spots[fx.kind].foot);
      assert.deepEqual(walking, [fx.botId]);
    }
  }
  for (const kind of OFFICE_BREAKS) {
    assert.deepEqual([...phases.get(kind)!], kind === 'slack' || kind === 'nap'
      ? ['action'] : ['outbound', 'action', 'inbound']);
  }
  assert.equal(JSON.stringify(snap), initial);
});

test('real status, a held task, replay/disabled timeline, paused bots and legacy themes clear and suppress ambient action', () => {
  for (const kind of OFFICE_BREAKS) {
    const { snap, motion } = fixture();
    const fx = waitFor(motion, snap, kind);
    assert.equal(fx.botId, 'b0');
    snap.bots.b0.status = { kind: 'Working' } as BotState['status'];
    // Same method called by StageRenderer.update before render (no elapsed tick required).
    motion.syncOfficeBreak(snap, true);
    assert.equal(motion.officeBreak, null);
    const d = motion.layout.botDesks.get('b0')!;
    assert.equal(motion.actorPose('bot:b0', [d.x,d.y]).isWalking, false);
  }

  const { snap, motion } = fixture();
  waitFor(motion, snap, 'tea');
  motion.syncOfficeBreak(snap, false);
  assert.equal(motion.officeBreak, null);
  for (let i = 0; i < 120; i++) motion.step(.25, snap, theme);
  assert.equal(motion.officeBreak, null);
  snap.bots.b0.currentTaskTitle = 'Actual task';
  for (let i = 0; i < 80; i++) motion.step(.25, snap, theme, undefined, true);
  assert.equal(motion.officeBreak, null);
  snap.bots.b0.currentTaskTitle = null;
  snap.bots.b0.paused = true;
  for (let i = 0; i < 80; i++) motion.step(.25, snap, theme, undefined, true);
  assert.equal(motion.officeBreak, null);
  snap.bots.b0.paused = false;
  for (const id of ['cozy_cafe','corporate_office','cyber_ops']) {
    for (let i = 0; i < 80; i++) motion.step(.25, snap, getThemeConfig(id), undefined, true);
    assert.equal(motion.officeBreak, null);
  }
});

test('real handoff motion cancels a screen easter egg even if the bot snapshot is still Idle', () => {
  const { snap, motion } = fixture();
  waitFor(motion, snap, 'slack');
  motion.enqueueEvents([{
    kind: 'Handoff', from: { kind: 'Bot', botId: 'b0', botName: 'Bot 0' }, to: { kind: 'BossDesk' },
    messageId: 'qa', subject: 'Work',
  }], snap, theme);
  assert.equal(motion.officeBreak, null);
  assert.equal(snap.bots.b0.status.kind, 'Idle');
});

test('a dragged desk has no physical monitor; desk easter eggs cannot mis-paint an unrelated empty screen', () => {
  const { snap, motion } = fixture();
  const moved = { b0: { x: 294, y: 320 } };
  const visited = new Set<OfficeBreakKind>();
  for (let i = 0; i < 520; i++) {
    motion.step(.25, snap, theme, moved, true);
    if (motion.officeBreak) visited.add(motion.officeBreak.kind);
  }
  assert.equal(motion.layout.botDesks.get('b0')?.screen, undefined);
  assert.deepEqual([...visited], ['tea','sofa','stretch','books','cycle','arcade']);
});

test('physical actor effects include left-right stretches, settling into a sofa and doze-to-wake', () => {
  const { snap, motion } = fixture();
  const stretch = waitFor(motion, snap, 'stretch');
  const sofa = { ...stretch, kind: 'sofa', progress: .5 } as const;
  const nap = { ...stretch, kind: 'nap', progress: .55 } as const;
  const wake = { ...nap, progress: .88 };
  assert.ok(officeBreakActorMotion(sofa).rise > 20 && officeBreakActorMotion(sofa).turn < -.5);
  assert.ok(officeBreakActorMotion(nap).squash < .85);
  assert.ok(officeBreakActorMotion(wake).rise > 4);
  const energies = Array.from({ length: 5 }, (_, i) =>
    officeBreakActorMotion({ ...stretch, progress: .5, time: i * .5 }).slide);
  assert.ok(energies.some((x) => x > 5) && energies.some((x) => x < -5));
});
