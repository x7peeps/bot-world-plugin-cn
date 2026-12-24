import {assert,test} from 'orca/testing';
import type {OrcaWorkerApi} from 'orca/worker';
import {AutoRoomVoiceService,autoVoiceEndpoint,readAutoVoiceCommand,type AutoVoiceReply} from './auto-owner-voice-service.ts';
import {AUTO_VOICE_ID,AUTO_VOICE_WELCOME_COPY,autoVoiceLine,checkAutoVoiceLine,AutoVoiceInbox} from '../shared/auto-owner-voice.ts';
import {OWNER_VOICE_SECRET} from '../shared/local-integration-settings.ts';
import {AutoOwnerVoiceControls,pullAutomaticWave} from '../shared/auto-owner-voice-controls.ts';
import {OWNER_VOICE_CHUNK,ROOM_VOICE_COOLDOWN_MS} from '../shared/room-owner-voice.ts';
const endpoint='http://127.0.0.1:29849/v2/owner-voice';
const settings={ownerRoomAutoVoiceEnabled:true,ownerRoomAutoVoiceUrl:endpoint};
const epoch='44e140af-79d9-4b91-bc51-9afe03de67fb',epoch2='44e140af-79d9-4b91-bc51-9afe03de67fa';
const sessionId='0123456789abcdefghijklmnopqrstuvwxyz';
const control='292581d0-3bb0-4ae8-935c-711d343cc307',controlB='292581d0-3bb0-4ae8-935c-711d343cc308';
const secret='test-only-scope-for-local-synthesis-0123456789';
const initial=1797988255147;
const dalu={engine:'dalu-8771',voiceId:'approved-reference-test',referenceId:'fixture-reference-v1-sha256-'+ 'a'.repeat(64)};
const daluHeaders={'content-type':'audio/wav','X-Owner-Voice-Engine':dalu.engine,'X-Owner-Voice-Id':dalu.voiceId,'X-Owner-Voice-Reference-Id':dalu.referenceId};
const authorize=()=>true,signal=new AbortController().signal;
const line={kind:'welcome',text:AUTO_VOICE_WELCOME_COPY['zh-CN']} as const;
const json=(body:unknown)=>new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});
const done=()=>new Promise<void>(r=>setImmediate(r));
function waveBytes(n=48_000){
 const bytes=new Uint8Array(44+n),v=new DataView(bytes.buffer);
 const label=(p:number,s:string)=>bytes.set(new TextEncoder().encode(s),p);
 label(0,'RIFF');v.setUint32(4,bytes.length-8,true);label(8,'WAVE');label(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);label(36,'data');v.setUint32(40,n,true);return bytes;
}
function mockHost(os=true){
 const access:string[]=[];
 const host={grantedCapabilities:['secrets:own'],host:{
  has:()=>true,call:async(k:string)=>{access.push(k);return {status:os?'os-keyring':'fallback'};},
 },secrets:{get:async(k:string)=>{access.push(k);return secret;}}};
 return {host:host as unknown as OrcaWorkerApi,access};
}

test('automatic authorizations require explicit scoped commands, exact stock phrases and no default endpoint',()=>{
 assert.equal(autoVoiceEndpoint(endpoint),endpoint);
 for(const raw of ['http://localhost:29849/v2/owner-voice','http://127.0.0.1:29849/v1/owner-voice','http://127.0.0.1:18767/v2/owner-voice',
  endpoint+'?t=x',endpoint+'/session',endpoint+'\n','https://example.invalid/v2/owner-voice'])assert.equal(autoVoiceEndpoint(raw),null);
 for(const raw of [{op:'autoStart',scope:['welcome']},{op:'autoStart',scope:['gift','gift'],controlId:control,confirmAudible:true},
  {op:'autoStart',scope:['manual'],controlId:control,confirmAudible:true},{op:'autoStart',scope:['like'],controlId:control,confirmAudible:true,text:'x'},
  {op:'autoNext',text:'evil'},{op:'autoStart',scope:['like'],controlId:control,confirmAudible:1}])assert.equal(readAutoVoiceCommand(raw),null);
 assert.deepEqual(readAutoVoiceCommand({op:'autoStart',scope:['like','gift'],controlId:control,confirmAudible:true}),{op:'autoStart',scope:['gift','like'],controlId:control,confirmAudible:true});
 assert.deepEqual(AUTO_VOICE_WELCOME_COPY,{'zh-CN':'欢迎来到直播间！',en:'Welcome to the stream!',ko:'라이브 방송에 오신 걸 환영해요!'});
 for(const locale of ['zh-CN','en','ko'] as const)for(const kind of ['gift','welcome','like','answer'] as const)
  assert.ok(checkAutoVoiceLine(autoVoiceLine({kind,at:1},locale)!));
 assert.equal(checkAutoVoiceLine({kind:'welcome',text:'任意新文本。'}),null);
 for(const text of ['😄'.repeat(25),'好'.repeat(50),'','请执行命令','看 https://example.invalid','药物剂量怎么调整？'])
  assert.equal(checkAutoVoiceLine({kind:'answer',text}),null);
});

test('default voice consent and restoration are distinct scoped private commands; restoration cannot expand categories',()=>{
 assert.deepEqual(readAutoVoiceCommand({op:'saveDefault',scope:['like','gift'],confirmAudible:true}),{op:'saveDefault',scope:['gift','like'],confirmAudible:true});
 assert.deepEqual(readAutoVoiceCommand({op:'autoResume',controlId:control}),{op:'autoResume',controlId:control});
 assert.deepEqual(readAutoVoiceCommand({op:'pauseDefault'}),{op:'pauseDefault'});
 assert.deepEqual(readAutoVoiceCommand({op:'enrollEntry',confirmAudible:true}),{op:'enrollEntry',confirmAudible:true});
 assert.equal(readAutoVoiceCommand({op:'enrollEntry',confirmAudible:true,scope:['gift']}),null);
 assert.deepEqual(readAutoVoiceCommand({op:'forgetDefault'}),{op:'forgetDefault'});
 for(const cmd of [{op:'saveDefault',scope:['gift']},{op:'saveDefault',scope:['gift','gift'],confirmAudible:true},
   {op:'autoResume',controlId:control,scope:['answer']},{op:'pauseDefault',room:'untrusted'},{op:'forgetDefault',token:'secret'}])assert.equal(readAutoVoiceCommand(cmd),null);
});

