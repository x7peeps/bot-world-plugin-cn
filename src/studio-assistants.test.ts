import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { MotionDirector } from '../shared/motion.ts';
import { officeWalkRoute, petalClosestFloor, petalExitRoute, petalFloorSegmentClear } from '../shared/map-navigation.ts';
import { studioCrewEffects } from '../shared/studio-assistant-gestures.ts';
import { studioAssistantIntent, studioQueueInkBounds, studioSeatedPose } from '../shared/studio-assistants.ts';
import { diffSnapshots } from './events.ts';
import { createEmptySnapshot, type WorldSnapshot, type WorkerState } from './types.ts';

const theme=getThemeConfig('startup_office');
function crew(size=1): WorldSnapshot {
  const snapshot=createEmptySnapshot();
  snapshot.runtime.connected=true;
  for(let i=0;i<size;i++){
    const id='bot-'+i;
    snapshot.botOrder.push(id);
    snapshot.bots[id]={
      id,name:id,agent:'claude',paused:false,specialty:'编程',status:{kind:'Idle'},currentTaskTitle:null,
      currentTool:null,lastActivityAt:1000,homeChatId:null,needsYouCount:0,activeWorkerCount:0,
    };
  }
  return snapshot;
}
function worker(id:string,parent='bot-0',activity='working'): WorkerState {
  return {
    dispatchId:id,taskId:'task-'+id,runId:'run-'+id,parentBotId:parent,parentBotName:parent,provider:'claude',
    model:null,workerState:'ready',dispatchStatus:'dispatched',terminalState:'attached',
    terminalHandle:null,worktreeId:null,liveness:'Live',activity,toolName:null,taskTitle:null,updatedAt:1001,
  };
}
function seed(snapshot:WorldSnapshot):MotionDirector {
  const m = new MotionDirector();
  m.syncLayout(snapshot,theme);
  m.studioAssistants.sync(snapshot,m.layout,true);
  return m;
}
const hits=(a:readonly number[],b:readonly number[])=>a[0]<b[0]+b[2] && b[0]<a[0]+a[2] && a[1]<b[1]+b[3] && b[1]<a[1]+a[3];

test('studio intends working seats and queued standing without mutating runtime task data', () => {
  const s=crew();
  s.workers.a=worker('a');
  for(const id of ['b','c','d'])s.workers[id]=worker(id,'bot-0','waiting');
  assert.equal(studioAssistantIntent({...s.workers.a,workerState:'pending',dispatchStatus:'queued'}),'waiting');
  assert.equal(studioAssistantIntent({...s.workers.a,workerState:'succeeded'}),null);
  const m=seed(s);
  const before = JSON.stringify(s);
  const [working,...queue]=m.studioAssistants.actors();
  assert.equal(working.phase,'working');
  assert.ok(queue.every(a=>a.phase==='waiting' && Math.hypot(a.x-173,a.y-313)<51));
  assert.equal(queue.length,1,'one seated and one waiting helper use the two visible places');
  assert.equal(m.layout.workerSeats.size,2);
  for(const a of queue){
    const ink=studioQueueInkBounds([a.x,a.y]);
    assert.ok(theme.officeInteractions!.screens.every(r=>!hits(r,ink)));
    for(const d of m.layout.botDesks.values()){
      assert.ok(!hits(ink,[d.x-23,d.y-13,46,14]),'actual avatar name stays clear');
    }
  }
  assert.equal(JSON.stringify(s),before);
  assert.deepEqual(studioSeatedPose('a'),studioSeatedPose('a'));
  assert.ok(new Set(Array.from({length:28},(_,i)=>studioSeatedPose('a'+i).turn)).size>=5);
});

