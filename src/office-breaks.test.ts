import {RECORD_VISIT_POSITION} from '../shared/record-player.ts';
import { facilitySeats } from '../shared/facility-seats.ts';
import { petalFloorSegmentClear } from '../shared/map-navigation.ts';
import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { PETAL_FACILITIES } from '../shared/petal-recreation.ts';
import { MotionDirector } from '../shared/motion.ts';
import { MAX_OFFICE_BREAKS, OFFICE_BREAKS, deskActivity, type OfficeBreakKind, type OfficeBreakVisual } from '../shared/office-breaks.ts';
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
  for (let frame = 0; frame < 1420; ++frame) {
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
    const visits = motion.officeVisits;
    const walking = snap.botOrder.filter((id) => {
      const d = motion.layout.botDesks.get(id)!;
      return motion.actorPose(`bot:${id}`, [d.x, d.y]).isWalking;
    });
    assert.ok(visits.length <= MAX_OFFICE_BREAKS);
    const reserved = visits.filter(v=>v.phase!=='inbound');
    assert.equal(new Set(reserved.map(v => v.kind+'-'+v.slot)).size, reserved.length);
    assert.equal(new Set(visits.map(v => v.botId)).size, visits.length);
    if (i === 45) assert.ok(visits.filter(v=>v.phase==='action' && !deskActivity(v.kind)).length >= 3);
    assert.deepEqual(walking.sort(), visits.filter(v=>!deskActivity(v.kind)).map(v=>v.botId).sort());
    for (const fx of visits) {
      const p = phases.get(fx.kind) ?? new Set();
      p.add(fx.phase);
      phases.set(fx.kind, p);
      const d = motion.layout.botDesks.get(fx.botId)!;
      if (deskActivity(fx.kind)) {
        assert.deepEqual(fx.screen, d.screen);
        assert.deepEqual(fx.position, [d.x, d.y]);
      } else if (fx.phase==='action'&&fx.kind==='records') {
        assert.deepEqual(fx.position,RECORD_VISIT_POSITION);
      } else if (fx.phase === 'action' && fx.kind!=='window') {
        assert.deepEqual(fx.position, facilitySeats(fx.kind,theme.officeInteractions!)[fx.slot!]);
      }
    }
  }
  for (const kind of OFFICE_BREAKS) {
    assert.deepEqual([...phases.get(kind)!], deskActivity(kind)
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
  const moved = { b0: { x: 327, y: 320 } };
  const visited = new Set<OfficeBreakKind>();
  for (let i = 0; i < 1420; i++) {
    motion.step(.25, snap, theme, moved, true);
    if (motion.officeBreak) visited.add(motion.officeBreak.kind);
  }
  assert.equal(motion.layout.botDesks.get('b0')?.screen, undefined);
  assert.deepEqual([...visited].sort(),OFFICE_BREAKS.filter(k=>!deskActivity(k)).sort());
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
  const energies = Array.from({ length: 10 }, (_, i) =>
    officeBreakActorMotion({ ...stretch, progress: .5, time: i * .5 }).slide);
  assert.ok(energies.some((x) => x > 5) && energies.some((x) => x < -5));
});

test('old chat titles allow a break but open work and owner invitations preempt it', () => {
  const { snap, motion } = fixture(3);
  snap.bots.b0.homeChatId = 'old';
  snap.bots.b0.currentTaskTitle = 'last chat';
  for (let i=0;i<30;i++) motion.step(.25,snap,theme,undefined,true);
  assert.equal(motion.officeVisits.length,3);
  motion.excludeOfficeBreaks(['b1']);
  snap.items.x = {ownerBotId:'b0',status:'in_progress'} as WorldSnapshot['items'][string];
  motion.syncOfficeBreak(snap,true);
  assert.deepEqual(motion.officeVisits.map(v=>v.botId),['b2']);
  motion.excludeOfficeBreaks([]);
  for (let i=0;i<20;i++) motion.step(.25,snap,theme,undefined,true);
  assert.ok(motion.officeVisits.some(v=>v.botId==='b1'));
  assert.ok(!motion.officeVisits.some(v=>v.botId==='b0'));
});

