import {assert,test} from 'orca/testing';
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from './live-output-server.ts';
import {safeCaptureState,idleOfflineScene,RetryCadence,publicHud} from '../shared/live-output-state.ts';

const root=fileURLToPath(new URL('../',import.meta.url));
const demo={locale:'zh-CN',feed:'offline',scene:{connected:true,theme:'startup_office',weather:'rain',atmosphere:'night',
  coworkers:[{status:'Working',character:'ddochi',name:'PRIVATE-NAME',currentTaskTitle:'PRIVATE-TASK'}]},
  uid:'PRIVATE-UID',marker:'PRIVATE-WORKER'};

test('dedicated capture is local and read only; state sanitizes and file routes are exact',async()=>{
  const s=new LiveOutputServer(root,()=>demo,{port:0});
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
    assert.equal((await s.stop()).phase,'closing');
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
