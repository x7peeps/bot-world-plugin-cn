import {assert,test} from 'orca/testing';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from './live-output-server.ts';
import {safeCaptureState,idleOfflineScene,RetryCadence,publicHud} from '../shared/live-output-state.ts';

function mockKeys(){
 let stored:string|null=null,plan:{key:string;rehearsal:boolean}|null=null;
 return {async loadOrCreate(){return stored??=randomBytes(24).toString('hex');},
  async readResume(){return plan;},async rememberRunning(key:string,rehearsal:boolean){plan={key,rehearsal};return key===stored;},
  async rememberStopped(){plan=null;return true;},
  async rotate(){plan=null;return stored=randomBytes(24).toString('hex');},
  async importOnce(key:string){if(stored)return false;stored=key;return true;},async canImport(){return stored===null;}};
}
const root=fileURLToPath(new URL('../',import.meta.url));
const demo={locale:'zh-CN',feed:'offline',scene:{connected:true,theme:'startup_office',weather:'rain',atmosphere:'night',
  coworkers:[{status:'Working',character:'ddochi',name:'PRIVATE-NAME',currentTaskTitle:'PRIVATE-TASK'}]},
  uid:'PRIVATE-UID',marker:'PRIVATE-WORKER'};

test('dedicated capture is local and read only; state sanitizes and file routes are exact',async()=>{
  const s=new LiveOutputServer(root,()=>demo,{port:0,keyStore:mockKeys()});
  try{
    const info=await s.start();
    assert.equal(info.phase,'ready',info.error);
    const url=new URL(info.url!);
    assert.equal(url.hostname,'127.0.0.1');
    assert.equal(url.pathname,'/capture/');
    const token=new URLSearchParams(url.hash.slice(1)).get('key')!;
    assert.match(token,/^[a-f0-9]{48}$/);
    const base=url.origin,headers={Authorization:'Bearer '+token};
    const page=await fetch(base+'/capture/');
    assert.equal(page.status,200);
    assert.match(page.headers.get('content-security-policy')??'',/frame-ancestors 'none'/);
    assert.match(page.headers.get('permissions-policy')??'',/camera=\(\)/);
    const html=await page.text();
    assert.ok(!html.includes(token)&&!/<(?:iframe|audio|video|dialog|form|input|button)\b/i.test(html));
    assert.equal((await fetch(base+'/live-output/capture-entry.ts')).status,200);
    assert.equal((await fetch(base+'/assets/themes/startup_office/bg.jpg')).status,200);
    assert.equal((await fetch(base+'/src/worker.ts')).status,404);
    assert.equal((await fetch(base+'/docs/live-office.md')).status,404);
    assert.equal((await fetch(base+'/assets/showcase/startup-office.jpg')).status,404);
    assert.equal((await fetch(base+'/capture-state?extra=1',{headers})).status,404);
    assert.equal((await fetch(base+'/capture-state',{method:'POST',headers})).status,405);
    assert.equal((await fetch(base+'/capture-state',{headers:{...headers,Origin:'https://example.invalid'}})).status,403);
    assert.equal((await fetch(base+'/capture-state')).status,401);
    const ok=await fetch(base+'/capture-state',{headers});
    assert.equal(ok.status,200);
    const data=await ok.text();
    for(const privateText of ['PRIVATE',token])assert.ok(!data.includes(privateText));
    assert.deepEqual(JSON.parse(data).scene.coworkers,[{status:'Working',character:'ddochi'}]);
    const since=ok.headers.get('etag')!;
    assert.ok(since);
    assert.equal((await fetch(base+'/capture-state',{headers:{...headers,'If-None-Match':since}})).status,304);
    assert.equal((await s.stop()).phase,'stopped');
    assert.equal((await fetch(base+'/capture-state',{headers})).status,410);
    assert.ok(!JSON.stringify(s.diagnostics()).includes(token));
    assert.ok(s.diagnostics().stats.notModified>=1);
  }finally{s.dispose();}
});