test('manual facility drops set down a keepsake before acting, retrieve it and walk back without task writes', () => {
  for (const kind of PETAL_FACILITIES) {
    const { snap, motion } = fixture(2);
    for (const id of snap.botOrder) snap.bots[id].status = {kind:'Idle'};
    const before = JSON.stringify(snap);
    motion.step(.1,snap,theme,undefined,true);
    assert.equal(motion.dropOfficeBot(snap,'b0',kind),true);
    assert.ok(motion.dropOfficeBot(snap,'b1',kind));
    assert.notDeepEqual(motion.officeVisits[0].position,motion.officeVisits[1].position);
    motion.cancelOfficeBreakFor('b1');
    motion.excludeOfficeBreaks(['b1']);
    const desk = motion.layout.botDesks.get('b0')!;
    let last = theme.officeInteractions!.spots[kind].foot;
    let placed=false, pickedUp=false, returning=false;
    assert.equal(motion.officeBreak?.cargoProgress,0);
    for (let i=0;i<400 && motion.officeBreak;i++) {
      motion.step(.1,snap,theme,undefined,true);
      const visit: OfficeBreakVisual | null = motion.officeBreak;
      if (!visit) break;
      assert.equal(visit.manual,true);
      assert.ok(Math.hypot(visit.position[0]-last[0],visit.position[1]-last[1])<24);
      last=visit.position;
      if (visit.phase==='action' && visit.progress>0 && visit.progress<1) {
        assert.equal(visit.cargoProgress,1);
        placed=true;
      }
      if (placed && visit.phase==='action' && visit.cargoProgress!<1) pickedUp=true;
      if (visit.phase==='inbound') {
        assert.equal(visit.cargoProgress,0);
        returning=true;
      }
    }
    assert.ok(placed && pickedUp && returning);
    assert.equal(motion.officeBreak,null);
    assert.ok(Math.hypot(last[0]-desk.x,last[1]-desk.y)<24);
    assert.equal(JSON.stringify(snap),before);
  }
});

test('manual activities release on status changes, owner reservations and replay take priority', () => {
  const { snap, motion } = fixture();
  motion.step(.1,snap,theme,undefined,true);
  motion.reserveStudioFacility('tea');
  assert.equal(motion.dropOfficeBot(snap,'b0','tea'),false);
  assert.equal(motion.dropOfficeBot(snap,'b0','books'),true);
  snap.bots.b0.status = {kind:'Working', tool:null};
  motion.syncOfficeBreak(snap,true);
  assert.equal(motion.officeBreak,null);
  assert.equal(motion.dropOfficeBot(snap,'b0','sofa'),false);
  snap.bots.b0.status = {kind:'Idle'};
  assert.equal(motion.dropOfficeBot(snap,'b0','sofa'),true);
  snap.bots.b0.status = {kind:'Error', message:null};
  motion.syncOfficeBreak(snap,true);
  assert.equal(motion.officeBreak,null);
  motion.syncOfficeBreak(snap,false);
  snap.bots.b0.status = {kind:'Idle'};
  assert.equal(motion.dropOfficeBot(snap,'b0','books'),false);
});

test('explicit facility drops accept only available coworkers without changing any status',()=>{
  for(const kind of ['Paused','NeedsOwner','WaitingAnswer','Error','Blocked','Idle','Working'] as const){
    const {snap,motion}=fixture();
    const bot=snap.bots.b0;
    bot.status={kind} as typeof bot.status;
    bot.paused=kind==='Paused';
    bot.needsYouCount=kind==='NeedsOwner'?1:0;
    const before=JSON.stringify(bot);
    motion.step(.1,snap,theme,undefined,true);
    assert.equal(motion.dropOfficeBot(snap,bot.id,'tea'),kind==='Idle');
    motion.step(.1,snap,theme,undefined,true);
    assert.equal(motion.officeBreak?.manual??false,kind==='Idle');
    assert.equal(JSON.stringify(bot),before);
  }
});

test('three idle bots leave in one tick and walk independently to two staggered coffee places and the sofa',()=>{
  const {snap,motion}=fixture(3);
  for(let i=0;i<24;i++)motion.step(.05,snap,theme,undefined,true);
  assert.deepEqual(motion.officeVisits.map(v=>v.kind),['tea','tea','sofa']);
  assert.ok(motion.officeVisits.every(v=>v.phase==='outbound' && v.time===0));
  let gathered=false;
  for(let i=0;i<180;i++) {
    motion.step(.05,snap,theme,undefined,true);
    const visits=motion.officeVisits;
    assert.equal(visits.length,3);
    for(const v of visits)assert.ok(petalFloorSegmentClear(v.position,v.position));
    if(visits.every(v=>v.phase==='action')){
      const [a,b]=visits;
      assert.ok(Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1])>=60);
      gathered=true;
    }
  }
  assert.ok(gathered);
});

