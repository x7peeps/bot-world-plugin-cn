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

test('explicit persistent public guest permission is scoped to the trusted source and selected office across a restart',async()=>{
 const {DefaultPublicGuestDisplay}=await import('./default-public-guests.ts');
 const {readCaptureOfficeLayout}=await import('../shared/capture-office-layout.ts');
 let record:unknown=null;
 const storage={get:async()=>structuredClone(record),set:async(_k:string,v:unknown)=>{record=structuredClone(v)}} as Pick<OrcaWorkerApi['storage'],'get'|'set'>;
 const settings={localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu',publicRoomGuestDisplayEnabled:true};
 const base=readCaptureOfficeLayout({schema:1,theme:'startup_office',atmosphere:'night',weather:'clear',tokenPoint:null,versionBoardPlacement:null,movieBoardPlacements:null,photoLayout:null,officeFixtures:null,displayInventory:null})!;
 const moved=readCaptureOfficeLayout({...base,weather:'snow'})!,different=readCaptureOfficeLayout({...base,theme:'cozy_cafe'})!;
 const a=new DefaultPublicGuestDisplay(storage);await a.configure({...settings,publicRoomGuestDisplayEnabled:false});await a.load();
 assert.equal(await a.ensure(base,()=>true),false);assert.equal(record,null);
 await a.configure(settings);assert.equal(await a.ensure(base,()=>false),false);assert.equal(await a.ensure(base,()=>true),true);
 assert.equal(a.active(base),true);assert.equal(a.active(different),false);
 assert.equal(await a.ensure(different,()=>true),false,'must not transfer consent by selecting different office');
 assert.equal(await a.move(base,moved,()=>true),true,'trusted prior owner layout edit updates exact scope');
 assert.equal(a.active(base),false);assert.equal(a.active(moved),true);
 const b=new DefaultPublicGuestDisplay(storage);await b.configure(settings);await b.load();
 assert.equal(b.active(moved),true,'same saved selection restores without another click');
 assert.equal(await b.pause(moved),true);assert.equal(b.active(moved),false);assert.equal(b.paused(moved),true);assert.equal(await b.ensure(moved,()=>true),false,'hide does not auto-reopen');
 const c=new DefaultPublicGuestDisplay(storage);await c.configure(settings);await c.load();assert.equal(c.active(moved),false);assert.equal(c.paused(moved),true);
 assert.equal(await c.allowSelected(moved,()=>true),true);
 await c.configure({...settings,localRoomReactionsUrl:'http://127.0.0.1:29848/danmu'});
 assert.equal(c.active(moved),false);assert.equal(await c.ensure(moved,()=>true),false,'different provider cannot inherit public guest scope');
 await c.configure({...settings,publicRoomGuestDisplayEnabled:false});assert.equal(record,null);assert.equal(c.active(moved),false);
});
