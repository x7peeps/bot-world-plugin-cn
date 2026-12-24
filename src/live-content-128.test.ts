import {assert,test} from 'orca/testing';
import {approvedPublicText,readPublicDialogue} from '../shared/approved-public-content.ts';
import {readBroadcastReport} from '../shared/broadcast-report.ts';
import {decodePreviewBatch,DeliveryPreviewQueue} from './delivery-preview-bridge.ts';
import {readPreviewVisual} from '../shared/delivery-preview.ts';
import {parseQqMusic,safeQqMusic,qqMusicLook,QQ_MUSIC_TTL} from '../shared/qq-music.ts';
import {RoomVote,decodeRoomVote} from '../shared/room-vote.ts';
import {readPhotoCatalog,applyPhotoMedia,readPhotoMedia} from '../shared/photo-media.ts';
const now=1798100000000;
test('explicitly public exact text supports normal technical speech, not secrets, personal contact, system or private tool content',()=>{
 const good='The token board check passed. 修复命令提示，准备发布。';
 assert.equal(approvedPublicText(good,96),good);
 assert.equal(approvedPublicText('2026-12-24 release: 850 checks passed.',96),'2026-12-24 release: 850 checks passed.');
 for(const bad of ['password: hunter2','password is hunter2','密码为abcdef','验证码是123456','Cookie: sid=abcd','API_KEY=not-a-real-secret','验证码 123456','AppSecret: fixture','Bearer abcdef12345','手机号 13800000000','Contact name@example.com','/Users/person/private','private chat: hello','工具原始输出：hello','-----BEGIN PRIVATE KEY-----','hello\u202Eabc','name 12345678901','Authorization: Bearer abcdef12345'])assert.equal(approvedPublicText(bad,96),null,bad);
 assert.equal(readPublicDialogue({text:good,source:'approved-bot-dialogue-v1'})?.text,good);
 assert.equal(readPublicDialogue({text:good}),null);
 const report={category:'report',title:'Release notes',lines:[good]};
 assert.equal(readBroadcastReport({...report,original:true})?.lines[0],good);
 assert.equal(readBroadcastReport({...report,original:true,lines:['Cookie: sid=abc']}),null);
});
test('trusted registry permits explicit public dialogue, never unmarked/private original input or old watermark replay',()=>{
 const good='I updated the task board exactly as requested.';
 const row={seq:2,eventId:'result-2',botId:'worker-one',kind:'text',scope:'public',at:now,dialogueApproved:true,dialogue:{source:'approved-bot-dialogue-v1',text:good}};
 const b=(events:unknown[],cursor=2)=>decodePreviewBatch({source:'registered-deliverables-v1',runtimeId:'runtime-one',epoch:'demo',cursor,events},'runtime-one')!;
 const q=new DeliveryPreviewQueue();
 q.consume(b([],1),now,()=>true);
 q.consume(b([row]),now,()=>true);
 assert.equal(q.read(now,()=>true)?.dialogue?.text,good);
 assert.equal(readPreviewVisual(q.read(now,()=>true),now)?.dialogue?.text,good);
 for(const broken of [{dialogueApproved:false},{scope:'private'},{dialogue:{source:'approved-bot-dialogue-v1',text:'password=unsafe'}}]){
   assert.equal(b([{...row,...broken}]).events[0]?.dialogue,undefined);
 }
 q.reset();q.consume(b([row]),now,()=>true);assert.equal(q.read(now,()=>true),null);
});
test('two authorized lyrics are shown independently; missing, stale or malformed next text is not invented',()=>{
 const raw={ok:true,playing:true,source:'ax',reason:null,title:'Fixture title',artist:'Fixture artist',updatedAt:new Date(now).toISOString(),lyricsCurrentLine:'当前合成行',lyricsNextLine:'下一条合成行'};
 const q=parseQqMusic(raw,now,'ax');
 assert.equal('nextLine' in q&&q.nextLine,raw.lyricsNextLine);
 assert.equal(qqMusicLook(q,'zh-CN',now+400,false).lyricStrip?.next,raw.lyricsNextLine);
 assert.equal('nextLine' in parseQqMusic({...raw,lyricsCurrentLine:null},now,'ax'),false);
 assert.equal('nextLine' in parseQqMusic({...raw,lyricsNextLine:'password=secret'},now,'ax'),false);
 assert.equal(qqMusicLook(safeQqMusic(q,now+QQ_MUSIC_TTL),'en',now+QQ_MUSIC_TTL,true).lyricStrip,undefined);
});
test('poll requires verified stable room aliases, fresh literal ballots and one vote per identity',()=>{
 const vote=new RoomVote();vote.start(now);
 const row=(text:string,alias='0123456789abcdef')=>({text,voterAlias:alias,voterAliasStable:true});
 const a=decodeRoomVote(row('A'),true)!;const b=decodeRoomVote(row('B'),true)!;
 assert.ok(a&&b);assert.equal(decodeRoomVote(row('A please'),true),null);assert.equal(decodeRoomVote(row('A'),false),null);assert.equal(decodeRoomVote({text:'A',aliasHash:'0123456789ab'},true),null);
 vote.accept(a,now+1,now+1);vote.accept(b,now+2,now+2);
 vote.accept(decodeRoomVote(row('2','fedcba9876543210'),true)!,now+2,now+2);
 assert.deepEqual(vote.read(now+3),{a:1,b:1,at:now+3,active:true});
 vote.stop();assert.equal(vote.read(now+4),undefined);
});
test('owner-approved local product directory is bounded, atomic and empty is really empty',()=>{
 const raw={source:'owner-approved-product-catalog-v1',products:[{approved:true,title:'Fixture card',intro:'A real approved local test item.',pixels:'A'.repeat(1152)}]};
 const list=readPhotoCatalog(raw);assert.equal(list?.length,1);
 const saved=applyPhotoMedia(readPhotoMedia(null),{op:'catalog',products:list!});
 assert.equal(saved.mode,'custom');assert.equal(saved.products[0]?.title,'Fixture card');
 assert.equal(readPhotoCatalog({...raw,products:[{...raw.products[0],url:'https://example.invalid'}]}),null);
 assert.deepEqual(readPhotoCatalog({...raw,products:[]}),[]);
 assert.equal(applyPhotoMedia(saved,{op:'catalog',products:[]}).products.every(x=>x===null),true);
});

