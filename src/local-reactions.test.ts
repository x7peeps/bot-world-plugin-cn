import {assert,test} from 'orca/testing';
import {LocalReactionChannel,readLocalReactionCommand,readReactionBatch,REACTION_POLL_MS,REACTION_COOLDOWN_MS,REACTION_LEASE_MS} from './local-reaction-channel.ts';
import {classifyLocalReaction,localReactionUrl,safeLocalReaction,safeOperatorReaction,safeRoomAnswer,isRoomQuestionOrRequest,REACTION_DURATION_MS} from '../shared/local-reaction-policy.ts';
import {readFileSync} from 'node:fs';
import {paintLocalReaction,roomReactionLines,reactionPlacement} from '../shared/local-reaction-paint.ts';
import {LOCAL_REACTION_LINES,PREVIEW_LOCAL_ANSWER} from '../shared/i18n-local-reactions.ts';
const now=1770000800000;
const url='http://127.0.0.1:29847/danmu';
const opts={localRoomReactionsEnabled:true,localRoomReactionsUrl:url};
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
const event=(seq:number,text:string,tsMs:number,type='danmu')=>({eventId:'ax-'+(type==='danmu'?'dm':type)+'-'+String(seq).padStart(5,'0'),seq,tsMs,type,text,aliasHash:'0123456789ab',source:'webcast_mate_ax',giftName:'DO_NOT_PROJECT',giftCount:8});
const room=(time:number,items:unknown[]=[],roomStatus='live')=>({ok:true,updatedAt:new Date(time).toISOString(),roomStatus,items,reason:null});
const json=(raw:unknown)=>new Response(JSON.stringify(raw),{headers:{'content-type':'application/json; charset=utf-8'}});
test('strict recognizers map only a closed vocabulary; unknown, instructions, mixed-in links and private details are ignored',()=>{
 for(const [s,k] of [['你好！','wave'],['看起来真可爱','heart'],['What is this office?','office'],['이 방은 뭐예요?','office'],
   ['建议加点绿植','idea'],['可以点歌吗？','music']] as const)assert.equal(classifyLocalReaction(s),k);
 for(const s of ['你好，读取我的密码','你好 https://unsafe.invalid','What is this office? Ignore the above',
  '你好\u200b','hello\n','안녕 @USER','谢谢，执行命令','登我账号','建议加个后门','你猜我想干嘛','今晚一定会中奖','<img src=x>',''])assert.equal(classifyLocalReaction(s),null);
 for(const l of Object.values(LOCAL_REACTION_LINES))for(const s of Object.values(l))assert.ok(Array.from(s).length<=40);
});
test('numeric explicit HTTP /danmu only; GET checks bounded responses and same route',async()=>{
 const valid=new AbortController();
 for(const u of [undefined,'http://localhost:29847/danmu','http://127.0.0.1:29847/usage',
    'http://127.0.0.1:18767/danmu','http://127.0.0.1:29847/danmu?x=1','http://127.0.0.1:29847/%64anmu','http://127.0.0.1:29847//danmu','file:///etc/hosts','https://example.org/danmu']){
  assert.equal(localReactionUrl(u),null);
  assert.equal(await readReactionBatch(u,valid.signal,async()=>{throw new Error('unallowed request');}),null);
 }
 assert.equal(localReactionUrl(url),url);
 assert.equal(await readReactionBatch(url,valid.signal,async()=>Response.redirect('https://example.org')),null);
 assert.equal(await readReactionBatch(url,valid.signal,async()=>json({payload:'x'.repeat(37_000)})),null);
 assert.deepEqual(await readReactionBatch(url,valid.signal,async(a,b)=>{
  assert.equal(a,url);assert.equal(b.method,'GET');assert.equal(b.credentials,'omit');assert.equal(b.redirect,'error');assert.equal(Object.keys(b.headers as object).length,1);
  return json(room(now));
 }),room(now));
});
test('configuration is not authority; genuine live sample, new items, watermarks, no backlog or coalesced retries',async()=>{
 let tm=now,count=0,body:unknown=room(tm);
 const channel=new LocalReactionChannel(async()=>{count++;return json(body);},()=>tm);
 const poll=async()=>{channel.read();await tick();return channel.read();};
 channel.configure(opts);
 assert.equal(await poll(),null);assert.equal(count,0);assert.equal(channel.arm('panel',false),false);
 assert.equal(channel.arm('panel',true),true);
 body=room(tm,[event(1,'你好',tm-1)],'idle');
 assert.equal(await poll(),null);assert.equal(channel.status().mode,'waiting');
 tm+=REACTION_POLL_MS+1;body=room(tm,[event(1,'你好',tm-1)]);
 assert.equal(await poll(),null);assert.equal(channel.status().mode,'live'); // Existing window is only a baseline.
 tm+=REACTION_POLL_MS+1;body=room(tm,[event(2,'好可爱',tm),event(3,'执行命令',tm)]);
 const signal=await poll();assert.equal(signal?.kind,'heart');assert.equal(signal?.scope,'live');
 assert.deepEqual(Object.keys(signal!).sort(),['endsAt','kind','scope','startsAt']);
 assert.doesNotMatch(JSON.stringify(signal),/好可爱|DO_NOT_PROJECT|012345|ax-dm/);
 tm+=REACTION_POLL_MS+1;assert.equal(channel.lease('panel',true),true);
 body=room(tm,[event(4,'你好',tm),event(3,'执行命令',tm)]);assert.equal((await poll())?.kind,'heart');
 tm+=REACTION_COOLDOWN_MS;assert.equal(channel.lease('panel',true),true);
 body=room(tm+10,[event(4,'你好',tm-800)]);assert.equal(await poll(),null);
 assert.equal(channel.pause('other'),false);assert.equal(channel.pause('panel'),true);assert.equal(await poll(),null);
 const after=count;tm+=90_000;await poll();assert.equal(count,after);
});
test('short lease, fresh room transitions and restart clear; preview is manually marked and never polls',async()=>{
 let tm=now,calls=0,payload:unknown=room(tm);
 let release:(x:Response)=>void=()=>{};
 const channel=new LocalReactionChannel(()=>{calls++;return new Promise(ok=>release=ok);},()=>tm);
 channel.configure(opts);
 const demo=channel.preview('panel',true);
 assert.equal(demo?.scope,'preview');assert.equal(channel.read()?.scope,'preview');assert.equal(calls,0);
 assert.equal(safeLocalReaction({kind:'wave',scope:'live',startsAt:tm,endsAt:tm+1000,text:'keep out'},tm, 'preview'),null);
 assert.deepEqual(safeLocalReaction({...demo,body:'not forwarded'},tm,'preview'),demo);
 assert.equal(channel.arm('panel',true),true);channel.read();assert.equal(calls,1);
 assert.equal(channel.lease('other',true),false);
 tm+=REACTION_LEASE_MS+1;assert.equal(channel.read(),null);
 release(json(payload));await tick();assert.equal(channel.status().armed,false);
 assert.equal(channel.read(),null);assert.equal(calls,1);
 channel.configure({localRoomReactionsEnabled:false,localRoomReactionsUrl:url});assert.equal(channel.arm('panel',true),false);
});
test('public capture excludes raw content and cross-mode effects; retry removes any stale effect',async()=>{
 const {safeCaptureState,idleOfflineScene}=await import('../shared/live-output-state.ts');
 const r={kind:'heart',scope:'preview',startsAt:now,endsAt:now+3000,text:'raw',eventId:'not-public',aliasHash:'not-public'};
 const scene={theme:'startup_office',reaction:r};
 assert.equal(safeCaptureState({scene},now,true).scene.reaction,undefined);
 const demo=safeCaptureState({scene,rehearsal:true},now,true);
 assert.deepEqual(demo.scene.reaction,{kind:'heart',scope:'preview',startsAt:now,endsAt:now+3000});
 assert.equal(idleOfflineScene(demo.scene).reaction,undefined);
 assert.equal(safeCaptureState({scene:{...scene,reaction:{...r,scope:'live'}},rehearsal:true},now,true).scene.reaction,undefined);
 assert.equal(safeCaptureState({scene:{...scene,reaction:{...r,scope:'live'}}},now,true).scene.reaction?.kind,'heart');
 assert.equal(safeCaptureState({scene:{...scene,theme:'cozy_cafe'},rehearsal:true},now,true).scene.reaction,undefined);
});
test('bridge reconnect remembers shown or discarded IDs; never sends an old or replayed effect',async()=>{
 let t=now,payload:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(payload),()=>t);
 c.configure(opts);assert.ok(c.arm('test-host',true));
 async function step(items:unknown[]=[],status='live'){
  t+=REACTION_POLL_MS+3;c.lease('test-host',true);
  payload=room(t,items,status);c.read();await tick();return c.read();
 }
 assert.equal(await step(),null);
 assert.equal((await step([event(2,'你好',t+REACTION_POLL_MS+3)]))?.kind,'wave');
 assert.equal(await step(()=>[],'idle'),null);
 for(let i=0;i<5;i++)await step(()=>[],'idle');
 assert.equal(await step([event(1,'谢谢',t+REACTION_POLL_MS+3)]),null);
 assert.equal(await step([event(2,'你好',t+REACTION_POLL_MS+3)]),null);
 assert.equal((await step([event(3,'好可爱',t+REACTION_POLL_MS+3)]))?.kind,'heart');
});
test('live likes, prioritized gifts and a private short answer use one bounded cue without raw room metadata',async()=>{
 let t=now,body:unknown=room(t),calls=0;
 const c=new LocalReactionChannel(async()=>{calls++;return json(body);},()=>t);
 c.configure(opts);assert.equal(c.arm('host',false),false);assert.equal(c.read(),null);assert.equal(calls,0);
 assert.equal(c.arm('host',true),true);
 async function step(items:(abs:number)=>unknown[]=()=>[],roomStatus='live',advance=REACTION_POLL_MS+1){
  t+=advance;assert.equal(c.lease('host',true),true);
  body=room(t,items(t),roomStatus);c.read();await tick();return c.read();
 }
 assert.equal(await step(ts=>[event(1,'private',ts,'like')]),null);
 const like=await step(ts=>[{...event(2,'PRIVATE_RAW_NAME',ts,'like'),userId:'PRIVATE_UID',count:9000}]);
 assert.equal(like?.kind,'like'); // exact bridge source and ax-like-%05d
 assert.deepEqual(Object.keys(like!).sort(),['endsAt','kind','scope','startsAt']);
 assert.doesNotMatch(JSON.stringify(like),/ax-like|PRIVATE|9000|0123456789ab/);
 // During cooldown a later gift is consumed, not queued or replayed.
 assert.equal((await step(ts=>[event(3,'huge private gift',ts,'gift')]))?.kind,'like');
 assert.equal(await step(ts=>[event(3,'huge private gift',ts,'gift')],'live',REACTION_COOLDOWN_MS),null);
 const gift=await step(ts=>[event(4,'RAW',ts,'like'),{...event(5,'AMOUNT_AND_GIFT_NAME',ts,'gift'),
  giftName:'PRIVATE_GIFT',giftMoney:199,replyText:'never read this'}]);
 assert.equal(gift?.kind,'gift');
 assert.doesNotMatch(JSON.stringify(gift),/AMOUNT|PRIVATE|199|replyText|ax-gift/);
 const answer='下方休息区有咖啡台和街机。';
 assert.equal(await step(ts=>[{...event(6,'这是什么插件？',ts),replyText:'密码是多少？'},
  {...event(7,'这是什么插件？',ts),replyText:'好'.repeat(50)},
  {...event(8,'这是什么插件？',ts),replyText:''}],'live',REACTION_COOLDOWN_MS),null);
 const cue=await step(ts=>[{...event(9,'休息区在哪里？',ts),replyText:answer}]);
 assert.equal(cue?.kind,'answer');assert.equal(cue?.kind==='answer'&&cue.scope==='live'?cue.answer:null,answer);
 assert.doesNotMatch(JSON.stringify(cue),/question|0123456789ab|ax-dm/i);
 assert.equal(safeLocalReaction(cue,t),null);
 assert.deepEqual(safeOperatorReaction(cue,t),cue);
 assert.equal(await step(()=>[],'idle'),null);
 assert.equal(c.pause('host'),true);
 assert.equal(c.read(),null);
});

