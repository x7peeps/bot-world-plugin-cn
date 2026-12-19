import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import {
  CHARACTER_SPECS,
  SEATED_SEAT_OFFSETS,
  SEATED_SEAT_OVERFLOW_OFFSET,
  getThemeConfig,
  resolveActorSprite,
  resolveCharacterSpritePath,
  resolveSeatedSeatOffset,
} from '../shared/assets-catalog.ts';
import { MotionDirector } from '../shared/motion.ts';
import {
  StageRenderer,
  type StageOwnerAvatarInput,
  type StageRenderInput,
} from '../shared/stage-renderer.ts';
import {
  VALID_CHARACTER_IDS,
  createEmptySnapshot,
  type BotState,
  type WorkerState,
  type WorldSnapshot,
} from './types.ts';

const BOT_DESIGN_PX = 90;
const WORKER_DESIGN_PX = 74;
const SIT_ANCHOR: [number, number] = [0.5, 0.9];
const APPEARANCES = { b0: 'ddochi', b1: 'cloud_ops', b2: 'security' } as const;

function makeBot(id: string, name: string): BotState {
  return {
    id,
    name,
    agent: 'claude',
    paused: false,
    specialty: 'Triage',
    status: { kind: 'Idle' },
    currentTaskTitle: null,
    currentTool: null,
    lastActivityAt: 1000,
    homeChatId: 'c1',
    needsYouCount: 0,
    activeWorkerCount: 0,
  } as unknown as BotState;
}

function makeWorker(
  dispatchId: string,
  parentBotId: string,
  parentBotName: string,
  activity = 'working'
): WorkerState {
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
    worktreeId: 'wt_1',
    liveness: 'Live',
    activity,
    toolName: 'read_file',
    taskTitle: 'Inspect code',
    updatedAt: 1_700_050_000_000,
  } as unknown as WorkerState;
}

function makeSnapshot(botCount: number, withWorker = false): WorldSnapshot {
  const snap = createEmptySnapshot();
  snap.runtime.connected = true;
  for (let i = 0; i < botCount; i++) {
    const id = `b${i}`;
    snap.bots[id] = makeBot(id, `Bot ${i}`);
    snap.botOrder.push(id);
  }
  if (withWorker) {
    // activity 不用 'working'：在座 worker 工作时有 ±1.2px 的呼吸抖动，会干扰坐标断言
    snap.workers.w1 = makeWorker('w1', 'b0', 'Bot 0', 'waiting');
  }
  return snap;
}

/** 让 actor 处于「行走中」：直接注入一条进行中的 walk（MotionDirector 没有公开的建 walk 入口）。 */
function startWalk(
  motion: MotionDirector,
  actorKey: string,
  from: [number, number],
  to: [number, number]
): void {
  (motion as unknown as { activeWalks: unknown[] }).activeWalks.push({
    actorKey,
    segments: [{ from, to, duration: 2, carry: null }],
    segIdx: 0,
    segElapsed: 0,
    speedMultiplier: 1,
    workerMotion: null,
    trailAccum: 0,
  });
}

type DrawCall = { src: string; x: number; y: number; w: number; h: number; flipped: boolean };
type TextCall = { text: string; x: number; y: number };