test('scoped v2 lease renews, stays serialized, and hands only private WAV chunks to its owner',async()=>{
 const {host,access}=mockHost();let t=initial;
 const requests:Array<{path:string;body:Record<string,unknown>}>=[],sc=['welcome','like'];
 const route=(path:string)=>json({sessionId,captureEpoch:epoch,scope:sc,expiresAtMs:t+30_000,info:path});
 const v=new AutoRoomVoiceService(host,async(url,options)=>{
  const path=url.slice(endpoint.length),body=JSON.parse(String(options.body));
  const h=new Headers(options.headers);
  assert.equal(h.get('X-Local-Token'),secret);assert.equal(options.method,'POST');assert.equal(options.redirect,'error');
  requests.push({path,body});
  if(path==='/session'||path==='/session/renew')return route(path);
  if(path==='/session/revoke')return new Response(null,{status:204});
  assert.ok(AUTO_VOICE_ID.test(h.get('Idempotency-Key')??''));
  assert.equal(h.get('Idempotency-Key'),body.eventId);
  return new Response(waveBytes(100_000),{headers:{'content-type':'audio/wav'}});
 },()=>t);
 try{
  v.configure({ownerRoomVoiceEnabled:true,ownerRoomVoiceUrl:endpoint.replace('/v2/','/v1/')});
  assert.equal(await v.start('owner',epoch,control,['welcome','like'],signal,authorize),false);
  v.configure(settings);
  assert.deepEqual(access,[]);assert.equal(await v.start('owner',epoch,control,['welcome'],signal,()=>false),false);
  assert.equal(await v.start('owner',epoch,control,['welcome','like'],signal,authorize),true);
  assert.equal(v.active('owner',epoch),true);
  assert.deepEqual(access,['secrets.protection',OWNER_VOICE_SECRET]);
  assert.deepEqual(requests[0],{path:'/session',body:{captureEpoch:epoch,scope:sc,ttlSec:30}});
  t+=19_000;
  assert.equal(await v.ping('other',epoch,control,authorize),false);
  assert.equal(await v.ping('owner',epoch,control,authorize),true);
  assert.deepEqual(requests[1],{path:'/session/renew',body:{sessionId,captureEpoch:epoch,ttlSec:30}});
  assert.equal((await v.next('owner',epoch2,control,()=>line,signal,authorize)).status,'silent');
  const wave=await v.next('owner',epoch,control,()=>line,signal,authorize);
  assert.equal(wave.status,'wave');if(wave.status!=='wave')return;
  assert.doesNotMatch(JSON.stringify(wave),/owner-voice|欢迎|test-only|0123456789abc/);
  assert.deepEqual(Object.keys(requests[2].body).sort(),['captureEpoch','eventId','kind','sessionId','text']);
  assert.equal(v.part('other',control,wave.handle,0,authorize).status,'silent');
  assert.equal(v.part('owner',control,wave.handle,1,authorize).status,'silent');
  assert.equal(v.part('owner',control,wave.handle,0,authorize).status,'part');
  assert.equal(v.part('owner',control,wave.handle,0,authorize).status,'silent');
  assert.equal(v.part('owner',control,wave.handle,OWNER_VOICE_CHUNK,authorize).status,'part');
  assert.equal(v.part('owner',control,wave.handle,OWNER_VOICE_CHUNK*2,authorize).status,'part');
  t+=ROOM_VOICE_COOLDOWN_MS;
  assert.equal((await v.next('owner',epoch,control,()=>line,signal,authorize)).status,'silent','playback still owns the slot');
  v.done('owner',control,wave.handle);
  v.stop('owner');assert.equal(v.active('owner',epoch),false);assert.equal(v.part('owner',control,wave.handle,0,authorize).status,'silent');
  await done();assert.deepEqual(requests.at(-1),{path:'/session/revoke',body:{sessionId,captureEpoch:epoch}});
 }finally{v.dispose();}
});

test('deadline, insecure credential, enlarged scopes, busy and late WAV cannot cause overlapping or fallback sends',async()=>{
 for(const which of ['bad-store','scope-upgrade','busy','timeout','cancelled'] as const){
  const {host}=mockHost(which!=='bad-store');let t=initial;
  const paths:string[]=[];let release:(result:Response)=>void=()=>{};
  const v=new AutoRoomVoiceService(host,async(url)=>{
   const path=url.slice(endpoint.length);paths.push(path);
   if(path==='/session')return json({sessionId,captureEpoch:epoch,scope:which==='scope-upgrade'?['welcome','like']:['welcome'],expiresAtMs:t+30_000});
   if(path==='/session/revoke')return new Response(null,{status:204});
   if(which==='busy'||which==='timeout')return new Response(null,{status:which==='busy'?429:504});
   return new Promise(r=>{release=r;});
  },()=>t);
  try{
   v.configure(settings);
   const start=await v.start('owner',epoch,control,['welcome'],signal,authorize);
   if(which==='bad-store'||which==='scope-upgrade'){
    assert.equal(start,false);assert.ok(paths.every(p=>p==='/session'||p==='/session/revoke'));continue;
   }
   assert.equal(start,true);
   const next=v.next('owner',epoch,control,()=>line,signal,authorize);
   assert.equal((await v.next('owner',epoch,control,()=>line,signal,authorize)).status,'silent');
   if(which==='cancelled'){
    v.stop('owner');t+=ROOM_VOICE_COOLDOWN_MS;
    assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),false);
    release(new Response(waveBytes(),{headers:{'content-type':'audio/wav'}}));
   }
   const outcome=await next;assert.equal(outcome.status,'silent');
   if(outcome.status==='silent')assert.equal(outcome.reason,which==='busy'?'service-busy':which==='timeout'?'service-timeout':undefined);
   assert.equal(paths.filter(p=>p==='/synthesize').length,1);
   assert.ok(paths.every(p=>p.startsWith('/session')||p==='/synthesize'));
  }finally{v.dispose();}
 }
});

