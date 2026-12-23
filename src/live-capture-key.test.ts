import {assert,test} from 'orca/testing';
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
 const first=await store.loadOrCreate();assert.match(first??'',keyPattern);
 assert.equal(await new CaptureKeyStore(f.host as never).loadOrCreate(),first);
 assert.deepEqual(f.counts(),[3,1]);
 const next=await store.rotate();assert.match(next??'',keyPattern);assert.notEqual(next,first);
 assert.equal(await new CaptureKeyStore(f.host as never).loadOrCreate(),next);
});
test('keyring absence, corruption, read or write errors and false persistence all fail closed',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 f.configure({protection:'unavailable'});assert.equal(await store.loadOrCreate(),null);assert.equal(await store.rotate(),null);assert.deepEqual(f.counts(),[0,0]);
 f.configure({protection:'os-keyring',failGet:true});assert.equal(await store.loadOrCreate(),null);
 f.configure({failGet:false,failSet:true});assert.equal(await store.loadOrCreate(),null);assert.equal(await store.rotate(),null);
 f.configure({failSet:false,value:'corrupt'});const before=f.counts()[1];assert.equal(await store.loadOrCreate(),null);assert.equal(f.counts()[1],before);
 assert.match(await store.rotate()??'',keyPattern);
 f.configure({wrongRead:true});assert.equal(await store.rotate(),null);
 f.host.grantedCapabilities=[];const old=f.counts();assert.equal(await store.loadOrCreate(),null);assert.equal(await store.rotate(),null);assert.deepEqual(f.counts(),old);
});

test('run intent restores only with matching protected and ordinary records; stop and corruption do not restore',async()=>{
 const f=fixture(),store=new CaptureKeyStore(f.host as never);
 assert.equal(await store.readResume(),null);assert.equal(await store.canImport(),true);
 const key=await store.loadOrCreate();assert.ok(key);assert.equal(await store.readResume(),null);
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
 const key=await store.loadOrCreate();assert.ok(key);assert.equal(await store.rememberRunning(key!,false),true);
 f.configure({failMarker:true,failSet:true});
 assert.equal(await store.rememberStopped(),false);
 f.configure({failMarker:false,failSet:false});
 // Neither store could save the stop; retrying explicitly after repair must
 // block the remaining old record. The UI is required to warn until then.
 assert.equal(await store.rememberStopped(),true);assert.equal(await new CaptureKeyStore(f.host as never).readResume(),null);
});