import {LocalReactionChannel} from './local-reaction-channel.ts';
import {safeCaptureState,idleOfflineScene} from '../shared/live-output-state.ts';
test('automatic anonymous visitors, explicit public identity reset, verified poll and immediate clear through the room channel',async()=>{
 let t=now,seq=0,stable=true,mode='live',items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(t).toISOString(),reason:null,roomStatus:mode,items,...(stable?{voteIdentity:'stable-room-person-v1',guestIdentity:'public-viewer-v1'}:{})}),{headers:{'content-type':'application/json'}}),()=>t);
 c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'});
 const entry=(type:'enter'|'danmu',fields:Record<string,unknown>={})=>({source:'webcast_mate_ax',type,eventId:'ax-'+(type==='danmu'?'dm':type)+'-'+String(++seq).padStart(5,'0'),seq,tsMs:t,aliasHash:'abcdefabcdef',nickname:'Public fixture',avatarApproved:true,avatarPixels:'A'.repeat(192),text:'A',voterAlias:'0123456789abcdef',voterAliasStable:true,...fields});
 const poll=async()=>{c.lease('operator',true);c.read();await new Promise<void>(r=>setImmediate(r));};
 assert.equal(await c.resumeDefaultRoom('operator',()=>true),true);
 assert.equal(c.guestView().showAnonymousLiveGuests,true);assert.equal(c.guestView().liveGuests,undefined);
 assert.equal(c.voteView().supported,true);assert.equal(c.setVote('other',true),false);assert.equal(c.setVote('operator',true),true);
 t+=2100;items=[entry('enter'),entry('danmu')];await poll();
 const anon=c.guestView().liveGuests?.[0];
 assert.ok(anon);assert.equal(anon.nickname,undefined);assert.equal(anon.avatar,undefined);assert.equal(anon.speech,undefined);
 assert.equal(c.voteView().view?.a,1);
 assert.equal(c.setGuests('operator',true),true);assert.equal(c.guestView().liveGuests,undefined);
 t+=2100;items=[entry('enter',{aliasHash:'fedcbafedcba'}),entry('danmu',{text:'B'}),entry('danmu',{text:'B',voterAlias:'fedcba9876543210'})];await poll();
 const pub=c.guestView().liveGuests?.[0];
 assert.ok(pub);assert.equal(pub.nickname,'Public fixture');assert.equal(pub.avatar,'A'.repeat(192));
 const scene=safeCaptureState({scene:{theme:'startup_office',connected:true,liveGuests:[pub],roomVote:c.voteView().view}},t).scene;
 assert.deepEqual(scene.roomVote,{a:1,b:1,at:t,active:true});
 assert.doesNotMatch(JSON.stringify(scene),/voterAlias|aliasHash|fedcba9876543210/);
 assert.equal(idleOfflineScene(scene).roomVote,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},t,true).scene.roomVote,undefined);
 assert.equal(c.setGuests('operator',false),true);assert.equal(c.guestView().liveGuests,undefined);
 t+=2100;items=[entry('enter')];await poll();assert.equal(c.guestView().liveGuests,undefined);
 t+=2100;stable=false;items=[];await poll();assert.equal(c.voteView().view,undefined);
 t+=2100;mode='idle';await poll();assert.equal(c.guestView().liveGuests,undefined);
 c.dispose();
});