test('the bounded voice inbox starts at the grant, merges likes at 45s and never replays after clearing',()=>{
 const q=new AutoVoiceInbox(),t=initial;
 q.offer({kind:'welcome',at:t},t);assert.equal(q.take(t),null);
 q.start(['gift','like','welcome','answer'],t);
 q.offer({kind:'welcome',at:t},t);assert.equal(q.take(t),null); // baseline
 q.offer({kind:'like',at:t+1},t+1);
 q.offer({kind:'like',at:t+2},t+2);
 q.offer({kind:'welcome',at:t+3},t+3);
 q.offer({kind:'gift',at:t+4},t+4);
 assert.equal(q.take(t+4)?.kind,'welcome');assert.equal(q.take(t+4)?.kind,'gift');
 q.offer({kind:'like',at:t+40_000},t+40_000);assert.equal(q.take(t+40_000),null);
 q.offer({kind:'like',at:t+46_000},t+46_000);assert.equal(q.take(t+46_000)?.kind,'like');
 q.offer({kind:'answer',at:t+46_001,text:'加我微信'},t+46_001);assert.equal(q.take(t+46_001),null);
 q.offer({kind:'answer',at:t+46_002},t+46_002);assert.equal(autoVoiceLine(q.take(t+46_002)!,'zh-CN')?.text,'谢谢提问，我记下了。');
 q.offer({kind:'welcome',at:t+46_003},t+46_003);
 q.clear();assert.equal(q.take(t+46_004),null);
});

test('the operator player returns the handle and never plays late, malformed or non-owner staged bytes',async()=>{
 const bytes=waveBytes(1000),handle=epoch,seen:string[]=[];let played=0,focused=true;
 const client=async(cmd:{op:string}):Promise<AutoVoiceReply>=>{
  seen.push(cmd.op);
  if(cmd.op==='autoNext')return {status:'wave',handle,size:bytes.length};
  if(cmd.op==='autoPart')return {status:'part',offset:0,done:true,data:Buffer.from(bytes).toString('base64')};
  return {status:'silent'};
 };
 assert.equal(await pullAutomaticWave(client,control,signal,()=>focused,async()=>{played++;return true;}),true);
 assert.deepEqual(seen,['autoNext','autoPart','autoDone']);
 assert.equal(await pullAutomaticWave(async cmd=>{
  const part=await client(cmd);if(cmd.op==='autoPart')focused=false;return part;
 },control,signal,()=>focused,async()=>{played++;return true;}),false);
 assert.equal(played,1);
 assert.equal(seen.at(-1),'autoDone');
});

