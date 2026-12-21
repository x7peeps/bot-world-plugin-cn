import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import {
  SEATED_SEAT_OFFSETS,
  SEATED_SEAT_OVERFLOW_OFFSET,
  deskPosition,
  getThemeConfig,
  resolveSeatedSeatOffset,
} from '../shared/assets-catalog.ts';
import { StageLayout, MotionDirector } from '../shared/motion.ts';
import { createEmptySnapshot, type BotState, type WorkerState } from './types.ts';

function makeBot(id: string, name: string, statusKind: string): BotState {
  return {
    id,
    name,
    agent: 'claude',
    paused: false,
    specialty: 'Triage',
    status: { kind: statusKind } as any,
    currentTaskTitle: null,
    currentTool: null,
    lastActivityAt: 1000,
    homeChatId: 'c1',
    needsYouCount: 0,
    activeWorkerCount: 0,
  } as BotState;
}

function makeWorker(dispatchId: string, parentBotId: string, parentBotName: string): WorkerState {
  return {
    dispatchId,
    taskId: 't1',
    runId: 'r1',
    parentBotId,
    parentBotName,
    provider: 'claude',
    model: 'sonnet',
    workerState: 'ready',
    dispatchStatus: 'dispatched',
    terminalState: 'attached',
    terminalHandle: 'term_1',
    worktreeId: 'wt_1',
    liveness: 'Live',
    activity: 'working',
    toolName: 'read_file',
    taskTitle: 'Inspect code',
    updatedAt: 1_700_050_000_000,
  } as WorkerState;
}

function makeSnapshot(bots: Record<string, BotState>, botOrder: string[], workers: Record<string, WorkerState>): any {
  const snap = createEmptySnapshot();
  snap.bots = bots;
  snap.botOrder = botOrder;
  snap.workers = workers;
  return snap;
}