test('report original marker cannot bypass publisher approval and credential or internal identifier rejection',()=>{
 const base={seq:1,eventId:'public-report-1',botId:'fixture-author',kind:'report',scope:'public',at:now,reportApproved:true};
 const original={category:'report',title:'Development notes',lines:['We tested the token board and command label.'],original:true};
 const read=(row:unknown)=>decodePreviewBatch({source:'registered-deliverables-v1',runtimeId:'fixture-runtime',epoch:'fixture-epoch',cursor:1,events:[row]},'fixture-runtime')?.events[0]?.report;
 assert.equal(read({...base,report:original}),undefined);
 assert.equal(read({...base,reportOriginalApproved:true,report:original})?.lines[0],original.lines[0]);
 for(const text of ['A message contained Cookie: session=secret','The internal runtime is fixture-runtime.']){
  assert.equal(read({...base,reportOriginalApproved:true,report:{...original,lines:[text]}}),undefined);
 }
});

import {broadcastReportDuration} from '../shared/broadcast-report.ts';
test('longer approved originals remain readable without changing legacy report timing',()=>{
 const original=readBroadcastReport({category:'report',title:'Test',lines:['字'.repeat(96),'句'.repeat(96),'文'.repeat(96)],original:true})!;
 assert.equal(broadcastReportDuration(original),30_000);
 assert.equal(broadcastReportDuration({category:'report',title:'Test',lines:['Okay.']}),8_000);
});