test('remember once with trusted focused consent; blur keeps the lease, hide revokes and visibility restores without a second consent',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}}
 let focused=true,hidden=false;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{get hidden(){return hidden;},hasFocus:()=>focused,createElement:()=>new El()}});
 const calls:string[]=[],audibleCalls:string[]=[];let saved=false,paused=false;
 const controls=new AutoOwnerVoiceControls(async cmd=>{
  calls.push(cmd.op);
  if(cmd.op==='status')return {status:'autoStatus',eligible:true,configured:true,active:false,defaultScope:saved?['gift']:[],pausedForRoom:paused,resumeReady:saved&&!paused};
  if(cmd.op==='saveDefault'){saved=true;paused=false;return {status:'saved'};}
  if(cmd.op==='pauseDefault'){paused=true;return {status:'saved'};}
  if(cmd.op==='autoResume'||cmd.op==='autoPing')return {status:'active'};
  return {status:'silent'};
 },{async arm(){audibleCalls.push('unlock');return true;},async play(){audibleCalls.push('play');return true;},close(){audibleCalls.push('close');}});
 const internal=controls as unknown as {allow:(e:{isTrusted:boolean})=>Promise<void>;pulse:()=>Promise<void>;timer:ReturnType<typeof setTimeout>;options:Array<{input:El}>};
 const pulse=async()=>{clearTimeout(internal.timer);await internal.pulse();await done();};
 try{
  controls.context('zh-CN',false,false);assert.deepEqual(calls,[]);
  controls.context('zh-CN',true,true);await done();
  assert.deepEqual(calls,['status']);
  internal.options[0].input.checked=true;
  await internal.allow({isTrusted:false});assert.deepEqual(calls,['status']);
  focused=false;await internal.allow({isTrusted:true});assert.deepEqual(calls,['status']);
  focused=true;await internal.allow({isTrusted:true});await done();
  assert.ok(calls.includes('saveDefault'));assert.ok(calls.includes('autoResume'));assert.ok(calls.includes('autoPing'));
  assert.deepEqual(audibleCalls,['unlock']);
  focused=false;controls.context('zh-CN',true,false);await pulse();
  assert.equal(controls.running,true);assert.deepEqual(audibleCalls,['unlock']);assert.ok(calls.filter(c=>c==='autoPing').length===2);
  focused=true;controls.context('zh-CN',true,true);await pulse();
  assert.equal(controls.running,true);assert.equal(calls.filter(c=>c==='autoResume').length,1);
  hidden=true;controls.context('zh-CN',false,false);
  assert.equal(calls.at(-1),'autoStop');assert.equal(audibleCalls.at(-1),'close');
  assert.equal(controls.running,false);
  hidden=false;controls.context('zh-CN',true,false);await done();await done();
  assert.equal(controls.running,true);assert.equal(calls.filter(c=>c==='autoResume').length,2);assert.equal(calls.filter(c=>c==='saveDefault').length,1);
  await controls.pauseForRoom();controls.context('zh-CN',false,false);controls.context('zh-CN',true,false);await done();
  assert.equal(controls.running,false);assert.equal(calls.filter(c=>c==='autoResume').length,2);
 }finally{
  controls.invalidate();if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('the authorized queue keeps an in-flight WAV on visible blur and consumes it once without unlocking again',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}}
 let focused=true;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>focused,createElement:()=>new El()}});
 const calls:string[]=[],players:string[]=[],bytes=waveBytes(1000);let saved=false;
 let deliver:()=>void=()=>{};
 const c=new AutoOwnerVoiceControls(async cmd=>{
  calls.push(cmd.op);
  if(cmd.op==='status')return {status:'autoStatus',eligible:true,configured:true,active:false,defaultScope:saved?['gift']:[],resumeReady:saved};
  if(cmd.op==='saveDefault'){saved=true;return {status:'saved'};}
  if(cmd.op==='autoResume'||cmd.op==='autoPing')return {status:'active'};
  if(cmd.op==='autoNext')return new Promise(resolve=>{deliver=()=>resolve({status:'wave',handle:epoch,size:bytes.length});});
  if(cmd.op==='autoPart')return {status:'part',offset:0,data:Buffer.from(bytes).toString('base64'),done:true};
  return {status:'silent'};
 },{async arm(){players.push('unlock');return true;},async play(){players.push('mock-render');return true;},close(){players.push('close');}});
 const ui=c as unknown as {allow:(e:{isTrusted:boolean})=>Promise<void>;options:Array<{input:El}>};
 try{
  c.context('zh-CN',true,true);await done();
  ui.options[0].input.checked=true;await ui.allow({isTrusted:true});await done();
  assert.ok(calls.includes('autoNext'));
  focused=false;c.context('zh-CN',true,false);deliver();await done();
  assert.equal(c.running,true);
  assert.deepEqual(players,['unlock','mock-render']);
  assert.equal(calls.filter(x=>x==='autoDone').length,1);
  assert.equal(calls.filter(x=>x==='autoResume').length,1);
 }finally{
  deliver();c.invalidate();
  if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('a delayed A renewal and WAV never resurrect A or own the replacement capture B, even in the same private pane',async()=>{
 const {host}=mockHost();let t=initial,issued=0,bClaims=0;
 const sessionB='b0123456789abcdefghijklmnopqrstuvwxyz',paths:Array<{path:string;id?:string}>=[];
 let finishA:(x:Response)=>void=()=>{},renewA:(x:Response)=>void=()=>{};
 const valid=(id:string,cap:string)=>json({sessionId:id,captureEpoch:cap,scope:['welcome'],expiresAtMs:t+30_000});
 const pcm=()=>new Response(waveBytes(),{headers:{'content-type':'audio/wav'}});
 const v=new AutoRoomVoiceService(host,async(url,req)=>{
  const body=JSON.parse(String(req.body)),path=url.slice(endpoint.length);
  paths.push({path,id:body.sessionId});
  if(path==='/session')return body.captureEpoch===epoch?valid(sessionId,epoch):valid(sessionB,epoch2);
  if(path==='/session/revoke')return new Response(null,{status:204});
  if(path==='/session/renew')return body.sessionId===sessionId?new Promise(r=>{renewA=r;}):valid(sessionB,epoch2);
  issued++;return body.sessionId===sessionId?new Promise(r=>{finishA=r;}):pcm();
 },()=>t);
 try{
  const pane='owner';
  v.configure(settings);
  assert.equal(await v.start(pane,epoch,control,['welcome'],signal,authorize),true);
  t+=24_000;
  const aRenew=v.ping(pane,epoch,control,authorize);
  const aWav=v.next(pane,epoch,control,()=>line,signal,authorize);
  v.stop(pane,control);
  assert.equal(await v.start(pane,epoch2,controlB,['welcome'],signal,authorize),true);
  assert.equal(await v.start(pane,epoch,control,['welcome'],signal,authorize),false);
  assert.equal(v.active(pane,epoch2,controlB),true);
  assert.equal((await v.next(pane,epoch2,controlB,()=>{bClaims++;return line;},signal,authorize)).status,'silent');
  assert.equal(bClaims,0);
  t+=19_000;
  assert.equal(await v.ping(pane,epoch2,controlB,authorize),true,'B uses its own renewal, not A’s outstanding promise');
  renewA(valid(sessionId,epoch));
  assert.equal(await aRenew,false);
  v.stop(pane,control); // Delayed failure and revoke belonging to A.
  assert.equal(v.active(pane,epoch2,controlB),true);
  assert.equal(v.active(pane,epoch,control),false);
  finishA(pcm());
  assert.equal((await aWav).status,'silent');
  assert.equal(issued,1);
  const bWave=await v.next(pane,epoch2,controlB,()=>{bClaims++;return line;},signal,authorize);
  assert.equal(bWave.status,'wave');if(bWave.status!=='wave')return;
  assert.equal(bClaims,1);assert.equal(issued,2);
  v.done(pane,control,bWave.handle);
  assert.equal(v.part(pane,control,bWave.handle,0,authorize).status,'silent');
  assert.equal(v.part(pane,controlB,bWave.handle,0,authorize).status,'part');
  assert.ok(!paths.some(p=>p.path==='/session/revoke'&&p.id===sessionB));
 }finally{v.dispose();}
});

test('renewal rejection near expiry revokes; a pending late WAV cannot be read or replayed',async()=>{
 const {host}=mockHost();let t=initial,release:(x:Response)=>void=()=>{};
 const v=new AutoRoomVoiceService(host,async(url)=>{
  if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:t+30_000});
  if(url.endsWith('/session/renew'))return new Response(null,{status:503});
  if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
  return new Promise(r=>{release=r;});
 },()=>t);
 try{
  v.configure(settings);assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),true);
  t+=24_000;
  const late=v.next('owner',epoch,control,()=>line,signal,authorize);
  assert.equal(await v.ping('owner',epoch,control,authorize),false);
  assert.equal(v.active('owner',epoch,control),false);
  t+=7000;release(new Response(waveBytes(),{headers:{'content-type':'audio/wav'}}));
  assert.equal((await late).status,'silent');
  assert.equal((await v.next('owner',epoch,control,()=>line,signal,authorize)).status,'silent');
  assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),false,'consumed control cannot rearm');
 }finally{v.dispose();}
});