describe('Desk facing propagation (item 245)', () => {
  test('StageLayout propagates theme desk facing to botDesks and workerSeats', () => {
    const theme = getThemeConfig('cyber_ops', 'en');
    // cyber_ops slot 0: facing right, slot 1: facing left
    const bots: Record<string, BotState> = {};
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      const id = `b${i}`;
      bots[id] = makeBot(id, `Bot ${i}`, 'Idle');
      order.push(id);
    }
    const workers: Record<string, WorkerState> = {
      w1: makeWorker('w1', 'b0', 'Bot 0'),
    };
    const snap = makeSnapshot(bots, order, workers);

    const layout = StageLayout.fromSnapshot(snap, theme);
    // botDesks facing should match theme slots
    assert.equal(layout.botDesks.get('b0')?.facing, 'right');
    assert.equal(layout.botDesks.get('b1')?.facing, 'left');
    // workerSeat facing should inherit from parent desk
    const wSeat = layout.workerSeats.get('w1');
    assert.ok(wSeat);
    assert.equal(wSeat.facing, 'right');
  });

  test('actorPose for non-walking bot uses desk facing', () => {
    const theme = getThemeConfig('cyber_ops', 'en');
    const bots: Record<string, BotState> = {};
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      const id = `b${i}`;
      bots[id] = makeBot(id, `Bot ${i}`, 'Idle');
      order.push(id);
    }
    const snap = makeSnapshot(bots, order, {});
    const motion = new MotionDirector();
    motion.syncLayout(snap, theme);
    // b1 has facing left in cyber_ops
    const pose = motion.actorPose('bot:b1', [100, 100]);
    assert.equal(pose.facing, 'Left');
    // b0 has facing right
    const pose2 = motion.actorPose('bot:b0', [100, 100]);
    assert.equal(pose2.facing, 'Right');
  });

  test('actorPose for non-walking worker uses seat facing (inherits desk facing)', () => {
    const theme = getThemeConfig('startup_office', 'en');
    const bots: Record<string, BotState> = {};
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      const id = `b${i}`;
      bots[id] = makeBot(id, `Bot ${i}`, 'Idle');
      order.push(id);
    }
    const workers: Record<string, WorkerState> = {
      w1: makeWorker('w1', 'b0', 'Bot 0'),
    };
    const snap = makeSnapshot(bots, order, workers);
    const motion = new MotionDirector();
    motion.syncLayout(snap, theme);
    // w1 belongs to b0 (facing right)
    const pose = motion.actorPose('worker:w1', [100, 100]);
    assert.equal(pose.facing, 'Right');
  });

  test('all 4 themes propagate facing', () => {
    for (const themeId of ['startup_office', 'corporate_office', 'cyber_ops', 'cozy_cafe'] as const) {
      const theme = getThemeConfig(themeId, 'en');
      // Verify theme slots have facing values
      for (const desk of theme.botDesks) {
        assert.ok(['left', 'right'].includes(desk.facing));
      }
      // Verify layout propagation
      const bots: Record<string, BotState> = {};
      const order: string[] = [];
      for (let i = 0; i < 3; i++) {
        const id = `b${i}`;
        bots[id] = makeBot(id, `Bot ${i}`, 'Idle');
        order.push(id);
      }
      const snap = makeSnapshot(bots, order, {});
      const layout = StageLayout.fromSnapshot(snap, theme);
      for (let i = 0; i < 3; i++) {
        const desk = theme.botDesks[i];
        const botDesk = layout.botDesks.get(`b${i}`);
        assert.ok(botDesk);
        assert.equal(botDesk.facing, desk.facing);
      }
    }
  });

  test('stage-renderer bot/worker actor spriteFlip matches desk facing', () => {
    const src = fs.readFileSync(path.resolve('shared/stage-renderer.ts'), 'utf8');
    // Bot actor push must set spriteFlip based on pose.facing
    assert.ok(
      /facing: pose\.facing,\n\s+spriteFlip: pose\.facing === 'Left' && !towardMonitor \? 'horizontal' : 'none',/.test(src),
      'bot actor push should set spriteFlip from pose.facing'
    );
    // Worker actor pushes must also set spriteFlip from pose.facing
    assert.ok(
      (src.match(/facing: pose\.facing,\n\s+spriteFlip: pose\.facing === 'Left' \? 'horizontal' : 'none',/g) || []).length >= 2,
      'worker actor pushes should set spriteFlip from pose.facing'
    );
    // Drawing code must apply horizontal flip
    assert.ok(src.includes("ctx.scale(actor.spriteFlip === 'horizontal' ? -1 : 1"), 'draw code should handle horizontal spriteFlip');
    assert.ok(src.includes("actor.spriteFlip === 'horizontal' ? -1 : 1, actor.officeMotion?.squash ?? 1"), 'horizontal mirror preserves normal height');
  });

  test('overflow seats: 15 bots (idx >= theme.botDesks.length) keep facing, overflow grid position and actorPose', () => {
    for (const themeId of ['startup_office', 'corporate_office', 'cyber_ops', 'cozy_cafe'] as const) {
      const theme = getThemeConfig(themeId, 'en');
      assert.ok(theme.botDesks.length < 15, `${themeId} 的主题桌位应少于 15 个`);
      const bots: Record<string, BotState> = {};
      const order: string[] = [];
      for (let i = 0; i < 15; i++) {
        const id = `b${i}`;
        bots[id] = makeBot(id, `Bot ${i}`, 'Idle');
        order.push(id);
      }
      const workers: Record<string, WorkerState> = {
        w15: makeWorker('w15', 'b14', 'Bot 14'),
      };
      const snap = makeSnapshot(bots, order, workers);

      // 不应抛错（此前 idx >= 14 时 theme.botDesks[idx].facing 崩溃）
      const layout = StageLayout.fromSnapshot(snap, theme);
      const overflowDesk = layout.botDesks.get('b14');
      assert.ok(overflowDesk, `${themeId}: 第 15 个 bot 应有座位`);
      assert.equal(overflowDesk.facing, 'right', `${themeId}: 溢出座位 facing 回退 right`);
      const [expectX, expectY] = deskPosition(theme, 14);
      assert.equal(overflowDesk.x, expectX, `${themeId}: 溢出座位 x 走 overflow grid`);
      assert.equal(overflowDesk.y, expectY, `${themeId}: 溢出座位 y 走 overflow grid`);

      const overflowWorker = layout.workerSeats.get('w15');
      assert.ok(overflowWorker, `${themeId}: 挂在溢出 bot 下的 worker 应有座位`);
      assert.equal(overflowWorker.facing, overflowDesk.facing, 'worker 座位继承回退后的 facing');

      // 溢出座位（idx >= 14）的坐姿偏移走默认回退值，表内 slot 用自己的值
      assert.deepEqual(
        [...resolveSeatedSeatOffset(themeId, 14)],
        themeId === 'startup_office' ? [0, 0] : [...SEATED_SEAT_OVERFLOW_OFFSET],
        `${themeId}: 溢出席按画面工位使用偏移`
      );
      assert.deepEqual([...resolveSeatedSeatOffset(themeId, 0)], [...SEATED_SEAT_OFFSETS[themeId][0]]);

      const motion = new MotionDirector();
      motion.syncLayout(snap, theme);
      const pose = motion.actorPose('bot:b14', [overflowDesk.x, overflowDesk.y]);
      assert.equal(pose.facing, 'Right');
      assert.equal(pose.isWalking, false);
    }
  });
});