test('capture uses only verified time-bounded HUD, or distinctly marked rehearsal',()=>{
  const now=1000;
  const canon={...demo,feed:'connected',cue:{kind:'office',scope:'verified',expiresAt:21_000,rawQuestion:'PRIVATE'}};
  assert.deepEqual(safeCaptureState(canon,now).cue,{kind:'office',scope:'verified',expiresAt:21_000});
  assert.equal(safeCaptureState({...canon,feed:'retrying'},now).cue,null);
  assert.equal(safeCaptureState(canon,21_001).cue,null);
  assert.equal(safeCaptureState({...canon,cue:{kind:'office',scope:'pending',expiresAt:21_000}},now).cue,null);
  const replay={...canon,feed:'offline',rehearsal:true,cue:{kind:'office',scope:'rehearsal',expiresAt:21_000}};
  assert.equal(safeCaptureState(replay,now,false).cue,null);
  assert.equal(safeCaptureState(replay,now,true).cue?.scope,'rehearsal');
  assert.ok(!JSON.stringify(publicHud(safeCaptureState(canon,now).cue!,'zh-CN')).includes('PRIVATE'));
  const offline=idleOfflineScene(safeCaptureState(canon,now).scene);
  assert.equal(offline.theme,'startup_office');assert.equal(offline.coworkers[0].status,'Idle');
});

test('reconnect backoff is bounded across a deterministic accelerated 24 hours',()=>{
  const cadence=new RetryCadence();
  const backoff=[cadence.failed(),cadence.failed(),cadence.failed(),cadence.failed(),cadence.failed()];
  assert.deepEqual(backoff,[2000,4000,8000,16000,30000]);
  const horizon=24*60*60_000;
  let clock=0, failures=0, recoveries=0;
  while(clock<horizon){
    if(clock%80_000<61_000){clock+=cadence.failed();failures++;}
    else{clock+=cadence.success();recoveries++;assert.equal(cadence.failures,0);}
  }
  assert.ok(failures>1000);assert.ok(recoveries>500);
});

test('capture bearer may only attest ready/apply, never select or commit; same-owner rehearsal IPC is required',async()=>{
 const s=new LiveOutputServer(root,()=>({...demo,visual:{malicious:'private'}}),{port:0,rehearsalFixtures:true,keyStore:mockKeys()});
 try{
  const info=await s.start({owner:'isolated-panel',rehearsal:true});assert.equal(info.phase,'ready');
  const url=new URL(info.url!),base=url.origin,key=new URLSearchParams(url.hash.slice(1)).get('key')!;
  const h={Authorization:'Bearer '+key},bodyHeaders={...h,Origin:base,'Content-Type':'application/json'};
  const get=async()=>await(await fetch(base+'/capture-state',{headers:h})).json();
  const initial=await get();assert.equal(initial.visual.active.id,'base');
  assert.equal(s.visualPropose('another-panel',{id:'apricot-windows',reviewed:true}).phase,'denied');
  assert.equal((await fetch(base+'/capture-visual-propose',{method:'POST',headers:bodyHeaders,body:'{}'})).status,405);
  const p=s.visualPropose('isolated-panel',{id:'apricot-windows',reviewed:true});
  assert.equal(p.phase,'preloading');assert.ok(p.candidate);
  const body=JSON.stringify({...p.candidate,source:initial.visual.source,stage:'ready'});
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'POST',headers:{...bodyHeaders,Origin:'http://untrusted.invalid'},body})).status,403);
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'POST',headers:{...bodyHeaders,Authorization:'Bearer invalid'},body})).status,401);
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'GET',headers:h})).status,405);
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'POST',headers:bodyHeaders,body:JSON.stringify({action:'commit',revision:1})})).status,400);
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'POST',headers:bodyHeaders,body})).status,204);
  assert.equal((await get()).visual.active.id,'base');
  assert.equal(s.visualCommit('isolated-panel',p.candidate.revision).phase,'committing');
  assert.equal((await get()).visual.active.id,'apricot-windows');
  assert.equal((await fetch(base+'/capture-visual-ack',{method:'POST',headers:bodyHeaders,
    body:JSON.stringify({...p.candidate,source:initial.visual.source,stage:'applied'})})).status,204);
  assert.equal(s.visualStatus('isolated-panel').phase,'applied');
  assert.ok(!JSON.stringify(s.visualStatus('isolated-panel')).includes(key));
  assert.equal((await fetch(base+'/assets/capture-visuals/apricot-windows.png')).status,200);
  assert.equal((await fetch(base+'/assets/capture-visuals/some-other.png')).status,404);
 }finally{s.dispose();}
});