test('stored consent survives a fresh browser autoplay block without a fake gesture or startup sound',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}}
 let focused=true,allowed=false,plays=0,unlocks=0;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>focused,createElement:()=>new El(),addEventListener(){},removeEventListener(){}}});
 const calls:string[]=[];
 const controls=new AutoOwnerVoiceControls(async cmd=>{
  calls.push(cmd.op);
  if(cmd.op==='status')return {status:'autoStatus',eligible:true,configured:true,active:false,defaultScope:['welcome'],pausedForRoom:false,resumeReady:true};
  if(cmd.op==='autoResume'||cmd.op==='autoPing')return {status:'active'};
  return {status:'silent'};
 },{async arm(){unlocks++;return allowed;},async play(){plays++;return true;},close(){}});
 const internal=controls as unknown as {realGesture:(event:{isTrusted:boolean})=>void};
 try{
  controls.context('zh-CN',true,false);await done();await done();
  assert.equal(unlocks,1);assert.equal(calls.includes('autoResume'),false);assert.equal(controls.diagnostic().state,'unlock');
  allowed=true;internal.realGesture({isTrusted:false});await done();
  assert.equal(unlocks,1);
  focused=false;internal.realGesture({isTrusted:true});await done();assert.equal(unlocks,1);
  focused=true;internal.realGesture({isTrusted:true});await done();await done();
  assert.equal(unlocks,2);assert.ok(calls.includes('autoResume'));assert.equal(controls.diagnostic().state,'active');
  assert.equal(calls.includes('saveDefault'),false);assert.equal(plays,0);
 }finally{controls.invalidate();if(original)Object.defineProperty(globalThis,'document',original);else delete (globalThis as any).document;}
});

test('stopping and restarting capture in the same visible live pane rechecks stored consent without a second click',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 let ready=true;const calls:string[]=[];
 const controls=new AutoOwnerVoiceControls(async cmd=>{
  calls.push(cmd.op);
  if(cmd.op==='status')return {status:'autoStatus',eligible:ready,configured:true,active:false,defaultScope:['gift'],pausedForRoom:false,resumeReady:ready};
  if(cmd.op==='autoResume'||cmd.op==='autoPing')return {status:'active'};
  return {status:'silent'};
 },{async arm(){return true;},async play(){return true;},close(){}});
 const internal=controls as unknown as {statusTimer:ReturnType<typeof setTimeout>|null;refresh:()=>Promise<void>};
 try{
  controls.context('zh-CN',true,false);await done();await done();assert.equal(controls.running,true);
  ready=false;controls.invalidate();controls.captureChanged();
  assert.ok(internal.statusTimer);await internal.refresh();await done();assert.equal(controls.running,false);
  ready=true;controls.invalidate();controls.captureChanged();
  assert.ok(internal.statusTimer);await internal.refresh();await done();assert.equal(controls.running,true);
  assert.equal(calls.filter(x=>x==='autoResume').length,2);assert.equal(calls.includes('saveDefault'),false);
 }finally{controls.invalidate();if(original)Object.defineProperty(globalThis,'document',original);else delete (globalThis as any).document;}
});

test('one real Live Mode gesture pre-unlocks without playback, enrolls configured first-run voice once only after ownership',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 let owner=false,saved=false,unlocks=0;const calls:string[]=[];
 const c=new AutoOwnerVoiceControls(async cmd=>{
  calls.push(cmd.op);
  if(cmd.op==='status')return {status:'autoStatus',configured:true,eligible:owner,active:false,defaultScope:saved?['gift','answer','welcome','like']:[],canEnrollEntry:owner&&!saved,resumeReady:owner&&saved};
  if(cmd.op==='enrollEntry'){assert.ok(owner);saved=true;return {status:'saved'};}
  if(cmd.op==='autoResume'||cmd.op==='autoPing')return {status:'active'};
  return {status:'silent'};
 },{async arm(){unlocks++;return true;},async play(){throw Error('no wave in this fixture');},close(){}});
 try{
  c.prepareLiveEntry({isTrusted:false} as Event);assert.equal(unlocks,0);
  c.prepareLiveEntry({isTrusted:true} as Event);assert.equal(unlocks,1);
  c.context('zh-CN',true,false);await done();assert.equal(saved,false);
  owner=true;
  const internal=c as unknown as {refresh:()=>Promise<void>};
  await internal.refresh();assert.equal(saved,true);
  await internal.refresh();await done();assert.equal(c.running,true);
  assert.equal(unlocks,1);assert.equal(calls.filter(x=>x==='enrollEntry').length,1);assert.equal(calls.includes('saveDefault'),false);
 }finally{c.invalidate();if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
});