test('fresh audience welcome survives owner greeting and competing gift, with one consented audio group after cooldown',async()=>{
 let t=now,seq=0,items:unknown[]=[],roomStatus='live';
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(t).toISOString(),roomStatus,reason:null,items}),{headers:{'content-type':'application/json'}}),()=>t);
 c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'});
 const row=(type:string,aliasHash='abcdefabcdef')=>({eventId:'ax-'+type+'-'+String(++seq).padStart(5,'0'),seq,tsMs:t,type,source:'webcast_mate_ax',aliasHash});
 const step=async(advance=2100,events?:()=>unknown[])=>{t+=advance;if(events)items=events();c.lease('owner',true);c.read();await new Promise<void>(r=>setImmediate(r));};
 assert.equal(await c.resumeDefaultRoom('owner',()=>true),true);
 assert.equal(c.greetOwnerVisual('owner'),true);
 assert.equal(c.authorizeAutomaticVoice('owner','control',['welcome','gift']),true);
 assert.equal(c.welcomeOwner('owner','control'),true);
 assert.equal(c.nextAutomaticVoice('owner','control')?.kind,'welcome');
 await step(2100,()=>[row('enter'),row('gift')]);
 assert.equal(c.read()?.kind,'gift');
 assert.equal(c.publicViewerWelcome()?.startsAt,t);
 assert.equal(c.guestView().liveGuests?.length,1);
 assert.equal(c.nextAutomaticVoice('owner','control')?.kind,'gift');
 assert.equal(c.nextAutomaticVoice('owner','control'),null);
 const scene=safeCaptureState({scene:{theme:'startup_office',connected:true,viewerWelcome:c.publicViewerWelcome(),reaction:c.read()}},t).scene;
 assert.equal(scene.viewerWelcome?.kind,'enter');assert.equal(scene.reaction?.kind,'gift');
 assert.equal(idleOfflineScene(scene).viewerWelcome,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},t,true).scene.viewerWelcome,undefined);
 // Advance fresh packets across both cooldowns, even without another entry.
 for(let i=0;i<7;i++)await step();
 assert.equal(c.nextAutomaticVoice('owner','control')?.kind,'welcome');
 assert.equal(c.nextAutomaticVoice('owner','control'),null);
 await step(2100,()=>[row('enter','abcdefabcdeb')]);
 assert.equal(c.publicViewerWelcome()?.startsAt,t);
 assert.equal(c.transferAutomaticOwner('background'),true);
 assert.equal(c.guestView().liveGuests?.length,2);
 assert.equal(c.nextAutomaticVoice('background','control'),null);
 t+=2100;items=[row('enter','abcdefabcdec')];c.read();await new Promise<void>(r=>setImmediate(r));
 assert.ok(c.guestView().liveGuests?.length);
 assert.equal(c.transferAutomaticOwner('owner'),true);
 assert.equal(c.nextAutomaticVoice('owner','control'),null,'no voice consent inherited or replayed');
 c.pause('owner');assert.equal(c.publicViewerWelcome(),null);assert.equal(c.guestView().liveGuests,undefined);
 c.dispose();
});

import {DeliveryPreviewBridge} from './delivery-preview-bridge.ts';
import {safePublicDialogueLog} from '../shared/public-dialogue-log.ts';
test('recent public dialogue shelf keeps actual sequential same-bot original records and never replays initial history or revoked lines',async()=>{
 let t=now,cursor=1,events:unknown[]=[],epoch='room-one';
 const original=(seq:number,text:string)=>({seq,eventId:'public-record-'+seq,botId:'author-one',at:t,kind:'text',scope:'public',dialogueApproved:true,dialogue:{source:'approved-bot-dialogue-v1',text}});
 events=[original(1,'This previous message is not replayed.')];
 const bridge=new DeliveryPreviewBridge(()=>{},()=>({runtimeId:'runtime-one',eligible:()=>true,member:()=>true}),
  async()=>new Response(JSON.stringify({source:'registered-deliverables-v1',epoch,runtimeId:'runtime-one',cursor,events}),{headers:{'content-type':'application/json'}}),()=>t);
 bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:29849/artifact-previews'});
 const poll=async()=>{bridge.read();await new Promise<void>(r=>setImmediate(r));};
 await poll();assert.equal(bridge.dialogues,undefined);
 t+=3001;const first=original(2,'完成了本次核对。'),second=original(3,'准备进行下一次回归。');
 cursor=4;events=[...events,first,second,original(4,'配对码: 123456')];await poll();
 assert.deepEqual(bridge.dialogues?.map(x=>x.text),['完成了本次核对。','准备进行下一次回归。']);
 const wire=safePublicDialogueLog(bridge.dialogues?.map(x=>({slot:0,at:x.at,text:x.text})),new Map([[0,2]]),t);
 assert.deepEqual(wire?.map(x=>x.slot),[2,2]);assert.doesNotMatch(JSON.stringify(wire),/author-one|public-record/);
 const wireScene=safeCaptureState({scene:{connected:true,theme:'startup_office',coworkers:[{status:'Working',character:null}],publicDialogueLog:bridge.dialogues?.map(x=>({slot:0,at:x.at,text:x.text}))}},t).scene;
 assert.equal(wireScene.publicDialogueLog?.length,2);assert.equal(idleOfflineScene(wireScene).publicDialogueLog,undefined);
 assert.equal(safeCaptureState({scene:wireScene,rehearsal:true},t,true).scene.publicDialogueLog,undefined);
 t+=3001;events=[second];await poll();assert.deepEqual(bridge.dialogues?.map(x=>x.text),['准备进行下一次回归。']);
 t+=3001;epoch='room-two';await poll();assert.equal(bridge.dialogues,undefined);
 bridge.dispose();
});

