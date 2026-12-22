import {test,assert} from 'orca/testing';
import {LongOfficeSleepClock,LONG_OFFICE_IDLE_MS} from '../shared/long-office-sleep.ts';
const start=1797970000000;
test('idle threshold is 3,600 seconds, never driven by a graphics clock; null activity has a stable first observation',()=>{
  let t=start;
  const clock=new LongOfficeSleepClock(()=>t), known={id:'known',eligible:true,lastActivityAt:start-1000};
  const unknown={id:'unknown',eligible:true,lastActivityAt:null};
  assert.deepEqual([...clock.reconcile([known,unknown])],[]);
  t=start+LONG_OFFICE_IDLE_MS-1001;assert.deepEqual([...clock.reconcile([known,unknown])],[]);
  t++;assert.deepEqual([...clock.reconcile([known,unknown])],['known']);
  t=start+LONG_OFFICE_IDLE_MS-1;assert.deepEqual([...clock.reconcile([known,unknown])],['known']);
  t++;assert.deepEqual([...clock.reconcile([known,unknown])],['known','unknown']);
  t+=1000;
  assert.deepEqual([...clock.reconcile([{...known,eligible:false},unknown])],['unknown']);
  assert.deepEqual([...clock.reconcile([known,unknown])],['unknown']);
  t+=LONG_OFFICE_IDLE_MS-1;
  assert.deepEqual([...clock.reconcile([known,unknown])],['unknown']);
  t++;assert.deepEqual([...clock.reconcile([known,unknown])],['known','unknown']);
});
test('host timestamp moving forward restarts idle; backwards clock and future timestamps stay conservative',()=>{
  let t=start;const clock=new LongOfficeSleepClock(()=>t,1000);
  const state={id:'bot',eligible:true,lastActivityAt:start+100};
  assert.equal(clock.reconcile([state]).size,0);
  t+=900;assert.equal(clock.reconcile([state]).size,0);
  t+=200;assert.equal(clock.reconcile([state]).size,1);
  assert.equal(clock.reconcile([{...state,lastActivityAt:t}]).size,0);
  t-=500;assert.equal(clock.reconcile([state]).size,0);
  assert.equal(clock.reconcile([]).size,0);
});

import {MotionDirector} from '../shared/motion.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {createEmptySnapshot,type BotState,type WorldSnapshot} from './types.ts';
import {requestOfficeFacility} from '../shared/petal-recreation.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {petalMonitorStates} from '../shared/studio-screens.ts';

const theme=getThemeConfig('startup_office');
function awakeRoster(){
  const snapshot=createEmptySnapshot();
  snapshot.runtime.connected=true;
  for(let i=0;i<20;i++){
    const id='test-'+i;
    snapshot.botOrder.push(id);
    snapshot.bots[id]={id,name:id,agent:'local',specialty:'',paused:false,status:{kind:'Idle'},
      currentTool:null,currentTaskTitle:null,lastActivityAt:start,homeChatId:'',
      needsYouCount:0,activeWorkerCount:0} as BotState;
  }
  return snapshot;
}
function timeSteps(motion:MotionDirector,snapshot:WorldSnapshot,seconds:number){
  for(let n=0;n<seconds*10;n++)motion.step(.1,snapshot,theme,undefined,true);
}

test('long sleep replaces short activities, reserves only two sofa places, suppresses desk monitors, and does not make other visitors wait',()=>{
  let now=start;
  const snapshot=awakeRoster(), motion=new MotionDirector({now:()=>now});
  timeSteps(motion,snapshot,2);
  assert.ok(motion.officeVisits.some(x=>!x.longSleep));
  now+=LONG_OFFICE_IDLE_MS-1000;motion.syncOfficeBreak(snapshot,true);
  assert.equal(motion.longSleepingBots.size,0);
  now+=1000;motion.syncOfficeBreak(snapshot,true);
  assert.equal(motion.longSleepingBots.size,20);
  timeSteps(motion,snapshot,65);
  const all=motion.officeVisits;
  assert.equal(all.length,20);
  assert.ok(all.every(x=>x.phase==='action'&&x.longSleep));
  const couch=all.filter(x=>x.kind==='sofa');
  assert.equal(couch.length,2);
  assert.deepEqual(couch.map(x=>x.slot).sort(),[0,2]);
  assert.equal(petalMonitorStates(motion.layout,snapshot,0,false,[],undefined,motion.longSleepingBots).filter(m=>m.state==='off').length,20);
  assert.equal(motion.dropOfficeBot(snapshot,couch[0].botId,'cycle'),false);
  const owner=new OwnerAvatarController();owner.configurePetalFloor(theme.designSize);owner.setRoaming(true);
  assert.equal(requestOfficeFacility(owner,motion,snapshot,theme.officeInteractions!,'sofa'),'started');
  assert.equal(owner.facilitySlot,1);
  owner.cancelFacility();
  const id=couch[0].botId;
  snapshot.bots[id].status={kind:'Working',tool:'apply_patch'};
  motion.syncOfficeBreak(snapshot,true);
  assert.equal(motion.longSleepingBots.has(id),false);
  assert.equal(motion.officeVisits.find(v=>v.botId===id)?.waking,true);
  timeSteps(motion,snapshot,8);
  assert.ok(!motion.officeVisits.some(v=>v.botId===id));
  assert.equal(petalMonitorStates(motion.layout,snapshot,0,false,[],undefined,motion.longSleepingBots).find(m=>m.seat===id)?.state,'working');
  snapshot.bots[id].status={kind:'Idle'};motion.syncOfficeBreak(snapshot,true);
  assert.ok(!motion.longSleepingBots.has(id));
  now+=LONG_OFFICE_IDLE_MS-1000;motion.syncOfficeBreak(snapshot,true);
  assert.ok(!motion.longSleepingBots.has(id));
  now+=1000;motion.syncOfficeBreak(snapshot,true);
  assert.ok(motion.longSleepingBots.has(id));
});

test('held tasks, active workers, needs owner, errors and paused bots do not sleep even with old timestamps',()=>{
  const snapshot=awakeRoster();
  snapshot.bots['test-1'].status={kind:'NeedsOwner',count:1,prompt:null,optionsCount:0};
  snapshot.bots['test-2'].status={kind:'Error',message:null};
  snapshot.bots['test-3'].paused=true;
  snapshot.bots['test-4'].activeWorkerCount=1;
  snapshot.bots['test-5'].needsYouCount=1;
  snapshot.bots['test-6'].status={kind:'Working',tool:null};
  snapshot.items['task']={ownerBotId:'test-7',status:'in_progress'} as WorldSnapshot['items'][string];
  snapshot.workers['worker']={parentBotId:'test-8',workerState:'ready',dispatchStatus:'dispatched',
    terminalState:'attached',liveness:'Live',activity:'working'} as WorldSnapshot['workers'][string];
  const motion=new MotionDirector({now:()=>start+LONG_OFFICE_IDLE_MS});
  timeSteps(motion,snapshot,2);
  assert.ok(motion.longSleepingBots.has('test-0'));
  for(let i=1;i<=8;i++) assert.equal(motion.longSleepingBots.has('test-'+i),false);
});