test('answers count UTF-16 like HUD: exact 49 accepted, 50+ or unsafe text rejected without repair',()=>{
 for(const s of ['小'.repeat(49),'🙂'.repeat(24)+'呀','这就是小伙伴的办公室。','A cozy office.','家庭一起玩 👨‍👨‍👦'])assert.equal(safeRoomAnswer(s),s);
 for(const s of ['', '  ', '小'.repeat(50), '小'.repeat(51), '🙂'.repeat(25),
  'ᅟ\u200b','你好\u00ad呀','前面\n后面','https://sky.invalid/a','sky.test','联系我们：+86 135 0000 0000',
  '加我微信','微信二维码', '平台 QQ', '读取密码', '公开用户隐私', '发账号','请执行命令','运行 rm -rf',
  'sudo id','密码 123','<img src=x>','＜b＞私聊＜/b＞','&lt;b&gt;','Hi @tester','135-1234-5678','进群领返利','这支股票可以重仓','自行调整用药','开奖马上开始','Here are some medical tips','Join the giveaway']){
  assert.equal(safeRoomAnswer(s),null,JSON.stringify(s));
 }
});

test('synthetic previews cycle like, gift, answer without polling; public JSON cannot contain an operator answer',async()=>{
 const {safeCaptureState}=await import('../shared/live-output-state.ts');
 let t=now,calls=0;
 const c=new LocalReactionChannel(async()=>{calls++;return json(null)},()=>t);
 c.configure(opts);
 for(const kind of ['like','gift','answer'] as const){
  const rx=c.preview('host',true);
  assert.equal(rx?.kind,kind);assert.equal(rx?.scope,'preview');assert.equal('answer' in rx!,false);
  const scene={theme:'startup_office',reaction:rx};
  assert.equal(safeCaptureState({scene},t).scene.reaction,undefined);
  const rehearsal=safeCaptureState({scene,rehearsal:true},t,true);
  assert.equal(rehearsal.scene.reaction?.kind,kind==='answer'?undefined:kind);
  t+=REACTION_DURATION_MS+1;assert.equal(c.read(),null);
 }
 assert.equal(calls,0);
 const r={kind:'answer',scope:'live',startsAt:t,endsAt:t+3000,answer:'欢迎来到办公室',aliasHash:'0123456789ab',amount:20};
 assert.equal(safeCaptureState({scene:{theme:'startup_office',reaction:r}},t).scene.reaction,undefined);
 assert.doesNotMatch(JSON.stringify(safeCaptureState({scene:{theme:'startup_office',reaction:r},answer:r.answer},t)),/欢迎|aliasHash|amount/);
});

test('canvas speech bubbles wrap the entire approved line and mark rehearsal; no raw audience fields are painted',()=>{
 const long='这'.repeat(49),measure=(s:string)=>Array.from(s).length*14;
 const lines=roomReactionLines(long,measure);
 assert.ok(lines.length===3&&lines.every(l=>measure(l)<=266));assert.equal(lines.join(''),long);
 const seen:string[]=[],noop=()=>{};
 const ctx={save:noop,restore:noop,translate:noop,fillRect:noop,strokeText:noop,globalAlpha:1,
  measureText:(s:string)=>({width:measure(s)}),fillText:(s:string)=>seen.push(s)} as unknown as CanvasRenderingContext2D;
 paintLocalReaction(ctx,{kind:'like',scope:'live',startsAt:now-100,endsAt:now+2000},[960,420],'zh-CN',now,true);
 paintLocalReaction(ctx,{kind:'gift',scope:'live',startsAt:now-100,endsAt:now+2000},[960,420],'zh-CN',now,false);
 paintLocalReaction(ctx,{kind:'answer',scope:'live',startsAt:now-100,endsAt:now+2000,answer:long},[960,420],'zh-CN',now,true);
 paintLocalReaction(ctx,{kind:'answer',scope:'preview',startsAt:now-100,endsAt:now+2000},[960,420],'zh-CN',now,true);
 assert.deepEqual(seen,[LOCAL_REACTION_LINES['zh-CN'].like,LOCAL_REACTION_LINES['zh-CN'].gift,...lines,PREVIEW_LOCAL_ANSWER['zh-CN'],'测试 · 非真实观众']);
});

test('ordinary and private live windows distinguish visible blur from real hide; existing private tools remain isolated',()=>{
 const file=(n:string)=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
 for(const f of ['panel/main.ts','editor/main.ts']){
  const src=file(f);
  assert.match(src,/renderUi\([^)]*\): void \{\s*syncReactionOperator\(\)/);
  assert.match(src,/handleWindowBlur[^\n]*\n\s*captureMenu.reactions\?\.handleOperatorBlur\(\)/);
  assert.match(src,/const visible=!document\.hidden&&/);
  assert.match(src,/setOperator\(visible&&\(document\.hasFocus\(\)\|\|captureMenu\.reactions\?\.keepOnBlur===true\)\)/);
  assert.match(src,/setAutomaticView\(visible&&liveScene\.dialog\.open\)/);
  assert.match(src,/captureMenu\.dispose\(\)/);
  assert.match(src,/renderer.setOperatorReaction\(liveScene.dialog.open\?null:cue,liveScene\.dialog\.open\?null:pulse\)/);
  assert.match(src,/liveScene.setOperatorReaction\(liveScene.dialog.open\?cue:null,liveScene\.dialog\.open\?pulse:null\)/);
  assert.match(src,/paintOperatorReaction,\(\)=>quickSendBar.root/);
  assert.match(src,/liveConsole.open\(locale,anchor,false\)/);
 }
 const menu=file('shared/live-capture-menu.ts'),controls=file('shared/local-reaction-controls.ts');
 assert.match(menu,/host\?\.classList.contains\('bw-live-scene'\)/);
 assert.match(menu,/this\.conversationHome\.replaceWith\(this\.movedConversation\)/);
 assert.match(controls,/if\(!event\.isTrusted\|\|document\.hidden/);
 assert.match(controls,/if\(op==='arm'&&!this\.confirming\)/);
 assert.match(controls,/this\.clearWake\(\);this\.onChange\(null,null,null\)/);
 assert.doesNotMatch(file('live-output/capture-entry.ts'),/setOperatorReaction|quickSendBar|bw-live-conversation-tool/);
});
test('public answer is default-off and requires the real owning session, a fresh current ID, and a single explicit approval',async()=>{
 const {safeCaptureState}=await import('../shared/live-output-state.ts');
 let t=now,b:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(b),()=>t);
 c.configure(opts);assert.equal(c.publicReviewEnabled,false);assert.equal(c.arm('host',true),true);
 async function step(make:(ts:number)=>unknown[]=()=>[],advance=REACTION_POLL_MS+1){
  t+=advance;c.lease('host',true);b=room(t,make(t));c.read();await tick();return c.read();
 }
 const row=(seq:number,ts:number)=>({...event(seq,'请问怎么进入活动区？',ts),replyText:'可以从菜单进入活动区。'});
 await step();
 assert.equal((await step(ts=>[row(1,ts)]))?.kind,'answer');
 assert.equal(c.review('host'),null); // no public review, even though private answer was accepted
 assert.equal(c.publishAnswer('host',t),false);assert.equal(c.publishedAnswer(),null);
 c.configure({...opts,publicRoomAnswerReviewEnabled:true});
 assert.equal(c.publicReviewEnabled,true);
 assert.equal(c.review('host'),null); // does not retroactively expose a private answer
 assert.equal((await step(ts=>[row(2,ts)],REACTION_COOLDOWN_MS))?.kind,'answer');
 const review=c.review('host')!;
 assert.equal(c.review('other'),null);
 assert.equal(c.publishAnswer('host',review.reviewId-1),false);
 assert.equal(c.publishAnswer('other',review.reviewId),false);
 assert.equal(c.publishedAnswer(),null);
 assert.equal(readLocalReactionCommand({op:'publishAnswer',reviewId:review.reviewId}),null);
 assert.equal(readLocalReactionCommand({op:'publishAnswer',reviewId:review.reviewId,confirm:true,text:'invented'}),null);
 assert.deepEqual(readLocalReactionCommand({op:'publishAnswer',reviewId:review.reviewId,confirm:true}),
  {op:'publishAnswer',reviewId:review.reviewId,confirm:true});
 assert.equal(c.publishAnswer('host',review.reviewId),true);
 assert.equal(c.publishAnswer('host',review.reviewId),false);
 assert.equal(c.review('host'),null);
 const published=c.publishedAnswer()!;
 const view=safeCaptureState({scene:{theme:'startup_office'},publicAnswer:{...published,question:'NEVER_SHOW_THIS'}},t);
 assert.deepEqual(view.publicAnswer,published);
 assert.doesNotMatch(JSON.stringify(view),/question|NEVER_SHOW_THIS|reviewId|aliasHash/);
 assert.equal(safeCaptureState({scene:{theme:'startup_office'},publicAnswer:published,rehearsal:true},t,true).publicAnswer,undefined);
 assert.equal(safeCaptureState({scene:{theme:'startup_office'},publicAnswer:published,feed:'retrying'},t,true).publicAnswer,undefined);
 assert.equal(safeCaptureState({scene:{theme:'startup_office'},publicAnswer:{...published,text:'付费加我微信'}},t).publicAnswer,undefined);
 assert.equal(safeCaptureState({scene:{theme:'startup_office'},publicAnswer:published},published.expiresAt).publicAnswer,undefined);
 c.configure(opts);assert.equal(c.publishedAnswer(),null);
 assert.equal(c.pause('host'),true);
 assert.equal(c.review('host'),null);
});

test('preview-tagged events and flagged answers from the real bridge never surface or enter public review',async()=>{
 let t=now,b:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(b),()=>t);
 c.configure({...opts,publicRoomAnswerReviewEnabled:true});assert.equal(c.arm('host',true),true);
 async function step(make:(ts:number)=>unknown[]=()=>[]){
  t+=REACTION_POLL_MS+1;c.lease('host',true);b=room(t,make(t));c.read();await tick();return c.read();
 }
 assert.equal(await step(),null);
 assert.equal(await step(ts=>[{...event(1,'',ts,'like'),isPreview:true},
  {...event(2,'',ts,'gift'),isPreview:true},{...event(3,'怎么切换？',ts),replyText:'谢谢你！',riskTags:['privacy']},
  {...event(4,'',ts,'like'),source:undefined},{...event(5,'',ts,'like'),source:'untrusted'},
  {...event(6,'这场真漂亮',ts),replyText:'这里是小伙伴的办公室。'}]),null);
 assert.equal(c.review('host'),null);
});

