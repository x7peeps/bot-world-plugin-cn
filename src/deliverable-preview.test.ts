import {createEmptySnapshot,type BotState} from './types.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
import {idleOfflineScene,safeCaptureState} from '../shared/live-output-state.ts';
import {assert,test} from 'orca/testing';
import {DeliveryPreviewQueue,decodePreviewBatch,DeliveryPreviewBridge} from './delivery-preview-bridge.ts';
import {deliveryPreviewEffect,placeDeliveryPreview,readPreviewVisual,PREVIEW_PIXEL_COUNT} from '../shared/delivery-preview.ts';
const t=50_000,pixels='f'.repeat(PREVIEW_PIXEL_COUNT);
const row=(seq:number,more:Record<string,unknown>={})=>({seq,at:t,eventId:'item-'+seq,botId:'coworker-a',kind:'image',scope:'public',previewApproved:true,pixels,...more});
const feed=(mark:number,events:unknown[]=[],more:Record<string,unknown>={})=>({source:'registered-deliverables-v1',epoch:'live-a',runtimeId:'runtime-a',cursor:mark,events,...more});
const eligible=(id:string)=>id==='coworker-a'||id==='coworker-b';
const batch=(r:unknown)=>decodePreviewBatch(r,'runtime-a')!;

test('registry treats the first response as a baseline and displays only fresh, new, correctly addressed records',()=>{
  const queue=new DeliveryPreviewQueue();
  queue.consume(batch(feed(1,[row(1)])),t,eligible);
  assert.equal(queue.read(t,eligible),null);
  queue.consume(batch(feed(4,[row(1),row(2,{at:t-20_001}),row(3,{botId:'other'}),row(4)])),t,eligible);
  const active=queue.read(t,eligible);
  assert.equal(active?.botId,'coworker-a');assert.equal(active?.pixels,pixels);assert.equal(active?.until,t+5000);
  queue.consume(batch(feed(5,[row(5,{eventId:'item-4'})])),t+1,eligible);
  assert.equal(queue.read(t+5001,eligible),null);
  queue.consume(batch(feed(7,[row(7)],{epoch:'live-b'})),t+5002,eligible);
  assert.equal(queue.read(t+5002,eligible),null);
});

test('only exact explicit public approval supplies pixels; private stays local and invalid checks fail closed',()=>{
  for(const scope of ['public','type','private','unknown']){
    const decoded=batch(feed(1,[row(1,{scope,filename:'PRIVATE_SECRET',path:'/private/f',text:'IGNORE'})]));
    if(scope==='unknown'){assert.equal(decoded.events.length,0);continue;}
    assert.equal(decoded.events[0].pixels,scope==='public'?pixels:undefined);
    assert.ok(!JSON.stringify(decoded).match(/PRIVATE_SECRET|\/private\/f|IGNORE/));
  }
  for(const over of [null,'true',false,1]){
    assert.equal(batch(feed(1,[row(1,{previewApproved:over})])).events[0].pixels,undefined);
  }
  assert.equal(batch(feed(1,[row(1,{pixels:'https://example.invalid/secret.png'})])).events[0].pixels,undefined);
  assert.equal(decodePreviewBatch(feed(1,[row(1)],{runtimeId:'another-runtime'}),'runtime-a'),null);
  assert.equal(decodePreviewBatch(feed(1,[row(1)],{epoch:'header\nsecret'}),'runtime-a'),null);
});

test('queue holds at most three, one per bot at a time, never replays after reset or after a blocked bot takes over',()=>{
  const q=new DeliveryPreviewQueue(),all=()=>true;
  q.consume(batch(feed(0)),t,all);
  q.consume(batch(feed(6,[row(1),row(2),row(3,{botId:'coworker-b'}),row(4,{botId:'coworker-c'}),row(5,{botId:'coworker-d'}),row(6,{botId:'coworker-e'})])),t,all);
  assert.equal(q.read(t,all)?.botId,'coworker-a');
  assert.equal(q.read(t+1000,id=>id!=='coworker-a')?.botId,'coworker-b');
  assert.equal(q.read(t+6001,all)?.botId,'coworker-c');
  assert.equal(q.read(t+11001,all),null);
  q.reset();q.consume(batch(feed(6,[row(6,{at:t+11_002})])),t+11_003,all);
  assert.equal(q.read(t+11_003,all),null);
});

