import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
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
    const theme = getThemeConfig('startup_office', 'en');
    // startup_office slot 0: facing right, slot 2: facing left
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
    assert.equal(layout.botDesks.get('b2')?.facing, 'left');
    // workerSeat facing should inherit from parent desk
    const wSeat = layout.workerSeats.get('w1');
    assert.ok(wSeat);
    assert.equal(wSeat.facing, 'right');
  });

  test('actorPose for non-walking bot uses desk facing', () => {
    const theme = getThemeConfig('startup_office', 'en');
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
    // b2 has facing left in startup_office
    const pose = motion.actorPose('bot:b2', [100, 100]);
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
      /facing: pose\.facing,\n\s+spriteFlip: pose\.facing === 'Left' \? 'horizontal' : 'none',/.test(src),
      'bot actor push should set spriteFlip from pose.facing'
    );
    // Worker actor pushes must also set spriteFlip from pose.facing
    assert.ok(
      (src.match(/facing: pose\.facing,\n\s+spriteFlip: pose\.facing === 'Left' \? 'horizontal' : 'none',/g) || []).length >= 2,
      'worker actor pushes should set spriteFlip from pose.facing'
    );
    // Drawing code must apply horizontal flip
    assert.ok(src.includes("if (actor.spriteFlip === 'horizontal')"), 'draw code should handle horizontal spriteFlip');
    assert.ok(src.includes("ctx.scale(-1, 1);"), 'flip must use horizontal scale(-1,1)');
  });
});
