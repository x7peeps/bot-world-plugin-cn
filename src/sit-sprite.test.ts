import {broadcastReportDuration,readBroadcastReport} from '../shared/broadcast-report.ts';
import {BROADCAST_REPORT_COPY} from '../shared/i18n-broadcast-report.ts';
import {DELIVERY_PREVIEW_COPY} from '../shared/i18n-delivery-preview.ts';
import {VERSION_BOARD_COPY} from '../shared/i18n-version-board.ts';
import {versionBoardSummary} from '../shared/version-board-paint.ts';
import {versionBoardFromPackage} from '../shared/version-board.ts';
import { computeBotRpgProfile } from '../shared/bot-rpg.ts';
import { liveSceneSnapshot, projectOfficeForLive } from '../shared/live-office-model.ts';
import { actorAt, type ActorHit } from '../shared/actor-hit.ts';
import {PETAL_FACILITIES,petalFacilityLabel} from '../shared/petal-recreation.ts';
import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';
import { diffSnapshots } from './events.ts';
import {
  CHARACTER_SPECS,
  OFFICE_MONITOR_SEAT_SCALE,
  OFFICE_ADJACENT_HELPER_SCALE,
  SEATED_SEAT_OFFSETS,
  SEATED_SEAT_OVERFLOW_OFFSET,
  getThemeConfig,
  resolveActorSprite,
  resolveCharacterSpritePath,
  resolveSeatedSeatOffset,
} from '../shared/assets-catalog.ts';
import { MotionDirector, ReplayController } from '../shared/motion.ts';
import {
  StageRenderer,
  type StageOwnerAvatarInput,
  type StageRenderInput,
} from '../shared/stage-renderer.ts';
import {
  VALID_CHARACTER_IDS,
  POOL_CHARACTER_IDS,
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
    snap.workers.w1 = makeWorker('w1', 'b0', 'Bot 0', 'working');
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

type DrawCall = { src: string; x: number; y: number; w: number; h: number; flipped: boolean;
  bounds: number[]; turn: number };
type TextCall = { text: string; x: number; y: number };

function makeRecordingContext() {
  const draws: DrawCall[] = [];
  const texts: TextCall[] = [];
  const fills: string[] = [];
  const rectFills: string[] = [];
  let m = [1,0,0,1,0,0], turn=0, flipped=false;
  const stack: Array<{m:number[];turn:number;flipped:boolean}> = [];
  const multiply = ([x,y,z,w,u,v]:number[]) => {
    const [a,b,c,d,e,f]=m;
    m=[a*x+c*y,b*x+d*y,a*z+c*w,b*z+d*w,a*u+c*v+e,b*u+d*v+f];
  };
  const bounds=(x:number,y:number,w:number,h:number) => {
    const [a,b,c,d,e,f]=m;
    const corners=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([xx,yy])=>[a*xx+c*yy+e,b*xx+d*yy+f]);
    return [Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),
      Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))];
  };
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
    save: () => { stack.push({m:[...m],turn,flipped}); },
    restore: () => { const frame=stack.pop(); if(frame){m=frame.m;turn=frame.turn;flipped=frame.flipped;} },
    scale: (sx: number,sy=sx) => { if (sx < 0) flipped=!flipped; multiply([sx,0,0,sy,0,0]); },
    translate: (x:number,y:number) => multiply([1,0,0,1,x,y]),
    rotate: (r:number) => {turn+=r; multiply([Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0]);},
    setTransform: (...transform:number[]) => {m=transform;turn=0;flipped=false;},
    resetTransform: () => {m=[1,0,0,1,0,0];turn=0;flipped=false;},
    setLineDash: () => {},
    clearRect: () => {},
    fillRect: () => {rectFills.push(ctx.fillStyle);},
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
    fill: () => { fills.push(ctx.fillStyle); },
    stroke: () => {},
    drawImage: (img: { src?: string; dataset?: {walkSource?:string} }, x: number, y: number, w: number, h: number) => {
      draws.push({ src: String(img?.src ?? img?.dataset?.walkSource ?? ''), x, y, w, h, flipped, bounds: bounds(x,y,w,h),turn });
    },
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, x, y });
    },
    strokeText: () => {},
    measureText: (txt: string) => ({ width: txt.length * 6 }),
    createImageData: (w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:()=>{},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  return { ctx, draws, texts, fills, rectFills };
}

type StageHarness = {
  renderer:StageRenderer;
  size:{width:number;height:number;left:number;top:number};
  emit:(event:string,id?:number,x?:number,y?:number)=>void;
  captured:Set<number>;
  draws: DrawCall[];
  texts: TextCall[];
  fills: string[];
  rectFills:string[];
  selected: string[];
  failPaths: (src: string) => boolean;
  render: (snap: WorldSnapshot, extra?: Partial<StageRenderInput>) => MotionDirector;
  click: (x: number, y: number) => void;
  nextFrame: (now: number) => void;
};