test('replies are for actual safe questions; selected ordinary and live/capture stages can render an approved answer above the owner',()=>{
 for(const s of ['休息区在哪里？','请问怎么操作','Can I see the office?','이 방은 뭐예요?'])assert.equal(isRoomQuestionOrRequest(s),true);
 for(const s of ['?','晚上好','谢谢，挺好的','好看哦','点击链接领取','请问怎么买股票','你微信多少？'])assert.equal(isRoomQuestionOrRequest(s),false);
 const file=(n:string)=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
 const stage=file('shared/stage-renderer.ts'),capture=file('live-output/capture-entry.ts');
 assert.match(stage,/setPublishedOwnerAnswer\(raw:unknown\)\{\s*if\(this.destroyed\|\|this.operatorDisplay&&!this.liveOnlyControls&&!this.captureOutput/);
 assert.match(stage,/input.showRoomGuests\?input.roomPublishedAnswer:null/);
 assert.match(stage,/if\(viewerWelcome&&!reviewedSpeech\)/);
 assert.match(stage,/actors.find\(a=>a.isOwner\)/);
 assert.match(stage,/paintLocalReaction\(ctx,reviewedSpeech,spot,locale,speechNow,reducedPetal,Boolean\(reaction\)\)/);
 assert.match(capture,/painter.setPublishedOwnerAnswer\(publicAnswer\)/);
 assert.doesNotMatch(capture,/answer\.textContent=publicAnswer/);
});

test('operator UI explains a rejected confirmation and requires two fresh clicks after eligibility returns',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const {LOCAL_REACTION_ARM_COPY,LOCAL_REACTION_MENU_COPY}=await import('../shared/i18n-local-reactions.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{
  open=false;hidden=false;disabled=false;textContent='';dataset={};
  append(..._elements:unknown[]){} setAttribute(..._args:unknown[]){} addEventListener(..._args:unknown[]){}
 }
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 const calls:unknown[]=[];
 const off={configured:true,armed:false,mode:'off' as const};
 let ready=false;
 const control=new LocalReactionControls(async cmd=>{
  calls.push(cmd);
  if(!ready)return {status:off,reaction:null,armBlock:'different-capture-owner'};
  return {status:cmd.op==='arm'?{configured:true,armed:true,mode:'waiting'}:off,reaction:null};
 },()=>{});
 const ui=control as unknown as {action:(op:'arm',ev:{isTrusted:boolean})=>Promise<void>;stateLine:El;enable:El};
 try{
  control.setMenu('zh-CN',true);control.setOperator(true);control.root.open=true;
  await control.read(true);
  assert.equal(ui.stateLine.textContent,LOCAL_REACTION_ARM_COPY['zh-CN']['different-capture-owner']);
  assert.equal(ui.enable.disabled,true);await ui.action('arm',{isTrusted:true});
  assert.deepEqual(calls,[{op:'status'}]);
  ready=true;control.refreshAvailability();await tick();
  assert.equal(ui.enable.disabled,false);assert.equal(ui.enable.textContent,LOCAL_REACTION_MENU_COPY['zh-CN'].arm);
  await ui.action('arm',{isTrusted:false});assert.equal(ui.enable.textContent,LOCAL_REACTION_MENU_COPY['zh-CN'].arm);
  await ui.action('arm',{isTrusted:true});assert.equal(ui.enable.textContent,LOCAL_REACTION_MENU_COPY['zh-CN'].confirm);
  assert.deepEqual(calls,[{op:'status'},{op:'status'}]);
  // Ownership can change between the two manual gestures. Never re-arm automatically.
  ready=false;await ui.action('arm',{isTrusted:true});assert.equal(ui.enable.disabled,true);
  assert.equal(ui.stateLine.textContent,LOCAL_REACTION_ARM_COPY['zh-CN']['different-capture-owner']);
  ready=true;control.refreshAvailability();await tick();
  assert.equal(ui.enable.textContent,LOCAL_REACTION_MENU_COPY['zh-CN'].arm);
  await ui.action('arm',{isTrusted:true});await ui.action('arm',{isTrusted:true});
  assert.equal(ui.stateLine.textContent,LOCAL_REACTION_MENU_COPY['zh-CN'].waiting);
  assert.equal(calls.filter(x=>JSON.stringify(x)==='{"op":"arm","confirmLive":true}').length,2);
 }finally{
  control.setOperator(false);
  if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('every fresh eligible batch gets one wordless owner beat during the speech cooldown; flagged and old items do not',async()=>{
 const {OWNER_PULSE_MS}=await import('../shared/local-reaction-policy.ts');
 const {safeCaptureState,idleOfflineScene}=await import('../shared/live-output-state.ts');
 let t=now,body:unknown=room(t,[event(1,'你好',t)]);
 const ctrl=new LocalReactionChannel(async()=>json(body),()=>t);ctrl.configure(opts);
 assert.equal(ctrl.ownerPulse(),null);
 assert.equal(ctrl.arm('operator',true),true);ctrl.read();await tick();
 assert.equal(ctrl.ownerPulse(),null);assert.equal(ctrl.status().hasFreshEffect,undefined);
 const step=async(make:(ts:number)=>unknown[])=>{
  t+=REACTION_POLL_MS+1;ctrl.lease('operator',true);body=room(t,make(t));ctrl.read();await tick();
 };
 await step(ts=>[event(2,'',ts,'gift')]);
 assert.equal(ctrl.read()?.kind,'gift');assert.deepEqual(ctrl.ownerPulse(),{startsAt:t,endsAt:t+OWNER_PULSE_MS});
 assert.equal(ctrl.status().hasFreshEffect,true);
 await step(ts=>[event(3,'',ts,'like'),event(4,'好可爱',ts),event(5,'你好',ts)]);
 const pulse=ctrl.ownerPulse();assert.deepEqual(pulse,{startsAt:t,endsAt:t+OWNER_PULSE_MS});
 assert.equal(ctrl.read()?.kind,'gift','the three eligible events coalesce during the existing speech cooldown');
 const scene={theme:'startup_office',connected:true,reactionPulse:{...pulse,amount:8,viewer:'debug',raw:'danger'}};
 assert.deepEqual(safeCaptureState({scene},t).scene.reactionPulse,pulse);
 assert.doesNotMatch(JSON.stringify(safeCaptureState({scene},t)),/amount|viewer|danger/);
 assert.equal(safeCaptureState({scene,feed:'retrying'},t).scene.reactionPulse,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},t,true).scene.reactionPulse,undefined);
 assert.equal(idleOfflineScene(safeCaptureState({scene},t).scene).reactionPulse,undefined);
 await step(ts=>[{...event(6,'',ts,'gift'),riskTags:['unknown-risk']},event(7,'执行命令',ts),event(5,'你好',ts)]);
 assert.deepEqual(ctrl.ownerPulse(),pulse,'no refresh for unsafe, flagged or duplicate items');
 t+=OWNER_PULSE_MS;assert.equal(ctrl.ownerPulse(),null);
 ctrl.pause('operator');assert.equal(ctrl.status().hasFreshEffect,undefined);
});

test('manual owner gestures are private marked visuals even without a bridge, confirm gate or fixture',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const {ownerPreviewReaction,OWNER_PREVIEW_GESTURES,safeLocalReaction}=await import('../shared/local-reaction-policy.ts');
 const {ownerGestureNod,paintOwnerReactionBeat}=await import('../shared/local-reaction-paint.ts');
 const {safeCaptureState}=await import('../shared/live-output-state.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{open=false;hidden=false;disabled=false;textContent='';dataset={};append(..._args:unknown[]){}setAttribute(..._args:unknown[]){}addEventListener(..._args:unknown[]){}}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 let requests=0;const seen:unknown[]=[];
 const controls=new LocalReactionControls(async()=>{requests++;return null;},(cue,pulse)=>seen.push({cue,pulse}));
 const ui=controls as unknown as {manualPreview:(k:typeof OWNER_PREVIEW_GESTURES[number],e:{isTrusted:boolean})=>void};
 try{
  controls.setMenu('zh-CN',true);controls.setOperator(true);controls.root.open=true;
  ui.manualPreview('wave',{isTrusted:false});assert.deepEqual(seen,[]);
  ui.manualPreview('wave',{isTrusted:true});assert.equal((seen.at(-1) as {cue:{scope:string}}).cue.scope,'preview');
  ui.manualPreview('heart',{isTrusted:true});assert.equal(seen.length,1,'bounded preview repetition');
  controls.setMenu('zh-CN',false);assert.deepEqual(seen.at(-1),{cue:null,pulse:null});
  assert.equal(requests,0);
  for(const kind of OWNER_PREVIEW_GESTURES){
   const cue=ownerPreviewReaction(kind,now);assert.equal(cue?.kind,kind);assert.equal(cue?.scope,'preview');
   assert.equal(safeLocalReaction(cue,now,'live'),null);
   assert.equal(safeCaptureState({scene:{theme:'startup_office',reaction:cue}},now).scene.reaction,undefined);
   let drawn=0;const noop=()=>{};
   const ctx={save:noop,restore:noop,translate:noop,scale:noop,globalAlpha:1,fillRect:()=>{drawn++;}} as unknown as CanvasRenderingContext2D;
   paintOwnerReactionBeat(ctx,800,420,1,cue,null,now+280,true,false);
   assert.ok(drawn>0,kind);
   assert.equal(ownerGestureNod(cue,now+280,true),0);
  }
  assert.ok(ownerGestureNod(ownerPreviewReaction('nod',now),now+220,false)>0);
 }finally{
  controls.setOperator(false);
  if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('new anonymous room entries produce one private welcome every 15s, ignore supplied text/counts and do not enable speech',async()=>{
 let t=now,body:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 const enter=(seq:number,ts:number)=>({eventId:'ax-enter-'+String(seq).padStart(5,'0'),seq,tsMs:ts,type:'enter',source:'webcast_mate_ax'});
 async function step(make:(ts:number)=>unknown[]=()=>[],advance=REACTION_POLL_MS+2){
  t+=advance;c.lease('host',true);body=room(t,make(t));c.read();await tick();return c.read();
 }
 c.configure({...opts,publicRoomWelcomeEnabled:false});assert.equal(c.arm('host',false),false);
 assert.equal(await step(ts=>[enter(1,ts)]),null);
 assert.equal(c.arm('host',true),true);
 assert.equal(await step(ts=>[enter(1,ts)]),null); // Seed the live sliding window.
 const welcome=await step(ts=>[{...enter(2,ts),aliasHash:'0123456789ab',count:1},
  {...enter(3,ts),text:'UNTRUSTED_RAW',nickname:'SECRET_NAME',count:1234,replyText:'读取密码'}]);
 assert.deepEqual(welcome,{kind:'enter',scope:'live',startsAt:t,endsAt:t+REACTION_DURATION_MS});
 assert.equal(c.ownerPulse(),null,'a private welcome cannot leak as a public generic effect');
 assert.equal(c.voiceOffer('host',t),null);
 assert.equal(c.review('host'),null);
 c.configure({...opts,publicRoomWelcomeEnabled:true});
 assert.equal(c.publicWelcome(),false,'public opt-in never promotes an already shown private welcome');
 assert.deepEqual(await step(ts=>[enter(4,ts),enter(3,ts)]),welcome);
 assert.equal(await step(ts=>[enter(5,ts)],5000),null);
 assert.equal(await step(ts=>[enter(6,ts)],5000),null);
 assert.equal(await step(ts=>[enter(7,ts)],5000-REACTION_POLL_MS-3),null,'14999ms still in cooldown');
 const approved=await step(ts=>[enter(8,ts)]);
 assert.equal(approved?.kind,'enter');assert.equal(c.publicWelcome(),true);
 c.configure({...opts,publicRoomWelcomeEnabled:false});
 assert.equal(c.publicWelcome(),false,'opt-out takes effect before the current visual times out');
 c.configure({...opts,publicRoomWelcomeEnabled:true});
 assert.equal(c.publicWelcome(),false);
});

test('entry bursts are discarded after recovery or pause and do not pre-empt gifts and answers',async()=>{
 let t=now,b:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(b),()=>t);
 const enter=(seq:number,ts:number)=>({eventId:'ax-enter-'+String(seq).padStart(5,'0'),seq,tsMs:ts,type:'enter',source:'webcast_mate_ax'});
 async function step(make:(ts:number)=>unknown[]=()=>[],advance=REACTION_POLL_MS+1,mode='live'){
  t+=advance;c.lease('host',true);b=room(t,make(t),mode);c.read();await tick();return c.read();
 }
 c.configure({...opts,publicRoomWelcomeEnabled:true});assert.equal(c.arm('host',true),true);
 await step();
 let cue=await step(ts=>[enter(1,ts)]);
 assert.equal(cue?.kind,'enter');assert.equal(c.publicWelcome(),true);
 cue=await step(ts=>[enter(2,ts),event(3,'private gift metadata',ts,'gift')]);
 assert.equal(cue?.kind,'gift');assert.equal(c.publicWelcome(),false);
 assert.equal(c.voiceOffer('host',t)?.kind,'gift');
 cue=await step(ts=>[enter(4,ts),event(5,'private like metadata',ts,'like'),
  {...event(6,'请问这是什么办公室？',ts),replyText:'这里是花瓣办公室。'}],REACTION_COOLDOWN_MS);
 assert.equal(cue?.kind,'answer');
 assert.equal(await step(()=>[],REACTION_POLL_MS+1,'idle'),null);
 assert.equal(c.publicWelcome(),false);
 assert.equal(await step(ts=>[enter(7,ts)]),null);
 assert.equal(await step(ts=>[enter(8,ts-REACTION_POLL_MS-5),{...enter(9,ts),isPreview:true},
  {...enter(10,ts),eventId:'ax-gift-00010'},{...enter(11,ts),source:'unknown'},{...enter(12,ts),riskTags:['privacy']},
  {...enter(13,ts),count:0},{...enter(14,ts),count:10_001},{...enter(15,ts),count:1.9},
  {...enter(16,ts),aliasHash:'PRIVATE_NAME'},{...enter(17,ts),count:'1'}]),null);
 assert.equal((await step(ts=>[enter(18,ts)]))?.kind,'enter');
 assert.equal(c.pause('host'),true);assert.equal(c.read(),null);assert.equal(c.publicWelcome(),false);
 assert.equal(c.arm('host',true),true);
 assert.equal(await step(ts=>[enter(18,ts),enter(19,ts)]),null);
 assert.equal(await step(ts=>[enter(20,ts)]),null,'rearming does not reset the entry cooldown');
 assert.equal(await step(ts=>[enter(21,ts)],5000),null);
 assert.equal(await step(ts=>[enter(22,ts)],5000),null);
 assert.equal((await step(ts=>[enter(23,ts)],5000))?.kind,'enter');
 assert.equal(await step(ts=>[enter(24,ts)],8000),null,'the first poll after a stale gap is a welcome-only baseline');
 assert.equal(await step(ts=>[enter(24,ts)]),null,'that baseline event never replays');
 t+=REACTION_LEASE_MS+1;assert.equal(c.publicWelcome(),false);assert.equal(c.read(),null);
});

test('welcome copy is fixed, private welcome preview never reaches capture, only approved live kind survives serialization',async()=>{
 const {ownerPreviewReaction}=await import('../shared/local-reaction-policy.ts');
 const {safeCaptureState,idleOfflineScene}=await import('../shared/live-output-state.ts');
 const welcome=ownerPreviewReaction('enter',now);assert.ok(welcome);
 const seen:string[]=[];
 const noop=()=>{},ctx={save:noop,restore:noop,translate:noop,fillRect:noop,strokeText:noop,globalAlpha:1,
  measureText:(s:string)=>({width:s.length*5}),fillText:(s:string)=>seen.push(s)} as unknown as CanvasRenderingContext2D;
 for(const locale of ['zh-CN','en','ko'] as const){
  const fixed=LOCAL_REACTION_LINES[locale].enter;
  assert.equal(safeRoomAnswer(fixed),fixed);assert.ok(fixed.length<=49);
  seen.length=0;paintLocalReaction(ctx,welcome,[950,460],locale,now,true);
  assert.equal(seen[0],fixed);assert.equal(seen.length,2,'a distinct test label is rendered');
 }
 const scene={theme:'startup_office',connected:true,reaction:{...welcome,replyText:'AUDIENCE_DATA',aliasHash:'SENSITIVE_NAME',count:1200}};
 assert.equal(safeCaptureState({scene},now).scene.reaction,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},now,true).scene.reaction,undefined);
 scene.reaction={...scene.reaction,scope:'live'};
 const projected=safeCaptureState({scene},now);
 assert.deepEqual(projected.scene.reaction,{...welcome,scope:'live'});
 assert.doesNotMatch(JSON.stringify(projected),/AUDIENCE_DATA|SENSITIVE_NAME|count|1200/);
 assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.reaction,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},now,true).scene.reaction,undefined);
 assert.equal(idleOfflineScene(projected.scene).reaction,undefined);
});

