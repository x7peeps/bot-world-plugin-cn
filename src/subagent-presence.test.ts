import {assert,test} from 'orca/testing';
import {applyBotList,applyWorktreePs,applyWorkerList,reconcileWorkerRoster} from './normalize.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {MotionDirector} from '../shared/motion.ts';
import {liveSceneSnapshot,projectOfficeForLive,safeOfficeScene} from '../shared/live-office-model.ts';
import {createEmptySnapshot,workerStagePresence,type WorkerState} from './types.ts';

const now=Date.UTC(2026,11,23,4,15);
const theme=getThemeConfig('startup_office');
const prefs={theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{}} as const;
function world(){
 const s=createEmptySnapshot();s.runtime.connected=true;s.capturedAt=now;
 applyBotList(s,{ok:true,result:{bots:[{id:'fixture-owner',name:'PARENT_PRIVATE'},{id:'fixture-other',name:'OTHER_PRIVATE'}]}});
 return s;
}
const child=(state:string,extras={})=>({address:'orca_session_id:child-fixture-private',orcaSessionId:'child-fixture-private',
 parentPaneKey:'orca_session_id:parent-private',activity:{childOf:'orca_session_id:parent-private',title:'PRIVATE_CHILD_BODY'},
 displayName:'PRIVATE_CHILD_NAME',state,updatedAt:now,...extras});
function ps(...agents:unknown[]){
 return {ok:true,result:{worktrees:[
  {worktreeId:'home-fixture',bot:'PARENT_PRIVATE',botHome:true,agents:[{address:'orca_session_id:parent-private',orcaSessionId:'parent-private',state:'working'}]},
  {worktreeId:'elsewhere-fixture',bot:'OTHER_PRIVATE',botHome:false,agents}
 ]}};
}
function roster(workers:unknown[]=[]){return {ok:true,result:{workers}};}
const work=(id:string,activity='working',verdict='live')=>({dispatchId:id,runId:'fixture-run-'+id,workerState:'ready',dispatchStatus:'dispatched',
 terminalState:'active',projection:{stage:{activity},liveness:{verdict,observedAt:now}}});
function paint(s:ReturnType<typeof world>){
 const m=new MotionDirector();
 m.syncLayout(s,theme);m.studioAssistants.sync(s,m.layout,true);
 return m;
}
test('explicit native Orca child sessions join the right Bot even without a worker-list row; history and primary terminal sessions do not',()=>{
 const s=world();
 applyWorktreePs(s,ps(child('working'),child('done',{orcaSessionId:'history',address:'orca_session_id:history'}),
  {state:'working',updatedAt:now,address:'term_just_primary'}),now);
 const workers=Object.values(s.workers);
 assert.equal(workers.length,1);
 assert.equal(workers[0].parentBotId,'fixture-owner');
 assert.equal(s.bots['fixture-owner'].activeWorkerCount,1);
 assert.equal(s.bots['fixture-other'].activeWorkerCount,0);
 const id=workers[0].dispatchId;
 assert.equal(paint(s).studioAssistants.actors()[0]?.phase,'working');
 reconcileWorkerRoster(s,[roster()],true,now+1000);
 assert.ok(s.workers[id], 'a complete worker-list does not erase a separate native child');
 applyWorktreePs(s,ps(child('done')),now+2000);
 assert.equal(Object.values(s.workers).filter(w=>workerStagePresence(w,now+2000)).length,0);
 assert.equal(s.bots['fixture-owner'].activeWorkerCount,0);
});

test('current anonymous assistants project to capture with stable aliases but never raw worker identity or task details',()=>{
 const s=world();
 applyWorkerList(s,roster([work('PRIVATE_DISPATCH'),work('PRIVATE_FINISHED','done'),{...work('PRIVATE_STALE','waiting','unverifiable'),projection:{stage:{activity:'waiting'},liveness:{verdict:'unverifiable',observedAt:now-3_600_000}}}]));
 const w=s.workers.PRIVATE_DISPATCH!;
 w.parentBotId='fixture-owner';w.taskTitle='PRIVATE_TITLE';w.provider='PRIVATE_PROVIDER';
 const scene=projectOfficeForLive(s,prefs,undefined,now);
 const reconstructed=liveSceneSnapshot(scene).snapshot;
 assert.equal(Object.keys(reconstructed.workers).length,1);
 assert.equal(reconstructed.bots['live-1'].activeWorkerCount,1);
 assert.equal(paint(reconstructed).studioAssistants.actors()[0]?.phase,'working');
 assert.doesNotMatch(JSON.stringify(scene),/PRIVATE_|fixture-owner|fixture-run|terminalHandle/);
 assert.equal(Object.keys(liveSceneSnapshot(safeOfficeScene({...scene,connected:false})).snapshot.workers).length,0);
});

