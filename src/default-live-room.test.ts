import {assert,test} from 'orca/testing';
import {DefaultLiveRoomConsent} from './default-live-room.ts';
import type {OrcaWorkerApi} from 'orca/worker';

test('a configured room is inert until live entry, a stop survives reload, and an ended room can resume',async()=>{
 let now=1770000800000,record:unknown=null;
 const storage={get:async()=>structuredClone(record),set:async(_k:string,v:unknown)=>{record=structuredClone(v)}} as Pick<OrcaWorkerApi['storage'],'get'|'set'>;
 const settings={localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'};
 const first=new DefaultLiveRoomConsent(storage,()=>now);await first.configure(settings);await first.load();
 assert.equal(first.granted,false);assert.equal(await first.allow(),true);assert.equal(first.granted,true);assert.equal(first.paused,false);assert.equal(await first.claimWelcome(),true);assert.equal(await first.claimWelcome(),false);
 assert.equal(await first.pause(),true);
 const second=new DefaultLiveRoomConsent(storage,()=>now);await second.configure(settings);await second.load();assert.equal(second.granted,true);assert.equal(second.paused,true);assert.equal(await second.claimWelcome(),false);
 assert.equal(await second.observeEnded(now-1),false);assert.equal(second.paused,true);
 now+=600;assert.equal(await second.observeEnded(now),true);assert.equal(second.paused,false);assert.equal(await second.claimWelcome(),true);
 await second.configure({...settings,localRoomReactionsEnabled:false});assert.equal(second.granted,false);
 await second.configure(settings);assert.equal(second.granted,false);
});

test('a pending explicit pause immediately blocks automatic recovery; a failed durable write does not regenerate a grant',async()=>{
 let record:unknown=null,finish:(ok:boolean)=>void=()=>{},block=false,now=1770000800000;
 const storage={get:async()=>structuredClone(record),set:async(_k:string,v:unknown)=>{
  if(block&&v!==null){const ok=await new Promise<boolean>(r=>{finish=r;});if(!ok)throw Error('storage failure');}
  record=structuredClone(v);
 }} as Pick<OrcaWorkerApi['storage'],'get'|'set'>;
 const c=new DefaultLiveRoomConsent(storage,()=>now);
 await c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'});await c.load();assert.equal(await c.allow(),true);
 block=true;const pending=c.pause();assert.equal(c.paused,true);await new Promise<void>(r=>setImmediate(r));finish(false);
 assert.equal(await pending,false);assert.equal(c.autoRecoveryAllowed,false);
});