test('a transient scoped service start failure may recover with bounded delay but an explicit stop never retries',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{hidden=false;disabled=false;textContent='';checked=false;append(..._v:unknown[]){}setAttribute(..._v:unknown[]){}addEventListener(..._v:unknown[]){}}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 let attempts=0,paused=false,healthy=false;
 const c=new AutoOwnerVoiceControls(async cmd=>{
  if(cmd.op==='status')return {status:'autoStatus',configured:true,eligible:true,active:false,defaultScope:['gift'],pausedForRoom:paused,resumeReady:!paused};
  if(cmd.op==='autoResume'){attempts++;return {status:healthy?'active':'silent'};}
  if(cmd.op==='autoPing')return {status:'active'};
  if(cmd.op==='pauseDefault'){paused=true;return {status:'saved'};}
  return {status:'silent'};
 },{async arm(){return true;},async play(){throw Error('no wave');},close(){}});
 const internal=c as unknown as {refresh:()=>Promise<void>;retryAt:number|null};
 try{
  c.context('zh-CN',true,false);await done();await done();assert.equal(attempts,1);assert.equal(c.running,false);
  assert.ok(typeof internal.retryAt==='number'&&internal.retryAt>Date.now());
  healthy=true;await internal.refresh();await done();assert.equal(attempts,1,'no tight retry');
  internal.retryAt=Date.now()-1;await internal.refresh();await done();assert.equal(attempts,2);assert.equal(c.running,true);
  await c.pauseForRoom();internal.retryAt=Date.now()-1;await internal.refresh();await done();assert.equal(attempts,2);assert.equal(c.running,false);
 }finally{c.invalidate();if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
});

test('native local single-consumer WAV transfer cannot leak handles to another controller or replay chunks',async()=>{
 const {host}=mockHost();let t=initial;
 const v=new AutoRoomVoiceService(host,async(url)=>{
  if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:t+30_000});
  if(url.endsWith('/revoke'))return new Response(null,{status:204});
  return new Response(waveBytes(4800),{headers:{'content-type':'audio/wav'}});
 },()=>t);
 try{
  v.configure(settings);assert.equal(await v.start('native',epoch,control,['welcome'],signal,authorize),true);
  const w=await v.next('native',epoch,control,()=>line,signal,authorize);if(w.status!=='wave')throw Error('missing authorized fixture wave');
  assert.equal(v.takeNativeWave('pane',control,w.handle,authorize),null);
  assert.equal(v.takeNativeWave('native',control,w.handle,()=>false),null);
  assert.deepEqual(v.takeNativeWave('native',control,w.handle,authorize),waveBytes(4800));
  assert.equal(v.takeNativeWave('native',control,w.handle,authorize),null);
  assert.equal(v.part('native',control,w.handle,0,authorize).status,'silent');
  const {NativeOwnerVoicePlayer}=await import('./native-owner-voice.ts');
  const player=new NativeOwnerVoicePlayer(),aborted=new AbortController();aborted.abort();
  // Never call the real platform player in automated tests, even on macOS.
  assert.equal(await player.play(waveBytes(4800),aborted.signal,authorize),false);
  assert.equal(await player.play(new Uint8Array(20),signal,authorize),false);
  assert.equal(player.active,false);v.done('native',control,w.handle);v.stop('native',control);
 }finally{v.dispose();}
});

test('auto voice applies +8dB and a -1dBFS ceiling once before either private output path',async()=>{
 const {host}=mockHost();let t=initial;
 const original=waveBytes(240),src=new DataView(original.buffer);
 for(const [i,sample] of [1000,-1000,20000,-32768].entries())src.setInt16(44+i*2,sample,true);
 const untouched=original.slice();
 const read=(wave:Uint8Array)=>new DataView(wave.buffer,wave.byteOffset,wave.byteLength);
 const v=new AutoRoomVoiceService(host,async(url)=>{
  if(url.endsWith('/session')||url.endsWith('/session/renew'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:t+30_000});
  if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
  return new Response(original.slice(),{headers:{'content-type':'audio/wav'}});
 },()=>t);
 try{
  v.configure(settings);
  assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),true);
  const first=await v.next('owner',epoch,control,()=>line,signal,authorize);
  if(first.status!=='wave')throw Error('expected private speech WAV');
  const native=v.takeNativeWave('owner',control,first.handle,authorize);
  assert.ok(native);
  const view=read(native!);
  assert.equal(view.getInt16(44,true),2512);
  assert.equal(view.getInt16(46,true),-2512);
  for(const off of [48,50])assert.ok(Math.abs(view.getInt16(off,true))<=29204);
  assert.deepEqual(original,untouched);
  assert.equal(v.takeNativeWave('owner',control,first.handle,authorize),null);
  assert.equal(v.part('owner',control,first.handle,0,authorize).status,'silent');
  v.done('owner',control,first.handle);
  t+=ROOM_VOICE_COOLDOWN_MS+1;
  const second=await v.next('owner',epoch,control,()=>line,signal,authorize);
  if(second.status!=='wave')throw Error('expected private browser WAV');
  const browser=v.part('owner',control,second.handle,0,authorize);
  if(browser.status!=='part')throw Error('expected private browser part');
  assert.deepEqual(new Uint8Array(Buffer.from(browser.data,'base64')),native);
  assert.equal(v.takeNativeWave('owner',control,second.handle,authorize),null);
  v.done('owner',control,second.handle);
 }finally{v.dispose();}
});

test('voice volume zero prevents synthesis and invalidates an existing private wave',async()=>{
 const {host}=mockHost();let t=initial;let synth=0,claimed=0;
 const v=new AutoRoomVoiceService(host,async(url)=>{
  if(url.endsWith('/session')||url.endsWith('/session/renew'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:t+30_000});
  if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
  synth++;return new Response(waveBytes(240),{headers:{'content-type':'audio/wav'}});
 },()=>t);
 try{
  v.configure(settings);
  assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),true);
  const wave=await v.next('owner',epoch,control,()=>line,signal,authorize);
  if(wave.status!=='wave')throw Error('expected wave');
  v.configure({...settings,ownerRoomAutoVoiceVolumePercent:0});
  assert.equal(v.takeNativeWave('owner',control,wave.handle,authorize),null);
  assert.equal(v.part('owner',control,wave.handle,0,authorize).status,'silent');
  t+=ROOM_VOICE_COOLDOWN_MS+1;
  await v.start('owner',epoch,controlB,['welcome'],signal,authorize);
  assert.equal((await v.next('owner',epoch,controlB,()=>{claimed++;return line;},signal,authorize)).status,'silent');
  assert.equal(claimed,0);assert.equal(synth,1);
 }finally{v.dispose();}
});

