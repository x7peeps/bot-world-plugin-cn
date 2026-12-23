import {assert,test} from 'orca/testing';
import {decodeTokenUsage,TokenUsageBridge,TOKEN_USAGE_PERIOD_MS,readTokenUsage} from './token-usage-bridge.ts';
import {safeUsageReadout,tokenBoardDisplay} from '../shared/token-board.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';
const local='http://127.0.0.1:29835/usage';
const now=Date.parse('2026-12-23T23:58:00+08:00');
const fixture={ok:true,date:'2026-12-23',today:{tokens:0,conversations:['PRIVATE']},
 total:{tokens:9876543210,costUsd:123.9,conversationIds:'PRIVATE'},last7d:{tokens:989},dataThrough:'2026-12-23',
 timezone:'Asia/Shanghai',source:'TokenTracker',updatedAt:new Date(now).toISOString(),reason:null};
const spin=()=>new Promise<void>(ok=>setImmediate(ok));
const json=(p:unknown)=>new Response(JSON.stringify(p),{headers:{'content-type':'application/json'}});
const valid={showTokenUsageBoard:true,tokenUsageBridgeEnabled:true,tokenUsageBridgeUrl:local};
test('genuine zero, optional USD, old coverage and local-day boundaries are checked without disclosing details',()=>{
 const aggregate=decodeTokenUsage(fixture,now);
 assert.deepEqual(aggregate,{today:0,total:9876543210,costUsd:123.9,asOf:now,date:'2026-12-23',through:'2026-12-23',timezone:'Asia/Shanghai'});
 assert.doesNotMatch(JSON.stringify(aggregate),/PRIVATE|conversations|last7d/);
 assert.equal(decodeTokenUsage({...fixture,today:{}},now),null);
 assert.equal(decodeTokenUsage({...fixture,ok:false},now),null);
 assert.equal(decodeTokenUsage({...fixture,timezone:'Bad/Zone'},now),null);
 assert.equal(decodeTokenUsage({...fixture,dataThrough:'2026-12-27'},now),null);
 assert.ok(decodeTokenUsage({...fixture,dataThrough:'2026-12-22'},now));
 assert.equal(decodeTokenUsage(fixture,now+121000),null);
 assert.equal(safeUsageReadout(aggregate,now+121000),null);
 const capture=safeCaptureState({scene:{theme:'startup_office',tokenBoard:{point:[649,730],readout:aggregate},private:'DO_NOT_PROJECT'}},now);
 assert.equal(capture.scene.tokenBoard?.readout?.today,0);
 assert.equal(tokenBoardDisplay({point:[649,730],readout:aggregate},now+121000)?.readout,undefined);
 assert.equal(safeCaptureState({scene:{theme:'cozy_cafe',tokenBoard:{point:[649,730],readout:aggregate}}},now).scene.tokenBoard,undefined);
});
test('disabled or unconfigured fetches are zero; enabled fetches are coalesced to 45 seconds and clear after outage',async()=>{
 let ms=now,calls=0,changes=0,payload:unknown=fixture;
 const m=new TokenUsageBridge(()=>changes++,async(url,init)=>{
  calls++;assert.equal(url,local);assert.equal(init.method,'GET');assert.equal(init.credentials,'omit');
  assert.equal(init.redirect,'error');assert.equal(new Headers(init.headers).has('X-Local-Token'),false);return json(payload);
 },()=>ms);
 for(const s of [null,{...valid,showTokenUsageBoard:false},{...valid,tokenUsageBridgeEnabled:false},
     {...valid,tokenUsageBridgeUrl:'file:///example/usage.json'},{...valid,tokenUsageBridgeUrl:'https://example.org/usage'}]){
  m.configure(s);assert.equal(m.snapshot(),null);await spin();
 }
 assert.equal(calls,0);
 m.configure(valid);assert.equal(m.snapshot(),null);m.snapshot();await spin();
 assert.equal(m.snapshot()?.today,0);assert.equal(calls,1);assert.equal(changes,1);
 ms+=TOKEN_USAGE_PERIOD_MS-1;m.snapshot();await spin();assert.equal(calls,1);
 ms+=2;payload={ok:false,reason:'tokentracker_unavailable'};m.snapshot();await spin();
 assert.equal(m.snapshot(),null);assert.equal(calls,2);
 m.dispose();ms+=200000;m.snapshot();await spin();assert.equal(calls,2);
});
test('the optional usage bridge rejects redirects, different local routes, external targets and oversized input',async()=>{
 const signal=new AbortController().signal;
 for(const url of ['http://127.0.0.1:29835/danmu','http://127.0.0.1:29835/usage?x=test','http://127.0.0.1:29835//usage','http://127.0.0.1:29835/%75sage','http://localhost:29835/usage','http://127.0.0.1:18767/usage']){
  assert.equal(await readTokenUsage(url,signal,async()=>{throw Error('must not request');}),null);
 }
 assert.equal(await readTokenUsage(local,signal,async()=>Response.redirect('https://example.org')),null);
 assert.equal(await readTokenUsage(local,signal,async()=>json({content:'x'.repeat(5000)})),null);
 assert.equal((await readTokenUsage(local,signal,async()=>json(fixture)) as typeof fixture).source,'TokenTracker');
});

