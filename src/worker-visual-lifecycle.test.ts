import {assert,test} from 'orca/testing';
import {applyWorkerList,reconcileWorkerRoster} from './normalize.ts';
import {diffSnapshots} from './events.ts';
import {createEmptySnapshot,isWorkerActive,isWorkerVisibleOnStage,workerStagePresence} from './types.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
const now=Date.UTC(2026,11,22);
const raw=(dispatchId:string,activity='working',extras:Record<string,unknown>={})=>({dispatchId,workerState:'ready',dispatchStatus:'dispatched',terminalState:'active',runId:'run-'+dispatchId,
  projection:{liveness:{verdict:'live',observedAt:now},stage:{activity}},...extras});
const page=(workers:object[],paging:object={hasMore:false})=>({ok:true,result:{workers,page:paging}});
test('historical cold rows and conflicting active terminals are not cached, counted or announced as workers',()=>{
  const s=createEmptySnapshot();
  applyWorkerList(s,page([...Array.from({length:175},(_,n)=>raw('h-'+n,'done',
    {workerState:'succeeded',dispatchStatus:'completed',terminalState:'released'})),raw('contradiction','done'),raw('work')]));
  assert.deepEqual(Object.keys(s.workers),['work']);
  for(const phase of ['finished','closed','exited','failed','done','release_unknown']){
    const base=s.workers.work;
    for(const bad of [{activity:phase},{terminalState:phase},{workerState:phase},{dispatchStatus:phase}]){
      assert.equal(isWorkerVisibleOnStage({...base,...bad}),false,JSON.stringify(bad));
      assert.equal(isWorkerActive({...base,...bad}),false);
    }
  }
});
test('reliable ongoing state wins over stale last activity, but abandoned unverifiable records expire',()=>{
 const s=createEmptySnapshot();applyWorkerList(s,page([raw('work')]));
 const live={...s.workers.work,updatedAt:now-20*3_600_000};
 assert.equal(workerStagePresence(live,now),'working');
 assert.equal(workerStagePresence({...live,activity:'waiting'},now),'waiting');
 assert.equal(workerStagePresence({...live,liveness:'Unverifiable'},now),null);
 assert.equal(workerStagePresence({...live,workerState:'new_unknown',dispatchStatus:'past_unknown'},now),null);
});
test('completed pagination reconciles absent workers and only carries a known terminal transition for one diff',()=>{
  const s=createEmptySnapshot();
  reconcileWorkerRoster(s,[page([raw('missing'),raw('changing')])],true,now);
  const before=structuredClone(s);
  reconcileWorkerRoster(s,[page([raw('changing','done'),raw('valid')])],false,now+2000);
  assert.ok(s.workers.missing);
  assert.equal(isWorkerVisibleOnStage(s.workers.changing),false);
  assert.ok(diffSnapshots(before,s,false,'en').some(e=>e.kind==='WorkerDone'&&e.dispatchId==='changing'));
  reconcileWorkerRoster(s,[page([raw('valid')],{hasMore:true,nextCursor:'2'}),page([raw('new')])],true,now+4000);
  assert.deepEqual(Object.keys(s.workers).sort(),['new','valid']);
});
test('capture projects safe coworkers and anonymous helpers, never history IDs or raw task content',()=>{
  const s=createEmptySnapshot();s.runtime.connected=true;
  applyWorkerList(s,page([raw('fixture-private-id')]));
  s.workers['fixture-private-id'].taskTitle='fixture-private-task';
  const o=projectOfficeForLive(s,{theme:'startup_office',atmosphere:'night',weather:'rain',appearances:{}});
  assert.deepEqual(o.coworkers,[]);
  assert.deepEqual(o.helpers,[{visual:1,parent:null,phase:'working'}]);
  assert.ok(!JSON.stringify(o).includes('fixture-private'));
});

test('unknown last activity gets a stable one-hour lease; renewed live evidence restores current observation',()=>{
  const s=createEmptySnapshot(); const weak=raw('unverified','waiting',{projection:{liveness:{verdict:'unverifiable'},stage:{activity:'waiting'}}});
  reconcileWorkerRoster(s,[page([weak])],true,now);
  assert.equal(s.workers.unverified.stageUnverifiedSince,now);
  reconcileWorkerRoster(s,[page([weak])],true,now+3_599_999);
  assert.equal(isWorkerVisibleOnStage(s.workers.unverified),true);
  for(const elapsed of [3_600_000,3_602_000,3_604_000]){
    reconcileWorkerRoster(s,[page([weak])],true,now+elapsed);
    assert.equal(isWorkerVisibleOnStage(s.workers.unverified),false);
  }
  reconcileWorkerRoster(s,[page([raw('unverified','waiting')])],true,now+3_606_000);
  assert.equal(isWorkerVisibleOnStage(s.workers.unverified),true);
});
test('known live rows produce accurate failed / exited / released lifecycle edges without cold ghosts',()=>{
  for(const [kind,record] of [
    ['WorkerFailed',raw('one','failed')],['WorkerReleased',raw('one','unknown',{terminalState:'released'})],
    ['WorkerExited',raw('one','unknown',{projection:{liveness:{verdict:'exited'},stage:{activity:'unknown'}}})],
  ] as const){
    const prev=createEmptySnapshot();reconcileWorkerRoster(prev,[page([raw('one')])],true,now);
    const next=structuredClone(prev);reconcileWorkerRoster(next,[page([record,raw('never-active','failed')])],true,now+2000);
    assert.ok(diffSnapshots(prev,next,false,'en').some(e=>e.kind===kind&&'dispatchId' in e&&e.dispatchId==='one'));
    assert.deepEqual(Object.keys(next.workers),['one']);
    const final=structuredClone(next);reconcileWorkerRoster(final,[page([record])],true,now+4000);
    assert.equal(Object.keys(final.workers).length,0);
    assert.ok(!diffSnapshots(next,final,false,'en').some(e=>e.kind===kind));
  }
});