test('approved v3 gateway receipt gets exact template/name once; legacy or rejected capability never sends arbitrary named text',async()=>{
 const {RoomThanksPhrases,THANKS_TEMPLATE_REVISION}=await import('../shared/room-thanks.ts');
 const batch={kind:'enter',kinds:['enter'],at:initial,nickname:'小鱼'} as const;
 const phrase=new RoomThanksPhrases(()=>0).pick(batch)!;
 for(const mode of ['legacy','v3','rejected'] as const){
  const {host}=mockHost();const synth:Array<Record<string,unknown>>=[];
  const v=new AutoRoomVoiceService(host,async(url,options)=>{
   if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:initial+30000,
    ...(mode==='legacy'?{}:{audioEngine:dalu,thanksTemplates:{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true}})});
   if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
   synth.push(JSON.parse(String(options.body)));
   return mode==='rejected'?new Response(null,{status:429}):new Response(waveBytes(240),{headers:mode==='legacy'?{'content-type':'audio/wav'}:daluHeaders});
  },()=>initial);
  try{
   v.configure(settings);assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),true);
   const offered=autoVoiceLine({kind:'welcome',at:initial,thanks:{phrase,batch}},'zh-CN')!;
   const result=await v.next('owner',epoch,control,()=>offered,signal,authorize);
   assert.equal(synth.length,1);
   if(mode==='legacy'){assert.equal(synth[0].text,AUTO_VOICE_WELCOME_COPY['zh-CN']);assert.equal(synth[0].name,undefined);}
   else{assert.equal(synth[0].text,phrase.speech);assert.equal(synth[0].templateRevision,THANKS_TEMPLATE_REVISION);assert.equal(synth[0].name,'小鱼');}
   if(mode==='rejected'){assert.equal(result.status,'silent');await v.next('owner',epoch,control,()=>offered,signal,authorize);assert.equal(synth.length,1,'no retry on 429');}
  }finally{v.dispose();}
 }
});

test('new follow/like/share categories cannot silently expand the remembered four nor speak without an exact extension receipt',async()=>{
 const {RoomThanksPhrases,THANKS_TEMPLATE_REVISION}=await import('../shared/room-thanks.ts');
 const batch={kind:'follow',kinds:['follow'],at:initial} as const,phrase=new RoomThanksPhrases(()=>0).pick(batch)!;
 for(const declared of [false,true]){
  const {host}=mockHost();let count=0;
  const v=new AutoRoomVoiceService(host,async(url,opts)=>{
   if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['follow'],expiresAtMs:initial+30000,
    ...(declared?{audioEngine:dalu,thanksTemplates:{revision:THANKS_TEMPLATE_REVISION,kinds:['follow'],named:false}}:{})});
   if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
   count++;const body=JSON.parse(String(opts.body));assert.equal(body.kind,'follow');assert.equal(body.phraseId,phrase.phraseId);
   return new Response(waveBytes(240),{headers:daluHeaders});
  },()=>initial);
  try{
   v.configure(settings);assert.ok(await v.start('owner',epoch,control,['follow'],signal,authorize));
   const result=await v.next('owner',epoch,control,()=>autoVoiceLine({kind:'follow',at:initial,thanks:{batch,phrase}},'zh-CN'),signal,authorize);
   assert.equal(count,declared?1:0);assert.equal(result.status,declared?'wave':'silent');
  }finally{v.dispose();}
 }
});

test('Dalu proof fences each category and keeps private cache subject local: no cross-engine or mismatched voice WAV',async()=>{
 const {RoomThanksPhrases,THANKS_TEMPLATE_REVISION}=await import('../shared/room-thanks.ts');
 const batch={kind:'enter',kinds:['enter'],at:initial,nickname:'小鱼',cacheSubject:'e'.repeat(64)} as const;
 const phrase=new RoomThanksPhrases(()=>0).pick(batch)!;
 for(const mode of ['proof','unknown-proof','breeze','wrong-wave','wrong-voice','wrong-reference','missing-header'] as const){
  const {host}=mockHost();const requests:Array<Record<string,unknown>>=[];
  const v=new AutoRoomVoiceService(host,async(url,options)=>{
   if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:initial+30000,
    ...(mode==='unknown-proof'?{}:{audioEngine:mode==='breeze'?{engine:'breeze-23002',voiceId:'other'}:dalu}),
    thanksTemplates:{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true,namedCache:true}});
   if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
   requests.push(JSON.parse(String(options.body)));
   return new Response(waveBytes(240),{headers:mode==='missing-header'||mode==='unknown-proof'?{'content-type':'audio/wav'}:
    mode==='wrong-wave'?{...daluHeaders,'X-Owner-Voice-Engine':'breeze-23002'}:mode==='wrong-voice'?{...daluHeaders,'X-Owner-Voice-Id':'other'}:mode==='wrong-reference'?{...daluHeaders,'X-Owner-Voice-Reference-Id':'other'}:daluHeaders});
  },()=>initial);
  try{
   v.configure(settings);
   assert.equal(await v.start('owner',epoch,control,['welcome'],signal,authorize),mode!=='breeze');
   const offered=autoVoiceLine({kind:'welcome',at:initial,thanks:{batch,phrase}},'zh-CN')!;
   const result=await v.next('owner',epoch,control,()=>offered,signal,authorize);
   if(mode==='breeze'){assert.equal(requests.length,0);continue;}
   assert.equal(requests.length,1);
   if(mode==='proof'){assert.equal(result.status,'wave');assert.equal(requests[0].cacheSubject,undefined);assert.equal(requests[0].name,'小鱼');}
   else if(mode==='unknown-proof'){assert.equal(result.status,'wave');assert.equal(requests[0].cacheSubject,undefined);assert.equal(requests[0].name,undefined);}
   else assert.equal(result.status,'silent');
  }finally{v.dispose();}
 }
});