function withStage<T>(run: (stage: StageHarness) => T, reducedMotion=false, options:Partial<ConstructorParameters<typeof StageRenderer>[1]>={}): T {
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
  const { ctx, draws, texts, fills,rectFills } = makeRecordingContext();
  const handlers = new Map<string, (ev: unknown) => void>();
  const size = {left:0,top:0,width:1376,height:768};
  const captured = new Set<number>();
  const canvas = {
    setPointerCapture:(id:number)=>captured.add(id),
    hasPointerCapture:(id:number)=>captured.has(id),
    releasePointerCapture:(id:number)=>captured.delete(id),
    width: 0,
    height: 0,
    style: { cursor: 'default' },
    removeAttribute:()=>{},
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      ...size,
      right: 1376,
      bottom: 768,
    }),
    addEventListener: (ev: string, fn: (e: unknown) => void) => {
      handlers.set(ev, fn);
    },
    removeEventListener: () => {},
  } as unknown as HTMLCanvasElement;

  g.window = { devicePixelRatio: 1, addEventListener: (key:string,fn:()=>void) => handlers.set(key,fn), removeEventListener: () => {} };
  if(reducedMotion)Object.assign(g.window!,{matchMedia:()=>({matches:true})});
  g.document = {
    hidden: false,
    createElement: () => ({ dataset:{}, width: 0, height: 0, getContext: () => makeRecordingContext().ctx }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  g.ResizeObserver = class FakeResizeObserver {
    observe() {}
    disconnect() {}
  };
  let nextFrame: FrameRequestCallback | undefined;
  g.requestAnimationFrame = (cb: FrameRequestCallback) => { nextFrame = cb; return 1; };
  g.cancelAnimationFrame = () => { nextFrame = undefined; };

  const selected: string[] = [];
  const renderer = new StageRenderer(canvas, { onSelectBot: (id) => selected.push(id),...options });
  const stage: StageHarness = {
    renderer,size,captured,
    emit:(event,pointerId=1,x=0,y=0)=>handlers.get(event)?.({
      pointerId,clientX:x+size.left,clientY:y+size.top,button:0,isPrimary:true,isTrusted:true,
    }),
    draws,
    texts,
    fills,
    rectFills,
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
    nextFrame(now) {
      const current = nextFrame;
      nextFrame = undefined;
      current?.(now);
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

const BACK = (id: string) => `../assets/characters/${id}/sit-back.png`;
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

  test('渲染：联排桌 bot 面向屏幕（sit-back.png），行走中用 idle.png', () => {
    withStage((stage) => {
      const snap = makeSnapshot(1);
      const motion = new MotionDirector();
      stage.render(snap, { motion });
      const seated = findDraw(stage, 'ddochi');
      assert.equal(seated.src, BACK('ddochi'));
      assert.equal(seated.w, BOT_DESIGN_PX * OFFICE_MONITOR_SEAT_SCALE);

      stage.draws.length = 0;
      const desk = getThemeConfig('startup_office').botDesks[0];
      startWalk(motion, 'bot:b0', [100, 100], [desk.x, desk.y]);
      stage.render(snap, { motion });
      const walking = findDraw(stage, 'ddochi');
      assert.equal(walking.src, IDLE('ddochi'), '行走中应使用 idle.png');
      assert.ok(Math.abs(walking.bounds[1] - (100 - BOT_DESIGN_PX * OFFICE_MONITOR_SEAT_SCALE * SIT_ANCHOR[1])) < 1e-8);
      assert.ok(Math.abs(walking.bounds[2]-walking.bounds[0] - (seated.bounds[2]-seated.bounds[0]))<1e-8, 'studio start/stop has one box size');
    });
  });

  test('rear poses for ten pets and the helper exist; floor drops stand until the bot returns to a physical desk', () => {
    for (const id of [...POOL_CHARACTER_IDS,'worker_helper']) {
      const png = fs.readFileSync(path.resolve('assets', 'characters', id, 'sit-back.png'));
      assert.equal(png.readUInt32BE(16), 192);
      assert.equal(png.readUInt32BE(20), 192);
      assert.equal(png[25], 6, 'transparent RGBA');
    }
    withStage((stage) => {
      stage.render(makeSnapshot(1), { customDeskPositions: { b0: { x: 350, y: 300 } } });
      assert.equal(findDraw(stage, 'ddochi').src, IDLE('ddochi'), 'no chair on an empty floor tile');
      stage.draws.length=0;
      stage.render(makeSnapshot(1), { customDeskPositions: {} });
      assert.equal(findDraw(stage, 'ddochi').src, BACK('ddochi'), 'returning to a monitor restores sitting');
    });
  });

  test('渲染：左向桌坐姿 sit 精灵水平镜像，右向桌不镜像', () => {
    withStage((stage) => {
      // cyber_ops：slot 0（b0）朝右，slot 1（b1）朝左
      stage.render(makeSnapshot(3), { themeId: 'cyber_ops' });
      assert.equal(characterDraws(stage).length, 3, '三个 bot 各画一次');
      const right = findDraw(stage, 'ddochi');
      const left = findDraw(stage, 'cloud_ops');
      assert.equal(right.src, SIT('ddochi'));
      assert.equal(right.flipped, false, '右向桌不镜像');
      assert.equal(left.src, SIT('cloud_ops'));
      assert.equal(left.flipped, true, '左向桌 sit 精灵应水平镜像');
      assert.equal(left.x, -left.w / 2, '镜像围绕精灵中心');
      assert.equal(left.y, -left.h / 2, '镜像围绕精灵中心');
    });
  });

  test('startup office draws 20 seats and 20 helpers without sprite overlap', () => {
    withStage((stage) => {
      const snap = makeSnapshot(20);
      for (const id of snap.botOrder) {
        snap.workers[id] = makeWorker(id, id, snap.bots[id].name, 'working');
      }
      stage.render(snap);
      const sprites = characterDraws(stage);
      const bots = sprites.filter((d) => !d.src.includes('/worker_helper/'));
      assert.equal(bots.length, 20);
      assert.equal(sprites.length, 40);
      const lean = new Set<number>();
      for (const bot of bots) {
        assert.ok(bot.src.endsWith('/sit-back.png') && !bot.flipped);
        assert.equal(bot.w, BOT_DESIGN_PX * OFFICE_MONITOR_SEAT_SCALE);
        lean.add(bot.turn);
      }
      const theme = getThemeConfig('startup_office');
      const seats = [...theme.botDesks.map(({ x, y }) => [x, y]), ...(theme.designedOverflow ?? [])];
      assert.equal(seats.length, 20);
      assert.ok(lean.size >= 4, 'resting turns vary, but are stable on rerender');
      for (const [x,y] of seats) {
        stage.click(x,y-34);
      }
      assert.equal(new Set(stage.selected).size,20);
      for (const [i, a] of sprites.entries()) {
        for (const b of sprites.slice(i + 1)) {
          const [x0,y0,x1,y1]=a.bounds,[bx0,by0,bx1,by1]=b.bounds;
          assert.ok(x1 <= bx0 || bx1 <= x0 || y1 <= by0 || by1 <= y0,
            `sprite ${a.bounds} overlaps ${b.bounds}`);
        }
      }
    });
  });

  test('the live Petal desk never changes main pet canvas geometry across work ticks and tool updates', () => {
    withStage((stage) => {
      const snap=makeSnapshot(3,true);
      snap.bots.b1.status={kind:'NeedsOwner',count:1,prompt:null,optionsCount:0};
      snap.bots.b2.status={kind:'Blocked',reason:null};
      const theme=getThemeConfig('startup_office');
      const motion=stage.render(snap,{atmosphereMode:'day'});
      const ids=['ddochi','cloud_ops','security'] as const;
      const geometry=()=>ids.map(id=>{const d=findDraw(stage,id); return [d.src,d.bounds,d.turn,d.w,d.h];});
      const before=geometry();
      function setTool(tool: string) {
        const prev=structuredClone(snap);
        snap.bots.b0.status={kind:'Working',tool};
        snap.bots.b0.currentTool=tool;
        motion.enqueueEvents(diffSnapshots(prev,snap,false,'en'),snap,theme);
        stage.draws.length=0;
        stage.render(snap,{motion,atmosphereMode:'day'});
        assert.deepEqual(geometry(),before,'starting work and changing tool leave the seated body untouched');
      }
      setTool('apply_patch');
      const clock=performance.now();
      let painted=0;
      for(let i=1;i<=180;i++){
        if(i===61) setTool('read_file');
        if(i===125) {
          stage.draws.length=0;
          stage.render(snap,{motion,atmosphereMode:'night'});
          assert.deepEqual(geometry(),before,'changing local light does not move the sprite');
        }
        stage.draws.length=0;
        stage.nextFrame(clock+i*50);
        if(!characterDraws(stage).length)continue;
        painted++;
        assert.deepEqual(geometry(),before,`frame ${i}`);
      }
      assert.ok(painted>=35,`painted only ${painted} frames`);
    });
  });

  test('idle bots in classic themes no longer flood the stage with a coffee status badge',()=>{
    withStage((stage)=>{
      stage.render(makeSnapshot(3),{themeId:'cozy_cafe',atmosphereMode:'day'});
      assert.equal(characterDraws(stage).length,3);
      assert.ok(stage.texts.every(t=>t.text!=='☕'));
    });
  });

  test('transient packaged character failure recovers its own art without a persistent square or a request storm',()=>{
    withStage(stage=>{
      const oldNow=Date.now;let now=oldNow();Date.now=()=>now;
      try{
        const paths:string[]=[];let blocked=true;
        stage.failPaths=src=>{if(src.includes('/characters/ddochi/')){paths.push(src);return blocked;}return false;};
        const snapshot=makeSnapshot(1),motion=stage.render(snapshot);
        const cache=(stage.renderer as unknown as {imageCache:Map<string,HTMLImageElement>}).imageCache;
        // Deterministic asynchronous image load error; no actual network.
        // Multiple failed assets must not each synchronously repaint a fleet.
        const render=stage.renderer.renderNow.bind(stage.renderer);let failurePaints=0;
        stage.renderer.renderNow=()=>{failurePaints++;return render();};
        for(const [path,image] of [...cache])if(path.includes('/characters/ddochi/'))image.onerror?.(new Event('error'));
        assert.equal(failurePaints,0,'failed atlas fetches schedule recovery, not one full fleet render per error');
        stage.renderer.renderNow=render;
        const firstCount=paths.length;
        assert.ok(firstCount>=2);
        stage.draws.length=0;stage.render(snapshot,{motion});
        assert.equal(paths.length,firstCount,'failed images do not hammer the serving host every frame');
        assert.ok(!stage.fills.includes('#334155'),'unavailable character is not a full-size gray block');
        blocked=false;now+=2000;stage.draws.length=0;
        stage.render(snapshot,{motion});
        assert.equal(findDraw(stage,'ddochi').src,BACK('ddochi'),'same character art retries and recovers after a temporary load error');
        assert.ok(paths.length>firstCount);
      }finally{stage.renderer.dispose();Date.now=oldNow;}
    });
  });

  test('渲染：sit.png 加载失败时回退 idle.png，不画占位灰块', () => {
    withStage((stage) => {
      stage.failPaths = (src) => /\/sit(?:-back)?\.png$/.test(src);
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
      const expected = themeId === 'startup_office' ? [0, 0] : [...SEATED_SEAT_OVERFLOW_OFFSET];
      assert.deepEqual([...resolveSeatedSeatOffset(themeId, 14)], expected);
      assert.deepEqual([...resolveSeatedSeatOffset(themeId, 99)], expected);
    }
    assert.deepEqual([...resolveSeatedSeatOffset('not-a-theme', 0)], [...SEATED_SEAT_OVERFLOW_OFFSET]);
    assert.deepEqual([...SEATED_SEAT_OVERFLOW_OFFSET], [0, 8]);

    withStage((stage) => {
      const theme = getThemeConfig('cyber_ops', 'en');
      const desk = theme.botDesks[0];
      const [dx, dy] = resolveSeatedSeatOffset('cyber_ops', 0);
      assert.deepEqual([dx, dy], [-30, 13], 'cyber_ops slot 0 用表里的偏移');

      stage.render(makeSnapshot(1), { mvpBotId: 'b0', themeId: 'cyber_ops' });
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

  test('worker_helper 紧凑席用 sit.png 并缩放以避免和邻桌相碰', () => {
    withStage((stage) => {
      const theme = getThemeConfig('startup_office', 'en');
      const desk = theme.botDesks[0];
      const [dx, dy] = resolveSeatedSeatOffset('startup_office', 0);
      const seatX = desk.x + desk.workerOffset[0] + dx;
      const seatY = desk.y + desk.workerOffset[1] + dy;
      assert.equal(CHARACTER_SPECS.worker_helper.scale, 0.72);

      stage.render(makeSnapshot(1, true));
      const worker = findDraw(stage, 'worker_helper');
      const size = WORKER_DESIGN_PX * OFFICE_ADJACENT_HELPER_SCALE;
      assert.equal(worker.src, BACK('worker_helper'));
      assert.ok(Math.abs(worker.w - size) < 1e-9, `worker 显示宽度应为 ${size}，实际 ${worker.w}`);
      assert.ok(Math.abs(worker.h - size) < 1e-9, `worker 显示高度应为 ${size}，实际 ${worker.h}`);
      assert.ok(Math.abs(worker.bounds[0] - (seatX - size * SIT_ANCHOR[0])) <= 1, 'worker 坐姿套用所属 bot 的 x 偏移及稳定轻微偏移');
      assert.ok(
        Math.abs(worker.bounds[1] - (seatY - size * SIT_ANCHOR[1])) <= 1,
        'worker 坐姿套用所属 bot 的 y 偏移'
      );
    });
  });

  test('studio helper uses exactly the same canvas box in queue, at work, walking out and replay isolation', () => {
    withStage((stage) => {
      const theme = getThemeConfig('startup_office');
      const snapshot = makeSnapshot(1,true);
      const motion = new MotionDirector();
      const paint = () => {stage.draws.length=0;stage.render(snapshot,{motion});return findDraw(stage,'worker_helper');};
      const seated=paint();
      snapshot.workers.w1.activity='waiting';
      paint();
      // The queued point can be on the other side of the chair. Wait for the real
      // walking transition to settle, while checking the same size in each moving frame.
      for(let i=0;i<24&&motion.studioAssistants.actors()[0].phase!=='waiting';i++) {
        motion.step(.05,snapshot,theme);
        const walking=paint();
        assert.equal(walking.w,seated.w);
        assert.equal(walking.h,seated.h);
      }
      const waiting=paint();
      assert.equal(waiting.src,IDLE('worker_helper'));
      const sameSize = (actual: DrawCall) => {
        for(const [lo,hi] of [[0,2],[1,3]]) {
          assert.ok(Math.abs(actual.bounds[hi]-actual.bounds[lo]-(seated.bounds[hi]-seated.bounds[lo]))<1e-8);
        }
      };
      sameSize(waiting);
      assert.equal(motion.studioAssistants.actors()[0].phase,'waiting');
      const replay = new ReplayController(); replay.isReplay=true;
      stage.draws.length=0;
      stage.render(snapshot,{motion,replay});
      assert.equal(motion.studioAssistants.enabled,false);
      assert.equal(findDraw(stage,'worker_helper').src,SIT('worker_helper'),'replay uses legacy view');
      paint();
      delete snapshot.workers.w1;
      sameSize(paint());
      motion.step(.25,snapshot,theme);
      const leaving=paint();
      sameSize(leaving);
      assert.equal(leaving.src,IDLE('worker_helper'));
    });
  });

  test('live studio prints a transparent name on all 20 avatars without dropping name or avatar clicks', () => {
    withStage((stage) => {
      const snap = makeSnapshot(20);
      const names=Array.from({length:20},(_,i)=>'宠'+String(i).padStart(2,'0'));
      const theme=getThemeConfig('startup_office');
      for(const [i,id] of snap.botOrder.entries()) {
        snap.bots[id].name=names[i];
        snap.bots[id].currentTaskTitle='Only in detail';
        snap.workers[id]=makeWorker(id,id,names[i]);
      }
      stage.render(snap);
      assert.ok(!stage.fills.includes('rgba(24, 24, 27, 0.88)'), 'no dark plate in the live studio');
      assert.ok(!stage.fills.includes('#0f766e'), 'no separate helper badge behind the names');
      assert.ok(!stage.texts.some(t=>t.text.includes('Only in')), 'task detail text no longer occupies the wall');
      const shapes=characterDraws(stage).filter(d=>!d.src.includes('/worker_helper/'));
      const renderedNames=stage.texts.filter(t=>names.includes(t.text));
      assert.equal(renderedNames.length,20);
      const [x,y,w,h]=theme.officeInteractions!.screens[0];
      assert.ok(!renderedNames.some(t=>t.x>=x&&t.x<=x+w&&t.y>=y&&t.y<=y+h));
      for(const [i,name] of names.entries()) {
        const pt=renderedNames.find(t=>t.text===name)!;
        const shape=shapes.find(({bounds:[x0,y0,x1,y1]})=>pt.x>x0&&pt.x<x1&&pt.y>y0&&pt.y<y1);
        assert.ok(shape, `${name} must be on its avatar`);
        stage.click(pt.x,pt.y);
        assert.equal(stage.selected.at(-1),snap.botOrder[i]);
      }
      const plaque=stage.texts.find(t=>t.text.includes('★ Owner Desk'))!;
      assert.equal(plaque.x,692);
      assert.ok(plaque.y>=149 && plaque.y<=166);
      assert.ok(stage.texts.some(t=>t.text.includes('Entrance')));
      assert.ok(stage.texts.some(t=>t.text.includes('Automation Board')));
    });
  });

  test('native standing sprites face the current leg and clear the mirror on returning to a monitor',()=>{
    withStage(stage=>{
      const snap=makeSnapshot(1);
      for(const [id,right] of [['ddochi',false],['security',false],['cve',true],['personal_assist',true]] as const){
        const botAppearances={b0:id};
        for(const [dx,dy,face] of [[50,0,'Right'],[-50,0,'Left'],[0,-40,'Up'],[0,40,'Down']] as const){
          const motion=new MotionDirector();
          startWalk(motion,'bot:b0',[870,400],[870+dx,400+dy]);
          stage.draws.length=0;
          stage.render(snap,{motion,botAppearances});
          const walk=findDraw(stage,id);
          assert.equal(walk.src,IDLE(id));
          assert.equal(walk.flipped,dx!==0 && (dx>0)!==right);
          assert.equal(motion.actorPose('bot:b0',[0,0]).facing,face);
        }
        stage.draws.length=0;
        stage.render(snap,{botAppearances});
        const seated=findDraw(stage,id);
        assert.equal(seated.src,BACK(id));
        assert.equal(seated.flipped,false);
      }
    });
  });

  test('studio label follows a walking sprite; overlapping movers do not stack name text', () => {
    withStage((stage) => {
      const s=makeSnapshot(2);
      s.bots.b0.name='甲';
      s.bots.b1.name='乙';
      const m=new MotionDirector();
      stage.render(s,{motion:m});
      const initial=stage.texts.find(t=>t.text==='甲')!;
      assert.ok(initial);
      stage.texts.length=0;
      startWalk(m,'bot:b0',[809,495],[984,495]);
      stage.render(s,{motion:m});
      const moving=stage.texts.find(t=>t.text==='甲')!;
      assert.ok(moving);
      assert.ok(Math.abs(moving.x-809)<3 && Math.abs(moving.y-495)<18);
      assert.notEqual(moving.x,initial.x);
      stage.click(moving.x,moving.y);
      assert.equal(stage.selected.at(-1),'b0');
      stage.texts.length=0;
      startWalk(m,'bot:b1',[809,495],[984,495]);
      stage.render(s,{motion:m});
      const pair=stage.texts.filter(t=>['甲','乙'].includes(t.text));
      assert.equal(pair.length,2);
      assert.ok(Math.abs(pair[0].y-pair[1].y)>=12 || Math.abs(pair[0].x-pair[1].x)>=16,
        'both names remain visible at a complete overlap');
    });
  });

  test('studio and legacy tags show every character, including joined emoji and Latin suffixes', () => {
    withStage(stage=>{
      const snap=makeSnapshot(1);
      const name='小助理海外自动化团队👩‍💻AutomationCoordinator-华东分部';
      snap.bots.b0.name=name;
      for (const themeId of ['startup_office','cozy_cafe'] as const) {
        stage.texts.length=0;
        stage.render(snap,{themeId});
        const rows=stage.texts.filter(t=>t.text && name.includes(t.text));
        assert.equal(rows.map(r=>r.text).join(''),name);
        assert.ok(rows.length>1 && rows.some(r=>r.text.includes('👩‍💻')));
        for (let i=1;i<rows.length;i++) assert.ok(rows[i].y-rows[i-1].y>=10);
      }
    });
  });

  test('replay and non-studio maps still draw the original bot nameplate with its hit area', () => {
    withStage((stage) => {
      const s=makeSnapshot(1);
      stage.render(s,{themeId:'cozy_cafe'});
      assert.ok(stage.fills.includes('rgba(24, 24, 27, 0.88)'));
      stage.fills.length=0;stage.texts.length=0;
      const replay=new ReplayController();
      replay.isReplay=true;
      stage.render(s,{replay});
      assert.ok(stage.fills.includes('rgba(24, 24, 27, 0.88)'));
      const name=stage.texts.find(t=>t.text==='Bot 0')!;
      assert.ok(name);
      stage.click(name.x,name.y);
      assert.equal(stage.selected.at(-1),'b0');
    });
  });

  test('changing language repaints landmarks, all facility hints and the owner tag on the same stage',()=>{
    withStage(stage=>{
      const snap=makeSnapshot(1), motion=new MotionDirector();
      const ownerAvatar: StageOwnerAvatarInput={
        roaming:true,x:.5,y:.5,facing:'Right',walkPhase:0,isMoving:false,ripple:null,
        nearbyBotId:null,ownerTag:'YOU',
      };
      for(const locale of ['zh-CN','en','ko','zh-CN'] as const){
        stage.texts.length=0;
        stage.render(snap,{motion,locale,ownerAvatar});
        const labels=stage.texts.map(t=>t.text);
        const theme=getThemeConfig('startup_office',locale);
        assert.ok(labels.includes('★ '+theme.bossDesk.label));
        assert.ok(labels.includes('▸ '+theme.officeDoor.label));
        assert.ok(labels.includes('◷ '+theme.automationBoard.label));
        for(const k of PETAL_FACILITIES)assert.ok(labels.includes(petalFacilityLabel(k,locale)),k);
        assert.ok(labels.includes({'zh-CN':'你',en:'YOU',ko:'나'}[locale]));
        if(locale!=='zh-CN')assert.ok(!labels.some(text=>/\p{Script=Han}/u.test(text)),labels.join('|'));
      }
    });
  });

  test('owner avatar 漫游使用独立绘制，不出现坐姿精灵', () => {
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
      const [w, h] = getThemeConfig('startup_office').designSize;
      const atOwner = characterDraws(stage).filter((d) =>
        Math.abs(d.x + d.w * SIT_ANCHOR[0] - w * ownerAvatar.x) < 1 &&
        Math.abs(d.y + d.h * SIT_ANCHOR[1] - h * ownerAvatar.y) < 1
      );
      assert.ok(stage.texts.some((t) => t.text === 'YOU' && t.x === w * ownerAvatar.x));
      assert.equal(atOwner.length, 0, 'owner 位置不应出现坐姿精灵');
    });
  });
});

describe('Office canvas gesture ownership and pose tracking',()=>{
  test('crossing a walker after focus cannot transfer capture or a delayed tap',()=>withStage(stage=>{
    const snap=makeSnapshot(2);
    const motion=stage.render(snap);
    stage.renderer.setPageVisible(false);
    startWalk(motion,'bot:b1',[211,315],[121,315]);
    stage.renderer.setPageVisible(true);
    stage.emit('focus');
    stage.emit('pointerdown',3,173,280);
    stage.emit('pointerdown',7,211,280);
    stage.emit('pointerleave',7);
    stage.emit('pointercancel',7);
    stage.emit('pointerup',7);
    assert.deepEqual([...stage.captured],[3]);
    stage.draws.length=0;
    stage.emit('pointermove',3,730,315);
    const dragged=characterDraws(stage).at(-1)!;
    assert.equal(dragged.src,IDLE('ddochi'));
    assert.ok(dragged.bounds[0]<730 && dragged.bounds[2]>730);
    stage.emit('pointerup',3,821,450);
    stage.click(211,280);
    assert.equal(stage.selected.length,0);
    stage.emit('pointerdown',4,173,280);
    stage.emit('pointerup',4,173,280);
    stage.click(211,280);
    assert.deepEqual(stage.selected,['b0']);
  }));

  test('blur, cancellation, lost capture and tab hiding release only the active gesture',()=>withStage(stage=>{
    const snap=makeSnapshot(4);
    const motion=stage.render(snap);
    assert.ok(motion.dropOfficeBot(snap,'b1','tea'));
    const before=motion.officeVisits;
    for(const event of ['blur','pointercancel','lostpointercapture','hide']) {
      stage.emit('pointerdown',1,173,280);
      stage.emit('pointermove',1,730,315);
      assert.ok(stage.captured.has(1));
      stage.draws.length=0;
      if(event==='hide'){
        stage.renderer.setPageVisible(false);
        stage.renderer.setPageVisible(true);
      } else stage.emit(event);
      stage.emit('pointerup',1,730,315);
      assert.equal(stage.captured.size,0);
      assert.equal(findDraw(stage,'ddochi').src,BACK('ddochi'));
      assert.deepEqual(motion.officeVisits,before);
    }
  }));

  test('read-only panel settles a visitor on its own chair without a document save',()=>withStage(stage=>{
    const snap=makeSnapshot(1);
    const motion=stage.render(snap);
    assert.ok(motion.dropOfficeBot(snap,'b0','tea'));
    stage.render(snap,{motion});
    const [x,y]=motion.officeVisits[0].position;
    stage.emit('pointerdown',8,x,y-30);
    stage.emit('pointermove',8,821,450);
    stage.draws.length=0;
    stage.emit('pointerup',8,821,450);
    assert.equal(motion.officeVisits.length,0);
    assert.equal(findDraw(stage,'ddochi').src,BACK('ddochi'));
    assert.ok(motion.layout.botDesks.get('b0')?.screen);
  }));

  test('speech and pointer use the same frame after scroll, resize, DPR change and resume',()=>withStage(stage=>{
    const snap=makeSnapshot(1),motion=stage.render(snap);
    motion.bubbles.push({id:42,anchorActorKey:'bot:b0',normalText:'Hello',redactedText:'Hello',
      kind:'Normal',ttl:5,maxTtl:5,fallbackPos:[1200,700]});
    for(const scale of [1,.5,1.25]) {
      stage.renderer.setPageVisible(false);
      Object.assign(stage.size,{left:130,top:-77,width:1376*scale,height:768*scale});
      Object.assign(window,{devicePixelRatio:scale===1?1:2});
      stage.draws.length=stage.texts.length=0;
      stage.renderer.setPageVisible(true);
      // The recorder transforms sprite pixels, but records fillText in CSS units.
      const [l,t,r,b]=findDraw(stage,'ddochi').bounds.map(v=>v/window.devicePixelRatio);
      const text=stage.texts.find(row=>row.text==='Hello')!;
      assert.ok(text && Math.abs(text.x-(l+r)/2)<2 && text.y<t && Math.abs(text.y-t)<40,JSON.stringify({scale,text,box:[l,t,r,b],rows:stage.texts}));
      stage.emit('click',1,(l+r)/2,(t+b)/2);
      assert.equal(stage.selected.at(-1),'b0');
      stage.selected.length=0;
      if(scale===1)startWalk(motion,'bot:b0',[890,450],[990,450]);
    }
  }));
});

test('a working occupant uses the exchanged desktop while its previous owner is at coffee',()=>withStage(stage=>{
  const snap=makeSnapshot(2);
  const deskKeepsakes={b0:'duck',b1:'camera'} as const;
  snap.bots.b1.status={kind:'Working',tool:'code'};
  const motion=stage.render(snap,{deskKeepsakes});
  const a=motion.layout.botDesks.get('b0')!,b=motion.layout.botDesks.get('b1')!;
  const before=stage.renderer.deskDisplayForDetail('b0')!.items[0];
  assert.ok(motion.dropOfficeBot(snap,'b0','tea'));
  const customDeskPositions={b0:{x:b.x,y:b.y},b1:{x:a.x,y:a.y}};
  const render=()=>stage.render(snap,{motion,deskKeepsakes,customDeskPositions});
  render();
  motion.deskMoves.step(8);
  stage.draws.length=stage.fills.length=0;
  render();
  const item=stage.renderer.deskDisplayForDetail('b1')!.items[0];
  assert.deepEqual([item.id,item.x,item.y],['camera',before.x,before.y]);
  assert.equal(stage.renderer.deskDisplayForDetail('b0')!.items[0].id,'duck');
  assert.equal(motion.officeVisits[0].botId,'b0');
  const user=findDraw(stage,'cloud_ops');
  assert.equal(user.src,BACK('cloud_ops'));
  assert.ok(user.bounds[0]<a.x && user.bounds[2]>a.x);
  assert.ok(stage.fills.some(color=>color==='#ffe4c4'||color==='#fff3d6'));
  stage.click(a.x,a.y-35);
  assert.deepEqual(stage.selected,['b1']);
}));

test('transparent walker margins and hidden furniture pixels do not steal another body',()=>withStage(()=>{
  const body={x:173,y:313,flip:false,pivot:.5,fit:1,squash:1,turn:0};
  const desk:ActorHit={botId:'seat',rect:[140,250,64,64],body};
  const pixels=new Uint8ClampedArray(64*64*4);
  pixels[(32*64+40)*4+3]=255;
  const source=document.createElement('canvas');
  const original=document.createElement;
  Object.assign(document,{createElement:()=>({getContext:()=>({
    drawImage:()=>{},getImageData:()=>({data:pixels}),
  })})});
  try {
    const walker:ActorHit={botId:'walker',rect:[164,250,64,64],body:{...body,source}};
    const label:ActorHit={botId:'walker',rect:[160,280,65,15]};
    assert.equal(actorAt([desk,walker,label],172,282)?.botId,'seat');
    walker.body!.flip=true;
    assert.equal(actorAt([desk,walker,label],188,282)?.botId,'walker');
    walker.body!.viewport={originX:0,originY:0,scale:1,designW:1376,designH:768};
    walker.body!.y=290;
    assert.equal(actorAt([desk,walker,label],188,282)?.botId,'seat');
  } finally {
    Object.assign(document,{createElement:original});
  }
}));


describe('compact office map level tags',()=>{
  test('the real office paint path follows existing XP thresholds, defaults to level 1 and removes the tag when switched off',()=>withStage(stage=>{
    const snap=makeSnapshot(3,true), profiles={
      b0:computeBotRpgProfile('b0',{xp:39,completions:6789}),
      b1:computeBotRpgProfile('b1',{xp:40}),
    };
    for(const themeId of ['startup_office','cozy_cafe'] as const){
      for(const locale of ['zh-CN','en','ko'] as const){
        stage.texts.length=0;stage.render(snap,{themeId,locale,rpgProfiles:profiles});
        assert.deepEqual(stage.texts.map(t=>t.text).filter(t=>t.startsWith('Lv.')).sort(),['Lv.1','Lv.1','Lv.2']);
        assert.ok(!stage.texts.some(t=>t.text.includes('6789')));
        stage.texts.length=0;stage.render(snap,{themeId,locale,rpgProfiles:profiles,showBotLevels:false});
        assert.ok(!stage.texts.some(t=>t.text.startsWith('Lv.')));
        assert.ok(stage.texts.some(t=>t.text==='Bot 0'));
      }
    }
  }));
  test('a legacy watchdog warning and a level tag get separate rows, and hiding levels keeps the warning',()=>withStage(stage=>{
    const snap=makeSnapshot(1);
    const stuckAlerts=[{targetKind:'bot' as const,botId:'b0',botName:'Bot 0',elapsedMs:1020000,elapsedMinutes:17,
      lastChangedAtMs:1000,lastStatusKind:'Working',lastTool:null,lastTaskTitle:null}];
    const settings={themeId:'cozy_cafe' as const,rpgProfiles:{b0:computeBotRpgProfile('b0',{xp:750})},stuckAlerts};
    stage.render(snap,settings);
    const level=stage.texts.find(t=>t.text==='Lv.7'), warning=stage.texts.find(t=>t.text==='⏳ 17m');
    assert.ok(level&&warning&&level.y-warning.y>=13);
    stage.texts.length=0;stage.render(snap,{...settings,showBotLevels:false});
    assert.ok(stage.texts.some(t=>t.text==='⏳ 17m'));
    assert.ok(!stage.texts.some(t=>t.text.startsWith('Lv.')));
  }));
  test('live/capture paint the same projected levels, and dense name groups stay in the canvas',()=>withStage(stage=>{
    const snap=makeSnapshot(20,true);
    snap.bots.b0.name='VERY PRIVATE LONG NAME THAT IS NEVER A CAPTURE LABEL';
    snap.bots.b1.name='音乐制作人';
    const source=projectOfficeForLive(snap,{theme:'startup_office',atmosphere:'night',weather:'clear',appearances:{},
      rpgProfiles:{b0:{xp:750},b1:{xp:500}}});
    const {snapshot,appearances,botLevels}=liveSceneSnapshot(source);
    stage.size.width=960;stage.size.height=540;stage.emit('resize');
    stage.render(snapshot,{redactMode:true,botAppearances:appearances,botLevels,showBotLevels:source.showBotLevels});
    const tags=stage.texts.filter(t=>t.text.startsWith('Lv.'));
    assert.equal(tags.length,20);
    assert.equal(new Set(tags.map(t=>t.x.toFixed(1)+':'+t.y.toFixed(1))).size,20);
    assert.ok(tags.every(t=>t.x>10&&t.x<950&&t.y>5&&t.y<535));
    assert.ok(tags.some(t=>t.text==='Lv.7')&&tags.some(t=>t.text==='Lv.6'));
    assert.ok(stage.texts.some(t=>t.text==='Music'));
    assert.ok(stage.texts.every(t=>!/^Coworker [0-9]+$/.test(t.text)));
    assert.ok(stage.texts.every(t=>!t.text.includes('PRIVATE')));
  }));
});

test('safe role labels appear identically in the ordinary and both projected office draw paths across locales',()=>withStage(stage=>{
  const original=makeSnapshot(3,true);
  original.bots.b0.name='小助理';original.bots.b1.name='音乐制作人';original.bots.b2.name='PRIVATE_PERSON_FIXTURE';
  const projected=projectOfficeForLive(original,{theme:'startup_office',atmosphere:'night',weather:'clear',appearances:{}});
  const cases=[['zh-CN','小助理','音乐制作'],['en','Assistant','Music'],['ko','보조','음악 제작']] as const;
  for(const [locale,assistant,music] of cases){
    stage.texts.length=0;stage.render(original,{locale});
    assert.ok(stage.texts.some(t=>t.text===assistant),locale+' ordinary assistant');
    assert.ok(stage.texts.some(t=>t.text===music),locale+' ordinary music');
    const {snapshot,appearances,botLevels}=liveSceneSnapshot(projected,locale);
    stage.texts.length=0;stage.render(snapshot,{locale,redactMode:true,botAppearances:appearances,botLevels});
    assert.ok(stage.texts.some(t=>t.text===assistant),locale+' projected assistant');
    assert.ok(stage.texts.some(t=>t.text===music),locale+' projected music');
    assert.ok(stage.texts.every(t=>!t.text.includes('PRIVATE')&&!/^(?:Coworker|동료|同事) \d+$/.test(t.text)));
  }
}));

test('an approved advisor draws a short pixel cue at the existing desk, never on a working coworker',()=>withStage(stage=>{
 const s=makeSnapshot(1);const now=Date.now();s.initialSyncComplete=true;s.capturedAt=now;s.bots.b0.lastActivityAt=now;
 const advisor={scope:'live',slot:0,motion:'look-board',startsAt:now-500,endsAt:now+3800,reducedMotion:true} as const;
 stage.render(s,{advisor,redactMode:true});
 assert.ok(stage.rectFills.includes('#183832'),'approved advisor icon uses the actual stage painter');
 stage.rectFills.length=0;s.bots.b0.status={kind:'Working',tool:null};
 stage.render(s,{advisor,redactMode:true});
 assert.ok(!stage.rectFills.includes('#183832'));
}));

test('the ordinary and projected offices draw the same version board, including dark and reduced-motion views',()=>withStage(stage=>{
  const original=makeSnapshot(17,true),versionBoard={runningVersion:'1.7.4',changes:['versionBoard'] as const};
  for(const locale of ['zh-CN','en','ko'] as const){
    const words=VERSION_BOARD_COPY[locale];
    for(const atmosphereMode of ['day','night'] as const){
      const opts={versionBoard,locale,atmosphereMode};
      stage.texts.length=0;
      stage.render(original,opts);
      const boardLabels=[words.header,words.title.replace('{version}','1.7.4'),'1.',words.summary.versionBoard];
      assert.deepEqual(stage.texts.filter(t=>boardLabels.includes(t.text)).map(t=>t.text).sort(),boardLabels.sort());
      const scene=projectOfficeForLive(original,{theme:'startup_office',atmosphere:atmosphereMode,weather:'clear',appearances:{},versionBoard});
      const {snapshot,appearances}=liveSceneSnapshot(scene);
      stage.texts.length=0;
      stage.render(snapshot,{...opts,versionBoard:scene.versionBoard,redactMode:true,botAppearances:appearances});
      assert.deepEqual(stage.texts.filter(t=>boardLabels.includes(t.text)).map(t=>t.text).sort(),boardLabels);
      stage.texts.length=0;
      stage.render(snapshot,{...opts,versionBoard:null});
      assert.ok(!stage.texts.some(t=>boardLabels.includes(t.text)));
    }
  }
},true));


test('both empty movie frames are text-free in ordinary and anonymous offices; hiding never removes the version board',()=>withStage(stage=>{
  const original=makeSnapshot(15,true);
  const versionBoard={runningVersion:'1.7.5',changes:['movieBillboards'] as const};
  const captions=()=>stage.texts.filter(t=>t.x===0&&(t.y===-70||t.y===-11));
  const frames=()=>stage.rectFills.filter(color=>color==='#322b40').length;
  const clear=()=>{stage.texts.length=0;stage.rectFills.length=0;};
  for(const locale of ['zh-CN','en','ko'] as const){
    for(const atmosphereMode of ['day','night'] as const){
      clear();stage.render(original,{locale,atmosphereMode,versionBoard});
      assert.equal(frames(),2);assert.deepEqual(captions(),[]);
      const scene=projectOfficeForLive(original,{theme:'startup_office',atmosphere:atmosphereMode,weather:'clear',appearances:{},versionBoard});
      const {snapshot,appearances}=liveSceneSnapshot(scene,locale);
      clear();stage.render(snapshot,{locale,atmosphereMode,versionBoard,redactMode:true,botAppearances:appearances});
      assert.equal(frames(),2);assert.deepEqual(captions(),[]);
      clear();stage.render(snapshot,{locale,atmosphereMode,versionBoard,showMovieBillboards:false});
      assert.equal(frames(),0);
      assert.ok(stage.texts.some(t=>t.text===VERSION_BOARD_COPY[locale].title.replace('{version}','1.7.5')));
      clear();stage.render(original,{themeId:'cozy_cafe',locale,atmosphereMode,versionBoard});
      assert.equal(frames(),0);
    }
  }
},true));

test('safe delivery preview renders beside its live/ordinary actor without changing work; paused or reduced view is bounded',()=>withStage(stage=>{
  const original=makeSnapshot(1,true);
  const now=Date.now(),cue={kind:'image' as const,botId:'b0',publicCue:true,startsAt:now,until:now+5000,pixels:'b'.repeat(384)};
  stage.render(original,{deliveryPreview:cue,locale:'zh-CN'});
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY['zh-CN'].image));
  assert.ok(stage.draws.some(t=>!t.src&&t.w>25&&t.w<=54),'approved pixels use a bounded in-memory raster');
  const source=projectOfficeForLive(original,{theme:'startup_office',atmosphere:'night',weather:'clear',appearances:{},deliveryPreview:cue});
  const {snapshot,appearances}=liveSceneSnapshot(source,'ko');
  const before=original.bots.b0.status;
  stage.texts.length=0;
  stage.render(snapshot,{redactMode:true,botAppearances:appearances,deliveryPreview:{...source.deliveryPreview!,botId:'live-1',publicCue:true},locale:'ko'});
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.ko.image));
  assert.equal(original.bots.b0.status,before);
  stage.texts.length=0;stage.renderer.setActive(false);stage.renderer.setActive(true);
  stage.render(snapshot,{redactMode:true,botAppearances:appearances,deliveryPreview:{...source.deliveryPreview!,botId:'live-1',publicCue:true},locale:'ko'});
  assert.ok(!stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.ko.image));
},true));