test('startup office idle bots walk to both break areas and return to their own desk', () => {
  const theme = getThemeConfig('startup_office');
  const snap = makeSnapshot({ b0: makeBot('b0', 'Bot 0', 'Idle') }, ['b0'], {});
  const motion = new MotionDirector();
  motion.banterEnabled = false;
  const start: [number, number] = [theme.botDesks[0].x, theme.botDesks[0].y];
  let activity = false, living = false, returned = false;
  const near = (x: number, y: number, points: readonly (readonly [number, number])[]) =>
    points.some(([px, py]) => Math.hypot(px - x, py - y) < 8);
  for (let frame = 0; frame < 420; frame++) {
    motion.step(0.25, snap, theme, undefined, true);
    const pose = motion.actorPose('bot:b0', start);
    if (pose.isWalking && theme.officeNavigation) {
      activity ||= near(pose.footX, pose.footY, theme.officeNavigation.activity);
      living ||= near(pose.footX, pose.footY, theme.officeNavigation.living);
    } else if (activity || living) {
      returned ||= pose.footX === start[0] && pose.footY === start[1];
    }
  }
  assert.ok(activity && living && returned, 'a lone idle bot visits both areas and returns');
});

test('ambient walks are opt-in and a returning bot yields to Working', () => {
  const theme = getThemeConfig('startup_office');
  const snap = makeSnapshot({ b0: makeBot('b0', 'Bot 0', 'Idle') }, ['b0'], {});
  const motion = new MotionDirector();
  const start: [number, number] = [theme.botDesks[0].x, theme.botDesks[0].y];
  for (let frame = 0; frame < 120; frame++) motion.step(0.25, snap, theme);
  assert.equal(motion.actorPose('bot:b0', start).isWalking, false, 'replay and other consumers remain static');
  for (let frame = 0; frame < 120; frame++) {
    motion.step(0.25, snap, theme, undefined, true);
    if (motion.actorPose('bot:b0', start).isWalking) break;
  }
  assert.ok(motion.actorPose('bot:b0', start).isWalking);
  snap.bots.b0 = makeBot('b0', 'Bot 0', 'Working');
  motion.step(0.25, snap, theme, undefined, true);
  assert.equal(motion.actorPose('bot:b0', start).isWalking, false);
  assert.deepEqual([motion.actorPose('bot:b0', start).footX, motion.actorPose('bot:b0', start).footY], start);
});