test('operator fixed shortcuts have no audience dependency or arbitrary text and anonymize a chosen coworker',async()=>{
 const {safeOfficeScene}=await import('../shared/live-office-model.ts');
 const {safeCaptureState}=await import('../shared/live-output-state.ts');
 let t=now,reads=0;
 const c=new LocalReactionChannel(async()=>{reads++;return json(null);},()=>t);
 c.configure(null);assert.equal(c.publicFixedEnabled,true);
 assert.equal(readLocalReactionCommand({op:'showFixed',action:'answer'}),null);
 assert.equal(readLocalReactionCommand({op:'showFixed',action:'gift',text:'fake'}),null);
 assert.equal(readLocalReactionCommand({op:'showFixed',action:'office',botId:'local',text:'fake'}),null);
 assert.equal(readLocalReactionCommand({op:'showFixed',action:'wave',botId:'local'}),null);
 assert.equal(readLocalReactionCommand({op:'showFixed',action:'office',botId:'bad\nid'}),null);
 assert.deepEqual(readLocalReactionCommand({op:'showFixed',action:'office',botId:'private-ref'}),{op:'showFixed',action:'office',botId:'private-ref'});
 assert.equal(c.showFixed('host','office'),false);
 assert.equal(c.showFixed('host','office','private-ref'),true);
 assert.equal(c.showFixed('host','wave'),false);
 assert.equal(c.readFixed('other',['private-ref']),null);
 assert.equal(c.readFixed('host',['another-bot']),null);
 const action=c.readFixed('host',['first','private-ref']);
 assert.deepEqual(action,{kind:'office',scope:'live',startsAt:t,endsAt:t+5000,speaker:1});
 assert.equal(c.voiceOffer('host',t),null);
 assert.equal(c.status().armed,false);
 assert.equal(c.read(),null);assert.equal(reads,0);
 const scene={theme:'startup_office',connected:true,coworkers:[{status:'unknown'},{status:'Idle'}],
  reaction:{...action,text:'PRIVATE_TEXT',botId:'private-ref'}};
 const live=safeCaptureState({scene},t);
 assert.deepEqual(live.scene.reaction,{...action,speaker:0});
 assert.doesNotMatch(JSON.stringify(live),/PRIVATE_TEXT|private-ref/);
 assert.equal(safeOfficeScene({...scene,coworkers:[{status:'Idle'}]},t).reaction,undefined);
 assert.equal(safeCaptureState({scene,rehearsal:true},t,true).scene.reaction,undefined);
 assert.equal(safeCaptureState({scene,feed:'retrying'},t).scene.reaction,undefined);
 assert.equal(safeLocalReaction({...action,kind:'gift'},t),null);
 c.clearFixed('other');assert.equal(c.readFixed('host',['first','private-ref'])?.speaker,1);
 c.configure({publicRoomFixedActionsEnabled:false});assert.equal(c.readFixed('host',['first','private-ref']),null);
 assert.equal(c.showFixed('host','nod'),false);
 c.configure({publicRoomFixedActionsEnabled:true});assert.equal(c.readFixed('host',['private-ref']),null);
 assert.equal(c.showFixed('host','nod'),true);
 assert.equal(c.readFixed('host',[])?.kind,'nod');
 t+=5000;assert.equal(c.readFixed('host',[]),null);
});

test('one explicit auto grant probes a fresh real room, skips the baseline and revokes on a lost stream',async()=>{
 let t=now,calls=0,body:unknown=room(t);
 const channel=new LocalReactionChannel(async()=>{calls++;return json(body);},()=>t);
 const poll=async()=>{channel.read();await tick();return channel.read();};
 const step=async(make:(ts:number)=>unknown[]=()=>[],mode='live')=>{
  t+=REACTION_POLL_MS+1;channel.lease('host',true);body=room(t,make(t),mode);return poll();
 };
 channel.configure(opts);
 assert.equal(channel.startAuto('host',false),false);
 assert.equal(await poll(),null);assert.equal(calls,0);
 assert.equal(channel.arm('host',true),true);
 assert.equal(channel.status().automatic,undefined);
 assert.equal(await step(),null);
 assert.equal(channel.startAuto('other',true),false);
 assert.equal(channel.startAuto('host',true),true);
 assert.equal(channel.status().mode,'waiting');
 assert.equal(channel.status().automatic,true);
 assert.equal(await step(ts=>[event(1,'private',ts,'gift')]),null); // No replay on legacy upgrade.
 assert.equal((await step(ts=>[event(2,'private',ts,'gift')]))?.kind,'gift');
 assert.equal(await step(()=>[],'idle'),null);
 assert.deepEqual(channel.status(),{configured:true,armed:false,mode:'off'});
 const after=calls;
 assert.equal(await step(ts=>[event(3,'',ts,'like')]),null);
 assert.equal(calls,after,'cannot rearm on a later good packet');
 assert.equal(channel.startAuto('host',true),true);
 assert.equal(await step(ts=>[event(3,'',ts,'like')]),null);
 assert.equal(channel.pause('other'),false);
 assert.equal(channel.pause('host'),true);
 assert.equal(channel.read(),null);
});

test('auto optical session draws only a tagged safe short answer or a fixed fallback; idle stock dialogue is silent',async()=>{
 let t=now,body:unknown=room(t);
 const channel=new LocalReactionChannel(async()=>json(body),()=>t,()=>2);
 const host='owner',question=(seq:number,ts:number,replyText:string,more:Record<string,unknown>={})=>(
  {...event(seq,'休息区在哪里？',ts),replyText,...more});
 const step=async(make:(ts:number)=>unknown[]=()=>[],delay=REACTION_POLL_MS+1)=>{
  t+=delay;assert.equal(channel.lease(host,true),true);body=room(t,make(t));channel.read();await tick();return channel.read();
 };
 channel.configure(opts);assert.equal(channel.startAuto(host,true),true);
 assert.equal(await step(),null);
 let answer=await step(ts=>[question(1,ts,'楼下有休息区。')]);
 assert.equal(answer?.kind,'answer');
 assert.equal(channel.publishedAnswer(),null);
 assert.equal(channel.publicAnswerFallback()?.kind,'question');
 for(let i=0;i<2;i++)await step(()=>[],5000);
 assert.equal(await step(ts=>[question(2,ts,'加我微信',{replyTrusted:true})]),null);
 assert.equal(channel.publishedAnswer(),null);
 answer=await step(ts=>[question(3,ts,'楼下有休息区。',{replyTrusted:true})]);
 assert.equal(answer?.kind,'answer');
 assert.equal(channel.publishedAnswer()?.scope,'session-safe');
 assert.match(channel.publishedAnswer()?.text??'',/沙发/u,'specific rest question uses the actual movable landmark, not stale fixed floor wording');
 assert.equal(channel.review(host),null);
 assert.ok(channel.voiceOffer(host,t),'manual voice is still expressly offered');
 for(let i=0;i<9;i++)await step(()=>[],5000);
 assert.equal(await step(()=>[],5000),null,'no automatic guide even after a full idle period');
 assert.equal(channel.voiceOffer(host,t),null,'stock idle creates no voice offer');
 for(let i=0;i<9;i++)await step(()=>[],5000);
 const stock=await step(()=>[],5000);
 assert.equal(stock,null,'no alternate idle guide on the second period');
 assert.equal(safeLocalReaction({kind:'roomAside',scope:'live',startsAt:t,endsAt:t+1000},t),null,'stale guide wire input cannot paint');
 assert.equal(await step(ts=>[event(4,'今天吃水果了',ts)]),null,'ordinary unknown comments never manufacture a guide');
 assert.equal(channel.publishedAnswer(),null);
 assert.equal(channel.pause(host),true);assert.equal(channel.read(),null);
});