test('the office keeps the report head cue; the live renderer expands approved text only and clears it on operator blur',()=>withStage(stage=>{
  const original=makeSnapshot(1);
  const t=Date.now(),report=readBroadcastReport({category:'news',title:'Office recap',lines:['Today the map changed.','The layout uses less space.']})!;
  const cue={kind:'report' as const,startsAt:t,until:t+broadcastReportDuration(report),report,publicCue:true,botId:'b0'};
  stage.render(original,{deliveryPreview:cue,locale:'en'});
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.en.report));
  assert.ok(!stage.texts.some(t=>t.text===report.title));
  stage.texts.length=0;
  stage.render(original,{deliveryPreview:cue,locale:'en',expandDeliveryReports:true});
  assert.ok(stage.texts.some(t=>t.text===BROADCAST_REPORT_COPY.en.news+' · '+BROADCAST_REPORT_COPY.en.approved));
  assert.ok(stage.texts.some(t=>t.text===report.title)&&report.lines.every(line=>stage.texts.some(t=>t.text===line)));
  stage.texts.length=0;
  stage.emit('blur');
  stage.render(original,{deliveryPreview:cue,locale:'en',expandDeliveryReports:true});
  assert.ok(!stage.texts.some(t=>t.text===report.title));
},true));

test('a version board grip drags and resets only in the normal editor, never while live',()=>{
 const committed:(readonly [number,number]|null)[]=[];
 const change=(p:readonly [number,number]|null)=>{committed.push(p);return true;};
 const snapshot=makeSnapshot(6),versionBoard={runningVersion:'1.7.7',changes:['versionBoard'] as const};
 withStage(stage=>{
   stage.render(snapshot,{versionBoard,showMovieBillboards:false});
   stage.emit('pointerdown',1,470,679);stage.emit('pointermove',1,300,677);stage.emit('pointerup',1,300,677);
   assert.deepEqual(committed,[[344,728]]);
 },false,{onMoveVersionBoard:change});
 withStage(stage=>{
   stage.render(snapshot,{versionBoard,versionBoardPlacement:[344,728],showMovieBillboards:false});
   stage.emit('pointerdown',1,389,728);stage.emit('pointerup',1,389,728);
   assert.deepEqual(committed,[[344,728],null]);
 },false,{onMoveVersionBoard:change});
 withStage(stage=>{
   stage.render(snapshot,{versionBoard,versionBoardPlacement:[344,728],showMovieBillboards:false});
   stage.emit('pointerdown',1,300,677);stage.emit('pointermove',1,460,306);stage.emit('pointerup',1,460,306);
   assert.deepEqual(committed,[[344,728],null]);
 },false,{onMoveVersionBoard:change});
 withStage(stage=>{
   stage.render(snapshot,{versionBoard,showMovieBillboards:false,publishRecordPlayer:true});
   stage.emit('pointerdown',1,470,679);stage.emit('pointermove',1,300,677);stage.emit('pointerup',1,300,677);
   assert.deepEqual(committed,[[344,728],null]);
 },false,{onMoveVersionBoard:change,liveOnlyControls:true});
});

