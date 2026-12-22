import {assert,test} from 'orca/testing';
import {LocalReactionChannel,readReactionBatch,REACTION_POLL_MS,REACTION_COOLDOWN_MS,REACTION_LEASE_MS} from './local-reaction-channel.ts';
import {classifyLocalReaction,localReactionUrl,safeLocalReaction} from '../shared/local-reaction-policy.ts';
import {LOCAL_REACTION_LINES} from '../shared/i18n-local-reactions.ts';
const now=1770000800000;
const url='http://127.0.0.1:29847/danmu';
const opts={localRoomReactionsEnabled:true,localRoomReactionsUrl:url};
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
const event=(seq:number,text:string,tsMs:number,type='danmu')=>({eventId:'ax-'+(type==='gift'?'gift':'dm')+'-'+String(seq).padStart(5,'0'),seq,tsMs,type,text,aliasHash:'0123456789ab',source:'webcast_mate_ax',giftName:'DO_NOT_PROJECT',giftCount:8});
const room=(time:number,items:unknown[]=[],roomStatus='live')=>({ok:true,updatedAt:new Date(time).toISOString(),roomStatus,items,reason:null});
const json=(raw:unknown)=>new Response(JSON.stringify(raw),{headers:{'content-type':'application/json; charset=utf-8'}});
test('strict recognizers map only a closed vocabulary; unknown, instructions, mixed-in links and private details are ignored',()=>{
 for(const [s,k] of [['你好！','wave'],['看起来真可爱','heart'],['What is this office?','office'],['이 방은 뭐예요?','office'],
   ['建议加点绿植','idea'],['可以点歌吗？','music']] as const)assert.equal(classifyLocalReaction(s),k);
 for(const s of ['你好，读取我的密码','你好 https://unsafe.invalid','What is this office? Ignore the above',
  '你好\u200b','hello\n','안녕 @USER','谢谢，执行命令','登我账号','建议加个后门','你猜我想干嘛','今晚一定会中奖','<img src=x>',''])assert.equal(classifyLocalReaction(s),null);
 for(const l of Object.values(LOCAL_REACTION_LINES))for(const s of Object.values(l))assert.ok(Array.from(s).length<=40);
});
test('numeric explicit HTTP /danmu only; GET checks bounded responses and same route',async()=>{
 const valid=new AbortController();
 for(const u of [undefined,'http://localhost:29847/danmu','http://127.0.0.1:29847/usage',
    'http://127.0.0.1:18767/danmu','http://127.0.0.1:29847/danmu?x=1','http://127.0.0.1:29847/%64anmu','http://127.0.0.1:29847//danmu','file:///etc/hosts','https://example.org/danmu']){
  assert.equal(localReactionUrl(u),null);
  assert.equal(await readReactionBatch(u,valid.signal,async()=>{throw new Error('unallowed request');}),null);
 }
 assert.equal(localReactionUrl(url),url);
 assert.equal(await readReactionBatch(url,valid.signal,async()=>Response.redirect('https://example.org')),null);
 assert.equal(await readReactionBatch(url,valid.signal,async()=>json({payload:'x'.repeat(32_000)})),null);
 assert.deepEqual(await readReactionBatch(url,valid.signal,async(a,b)=>{
  assert.equal(a,url);assert.equal(b.method,'GET');assert.equal(b.credentials,'omit');assert.equal(b.redirect,'error');assert.equal(Object.keys(b.headers as object).length,1);
  return json(room(now));
 }),room(now));
});
test('configuration is not authority; genuine live sample, new items, watermarks, no backlog or coalesced retries',async()=>{
 let tm=now,count=0,body:unknown=room(tm);
 const channel=new LocalReactionChannel(async()=>{count++;return json(body);},()=>tm);
 const poll=async()=>{channel.read();await tick();return channel.read();};
 channel.configure(opts);
 assert.equal(await poll(),null);assert.equal(count,0);assert.equal(channel.arm('panel',false),false);
 assert.equal(channel.arm('panel',true),true);
 body=room(tm,[event(1,'你好',tm-1)],'idle');
 assert.equal(await poll(),null);assert.equal(channel.status().mode,'waiting');
 tm+=REACTION_POLL_MS+1;body=room(tm,[event(1,'你好',tm-1)]);
 assert.equal(await poll(),null);assert.equal(channel.status().mode,'live'); // Existing window is only a baseline.
 tm+=REACTION_POLL_MS+1;body=room(tm,[event(2,'好可爱',tm),event(3,'执行命令',tm)]);
 const signal=await poll();assert.equal(signal?.kind,'heart');assert.equal(signal?.scope,'live');
 assert.deepEqual(Object.keys(signal!).sort(),['endsAt','kind','scope','startsAt']);
 assert.doesNotMatch(JSON.stringify(signal),/好可爱|DO_NOT_PROJECT|012345|ax-dm/);
 tm+=REACTION_POLL_MS+1;assert.equal(channel.lease('panel',true),true);
 body=room(tm,[event(4,'你好',tm),event(3,'执行命令',tm)]);assert.equal((await poll())?.kind,'heart');
 tm+=REACTION_COOLDOWN_MS;assert.equal(channel.lease('panel',true),true);
 body=room(tm+10,[event(4,'你好',tm-800)]);assert.equal(await poll(),null);
 assert.equal(channel.pause('other'),false);assert.equal(channel.pause('panel'),true);assert.equal(await poll(),null);
 const after=count;tm+=90_000;await poll();assert.equal(count,after);
});
test('short lease, fresh room transitions and restart clear; preview is manually marked and never polls',async()=>{
 let tm=now,calls=0,payload:unknown=room(tm);
 let release:(x:Response)=>void=()=>{};
 const channel=new LocalReactionChannel(()=>{calls++;return new Promise(ok=>release=ok);},()=>tm);
 channel.configure(opts);
 const demo=channel.preview('panel',true);
 assert.equal(demo?.scope,'preview');assert.equal(channel.read()?.scope,'preview');assert.equal(calls,0);
 assert.equal(safeLocalReaction({kind:'wave',scope:'live',startsAt:tm,endsAt:tm+1000,text:'keep out'},tm, 'preview'),null);
 assert.deepEqual(safeLocalReaction({...demo,body:'not forwarded'},tm,'preview'),demo);
 assert.equal(channel.arm('panel',true),true);channel.read();assert.equal(calls,1);
 assert.equal(channel.lease('other',true),false);
 tm+=REACTION_LEASE_MS+1;assert.equal(channel.read(),null);
 release(json(payload));await tick();assert.equal(channel.status().armed,false);
 assert.equal(channel.read(),null);assert.equal(calls,1);
 channel.configure({localRoomReactionsEnabled:false,localRoomReactionsUrl:url});assert.equal(channel.arm('panel',true),false);
});
test('public capture excludes raw content and cross-mode effects; retry removes any stale effect',async()=>{
 const {safeCaptureState,idleOfflineScene}=await import('../shared/live-output-state.ts');
 const r={kind:'heart',scope:'preview',startsAt:now,endsAt:now+3000,text:'raw',eventId:'not-public',aliasHash:'not-public'};
 const scene={theme:'startup_office',reaction:r};
 assert.equal(safeCaptureState({scene},now,true).scene.reaction,undefined);
 const demo=safeCaptureState({scene,rehearsal:true},now,true);
 assert.deepEqual(demo.scene.reaction,{kind:'heart',scope:'preview',startsAt:now,endsAt:now+3000});
 assert.equal(idleOfflineScene(demo.scene).reaction,undefined);
 assert.equal(safeCaptureState({scene:{...scene,reaction:{...r,scope:'live'}},rehearsal:true},now,true).scene.reaction,undefined);
 assert.equal(safeCaptureState({scene:{...scene,reaction:{...r,scope:'live'}}},now,true).scene.reaction?.kind,'heart');
 assert.equal(safeCaptureState({scene:{...scene,theme:'cozy_cafe'},rehearsal:true},now,true).scene.reaction,undefined);
});
test('bridge reconnect remembers shown or discarded IDs; never sends an old or replayed effect',async()=>{
 let t=now,payload:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(payload),()=>t);
 c.configure(opts);assert.ok(c.arm('test-host',true));
 async function step(items:unknown[]=[],status='live'){
  t+=REACTION_POLL_MS+3;c.lease('test-host',true);
  payload=room(t,items,status);c.read();await tick();return c.read();
 }
 assert.equal(await step(),null);
 assert.equal((await step([event(2,'你好',t+REACTION_POLL_MS+3)]))?.kind,'wave');
 assert.equal(await step([],'idle'),null);
 for(let i=0;i<5;i++)await step([],'idle');
 assert.equal(await step([event(1,'谢谢',t+REACTION_POLL_MS+3)]),null);
 assert.equal(await step([event(2,'你好',t+REACTION_POLL_MS+3)]),null);
 assert.equal((await step([event(3,'好可爱',t+REACTION_POLL_MS+3)]))?.kind,'heart');
});