test('optional rank is a current, explicit all-time number; only the number reaches authenticated capture',()=>{
 const rank=(x:Record<string,unknown>={})=>({...fixture,rank:781,rankPeriod:'total',rankAsOf:new Date(now-24*60*60_000).toISOString(),rankStale:false,...x});
 const validRank=decodeTokenUsage(rank({rankName:'PRIVATE_RANKER',rankUrl:'PRIVATE_URL',top:['PRIVATE_TOP']}),now);
 assert.equal(validRank?.rank,781);
 assert.equal(validRank?.rankAsOf,now-24*60*60_000);
 assert.equal(validRank?.rankFetchedAt,undefined,'the official cache needs no fifth field');
 assert.equal(validRank?.rankStale,false);
 assert.equal(decodeTokenUsage(rank({rankAsOf:'2026-12-23'}),now)?.rankAsOf,Date.parse('2026-12-23T00:00:00Z'));
 assert.equal(decodeTokenUsage(rank({rankFetchedAt:new Date(now-15*60_000).toISOString()}),now)?.rank,781);
 assert.equal(decodeTokenUsage(rank({updatedAt:new Date(now-10*60_000).toISOString()}),now)?.rank,undefined);
 assert.equal(decodeTokenUsage(rank({rankPeriod:'all_time'}),now)?.rankPeriod,'total');
 assert.equal(decodeTokenUsage(rank({rankPeriod:'all-time'}),now)?.rankPeriod,'total');
 for(const invalid of [{rank:null},{rank:0},{rank:-1},{rank:2.5},{rank:'781'},{rank:1e7},
  {rankPeriod:'today'},{rankPeriod:'all'},{rankAsOf:undefined},{rankAsOf:now},
  {rankAsOf:new Date(now-48*60*60_000).toISOString()},{rankAsOf:new Date(now+1).toISOString()},
  {rankFetchedAt:new Date(now-25*60_000).toISOString()},{rankFetchedAt:'2026-12-23'},{rankStale:true},{rankStale:'false'},
  {rankStale:undefined},{rankStale:null},{rankAsOf:'2026-12-24'},{rankAsOf:'2026-12-23T09:00:00'},
  {rankAsOf:'2026-02-30'},{rankAsOf:'2026-02-30T01:02:03Z'},{rankAsOf:'2026-12-23T24:00:00Z'}]){
  const that=decodeTokenUsage(rank(invalid),now);
  assert.equal(that?.rank,undefined,JSON.stringify(invalid));
  assert.equal(that?.today,0,'an absent rank does not erase usage');
 }
 const render=safeCaptureState({scene:{theme:'startup_office',tokenBoard:{point:[649,730],readout:validRank,rank:555}}},now);
 assert.equal(render.scene.tokenBoard?.rank,781,'server projection ignores a bare raw rank');
 assert.doesNotMatch(JSON.stringify(render),/rankAsOf|rankFetchedAt|rankPeriod|rankStale|PRIVATE_RANKER|PRIVATE_URL|PRIVATE_TOP/);
 const client=safeCaptureState(render,now,true,true);
 assert.equal(client.scene.tokenBoard?.rank,781);
 assert.equal(safeCaptureState({...render,feed:'retrying'},now,true,true).scene.tokenBoard?.rank,undefined);
 assert.equal(safeCaptureState({scene:{theme:'startup_office',tokenBoard:{point:[649,730],readout:decodeTokenUsage(fixture,now),rank:555}}},now).scene.tokenBoard?.rank,undefined);
 const nearExpiry=decodeTokenUsage(rank({rankFetchedAt:new Date(now-25*60_000+1000).toISOString()}),now);
 assert.equal(nearExpiry?.rank,781);
 const expired=safeUsageReadout(nearExpiry,now+1000);
 assert.equal(expired?.rank,undefined);
 assert.equal(expired?.total,9876543210);
 assert.equal(decodeTokenUsage({...rank(),ok:false},now),null);
});

test('a failed leaderboard recheck clears the shown rank without clearing still valid token totals',async()=>{
 let t=now;
 const row={...fixture,rank:149,rankPeriod:'total',rankAsOf:'2026-12-23',rankStale:false};
 let payload:unknown=row;
 const bridge=new TokenUsageBridge(()=>{},async()=>json(payload),()=>t);
 bridge.configure(valid);bridge.snapshot();await spin();
 assert.equal(bridge.snapshot()?.rank,149);
 for(const next of [{...row,rankStale:true},fixture]){
   t+=TOKEN_USAGE_PERIOD_MS;
   payload={...next,updatedAt:new Date(t).toISOString()};
   bridge.snapshot();await spin();
   assert.equal(bridge.snapshot()?.rank,undefined);
   assert.equal(bridge.snapshot()?.total,9876543210);
 }
 bridge.dispose();
});
