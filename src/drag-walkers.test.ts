import { deskPreferencesAfterDrop, resolvePetalDrop } from '../shared/petal-seats.ts';
import { StudioScreens } from '../shared/studio-screens.ts';
import { petalFloorSegmentClear } from '../shared/map-navigation.ts';
import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { MotionDirector } from '../shared/motion.ts';
import { createEmptySnapshot, type BotState } from './types.ts';

const theme = getThemeConfig('startup_office');
function fixture() {
  const snap = createEmptySnapshot();
  snap.runtime.connected = true;
  for (const id of ['a','b','c','d']) {
    snap.botOrder.push(id);
    snap.bots[id] = {
      id, name: id, agent: 'claude', specialty: 'Triage', paused: false, status: { kind: 'Idle' },
      currentTaskTitle: null, currentTool: null, lastActivityAt: 1000, homeChatId: '',
      needsYouCount: 0, activeWorkerCount: 0,
    } as BotState;
  }
  const motion = new MotionDirector();
  for (let i=0;i<8;i++) motion.step(.25,snap,theme,undefined,true);
  return { snap, motion };
}

test('desk drag and snapshot refresh preserve other outbound walkers and elapsed time',()=>{
  const { snap, motion } = fixture();
  const before = motion.officeVisits;
  assert.equal(before.length,3);
  assert.ok(before.every(v=>v.phase==='outbound'));
  const custom = {d:{x:423,y:658}};
  motion.syncLayout(snap,theme,custom);
  assert.equal(motion.officeVisits.length,3);
  assert.deepEqual(motion.officeVisits,before);
  motion.step(.1,snap,theme,custom,true);
  for (const visit of motion.officeVisits) {
    const last = before.find(v=>v.botId===visit.botId)!;
    assert.ok(visit.time>last.time);
    assert.ok(Math.hypot(visit.position[0]-last.position[0],visit.position[1]-last.position[1])<=23.001);
  }
});

test('holding across the next idle wave excludes the dragged bot and release gives it seated time',()=>{
  const {snap,motion}=fixture();
  const desk=motion.layout.botDesks.get('d')!;
  for (let i=0;i<24;i++) {
    motion.step(.25,snap,theme,undefined,true,{id:'d',position:{x:320,y:322}});
    assert.ok(motion.officeVisits.every(v=>v.botId!=='d'));
  }
  motion.settleOfficeBot('d');
  for (let i=0;i<8;i++) {
    motion.step(.25,snap,theme,undefined,true);
    assert.equal(motion.actorPose('bot:d',[desk.x,desk.y]).isWalking,false);
  }
  assert.ok(motion.officeVisits.some(v=>v.phase==='action'));
});

test('empty floor, occupied chair, off-center grip and legacy floor preference recover a physical seat',()=>{
  const {snap,motion}=fixture();
  const floor={x:330,y:321}, home={x:173,y:313}, other={x:423,y:658};
  const desks=motion.layout.botDesks;
  assert.equal(resolvePetalDrop(theme,desks,'a',floor,true),null);
  assert.equal(resolvePetalDrop(theme,desks,'a',{x:281,y:318},true),null);
  assert.deepEqual(resolvePetalDrop(theme,desks,'a',floor,true,other),{at:other,clearOverride:false});
  motion.syncLayout(snap,theme,{a:floor});
  assert.equal(motion.layout.botDesks.get('a')?.screen,undefined);
  assert.deepEqual(resolvePetalDrop(theme,motion.layout.botDesks,'a',floor,true),{at:home,clearOverride:true});
  motion.settleOfficeBot('a');
  motion.syncLayout(snap,theme);
  const desk=motion.layout.botDesks.get('a')!;
  assert.ok(desk.screen);
  snap.bots.a.status={kind:'Working',tool:'code'};
  const screens=new StudioScreens();
  screens.sync(snap,true);
  assert.deepEqual(screens.playback(motion.layout,[],null,100,false).find(f=>f.seat==='a')?.screen,desk.screen);
  assert.equal(motion.actorPose('bot:a',[desk.x,desk.y]).isWalking,false);
});