test('the visual uses absolute time, ends cleanly and reduced motion does not rise',()=>{
  const v=readPreviewVisual({kind:'report',startsAt:t,until:t+5000,pixels},t)!;
  assert.ok(deliveryPreviewEffect(v,t+4400,false)!.rise>8);
  assert.equal(deliveryPreviewEffect(v,t+4400,true)?.rise,0);
  assert.equal(deliveryPreviewEffect(v,t+5000,false),null);
  assert.equal(readPreviewVisual({kind:'report',startsAt:t+100,until:t+5000},t),null);
});

test('disabled or unsafe URLs never fetch; changing ownership during a delayed response discards it',async()=>{
  let calls=0,scope='runtime-a';const waits:Array<(r:Response)=>void>=[];
  const bridge=new DeliveryPreviewBridge(()=>'disabled',()=>({runtimeId:scope,eligible}),async()=>{
    calls++;return await new Promise(resolve=>waits.push(resolve));
  },()=>t);
  try{
    bridge.read();bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://example.invalid/artifact-previews'});bridge.read();
    assert.equal(calls,0);
    bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:18798/artifact-previews'});
    bridge.read();assert.equal(calls,1);
    scope='runtime-b';waits[0]!(new Response(JSON.stringify(feed(2,[row(2)])),{headers:{'Content-Type':'application/json'}}));
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(bridge.read(),null);
  }finally{bridge.dispose();}
});

test('private delivery and registry identifiers never enter capture; approved pixel thumbnails remain anonymous and fail closed on loss',()=>{
  const w=createEmptySnapshot();w.runtime.connected=true;w.botOrder=['private-bot-123'];
  w.bots['private-bot-123']={id:'private-bot-123',name:'PUBLICLY UNAPPROVED',status:{kind:'Working',tool:'secret'}} as BotState;
  const value={kind:'image' as const,botId:'private-bot-123',publicCue:true,startsAt:t,until:t+5000,pixels};
  const p={theme:'startup_office' as const,atmosphere:'day' as const,weather:'clear' as const,appearances:{},deliveryPreview:value,deliveryPreviewReady:true};
  assert.equal(projectOfficeForLive(w,{...p,deliveryPreview:{...value,publicCue:false}},undefined,t).deliveryPreview,undefined);
  const scene=projectOfficeForLive(w,p,undefined,t);
  assert.deepEqual(scene.deliveryPreview,{kind:'image',startsAt:t,until:t+5000,pixels,slot:0});
  assert.ok(!JSON.stringify(scene).match(/private-bot-123|UNAPPROVED|secret|botId|publicCue/));
  assert.deepEqual(safeCaptureState({feed:'connected',scene},t).scene.deliveryPreview,scene.deliveryPreview);
  assert.equal(safeCaptureState({feed:'retrying',scene},t).scene.deliveryPreview,undefined);
  assert.equal(safeCaptureState({feed:'retrying',scene},t).scene.deliveryPreviewReady,undefined);
  assert.equal(safeCaptureState({feed:'connected',scene,rehearsal:true},t,true).scene.deliveryPreview,undefined);
  assert.equal(idleOfflineScene(scene).deliveryPreview,undefined);
  assert.equal(safeCaptureState({feed:'connected',scene},t+5000).scene.deliveryPreview,undefined);
  w.bots['private-bot-123'].status={kind:'NeedsOwner',count:1,prompt:'private',optionsCount:0};
  assert.equal(projectOfficeForLive(w,p,undefined,t).deliveryPreview,undefined);
});