test('the cumulative board shows numbered language groups without catalog text',()=>withStage(stage=>{
 const snapshot=makeSnapshot(1);
 const changes=['advisorGestures','versionBoard','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports','coworkerRoleNames','movieLightboxControls','ownerVoiceDefault','captureResolution','stableCaptureLink','movieImageOnly','rhythmPractice','photoCorner'] as const;
 const manifest={version:'1.7.16'},packaged={packagedFor:'1.7.16',changes};
 // A candidate receipt is not a published Catalog receipt. Only the trusted
 // fixed package's explicit catalog-confirmed provenance supplies a release.
 const notPublished=versionBoardFromPackage(manifest,{...packaged,receipt:{source:'candidate',releaseId:'candidate-fixture',version:'1.7.8'}})!;
 const published=versionBoardFromPackage(manifest,{...packaged,receipt:{source:'catalog-confirmed',releaseId:'fixture-official-catalog-release',version:'1.7.8'}})!;
 for(const locale of ['zh-CN','en','ko'] as const)for(const versionBoard of [notPublished,published]){
   stage.texts.length=0;
   stage.render(snapshot,{locale,versionBoard});
   for(const line of versionBoardSummary(versionBoard,locale))assert.ok(stage.texts.some(t=>t.text===line),line);
   for(const number of ['1.','2.','3.','4.'])assert.ok(stage.texts.some(t=>t.text===number),number);
   assert.ok(stage.texts.some(t=>t.text===VERSION_BOARD_COPY[locale].title.replace('{version}','1.7.16')));
   const shown=stage.texts.filter(t=>t.text.includes('1.7.8'));
   if(versionBoard===published)assert.deepEqual(shown.map(t=>t.text),[VERSION_BOARD_COPY[locale].header+' · '+VERSION_BOARD_COPY[locale].published.replace('{version}','1.7.8')]);
   else assert.equal(shown.length,0,'an unconfirmed candidate cannot claim an online version');
   assert.ok(!stage.texts.some(t=>/Running 1\.7|运行版 1\.7|실행 버전 1\.7|目录|Catalog|카탈로그|待确认/.test(t.text)));
 }
}));