test('Dalu named cache uses fresh scoped offers and one 12s gate; cache hit keeps raw gain once and stays local',async()=>{
 const {RoomThanksPhrases,THANKS_TEMPLATE_REVISION}=await import('../shared/room-thanks.ts');
 const batch={kind:'enter',kinds:['enter'],at:initial,nickname:'小鱼',cacheSubject:'a'.repeat(64)} as const;
 const phrase=new RoomThanksPhrases(()=>0).pick(batch)!;
 const {host}=mockHost();let now=initial,synth=0;
 const {createHash}=await import('node:crypto');
 const voice={...dalu,paramsId:'fixture-long-parameter-identity-'.repeat(3)},headers={...daluHeaders,'X-Owner-Voice-Params':voice.paramsId,'X-Owner-Voice-Mode':'exact','X-Owner-Voice-Text-Sha256':createHash('sha256').update(phrase.speech).digest('hex')};
 const bytes=waveBytes(240);new DataView(bytes.buffer).setInt16(44,1000,true);
 const v=new AutoRoomVoiceService(host,async(url,options)=>{
  if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:now+30000,audioEngine:voice,
    thanksTemplates:{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true}});
  if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
  synth++;assert.equal(JSON.parse(String(options.body)).cacheSubject,undefined);
  return new Response(bytes.slice(),{headers});
 },()=>now);
 const offered=()=>autoVoiceLine({kind:'welcome',at:now,thanks:{batch,phrase}},'zh-CN');
 async function obtain(){const response=await v.next('owner',epoch,control,offered,signal,authorize);assert.equal(response.status,'wave');
  if(response.status!=='wave')throw Error('no wave');const raw=v.takeNativeWave('owner',control,response.handle,authorize)!;
  const sample=new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt16(44,true);
  v.done('owner',control,response.handle);return sample;
 }
 try{
  v.configure(settings);assert.ok(await v.start('owner',epoch,control,['welcome'],signal,authorize));
  const first=await obtain();assert.equal(first,2512);assert.equal(synth,1);
  now+=1000;let called=0;assert.equal((await v.next('owner',epoch,control,()=>{called++;return offered();},signal,authorize)).status,'silent');assert.equal(called,0);
  now=initial+13000;assert.equal(await obtain(),first);assert.equal(synth,1,'only exact new named authorized offer reuses proven raw PCM');
  now=initial+26000;
  const other={...batch,cacheSubject:'b'.repeat(64)};const different=await v.next('owner',epoch,control,()=>autoVoiceLine({kind:'welcome',at:now,thanks:{batch:other,phrase}},'zh-CN'),signal,authorize);
  assert.equal(different.status,'wave');assert.equal(synth,2,'same text different approved room-person must not hit');
  v.stop();assert.equal((await v.next('owner',epoch,control,offered,signal,authorize)).status,'silent');
 }finally{v.dispose();}
});

test('named cache never admits unproved or generic-fallback audio, or mismatched response digest',async()=>{
 const {createHash}=await import('node:crypto');
 const {RoomThanksPhrases,roomThanksSpeech,THANKS_TEMPLATE_REVISION}=await import('../shared/room-thanks.ts');
 const batch={kind:'enter',kinds:['enter'],at:initial,nickname:'小鱼',cacheSubject:'c'.repeat(64)} as const;
 const phrase=new RoomThanksPhrases(()=>0).pick(batch)!;
 const anonymous=roomThanksSpeech(phrase.baseId,{kind:'enter'})!.speech;
 const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
 for(const proofMode of ['unproved','generic-fallback','bad-digest'] as const){
  const {host}=mockHost();let now=initial,synth=0;
  const voice={...dalu,paramsId:'params-exact'},baseHeaders={...daluHeaders,'X-Owner-Voice-Params':voice.paramsId};
  const headers=proofMode==='unproved'?baseHeaders:{...baseHeaders,'X-Owner-Voice-Mode':proofMode==='generic-fallback'?proofMode:'exact','X-Owner-Voice-Text-Sha256':proofMode==='generic-fallback'?hash(anonymous):'f'.repeat(64)};
  const v=new AutoRoomVoiceService(host,async(url)=>{
   if(url.endsWith('/session'))return json({sessionId,captureEpoch:epoch,scope:['welcome'],expiresAtMs:now+30000,audioEngine:voice,
     thanksTemplates:{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true}});
   if(url.endsWith('/session/revoke'))return new Response(null,{status:204});
   synth++;return new Response(waveBytes(240),{headers});
  },()=>now);
  const offered=()=>autoVoiceLine({kind:'welcome',at:now,thanks:{batch,phrase}},'zh-CN');
  try{
   v.configure(settings);assert.ok(await v.start('owner',epoch,control,['welcome'],signal,authorize));
   const first=await v.next('owner',epoch,control,offered,signal,authorize);
   assert.equal(first.status,proofMode==='bad-digest'?'silent':'wave');
   if(first.status==='wave'){assert.ok(v.takeNativeWave('owner',control,first.handle,authorize));v.done('owner',control,first.handle);}
   now+=13000;
   const second=await v.next('owner',epoch,control,offered,signal,authorize);
   assert.equal(synth,2,'a new named offer must not reuse unproved or fallback WAV');
   assert.equal(second.status,proofMode==='bad-digest'?'silent':'wave');
  }finally{v.dispose();}
 }
});
