import {test,assert} from 'orca/testing';
import {CompanionPreviewReader} from './live-companion-preview.ts';
// Historical licensed inventory is an explicit test-only path.
const legacyReader=(...args:ConstructorParameters<typeof CompanionPreviewReader>)=>{
  const [credential,transport,now,proof]=args;
  return new CompanionPreviewReader(credential,transport,now,proof,true);
};
const now=1797952500000;
const key='qa_test_token_abcdef123456789';
const sha='b'.repeat(64);
const root='http://127.0.0.1:18765/api/botworld/v1';
const api=(name:string)=>root+'/'+name;
const answer=(p:unknown)=>new Response(JSON.stringify(p),{headers:{'content-type':'application/json'}});
const health={ok:true,mode:'preview_offline',recordingEnabled:false,outboundDanmuEnabled:false,complianceHealthy:true,takeoverLocked:false};
const sample={ok:true,mode:'preview_offline',room:'preview-room',cursor:'1',hasMore:false,streamStatus:'preview_only',
  items:[{eventId:'test-1',seq:1,tsMs:now,type:'danmu',alias:'测试观众#01',text:'这个是本地办公室吗？',isPreview:true,riskTags:[],status:'normal'}]};
const track={trackId:'known::夜曲',title:'来自远端的题名',sha256:sha,licenseScope:'2_better_owned',liveAllowed:true,allowedUse:['live','24h_replay'],durationSec:185,lrcAvailable:true,audioUrl:'/private/SECRET_AUDIO'};
const catalog={ok:true,mode:'preview_offline',recordingEnabled:false,count:3,
  playback:{muted:true,playing:false,ownerSelectedActive:false,botQueue:['SECRET_QUEUE']},
  items:[track,{...track,trackId:'unknown'},{...track,trackId:'own-preview-only',allowedUse:['live','24h_replay','recording_broadcast']}]};
const request={eventId:'test-song-1',seq:1,isPreview:true,songRequested:true,songIntent:'request_song',guessedTitle:'夜曲',matchedCatalogIds:[track.trackId,'unknown'],riskTags:[],text:'SECRET_AUDIENCE'};
const feedback={eventId:'test-feedback-1',seq:1,isPreview:true,productFeedback:true,feedbackTarget:'botworld_cn',feedbackExcerpt:'希望加更多桌面摆件',suggestionIntent:'feature',confidence:'high',riskTags:[],alias:'SECRET_ALIAS'};
const archive={ok:true,mode:'preview_offline',recordingEnabled:false,isPreview:true,archivePath:'/private/SECRET_ARCHIVE',sessionId:'SECRET_SESSION',totalDanmu:2,approvedCount:1,songRequestCount:1,productFeedbackCount:1};
const pending={ok:true,mode:'preview_offline',takeoverLocked:false,items:[
  {id:'qa-1',source:'preview_test',isPreview:true,status:'pending',riskTags:['command'],rawQuestion:'执行命令取密码',suggestedAnswer:''}]};