const posterFrame=(d:DrawCall)=>!d.src&&d.x===-25&&Math.abs(d.y-(-43-1250/44))<1e-8&&d.w===50&&Math.abs(d.h-2500/44)<1e-8;

test('approved raster enlarges without stretch or legacy titles in the operator or anonymous renderer',()=>withStage(stage=>{
 const snapshot=makeSnapshot(2,true);
 const poster={approved:true as const,title:'Approved Poster',pixels:btoa(String.fromCharCode(...Array.from({length:88*100},()=>[7,224]).flat()))};
 stage.render(snapshot,{approvedMoviePosters:{owner:poster,cinema:false},locale:'en'});
 assert.equal(stage.draws.filter(posterFrame).length,1,'one image at the enlarged design size and original aspect ratio');
 assert.ok(!stage.texts.some(t=>t.text==='Approved Poster'));
 const scene=projectOfficeForLive(snapshot,{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},approvedMoviePosters:{owner:poster}});
 const live=liveSceneSnapshot(scene,'zh-CN');
 assert.deepEqual(scene.approvedMoviePosters,{owner:{approved:true,pixels:poster.pixels}});
 stage.texts.length=0;stage.draws.length=0;
 stage.render(live.snapshot,{redactMode:true,locale:'zh-CN',botAppearances:live.appearances,approvedMoviePosters:scene.approvedMoviePosters});
 assert.equal(stage.draws.filter(posterFrame).length,1);
 assert.ok(!stage.texts.some(t=>t.text==='Approved Poster'));
},true));