test('unlinked but genuinely live workers wait with separate board-side spots, never at the threshold; a finished helper exits',async()=>{
 const {petalFloorSegmentClear}=await import('../shared/map-navigation.ts');
 const s=world();
 applyWorkerList(s,roster([work('open-A'),work('open-B'),work('open-C'),work('done','done'),work('weak','waiting','unverifiable')]));
 const m=paint(s);
 const crew=m.studioAssistants.actors();
 assert.equal(crew.length,2);
 assert.ok(crew.every(a=>a.parentBotId===''&&a.x<260&&a.y>202&&a.y<225&&petalFloorSegmentClear([a.x,a.y],[a.x,a.y])));
 assert.notDeepEqual([crew[0].x,crew[0].y],[crew[1].x,crew[1].y]);
 const first=crew[0].id;
 applyWorkerList(s,roster([work(first,'done')]));
 m.syncLayout(s,theme);m.studioAssistants.sync(s,m.layout,true);
 assert.ok(m.studioAssistants.actors().some(a=>a.id===first&&a.phase==='leaving'));
 for(let i=0;i<240;i++)m.step(.25,s,theme);
 assert.ok(!m.studioAssistants.actors().some(a=>a.id===first));
});
test('capture transport drops stale assistants, bounds families, and does not shift identity when another helper exits',async()=>{
 const {AnonymousOfficeHelpers}=await import('../shared/live-office-helpers.ts');
 const {idleOfflineScene,safeCaptureState}=await import('../shared/live-output-state.ts');
 const s=world(),aliases=new AnonymousOfficeHelpers();
 applyWorkerList(s,roster([work('A'),work('B'),work('C'),work('D')]));
 for(const id of ['A','B','C'])s.workers[id].parentBotId='fixture-owner';
 let a=projectOfficeForLive(s,prefs,aliases,now);
 assert.equal(a.helpers?.filter(h=>h.parent===0).length,2);
 assert.equal(a.helpers?.filter(h=>h.parent===null).length,1);
 const [,second]=a.helpers!.filter(h=>h.parent===0);
 // Only the second active assistant remains; its appearance must not be
 // interpreted as a new private identity or as a move from the first chair.
 delete s.workers.A;delete s.workers.C;
 const b=projectOfficeForLive(s,prefs,aliases,now);
 assert.equal(b.helpers?.find(h=>h.parent===0)?.visual,second.visual);
 assert.equal(idleOfflineScene(a).helpers,undefined);
 a=safeCaptureState({scene:{...a,helpers:[{visual:12,parent:0,phase:'working',origin:'DONOTEXPORT'},
   {visual:12,parent:0,phase:'working'},{visual:18,parent:999,phase:'waiting'}]}},now).scene;
 assert.deepEqual(a.helpers,[{visual:12,parent:0,phase:'working'}]);
 assert.doesNotMatch(JSON.stringify(a),/DONOTEXPORT/);
});
test('native worktree evidence cannot duplicate a terminal worker or revive a completed dispatch',()=>{
 const s=world();
 const raw={...work('supervised','done'),agentTerminalHandle:'orca_session_id:child-fixture-private'};
 const rosterHandles=reconcileWorkerRoster(s,[roster([raw])],true,now);
 applyWorktreePs(s,ps(child('working')),now,rosterHandles);
 assert.equal(Object.values(s.workers).filter(w=>workerStagePresence(w,now)).length,0);
 applyWorkerList(s,roster([work('supervised')]));
 s.workers.supervised.terminalHandle='orca_session_id:child-fixture-private';
 s.workers.supervised.parentBotId='fixture-owner';
 applyWorktreePs(s,ps(child('working')),now);
 assert.equal(Object.values(s.workers).filter(w=>workerStagePresence(w,now)).length,1);
});

test('an undated native child does not revive on repeated snapshots after its lease; fresh observed work may return',()=>{
 const s=world();
 applyWorktreePs(s,ps(child('working',{updatedAt:undefined})),now);
 const id=Object.keys(s.workers)[0];
 assert.equal(s.workers[id].stageUnverifiedSince,now);
 for(const elapsed of [3_600_000,3_602_000,3_604_000]){
  applyWorktreePs(s,ps(child('working',{updatedAt:undefined})),now+elapsed);
  assert.equal(s.workers[id].stageExpired,true);
  assert.equal(s.bots['fixture-owner'].activeWorkerCount,0);
 }
 applyWorktreePs(s,ps(child('working',{updatedAt:now+3_606_000})),now+3_606_000);
 assert.equal(s.bots['fixture-owner'].activeWorkerCount,1);
});

test('live projected child provider is a closed recognizable badge, and live unlisted parent still has a board-side helper',()=>{
 const s=world();
 applyWorkerList(s,roster([work('PRIVATE_DOT'),work('PRIVATE_CLAUDE'),work('PRIVATE_OTHER')]));
 s.workers.PRIVATE_DOT.provider='dot';s.workers.PRIVATE_DOT.parentBotId='fixture-owner';
 s.workers.PRIVATE_CLAUDE.provider='anthropic';s.workers.PRIVATE_CLAUDE.model='claude-sonnet-4';s.workers.PRIVATE_CLAUDE.parentBotId='unlisted-parent';
 s.workers.PRIVATE_OTHER.provider='SECRET_PRIVATE';s.workers.PRIVATE_OTHER.parentBotId='fixture-other';
 const scene=projectOfficeForLive(s,prefs,undefined,now);
 assert.ok(scene.helpers?.some(h=>h.kind==='dot'&&h.parent===0));
 assert.ok(scene.helpers?.some(h=>h.kind==='claude'&&h.parent===null));
 assert.doesNotMatch(JSON.stringify(scene),/PRIVATE_|SECRET|unlisted-parent|claude-sonnet/);
 const projected=liveSceneSnapshot(scene).snapshot;
 assert.ok(Object.values(projected.workers).some(w=>w.provider==='dot'));
 assert.ok(Object.values(projected.workers).some(w=>w.provider==='claude'));
 assert.doesNotMatch(JSON.stringify(safeOfficeScene({...scene,helpers:[{visual:9,parent:0,phase:'working',kind:'SECRET'}]},now)),/SECRET/);
});