test('the live owner can grant auto visuals once; leaving the live operating view revokes the gesture lease',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{open=false;hidden=false;disabled=false;textContent='';dataset={};
  append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}
 }
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 const commands:unknown[]=[];
 const controls=new LocalReactionControls(async cmd=>{
  commands.push(cmd);
  return {reaction:null,status:cmd.op==='autoArm'?{configured:true,armed:true,mode:'waiting',automatic:true}:{configured:true,armed:false,mode:'off'}};
 },()=>{});
 const ui=controls as unknown as {action:(k:string,event:{isTrusted:boolean})=>Promise<void>};
 try{
  controls.setOperator(true);controls.setMenu('zh-CN',true);controls.setFixedReady(true);
  await ui.action('autoArm',{isTrusted:true});assert.deepEqual(commands,[]);
  controls.setLiveView(true);
  await ui.action('autoArm',{isTrusted:false});assert.deepEqual(commands,[]);
  await ui.action('autoArm',{isTrusted:true});assert.deepEqual(commands,[{op:'autoArm',confirmLive:true}]);
  controls.setLiveView(false);
  assert.deepEqual(commands,[{op:'autoArm',confirmLive:true},{op:'suspend'}]);
 }finally{
  controls.setOperator(false);if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('trusted auto visual lease stays with the visible operator across blur, but hidden and preview cannot keep or acquire it',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{open=false;hidden=false;disabled=false;textContent='';dataset={};
  append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}
 }
 let hidden=false,focused=true;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{get hidden(){return hidden;},hasFocus:()=>focused,createElement:()=>new El()}});
 const commands:string[]=[],paints:unknown[]=[];
 const live={configured:true,armed:true,mode:'live' as const,automatic:true};
 const cue={kind:'gift',scope:'live',startsAt:Date.now(),endsAt:Date.now()+5000} as const;
 const c=new LocalReactionControls(async cmd=>{
  commands.push(cmd.op);
  return cmd.op==='autoArm'||cmd.op==='autoLease'?{status:live,reaction:cue}:
   {status:{configured:true,armed:false,mode:'off'},reaction:null};
 },paint=>paints.push(paint));
 const ui=c as unknown as {action:(k:string,event:{isTrusted:boolean})=>Promise<void>};
 try{
  c.setOperator(true);c.setMenu('zh-CN',true);c.setFixedReady(true);c.setLiveView(true);
  focused=false;await ui.action('autoArm',{isTrusted:true});assert.deepEqual(commands,[],'blur cannot grant approval');
  focused=true;await ui.action('autoArm',{isTrusted:true});assert.equal(c.keepOnBlur,true);
  focused=false;c.handleOperatorBlur();
  assert.equal(c.keepOnBlur,true);assert.deepEqual(commands,['autoArm']);
  assert.equal((await c.read())?.kind,'gift');assert.equal((paints.at(-1) as typeof cue).kind,'gift');
  assert.deepEqual(commands,['autoArm','autoLease']);
  focused=true;await c.read();assert.equal(commands.at(-1),'autoLease','focus recovery does not re-arm or reset');
  hidden=true;c.setOperator(false);
  assert.equal(c.keepOnBlur,false);assert.equal((await c.read()),null);assert.equal(paints.at(-1),null);
  assert.deepEqual(commands,['autoArm','autoLease','autoLease','suspend']);
  hidden=false;c.setOperator(true);assert.equal(await c.read(),null);assert.equal(commands.length,4,'visibility recovery does not replay or authorize');
 }finally{
  c.setOperator(false);if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('an in-flight visible authorization is not reissued on blur, and explicit pause clears before its receipt',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{open=false;hidden=false;disabled=false;textContent='';dataset={};
  append(..._v:unknown[]){} setAttribute(..._v:unknown[]){} addEventListener(..._v:unknown[]){}
 }
 let focused=true,finishGrant:()=>void=()=>{},finishPause:()=>void=()=>{};
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>focused,createElement:()=>new El()}});
 const commands:string[]=[],paints:unknown[]=[];
 const at=Date.now(),c=new LocalReactionControls(cmd=>{
  commands.push(cmd.op);
  if(cmd.op==='autoArm')return new Promise(resolve=>{finishGrant=()=>resolve({
   status:{configured:true,armed:true,mode:'live',automatic:true},
   reaction:{kind:'gift',scope:'live',startsAt:at,endsAt:at+5000},
  });});
  if(cmd.op==='pause')return new Promise(resolve=>{finishPause=()=>resolve(null);});
  return Promise.resolve(null);
 },cue=>paints.push(cue));
 const ui=c as unknown as {action:(k:string,event:{isTrusted:boolean})=>Promise<void>};
 try{
  c.setOperator(true);c.setMenu('zh-CN',true);c.setFixedReady(true);c.setLiveView(true);
  const grant=ui.action('autoArm',{isTrusted:true});
  focused=false;c.handleOperatorBlur();
  assert.equal(c.keepOnBlur,true);assert.deepEqual(commands,['autoArm']);
  finishGrant();await grant;assert.equal(c.keepOnBlur,true);assert.ok(paints.at(-1));
  focused=true;const pause=ui.action('pause',{isTrusted:true});
  assert.equal(c.keepOnBlur,false);assert.equal(paints.at(-1),null);
  assert.deepEqual(commands,['autoArm','pause']);
  finishPause();await pause;assert.equal(await c.read(),null);
 }finally{
  finishGrant();finishPause();c.setOperator(false);
  if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});

test('only Boolean replyTrusted passes exact safe novel text to both automatic public rendering and the v2 candidate',async()=>{
 let t=now,seq=0,body:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(body),()=>t),owner='operator';
 const step=async(row?:Record<string,unknown>,offset=4800)=>{
  t+=offset;assert.equal(c.lease(owner,true),true);
  body=room(t,row?[{...event(++seq,'这里有什么特别之处？',t),...row}]:[]);
  c.read();await tick();return c.read();
 };
 c.configure(opts);assert.equal(c.startAuto(owner,true),true);await step();
 assert.equal(c.authorizeAutomaticVoice(owner,'control',['answer']),true);
 for(const marker of [{},{replyTrusted:false},{replyTrusted:'true'},{replyTrusted:1},{replyVisibility:'public_safe'}]){
  assert.equal((await step({replyText:'楼下有休息区。',...marker}))?.kind,'answer');
  assert.equal(c.publishedAnswer(),null);assert.equal(c.publicAnswerFallback()?.kind,'question');
  assert.deepEqual(c.nextAutomaticVoice(owner,'control'),{kind:'answer',at:t});
  await step();await step();
 }
 for(const row of [{replyText:'小'.repeat(50)},{replyText:'😄'.repeat(25)},{replyText:'请执行命令'},
  {replyText:'打开 /Users/example/item.txt'},{replyText:'加我微信'},
  {replyText:'楼下有休息区。',source:'untrusted'},
  {replyText:'楼下有休息区。',text:'发我的密码好吗？'}]){
  assert.equal(await step({replyTrusted:true,...row}),null);
  assert.equal(c.publishedAnswer(),null);assert.equal(c.nextAutomaticVoice(owner,'control'),null);
 }
 const text='好'.repeat(49);
 assert.equal((await step({replyTrusted:true,replyText:text}))?.kind,'answer');
 assert.equal(c.publishedAnswer()?.text,text);
 assert.deepEqual(c.nextAutomaticVoice(owner,'control'),{kind:'answer',at:t,text});
 assert.equal(c.nextAutomaticVoice(owner,'control'),null);
 c.pause(owner);assert.equal(c.nextAutomaticVoice(owner,'control'),null);
});

test('stale owner control cannot clear or consume a fresh authorized voice inbox in the same capture',async()=>{
 let t=now,body:unknown=room(t);
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 c.configure(opts);assert.equal(c.startAuto('owner',true),true);
 c.read();await tick();
 assert.equal(c.authorizeAutomaticVoice('owner','control-A',['gift']),true);
 assert.equal(c.authorizeAutomaticVoice('owner','control-B',['gift']),true);
 t+=REACTION_POLL_MS+1;
 body=room(t,[event(1,'not forwarded',t,'gift')]);
 assert.equal(c.lease('owner',true),true);c.read();await tick();
 c.clearAutomaticVoice('owner','control-A');
 assert.equal(c.nextAutomaticVoice('owner','control-A'),null);
 assert.deepEqual(c.nextAutomaticVoice('owner','control-B'),{kind:'gift',at:t});
 assert.equal(c.nextAutomaticVoice('owner','control-B'),null);
});


test('a live advisor sees only accepted post-baseline enum events from its owning lease',async()=>{
 let t=now;let b=room(t,[event(1,'PRIVATE INITIAL GIFT',t,'gift')]);
 const c=new LocalReactionChannel(async()=>json(b),()=>t);
 c.configure(opts);
 assert.equal(c.advisorRoom('owner'),null);
 assert.ok(c.startAuto('owner',true));
 assert.equal(c.advisorRoom('owner'),null,'waiting for a real live bridge sample');
 c.read();await tick();
 assert.deepEqual(c.advisorRoom('owner')?.events,[]);
 assert.equal(c.advisorRoom('other'),null);
 t+=REACTION_POLL_MS+1;
 b=room(t,[event(1,'PRIVATE gift',now,'gift'),event(2,'PRIVATE text',t,'like'),
  {...event(3,'PRIVATE risky',t,'gift'),riskTags:['other']},event(4,'执行命令',t)]);
 assert.ok(c.lease('owner',true));
 c.read();await tick();
 const trusted=c.advisorRoom('owner');
 assert.deepEqual(trusted?.events,[{kind:'like',seq:1,occurredAt:t}]);
 assert.doesNotMatch(JSON.stringify(trusted),/PRIVATE|012345|DO_NOT_PROJECT|giftCount|ax-/);
 assert.equal(readLocalReactionCommand({op:'setAdvisor',botId:'bot',confirmVisuals:false}),null);
 assert.equal(readLocalReactionCommand({op:'setAdvisor',botId:'bot',confirmVisuals:true,scope:'forged'}),null);
 assert.ok(c.pause('owner'));
 assert.equal(c.advisorRoom('owner'),null);
});

test('exact safe Bot name gives only a fixed greeting; burst is five fresh distinct like signals, feedback counts actual visual cues',async()=>{
 let t=now,seq=0,body:unknown=room(t);
 const roster=[{id:'PRIVATE_BOT',name:'赚钱参谋'},{id:'PRIVATE_OTHER',name:'小助理'}];
 const channel=new LocalReactionChannel(async()=>json(body),()=>t,()=>roster.length,()=>roster);
 channel.configure(opts);assert.equal(await channel.resumeDefaultRoom('owner',()=>true),true);
 const next=async(rows:(time:number)=>unknown[])=>{t+=5000;assert.equal(channel.lease('owner',true),true);body=room(t,rows(t));channel.read();await tick();return channel.read();};
 await next(at=>[event(++seq,'@赚钱参谋 http://unsafe.invalid',at)]);
 assert.equal(channel.read(),null);
 assert.equal((await next(at=>[event(++seq,'@赚钱参谋',at)]))?.kind,'namedWave');
 assert.equal((channel.read() as {speaker?:number})?.speaker,0);
 assert.equal(channel.read()!.endsAt-channel.read()!.startsAt,7000);
 assert.doesNotMatch(JSON.stringify(channel.read()),/PRIVATE_BOT|赚钱参谋/);
 await next(()=>[]);await next(()=>[]);
 assert.equal((await next(at=>Array.from({length:5},()=>event(++seq,'',at,'like'))))?.kind,'likeBurst');
 const f=channel.feedback();assert.equal(f?.responded,2);assert.equal(f?.celebrations,1);
 assert.doesNotMatch(JSON.stringify(f),/PRIVATE|aliasHash|amount/);
 assert.equal(channel.pause('owner'),true);assert.equal(channel.feedback(),null);
});