test('a desk drop while a visitor returns preserves its route through the aisle and lets it sit down',()=>{
  const {snap,motion}=fixture();
  assert.ok(motion.dropOfficeBot(snap,'d','books'));
  const desk=motion.layout.botDesks.get('d')!;
  let switched=false;
  const custom={a:{x:423,y:658}};
  for(let i=0;i<360;i++){
    const visit=motion.officeVisits.find(v=>v.botId==='d');
    if (!visit) break;
    if (visit.phase==='inbound') {
      assert.ok(petalFloorSegmentClear(visit.position,visit.position));
      if (!switched && visit.progress>.2) {
        switched=true;
        motion.settleOfficeBot('a');
        motion.syncLayout(snap,theme,custom);
        assert.deepEqual(motion.officeVisits.find(v=>v.botId==='d'),visit);
      }
    }
    motion.step(.1,snap,theme,switched?custom:undefined,true);
  }
  assert.ok(switched);
  for (let i=0;i<10;i++) {
    motion.step(.1,snap,theme,custom,true);
    const pose=motion.actorPose('bot:d',[desk.x,desk.y]);
    assert.equal(pose.isWalking,false);
    assert.equal(pose.facing,desk.facing==='left'?'Left':'Right');
    assert.deepEqual([pose.footX,pose.footY],[desk.x,desk.y]);
  }
});

test('coffee seat exchanges persist both owners and redirect the visitor without restarting any leg',()=>{
  for(const phase of ['outbound','action','inbound'] as const) {
    const {snap,motion}=fixture();
    snap.bots.d.status={kind:'Working',tool:'code'};
    const desks=motion.layout.botDesks;
    const items={a:'duck',d:'duck'};
    motion.deskMoves.reconcile(desks,{},items,true);
    const visitor=()=>motion.officeVisits.find(v=>v.botId==='a');
    for(let i=0;i<300 && !(visitor()?.phase===phase && visitor()!.time>.3);i++) {
      motion.step(.1,snap,theme,undefined,true);
    }
    const before=visitor()!;
    assert.equal(before.kind,'tea');
    assert.equal(before.phase,phase);
    const a=desks.get('a')!, d=desks.get('d')!;
    // A seated worker and an at-desk break cannot be displaced.
    assert.equal(resolvePetalDrop(theme,desks,'a',d,true,undefined,motion.officeVisits),null);
    assert.equal(resolvePetalDrop(theme,desks,'d',a,true,undefined,[{...before,kind:'nap'}]),null);
    const drop=resolvePetalDrop(theme,desks,'d',a,true,undefined,motion.officeVisits)!;
    assert.deepEqual(drop.swap,{id:'a',at:{x:d.x,y:d.y},clearOverride:false});
    const prefs=deskPreferencesAfterDrop({},'d',drop.at,drop.clearOverride,drop.swap);
    assert.deepEqual(prefs,{a:{x:d.x,y:d.y},d:{x:a.x,y:a.y}});
    motion.settleOfficeBot('d');
    motion.syncLayout(snap,theme,prefs);
    motion.deskMoves.reconcile(motion.layout.botDesks,prefs,items,true,{id:'d',at:drop.at},true);
    assert.equal(motion.deskMoves.frame('a'),null);
    assert.deepEqual(motion.layout.botDesks.get('a')?.screen,d.screen);
    assert.deepEqual(motion.layout.botDesks.get('d')?.screen,a.screen);
    assert.equal(visitor()!.time,before.time);
    assert.deepEqual(visitor()!.position,before.position);
    assert.equal(visitor()!.phase,phase);
    const restore=resolvePetalDrop(theme,motion.layout.botDesks,'d',d,true,undefined,motion.officeVisits)!;
    assert.deepEqual(deskPreferencesAfterDrop(prefs,'d',restore.at,restore.clearOverride,restore.swap),{});
    let last=before.position;
    for(let i=0;i<400 && visitor();i++){
      motion.step(.1,snap,theme,prefs,true);
      const v=visitor();
      if (!v) break;
      assert.ok(petalFloorSegmentClear(v.position,v.position));
      assert.ok(Math.hypot(v.position[0]-last[0],v.position[1]-last[1])<=23.01);
      last=v.position;
    }
    assert.ok(Math.hypot(last[0]-d.x,last[1]-d.y)<=23.01);
    assert.equal(visitor(),undefined);
    snap.bots.a.status={kind:'Working',tool:'code'};
    motion.step(.1,snap,theme,prefs,true);
    const screens=new StudioScreens();
    screens.sync(snap,true);
    assert.deepEqual(screens.playback(motion.layout,[],null,100,false).find(f=>f.seat==='a')?.screen,d.screen);
    assert.equal(motion.actorPose('bot:a',[d.x,d.y]).isWalking,false);
  }
});