test('nineteen simultaneous interactions stay distinct, regain their own desk and never block a neighbour',()=>{
  const {snap,motion}=fixture(20);
  for(const bot of Object.values(snap.bots))bot.status={kind:'Idle'};
  motion.step(.05,snap,theme,undefined,true);
  const before=JSON.stringify(snap);
  const previous=new Map<string,readonly [number,number]>();
  for(const kind of PETAL_FACILITIES){
    for(const target of facilitySeats(kind,theme.officeInteractions!)){
      const id='b'+previous.size;
      assert.ok(motion.dropOfficeBot(snap,id,kind));
      previous.set(id,target);
    }
  }
  assert.equal(previous.size,19);
  for(const kind of PETAL_FACILITIES)assert.equal(motion.dropOfficeBot(snap,'b19',kind),false);
  let maxReturning=0;
  for(let i=0;i<650;i++){
    motion.step(.05,snap,theme,undefined,true);
    const visits=motion.officeVisits.filter(v=>v.manual);
    if(i===30){
      assert.equal(visits.length,19);
      assert.ok(visits.every(v=>v.phase==='action' && v.progress>0 && v.cargoProgress===1));
      assert.equal(new Set(visits.map(v=>v.position.join(','))).size,19);
    }
    maxReturning=Math.max(maxReturning,visits.filter(v=>v.phase==='inbound').length);
    for(const [id,last] of previous){
      const desk=motion.layout.botDesks.get(id)!;
      const current=visits.find(v=>v.botId===id)?.position??[desk.x,desk.y] as const;
      assert.ok(petalFloorSegmentClear(current,current),id);
      assert.ok(Math.hypot(last[0]-current[0],last[1]-current[1])<=11.501,id);
      previous.set(id,current);
    }
  }
  assert.ok(maxReturning>=3);
  assert.equal(motion.officeVisits.filter(v=>v.manual).length,0);
  assert.equal(JSON.stringify(snap),before);
});

test('a third bike companion warms up, carries the item to a freed physical bike and rides before going home',()=>{
  const {snap,motion}=fixture(4);
  motion.step(.05,snap,theme,undefined,true);
  assert.ok(motion.dropOfficeBot(snap,'b0','cycle'));
  assert.ok(motion.dropOfficeBot(snap,'b1','cycle'));
  assert.ok(motion.dropOfficeBot(snap,'b2','cycle'));
  assert.equal(motion.dropOfficeBot(snap,'b3','cycle'),false);
  motion.excludeOfficeBreaks(['b3']);
  const states=new Set<string>();
  for(let i=0;i<500;i++){
    motion.step(.1,snap,theme,undefined,true);
    const visits=motion.officeVisits;
    const riders=visits.filter(v=>v.kind==='cycle' && v.phase==='action');
    assert.ok(riders.length<=2);
    assert.equal(new Set(riders.map(v=>v.slot)).size,riders.length);
    const companion=visits.find(v=>v.botId==='b2');
    if(!companion)break;
    if(companion.phase==='outbound')assert.equal(companion.cargoProgress,0);
    states.add(companion.kind+'-'+companion.phase);
  }
  assert.deepEqual([...states],['dumbbell-action','cycle-outbound','cycle-action','cycle-inbound']);
  assert.equal(motion.officeVisits.filter(v=>v.manual && v.botId==='b2').length,0);
});

test('real task signals close every leisure entry and interrupt a manual visit before a frame',()=>{
  for(const change of [
    (b:BotState)=>{ b.status={kind:'Working',tool:'code'}; },
    (b:BotState)=>{ b.currentTool='code'; },
    (b:BotState)=>{ b.activeWorkerCount=1; },
    (b:BotState)=>{ b.needsYouCount=1; },
  ]){
    const {snap,motion}=fixture();
    motion.step(.1,snap,theme,undefined,true);
    assert.ok(motion.dropOfficeBot(snap,'b0','books'));
    change(snap.bots.b0);
    const before=JSON.stringify(snap);
    motion.syncOfficeBreak(snap,true);
    const d=motion.layout.botDesks.get('b0')!;
    assert.equal(motion.officeVisits.some(v=>v.botId==='b0'),false);
    assert.equal(motion.dropOfficeBot(snap,'b0','sofa'),false);
    assert.equal(motion.invitePetalArcade(snap),false);
    assert.equal(motion.actorPose('bot:b0',[d.x,d.y]).isWalking,false);
    assert.equal(JSON.stringify(snap),before);
  }
});

test('live Petal delivery is still visible, but the working sender is seated and old walks are cancelled',()=>{
  const {snap,motion}=fixture(2);
  motion.step(.1,snap,theme,undefined,true);
  const event={kind:'Handoff',messageId:'m',subject:'synthetic',
    from:{kind:'Bot',botId:'b0',botName:'A'},to:{kind:'Bot',botId:'b1',botName:'B'}} as const;
  const d=motion.layout.botDesks.get('b0')!;
  const location:[number,number]=[d.x,d.y];
  motion.enqueueEvents([event],snap,theme);
  assert.equal(motion.actorPose('bot:b0',location).isWalking,true);
  snap.bots.b0.status={kind:'Working',tool:'code'};
  motion.syncOfficeBreak(snap,true);
  assert.equal(motion.actorPose('bot:b0',location).isWalking,false);
  motion.enqueueEvents([event],snap,theme);
  assert.equal(motion.actorPose('bot:b0',location).isWalking,false);
  assert.equal(motion.couriers.length,2);
  assert.ok(motion.bubbles.some(b=>b.anchorActorKey==='bot:b0'));
});
