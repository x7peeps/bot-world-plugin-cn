import {assert,test} from 'orca/testing';
import {RoomThanksInbox,RoomThanksPhrases,ROOM_THANKS_ROWS,roomThanksSpeech,thanksGatewayRequest,THANKS_TEMPLATE_REVISION} from '../shared/room-thanks.ts';
const now=1797988255147,viewer='0123456789abcdef0123456789abcdef',other='fedcba9876543210fedcba9876543210';
const event=(kind:'enter'|'like'|'gift'|'danmu'|'follow'|'share',n:number,at:number,extra={})=>({
 kind,eventId:'ax-'+(kind==='danmu'?'dm':kind)+'-'+String(n).padStart(5,'0'),at,...extra,
});
test('stable viewer events merge across categories for 60 seconds, preserving real verified count and safe name',()=>{
 const inbox=new RoomThanksInbox();inbox.start(now);
 assert.equal(inbox.offer(event('like',1,now+10,{stableViewer:true,viewerAlias:viewer,verifiedCount:2,nicknameApproved:true,nickname:'小鱼'}),now+10),'queued');
 assert.equal(inbox.offer(event('like',2,now+20,{stableViewer:true,viewerAlias:viewer,verifiedCount:1}),now+20),'merged');
 assert.equal(inbox.offer(event('like',2,now+20,{stableViewer:true,viewerAlias:viewer,verifiedCount:1}),now+21),'duplicate');
 assert.equal(inbox.take(now+1199),null);
 const batch=inbox.take(now+1400);assert.ok(batch);
 assert.equal(batch!.likeCount,3);assert.equal(batch!.nickname,'小鱼');
 assert.equal(batch!.kinds.join(','),'like');assert.doesNotMatch(JSON.stringify(batch),new RegExp(viewer));
 assert.equal(inbox.offer(event('gift',3,now+3000,{stableViewer:true,viewerAlias:viewer}),now+3000),'cooldown');
 assert.equal(inbox.offer(event('gift',4,now+3001,{stableViewer:true,viewerAlias:other}),now+3001),'queued');
 assert.ok(inbox.take(now+4500));
 assert.equal(inbox.offer(event('danmu',5,now+62000,{stableViewer:true,viewerAlias:viewer}),now+62000),'queued');
});
test('legacy source is grouped by category only and never fabricates exact participant counts or public identities',()=>{
 const inbox=new RoomThanksInbox();inbox.start(now);
 assert.equal(inbox.offer(event('like',1,now+10,{viewerAlias:'abc012345678',verifiedCount:3,nicknameApproved:true,nickname:'安全'}),now+10),'queued');
 assert.equal(inbox.offer(event('like',2,now+15,{nicknameApproved:true,nickname:'另一个',verifiedCount:5}),now+15),'merged');
 const batch=inbox.take(now+1500);assert.ok(batch);
 assert.equal(batch!.likeCount,undefined);assert.equal(batch!.nickname,undefined);
 assert.equal(inbox.offer(event('like',3,now+2000),now+2000),'cooldown');
 inbox.stop();assert.equal(inbox.take(now+3000),null);
 assert.equal(inbox.offer(event('gift',4,now+5000),now+5000),'rejected');
 inbox.start(now+8000);
 assert.equal(inbox.offer(event('gift',4,now+5000),now+8001),'rejected');
 assert.equal(inbox.offer(event('enter',5,now+8001,{stableViewer:true,viewerAlias:viewer,nicknameApproved:true,nickname:'13800138000'}),now+8001),'queued');
 const fresh=inbox.take(now+10000);assert.ok(fresh);assert.equal(fresh!.nickname,undefined);
});
test('formal v3 bank uses exact original display name and bounded spoken name, correct count ids, and recent-five cooldown',()=>{
 assert.equal(ROOM_THANKS_ROWS.length,30);
 assert.equal(ROOM_THANKS_ROWS[0].text,'感谢{name}，祝老老板发大财！');
 assert.equal(ROOM_THANKS_ROWS[29].text,'新朋友老朋友都谢谢，欢迎{name}，日子红火！');
 const three=roomThanksSpeech('thanks-08',{likes:3,nickname:'小鱼'});
 assert.equal(three?.phraseId,'thanks-08');assert.equal(three?.display,'感谢小鱼连赞×3，祝老板发大财，好运连连！');
 assert.equal(three?.speech,'感谢小鱼三连赞，祝老板发大财，好运连连！');
 assert.equal(roomThanksSpeech('thanks-08',{likes:1}),null);assert.equal(roomThanksSpeech('thanks-08'),null);
 assert.equal(roomThanksSpeech('thanks-07',{likes:2})?.speech,'感谢老铁连赞两次，祝老板发大财，好运连连！');
 assert.equal(roomThanksSpeech('thanks-09',{likes:5})?.speech,'感谢老铁连赞五次，祝老板发大财，好运连连！');
 assert.equal(roomThanksSpeech('thanks-10',{likes:11})?.speech,'感谢老铁连赞好几次，祝老板发大财，好运连连！');
 assert.equal(roomThanksSpeech('thanks-01')?.speech,'感谢老铁，祝老老板发大财！');
 assert.equal(roomThanksSpeech('thanks-02',{nickname:'星星✨'})?.display,'欢迎星星✨来到直播间，祝您天天开心！');
 assert.equal(roomThanksSpeech('thanks-02',{nickname:'星星✨'})?.speech,'欢迎星星来到直播间，祝您天天开心！');
 assert.equal(roomThanksSpeech('thanks-01',{nickname:'12345678900'})?.display,'感谢老铁，祝老老板发大财！');
 const long=roomThanksSpeech('thanks-01',{nickname:'银河漫游快乐星球旅行日记'});
 assert.equal(long?.display,'感谢银河漫游快乐星球旅行日记，祝老老板发大财！');
 assert.equal(long?.speech,'感谢老铁，祝老老板发大财！');
 const phrases=new RoomThanksPhrases(()=>0),chosen:string[]=[];
 for(let i=0;i<12;i++){
  const line=phrases.pick({kind:'enter',kinds:['enter'],at:now+i});
  if(!line)continue;
  assert.ok(!chosen.slice(-5).includes(line.cooldownId));chosen.push(line.cooldownId);
  assert.ok(line.speech.length<=49&&line.display.length<=49);
  assert.notEqual(line.baseId,'thanks-26','do not invent returning viewer');
  assert.notEqual(line.baseId,'thanks-23','do not invent sustained interaction');
 }
 assert.ok(chosen.length>=6);
 const mixed=new RoomThanksPhrases(()=>0).pick({kind:'gift',kinds:['like','gift'],at:now});
 assert.ok(mixed);assert.ok(['thanks-01','thanks-04','thanks-24'].includes(mixed!.baseId));
 const comment=new RoomThanksPhrases(()=>0).pick({kind:'danmu',kinds:['danmu'],at:now});
 assert.ok(comment);assert.notEqual(comment!.baseId,'thanks-14');
});
test('named or cached variant is never sent unless gateway explicitly declares exact v3 capability and category',()=>{
 const batch={kind:'enter',kinds:['enter'],at:now,nickname:'小鱼'} as const;
 const phrase=new RoomThanksPhrases(()=>0).pick(batch)!;assert.ok(phrase);
 assert.equal(thanksGatewayRequest(phrase,batch,undefined),null);
 assert.equal(thanksGatewayRequest(phrase,batch,{revision:'old',kinds:['welcome'],named:true}),null);
 assert.equal(thanksGatewayRequest(phrase,batch,{revision:THANKS_TEMPLATE_REVISION,kinds:['gift'],named:true}),null);
 assert.equal(thanksGatewayRequest(phrase,batch,{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:false}),null);
 const req=thanksGatewayRequest(phrase,batch,{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true});assert.ok(req);
 assert.equal(req?.name,'小鱼');assert.equal(req?.templateRevision,THANKS_TEMPLATE_REVISION);
 assert.equal(req?.text,phrase.speech);assert.equal(req?.kind,'welcome');
 assert.equal(thanksGatewayRequest({...phrase,speech:'不属于模板的自由文本'},batch,{revision:THANKS_TEMPLATE_REVISION,kinds:['welcome'],named:true}),null);
});