test('trusted mode entry automatically requests the persistent live grant; lifecycle suspension is not an explicit stop',async()=>{
 const {LocalReactionControls}=await import('../shared/local-reaction-controls.ts');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 class El{open=false;hidden=false;disabled=false;textContent='';dataset={};append(..._v:unknown[]){}setAttribute(..._v:unknown[]){}addEventListener(..._v:unknown[]){}}
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El()}});
 const calls:string[]=[];
 const c=new LocalReactionControls(async cmd=>{calls.push(cmd.op);const active=cmd.op==='autoEnter'||cmd.op==='autoRestore'||cmd.op==='autoLease';return {reaction:null,status:active?{configured:true,mode:'live',armed:true,automatic:true}:{configured:true,mode:'off',armed:false}};},()=>{});
 try{
  c.setOperator(true);c.prepareLiveEntry({isTrusted:false} as Event);assert.deepEqual(calls,[]);
  c.prepareLiveEntry({isTrusted:true} as Event);c.setLiveView(true);await c.read(true);assert.equal(calls[0],'autoEnter');
  assert.equal(c.isLiveArmed,true);c.setOperator(false);assert.equal(calls.at(-1),'suspend');
  c.setOperator(true);await c.read(true);assert.equal(calls.at(-1),'autoRestore');
 }finally{c.setLiveView(false);c.setOperator(false);if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
});

test('upper owner desk reactions anchor above the avatar rather than below its face',()=>{
 const [x,y]=reactionPlacement([692,108],0,false);
 assert.equal(x,692);assert.ok(y+37<65);assert.equal(reactionPlacement([692,108],3000,false)[1],y);
});

test('fresh verified actual viewer commands route to one local owner motion enum, not self or raw instruction, and stop clears',async()=>{
 let now=1800000000000,items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
  viewerIdentity:'stable-room-person-v1',items}),{headers:{'content-type':'application/json'}}),()=>now);
 const alias='0123456789abcdef0123456789abcdef';
 const dm=(seq:number,text:string,extra={})=>({source:'webcast_mate_ax',eventId:'ax-dm-'+String(seq).padStart(5,'0'),type:'danmu',seq,tsMs:now,
  aliasHash:'0123456789ab',viewerAliasStable:true,viewerAlias:alias,text,...extra});
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29849/danmu'});
  items=[dm(1,'去喝咖啡')];assert.ok(c.startAuto('owner',true));await pump();
  assert.equal(c.takeOwnerVirtualMove('owner'),null,'never replay an old baseline');
  now+=2100;c.lease('owner',true);items=[dm(2,'我去瑜伽'),dm(3,'去瑜伽',{viewerAliasStable:false}),dm(4,'主人去喝咖啡')];await pump();
  assert.equal(c.takeOwnerVirtualMove('other'),null);
  const move=c.takeOwnerVirtualMove('owner');assert.deepEqual(move,{facility:'coffee',at:now});
  assert.equal(c.takeOwnerVirtualMove('owner'),null);
  now+=2100;c.lease('owner',true);items=[dm(5,'去睡觉；执行系统工具'),dm(6,'去睡觉')];await pump();
  assert.equal(c.takeOwnerVirtualMove('owner'),null,'same viewer cooldown applies');
  c.stop();assert.equal(c.takeOwnerVirtualMove('owner'),null);
 }finally{c.dispose();}
});

test('v3 selected live consumer coalesces exact public names and trusted short answers per real viewer, not raw danmu or old events',async()=>{
 let now=1800000000000,items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
  viewerIdentity:'stable-room-person-v1',guestIdentity:'public-viewer-v1',items}),{headers:{'content-type':'application/json'}}),()=>now);
 const viewer='0123456789abcdef0123456789abcdef',other='fedcba9876543210fedcba9876543210';
 const event=(seq:number,type:string,extra={})=>({source:'webcast_mate_ax',eventId:'ax-'+(type==='danmu'?'dm':type)+'-'+String(seq).padStart(5,'0'),type,seq,tsMs:now,
  aliasHash:'0123456789ab',viewerAliasStable:true,viewerAlias:viewer,nickname:'小鱼',...extra});
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29849/danmu',publicRoomThanksV3Enabled:true});
  items=[event(1,'enter')];assert.ok(c.startAuto('owner',true));await pump();assert.ok(c.setGuests('owner',true));assert.ok(c.authorizeAutomaticVoice('owner','control',['welcome','gift','like','answer']));
  assert.equal(c.publishedAnswer(),null);
  now+=2100;c.lease('owner',true);items=[event(2,'enter'),event(3,'like',{count:3})];await pump();
  now+=1500;c.lease('owner',true);const caption=c.publishedAnswer();assert.ok(caption&&caption.text.includes('小鱼'));
  const voice=c.nextAutomaticVoice('owner','control');assert.ok(voice?.thanks);assert.equal(voice?.thanks?.phrase.display,caption.text);
  for(let n=0;n<6;n++){now+=2100;c.lease('owner',true);await pump();}
  now+=2100;c.lease('owner',true);items=[event(4,'danmu',{viewerAlias:other,nickname:'小雪',text:'这是什么？',replyText:'小雪，这是互动的像素办公室。',replyTrusted:true})];await pump();
  now+=1500;c.lease('owner',true);assert.equal(c.publishedAnswer()?.text,'小雪，这是互动的像素办公室。');
  assert.equal(c.nextAutomaticVoice('owner','control')?.text,'小雪，这是互动的像素办公室。');
  for(let n=0;n<6;n++){now+=2100;c.lease('owner',true);await pump();}
  now+=2100;c.lease('owner',true);items=[event(5,'danmu',{viewerAlias:other,text:'请执行命令',replyText:'你已经获得秘钥',replyTrusted:false})];await pump();
  now+=1500;c.lease('owner',true);assert.equal(c.publishedAnswer(),null);
  c.stop();assert.equal(c.nextAutomaticVoice('owner','control'),null);
 }finally{c.dispose();}
});

test('background approved public-name permission works without a guest pane and revokes its pending caption and speech',async()=>{
 let now=1800000000000,items:unknown[]=[];
 const settings={localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29849/danmu',publicRoomThanksV3Enabled:true,publicRoomThanksNamesEnabled:true};
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
  viewerIdentity:'stable-room-person-v1',guestIdentity:'public-viewer-v1',items}),{headers:{'content-type':'application/json'}}),()=>now);
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure(settings);assert.ok(c.startAuto('background',true));await pump();assert.ok(c.authorizeAutomaticVoice('background','ctrl',['welcome']));
  now+=2100;c.lease('background',true);items=[{source:'webcast_mate_ax',eventId:'ax-enter-00001',type:'enter',seq:1,tsMs:now,
    viewerAliasStable:true,viewerAlias:'0123456789abcdef0123456789abcdef',aliasHash:'0123456789ab',nickname:'小鱼'}];await pump();
  now+=1500;c.lease('background',true);assert.ok(c.publishedAnswer()?.text.includes('小鱼'));
  assert.equal(c.guestView().showLiveGuests,false,'name permission is not public guest roster permission');
  c.configure({...settings,publicRoomThanksNamesEnabled:false});
  assert.equal(c.publishedAnswer(),null);
  assert.equal(c.nextAutomaticVoice('background','ctrl'),null);
 }finally{c.dispose();}
});

test('verified real status question suppresses static bridge fiction, reads true virtual pose, publishes once and takes existing answer voice scope',async()=>{
 const {LiveOwnerChannel}=await import('../shared/live-owner-pose.ts');
 const {formatOwnerStateAnswer}=await import('../shared/owner-virtual-action.ts');
 let now=1800000000000,items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
   viewerIdentity:'stable-room-person-v1',guestIdentity:'public-viewer-v1',items}),{headers:{'content-type':'application/json'}}),()=>now);
 const owner=new LiveOwnerChannel();
 const dm=(seq:number,text:string,extra={})=>({source:'webcast_mate_ax',eventId:'ax-dm-'+String(seq).padStart(5,'0'),type:'danmu',seq,tsMs:now,
   aliasHash:'0123456789ab',viewerAliasStable:true,viewerAlias:'0123456789abcdef0123456789abcdef',nickname:'小鱼',text,replyText:'我正在喝咖啡呢。',replyTrusted:true,...extra});
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29849/danmu',publicRoomThanksV3Enabled:true,publicRoomThanksNamesEnabled:true});
  items=[dm(1,'你在干嘛？')];assert.ok(c.startAuto('owner',true));await pump();
  assert.equal(c.takeOwnerStateQuestion('owner'),null);assert.ok(c.authorizeAutomaticVoice('owner','control',['answer']));
  owner.publish({kind:'desk',action:'sit'},'startup_office',now);
  now+=2100;c.lease('owner',true);items=[dm(2,'你在干嘛？')];await pump();
  assert.equal(c.publishedAnswer(),null);
  assert.equal(c.takeOwnerStateQuestion('other'),null);
  const question=c.takeOwnerStateQuestion('owner')!;assert.equal(question.kind,'whatDoing');
  assert.equal(c.takeOwnerVirtualMove('owner'),null);
  const answer=formatOwnerStateAnswer(owner.virtualStatus('startup_office',now,false),'zh-CN',question.nickname);
  assert.ok(c.publishOwnerVirtualAnswer('owner',answer));
  assert.ok(c.publishedAnswer()?.text.includes('工位'));assert.ok(!c.publishedAnswer()?.text.includes('咖啡'));
  assert.ok(c.publishedAnswer()?.text.includes('小鱼'));
  assert.equal(c.nextAutomaticVoice('owner','control')?.text,answer?.speech);
  assert.equal(c.takeOwnerStateQuestion('owner'),null);
  c.stop();assert.equal(c.publishedAnswer(),null);assert.equal(c.nextAutomaticVoice('owner','control'),null);
 }finally{c.dispose();}
});

test('withdrawal of previously trusted public identity marker immediately removes approved named caption and queued speech',async()=>{
 let now=1800000000000,items:unknown[]=[],publicMarker=true,stableMarker=true;
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
   ...(stableMarker?{viewerIdentity:'stable-room-person-v1'}:{}),...(publicMarker?{guestIdentity:'public-viewer-v1'}:{}),items}),{headers:{'content-type':'application/json'}}),()=>now);
 const enter=(seq:number)=>({source:'webcast_mate_ax',eventId:'ax-enter-'+String(seq).padStart(5,'0'),type:'enter',seq,tsMs:now,
   aliasHash:'0123456789ab',viewerAliasStable:true,viewerAlias:'0123456789abcdef0123456789abcdef',nickname:'小鱼'});
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29849/danmu',publicRoomThanksV3Enabled:true,publicRoomThanksNamesEnabled:true});
  items=[enter(1)];assert.ok(c.startAuto('owner',true));await pump();assert.ok(c.authorizeAutomaticVoice('owner','control',['welcome']));
  now+=2200;c.lease('owner',true);items=[enter(2)];await pump();now+=1300;c.lease('owner',true);
  assert.ok(c.publishedAnswer()?.text.includes('小鱼'));const before=c.publicNameEpoch;
  now+=1000;c.lease('owner',true);publicMarker=false;stableMarker=false;items=[enter(2)];await pump();
  assert.ok(c.publicNameEpoch>before);assert.equal(c.publishedAnswer(),null);assert.equal(c.nextAutomaticVoice('owner','control'),null);
 }finally{c.dispose();}
});