test('a regular non-rehearsal source never receives visual controls, including when a projection supplies a valid-looking directive',async()=>{
 const visual={source:'a'.repeat(24),active:{id:'base',digest:'0'.repeat(64),revision:0},candidate:null};
 const s=new LiveOutputServer(root,()=>({...demo,visual,rehearsal:true}),{port:0,rehearsalFixtures:true,keyStore:mockKeys()});
 try{
  const info=await s.start({owner:'p',rehearsal:false}),url=new URL(info.url!);
  const auth='Bearer '+new URLSearchParams(url.hash.slice(1)).get('key')!;
  assert.equal((await(await fetch(url.origin+'/capture-state',{headers:{Authorization:auth}})).json()).visual,undefined);
  assert.equal(s.visualStatus('p').phase,'inactive');
  assert.equal(s.visualPropose('p',{id:'turntable-lagoon',reviewed:true}).phase,'denied');
  assert.equal(s.visualCommit('p',1).phase,'denied');
  assert.equal((await fetch(url.origin+'/capture-visual-ack',{method:'POST',headers:{
    Authorization:auth,Origin:url.origin,'Content-Type':'application/json'},body:'x'.repeat(461)})).status,400);
 }finally{s.dispose();}
});

test('only whitelisted capture-page resolution queries are served; old link and authorization remain intact',async()=>{
 const s=new LiveOutputServer(root,()=>demo,{port:0,keyStore:mockKeys()});
 try{
  const started=await s.start();assert.equal(started.phase,'ready');const url=new URL(started.url!);
  const token=new URLSearchParams(url.hash.slice(1)).get('key')!,base=url.origin,headers={Authorization:'Bearer '+token};
  const old=await fetch(base+'/capture/');assert.equal(old.status,200);
  for(const [w,h] of [[1280,720],[1600,900],[1920,1080],[2560,1440]]){
    const page=await fetch(base+'/capture/?w='+w+'&h='+h);assert.equal(page.status,200,String(w));assert.doesNotMatch(await page.text(),new RegExp(token));
  }
  for(const path of ['/capture/?w=3840&h=2160','/capture/?w=1920&h=720','/capture/?w=1920&w=2560&h=1080','/capture/?w=1920&h=1080&key=bad','/capture/?w=01920&h=1080','/capture/?w=1e9&h=1080','/capture-state?w=2560&h=1440','/live-output/capture-entry.ts?w=2560&h=1440']){
    assert.equal((await fetch(base+path,{headers})).status,404,path);
  }
  assert.equal((await fetch(base+'/capture-state')).status,401);
  assert.equal((await fetch(base+'/capture-state',{headers})).status,200);
  assert.equal((await s.start()).url,started.url,'asking for a different link never resets the running server');
  assert.ok(!JSON.stringify(s.status()).includes(token));
 }finally{s.dispose();}
});

