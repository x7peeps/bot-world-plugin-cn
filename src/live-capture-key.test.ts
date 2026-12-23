import {assert,test} from 'orca/testing';
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from './live-output-server.ts';
import {CaptureKeyStore,CAPTURE_KEY_SECRET,CAPTURE_INTENT_MARKER,importedCaptureKey} from './live-capture-key.ts';

const keyPattern=/^[a-f0-9]{48}$/;
function fixture(){
 let value:string|null=null,marker:unknown=null,failMarker=false,protection='os-keyring',failGet=false,failSet=false,wrongRead=false,reads=0,writes=0;
 const host={
   grantedCapabilities:['secrets:own'],host:{has:()=>true,call:async()=>({status:protection})},
   secrets:{get:async(k:string)=>{assert.equal(k,CAPTURE_KEY_SECRET);reads++;if(failGet)throw Error('test');return wrongRead?'bad':value;},
     set:async(k:string,v:string)=>{assert.equal(k,CAPTURE_KEY_SECRET);assert.match(JSON.parse(v).key,keyPattern);writes++;if(failSet)throw Error('test');value=v;}},
   storage:{get:async(k:string)=>{assert.equal(k,CAPTURE_INTENT_MARKER);return structuredClone(marker);},
     set:async(k:string,v:unknown)=>{assert.equal(k,CAPTURE_INTENT_MARKER);if(failMarker)throw Error('test marker');marker=structuredClone(v);}}
 };
 return {host,configure(o:{value?:string|null;protection?:string;failGet?:boolean;failSet?:boolean;wrongRead?:boolean;failMarker?:boolean}){
   if('value' in o)value=o.value!;if(o.protection!==undefined)protection=o.protection;if(o.failGet!==undefined)failGet=o.failGet;
   if(o.failSet!==undefined)failSet=o.failSet;if(o.wrongRead!==undefined)wrongRead=o.wrongRead;if(o.failMarker!==undefined)failMarker=o.failMarker;
 },counts:()=>[reads,writes]};
}
test('trusted capture link key persists in the same plugin keyring across store instances and rotates only on explicit reset',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 assert.deepEqual(f.counts(),[0,0]);
 const first=await store.loadOrCreate(true);assert.match(first??'',keyPattern);
 assert.equal(await new CaptureKeyStore(f.host as never).loadOrCreate(),first);
 assert.deepEqual(f.counts(),[3,1]);
 const next=await store.rotate();assert.match(next??'',keyPattern);assert.notEqual(next,first);
 assert.equal(await new CaptureKeyStore(f.host as never).loadOrCreate(),next);
});
test('keyring absence, corruption, read or write errors and false persistence all fail closed',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 f.configure({protection:'unavailable'});assert.equal(await store.loadOrCreate(true),null);assert.equal(await store.rotate(),null);assert.deepEqual(f.counts(),[0,0]);
 f.configure({protection:'os-keyring',failGet:true});assert.equal(await store.loadOrCreate(true),null);
 f.configure({failGet:false,failSet:true});assert.equal(await store.loadOrCreate(true),null);assert.equal(await store.rotate(),null);
 f.configure({failSet:false,value:'corrupt'});const before=f.counts()[1];assert.equal(await store.loadOrCreate(true),null);assert.equal(f.counts()[1],before);
 assert.match(await store.rotate()??'',keyPattern);
 f.configure({wrongRead:true});assert.equal(await store.rotate(),null);
 f.host.grantedCapabilities=[];const old=f.counts();assert.equal(await store.loadOrCreate(true),null);assert.equal(await store.rotate(),null);assert.deepEqual(f.counts(),old);
});