test('studio departure keeps the visual actor from its live location until it crosses the door and fades', () => {
  const before=crew(20);
  before.workers.a=worker('a','bot-0','waiting');
  const m=seed(before);
  const state=()=>m.studioAssistants.actors().find(a=>a.id==='a');
  const starting=[state()!.x,state()!.y];
  const working=structuredClone(before);
  working.workers.a.activity='working';
  m.studioAssistants.sync(working,m.layout,true);
  assert.deepEqual([state()!.x,state()!.y],starting,'wait releases without teleporting to chair');
  m.step(.02,working,theme);
  const crossing=[state()!.x,state()!.y];
  assert.notDeepEqual(crossing,starting);
  const done=structuredClone(working);
  done.workers.a.workerState='succeeded';
  const events=diffSnapshots(working,done,false,'zh-CN');
  assert.ok(events.some(e=>e.kind==='WorkerDone'));
  m.enqueueEvents(events,done,theme);
  assert.deepEqual([state()!.x,state()!.y],crossing,'departure starts from the interrupted walking frame');
  const disappearing=structuredClone(done);
  delete disappearing.workers.a;
  const seen: Record<string,boolean> = {};
  let visited=0;
  for(let i=0;i<300 && state();i++){
    const a=state()!;
    seen[a.phase]=true;
    if(a.x===1290 && a.y>=613 && a.y<=630) visited++;
    if(i===14) {
      m.enqueueEvents([{kind:'WorkerReleased',dispatchId:'a',parentBotId:'bot-0',parentBotName:'bot-0',provider:'claude'}],disappearing,theme);
      assert.deepEqual([state()!.x,state()!.y],[a.x,a.y]);
    }
    if(a.alpha<1) assert.deepEqual([a.x,a.y],[1290,613]);
    m.step(.035,disappearing,theme);
  }
  assert.ok(seen.leaving && seen.threshold && visited>=7);
  assert.equal(state(),undefined,'Only the threshold fade removes the actor');
  assert.equal(m.activeWorkerMotions().length,0,'no legacy exit actor follows in the live view');
});

test('studio handles concurrent releases without the legacy flood queue dropping walkers', () => {
  const active=crew(20);
  for(let i=0;i<20;i++)active.workers['w'+i]=worker('w'+i,'bot-'+i);
  const m=seed(active);
  const gone=crew(20);
  m.studioAssistants.sync(gone,m.layout,true);
  assert.equal(m.studioAssistants.actors().filter(a=>a.phase==='leaving').length,20);
  for(let i=0;i<92;i++)m.step(.25,gone,theme);
  assert.equal(m.studioAssistants.actors().length,0,JSON.stringify(m.studioAssistants.actors()));
  m.studioAssistants.sync(gone,m.layout,false);
  assert.equal(m.studioAssistants.hasAnimation,false);
});

test('twenty waiting assistants group within 46px of their own bot at the real compact stations', () => {
  const snap=crew(20);
  for(let i=0;i<20;i++)snap.workers['w'+i]=worker('w'+i,'bot-'+i,'waiting');
  const m=seed(snap);
  for(const a of m.studioAssistants.actors()) {
    const d=m.layout.botDesks.get(a.parentBotId)!;
    assert.ok(Math.hypot(d.x-a.x,d.y-a.y)<=46,JSON.stringify(a));
    assert.ok(petalFloorSegmentClear([a.x,a.y],[a.x,a.y]));
    const ink=studioQueueInkBounds([a.x,a.y]);
    assert.ok(theme.officeInteractions!.screens.every(r=>!hits(r,ink)));
    assert.ok([...m.layout.botDesks.values()].every(d=>!hits(ink,[d.x-23,d.y-13,46,14])));
  }
});

test('all 20 anchor points have three valid, genuinely different exits without crossing furniture', () => {
  const m=seed(crew(20));
  const nav=theme.officeNavigation!;
  const door=m.layout.officeDoor;
  for(const desk of m.layout.botDesks.values()) {
    const origin:[number,number]=[desk.x-35,desk.y-2];
    const routes=Array.from({length:3},(_,i)=>petalExitRoute(nav,origin,door,i)!);
    assert.equal(new Set(routes.map(r=>r.lane)).size,3);
    for(const route of routes) {
      assert.deepEqual(route.points[0],origin);
      assert.deepEqual(route.points.at(-1),door);
      assert.ok(route.points.every((p,i)=>!i||petalFloorSegmentClear(route.points[i-1],p)),JSON.stringify(route));
    }
  }
});