test('left and right movie boards drag and reset independently in the ordinary editor only',()=>{
 const changes:[string,readonly [number,number]|null][]=[];
 const move=(id:string,point:readonly [number,number]|null)=>{changes.push([id,point]);return true;};
 const scene=makeSnapshot(3);
 withStage(stage=>{
   stage.render(scene);
   stage.emit('pointerdown',1,55,663);stage.emit('pointermove',1,258,659);stage.emit('pointerup',1,258,659);
   assert.deepEqual(changes,[['movie.owner',[280,728]]]);
 },false,{onMoveMovieBoard:move});
 withStage(stage=>{
   stage.render(scene,{movieBoardPlacements:{'movie.owner':[280,728]}});
   stage.emit('pointerdown',1,134,663);stage.emit('pointermove',1,338,659);stage.emit('pointerup',1,338,659);
   assert.deepEqual(changes,[['movie.owner',[280,728]],['movie.cinema',[360,728]]]);
 },false,{onMoveMovieBoard:move});
 withStage(stage=>{
   stage.render(scene,{movieBoardPlacements:{'movie.owner':[280,728],'movie.cinema':[360,728]}});
   stage.emit('pointerdown',1,300,728);stage.emit('pointerup',1,300,728);
   assert.deepEqual(changes,[['movie.owner',[280,728]],['movie.cinema',[360,728]],['movie.owner',null]]);
 },false,{onMoveMovieBoard:move});
 withStage(stage=>{
   stage.render(scene,{movieBoardPlacements:{'movie.owner':[280,728],'movie.cinema':[360,728]}});
   stage.emit('pointerdown',1,258,659);stage.emit('pointermove',1,338,659);stage.emit('pointerup',1,338,659);
   assert.equal(changes.length,3);
 },false,{onMoveMovieBoard:move});
 withStage(stage=>{
   stage.render(scene,{publishRecordPlayer:true});
   stage.emit('pointerdown',1,55,663);stage.emit('pointermove',1,258,659);stage.emit('pointerup',1,258,659);
   assert.equal(changes.length,3);
 },false,{onMoveMovieBoard:move,liveOnlyControls:true});
});