test('run intent restores only with matching protected and ordinary records; stop and corruption do not restore',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 assert.equal(await store.readResume(),null);assert.equal(await store.canImport(),true);
 const key=await store.loadOrCreate(true);assert.ok(key);assert.equal(await store.readResume(),null);
 assert.equal(await store.rememberRunning(key!,true),true);
 assert.deepEqual(await new CaptureKeyStore(f.host as never).readResume(),{key,rehearsal:true});
 f.configure({failSet:true});assert.equal(await store.rememberStopped(),true); // marker still blocks old secure running record
 f.configure({failSet:false});assert.equal(await new CaptureKeyStore(f.host as never).readResume(),null);
 assert.equal(await store.rememberRunning(key!,false),true);
 f.configure({failMarker:true});assert.equal(await store.rememberStopped(),true); // protected stop still blocks marker
 f.configure({failMarker:false});assert.equal(await new CaptureKeyStore(f.host as never).readResume(),null);
 assert.equal(await store.rememberRunning(key!,false),true);
 assert.notEqual(await store.rotate(),key);assert.equal(await store.readResume(),null);
 assert.equal(await store.canImport(),false);assert.equal(await store.importOnce(key!),false);
});
test('first migration accepts only an explicit valid old local URL, never broadens capture auth',async()=>{
 const old='ab'.repeat(24),url='http://127.0.0.1:18767/capture/#key='+old;
 assert.equal(importedCaptureKey(url),old);
 assert.equal(importedCaptureKey(url.replace('/#','/?w=1280&h=720#')),old);
 for(const bad of [url.replace('127.0.0.1','localhost'),url.replace('127.0.0.1','127.1'),url.replace('18767','1234'),url.replace('#key=','#other='),url+'&extra=x',url.replace('/capture/','/other/'),url.replace('/#','/?w=123&h=456#')])
  assert.equal(importedCaptureKey(bad),null);
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 assert.equal(await store.importOnce(old),true);assert.equal(await store.loadOrCreate(),old);
 assert.equal(await store.rememberRunning(old,false),true);
 assert.deepEqual(await new CaptureKeyStore(f.host as never).readResume(),{key:old,rehearsal:false});
 assert.equal(await store.importOnce('cd'.repeat(24)),false);
});

test('when both persistence systems fail, do not claim that Stop was saved',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 const key=await store.loadOrCreate(true);assert.ok(key);assert.equal(await store.rememberRunning(key!,false),true);
 f.configure({failMarker:true,failSet:true});
 assert.equal(await store.rememberStopped(),false);
 f.configure({failMarker:false,failSet:false});
 // Neither store could save the stop; retrying explicitly after repair must
 // block the remaining old record. The UI is required to warn until then.
 assert.equal(await store.rememberStopped(),true);assert.equal(await new CaptureKeyStore(f.host as never).readResume(),null);
});

test('fresh status checks, startup restore, stale Start and Stop requests never consume the old-link migration choice',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 const writes=f.counts()[1];
 assert.equal(await store.readResume(),null);assert.equal(await store.canImport(),true);
 assert.equal(await store.loadOrCreate(),null,'legacy caller has not confirmed creating a new capability');
 assert.equal(await store.rememberStopped(),true);
 assert.equal(await store.rotate(),null,'cold reset does not consume migration');
 assert.equal(await store.canImport(),true);assert.equal(f.counts()[1],writes);
 const old='cd'.repeat(24);
 assert.equal(await store.importOnce(old),true);assert.equal(await store.loadOrCreate(),old);
 assert.equal(await store.rememberRunning(old,false),true);
 assert.deepEqual(await new CaptureKeyStore(f.host as never).readResume(),{key:old,rehearsal:false});
});