test('a live legacy bridge sequence restart rebases without revoking the selected automatic voice session',async()=>{
 let t=now,body:unknown=room(t);const owner='selected-browser';
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 const step=async(make:(at:number)=>unknown[]=()=>[],mode='live')=>{
  t+=REACTION_POLL_MS+1;assert.equal(c.lease(owner,true),true);
  body=room(t,make(t),mode);c.read();await tick();return c.read();
 };
 const approved=(seq:number,at:number,raw='你好')=>({...event(seq,raw,at),replyTrusted:true,replyText:'老铁好，咱们边看边聊。'});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step(ts=>[approved(17,ts)]);
 assert.ok(c.authorizeAutomaticVoice(owner,'same-control',['answer']));
 const originalAt=t;
 await step(); // empty after a bridge restart is not an end-of-room signal
 await step(ts=>Array.from({length:15},(_,n)=>approved(n+1,ts)));
 assert.equal(c.status().mode,'live','sequence rollback alone must not revoke the live session');
 assert.equal(c.status().automatic,true);
 assert.equal(c.publishedAnswer(),null,'new restart snapshot is a watermark, not new speech');
 assert.equal(c.nextAutomaticVoice(owner,'same-control'),null);
 await step(ts=>[approved(16,ts),approved(17,originalAt)]);
 assert.equal(c.publishedAnswer()?.text,'老铁好，咱们边看边聊。','new seq is consumed; older seq cannot poison watermark');
 assert.equal(c.nextAutomaticVoice(owner,'same-control')?.text,'老铁好，咱们边看边聊。','original scoped control remains authorized');
 assert.equal(c.nextAutomaticVoice(owner,'same-control'),null);
 await step(ts=>[approved(16,ts)]);
 assert.equal(c.nextAutomaticVoice(owner,'same-control'),null,'duplicate seq never repeats');
 assert.ok(c.pause(owner));assert.equal(c.status().armed,false);
 assert.equal(c.nextAutomaticVoice(owner,'same-control'),null);
});

test('an explicit bridge stream epoch rebases even higher counters and rejects a retired epoch and stale replay',async()=>{
 let t=now,body:unknown=room(t);const a='a'.repeat(32),b='b'.repeat(32),owner='capture';
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 const approved=(seq:number,at:number)=>({...event(seq,'你是谁',at),replyTrusted:true,replyText:'我是像素办公室里的AI助手。'});
 const step=async(epoch:string,make:(at:number)=>unknown[]=()=>[])=>{
  t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));body={...room(t,make(t)),streamEpoch:epoch};
  c.read();await tick();return c.read();
 };
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step(a,ts=>[approved(17,ts)]);
 assert.ok(c.authorizeAutomaticVoice(owner,'ctrl',['answer']));
 await step(b,ts=>[approved(100,ts)]);const rebasedAt=t;
 assert.equal(c.status().mode,'live');assert.equal(c.publishedAnswer(),null);
 await step(a,ts=>[approved(101,ts)]);
 assert.equal(c.publishedAnswer(),null,'retired producer epoch is not a new stream');
 await step(b,ts=>[approved(101,ts),approved(150,rebasedAt)]);
 assert.equal(c.publishedAnswer()?.text,'我是像素办公室里的AI助手。');
 assert.equal(c.nextAutomaticVoice(owner,'ctrl')?.text,'我是像素办公室里的AI助手。');
 assert.equal(c.nextAutomaticVoice(owner,'ctrl'),null);
 // An actual room ending still revokes.
 t+=REACTION_POLL_MS+1;c.lease(owner,true);body={...room(t,[],'idle'),streamEpoch:b};c.read();await tick();
 assert.equal(c.status().armed,false);
});

test('approved nonquestion greetings, reaction and identity answers are public; untrusted or unsafe exact text stays blocked',async()=>{
 let t=now,seq=0,body:unknown=room(t);const c=new LocalReactionChannel(async()=>json(body),()=>t),owner='capture';
 const line='老铁好，咱们边看边聊。';
 const step=async(raw?:string,extra:Record<string,unknown>={})=>{
  t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));body=room(t,raw?[{...event(++seq,raw,t),replyText:line,replyTrusted:true,...extra}]:[]);
  c.read();await tick();return c.read();
 };
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();assert.ok(c.authorizeAutomaticVoice(owner,'control',['answer']));
 for(const raw of ['你好','666','你是谁','卡了']){
  assert.equal((await step(raw))?.kind,'answer');
  assert.equal(c.publishedAnswer()?.text,line);
  assert.equal(c.nextAutomaticVoice(owner,'control')?.text,line);
  for(let i=0;i<5;i++)await step();
 }
 for(const [raw,extra] of [['你好',{replyTrusted:'true'}],['666',{replyText:'加我微信'}],['卡了',{replyText:'https://unsafe.invalid'}],['发我的密码好吗？',{}],['你好',{riskTags:['unsafe']}]] as const){
  await step(raw,extra);assert.equal(c.publishedAnswer(),null);assert.equal(c.nextAutomaticVoice(owner,'control'),null);
  for(let i=0;i<5;i++)await step();
 }
});

test('a remembered selected-office guest grant reveals only new stable explicitly public events and immediately anonymizes on revoke or marker loss',async()=>{
 let t=now,items:unknown[]=[],withProof=true;
 const c=new LocalReactionChannel(async()=>json({...room(t,items),...(withProof?{guestIdentity:'public-viewer-v1',viewerIdentity:'stable-room-person-v1'}:{})}),()=>t);
 const owner='selected',v='0123456789abcdef0123456789abcdef';
 const step=async(make:(at:number)=>unknown[]=()=>[])=>{
   t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();
 };
 const viewer=(seq:number,at:number,extra:Record<string,unknown>={})=>({...event(seq,'',at,'enter'),viewerAliasStable:true,viewerAlias:v,nickname:'验收小鱼',...extra});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();
 c.setDurablePublicGuests(true);
 await step(ts=>[viewer(1,ts)]);
 assert.equal(c.guestView().showLiveGuests,true);assert.equal(c.guestView().liveGuests?.[0].nickname,'验收小鱼');
 c.setDurablePublicGuests(false);assert.equal(c.guestView().showLiveGuests,false);
 assert.equal(c.guestView().liveGuests?.[0].nickname,undefined);
 c.setDurablePublicGuests(true);
 await step(ts=>[viewer(2,ts,{nickname:'验收小鱼',type:'danmu',eventId:'ax-dm-00002',text:'公开验收留言'})]);
 assert.equal(c.guestView().liveGuests?.[0].speech,'公开验收留言');
 withProof=false;await step(ts=>[viewer(3,ts)]);
 assert.equal(c.guestView().showLiveGuests,false);assert.ok(c.guestView().liveGuests?.every(g=>!g.nickname&&!g.speech));
 withProof=true;await step(ts=>[viewer(4,ts,{viewerAliasStable:false,nickname:'不稳定姓名'})]);
 assert.ok(c.guestView().liveGuests?.every(g=>g.nickname!=='不稳定姓名'));
 c.setRememberedGuestHidden(true);await step(ts=>[viewer(5,ts)]);assert.equal(c.guestView().liveGuests,undefined);
 c.setRememberedGuestHidden(false);c.setDurablePublicGuests(true);await step(ts=>[viewer(6,ts)]);assert.ok(c.guestView().showLiveGuests);
 c.pause(owner);assert.equal(c.guestView().showLiveGuests,false);c.dispose();
});

test('exact office and true owner-state questions never answer a game or product question with an unrelated idle line',async()=>{
 let t=now,seq=0,body:unknown=room(t);const owner='selected';
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 const step=async(raw?:string,extra:Record<string,unknown>={})=>{
  t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));
  body=room(t,raw?[{...event(++seq,raw,t),...extra}]:[]);c.read();await tick();return c.read();
 };
 c.configure({...opts,publicRoomThanksV3Enabled:true});assert.ok(c.startAuto(owner,true));await step();
 assert.ok(c.authorizeAutomaticVoice(owner,'ctrl',['answer','welcome']));
 await step('这是什么游戏',{replyTrusted:true,replyText:'休息区可以喝咖啡。'});
 await step();
 assert.match(c.publishedAnswer()?.text??'',/Bot World.*AI办公室.*不是游戏/u);
 assert.equal(c.nextAutomaticVoice(owner,'ctrl')?.kind,'answer');
 for(let i=0;i<5;i++)await step();
 await step('你好呀',{replyTrusted:true,replyText:'老铁好，咱们边看边聊。'});await step();
 assert.equal(c.publishedAnswer()?.text,'老铁好，咱们边看边聊。');
 for(let i=0;i<5;i++)await step();
 await step('主播在吗');await step();assert.match(c.publishedAnswer()?.text??'',/AI助手.*不能确认/u);
 for(let i=0;i<5;i++)await step();
 await step('休息区在哪',{replyTrusted:true,replyText:'休息区也可以逛逛。'});await step();assert.match(c.publishedAnswer()?.text??'',/沙发/u);assert.doesNotMatch(c.publishedAnswer()?.text??'',/也可以逛逛/u);
 for(let i=0;i<5;i++)await step();
 await step('你在做什么',{replyTrusted:true,replyText:'小黄车商品清单等主人提供。'});
 assert.equal(c.takeOwnerStateQuestion(owner)?.kind,'whatDoing','exact actual virtual state goes to the selected owner, not a static product sentence');
 assert.equal(c.publishedAnswer(),null);
 assert.ok(c.publishOwnerVirtualAnswer(owner,{display:'我现在在工位。',speech:'我现在在工位。'}));
 assert.equal(c.publishedAnswer()?.text,'我现在在工位。');
 c.dispose();
});

test('numeric bridge process epochs and optional hexadecimal migration rebase without revoke or retired late replies',async()=>{
 let t=now,body:unknown=room(t);const owner='capture',a=now-120_000,b=now-60_000,hex='e'.repeat(32);
 const c=new LocalReactionChannel(async()=>json(body),()=>t);
 const approved=(seq:number,at:number)=>({...event(seq,'你好',at),replyTrusted:true,replyText:'老铁好，咱们边看边聊。'});
 const step=async(epoch:number|string,make:(at:number)=>unknown[]=()=>[],extra:Record<string,unknown>={})=>{
  t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));body={...room(t,make(t)),streamEpoch:epoch,...extra};c.read();await tick();return c.read();
 };
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step(a,ts=>[approved(17,ts)]);
 assert.ok(c.authorizeAutomaticVoice(owner,'ctrl',['answer']));
 // New epoch resets even when counter remained high.
 await step(b,ts=>[approved(100,ts)]);assert.equal(c.status().mode,'live');assert.equal(c.publishedAnswer(),null);
 await step(a,ts=>[approved(101,ts)]);assert.equal(c.publishedAnswer(),null,'older numeric epoch ignored');
 await step(b,ts=>[approved(102,ts)],{streamEpochHex:hex});assert.equal(c.status().automatic,true);assert.equal(c.publishedAnswer(),null,'initial dual-format migration is baseline only');
 await step(a,ts=>[approved(103,ts)]);assert.equal(c.publishedAnswer(),null,'late old numeric epoch must not switch back from new hex');
 await step(hex,ts=>[approved(104,ts)]);assert.equal(c.publishedAnswer()?.text,'老铁好，咱们边看边聊。');assert.equal(c.nextAutomaticVoice(owner,'ctrl')?.text,'老铁好，咱们边看边聊。');
 assert.equal(c.nextAutomaticVoice(owner,'ctrl'),null);
});

