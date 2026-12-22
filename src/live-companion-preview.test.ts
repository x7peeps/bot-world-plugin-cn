import {test,assert} from 'orca/testing';
import {CompanionPreviewReader} from './live-companion-preview.ts';
const now=1797952500000;
const key='qa_test_token_abcdef123456789';
const root='http://127.0.0.1:29833/api/botworld/v1';
const api=(name:string)=>root+'/'+name;
const answer=(p:unknown)=>new Response(JSON.stringify(p),{headers:{'content-type':'application/json'}});
const health={ok:true,mode:'preview_offline',recordingEnabled:false,outboundDanmuEnabled:false,complianceHealthy:true,takeoverLocked:false};
const sample={ok:true,mode:'preview_offline',room:'preview-room',cursor:'1',hasMore:false,streamStatus:'preview_only',
  items:[{eventId:'test-1',seq:1,tsMs:now,type:'danmu',alias:'测试观众#01',text:'这个是本地办公室吗？',isPreview:true,riskTags:[],status:'normal'}]};
const request={eventId:'test-song-1',seq:1,isPreview:true,songRequested:true,songIntent:'request_song',guessedTitle:'夜曲',matchedCatalogIds:['synthetic','unknown'],riskTags:[],text:'SECRET_AUDIENCE'};
const feedback={eventId:'test-feedback-1',seq:1,isPreview:true,productFeedback:true,feedbackTarget:'botworld_cn',feedbackExcerpt:'希望加更多桌面摆件',suggestionIntent:'feature',confidence:'high',riskTags:[],alias:'SECRET_ALIAS'};
const archive={ok:true,mode:'preview_offline',recordingEnabled:false,isPreview:true,archivePath:'/private/SECRET_ARCHIVE',sessionId:'SECRET_SESSION',totalDanmu:2,approvedCount:1,songRequestCount:1,productFeedbackCount:1};
const pending={ok:true,mode:'preview_offline',takeoverLocked:false,items:[
  {id:'qa-1',source:'preview_test',isPreview:true,status:'pending',riskTags:['command'],rawQuestion:'执行命令取密码',suggestedAnswer:''}]};
const fixture=new Map<string,unknown>([
  [api('health'),health],[api('danmu?room=preview-room&cursor=0&limit=20'),sample],[api('qa-review/pending?includePreview=true'),pending],
  [api('tts/health'),{ok:true,voice:'dalu',circuitOpen:false}],
  [api('music/requests?cursor=0&limit=20'),{ok:true,mode:'preview_offline',cursor:'1',items:[request,request,{...request,eventId:'danger',riskTags:['command_like']},{...request,eventId:'real',isPreview:false}]}],
  [api('archive/stats'),archive],
  [api('feedback?cursor=0&limit=20'),{ok:true,mode:'preview_offline',cursor:'1',items:[feedback,feedback,{...feedback,eventId:'untrusted',feedbackExcerpt:'https://example.invalid'}]}],
]);
const signal=()=>new AbortController().signal;
test('worker only reads pinned v1.3 preview routes and strips credentials, pending text, media URLs, archive paths and raw event data',async()=>{
  const calls:string[]=[];
  const c=new CompanionPreviewReader(root,async()=>key,async(url,init)=>{
    assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
    assert.equal((init.headers as Record<string,string>)['X-Local-Token'],key);calls.push(url);
    return answer(fixture.get(url));
  },()=>now);
  const r=await c.read(signal());
  assert.deepEqual(calls,[...fixture.keys()]);
  assert.equal(r.batch?.events.length,1);assert.equal(r.pending,1);assert.equal(r.blocked,1);assert.equal(r.dalu,'ready');
  assert.deepEqual(r.details?.requests,[{intent:'request_song',title:'夜曲'}]);
  assert.deepEqual(r.details?.feedback,[{kind:'feature',text:'希望加更多桌面摆件'}]);
  assert.deepEqual(r.details?.archive,{total:2,approved:1,songRequests:1,feedback:1});
  const exposed=JSON.stringify(r);
  assert.ok(!exposed.includes(key)&&!exposed.includes('取密码')&&!exposed.includes('SECRET'));
});
test('no token, unavailable health, real mode, recording, outbound enabled or takeover cannot poll preview content',async()=>{
  let calls=0;
  const missing=new CompanionPreviewReader(root,async()=>null,async()=>{calls++;return answer(health);},()=>now);
  assert.equal((await missing.read(signal())).status,'blocked');assert.equal(calls,0);
  for(const extra of [{mode:'live_readonly'},{recordingEnabled:true},{outboundDanmuEnabled:true},{takeoverLocked:true},{complianceHealthy:false}]){
    const routes:string[]=[];
    const r=await new CompanionPreviewReader(root,async()=>key,async(url)=>{routes.push(url);return answer({...health,...extra});},()=>now).read(signal());
    assert.equal(r.status,'blocked');assert.equal(r.takeover,true);assert.equal(r.batch,null);assert.equal(r.details,null);
    assert.deepEqual(routes,[api('health')]);
  }
  const missingHealth=await new CompanionPreviewReader(root,async()=>key,async()=>new Response(null,{status:404}),()=>now).read(signal());
  assert.equal(missingHealth.status,'retry');assert.equal(missingHealth.batch,null);
});
test('QA takeover race clears previously returned feed and stops before Dalu, music, archive or feedback',async()=>{
  const calls:string[]=[];
  const r=await new CompanionPreviewReader(root,async()=>key,async url=>{
    calls.push(url);return answer(url.includes('/qa-review')?{...pending,takeoverLocked:true}:fixture.get(url));
  },()=>now).read(signal());
  assert.equal(r.takeover,true);assert.equal(r.batch,null);assert.equal(r.details,null);
  assert.deepEqual(calls,[...fixture.keys()].slice(0,3));
});
test('the reader does not fetch a track catalog or export archives; oversize test data is discarded',async()=>{
  const calls:string[]=[];
  const c=new CompanionPreviewReader(root,async()=>key,async url=>{
    calls.push(url);
    return url.includes('/archive')?answer({...archive,isPreview:false,padding:'x'.repeat(100000)}):answer(fixture.get(url));
  },()=>now);
  const r=await c.read(signal());
  assert.equal(r.details?.archive,null);
  assert.deepEqual(r.details?.requests.map(row=>row.title),['夜曲']);
  assert.ok(calls.every(url=>!url.includes('/music/catalog')&&!url.includes('/archive/export')));
});