test('long authorized work originals preserve real paragraphs; approved transfer requires actual separate marker and distinct recipient',()=>{
 const text=('发布后的公开工作总结。'.repeat(22)+'\n接下来进行回归。').slice(0,280);
 assert.equal(readPublicDialogue({source:'approved-bot-dialogue-v1',text})?.text,text);
 assert.equal(readPublicDialogue({source:'approved-bot-dialogue-v1',text:'正常说明\nCookie: session=secret'}),null);
 assert.equal(readPublicDialogue({source:'approved-bot-dialogue-v1',text:'正常说明\n配对码: 123456'}),null);
 assert.equal(readPublicDialogue({source:'approved-bot-dialogue-v1',text:'内'.repeat(281)}),null);
 const record={seq:1,eventId:'record-public-a',at:now,botId:'author-one',kind:'text',scope:'public',dialogueApproved:true,dialogue:{source:'approved-bot-dialogue-v1',text},
  transferApproved:true,transfer:{source:'approved-bot-transfer-v1',kind:'handoff',toBotId:'author-two'}};
 const decode=(e:unknown)=>decodePreviewBatch({source:'registered-deliverables-v1',runtimeId:'runtime-one',epoch:'fresh',cursor:1,events:[e]},'runtime-one')?.events[0];
 assert.equal(decode(record)?.dialogue?.text,text);assert.equal(decode(record)?.transfer?.toBotId,'author-two');
 assert.equal(decode({...record,transferApproved:false})?.transfer,undefined);
 assert.equal(decode({...record,transfer:{...record.transfer,toBotId:'author-one'}})?.transfer,undefined);
});

import {paintPublicDialogueLog} from '../shared/public-dialogue-log.ts';
test('long originals are painted in complete consecutive pages rather than shortened for the live shelf',()=>{
 const text='真实公开工作原话。'.repeat(28).slice(0,252);
 const output:string[]=[];
 const ctx={save(){},restore(){},measureText(s:string){return {width:Array.from(s).length*12};},fillRect(){},strokeRect(){},fillText(s:string){output.push(s);}} as unknown as CanvasRenderingContext2D;
 const log=[{slot:0,at:now,text}];
 const view=[0,0,900,650] as const;
 assert.equal(paintPublicDialogueLog(ctx,log,()=>'公开角色',now,view,[],'zh-CN'),true);
 const page1=output.filter(t=>t!=='公开角色'&&!t.startsWith('最近公开对话')).join('');
 assert.ok(output[0].includes('1/'));
 output.length=0;
 assert.equal(paintPublicDialogueLog(ctx,log,()=>'公开角色',now+6500,view,[],'zh-CN'),true);
 const page2=output.filter(t=>t!=='公开角色'&&!t.startsWith('最近公开对话')).join('');
 assert.equal(page1+page2,text);
});