test('existing protected capture never rotates on repeated resumes, normal stop/start, permissions changes or partial storage faults',async()=>{
 const f=fixture(),start=new CaptureKeyStore(f.host as never),key=await start.loadOrCreate(true);
 assert.ok(key);assert.equal(await start.rememberRunning(key!,false),true);
 for(let i=0;i<5;i++){
  const restarted=new CaptureKeyStore(f.host as never);
  assert.deepEqual(await restarted.readResume(),{key,rehearsal:false});
  assert.equal(await restarted.loadOrCreate(),key);
  assert.equal(await restarted.loadOrCreate(true),key);
  assert.equal(await restarted.canImport(),false);
 }
 f.host.grantedCapabilities=[];const denied=new CaptureKeyStore(f.host as never);
 assert.equal(await denied.readResume(),null);assert.equal(await denied.loadOrCreate(true),null);
 f.host.grantedCapabilities=['secrets:own'];f.configure({failGet:true});
 assert.equal(await denied.loadOrCreate(true),null);
 f.configure({failGet:false,protection:'unavailable'});
 assert.equal(await denied.readResume(),null);assert.equal(await denied.loadOrCreate(true),null);
 f.configure({protection:'os-keyring'});
 assert.deepEqual(await new CaptureKeyStore(f.host as never).readResume(),{key,rehearsal:false});
 f.configure({failSet:true});assert.equal(await denied.rememberStopped(),true);
 f.configure({failSet:false});assert.equal(await denied.readResume(),null);assert.equal(await denied.loadOrCreate(),key);
 assert.equal(await denied.rememberRunning(key!,false),true);assert.equal(await denied.importOnce('ef'.repeat(24)),false);
 assert.deepEqual(await new CaptureKeyStore(f.host as never).readResume(),{key,rehearsal:false});
 assert.notEqual(await denied.rotate(),key);assert.equal(await denied.readResume(),null);
});

test('real isolated HTTP service restores a persisted key after replacement and reuses it after an explicit stopped restart',async()=>{
 const fixtureHost=fixture(),root=fileURLToPath(new URL('../',import.meta.url));const readScene=()=>({locale:'en',scene:{connected:false}});
 const firstStore=new CaptureKeyStore(fixtureHost.host as never),firstServer=new LiveOutputServer(root,readScene,{port:0,keyStore:firstStore});
 let replacement:LiveOutputServer|null=null,afterStop:LiveOutputServer|null=null;
 try{
  const first=await firstServer.start({owner:'test',rehearsal:false,createNew:true});assert.equal(first.phase,'ready');assert.ok(first.url);
  const u=new URL(first.url!),key=new URLSearchParams(u.hash.slice(1)).get('key')!;const headers={Authorization:'Bearer '+key};
  assert.equal((await fetch(u.origin+'/capture-state',{headers})).status,200);assert.equal(await firstStore.canImport(),false);
  assert.equal(await firstServer.verifyPersistedLink(),true);
  fixtureHost.configure({protection:'unavailable'});assert.equal(await firstServer.verifyPersistedLink(),false);
  fixtureHost.configure({protection:'os-keyring'});assert.equal(await firstServer.verifyPersistedLink(),true);
  firstServer.dispose();
  const newStore=new CaptureKeyStore(fixtureHost.host as never),plan=await newStore.readResume();
  assert.deepEqual(plan,{key,rehearsal:false});
  replacement=new LiveOutputServer(root,readScene,{port:Number(u.port),keyStore:newStore});
  assert.equal((await replacement.restore(plan!)).phase,'ready');
  assert.equal(replacement.currentOwnerLink(),first.url);assert.equal(await replacement.verifyPersistedLink(),true);assert.equal((await fetch(u.origin+'/capture-state',{headers})).status,200);
  assert.equal((await replacement.stop()).phase,'stopped');assert.equal(await newStore.readResume(),null);
  assert.equal((await fetch(u.origin+'/capture-state',{headers})).status,410);
  replacement.dispose();
  const stoppedStore=new CaptureKeyStore(fixtureHost.host as never);
  assert.equal(await stoppedStore.readResume(),null);
  afterStop=new LiveOutputServer(root,readScene,{port:Number(u.port),keyStore:stoppedStore});
  const again=await afterStop.start({owner:'test2',rehearsal:false});assert.equal(again.url,first.url);
  assert.equal((await fetch(u.origin+'/capture-state',{headers})).status,200);
 }finally{firstServer.dispose();replacement?.dispose();afterStop?.dispose();}
});