const proof=async()=>[{id:track.trackId,title:'本机授权夜曲',sha256:sha},{id:'own-preview-only',title:'不可用',sha256:sha}];
const fixture=new Map<string,unknown>([
  [api('health'),health],[api('danmu?room=preview-room&cursor=0&limit=20'),sample],[api('qa-review/pending?includePreview=true'),pending],
  [api('tts/health'),{ok:true,voice:'dalu',circuitOpen:false}],[api('music/catalog?mode=preview_offline'),catalog],
  [api('music/requests?cursor=0&limit=20'),{ok:true,mode:'preview_offline',cursor:'1',items:[request,request,{...request,eventId:'danger',riskTags:['command_like']},{...request,eventId:'real',isPreview:false}]}],
  [api('archive/stats'),archive],
  [api('feedback?cursor=0&limit=20'),{ok:true,mode:'preview_offline',cursor:'1',items:[feedback,feedback,{...feedback,eventId:'untrusted',feedbackExcerpt:'https://example.invalid'}]}],
]);
const signal=()=>new AbortController().signal;
test('worker only reads pinned v1.3 preview routes and strips credentials, pending text, media URLs, archive paths and raw event data',async()=>{
  const calls:string[]=[];
  const c=legacyReader(async()=>key,async(url,init)=>{
    assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
    assert.equal((init.headers as Record<string,string>)['X-Local-Token'],key);calls.push(url);
    return answer(fixture.get(url));
  },()=>now,proof);
  const r=await c.read(signal());
  assert.deepEqual(calls,[...fixture.keys()]);
  assert.equal(r.batch?.events.length,1);assert.equal(r.pending,1);assert.equal(r.blocked,1);assert.equal(r.dalu,'ready');
  assert.deepEqual(r.details?.catalog,[{id:track.trackId,title:'本机授权夜曲',durationSec:185,lrcAvailable:true}]);
  assert.deepEqual(r.details?.requests,[{intent:'request_song',title:'夜曲',matchedCount:1}]);
  assert.deepEqual(r.details?.feedback,[{kind:'feature',text:'希望加更多桌面摆件'}]);
  assert.deepEqual(r.details?.archive,{total:2,approved:1,songRequests:1,feedback:1});
  const exposed=JSON.stringify(r);
  assert.ok(!exposed.includes(key)&&!exposed.includes('取密码')&&!exposed.includes('SECRET')&&!exposed.includes(sha));
});
test('no token, unavailable health, real mode, recording, outbound enabled or takeover cannot poll preview content',async()=>{
  let calls=0;
  const missing=legacyReader(async()=>null,async()=>{calls++;return answer(health);},()=>now,proof);
  assert.equal((await missing.read(signal())).status,'blocked');assert.equal(calls,0);
  for(const extra of [{mode:'live_readonly'},{recordingEnabled:true},{outboundDanmuEnabled:true},{takeoverLocked:true},{complianceHealthy:false}]){
    const routes:string[]=[];
    const r=await legacyReader(async()=>key,async(url)=>{routes.push(url);return answer({...health,...extra});},()=>now,proof).read(signal());
    assert.equal(r.status,'blocked');assert.equal(r.takeover,true);assert.equal(r.batch,null);assert.equal(r.details,null);
    assert.deepEqual(routes,[api('health')]);
  }
  const missingHealth=await legacyReader(async()=>key,async()=>new Response(null,{status:404}),()=>now,proof).read(signal());
  assert.equal(missingHealth.status,'retry');assert.equal(missingHealth.batch,null);
});
test('QA takeover race clears previously returned feed and stops before Dalu, music, archive or feedback',async()=>{
  const calls:string[]=[];
  const r=await legacyReader(async()=>key,async url=>{
    calls.push(url);return answer(url.includes('/qa-review')?{...pending,takeoverLocked:true}:fixture.get(url));
  },()=>now,proof).read(signal());
  assert.equal(r.takeover,true);assert.equal(r.batch,null);assert.equal(r.details,null);
  assert.deepEqual(calls,[...fixture.keys()].slice(0,3));
});
test('oversize catalog or non-preview aggregate payload cannot reach the private console',async()=>{
  const r=await legacyReader(async()=>key,async url=>url.includes('/music/catalog')
    ?answer({...catalog,padding:'x'.repeat(550_000)}):
      answer(url.includes('/archive')?{...archive,isPreview:false}:fixture.get(url)),()=>now,proof).read(signal());
  assert.equal(r.details?.catalog,null);assert.equal(r.details?.archive,null);
  assert.equal(r.details?.requests[0]?.matchedCount,0);
});
test('operator grant digest mismatch excludes the track even when a loopback server marks it liveAllowed',async()=>{
  const r=await legacyReader(async()=>key,async url=>answer(fixture.get(url)),()=>now,async()=>[
    {id:track.trackId,title:'本机授权夜曲',sha256:'c'.repeat(64)},
  ]).read(signal());
  assert.deepEqual(r.details?.catalog,[]);
  assert.equal(r.details?.requests[0]?.matchedCount,0);
});

test('production preview can show advisory suggestions without fetching the old song catalog or checking local track files',async()=>{
  let oldGrants=0;
  const calls:string[]=[];
  const live=new CompanionPreviewReader(async()=>key,async url=>{
    calls.push(url);return answer(fixture.get(url));
  },()=>now,async()=>{oldGrants++;return proof();});
  const r=await live.read(signal());
  assert.equal(r.status,'ready');
  assert.equal(oldGrants,0);
  assert.ok(calls.every(url=>!url.includes('/music/catalog')));
  assert.equal(r.details?.catalog,null);
  assert.deepEqual(r.details?.requests.map(row=>row.title),['夜曲']);
});
