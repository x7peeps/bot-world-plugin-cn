import { assert, describe, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { StageLayout } from '../shared/motion.ts';
import {
  monitorStateForBot,
  monitorStateForStatus,
  paintPetalMonitors,
  petalMonitorStates,
  StudioScreens,
  type PetalMonitorState,
} from '../shared/studio-screens.ts';
import { createEmptySnapshot, type WorldSnapshot } from './types.ts';

const theme = getThemeConfig('startup_office');

function makeSnapshot(count: number): WorldSnapshot {
  const s = createEmptySnapshot();
  s.runtime.connected = true;
  for (let i = 0; i < count; i++) {
    const id = `bot-${i}`;
    s.botOrder.push(id);
    s.bots[id] = {
      id,
      name: id,
      agent: 'claude',
      paused: false,
      specialty: '',
      status: { kind: 'Idle' },
      currentTaskTitle: 'FAKE_PRIVATE_TASK_TITLE_NOT_DRAWN',
      currentTool: 'secret_tool_name',
      lastActivityAt: 0,
      homeChatId: null,
      needsYouCount: 0,
      activeWorkerCount: 0,
    };
  }
  return s;
}

function recordingCtx() {
  const fills: Array<{ style: string; rect: number[] }> = [];
  const strokes: Array<{ style: string; rect: number[] }> = [];
  const texts: string[] = [];
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
    fillRect(x: number, y: number, w: number, h: number) {
      fills.push({ style: String(this.fillStyle), rect: [x, y, w, h] });
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      strokes.push({ style: String(this.strokeStyle), rect: [x, y, w, h] });
    },
    fillText(text: string) {
      texts.push(text);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fills, strokes, texts };
}

const view = { originX: 0, originY: 0, scale: 1, designW: 1376, designH: 768 };

describe('Petal workstation monitors show working / idle / needs-owner states (1.3.0)', () => {
  test('state selection returns working for Working, and distinct idle / needsOwner states', () => {
    assert.equal(monitorStateForStatus('Working'), 'working');
    assert.equal(monitorStateForStatus('Idle'), 'idle');
    assert.equal(monitorStateForStatus('NeedsOwner'), 'needsOwner');
    assert.notEqual(monitorStateForStatus('Idle'), monitorStateForStatus('Working'));
    assert.notEqual(monitorStateForStatus('NeedsOwner'), monitorStateForStatus('Idle'));
    assert.notEqual(monitorStateForStatus('NeedsOwner'), monitorStateForStatus('Working'));
    assert.equal(monitorStateForStatus('Error'), 'error');
    assert.equal(monitorStateForStatus('Blocked'), 'idle');
    assert.equal(monitorStateForStatus('Paused'), 'idle');
    assert.equal(monitorStateForStatus(null), 'idle');
    assert.equal(monitorStateForBot({ status: { kind: 'Working' } }), 'working');
    assert.equal(monitorStateForBot(null), 'idle');
  });

  test('every Petal bot workstation derives a deterministic, text-free monitor state', () => {
    const s = makeSnapshot(6);
    s.bots['bot-0'].status = { kind: 'Working', tool: 'apply_patch' };
    s.bots['bot-1'].status = { kind: 'Idle' };
    s.bots['bot-2'].status = { kind: 'NeedsOwner', count: 1, prompt: 'PRIVATE_PROMPT', optionsCount: 2 };
    s.bots['bot-3'].status = { kind: 'Working', tool: 'web_search' };
    s.bots['bot-4'].status = { kind: 'Blocked', reason: 'PRIVATE_REASON' };
    s.bots['bot-5'].status = { kind: 'Paused' };
    const layout = StageLayout.fromSnapshot(s, theme);
    const before = JSON.stringify([...layout.botDesks].map(([id, d]) => [id, d.x, d.y, d.screen, d.slot]));
    const states = petalMonitorStates(layout, s, 1234, false);
    assert.equal(states.length, 6);
    assert.deepEqual(
      states.map((m) => [m.seat, m.state]),
      [
        ['bot-0', 'working'],
        ['bot-1', 'idle'],
        ['bot-2', 'needsOwner'],
        ['bot-3', 'working'],
        ['bot-4', 'idle'],
        ['bot-5', 'idle'],
      ],
    );
    for (const m of states) {
      assert.ok(m.screen, `${m.seat} uses its authored Petal screen rect`);
      assert.ok(m.frame >= 0 && m.frame < 12);
    }
    const serialized = JSON.stringify(states);
    assert.ok(!serialized.includes('FAKE_PRIVATE'));
    assert.ok(!serialized.includes('PRIVATE_PROMPT'));
    assert.ok(!serialized.includes('secret_tool_name'));
    assert.ok(!serialized.includes('PRIVATE_REASON'));
    // Deterministic for the same clock and static under reduced motion.
    assert.deepEqual(petalMonitorStates(layout, s, 1234, false), states);
    const reducedA = petalMonitorStates(layout, s, 1234, true);
    const reducedB = petalMonitorStates(layout, s, 99999, true);
    assert.deepEqual(reducedA, reducedB);
    assert.ok(reducedA.every((m) => m.frame === 0));
    // No layout / size / hit geometry changed by state selection.
    assert.equal(
      JSON.stringify([...layout.botDesks].map(([id, d]) => [id, d.x, d.y, d.screen, d.slot])),
      before,
    );
  });

  test('all 20 Petal seats show a working film when their bot is Working (not only assistant screens)', () => {
    const s = makeSnapshot(20);
    for (const id of s.botOrder) s.bots[id].status = { kind: 'Working', tool: 'apply_patch' };
    const layout = StageLayout.fromSnapshot(s, theme);
    const monitors = petalMonitorStates(layout, s, 500, false);
    assert.equal(monitors.length, 20);
    assert.ok(monitors.every((m) => m.state === 'working'));

    const studio = new StudioScreens();
    studio.sync(s, true);
    const playback = studio.playback(layout, [], null, 500, false);
    const botSeats = new Set(playback.filter((p) => p.seat !== null).map((p) => p.seat));
    for (const id of s.botOrder) {
      assert.ok(botSeats.has(id), `working bot ${id} has a painted work film`);
    }
    assert.ok(playback.every((p) => !JSON.stringify(p).includes('FAKE_PRIVATE')));
    assert.ok(playback.every((p) => !JSON.stringify(p).includes('secret_tool_name')));
  });

  test('painting draws lit working glass, dim standby and amber warning without text or task data', () => {
    const screen = theme.officeInteractions!.screens[0];
    const states: PetalMonitorState[] = [
      { seat: 'w', screen, state: 'working', frame: 3 },
      { seat: 'i', screen, state: 'idle', frame: 1 },
      { seat: 'n', screen, state: 'needsOwner', frame: 2 },
    ];
    const working = recordingCtx();
    paintPetalMonitors(working.ctx, [states[0]], view, 1400, 800);
    assert.ok(working.fills.some((f) => f.style === '#123b34'), 'working fallback lights the glass');
    for (const f of working.fills) {
      assert.ok(f.rect[0] >= screen[0] && f.rect[1] >= screen[1], 'pixels stay inside the glass rect');
      assert.ok(f.rect[0] + f.rect[2] <= screen[0] + screen[2] + 1e-6);
      assert.ok(f.rect[1] + f.rect[3] <= screen[1] + screen[3] + 1e-6);
    }
    assert.equal(working.texts.length, 0);

    const idle = recordingCtx();
    paintPetalMonitors(idle.ctx, [states[1]], view, 1400, 800);
    assert.ok(idle.fills.some((f) => f.style.startsWith('rgba(8, 15, 28,')));
    assert.ok(!idle.fills.some((f) => f.style === '#123b34'));

    const alert = recordingCtx();
    paintPetalMonitors(alert.ctx, [states[2]], view, 1400, 800);
    assert.ok(alert.fills.some((f) => f.style.startsWith('rgba(120, 53, 15,')));
    assert.ok(alert.strokes.some((s) => s.style === '#fde68a' || s.style === '#f59e0b'));
    assert.equal(alert.texts.length, 0);

    const error = recordingCtx();
    paintPetalMonitors(error.ctx, [{ ...states[2], state:'error' }], view, 1400, 800);
    assert.equal(error.fills.filter(f => f.style === '#ffe1dc').length, 9);
    assert.equal(error.texts.length, 0);

    const covered = recordingCtx();
    paintPetalMonitors(covered.ctx, states, view, 1400, 800, null, { workingFilmsPainted: true });
    assert.ok(!covered.fills.some((f) => f.style === '#123b34'), 'atlas film keeps ownership of working glass');
    assert.ok(covered.fills.length > 0, 'idle and needsOwner still overlay the glass');

    const offscreen = recordingCtx();
    paintPetalMonitors(offscreen.ctx, states, { ...view, originX: -5000 }, 1400, 800);
    assert.equal(offscreen.fills.length, 0);
  });
});
