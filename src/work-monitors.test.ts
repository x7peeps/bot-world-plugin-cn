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
  const texts: string[] = [];
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
    fillRect(this: {fillStyle:string}, x: number, y: number, w: number, h: number) {
      fills.push({ style: String(this.fillStyle), rect: [x, y, w, h] });
    },
    fillText(text: string) {
      texts.push(text);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fills, texts };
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
    assert.equal(monitorStateForStatus('Paused'), 'off');
    assert.equal(monitorStateForStatus(null), 'off');
    assert.equal(monitorStateForBot({ status: { kind: 'Working' } }), 'working');
    assert.equal(monitorStateForBot(null), 'off');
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
    assert.equal(states.length, 20);
    assert.ok(states.slice(6).every(m => m.seat === null && m.state === 'off' && m.frame === 0));
    assert.deepEqual(
      states.slice(0,6).map((m) => [m.seat, m.state]),
      [
        ['bot-0', 'working'],
        ['bot-1', 'idle'],
        ['bot-2', 'needsOwner'],
        ['bot-3', 'working'],
        ['bot-4', 'idle'],
        ['bot-5', 'off'],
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

  test('painting draws lit working glass, lit standby and amber warning without text or task data', () => {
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
    assert.ok(idle.fills.some((f) => f.style === '#4788ca'));
    assert.ok(!idle.fills.some((f) => f.style === '#123b34'));

    const alert = recordingCtx();
    paintPetalMonitors(alert.ctx, [states[2]], view, 1400, 800);
    assert.ok(alert.fills.some((f) => f.style === '#c16a0a'));
    assert.ok(alert.fills.filter(f => f.style === '#ffc138').length >= 7, 'title bar, triangle rows and progress bar');
    assert.equal(alert.texts.length, 0);

    const error = recordingCtx();
    paintPetalMonitors(error.ctx, [{ ...states[2], state:'error' }], view, 1400, 800);
    assert.ok(error.fills.some(f => f.style === '#b51136'));
    assert.equal(error.fills.filter(f => f.style === '#ff8293').length, 2, 'two scan tears');
    assert.equal(error.texts.length, 0);

    const covered = recordingCtx();
    paintPetalMonitors(covered.ctx, states, view, 1400, 800, null, { workingFilmsPainted: true });
    assert.ok(!covered.fills.some((f) => f.style === '#123b34'), 'atlas film keeps ownership of working glass');
    assert.ok(covered.fills.length > 0, 'idle and needsOwner still overlay the glass');

    const offscreen = recordingCtx();
    paintPetalMonitors(offscreen.ctx, states, { ...view, originX: -5000 }, 1400, 800);
    assert.equal(offscreen.fills.length, 0);
  });

  test('power-off is a single opaque dark panel, even with filters, movement or connection loss', () => {
    const s = makeSnapshot(2);
    s.bots['bot-1'].status = {kind:'Paused'};
    const layout = StageLayout.fromSnapshot(s, theme, {'bot-0': {x:620,y:690}});
    const blank = petalMonitorStates(layout,s,400,false);
    assert.ok(blank.every(m => m.state === 'off'));
    const off = recordingCtx();
    paintPetalMonitors(off.ctx, blank, view, 1400, 800, new Set());
    assert.equal(off.fills.length,20);
    assert.ok(off.fills.every(f => f.style === '#020306'));
    assert.equal(off.ctx.globalAlpha, 1);
    assert.deepEqual(blank, petalMonitorStates(layout,s,9999,false));
    s.runtime.connected = false;
    assert.ok(petalMonitorStates(StageLayout.fromSnapshot(s,theme),s,400,false).every(m => m.state === 'off'));
  });

  test('only an idle monitor can be borrowed, and a borrowed film stays visible', () => {
    const s = makeSnapshot(3);
    s.bots['bot-1'].status = {kind:'Paused'};
    s.bots['bot-2'].status = {kind:'Error',message:'PRIVATE_ERROR'};
    const layout = StageLayout.fromSnapshot(s,theme);
    const frames = s.botOrder.map((seat,i) => ({
      seat,screen:theme.officeInteractions!.screens[i],film:'ops' as const,frame:0,opacity:1,
    }));
    const states = petalMonitorStates(layout,s,400,false,frames);
    assert.deepEqual(states.slice(0,3).map(m => m.state), ['working','off','error']);
    assert.ok(!JSON.stringify(states).includes('PRIVATE_ERROR'));
  });

  test('compact screens retain distinct moving marks inside the glass without drawing text', () => {
    const screen = theme.officeInteractions!.screens[0];
    const tiny = {...view, scale:0.48};
    for (const state of ['idle','working','error','needsOwner','locked'] as const) {
      function render(frame: number) {
        const r = recordingCtx();
        paintPetalMonitors(r.ctx, [{seat:'x',state,screen,frame}],tiny,1400,800,null,{workingFilmsPainted:true});
        assert.equal(r.texts.length,0);
        for (const {rect:[x,y,w,h]} of r.fills) {
          assert.ok(x>=screen[0]*tiny.scale && y>=screen[1]*tiny.scale);
          assert.ok(x+w<=(screen[0]+screen[2])*tiny.scale+1e-6 && y+h<=(screen[1]+screen[3])*tiny.scale+1e-6);
        }
        return r.fills;
      }
      const first = render(0);
      assert.ok(first.length>=4);
      assert.notEqual(JSON.stringify(first), JSON.stringify(render(9)));
      if (state === 'working') assert.ok(first.some(f=>f.style==='#89ffbc'));
      if (state === 'idle') assert.ok(first.some(f=>f.style==='#f0ffff'));
    }
  });
});

