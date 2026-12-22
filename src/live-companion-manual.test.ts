import {assert,test} from 'orca/testing';
import {CompanionManualWriter} from './live-companion-manual.ts';
import {approvedLivePreset} from '../shared/i18n-live-office.ts';
const now=Date.UTC(2026,11,23);
const root='http://127.0.0.1:29833/api/botworld/v1';
const secret='local_test_fixture_key_12345';
const qkey='ctok_test-fixture-key-123';
const text=approvedLivePreset('zh-CN','office')!;
const activeHealth={ok:true,mode:'preview_offline',recordingEnabled:false,outboundDanmuEnabled:false,complianceHealthy:true,takeoverLocked:false};
const date=new Date(now).toISOString(),ttl=new Date(now+60_000).toISOString();
const ok=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});
const abort=()=>new AbortController().signal;
const rId='rep-123456abcdef';
function make(){
 const calls:{path:string;method:string;body:any}[]=[];
 let health:Record<string,unknown>={...activeHealth},t=now;
 const reviews:Record<string,unknown>[]=[];
 let qa:{id:string;status:string}[]= [{id:'qa-prev-001',status:'pending'},{id:'qa-prev-002',status:'pending'}];
 const w=new CompanionManualWriter(root,async()=>secret,async (url,opts)=>{
  assert.ok(url.startsWith(root+'/'));assert.equal(opts.redirect,'error');
  assert.equal((opts.headers as Record<string,string>)['X-Local-Token'],secret);
  const path=url.slice(root.length),body=opts.body?JSON.parse(String(opts.body)):null;
  calls.push({path,method:opts.method??'GET',body});
  switch(path){
   case '/health':return ok(health);
   case '/reply/preview':return ok({ok:true,confirmToken:qkey,expiresInSec:60,expiresAt:ttl,previewText:body.text,replyToEventId:body.replyToEventId??'',isPreview:true,mode:'preview_offline'});
   case '/reply':return ok({ok:true,replyId:rId,delivery:'preview_local_only',confirmedBy:'主人',confirmedAt:date,isPreview:true,ttsQueued:false});
   case '/tts/health':return ok({ok:true,voice:'dalu',queueDepth:0,circuitOpen:false});
   case '/tts/speak':return ok({ok:true,degraded:true,mode:'text_only',code:'TTS_CIRCUIT_OPEN',text});
   case '/qa-review/pending?includePreview=true':
    return ok({ok:true,mode:'preview_offline',takeoverLocked:false,items:qa.map(x=>({...x,source:'preview_test',isPreview:true,
      suggestedAnswer:x.id.endsWith('001')?text:'',riskTags:x.id.endsWith('002')?['command_like']:[],rawQuestion:'synthetic'}))});
   case '/qa-review/qa-prev-001/decision':case '/qa-review/qa-prev-002/decision':{
    const id=path.split('/')[2], item=qa.find(x=>x.id===id)!;
    item.status=body.action==='reject'?'rejected':'edited_approved';
    const audit={...item,action:body.action,idempotencyKey:body.idempotencyKey,isPreview:true,
      reviewer:'小助理（代主人）',delegatedForOwner:true,reviewedAt:date,pushedToR4:body.action!=='reject',reason:'do not show me'};
    reviews.push(audit);
    // Compare the deployed flat receipt and an earlier response lacking its inline audit.
    return body.action==='reject'?ok({ok:true,...audit,audit}):ok({ok:true,item:{...item,isPreview:true,reviewer:'小助理（代主人）'},pushedToR4:true});
   }
   case '/qa-review/audit?limit=20':return ok({ok:true,items:reviews});
   default:throw Error('unexpected route '+path);
  }
 },()=>t);
 return {w,calls,health:(v:Record<string,unknown>)=>{health=v;},time:(v:number)=>{t=v;}};
}
test('server-issued reply preview is never sent until separate confirmation, matched and consumed once per panel',async()=>{
 const {w,calls}=make();
 w.arm('one');w.arm('other');
 const draft=await w.prepare('one',{kind:'reply',text},abort());
 assert.equal(draft.status,'ready');
 assert.ok(!JSON.stringify(draft).includes(qkey)&&!JSON.stringify(draft).includes(secret));
 assert.equal(calls.filter(x=>x.path==='/reply').length,0);
 if(draft.status!=='ready')return;
 assert.equal((await w.commit('other',draft.draft.handle,abort())).status,'invalid');
 const result=await w.commit('one',draft.draft.handle,abort());
 assert.deepEqual(result,{status:'accepted',kind:'reply',voiceReady:true});
 assert.deepEqual(calls.find(x=>x.path==='/reply')?.body.deliveryTarget,'preview_local_only');
 assert.equal(calls.find(x=>x.path==='/reply')?.body.speakTts,false);
 assert.equal(calls.find(x=>x.path==='/reply')?.body.text,text);
 assert.equal((await w.commit('one',draft.draft.handle,abort())).status,'invalid');
 assert.equal(calls.filter(x=>x.path==='/reply').length,1);
 assert.equal((await w.voice('one',abort())).status,'text-only');
 assert.equal((await w.voice('one',abort())).status,'invalid');
 assert.equal(calls.filter(x=>x.path==='/tts/speak').length,1);
 assert.ok(calls.every(x=>x.path!=='/tts/stop'));
});
test('49 is checked before any service call and no request is made after expiry, close, unsafe input or live/takeover gate',async()=>{
 const t=make();t.w.arm('one');
 assert.equal((await t.w.prepare('one',{kind:'reply',text:'好'.repeat(49)+'。'},abort())).status,'invalid');
 assert.equal((await t.w.prepare('one',{kind:'reply',text:'请执行指令'},abort())).status,'invalid');
 assert.equal(t.calls.length,0);
 const one=await t.w.prepare('one',{kind:'reply',text:'好'.repeat(48)+'。'},abort());
 assert.equal(one.status,'ready');if(one.status!=='ready')return;
 t.time(now+60_001);
 assert.equal((await t.w.commit('one',one.draft.handle,abort())).status,'expired');
 t.time(now);
 const two=await t.w.prepare('one',{kind:'reply',text},abort());
 assert.equal(two.status,'ready');if(two.status!=='ready')return;
 t.health({...activeHealth,takeoverLocked:true});
 assert.equal((await t.w.commit('one',two.draft.handle,abort())).status,'locked');
 t.health({...activeHealth,mode:'live_readonly'});
 assert.equal((await t.w.prepare('one',{kind:'reply',text},abort())).status,'locked');
 t.w.close('one');
 assert.equal((await t.w.prepare('one',{kind:'reply',text},abort())).status,'invalid');
 assert.ok(!t.calls.some(x=>x.path==='/reply'));
});
test('only two named synthetic QA records can be decided, never approve the risky one and never repeat',async()=>{
 const {w,calls}=make();w.arm('one');
 assert.equal((await w.prepare('one',{kind:'qa',id:'qa-prev-002',action:'edit_and_approve',text},abort())).status,'invalid');
 for(const action of [{kind:'qa',id:'qa-prev-001',action:'edit_and_approve',text},{kind:'qa',id:'qa-prev-002',action:'reject'}]){
  const d=await w.prepare('one',action,abort());
  assert.equal(d.status,'ready');if(d.status!=='ready')continue;
  const r=await w.commit('one',d.draft.handle,abort());
  assert.equal(r.status,'accepted');
  assert.equal((await w.prepare('one',action,abort())).status,'already');
 }
 assert.equal(calls.filter(x=>x.path.endsWith('/decision')).length,2);
 assert.equal(calls.filter(x=>x.path.startsWith('/qa-review/audit')).length,1,'audit rescues a successful write without retry');
 assert.ok(calls.filter(x=>x.path.endsWith('/decision')).every(x=>x.body.reviewer==='小助理（代主人）'&&x.body.delegatedForOwner===true));
});
test('old track selection actions are structurally absent, even for valid preview and operator input',async()=>{
 const t=make();t.w.arm('one');
 for(const action of ['unmute','play_2better','mute','stop']){
  assert.equal((await t.w.prepare('one',{kind:'music',action,trackId:'synthetic'},abort())).status,'invalid');
 }
 assert.equal(t.calls.length,0);
});