test('capture restart and explicit reset enforce different capability lifetimes on the same isolated port',async()=>{
 const keys=mockKeys(),server=()=>new LiveOutputServer(root,()=>demo,{port:0,keyStore:keys});
 let first=server(),second:LiveOutputServer|null=null,third:LiveOutputServer|null=null;
 try{
  assert.equal(first.status().phase,'stopped');
  const initial=await first.start();assert.equal(initial.phase,'ready');
  const url=new URL(initial.url!),key=new URLSearchParams(url.hash.slice(1)).get('key')!;
  const headers={Authorization:'Bearer '+key};
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,200);
  assert.equal((await first.stop()).phase,'stopped');
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,410);
  assert.equal(await keys.readResume(),null);
  assert.equal((await first.start()).url,initial.url,'explicit stop/start immediately restores the same URL');
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,200);
  const plan=await keys.readResume();assert.ok(plan);
  first.dispose(); // equivalent to plugin reload while still running
  second=new LiveOutputServer(root,()=>demo,{port:Number(url.port),keyStore:keys});
  const resumed=await second.restore(plan!);assert.equal(resumed.phase,'ready');assert.equal(Object.hasOwn(resumed,'url'),false);assert.equal(second.currentOwnerLink(),initial.url);
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,200);
  const rotated=await second.resetLink();assert.equal(rotated.phase,'stopped');assert.equal(rotated.reset,true);
  assert.equal(Object.hasOwn(rotated,'url'),false);
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,401);
  second.dispose();
  assert.equal(await keys.readResume(),null);
  third=new LiveOutputServer(root,()=>demo,{port:Number(url.port),keyStore:keys});
  const changed=await third.start();assert.equal(changed.phase,'ready');assert.notEqual(changed.url,initial.url);
  assert.equal((await fetch(url.origin+'/capture-state',{headers})).status,401);
  assert.equal((await fetch(url.origin+'/capture-state',{headers:{Authorization:'Bearer '+new URLSearchParams(new URL(changed.url!).hash.slice(1)).get('key')}})).status,200);
  assert.ok(!JSON.stringify(third.diagnostics()).includes(key));
 }finally{first.dispose();second?.dispose();third?.dispose();}
});
test('missing or failed protected storage cannot open a capture link or rotate silently',async()=>{
 const none=new LiveOutputServer(root,()=>demo,{port:0});
 try{assert.equal((await none.start()).error,'key-unavailable');assert.equal(none.status().phase,'stopped');
  assert.equal((await none.resetLink()).error,'key-unavailable');}
 finally{none.dispose();}

});

test('a failed durable stop still protects the current picture and reports the storage failure',async()=>{
 const keys=mockKeys(),s=new LiveOutputServer(root,()=>demo,{port:0,keyStore:{...keys,rememberStopped:async()=>false}});
 try{
  const started=await s.start();assert.equal(started.phase,'ready');
  const u=new URL(started.url!),headers={Authorization:'Bearer '+new URLSearchParams(u.hash.slice(1)).get('key')};
  const stopped=await s.stop();assert.equal(stopped.phase,'stopped');assert.equal(stopped.error,'stop-unconfirmed');
  assert.equal((await fetch(u.origin+'/capture-state',{headers})).status,410);
 }finally{s.dispose();}
});

test('a valid existing source sees only an empty retryable response while saving running intent',async()=>{
 const keys=mockKeys(),old=new LiveOutputServer(root,()=>demo,{port:0,keyStore:keys});
 let next:LiveOutputServer|null=null,start:Promise<unknown>|null=null,release=()=>{};
 try{
  const initial=await old.start();assert.equal(initial.phase,'ready');
  const url=new URL(initial.url!),key=new URLSearchParams(url.hash.slice(1)).get('key')!;
  assert.ok(key);old.dispose();
  let signal=()=>{};
  const writing=new Promise<void>(resolve=>{signal=resolve;});
  const pending=new Promise<void>(resolve=>{release=resolve;});
  next=new LiveOutputServer(root,()=>demo,{port:Number(url.port),keyStore:{...keys,
    async rememberRunning(k,rehearsal){signal();await pending;return keys.rememberRunning(k,rehearsal);}
  }});
  start=next.start();
  assert.equal(await Promise.race([writing.then(()=>true),start.then(()=>false)]),true);
  const h={Authorization:'Bearer '+key};
  const before=await fetch(url.origin+'/capture-state',{headers:h});
  assert.equal(before.status,503,'valid linked client must not discard its existing authorization');
  assert.equal(await before.text(),'');
  for(const method of ['GET','HEAD'])assert.equal((await fetch(url.origin+'/capture-state',{method,headers:{...h,Origin:'https://not-local.invalid'}})).status,403);
  assert.equal((await fetch(url.origin+'/capture-state',{method:'POST',headers:h})).status,405);
  release();await start;
  assert.equal(next.status().phase,'ready');
  assert.equal((await fetch(url.origin+'/capture-state',{headers:h})).status,200);
 }finally{release();await start;old.dispose();next?.dispose();}
});