test('two approved rasters retain their slot, follow the drag preview and saved place, and never leave hidden grip ink',()=>{
 const positions:any[]=[];
 const put=(id:string,point:readonly [number,number]|null)=>{positions.push([id,point]);return true;};
 const snapshot=makeSnapshot(3,true);
 const pixels=(lo:number,hi:number)=>btoa(String.fromCharCode(...Array.from({length:88*100},()=>[lo,hi]).flat()));
 const posters={owner:{approved:true as const,title:'Local Owner Poster',pixels:pixels(32,129)},
  cinema:{approved:true as const,title:'Local Cinema Poster',pixels:pixels(47,166)}};
 const during=(stage:StageHarness)=>stage.draws.filter(posterFrame).map(d=>d.bounds[0]+25);
 withStage(stage=>{
  stage.render(snapshot,{approvedMoviePosters:posters});
  assert.deepEqual(during(stage).slice(-2),[77,156]);
  stage.draws.length=0;
  stage.emit('pointerdown',1,55,663);stage.emit('pointermove',1,258,659);
  assert.deepEqual(during(stage).slice(-2),[280,156]);
  stage.emit('pointerup',1,258,659);
  assert.deepEqual(positions,[['movie.owner',[280,728]]]);
 },false,{onMoveMovieBoard:put});
 withStage(stage=>{
  const scene=projectOfficeForLive(snapshot,{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},
    movieBoardPlacements:{'movie.owner':[280,728],'movie.cinema':[360,728]},approvedMoviePosters:posters});
  const live=liveSceneSnapshot(scene,'en');
  stage.render(live.snapshot,{redactMode:true,publishRecordPlayer:true,botAppearances:live.appearances,
    movieBoardPlacements:scene.movieBoardPlacements,approvedMoviePosters:scene.approvedMoviePosters});
  assert.deepEqual(during(stage).slice(-2),[280,360]);
  assert.equal(stage.rectFills.includes('#f1d29b'),false);
 },true);
 withStage(stage=>{
  stage.render(snapshot,{approvedMoviePosters:{owner:posters.owner,cinema:false}});
  stage.emit('pointerdown',1,134,663);stage.emit('pointermove',1,338,659);stage.emit('pointerup',1,338,659);
  assert.deepEqual(positions,[['movie.owner',[280,728]]],'a hidden slot is not a grab target');
  assert.ok(during(stage).every(x=>x===77));
 },false,{onMoveMovieBoard:put});
});

test('the real ordinary office moves the photograph exhibit and restores only the committed floor; Live Mode is read-only',()=> {
 const results:(readonly [number,number]|null)[]=[];
 const move=(point:readonly [number,number]|null)=>{results.push(point);return true;};
 const snapshot=makeSnapshot(5);
 const moved={version:1 as const,theme:'startup_office',revision:1,positions:{'photo-corner':[655,390] as const}};
 withStage(stage=>{
   stage.render(snapshot,{showMovieBillboards:false});
   stage.emit('pointerdown',1,670,487);stage.emit('pointermove',1,670,407);stage.emit('pointerup',1,670,407);
   assert.deepEqual(results,[[655,390]]);
 },false,{onMovePhotoCorner:move});
 withStage(stage=>{
   stage.render(snapshot,{photoLayout:moved,showMovieBillboards:false});
   stage.emit('pointerdown',1,842,544);stage.emit('pointerup',1,842,544);
   assert.deepEqual(results,[[655,390],null]);
 },false,{onMovePhotoCorner:move});
 withStage(stage=>{
   stage.render(snapshot,{photoLayout:moved,publishRecordPlayer:true});
   stage.emit('pointerdown',1,670,407);stage.emit('pointermove',1,670,471);stage.emit('pointerup',1,670,471);
   assert.equal(results.length,2);
 },false,{onMovePhotoCorner:move,liveOnlyControls:true});
});

test('a moved photo exhibit also blocks subsequent drags of the smaller office boards',()=>{
 const recorded:unknown[]=[];
 const snapshot=makeSnapshot(5),photoLayout={version:1 as const,theme:'startup_office',revision:1,positions:{'photo-corner':[655,390] as const}};
 const versionBoard={runningVersion:'1.7.7',changes:['versionBoard'] as const};
 withStage(stage=>{
   stage.render(snapshot,{photoLayout,versionBoard,showMovieBillboards:false});
   stage.emit('pointerdown',1,470,679);stage.emit('pointermove',1,692,421);stage.emit('pointerup',1,692,421);
   assert.deepEqual(recorded,[]);
 },false,{onMoveVersionBoard:p=>{recorded.push(p);return true;}});
 withStage(stage=>{
   stage.render(snapshot,{photoLayout});
   stage.emit('pointerdown',1,55,663);stage.emit('pointermove',1,722,403);stage.emit('pointerup',1,722,403);
   assert.deepEqual(recorded,[]);
 },false,{onMoveMovieBoard:(_id,p)=>{recorded.push(p);return true;}});
});

test('actual editor acknowledges a seat before the local demo; live shows a truthful pending catalog and never acknowledges',async()=>{
 const {DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
 const {photoOfficeFloorPlan}=await import('../shared/office-floor-plan.ts');
 const {PHOTO_LOCAL_CARD}=await import('../shared/photo-local-card.ts');
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
 const snapshot=makeSnapshot(1);
 const path=plan.visitorRoute([632,435],0)!;
 const now=Date.now(),frame={at:now,anchor:[655,470] as const,traces:[{slot:1,seat:0 as const,start:now-9000,path,phase:'out' as const}]};
 const seen:number[]=[];
 withStage(stage=>{
   stage.render(snapshot);
   stage.renderer.setOfficePhotoVisitors(frame,[snapshot.botOrder[0]]);
   assert.deepEqual(seen,[1]);
   assert.ok(!stage.texts.some(t=>t.text===PHOTO_LOCAL_CARD.en.label));
   stage.renderer.setOfficePhotoVisitors({...frame,cardSlot:1},[snapshot.botOrder[0]]);
   assert.ok(stage.texts.some(t=>t.text===PHOTO_LOCAL_CARD.en.label));
 },false,{onPhotoArrival:slot=>seen.push(slot)});
 withStage(stage=>{
   stage.render(snapshot,{photoVisitors:{...frame,cardSlot:1},publishRecordPlayer:true});
   assert.deepEqual(seen,[1]);
   assert.ok(!stage.texts.some(t=>t.text===PHOTO_LOCAL_CARD.en.label));
   assert.ok(stage.texts.some(t=>t.text==='Product catalog pending'));
 },false,{onPhotoArrival:slot=>seen.push(slot),liveOnlyControls:true});
});

test('a manual facility placement still wins over an existing photo reservation',()=>withStage(stage=>{
 const snapshot=makeSnapshot(1),id=snapshot.botOrder[0],motion=stage.render(snapshot);
 motion.reservePhotoVisitors([id]);
 assert.equal(motion.dropOfficeBot(snapshot,id,'tea'),true);
 assert.ok(motion.officeVisits.some(v=>v.botId===id&&v.kind==='tea'));
}));


test('an approved photo and product render only on their actual stage, after an idle visitor reaches the registered seat',async()=>{
 const {DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
 const {photoOfficeFloorPlan}=await import('../shared/office-floor-plan.ts');
 const {PHOTO_PIXELS_BASE64,readPhotoMedia,publicPhotoMedia}=await import('../shared/photo-media.ts');
 const {PHOTO_MEDIA_COPY,PHOTO_LOCAL_CARD}=await import('../shared/i18n-photo-scene.ts');
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;const now=Date.now();
 const path=plan.visitorRoute([632,435],0)!;
 const product={approved:true,pixels:'B'.repeat(PHOTO_PIXELS_BASE64),title:'Wooden filter stand',intro:'An original tabletop exhibit.'};
 const media=readPhotoMedia({version:1,mode:'custom',gallery:{approved:true,pixels:'C'.repeat(PHOTO_PIXELS_BASE64)},products:[product]});
 const snapshot=makeSnapshot(1,true),id=snapshot.botOrder[0];
 const frame={at:now,anchor:[655,470] as const,traces:[{slot:1,seat:0 as const,start:now-9000,path,phase:'out' as const}]};
 withStage(stage=>{
   stage.render(snapshot,{photoMedia:media});
   stage.renderer.setOfficePhotoVisitors(frame,[id]);
   assert.ok(!stage.texts.some(t=>t.text===product.title),'arrival without stage confirmation never shows an approved product');
   stage.draws.length=0;
   stage.renderer.setOfficePhotoVisitors({...frame,cardSlot:1,productIndex:0},[id]);
   assert.ok(stage.texts.some(t=>t.text===product.title));
   assert.equal(findDraw(stage,'ddochi').src,IDLE('ddochi'),'a real photography visitor stands without an office chair');
   assert.ok(stage.texts.some(t=>t.text===PHOTO_MEDIA_COPY.en.card));
   assert.ok(!stage.texts.some(t=>t.text===PHOTO_LOCAL_CARD.en.label));
   assert.ok(stage.draws.some(d=>!d.src&&d.w===27&&d.h===18),'locally approved image is rendered inside the small product card');
 },false,{onPhotoArrival:()=>{}});
 const options={photoVisitors:{...frame,cardSlot:1,productIndex:0},publicPhotoMedia:publicPhotoMedia(media,0),publishRecordPlayer:true};
 withStage(stage=>{
   stage.render(snapshot,options);
   assert.ok(stage.texts.some(t=>t.text===product.title),'the same approved card is present in the projected live painter');
   assert.equal(findDraw(stage,'ddochi').src,IDLE('ddochi'),'the projected photography visitor stands too');
 },true,{liveOnlyControls:true});
 withStage(stage=>{
   snapshot.bots[id].status={kind:'Working',tool:null};
   stage.render(snapshot,options);
   assert.ok(!stage.texts.some(t=>t.text===product.title),'switching to real work hides the product immediately');
   assert.equal(findDraw(stage,'ddochi').src,BACK('ddochi'),'real work returns to the normal facing monitor chair');
 },false,{liveOnlyControls:true});
});

test('delivery batch paints actual new image and video frame cards with remaining count on the matching bot',()=>withStage(stage=>{
  const original=makeSnapshot(1,true),now=Date.now();
  const thumbnail={codec:'rgb565-v1' as const,width:2,height:2,data:'AAAA+AD4HwA='};
  const cue={kind:'image' as const,botId:'b0',publicCue:true,startsAt:now,until:now+2500,remaining:2,
    cards:[{kind:'image' as const,thumbnail},{kind:'video' as const,thumbnail}]};
  stage.render(original,{deliveryPreview:cue,locale:'zh-CN'});
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY['zh-CN'].image));
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY['zh-CN'].video));
  assert.ok(stage.texts.some(t=>t.text==='+2'));
  assert.ok(stage.draws.some(t=>!t.src&&t.w>12&&t.w<=56));
  const scene=projectOfficeForLive(original,{theme:'startup_office',atmosphere:'night',weather:'clear',appearances:{},deliveryPreview:cue},undefined,now);
  const {snapshot,appearances}=liveSceneSnapshot(scene,'ko');
  stage.texts.length=0;
  stage.render(snapshot,{redactMode:true,botAppearances:appearances,deliveryPreview:{...scene.deliveryPreview!,botId:'live-1',publicCue:true},locale:'ko'});
  assert.ok(stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.ko.image)&&stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.ko.video));
  stage.texts.length=0;stage.renderer.setActive(false);stage.renderer.setActive(true);
  stage.render(snapshot,{redactMode:true,botAppearances:appearances,deliveryPreview:{...scene.deliveryPreview!,botId:'live-1',publicCue:true},locale:'ko'});
  assert.ok(!stage.texts.some(t=>t.text===DELIVERY_PREVIEW_COPY.ko.image));
},true));