test('waiting member follows real parent drag and settles next to relocated anchor without jumping', () => {
  const snap=crew();
  snap.workers.a=worker('a','bot-0','waiting');
  const m=seed(snap);
  const start=m.studioAssistants.actors()[0].x;
  for(let i=1;i<=30;i++){
    m.step(.02,snap,theme,undefined,false,{id:'bot-0',position:{x:173+i*8,y:313}});
  }
  const follow=m.studioAssistants.actors()[0];
  assert.equal(follow.phase,'moving');
  assert.ok(follow.x>start+210);
  const pos={'bot-0':{x:413,y:313}};
  for(let i=0;i<25;i++)m.step(.02,snap,theme,pos);
  const arrived=m.studioAssistants.actors()[0];
  assert.equal(arrived.phase,'waiting');
  assert.ok(Math.hypot(413-arrived.x,313-arrived.y)<=67,JSON.stringify(arrived));
  assert.ok(petalFloorSegmentClear([arrived.x,arrived.y],[arrived.x,arrived.y]));
});

test('twenty working assistants give quiet desk gestures with no routine lift and only occasional single hops', () => {
  const snap=crew(20);
  for(let i=0;i<20;i++)snap.workers['w'+i]=worker('w'+i,'bot-'+i);
  const m=seed(snap);
  const kinds=new Set<string>(), chatter=new Set<string>();
  const hops: {id:string;time:number}[]=[];
  const lastById=new Map<string,number>();
  let previous:string|undefined;
  let peakLift=0;
  for(let i=0;i<=2400;i++) {
    const a=m.studioAssistants.actors();
    const fx=studioCrewEffects(a,'zh-CN',false);
    if(!(i%31)) assert.deepEqual(fx,studioCrewEffects(a,'zh-CN',false));
    assert.ok(fx.filter(f=>f.gesture).length<=4 && fx.filter(f=>f.sticker).length<=3);
    const hop=fx.filter(f=>f.gesture==='hop');
    assert.ok(hop.length<=1,'even in a 20-person crew, only one assistant hops at a time');
    const id=hop[0]?.id;
    if(id && id!==previous) {
      if(hops.length) assert.ok(i/10-hops.at(-1)!.time>=34.9,JSON.stringify(hops));
      if(lastById.has(id)) assert.ok(i/10-lastById.get(id)!>=124.9);
      lastById.set(id,i/10);
      hops.push({id,time:i/10});
    }
    previous=id;
    for(const f of fx) {
      if(f.gesture) kinds.add(f.gesture);
      if(f.chatter)chatter.add(f.chatter);
      if(f.gesture!=='hop') assert.equal(f.lift,0,'typing, head nodding and leaning leave the chair on the floor');
      else peakLift=Math.max(peakLift,f.lift);
    }
    m.step(.1,snap,theme);
  }
  assert.ok(hops[0].time>=26);
  assert.ok(hops.length>=4 && hops.length<=7,JSON.stringify(hops));
  assert.ok(new Set(hops.map(h=>h.id)).size>=3);
  assert.ok(peakLift>2.5 && peakLift<=3.2);
  assert.deepEqual([...kinds].sort(),['hop','lean','nod','tap']);
  assert.ok(chatter.size>=2);
  assert.deepEqual(studioCrewEffects(m.studioAssistants.actors(),'zh-CN',true),[]);
});

test('a lone helper cannot re-hop after briefly waiting or starting work again, and leaving cancels the flourish', () => {
  const snap=crew();
  snap.workers.a=worker('a');
  const m=seed(snap);
  const active=()=>m.studioAssistants.actors().find(a=>a.id==='a');
  const hop=()=>studioCrewEffects(m.studioAssistants.actors(),'zh-CN',false).some(f=>f.gesture==='hop');
  const starts:number[]=[];
  let previous=false;
  for(let i=1;i<=2300;i++) {
    if(i===284) {
      assert.ok(hop(),'wait interrupts the original hop while it is still visible');
      snap.workers.a.activity='waiting';
      m.studioAssistants.sync(snap,m.layout,true);
      assert.equal(hop(),false);
    }
    if(i===311) snap.workers.a.activity='working';
    m.step(.1,snap,theme);
    const next=hop();
    if(next&&!previous)starts.push(i/10);
    previous=next;
  }
  assert.equal(starts.length,2,JSON.stringify(starts));
  assert.ok(starts[1]-starts[0]>=124.9);
  snap.workers.a.workerState='succeeded';
  m.studioAssistants.sync(snap,m.layout,true);
  assert.equal(hop(),false);
  assert.equal(active()?.phase,'leaving');
});

