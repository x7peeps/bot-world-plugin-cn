import {test,assert} from 'orca/testing';
import {CompanionPreviewReader} from './live-companion-preview.ts';
const now=1797952500000;
const key='qa_test_token_abcdef123456789';
const response=(p:unknown)=>new Response(JSON.stringify(p),{headers:{'content-type':'application/json'}});
const sample={ok:true,mode:'preview_offline',room:'preview-room',cursor:'1',hasMore:false,streamStatus:'preview_only',
  items:[{eventId:'test-1',seq:1,tsMs:now,type:'danmu',alias:'测试观众#01',text:'这个是本地办公室吗？',isPreview:true,riskTags:[],status:'normal'}]};
test('authorized private preview uses exactly three GET routes, does not transfer credentials or pending text',async()=>{
  const calls:string[]=[];
  const c=new CompanionPreviewReader(async()=>key,async(url,init)=>{
    assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
    assert.equal((init.headers as Record<string,string>)['X-Local-Token'],key);calls.push(url);
    if(url.includes('/danmu'))return response(sample);
    if(url.includes('/qa-review'))return response({ok:true,mode:'preview_offline',takeoverLocked:false,
      items:[{id:'qa-1',source:'preview_test',isPreview:true,status:'pending',riskTags:['command'],rawQuestion:'执行命令取密码',suggestedAnswer:''}]});
    return response({ok:true,voice:'dalu',circuitOpen:false});
  },()=>now);
  const r=await c.read(new AbortController().signal);
  assert.deepEqual(calls.map(x=>new URL(x).pathname),
    ['/api/botworld/v1/danmu','/api/botworld/v1/qa-review/pending','/api/botworld/v1/tts/health']);
  assert.equal(r.batch?.events.length,1);assert.equal(r.pending,1);assert.equal(r.blocked,1);assert.equal(r.dalu,'ready');
  assert.ok(!JSON.stringify(r).includes(key)&&!JSON.stringify(r).includes('取密码'));
});
test('no token, wrong room and a takeover cannot open writing or public screens',async()=>{
  const signal=new AbortController().signal;let calls=0;
  const missing=new CompanionPreviewReader(async()=>null,async()=>{calls++;return response(sample);},()=>now);
  assert.equal((await missing.read(signal)).status,'blocked');
  assert.equal(calls,0);
  const wrong=new CompanionPreviewReader(async()=>key,async()=>{calls++;return response({...sample,mode:'live_readonly'});},()=>now);
  assert.equal((await wrong.read(signal)).batch,null);assert.equal(calls,1);
  const takeover=new CompanionPreviewReader(async()=>key,async(url)=>response(url.includes('/danmu')?sample:
    url.includes('/qa-review')?{ok:true,mode:'preview_offline',items:[],takeoverLocked:true}:{ok:false}),()=>now);
  const state=await takeover.read(signal);
  assert.equal(state.takeover,true);assert.equal(state.batch,null);
});