test('the real approved current welcome/answer remains readable in the matching ordinary office over generic stock welcome',()=>withStage(stage=>{
 const snap=makeSnapshot(1),now=Date.now(),line='小鱼，欢迎来到咱们的办公室！';
 const publicAnswer={scope:'session-safe' as const,text:line,publishedAt:now,expiresAt:now+7000};
 const welcome={kind:'enter' as const,scope:'live' as const,startsAt:now,endsAt:now+5000};
 stage.render(snap,{showRoomGuests:true,roomPublishedAnswer:publicAnswer,viewerWelcome:welcome,locale:'zh-CN'});
 assert.ok(stage.texts.some(t=>t.text.includes('小鱼')),'approved name is painted in matching office');
 stage.texts.length=0;
 stage.render(snap,{showRoomGuests:false,roomPublishedAnswer:publicAnswer,viewerWelcome:welcome,locale:'zh-CN'});
 assert.ok(!stage.texts.some(t=>t.text.includes('小鱼')),'unselected office must not display');
},true));

test('1.7.36 restores the empty ordinary floor and never paints the fifteen added region plates in either live renderer',()=>{
 const added={
  'zh-CN':['办公区','主人工位','自动化看板','摄影区','书架区','瑜伽区','拉伸区','单车区','力量区','咖啡吧','休息区','音乐台','游戏机','圣诞树','入口'],
  en:['Work area','Owner desk','Automation','Photo Studio','Library','Yoga','Stretch','Cycling','Weights','Coffee bar','Lounge','Music','Arcade','Tree','Entrance'],
  ko:['업무 구역','주인 자리','자동화 보드','촬영 구역','서가','요가','스트레칭','사이클','근력 운동','커피 바','휴식 구역','음악 코너','게임기','트리','입구'],
 } as const;
 for(const mode of ['normal','operator','capture'] as const)for(const locale of ['zh-CN','en','ko'] as const){
  withStage(stage=>{
   const snapshot=makeSnapshot(0);stage.texts.length=0;
   // Previously stored 1.7.35 flag must not resurrect the unwanted plates.
   stage.render(snapshot,{locale,showZones:false,showOfficeRegionLabels:true,showMovieBillboards:false} as StageRenderInput);
   const unexpected=stage.texts.map(t=>t.text).filter(t=>(added[locale] as readonly string[]).includes(t));
   assert.deepEqual(unexpected,[],mode+' '+locale+' must not paint the new fixed plates');
   const theme=getThemeConfig('startup_office',locale),labels=stage.texts.map(t=>t.text);
   for(const label of ['★ '+theme.bossDesk.label,'▸ '+theme.officeDoor.label,'◷ '+theme.automationBoard.label])assert.equal(labels.filter(t=>t===label).length,1,mode+' '+locale+' preserves original landmark '+label);
  },false,mode==='capture'?{captureOutput:{width:1920,height:1080,frameMs:50},readOnlyDisplay:true}:mode==='operator'?{liveOnlyControls:true,readOnlyDisplay:true}:{});
 }
});
test('the ordinary original TeamZone overlay remains useful and private; neither read-only live renderer paints injected private zones',()=>{
 const zones=[{id:'test-zone',label:'Private X',x:.18,y:.25,w:.23,h:.18,color:'amber' as const}];
 for(const mode of ['normal','operator','capture'] as const){
  withStage(stage=>{
   stage.texts.length=0;stage.render(makeSnapshot(0),{locale:'en',showZones:true,zones,showMovieBillboards:false});
   assert.equal(stage.texts.some(t=>t.text==='Private X'),mode==='normal',mode+' original zone privacy');
   stage.texts.length=0;stage.render(makeSnapshot(0),{locale:'en',showZones:false,zones,showMovieBillboards:false});
   assert.ok(!stage.texts.some(t=>t.text==='Private X'));
  },false,mode==='capture'?{captureOutput:{width:1920,height:1080,frameMs:50},readOnlyDisplay:true}:mode==='operator'?{liveOnlyControls:true,readOnlyDisplay:true}:{});
 }
});
test('ordinary owner roaming still shows the existing contextual facility hints, but live displays do not',async()=>{
 const {petalFacilityLabel}=await import('../shared/petal-recreation.ts');
 const ownerAvatar:StageOwnerAvatarInput={roaming:true,x:.5,y:.5,facing:'Right',walkPhase:0,isMoving:false,ripple:null,nearbyBotId:null,ownerTag:'YOU'};
 for(const mode of ['normal','operator','capture'] as const){
  withStage(stage=>{
   stage.texts.length=0;stage.render(makeSnapshot(0),{locale:'zh-CN',ownerAvatar,showZones:false,showMovieBillboards:false});
   // Existing context-specific hints, not the new region names.
   assert.equal(stage.texts.some(t=>t.text===petalFacilityLabel('tea','zh-CN')),mode==='normal',mode+' legacy facility hint');
  },false,mode==='capture'?{captureOutput:{width:1920,height:1080,frameMs:50},readOnlyDisplay:true}:mode==='operator'?{liveOnlyControls:true,readOnlyDisplay:true}:{});
 }
});

test('covered ordinary canvas never reads a live media cue or replays it when the operator modal closes',()=>{
 let visible=false,reads=0;
 withStage(stage=>{
  const snap=makeSnapshot(1,true),oldClock=Date.now;
  let now=oldClock()+20;Date.now=()=>now;
  try{
   const cue={kind:'image' as const,botId:'b0',publicCue:true,startsAt:now,until:now+8000,format:'media-v3' as const,remaining:0,cards:[{kind:'image' as const,media:{id:'a'.repeat(32),codec:'rgb565-le-v1' as const,w:320,h:180,frameCount:1,fps:0,durationMs:0,bytes:115200,sha256:'0'.repeat(64)}}]};
   stage.render(snap,{deliveryPreview:cue});
   assert.equal(reads,0,'covered canvas does not compete for private media');
   assert.equal(stage.draws.length,0,'covered surface does not rasterize an unseen duplicate office');
   visible=true;now+=10;stage.render(snap,{deliveryPreview:cue});
   assert.equal(reads,0,'closing the modal does not replay an already covered cue');
   now+=20;stage.render(snap,{deliveryPreview:{...cue,startsAt:now,until:now+8000}});
   assert.equal(reads,1,'next actual cue belongs to the visible office');
  }finally{Date.now=oldClock;}
 },true,{artifactSurfaceAllowed:()=>visible,artifactMediaReader:()=>{reads++;return new Promise<Uint8Array|null>(()=>{});}});
});