test('a tightly fanned waiting sibling peels sideways and gets past the group to the door',()=>{
  const snap=crew(20), old=snap.botOrder[2];
  delete snap.bots[old];snap.botOrder[2]='qa-2';
  snap.bots['qa-2']={...snap.bots['bot-0'],id:'qa-2',name:'qa-2'};
  for(const id of ['crew-1','crew-2'])snap.workers[id]=worker(id,'qa-2','waiting');
  const m=seed(snap);
  const leaving=()=>m.studioAssistants.actors().find(a=>a.id==='crew-2');
  // Fix the once-blocked geometry independently of how the current scatter chooses coordinates.
  const oldCluster:Record<string,readonly [number,number]>={'crew-1':[452,317],'crew-2':[453,311],'crew-3':[451,298]};
  for(const a of m.studioAssistants.actors())if(oldCluster[a.id])[a.x,a.y]=oldCluster[a.id];
  snap.workers['crew-2'].workerState='succeeded';
  m.studioAssistants.sync(snap,m.layout,true);
  const path=m.studioAssistants.exitRoutes()[0].points;
  assert.ok(path[1][1]===path[0][1]&&Math.abs(path[1][0]-path[0][0])>=12);
  assert.ok(path.every((b,i)=>!i||petalFloorSegmentClear(path[i-1],b)));
  let threshold=false;
  for(let i=0;i<390&&leaving();i++){
    m.step(.025,snap,theme);
    if(leaving()?.phase==='threshold')threshold ||= leaving()?.x===1290&&leaving()?.y===613;
  }
  assert.ok(threshold);
  assert.equal(leaving(),undefined);
});

test('crowded queues use genuinely varied two-dimensional positions while retaining the safe chair edge',()=>{
  const snap=crew(20);
  for(let i=0;i<20;i++)snap.workers['helper-'+i]=worker('helper-'+i,'bot-'+i,'waiting');
  for(const i of [0,5,10,17])for(let j=0;j<5;j++) {
    const id='petal-'+i+'-'+j;
    snap.workers[id]=worker(id,'bot-'+i,'waiting');
  }
  const m=seed(snap);
  const dist=([x,y]:number[])=>Math.hypot(x,y);
  const pose=(a:ReturnType<typeof m.studioAssistants.actors>[number])=>[a.x,a.y];
  const perId=()=>Object.fromEntries(m.studioAssistants.actors().map(a=>[a.id,pose(a)]));
  const before=perId();
  for(let i=0;i<8;i++)m.step(.05,snap,theme);
  assert.deepEqual(perId(),before,'redraw ticks never re-roll placements');
  const reordered=structuredClone(snap);
  reordered.workers=Object.fromEntries(Object.entries(snap.workers).reverse());
  assert.deepEqual(Object.fromEntries(seed(reordered).studioAssistants.actors().map(a=>[a.id,pose(a)])),before,
    'the same roster reloads to the same placements even with different insertion order');
  for(const k of [0,5,10,17]) {
    const id='bot-'+k,d=m.layout.botDesks.get(id)!;
    const a=m.studioAssistants.actors().filter(a=>a.parentBotId===id);
    const offsets=a.map(a=>[a.x-d.x,a.y-d.y]);
    assert.equal(a.length,2);
    const ys=offsets.map(v=>v[1]);
    assert.ok(Math.max(...ys)-Math.min(...ys)>=3,`not a horizontal row ${id}: ${JSON.stringify(offsets)}`);
    assert.ok(Math.abs(offsets[0][0]-offsets[1][0])>=4,`not a vertical pile ${id}`);
    assert.ok(offsets.every(v=>dist(v)>=29&&dist(v)<=46));
    for(const row of a) {
      const box=studioQueueInkBounds([row.x,row.y]);
      assert.ok(petalFloorSegmentClear([row.x,row.y],[row.x,row.y]));
      assert.ok(theme.officeNavigation!.workLanes.every(y=>Math.abs(row.y-y)>=2.5));
      assert.ok(theme.officeInteractions!.screens.every(r=>!hits(r,box)));
      assert.ok([...m.layout.botDesks.values()].every(d=>!hits(box,[d.x-22,d.y-54,44,62])&&
        !hits(box,[d.x-23,d.y-13,46,14])));
    }
  }
});