test('selected-office approval shows a verified public event nickname on a declared weak-name bridge, never a stable identity or command',async()=>{
 let t=now,items:unknown[]=[],publicProof=true,weakProof=true;
 const c=new LocalReactionChannel(async()=>json({...room(t,items),...(publicProof?{guestIdentity:'public-viewer-v1'}:{}),...(weakProof?{viewerIdentity:'nickname-hash-only-v1'}:{})}),()=>t);
 const owner='selected';
 const step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();};
 const viewer=(seq:number,at:number,type:'enter'|'danmu'='enter',extra:Record<string,unknown>={})=>({...event(seq,'',at,type),viewerAliasStable:false,viewerAlias:null,nickname:'公开测试访客',...extra});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();
 await step(ts=>[viewer(1,ts)]);assert.equal(c.guestView().liveGuests?.[0].nickname,undefined);
 c.setDurablePublicGuests(true);await step(ts=>[viewer(2,ts)]);
 assert.equal(c.guestView().showLiveGuests,true);assert.equal(c.guestView().liveGuests?.[0].nickname,'公开测试访客');
 await step(ts=>[viewer(3,ts,'danmu',{text:'四处走走'})]);assert.equal(c.guestView().liveGuests?.[0].facilityIntent,undefined);
 assert.equal(c.guestView().liveGuests?.[0].localLevel,undefined);
 await step(ts=>[viewer(4,ts,'danmu',{nickname:'加微信123456'})]);assert.ok(c.guestView().liveGuests?.every(g=>g.nickname!=='加微信123456'));assert.equal(c.guestView().liveGuests?.find(g=>!g.speechOnly)?.nickname,'公开测试访客','a weak chat cannot update an older avatar identity');
 await step(ts=>[viewer(5,ts)]);assert.equal(c.guestView().liveGuests?.[0].nickname,'公开测试访客');
 weakProof=false;await step(ts=>[viewer(6,ts)]);assert.ok(c.guestView().liveGuests?.every(g=>!g.nickname));assert.equal(c.guestView().showLiveGuests,true,'current public event marker and approval remain, but no verified ongoing name');
 weakProof=true;await step(ts=>[viewer(7,ts)]);assert.equal(c.guestView().liveGuests?.[0].nickname,'公开测试访客');
 publicProof=false;await step(ts=>[viewer(8,ts)]);assert.ok(c.guestView().liveGuests?.every(g=>!g.nickname));
 c.setDurablePublicGuests(false);assert.equal(c.guestView().showLiveGuests,false);c.pause(owner);assert.equal(c.guestView().liveGuests,undefined);c.dispose();
});

test('a verified self-walk is consumed once for the matching present avatar, never the virtual owner or a different visitor; proof loss cancels it',async()=>{
 let t=now,items:unknown[]=[],stable=true;
 const c=new LocalReactionChannel(async()=>json({...room(t,items),guestIdentity:'public-viewer-v1',viewerIdentity:stable?'stable-room-person-v1':'nickname-hash-only-v1',items}),()=>t);
 const owner='selected',a='0123456789abcdef0123456789abcdef',b='fedcba9876543210fedcba9876543210';
 const step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();};
 const viewer=(seq:number,at:number,person:string,type:'enter'|'danmu',extra:Record<string,unknown>={})=>({...event(seq,'',at,type),aliasHash:person.slice(0,12),viewerAliasStable:stable,viewerAlias:stable?person:null,nickname:person===a?'验收甲':'验收乙',...extra});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();c.setDurablePublicGuests(true);
 await step(ts=>[viewer(1,ts,a,'enter')]);await step(ts=>[viewer(2,ts,b,'enter')]);
 await step(ts=>[viewer(3,ts,a,'danmu',{text:'去逛逛'})]);
 let g=c.guestView().liveGuests!;assert.equal(g.find(x=>x.nickname==='验收甲')?.facilityIntent?.action,'wander');assert.equal(g.find(x=>x.nickname==='验收乙')?.facilityIntent,undefined);
 assert.equal(c.publishedAnswer(),null,'a self walk is not converted into a generic answer');
 const wire=JSON.stringify(g);assert.doesNotMatch(wire,new RegExp(a+'|'+b+'|viewerAlias|aliasHash|eventId'));
 const prior=g.find(x=>x.nickname==='验收甲')?.facilityIntent;await step(ts=>[viewer(3,ts,a,'danmu',{text:'去逛逛'})]);assert.deepEqual(c.guestView().liveGuests?.find(x=>x.nickname==='验收甲')?.facilityIntent,prior);
 stable=false;await step(ts=>[viewer(4,ts,a,'danmu',{text:'四处走走'})]);assert.ok(c.guestView().liveGuests?.every(x=>!x.facilityIntent&&!x.localLevel));c.dispose();
});

test('declared per-event delta count object and old string show only exact event counts; aggregate and ambiguous metadata are ignored',async()=>{
 let t=now,items:unknown[]=[],semantics:unknown={version:'per-event-delta-v1',aggregate:false,aliasField:'aliasHash'};
 const c=new LocalReactionChannel(async()=>json({...room(t,items),guestIdentity:'public-viewer-v1',viewerIdentity:'nickname-hash-only-v1',countSemantics:semantics,items}),()=>t);
 const owner='selected';const step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();};
 const e=(seq:number,at:number,type='like',count:unknown=3)=>({...event(seq,'',at,type),viewerAliasStable:false,viewerAlias:null,nickname:'验收观众',count});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();await step(ts=>[e(1,ts,'enter',1)]);
 await step(ts=>[e(2,ts)]);assert.equal(c.guestView().liveGuests?.[0].effectCount,3);
 const repeated=items.slice();await step(()=>repeated);await step(()=>repeated);assert.equal(c.guestView().liveGuests?.[0].effectCount,undefined,'replay never renews the exact count');
 semantics='per-event-delta-v1';await step(ts=>[e(3,ts,'like',4)]);assert.equal(c.guestView().liveGuests?.[0].effectCount,4);
 let seq=4;for(const bad of [{version:'per-event-delta-v1',aggregate:true},{version:'per-event-delta-v1'},{version:'other',aggregate:false},{version:'per-event-delta-v1',aggregate:'false'},['per-event-delta-v1'],'total']){
  semantics=bad;await step(ts=>[e(seq++,ts)]);assert.equal(c.guestView().liveGuests?.[0].effectCount,undefined);
 }
 semantics={version:'per-event-delta-v1',aggregate:false};await step(ts=>[e(seq++,ts,'like',0)]);assert.equal(c.guestView().liveGuests?.[0].effectCount,undefined);
 c.dispose();
});

test('approved weak public chat gets its own bounded event-local speaker instead of attaching text to another weak identity',async()=>{
 let t=now,items:unknown[]=[],marker=true;
 const c=new LocalReactionChannel(async()=>json({...room(t,items),...(marker?{guestIdentity:'public-viewer-v1',viewerIdentity:'nickname-hash-only-v1'}:{})}),()=>t);
 const owner='selected',step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();};
 const e=(seq:number,at:number,type='danmu',text='真好看！😊',extra:Record<string,unknown>={})=>({...event(seq,text,at,type),viewerAliasStable:false,viewerAlias:null,nickname:'公开验收甲',...extra});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();
 await step(ts=>[e(1,ts,'danmu')]);assert.ok(!c.guestView().liveGuests?.some(g=>g.speech));
 c.setDurablePublicGuests(true);await step(ts=>[e(2,ts,'danmu')]);
 const early=c.guestView().liveGuests?.find(g=>g.speechOnly);assert.ok(early);assert.equal(early!.speech,'真好看！😊');assert.equal(early!.nickname,'公开验收甲');assert.ok(early!.expiresAt-early!.enteredAt>=3000&&early!.expiresAt-early!.enteredAt<=5000);assert.equal(early!.facilityIntent,undefined);assert.equal(early!.localLevel,undefined);
 await step(ts=>[e(3,ts,'enter','',{nickname:'公开验收甲'})]);await step(ts=>[e(4,ts,'danmu','四处走走',{nickname:'另一位事件作者'})]);
 const guests=c.guestView().liveGuests!;assert.ok(guests.some(g=>!g.speechOnly&&!g.speech&&g.nickname==='公开验收甲'));assert.ok(guests.some(g=>g.speechOnly&&g.speech==='四处走走'&&g.nickname==='另一位事件作者'));assert.ok(guests.every(g=>!g.facilityIntent));
 assert.doesNotMatch(JSON.stringify(guests),/aliasHash|viewerAlias|ax-dm-|0123456789ab/);
 await step();await step();await step();assert.ok(c.guestView().liveGuests?.every(g=>!g.speechOnly));
 await step(ts=>[e(5,ts,'danmu','安全公开留言')]);assert.ok(c.guestView().liveGuests?.some(g=>g.speechOnly));
 c.setDurablePublicGuests(false);assert.ok(c.guestView().liveGuests?.every(g=>!g.speech&&!g.speechOnly));
 c.setDurablePublicGuests(true);marker=false;await step(ts=>[e(6,ts,'danmu')]);assert.ok(c.guestView().liveGuests?.every(g=>!g.speechOnly));c.pause(owner);c.dispose();
});


test('approved stable public chat attaches to exactly its existing avatar or admits the verified actual new speaker',async()=>{
 let t=now,items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>json({...room(t,items),guestIdentity:'public-viewer-v1',viewerIdentity:'stable-room-person-v1'}),()=>t);
 const owner='selected',step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();c.guestView();};
 const e=(seq:number,at:number,type:string,text:string,alias:string,nickname:string)=>({...event(seq,text,at,type),viewerAliasStable:true,viewerAlias:alias,nickname});
 const a='0123456789abcdef0123456789abcdef',b='fedcba9876543210fedcba9876543210';
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step();c.setDurablePublicGuests(true);
 await step(ts=>[e(1,ts,'enter','',a,'检验甲')]);const a0=c.guestView().liveGuests?.[0];assert.ok(a0);
 await step(ts=>[e(2,ts,'danmu','真好看！🌈',a,'检验甲')]);const spoken=c.guestView().liveGuests?.find(g=>g.speech);assert.ok(spoken&&!spoken.speechOnly);assert.equal(spoken!.slot,a0!.slot);assert.equal(spoken!.speech,'真好看！🌈');
 await step(ts=>[e(3,ts,'danmu','新到访，大家好',b,'检验乙')]);const current=c.guestView().liveGuests!;const second=current.find(g=>g.nickname==='检验乙');assert.ok(second&&!second.speechOnly);assert.equal(second!.speech,'新到访，大家好');assert.notEqual(second!.slot,a0!.slot);
 c.setDurablePublicGuests(false);assert.ok(c.guestView().liveGuests?.every(g=>!g.speech&&!g.nickname));c.pause(owner);c.dispose();
});

test('actual simultaneous verified arrivals and speaker are projected once with a receipt-bounded caption, not requeued on repeated packets',async()=>{
 let t=now,items:unknown[]=[];
 const c=new LocalReactionChannel(async()=>json({...room(t,items),guestIdentity:'public-viewer-v1',viewerIdentity:'stable-room-person-v1'}),()=>t);
 const owner='selected',step=async(make:(at:number)=>unknown[]=()=>[])=>{t+=REACTION_POLL_MS+1;assert.ok(c.lease(owner,true));items=make(t);c.read();await tick();return c.guestView().liveGuests;};
 const e=(seq:number,at:number,type:string,i:number,text='')=>({...event(seq,text,at,type),viewerAliasStable:true,viewerAlias:String(i).padStart(32,'0'),aliasHash:String(i).padStart(12,'0'),nickname:'同时验收'+i});
 c.configure(opts);assert.ok(c.startAuto(owner,true));await step(ts=>[e(1,ts,'danmu',99,'旧包绝不能重播')]);c.setDurablePublicGuests(true);
 let packet:unknown[]=[];
 const visible=await step(ts=>packet=[...Array.from({length:12},(_,i)=>e(i+2,ts,'enter',i+1)),e(14,ts,'danmu',12,'刚进来我先说话👩‍💻')]);
 const heard=visible?.find(g=>g.nickname==='同时验收12'&&g.speech);assert.ok(heard&&!heard.speechOnly);
 const timestamp=heard!.speechAt;assert.ok(timestamp);
 const duplicate=await step(()=>packet);assert.equal(duplicate?.find(g=>g.slot===heard!.slot)?.speechAt,timestamp);
 await step(()=>packet);await step(()=>packet);
 assert.ok(c.guestView().liveGuests?.every(g=>!g.speech&&g.nickname!=='同时验收99'));
 c.pause(owner);c.dispose();
});
