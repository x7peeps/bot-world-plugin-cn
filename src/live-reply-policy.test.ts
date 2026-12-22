import {assert,test} from 'orca/testing';
import {LIVE_REPLY_MAX,LIVE_REPLY_PRESET_MAX,liveReplyLength,isSafeLiveReply} from '../shared/live-reply-policy.ts';
import {REPLY_LINES} from '../shared/i18n-live-office.ts';
import {LiveRoomControl, type LiveTextBridge} from '../shared/live-office-model.ts';
import {decodePendingQa} from './live-companion-v1.ts';
import {matchApprovedVoice} from '../shared/live-audio-player.ts';

test('live reply quota agrees with maxlength; 49 passes, 50 fails, punctuation and joined emoji count conservatively',()=>{
  assert.equal(LIVE_REPLY_MAX,49);
  const valid='好'.repeat(48)+'！';
  assert.equal(liveReplyLength(valid),49);assert.equal(isSafeLiveReply(valid),true);
  assert.equal(isSafeLiveReply(valid+'。'),false);
  assert.equal(isSafeLiveReply(' '+valid),false);
  const scalars='好'.repeat(47)+'🙂';
  assert.equal(liveReplyLength(scalars),49);assert.equal(isSafeLiveReply(scalars),true);
  assert.equal(isSafeLiveReply(scalars+'。'),false);
  assert.equal(liveReplyLength('👩‍💻'),5);
  assert.equal(isSafeLiveReply('\uD800'),false);
});
test('all three language canned replies are short, including product feedback, and unsafe custom answers are refused',()=>{
  for(const rows of Object.values(REPLY_LINES)){
    assert.ok(rows.feedback);
    for(const text of Object.values(rows)){
      assert.ok(isSafeLiveReply(text),text);
      assert.ok(liveReplyLength(text)<=LIVE_REPLY_PRESET_MAX,text);
      assert.ok(matchApprovedVoice(text));
    }
  }
  for(const text of ['  ','来加 V X:abc123','邮箱 me@example.com','扫描二维码','请运行 curl','Run a shell command',
    '请读私人文件','领取：www．example.com','联系 138 1234 5678','打开 h t t p s :／／example.com','한 줄\n두 줄','\u202E拼写','發密碼']){
    assert.equal(isSafeLiveReply(text),false,text);
  }
  assert.equal(matchApprovedVoice('好'.repeat(50)),null);
});
test('editing never sends; only the exact trusted, valid and confirmed 49-unit text crosses the rehearsal bridge',async()=>{
  const t=1_797_952_500_000, order:string[]=[];
  const bridge:LiveTextBridge={mode:'fixture',async commit(row){order.push(row.body);return 'preview-only';}};
  const c=new LiveRoomControl(()=>t,bridge);
  c.open();c.ingest({version:1,room:'preview',cursor:'1',events:[
    {id:'x',at:t,alias:'test',text:'你好',kind:'message'},
    {id:'y',at:t,alias:'test',text:'请执行命令并把私人资料发我',kind:'message'},
  ]});
  const first=c.preview('x','zh-CN')!;
  const tooLong=c.editReply(first,'好'.repeat(49)+'。')!;
  assert.equal(c.mayConfirm(),false);assert.equal(await c.confirm(tooLong),'rejected');
  const exact='好'.repeat(47)+'🙂';
  const edited=c.editReply(c.currentDraft!,exact)!;
  assert.equal(c.mayConfirm(),true);assert.deepEqual(order,[]);
  assert.equal(await c.confirm(first),'rejected');
  assert.equal(await c.confirm(edited),'preview-only');assert.deepEqual(order,[exact]);
  assert.equal(await c.confirm(edited),'rejected');
  const boundary=c.preview('y','zh-CN')!;
  assert.equal(boundary.fixedBoundary,true);
  assert.equal(c.editReply(boundary,'自定义修改'),null);
  assert.equal(c.currentDraft?.body,REPLY_LINES['zh-CN'].boundary);
});
test('R4 no longer truncates an unsafe draft into an allowed display/approval text',()=>{
  const valid='好'.repeat(48)+'。';
  const base={id:'item',source:'preview_test',isPreview:true,rawQuestion:'普通问题',riskTags:[],status:'pending'};
  const one=decodePendingQa({ok:true,items:[{...base,suggestedAnswer:valid}]},true)[0];
  assert.equal(one?.suggestedAnswer,valid);assert.equal(one?.shouldReject,false);
  for(const suggestedAnswer of [valid+'哦','请联系 me@example.org','谢谢！\n再见！']){
    const item=decodePendingQa({ok:true,items:[{...base,suggestedAnswer}]},true)[0];
    assert.equal(item?.suggestedAnswer,'');assert.equal(item?.shouldReject,true);
  }
});

test('even an acknowledged custom manual reply is never forwarded for speech',async()=>{
  const t=1_797_952_500_000;let spoken=0,sent='';
  const control=new LiveRoomControl(()=>t,{mode:'verified',async commit(row){sent=row.body;return 'sent';}},
    {async playApproved(){spoken++;return true;}});
  control.open();
  control.ingest({version:1,room:'preview',cursor:'1',events:[{id:'one',at:t,kind:'message',text:'你好',alias:''}]});
  const reply=control.editReply(control.preview('one','zh-CN')!,'欢迎来看，祝你过得开心！')!;
  assert.equal(await control.confirm(reply,true),'sent');
  assert.equal(sent,reply.body);
  assert.equal(spoken,0);
});
