import {assert,test} from 'orca/testing';
import {AdvisorLiveController,type AdvisorRoomProof} from './advisor-live-controller.ts';
import {createEmptySnapshot,type BotState} from './types.ts';
import {ADVISOR_IDLE_GAP_MS} from '../shared/advisor-gesture-policy.ts';

const n=1810000000000;
function context(now=n,mode:'Idle'|'Working'='Idle'){
  const snapshot=createEmptySnapshot();
  snapshot.runtime.connected=snapshot.initialSyncComplete=true;snapshot.capturedAt=now;
  snapshot.botOrder=['private-id'];snapshot.bots['private-id']={id:'private-id',name:'PRIVATE_BOT_NAME',
    paused:false,status:mode==='Idle'?{kind:'Idle'}:{kind:'Working',tool:null},
    currentTaskTitle:null,currentTool:null,activeWorkerCount:0,needsYouCount:0} as BotState;
  const room:AdvisorRoomProof={arm:5,leaseUntil:now+5000,sampledAt:now,eventSeq:0,events:[]};
  return {now,owner:'private-window',capture:4,room,snapshot,visibleIds:snapshot.botOrder,occupied:false};
}

test('no invented advisor: requires a selected real coworker, real owner window and verified live room',()=>{
 const c=context(),a=new AdvisorLiveController();
 assert.equal(a.read(c),null);
 assert.equal(a.set(c,'not-in-roster'),false);
 assert.equal(a.set({...c,room:null},'private-id'),false);
 assert.equal(a.set({...c,owner:null},'private-id'),false);
 assert.equal(a.set(c,'private-id'),true);
 assert.equal(a.read(c),null);
 assert.equal(a.read(context(n+ADVISOR_IDLE_GAP_MS-1)),null);
 const v=a.read(context(n+ADVISOR_IDLE_GAP_MS));
 assert.equal(v?.motion,'look-board');
 assert.equal(v?.slot,0);
 assert.ok(!JSON.stringify(v).includes('private'));
});

test('advisor action stops on real work, occupied stage and a revoked room; neither catches up after a new grant',()=>{
 const c=context(),a=new AdvisorLiveController();
 assert.ok(a.set(c,'private-id'));
 const t=n+ADVISOR_IDLE_GAP_MS;
 assert.ok(a.read(context(t)));
 assert.equal(a.read(context(t+1,'Working')),null);
 assert.equal(a.read(context(t+2)),null);
 assert.equal(a.read({...context(t+3),occupied:true}),null);
 assert.equal(a.read({...context(t+4),room:null}),null);
 assert.equal(a.read(context(t+5)),null,'a restored old lease cannot resurrect assignment');
 const different=context(t+6);
 assert.ok(a.set(different,'private-id'));
 assert.equal(a.read({...context(t+7),capture:5}),null);
 assert.equal(a.read(context(t+8)),null,'a new capture cannot claim the earlier settings');
});

test('only new accepted effect kinds produce an event gesture and an old watermark is never replayed',()=>{
 const a=new AdvisorLiveController(),c=context();
 const msg={kind:'gift' as const,seq:1,occurredAt:n-500};
 assert.ok(a.set({...c,room:{...c.room,eventSeq:1,events:[msg]}},'private-id'));
 const next=context(n+500);
 assert.equal(a.read({...next,room:{...next.room,eventSeq:1,events:[msg]}}),null);
 const gift={kind:'gift' as const,seq:2,occurredAt:n+500};
 assert.equal(a.read({...next,room:{...next.room,eventSeq:2,events:[gift]}})?.motion,'thanks');
});

test('even a different real effect cannot push a second gesture into a 90-second cooldown',()=>{
 const a=new AdvisorLiveController();
 assert.ok(a.set(context(),'private-id'));
 const first=context(n+500),next=context(n+8000);
 assert.equal(a.read({...first,room:{...first.room,eventSeq:1,events:[{kind:'like',seq:1,occurredAt:first.now}]}})?.motion,'wave');
 assert.equal(a.read({...next,room:{...next.room,eventSeq:2,events:[{kind:'gift',seq:2,occurredAt:next.now}]}}),null);
 const after=context(n+91_000);
 assert.equal(a.read({...after,room:{...after.room,eventSeq:2,events:[]}}),null,'suppressed gift was consumed, not queued');
});