test('up to forty waiting assistants remain attached to the same family in a re-ordered snapshot for ten studio minutes', async () => {
  const {studioCrewFamily} = await import('../shared/studio-assistants.ts');
  for (const count of [15, 20]) {
    const s=crew(count);
    for(let i=0;i<40;i++)s.workers['dense'+i]=worker('dense'+i,'bot-'+(i%count),'waiting');
    const m=seed(s);
    const map=()=>m.studioAssistants.actors().map(a=>[a.id,a.parentBotId,a.x,a.y]).sort();
    const before=map();
    assert.equal(before.length,Math.min(40,count*2));
    const reverse=structuredClone(s);
    reverse.workers=Object.fromEntries(Object.entries(reverse.workers).reverse());
    assert.deepEqual(seed(reverse).studioAssistants.actors().map(a=>[a.id,a.parentBotId,a.x,a.y]).sort(),before);
    for(let t=0;t<600;t++)m.studioAssistants.step(1,m.layout);
    assert.deepEqual(map(),before);
    const actors=m.studioAssistants.actors();
    for (const actor of actors) {
      const family=studioCrewFamily(actors,{assistantId:actor.id})!;
      assert.equal(family.parentBotId,actor.parentBotId);
      assert.ok(family.assistantIds.has(actor.id));
      assert.deepEqual(family,studioCrewFamily(actors,{botId:actor.parentBotId}));
      const ink=studioQueueInkBounds([actor.x,actor.y]);
      assert.ok(theme.officeInteractions!.screens.every(box=>!hits(box,ink)));
      for(const desk of m.layout.botDesks.values())assert.ok(!hits(ink,[desk.x-23,desk.y-13,46,14]));
    }
    assert.equal(studioCrewFamily(actors,{assistantId:'missing'}),null);
  }
});

test('a forty-assistant burst clears the three approaches and never stacks two silhouettes on the threshold', () => {
  const s=crew(20);
  for(let i=0;i<40;i++)s.workers['exit'+i]=worker('exit'+i,'bot-'+(i%20),'waiting');
  const m=seed(s);
  const vacant=crew(20);
  m.studioAssistants.sync(vacant,m.layout,true);
  const routeLanes = new Set(m.studioAssistants.exitRoutes().map(r=>r.lane));
  assert.ok(['north','middle','south'].every(id=>routeLanes.has(id as 'north'|'middle'|'south')));
  const exitIds=new Set<string>();
  for(let t=0;t<60/.033 && m.studioAssistants.actors().length;t++){
    m.step(.033,vacant,theme);
    const inThreshold = m.studioAssistants.actors().filter(a=>a.x===1290 && a.y<630 && a.y>=613);
    assert.ok(inThreshold.length<=1,JSON.stringify(inThreshold));
    if(inThreshold[0])exitIds.add(inThreshold[0].id);
  }
  assert.equal(m.studioAssistants.actors().length,0,JSON.stringify(m.studioAssistants.actors()));
  assert.equal(exitIds.size,40);
});

test('diagonal parent drag across two desk rows keeps the waiting helper on the floor', () => {
  const snap = crew();
  snap.workers.a = worker('a','bot-0','waiting');
  const m = seed(snap);
  const helper = m.studioAssistants.actors()[0];
  let usedAisle = false;
  for (let i = 1; i <= 220; i++) {
    const before = [helper.x,helper.y] as const;
    if (i <= 30) {
      m.step(.02,snap,theme,undefined,false,{id:'bot-0',position:{x:173+i*8,y:313+i*4}});
    } else {
      m.step(.02,snap,theme,{'bot-0':{x:421,y:483}});
    }
    assert.ok(petalFloorSegmentClear([helper.x,helper.y],[helper.x,helper.y]));
    assert.ok(Math.hypot(helper.x-before[0],helper.y-before[1]) <= 14.01);
    usedAisle ||= helper.x < 71 || helper.x > 609;
  }
  assert.ok(usedAisle);
  assert.equal(helper.phase,'waiting');
  assert.ok(Math.hypot(421-helper.x,483-helper.y) <= 67);
});


test('visits and helper arrivals project invalid foot offsets before routing', () => {
  const nav = theme.officeNavigation!;
  const points: [number,number][] = [
    [173,313], [413,433], [650,140], [1290,630], [740,399], [1124,718], [1163,619],
    [1028,499], [1101,401], [122.15,326], [280,80], [1329,740],
  ];
  for (const from of points) for (const to of points) {
    const route = officeWalkRoute(nav, from, to);
    assert.deepEqual(route[0],petalClosestFloor(from));
    assert.deepEqual(route.at(-1),petalClosestFloor(to));
    assert.ok(route.every((p,i)=>petalFloorSegmentClear(route[Math.max(i-1,0)],p)),JSON.stringify(route));
  }
});

