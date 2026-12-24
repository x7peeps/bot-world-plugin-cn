import {assert,test} from 'orca/testing';
import {createEmptySnapshot,type ActorRef,type WorldEvent} from './types.ts';
import {diffSnapshots} from './events.ts';
import {LiveTransferWindow,safeLiveTransfers,sampleTransfer,TRANSFER_MS,type LiveTransfer} from '../shared/live-transfers.ts';
import {projectOfficeForLive,safeOfficeScene} from '../shared/live-office-model.ts';
import {idleOfflineScene,safeCaptureState} from '../shared/live-output-state.ts';

const now=500_000;
const slots=['PRIVATE_1','PRIVATE_2','PRIVATE_3'];
const bot=(n:number):ActorRef=>({kind:'Bot',botId:slots[n],botName:'PRIVATE_NAME'});
function event(kind:'Handoff'|'Reply'|'Question'|'StatusReport',from=bot(0),to=bot(1)):WorldEvent{
  return {kind,from,to,messageId:'PRIVATE_MESSAGE_ID',subject:'PRIVATE_TASK'};
}
const plane:LiveTransfer={from:0,to:1,at:now,kind:'paper_plane'};

test('live inbox diff reaches both public planes as a real anonymous flight, never carries message fields',()=>{
  const world=createEmptySnapshot();
  world.runtime.connected=true;world.initialSyncComplete=true;world.botOrder=slots.slice();
  for(const id of slots)world.bots[id]={id,name:id,agent:'',specialty:'',paused:false,status:{kind:'Working',tool:null},
    currentTaskTitle:'PRIVATE_TASK',currentTool:null,lastActivityAt:null,homeChatId:null,needsYouCount:0,activeWorkerCount:0};
  const next={...world,recentMessages:[{id:'PRIVATE_ID',sequence:1,msgType:'handoff',fromHandle:slots[0],toHandle:slots[1],
    subject:'PRIVATE_SUBJECT',body:'PRIVATE_BODY',createdAt:null,threadId:null,payload:null,runId:null}]};
  const window=new LiveTransferWindow();
  window.observe(diffSnapshots(world,next,true),slots,now);
  assert.equal(window.read(slots,now),undefined);
  window.observe(diffSnapshots(world,next,false),slots,now);
  window.observe(diffSnapshots(next,next,false),slots,now+200);
  const scene=projectOfficeForLive(next,{theme:'startup_office',atmosphere:'day',weather:'clear',
    appearances:{},liveTransfers:window.read(slots,now+200)},undefined,now+200);
  assert.deepEqual(scene.liveTransfers,[plane]);
  const frame=safeCaptureState({scene,feed:'offline'},now+2200);
  assert.deepEqual(safeCaptureState(frame,now+2400,true,true).scene.liveTransfers,[plane]);
  assert.ok(!JSON.stringify(frame).includes('PRIVATE'));
  assert.equal(safeOfficeScene({...scene,connected:false},now).liveTransfers,undefined);
  assert.equal(idleOfflineScene(scene).liveTransfers,undefined);
  assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.liveTransfers,undefined);
  assert.equal(safeCaptureState({scene,rehearsal:true},now,true).scene.liveTransfers,undefined);
  assert.equal(safeOfficeScene(scene,now+TRANSFER_MS).liveTransfers,undefined);
});

test('only distinct in-roster Bot endpoints may send a projected plane or envelope',()=>{
  const w=new LiveTransferWindow();
  const privateActors:ActorRef[]=[{kind:'BossDesk'},{kind:'Unknown',raw:'PRIVATE'},
    {kind:'Worker',dispatchId:'PRIVATE',parentBotId:slots[1],label:'PRIVATE'}];
  w.observe([...privateActors.map(a=>event('Question',a)),event('Handoff',bot(0),bot(0)),
    event('Reply',bot(0),{kind:'Bot',botId:'unlisted',botName:'PRIVATE'})],slots,now);
  assert.equal(w.read(slots,now),undefined);
  w.observe([event('Handoff'),event('Handoff'),event('Question'),event('StatusReport',bot(2)),event('Reply',bot(2))],slots,now);
  assert.deepEqual(w.read(slots,now),[plane,{...plane,kind:'envelope'},{...plane,from:2,kind:'envelope'},{...plane,from:2}]);
});

test('bounded transfers expire on time, roster replacement, clock regression and explicit clearing',()=>{
  const w=new LiveTransferWindow();
  for(let i=0;i<10;i++)w.observe([event('Reply')],slots,now+i);
  const list=w.read(slots,now+10);
  assert.equal(list?.length,6);assert.equal(list?.[0].at,now+4);
  assert.equal(w.read(slots,now+9+TRANSFER_MS),undefined);
  w.observe([event('Question')],slots,now);
  assert.equal(w.read(slots.slice().reverse(),now),undefined);
  assert.equal(w.read(slots,now),undefined);
  w.observe([event('StatusReport')],slots,now);
  assert.equal(w.read(slots,now-1),undefined);
  w.observe([event('Reply')],slots,now);
  w.clear();assert.equal(w.read(slots,now),undefined);
});

test('capture drops arbitrary text, malformed endpoints, stale, future and oversized transfer batches',()=>{
  for(const invalid of [{to:8},{from:1},{from:-1},{to:1.5},{at:now+1},{at:now-TRANSFER_MS},{at:NaN},
    {kind:'PRIVATE'},{messageId:'PRIVATE'},{from:'0'}]){
    assert.equal(safeLiveTransfers([{...plane,...invalid}],3,now),undefined);
  }
  assert.equal(safeLiveTransfers(Array(7).fill(plane),3,now),undefined);
});

test('courier uses current actor positions and original time, with no restart or movement in reduced mode',()=>{
  const actors=[{botId:slots[0],footX:120,footY:200,isWorker:false},{botId:slots[1],footX:360,footY:200,isWorker:false}];
  const first=sampleTransfer(plane,slots,actors,now+1000,false);
  assert.deepEqual(first?.from,[120,156]);assert.equal(first?.elapsed,1000/TRANSFER_MS);
  actors[1].footX=480;
  const second=sampleTransfer(plane,slots,actors,now+3000,false);
  assert.deepEqual(second?.to,[480,156]);assert.equal(second?.elapsed,3000/TRANSFER_MS);
  assert.deepEqual(sampleTransfer(plane,slots,actors,now,true),sampleTransfer(plane,slots,actors,now+3900,true));
  assert.equal(sampleTransfer(plane,slots,actors.slice(1),now,false),null);
  assert.equal(sampleTransfer(plane,slots,actors,now+TRANSFER_MS,false),null);
});

test('real worker handoff to another visible Bot maps its parent, never its private dispatch identity',()=>{
 const p=new LiveTransferWindow();
 p.observe([event('Handoff',{kind:'Worker',dispatchId:'PRIVATE_CHILD',parentBotId:slots[0],label:'PRIVATE'},bot(1))],slots,now);
 assert.deepEqual(p.read(slots,now),[plane]);assert.doesNotMatch(JSON.stringify(p.read(slots,now)),/PRIVATE/);
 assert.ok(p.read(slots,now+6500)?.length,'long enough for a delayed independent capture frame');
});