test('away overrides every powered state, returns restore live statuses, even without atlas',()=>{
  const s=makeSnapshot(5);
  s.bots['bot-0'].status={kind:'Working',tool:'apply_patch'};
  s.bots['bot-2'].status={kind:'NeedsOwner',count:1,prompt:'private',optionsCount:1};
  s.bots['bot-3'].status={kind:'Error',message:'private'};
  s.bots['bot-4'].status={kind:'Paused'};
  const layout=StageLayout.fromSnapshot(s,theme), screens=new StudioScreens();
  const before=JSON.stringify(s);
  screens.sync(s,true);
  const away=new Set(s.botOrder);
  assert.deepEqual(screens.playback(layout,[],null,1000,false,away),[]);
  const locks=screens.lockedSeats(layout,s,away,[],1000);
  const asleep=petalMonitorStates(layout,s,1000,true,[],locks);
  assert.deepEqual(asleep.slice(0,6).map(m=>m.state),['locked','locked','locked','locked','off','off']);
  assert.deepEqual(asleep,petalMonitorStates(layout,s,9000,true,[],locks));
  const recorder=recordingCtx();
  paintPetalMonitors(recorder.ctx,asleep,view,1400,800);
  assert.equal(recorder.fills.filter(f=>f.style==='#10182e').length,4);
  assert.ok(!recorder.fills.some(f=>f.style==='#123b34'));
  assert.equal(recorder.texts.length,0);
  away.clear();
  const films=screens.playback(layout,[],null,3000,false,away);
  assert.equal(films[0].film,'code');
  const restored=screens.lockedSeats(layout,s,away,films,3000);
  assert.deepEqual(petalMonitorStates(layout,s,3000,false,films,restored).slice(0,5).map(m=>m.state),
    ['working','idle','needsOwner','error','off']);
  assert.equal(JSON.stringify(s),before);
});

test('standby locks after one continuous minute, resets for new activity, return and disconnection',()=>{
  const s=makeSnapshot(1), screens=new StudioScreens(), id='bot-0';
  const locked=(now:number,away=false)=>screens.lockedSeats(StageLayout.fromSnapshot(s,theme),s,
    new Set(away?[id]:[]),[],now).has(id);
  screens.sync(s,true);
  assert.equal(locked(250),false);
  assert.equal(screens.nextLockAt,60250);
  screens.sync(s,true);
  assert.equal(locked(60249),false);
  assert.equal(locked(60250),true);
  assert.equal(screens.nextLockAt,Infinity);
  s.bots[id].lastActivityAt=1;
  assert.equal(locked(61000),false);
  assert.equal(locked(62000,true),true);
  assert.equal(locked(123000),false);
  assert.equal(locked(183000),true);
  screens.sync(s,false);
  screens.sync(s,true);
  assert.equal(locked(184000),false);
});

test('holiday art stays inside locked panels and never repaints alerts, active work or powered-off screens',async()=>{
  const {HOLIDAY_ART}=await import('../shared/holiday-art.ts');
  function draw(state:PetalMonitorState['state'],holiday?:typeof HOLIDAY_ART.christmas){
    const {ctx,texts,fills}=recordingCtx();
    paintPetalMonitors(ctx,[{seat:'desk',screen:[100,100,40,18],state,frame:0}],view,500,500,null,{holiday});
    assert.deepEqual(texts,[]);
    return fills;
  }
  const ordinary=draw('locked');
  for(const theme of Object.values(HOLIDAY_ART)){
    for(const state of ['error','working','needsOwner','off','idle'] as const){
      assert.deepEqual(draw(state,theme),draw(state));
    }
    const festive=draw('locked',theme);
    assert.notDeepEqual(festive,ordinary);
    assert.deepEqual(festive.slice(0,7),ordinary.slice(0,7),'padlock stays visible');
    assert.ok(festive.every(({rect:[x,y,w,h]})=>x>=100 && y>=100 && x+w<=140 && y+h<=118));
  }
});