test('cold historical terminal rows never paint, even if a retained terminal still reports ready or live',()=>{
  const snap=crew(20);
  snap.capturedAt=3_600_000*40;
  const history=['finished','closed','exited','failed','expired','released','done'];
  for(let i=0;i<180;i++){
    const w=worker('old-'+i,'bot-'+i%20,history[i%history.length]);
    if(i%4===0)w.terminalState='retained';
    snap.workers[w.dispatchId]=w;
  }
  snap.workers.guess={...worker('guess'),liveness:'Unverifiable',updatedAt:1000};
  snap.workers.live={...worker('live'),terminalState:'active',updatedAt:1000};
  snap.workers.wait={...worker('wait','bot-1','waiting'),terminalState:'active',updatedAt:1000};
  snap.workers.provision={...worker('provision','bot-2','starting'),workerState:'starting',dispatchStatus:'queued',terminalState:null,liveness:'Unverifiable',updatedAt:snap.capturedAt};
  const m=seed(snap);
  assert.deepEqual(m.studioAssistants.actors().map(x=>x.id).sort(),['live','provision','wait']);
  for(let i=0;i<240;i++)m.studioAssistants.step(.25,m.layout);
  assert.deepEqual(m.studioAssistants.actors().map(x=>x.id).sort(),['live','provision','wait']);
});
test('families only expose two actual helpers; burst arrivals share the door without stacking',()=>{
  const before=crew(20), many=structuredClone(before),m=seed(before);
  for(let i=0;i<84;i++){const w=worker('burst-'+i,'bot-'+i%20,i%4?'waiting':'working');many.workers[w.dispatchId]=w;}
  m.studioAssistants.sync(many,m.layout,true);
  const at=(a:ReturnType<typeof m.studioAssistants.actors>[number])=>Math.abs(a.x-1290)<=13&&a.y>=612&&a.y<=641;
  let near=0;
  for(let i=0;i<960;i++){
    m.studioAssistants.step(.033,m.layout);
    const shown=m.studioAssistants.actors();
    near=Math.max(near,shown.filter(at).length);
    assert.ok(shown.filter(a=>a.alpha>.18&&at(a)).length<=1);
    for(const bot of many.botOrder)assert.ok(shown.filter(x=>x.parentBotId===bot&&x.alpha>.18).length<=2);
  }
  assert.equal(m.studioAssistants.actors().length,40);
  assert.equal(near,1);
});
test('trapped orphan is visually reclaimed; duplicate terminal updates cannot resurrect it',()=>{
  const initial=crew(20),current=structuredClone(initial);
  initial.workers.a=worker('a','bot-0','waiting');
  const m=seed(initial),a=m.studioAssistants.actors()[0];
  [a.x,a.y]=[60,100]; // outside the floor graph
  delete current.bots['bot-0'];current.botOrder.shift();
  current.workers.a={...initial.workers.a,terminalState:'closed',activity:'done'};
  m.syncLayout(current,theme);m.studioAssistants.sync(current,m.layout,true);
  for(let i=0;i<175;i++)m.studioAssistants.step(.25,m.layout,undefined,[[1290,630]]);
  assert.deepEqual(m.studioAssistants.actors(),[]);
  assert.equal(m.studioAssistants.hasAnimation,false);
  const absent=crew(20);m.studioAssistants.sync(absent,m.layout,true);
  const replay=structuredClone(initial);
  replay.workers.a={...replay.workers.a,activity:'done'};
  m.syncLayout(replay,theme);m.studioAssistants.sync(replay,m.layout,true);
  assert.deepEqual(m.studioAssistants.actors(),[]);
});

test('an inbox completion without any visible worker cannot spawn a mystery exit in a non-Petal room',()=>{
  const s=crew();
  const m=new MotionDirector();
  const room=getThemeConfig('corporate_office');
  m.syncLayout(s,room);
  m.enqueueEvents([{kind:'WorkerDone',dispatchId:'history',parentBotId:'bot-0',parentBotName:'bot-0',subject:'Synthetic event'}],s,room);
  assert.equal(m.activeWorkerMotions().length,0);
});