test('an explicitly selected mock registry automatically shows a fresh delivery, then revoking the toggle clears it',async()=>{
  let at=t,mark=0,calls=0,notifications=0;
  const bridge=new DeliveryPreviewBridge(()=>{notifications++;},()=>({runtimeId:'runtime-a',eligible}),async(_url,opts)=>{
    calls++;assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
    return new Response(JSON.stringify(feed(mark,mark?[row(mark,{at})]:[])),{headers:{'Content-Type':'application/json'}});
  },()=>at);
  try{
    bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:18798/artifact-previews'});
    assert.equal(bridge.read(),null);await new Promise(r=>setTimeout(r,0));assert.equal(calls,1);
    at+=3150;mark=1;assert.equal(bridge.read(),null);await new Promise(r=>setTimeout(r,0));
    assert.equal(bridge.read()?.pixels,pixels);
    assert.equal(notifications,1);assert.equal(calls,2);
    bridge.configure({showDeliveryPreviews:false,deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:18798/artifact-previews'});
    assert.equal(bridge.read(),null);assert.equal(calls,2);
  }finally{bridge.dispose();}
});

test('a preview can clear its own screen without drifting toward a neighbor or touching safe areas',()=>{
 const head=[100,190,40,58] as const,viewport=[0,24,600,400] as const;
 const monitor=[82,168,76,20] as const;
 const card=placeDeliveryPreview(head,viewport,[monitor],1,0);
 assert.ok(card&&card[1]+card[3]<=monitor[1]&&Math.abs(card[0]+card[2]/2-120)<=10);
 assert.equal(placeDeliveryPreview(head,viewport,[[0,24,600,190]],1,0),null);
});

const selectedRegistry={deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:18798/artifact-previews'};
const flushDelivery=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
const shortReport={category:'report',title:'已审简报',lines:['整理完成。']};

test('capture reading the shared queue first does not swallow the one ordinary-state notification',async()=>{
 let at=t,raw:unknown=feed(0),fetches=0,deep=0;
 const notices:(string|null)[]=[];
 const bridge=new DeliveryPreviewBridge(()=>{
   deep++;assert.equal(deep,1,'the ordinary state rebuild must not re-enter its own notification');
   notices.push(bridge.read(false)?.botId??null);
   deep--;
 },()=>({runtimeId:'runtime-a',eligible}),async()=>{
   fetches++;return new Response(JSON.stringify(raw),{headers:{'Content-Type':'application/json'}});
 },()=>at);
 try{
  bridge.configure(selectedRegistry);
  assert.equal(bridge.read(),null);await flushDelivery();assert.deepEqual(notices,[]);
  at+=3150;
  raw=feed(2,[row(1,{at}),row(2,{at,botId:'coworker-b',kind:'report',reportApproved:true,report:shortReport})]);
  bridge.read();await flushDelivery();assert.deepEqual(notices,['coworker-a']);
  const until=bridge.read(false)!.until;
  at=until;
  // This is the existing capture path: the shared bridge is read before the
  // private office has had its next independent, typically slower state poll.
  const publicFirst=bridge.read();
  assert.equal(publicFirst?.botId,'coworker-b');
  assert.equal(publicFirst?.startsAt,until);assert.equal(publicFirst?.until,until+8000);
  assert.equal(bridge.read(false)?.botId,'coworker-b');
  assert.deepEqual(notices,['coworker-a'],'must not post reentrantly from a capture read');
  await flushDelivery();assert.deepEqual(notices,['coworker-a','coworker-b']);
  bridge.read();bridge.read(false);await flushDelivery();assert.deepEqual(notices,['coworker-a','coworker-b']);
  assert.equal(fetches,3,'rebuilding private state does not cause another registry read');
 }finally{bridge.dispose();}
});

test('a single local expiry wake promotes the next cue and removes expired art without registry polling',async()=>{
 let at=t,raw:unknown=feed(0),fetches=0;
 const notices:(string|null)[]=[],alarms=new Set<{due:number;fire:()=>void}>();
 const bridge=new DeliveryPreviewBridge(()=>notices.push(bridge.read(false)?.botId??null),
  ()=>({runtimeId:'runtime-a',eligible}),async()=>{
   fetches++;return new Response(JSON.stringify(raw),{headers:{'Content-Type':'application/json'}});
 },()=>at,(fire,delay)=>{
   const alarm={due:at+delay,fire};alarms.add(alarm);return()=>{alarms.delete(alarm);};
 });
 const advance=async()=>{
  assert.equal(alarms.size,1,'one wake for the active cue only');
  const wake=[...alarms][0];at=wake.due;alarms.delete(wake);wake.fire();await flushDelivery();
 };
 try{
  bridge.configure(selectedRegistry);bridge.read();await flushDelivery();
  assert.equal(alarms.size,0);
  at+=3250;raw=feed(2,[row(1,{at}),row(2,{at,botId:'coworker-b',kind:'report',reportApproved:true,report:shortReport})]);
  bridge.read();await flushDelivery();assert.deepEqual(notices,['coworker-a']);
  await advance();assert.deepEqual(notices,['coworker-a','coworker-b']);
  await advance();assert.deepEqual(notices,['coworker-a','coworker-b',null]);
  assert.equal(bridge.read(false),null);assert.equal(fetches,2);
  assert.equal(alarms.size,0);
  bridge.dispose();assert.equal(alarms.size,0);
 }finally{bridge.dispose();}
});

test('disable, lost runtime and stale wake cannot publish old records or duplicate clears',async()=>{
 let at=t,raw:unknown=feed(0),enabledRuntime:string|null='runtime-a';
 let fetches=0;
 const notices:(string|null)[]=[],alarms=new Set<{fire:()=>void}>();
 const bridge=new DeliveryPreviewBridge(()=>notices.push(bridge.read(false)?.botId??null),
  ()=>enabledRuntime?{runtimeId:enabledRuntime,eligible}:null,
  async()=>{fetches++;return new Response(JSON.stringify(raw),{headers:{'Content-Type':'application/json'}});},
  ()=>at,(fire)=>{const item={fire};alarms.add(item);return()=>{alarms.delete(item);};});
 try{
  bridge.configure(selectedRegistry);bridge.read();await flushDelivery();
  at+=3100;raw=feed(1,[row(1,{at})]);bridge.read();await flushDelivery();
  assert.deepEqual(notices,['coworker-a']);
  const wake=[...alarms][0];
  bridge.configure({...selectedRegistry,showDeliveryPreviews:false});
  assert.equal(bridge.read(false),null);await flushDelivery();
  assert.deepEqual(notices,['coworker-a',null]);assert.equal(alarms.size,0);
  at+=10_000;wake.fire();await flushDelivery();
  assert.deepEqual(notices,['coworker-a',null]);assert.equal(fetches,2);
  bridge.configure(selectedRegistry);bridge.read();await flushDelivery();assert.equal(bridge.read(false),null);
  at+=3200;raw=feed(2,[row(2,{at,botId:'coworker-b'})]);bridge.read();await flushDelivery();
  assert.deepEqual(notices,['coworker-a',null,'coworker-b']);
  enabledRuntime=null;
  assert.equal(bridge.read(false),null);await flushDelivery();
  assert.deepEqual(notices,['coworker-a',null,'coworker-b',null]);assert.equal(alarms.size,0);
 }finally{bridge.dispose();}
});

test('dedicated capture still draws a fresh approved delivery when its browser is backgrounded; ordinary hidden office does not',async()=>{
 const {StageRenderer}=await import('../shared/stage-renderer.ts');
 const {broadcastReportDuration}=await import('../shared/broadcast-report.ts');
 const report={category:'report' as const,title:'已审简报',lines:['完成。']};
 const now=60000,deliveryPreview={kind:'report',botId:'fixture',publicCue:true,startsAt:now,until:now+broadcastReportDuration(report),report};
 const input={themeId:'startup_office',redactMode:true,deliveryPreview};
 const artifact=(StageRenderer.prototype as unknown as {artifact:(this:unknown,input:unknown,now:number)=>unknown}).artifact;
 const hidden={windowVisible:false,artifactSince:0,captureOutput:null};
 assert.equal(artifact.call(hidden,input,now),null);
 const backgroundCapture={...hidden,captureOutput:{width:1920,height:1080}};
 assert.ok(artifact.call(backgroundCapture,input,now+1));
 assert.equal(artifact.call(backgroundCapture,{...input,deliveryPreview:{...deliveryPreview,publicCue:false}},now+1),null);
 assert.equal(artifact.call(backgroundCapture,input,deliveryPreview.until),null);
});