function makeRecordingContext() {
  const draws: DrawCall[] = [];
  const texts: TextCall[] = [];
  const flipStack: boolean[] = [];
  let flipped = false;
  const ctx = {
    shadowBlur: 0,
    shadowColor: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    filter: 'none',
    save: () => {
      flipStack.push(flipped);
    },
    restore: () => {
      flipped = flipStack.pop() ?? false;
    },
    scale: (sx: number) => {
      if (sx < 0) flipped = !flipped;
    },
    translate: () => {},
    rotate: () => {},
    setTransform: () => {
      flipped = false;
    },
    resetTransform: () => {
      flipped = false;
    },
    setLineDash: () => {},
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    clip: () => {},
    fill: () => {},
    stroke: () => {},
    drawImage: (img: { src?: string }, x: number, y: number, w: number, h: number) => {
      draws.push({ src: String(img?.src ?? ''), x, y, w, h, flipped });
    },
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, x, y });
    },
    strokeText: () => {},
    measureText: (txt: string) => ({ width: txt.length * 6 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  return { ctx, draws, texts };
}

type StageHarness = {
  draws: DrawCall[];
  texts: TextCall[];
  selected: string[];
  failPaths: (src: string) => boolean;
  render: (snap: WorldSnapshot, extra?: Partial<StageRenderInput>) => MotionDirector;
  click: (x: number, y: number) => void;
};

function withStage<T>(run: (stage: StageHarness) => T): T {
  const g = globalThis as unknown as Record<string, unknown>;
  const keys = [
    'window',
    'document',
    'Image',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'ResizeObserver',
  ];
  const prev = new Map(keys.map((k) => [k, g[k]]));
  const { ctx, draws, texts } = makeRecordingContext();
  const handlers = new Map<string, (ev: unknown) => void>();
  const canvas = {
    width: 0,
    height: 0,
    style: { cursor: 'default' },
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: 1376,
      height: 768,
      right: 1376,
      bottom: 768,
    }),
    addEventListener: (ev: string, fn: (e: unknown) => void) => {
      handlers.set(ev, fn);
    },
    removeEventListener: () => {},
  } as unknown as HTMLCanvasElement;

  g.window = { devicePixelRatio: 1, addEventListener: () => {}, removeEventListener: () => {} };
  g.document = {
    hidden: false,
    createElement: () => ({ width: 0, height: 0, getContext: () => makeRecordingContext().ctx }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  g.ResizeObserver = class FakeResizeObserver {
    observe() {}
    disconnect() {}
  };
  g.requestAnimationFrame = () => 1;
  g.cancelAnimationFrame = () => {};

  const selected: string[] = [];
  const renderer = new StageRenderer(canvas, { onSelectBot: (id) => selected.push(id) });
  const stage: StageHarness = {
    draws,
    texts,
    selected,
    failPaths: () => false,
    render: (snap, extra = {}) => {
      const motion = extra.motion ?? new MotionDirector();
      renderer.update({
        snapshot: snap,
        themeId: 'startup_office',
        atmosphereMode: 'auto',
        weatherMode: 'clear',
        selectedBotId: null,
        redactMode: false,
        botAppearances: { ...APPEARANCES },
        customDeskPositions: {},
        motion,
        locale: 'en',
        ...extra,
      });
      return motion;
    },
    click: (x, y) => {
      handlers.get('click')?.({ clientX: x, clientY: y, altKey: false });
    },
  };

  g.Image = class FakeImage {
    complete = false;
    naturalWidth = 0;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private currentSrc = '';
    get src(): string {
      return this.currentSrc;
    }
    set src(value: string) {
      this.currentSrc = value;
      if (stage.failPaths(value)) {
        // 加载失败：complete 为 true 但没有像素，loadImage 拿不到图
        this.complete = true;
        this.naturalWidth = 0;
        queueMicrotask(() => this.onerror?.());
        return;
      }
      this.complete = true;
      this.naturalWidth = 192;
    }
  };

  try {
    return run(stage);
  } finally {
    for (const [k, v] of prev) g[k] = v;
  }
}

function characterDraws(stage: StageHarness): DrawCall[] {
  return stage.draws.filter((d) => d.src.includes('/assets/characters/'));
}

function findDraw(stage: StageHarness, id: string): DrawCall {
  const hit = characterDraws(stage).find((d) => d.src.includes(`/characters/${id}/`));
  assert.ok(
    hit,
    `expected a character draw for ${id}, got ${characterDraws(stage)
      .map((d) => d.src)
      .join(', ')}`
  );
  return hit;
}

const IDLE = (id: string) => `../assets/characters/${id}/idle.png`;
const SIT = (id: string) => `../assets/characters/${id}/sit.png`;

describe('Sit sprites (item 245)', () => {
  test('11 个角色都有 sit.png 路径且文件存在（192x192 RGBA），idle 路径不变', () => {
    assert.equal(VALID_CHARACTER_IDS.length, 11);
    for (const id of VALID_CHARACTER_IDS) {
      assert.equal(resolveCharacterSpritePath(id, 'sit'), SIT(id));
      assert.equal(resolveCharacterSpritePath(id), IDLE(id), `${id} idle 路径不应改变`);
      for (const file of [SIT(id), IDLE(id)]) {
        const abs = path.resolve('assets', file.replace('../assets/', ''));
        assert.ok(fs.existsSync(abs), `${file} 应存在`);
        const buf = fs.readFileSync(abs);
        assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${file} 应为 PNG`);
        assert.equal(buf.readUInt32BE(16), 192, `${file} 宽应为 192`);
        assert.equal(buf.readUInt32BE(20), 192, `${file} 高应为 192`);
        assert.equal(buf[24], 8, `${file} 位深应为 8`);
        assert.equal(buf[25], 6, `${file} 应为 RGBA`);
      }
    }
  });

  test('resolveActorSprite：坐姿用 sit、行走/非坐态用 idle、缺省角色回退 ddochi', () => {
    for (const id of VALID_CHARACTER_IDS) {
      assert.deepEqual(resolveActorSprite(id, true), {
        spritePath: SIT(id),
        fallbackSpritePath: IDLE(id),
      });
      assert.deepEqual(resolveActorSprite(id, false), {
        spritePath: IDLE(id),
        fallbackSpritePath: null,
      });
      // 坐姿沿用 idle 的 anchor，没有第二套表
      assert.deepEqual(CHARACTER_SPECS[id].anchor, SIT_ANCHOR);
    }
    assert.deepEqual(resolveActorSprite('not-a-character', true), {
      spritePath: SIT('ddochi'),
      fallbackSpritePath: IDLE('ddochi'),
    });
  });

  test('渲染：静止坐姿 bot 用 sit.png，行走中 bot 用 idle.png', () => {
    withStage((stage) => {
      const snap = makeSnapshot(1);
      const motion = new MotionDirector();
      stage.render(snap, { motion });
      const seated = findDraw(stage, 'ddochi');
      assert.equal(seated.src, SIT('ddochi'));
      assert.equal(seated.w, BOT_DESIGN_PX, '坐姿沿用 BOT_SPRITE_DESIGN_PX=90');

      stage.draws.length = 0;
      startWalk(motion, 'bot:b0', [100, 100], [318, 402]);
      stage.render(snap, { motion });
      const walking = findDraw(stage, 'ddochi');
      assert.equal(walking.src, IDLE('ddochi'), '行走中应使用 idle.png');
      assert.equal(walking.y, 100 - BOT_DESIGN_PX * SIT_ANCHOR[1], '行走坐标不带坐姿偏移');
    });
  });

  test('渲染：左向桌坐姿 sit 精灵水平镜像，右向桌不镜像', () => {
    withStage((stage) => {
      // startup_office：slot 0（b0）朝右，slot 2（b2）朝左
      stage.render(makeSnapshot(3));
      assert.equal(characterDraws(stage).length, 3, '三个 bot 各画一次');
      const right = findDraw(stage, 'ddochi');
      const left = findDraw(stage, 'security');
      assert.equal(right.src, SIT('ddochi'));
      assert.equal(right.flipped, false, '右向桌不镜像');
      assert.equal(left.src, SIT('security'));
      assert.equal(left.flipped, true, '左向桌 sit 精灵应水平镜像');
      assert.equal(left.x, -left.w / 2, '镜像围绕精灵中心');
      assert.equal(left.y, -left.h / 2, '镜像围绕精灵中心');
    });
  });

  test('渲染：sit.png 加载失败时回退 idle.png，不画占位灰块', () => {
    withStage((stage) => {
      stage.failPaths = (src) => src.endsWith('/sit.png');
      stage.render(makeSnapshot(1, true));
      const bot = findDraw(stage, 'ddochi');
      assert.equal(bot.src, IDLE('ddochi'), 'sit 加载失败应回退 idle');
      const worker = findDraw(stage, 'worker_helper');
      assert.equal(worker.src, IDLE('worker_helper'), 'worker_helper 的 sit 加载失败应回退 idle');
    });
  });

  test('坐姿座位偏移：按主题 × slot 生效（含 x/y），精灵、点击热区、气泡锚点都跟着偏移', () => {
    // 偏移表：四主题各 14 席，都是有限数；越界 / 未知主题 / 溢出席用默认值
    for (const themeId of ['startup_office', 'corporate_office', 'cyber_ops', 'cozy_cafe'] as const) {
      assert.equal(SEATED_SEAT_OFFSETS[themeId].length, 14, `${themeId} 应有 14 席偏移`);
      for (let slot = 0; slot < 14; slot++) {
        const [dx, dy] = resolveSeatedSeatOffset(themeId, slot);
        assert.ok(Number.isFinite(dx) && Number.isFinite(dy), `${themeId} slot ${slot} 偏移应为有限数`);
        assert.ok(Math.abs(dx) <= 80 && Math.abs(dy) <= 80, `${themeId} slot ${slot} 偏移应在合理范围`);
      }
      assert.deepEqual([...resolveSeatedSeatOffset(themeId, 14)], [...SEATED_SEAT_OVERFLOW_OFFSET]);
      assert.deepEqual([...resolveSeatedSeatOffset(themeId, 99)], [...SEATED_SEAT_OVERFLOW_OFFSET]);
    }
    assert.deepEqual([...resolveSeatedSeatOffset('not-a-theme', 0)], [...SEATED_SEAT_OVERFLOW_OFFSET]);
    assert.deepEqual([...SEATED_SEAT_OVERFLOW_OFFSET], [0, 8]);

    withStage((stage) => {
      const theme = getThemeConfig('startup_office', 'en');
      const desk = theme.botDesks[0];
      const [dx, dy] = resolveSeatedSeatOffset('startup_office', 0);
      assert.deepEqual([dx, dy], [-40, 16], 'startup_office slot 0 用表里的偏移');

      stage.render(makeSnapshot(1), { mvpBotId: 'b0' });
      const seated = findDraw(stage, 'ddochi');
      const seatedTopX = desk.x + dx - BOT_DESIGN_PX * SIT_ANCHOR[0];
      const seatedTop = desk.y + dy - BOT_DESIGN_PX * SIT_ANCHOR[1];
      const idleTop = desk.y - BOT_DESIGN_PX * SIT_ANCHOR[1];
      assert.equal(seated.x, seatedTopX, '坐姿精灵按座位偏移横移');
      assert.equal(seated.y, seatedTop, '坐姿精灵按座位偏移下移');
      assert.equal(seated.h, BOT_DESIGN_PX);

      // 气泡锚点（spriteTopY）派生出的 MVP 皇冠应贴着坐姿精灵顶部
      const crown = stage.texts.find((t) => t.text === '👑');
      assert.ok(crown, 'MVP 皇冠应被绘制');
      const crownH = 16;
      const expectedCrownY = seatedTop - crownH - 3 + crownH * 0.52;
      assert.ok(
        Math.abs(crown.y - expectedCrownY) < 0.01,
        `皇冠应跟随坐姿精灵顶部，实际 y=${crown.y}，期望 ${expectedCrownY}`
      );

      // 点击热区：旧顶部（未偏移）不再命中；新精灵左侧（原热区之外）能命中
      stage.click(desk.x, idleTop + 2);
      assert.deepEqual(stage.selected, [], '坐姿偏移后，原精灵顶部不应再命中');
      stage.click(seatedTopX + 7, seatedTop + 4);
      assert.deepEqual(stage.selected, ['b0'], '坐姿偏移后，新位置应可点中');
    });
  });

  test('worker_helper 坐姿用 worker_helper/sit.png 且保持 0.72 scale', () => {
    withStage((stage) => {
      const theme = getThemeConfig('startup_office', 'en');
      const desk = theme.botDesks[0];
      const [dx, dy] = resolveSeatedSeatOffset('startup_office', 0);
      const seatX = desk.x + desk.workerOffset[0] + dx;
      const seatY = desk.y + desk.workerOffset[1] + dy;
      assert.equal(CHARACTER_SPECS.worker_helper.scale, 0.72);

      stage.render(makeSnapshot(1, true));
      const worker = findDraw(stage, 'worker_helper');
      const size = WORKER_DESIGN_PX * 0.72;
      assert.equal(worker.src, SIT('worker_helper'));
      assert.ok(Math.abs(worker.w - size) < 1e-9, `worker 显示宽度应为 ${size}，实际 ${worker.w}`);
      assert.ok(Math.abs(worker.h - size) < 1e-9, `worker 显示高度应为 ${size}，实际 ${worker.h}`);
      assert.ok(Math.abs(worker.x - (seatX - size * SIT_ANCHOR[0])) < 1e-9, 'worker 坐姿套用所属 bot 的 x 偏移');
      assert.ok(
        Math.abs(worker.y - (seatY - size * SIT_ANCHOR[1])) < 1e-9,
        'worker 坐姿套用所属 bot 的 y 偏移'
      );
    });
  });

  test('owner avatar 漫游保持 idle，不受坐姿影响', () => {
    withStage((stage) => {
      const ownerAvatar: StageOwnerAvatarInput = {
        roaming: true,
        x: 0.5,
        y: 0.5,
        facing: 'Right',
        walkPhase: 0,
        isMoving: false,
        ripple: null,
        nearbyBotId: null,
        ownerTag: 'YOU',
      };
      stage.render(makeSnapshot(1), { ownerAvatar });
      const src = fs.readFileSync(path.resolve('shared/stage-renderer.ts'), 'utf8');
      assert.ok(
        /spritePath: resolveCharacterSpritePath\('ddochi'\),/.test(src),
        'owner avatar 仍读 ddochi idle.png'
      );
      assert.ok(
        !characterDraws(stage).some((d) => d.src.endsWith('/sit.png') && d.y < 320),
        'owner avatar 位置不应出现坐姿精灵'
      );
    });
  });
});