test('an approved stable room name may be remembered without leaking it to an unapproved new viewer or after revocation',()=>{
 const inbox=new RoomThanksInbox();inbox.start(now);
 inbox.offer(event('enter',1,now+10,{stableViewer:true,viewerAlias:viewer,nicknameApproved:true,nickname:'小鱼'}),now+10);
 assert.equal(inbox.take(now+1400)?.nickname,'小鱼');
 inbox.offer(event('gift',2,now+63000,{stableViewer:true,viewerAlias:viewer}),now+63000);
 assert.equal(inbox.take(now+64400)?.nickname,'小鱼');
 inbox.offer(event('enter',3,now+65000,{stableViewer:true,viewerAlias:other}),now+65000);
 assert.equal(inbox.take(now+66400)?.nickname,undefined);
 inbox.anonymize();
 inbox.offer(event('like',4,now+126000,{stableViewer:true,viewerAlias:viewer}),now+126000);
 assert.equal(inbox.take(now+127400)?.nickname,undefined);
});

test('one anonymous verified delta may show that single event count, not a person count or sum of weak events',()=>{
 const inbox=new RoomThanksInbox();inbox.start(now);
 const single=event('like',1,now+10,{verifiedCount:3});
 assert.equal(inbox.offer(single,now+10),'queued');assert.equal(inbox.offer(single,now+11),'duplicate');
 const batch=inbox.take(now+1400)!;assert.equal(batch.likeCount,3);assert.equal(batch.nickname,undefined);assert.equal(batch.cacheSubject,undefined);assert.equal(batch.multipleLikes,undefined);
 inbox.offer(event('like',2,now+62000,{verifiedCount:3}),now+62000);inbox.offer(event('like',3,now+62500,{verifiedCount:4}),now+62500);
 const merged=inbox.take(now+64000)!;assert.equal(merged.likeCount,undefined);assert.equal(merged.multipleLikes,undefined);
 inbox.offer(event('like',4,now+125000,{verifiedCount:3}),now+125000);inbox.offer(event('like',5,now+125200,{}),now+125200);
 assert.equal(inbox.take(now+127000)?.likeCount,undefined);
});
