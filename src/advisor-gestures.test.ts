import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ADVISOR_IDLE_GAP_MS as idle,ADVISOR_MILESTONE_GAP_MS as celebration,
 ADVISOR_QUIET_GAP_MS as quiet,ADVISOR_REMINDERS,AdvisorGestureDirector,
 advisorReminderText,readAdvisorPublicVisual,type AdvisorRoomSample,type AdvisorSignalKind} from '../shared/advisor-gesture-policy.ts';
import {advisorBadgePlacement,advisorPose,paintAdvisorGesture} from '../shared/advisor-gesture-paint.ts';

const t0=1770000800000,h=3_600_000;
const occupancy={owner:false,voice:false,report:false,artifact:false};
const actor=(now:number,work:'idle'|'working'|'unknown'='idle')=>({role:'advisor' as const,slot:4,dedicated:true,
 observing:true,work,sampledAt:now-2});
const frame=(now:number,patch:Partial<AdvisorRoomSample>={}):AdvisorRoomSample=>({
 now,scope:'live',roomEpoch:1,bridgeEpoch:1,optIn:true,ownerApproved:true,captureOwned:true,
 publicMotionAllowed:true,officeLive:true,operatorLease:true,paused:false,takeover:false,
 leaseUntil:now+10_000,bridgeHealthy:true,bridgeSampleAt:now-1,advisor:actor(now),occupancy,eventSeq:0,
 signals:[],reducedMotion:false,...patch
});
const signal=(kind:AdvisorSignalKind,seq:number,occurredAt:number)=>({kind,seq,occurredAt});
const evidence=(time:number,totalLikes:number,elapsedMs?:number)=>({verified:true,sampledAt:time,totalLikes,elapsedMs});
const msg=(time:number,since:number,messageSeq:number)=>({verified:true,sampledAt:time,since,messageSeq});
const id=(full:ReturnType<AdvisorGestureDirector['tick']>)=>full?.privateVisual.id??null;

test('untrusted, inapplicable or incomplete rooms do not promote a role or start gestures',()=>{
 for(const patch of [
  {optIn:false},{ownerApproved:false},{captureOwned:false},{officeLive:false},{operatorLease:false},{paused:true},
  {takeover:true},{bridgeHealthy:false},{bridgeSampleAt:t0-15_000},{leaseUntil:t0},{leaseUntil:t0+90_000},
  {advisor:null},{advisor:actor(t0,'working')},{advisor:actor(t0,'unknown')},{advisor:{...actor(t0),dedicated:false}},
  {advisor:{...actor(t0),observing:false}},{advisor:{...actor(t0),slot:20}},{advisor:{...actor(t0),sampledAt:t0-60_000}},
  {advisor:{...actor(t0),role:'worker'}} as unknown as Partial<AdvisorRoomSample>,
 ]){
  const d=new AdvisorGestureDirector();
  assert.equal(d.tick(frame(t0,patch)),null);
  const later=t0+idle+1;
  assert.equal(d.tick(frame(later,{...patch,eventSeq:1,signals:[signal('gift',1,later)]})),null,JSON.stringify(patch));
 }
});

test('five idle motions rotate in the approved order, no idle hint before eight minutes',()=>{
 const d=new AdvisorGestureDirector();
 assert.equal(d.tick(frame(t0)),null);
 assert.equal(d.tick(frame(t0+idle-1)),null);
 const ids=[];
 for(let i=1;i<=6;i++){
  const out=d.tick(frame(t0+i*idle));
  ids.push(id(out));
  assert.equal(out?.privateReminder,null);
  assert.equal(out?.publicVisual?.slot,4);
  assert.equal(d.tick(frame(t0+i*idle+5000)),null);
 }
 assert.deepEqual(ids,['idle.look','idle.note','idle.think','idle.back','idle.stretch','idle.look']);
});

test('fixture survives visually but cannot create an ordinary/live capture cue',()=>{
 const d=new AdvisorGestureDirector();
 d.tick(frame(t0,{scope:'fixture'}));
 const t=t0+100;
 const out=d.tick(frame(t,{scope:'fixture',eventSeq:1,signals:[signal('gift',1,t)]}));
 assert.equal(out?.privateVisual.scope,'fixture');assert.equal(id(out),'ev.gift');assert.equal(out?.publicVisual,null);
 assert.equal(readAdvisorPublicVisual(out?.privateVisual,t),null);
});

test('gift nod then wave, likes wave, and entry looks up; no real text metadata',()=>{
 for(const [kind,expected,motion] of [
   ['gift','ev.gift','thanks'],['like','ev.like','wave'],['enter','ev.enter','look-up'],
 ] as const){
  const d=new AdvisorGestureDirector();d.tick(frame(t0));
  const t=t0+10;
  const out=d.tick(frame(t,{eventSeq:1,signals:[signal(kind,1,t)]}));
  assert.equal(id(out),expected);assert.equal(out?.publicVisual?.motion,motion);
  assert.equal(out?.privateReminder,null);
  assert.deepEqual(Object.keys(out!.publicVisual!).sort(),['endsAt','motion','reducedMotion','scope','slot','startsAt']);
  if(kind==='gift'){
   assert.equal(advisorPose(out!.privateVisual,t+300)?.phase,'nod');
   assert.equal(advisorPose(out!.privateVisual,t+Math.floor((out!.privateVisual.endsAt-t)*.75))?.phase,'wave');
  }
 }
});

test('only four fixed localized prompts exist, all stay private and below 49 in UTF16 and Unicode',()=>{
 for(const lines of Object.values(ADVISOR_REMINDERS)){
  assert.deepEqual(Object.keys(lines).sort(),['connect','lag','office','quiet']);
  for(const content of Object.values(lines)){
   assert.ok(content.length<=49,content);
   assert.ok(Array.from(content).length<=49,content);
   assert.doesNotMatch(content,/@|https?:|[¥€$]|立即|马上/u);
  }
 }
 assert.equal(advisorReminderText('lag','zh-CN'),'有人说卡，承认下看到了在查');
 assert.equal(advisorReminderText('office','zh-CN'),'有人问画面是什么，可以回一句');
 assert.equal(advisorReminderText('connect','zh-CN'),'有人想来连线。这场不连就直接说');
 assert.equal(advisorReminderText('quiet','zh-CN'),'公屏有点安静，说句话？');
 for(const [kind,reminder] of [['lag_report','lag'],['office_question','office'],['connect_request','connect']] as const){
  const d=new AdvisorGestureDirector();d.tick(frame(t0));
  const t=t0+20,out=d.tick(frame(t,{eventSeq:1,signals:[signal(kind,1,t)]}));
  assert.equal(out?.privateReminder,reminder);
  assert.equal(out?.publicVisual?.motion,'raise-card');
  assert.doesNotMatch(JSON.stringify(out?.publicVisual),/有人|卡|lag|connect|privateReminder|question/u);
 }
});

test('first snapshot only baselines; stale, forged/free-form and invalid-in-batch signals are ignored',()=>{
 const d=new AdvisorGestureDirector();
 assert.equal(d.tick(frame(t0,{eventSeq:4,signals:[signal('gift',4,t0)]})),null);
 const t=t0+40;
 const raw=[
  signal('gift',4,t),
  signal('gift',5,t0-1),
  {...signal('lag_report',6,t),text:'fake raw'},
  {kind:'surprise',seq:7,occurredAt:t},
  signal('gift',8,t+1000),
  signal('gift',9,t),signal('lag_report',9,t),
  signal('gift',100,t),
 ] as AdvisorRoomSample['signals'];
 assert.equal(d.tick(frame(t,{eventSeq:9,signals:raw})),null);
 assert.equal(d.tick(frame(t+10,{eventSeq:9,signals:[signal('like',9,t+10)]})),null);
 assert.equal(d.tick(frame(t+20,{eventSeq:70,signals:Array.from({length:30},(_,i)=>signal('gift',11+i,t+20))})),null);
 assert.equal(id(d.tick(frame(t+30,{eventSeq:71,signals:[signal('gift',71,t+30)]}))),'ev.gift');
});

test('higher priority can replace a low gesture; low, cooldown and suppressed signals are never queued',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0));
 let t=t0+40;
 assert.equal(id(d.tick(frame(t,{eventSeq:1,signals:[signal('like',1,t)]}))),'ev.like');
 t+=20;assert.equal(id(d.tick(frame(t,{eventSeq:2,signals:[signal('lag_report',2,t)]}))),'ev.lag');
 t+=20;assert.equal(id(d.tick(frame(t,{eventSeq:3,signals:[signal('gift',3,t)]}))),'ev.lag');
 t+=5000;assert.equal(d.tick(frame(t,{eventSeq:3,signals:[signal('gift',3,t)]})),null);
 t+=500;assert.equal(d.tick(frame(t,{eventSeq:4,signals:[signal('lag_report',4,t)]})),null);
});

test('owner, voice, report or thumbnail clears any current gesture and consumes new events',()=>{
 for(const layer of ['owner','voice','report','artifact'] as const){
  const d=new AdvisorGestureDirector();d.tick(frame(t0));
  let t=t0+20;assert.equal(id(d.tick(frame(t,{eventSeq:1,signals:[signal('like',1,t)]}))),'ev.like');
  t+=10;assert.equal(d.tick(frame(t,{eventSeq:2,signals:[signal('lag_report',2,t)],occupancy:{...occupancy,[layer]:true}})),null);
  t+=10;assert.equal(d.tick(frame(t,{eventSeq:2,signals:[signal('lag_report',2,t)]})),null);
 }
});

test('Working, stale, pause, operator lease loss, source reconnect or exit revoke and do not replay',()=>{
 for(const gate of [
  (t:number)=>({advisor:actor(t,'working')}),()=>({bridgeHealthy:false}),()=>({paused:true}),
  ()=>({operatorLease:false}),()=>({officeLive:false}),()=>({takeover:true}),()=>({captureOwned:false}),
  (t:number)=>({bridgeSampleAt:t-12_001}),()=>({bridgeEpoch:2}),
 ]){
  const d=new AdvisorGestureDirector();d.tick(frame(t0));
  let t=t0+30;assert.equal(id(d.tick(frame(t,{eventSeq:1,signals:[signal('gift',1,t)]}))),'ev.gift');
  t+=20;assert.equal(d.tick(frame(t,{eventSeq:2,signals:[signal('lag_report',2,t)],...gate(t)})),null);
  t+=50;assert.equal(d.tick(frame(t,{eventSeq:2,signals:[signal('lag_report',2,t)]})),null);
 }
});

test('same-epoch sequence reset does not replay even after relocking; a new epoch must baseline first',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0,{eventSeq:7}));
 assert.equal(d.tick(frame(t0+20,{eventSeq:1,paused:true})),null);
 assert.equal(d.tick(frame(t0+21,{eventSeq:1})),null);
 assert.equal(d.tick(frame(t0+22,{eventSeq:2,signals:[signal('gift',2,t0+22)]})),null);
 assert.equal(d.tick(frame(t0+23,{bridgeEpoch:2,eventSeq:2,signals:[signal('gift',2,t0+23)]})),null);
 assert.equal(id(d.tick(frame(t0+24,{bridgeEpoch:2,eventSeq:3,signals:[signal('gift',3,t0+24)]}))),'ev.gift');
});

test('1064 is baseline, 1999 not a crossing, 2000 only once and replaces a coincident normal like',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0,{milestones:evidence(t0,1064)}));
 let t=t0+60;assert.equal(d.tick(frame(t,{milestones:evidence(t,1999)})),null);
 t+=60;assert.equal(id(d.tick(frame(t,{eventSeq:1,signals:[signal('like',1,t)],milestones:evidence(t,2000)}))),'ms.like1k');
 t+=5000;assert.equal(d.tick(frame(t,{eventSeq:1,milestones:evidence(t,2000)})),null);
 t+=20;assert.equal(d.tick(frame(t,{eventSeq:1,milestones:evidence(t,9000)})),null);
 t+=celebration+1;
 assert.notEqual(id(d.tick(frame(t,{eventSeq:1,milestones:evidence(t,9000)}))),'ms.like1k');
 t+=10;assert.equal(id(d.tick(frame(t,{eventSeq:1,milestones:evidence(t,10_000)}))),'ms.like1k');
});

test('only verified elapsed-time crossing celebrates; hitting multiple unseen thresholds still one cue',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0,{milestones:evidence(t0,0,h-1)}));
 let t=t0+50;
 assert.equal(d.tick(frame(t,{milestones:{...evidence(t,0,h),verified:false}})),null);
 t+=100;
 assert.equal(d.tick(frame(t,{milestones:evidence(t,0,2*h-1)})),null);
 t+=100;
 assert.equal(id(d.tick(frame(t,{milestones:evidence(t,0,4*h)}))),'ms.hour');
 t+=5000;
 assert.equal(d.tick(frame(t,{milestones:evidence(t,0,4*h)})),null);
});

test('detached/reconnect and counter resets rebaseline, cannot replay a seen bucket',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0,{milestones:evidence(t0,999)}));
 assert.equal(id(d.tick(frame(t0+10,{milestones:evidence(t0+10,1000)}))),'ms.like1k');
 let t=t0+celebration+100;
 assert.equal(d.tick(frame(t,{bridgeHealthy:false,milestones:evidence(t,2000)})),null);
 t+=20;
 assert.equal(d.tick(frame(t,{bridgeEpoch:2,milestones:evidence(t,3000)})),null);
 t+=20;
 assert.equal(d.tick(frame(t,{bridgeEpoch:2,milestones:evidence(t,999)})),null);
 t+=20;
 assert.equal(d.tick(frame(t,{bridgeEpoch:2,milestones:evidence(t,3000)})),null);
 t+=20;
 assert.equal(id(d.tick(frame(t,{bridgeEpoch:2,milestones:evidence(t,4000)}))),'ms.like1k');
});

test('quiet requires verified stable 20 minute evidence, not mere absence of events',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0,{eventSeq:3,quiet:msg(t0,t0-quiet,3)}));
 const before=t0+quiet-1;
 assert.notEqual(id(d.tick(frame(before,{eventSeq:3,quiet:msg(before,t0-quiet,3)}))),'ev.quiet');
 const t=t0+quiet+1;
 assert.notEqual(id(d.tick(frame(t,{eventSeq:3,quiet:{...msg(t,t0-quiet,3),verified:false}}))),'ev.quiet');
 assert.equal(id(d.tick(frame(t+1,{eventSeq:3,quiet:msg(t+1,t0-quiet,3)}))),'ev.quiet');
 const later=t+celebration+100;
 assert.notEqual(id(d.tick(frame(later,{eventSeq:3,quiet:msg(later,t0-quiet,3)}))),'ev.quiet');
 assert.equal(d.tick(frame(later+10,{bridgeEpoch:2,eventSeq:3,quiet:msg(later+10,t0,3)})),null);
 assert.notEqual(id(d.tick(frame(later+30,{bridgeEpoch:2,eventSeq:3,quiet:msg(later+30,t0,3)}))),'ev.quiet');
});

test('no public output without specific permission, and safe projection never returns sensitive extras',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0));
 const t=t0+100;
 const out=d.tick(frame(t,{eventSeq:1,signals:[signal('office_question',1,t)],publicMotionAllowed:false}));
 assert.equal(out?.privateReminder,'office');assert.equal(out?.publicVisual,null);
 const s={scope:'live',slot:4,motion:'raise-card',startsAt:t,endsAt:t+4200,reducedMotion:false};
 const passed=readAdvisorPublicVisual({...s,text:'alias @x',amount:900,reminder:'office',id:'ev.ask',roomEpoch:9},t);
 assert.deepEqual(passed,s);
 for(const patch of [{scope:'fixture'},{slot:30},{motion:'private-dialogue'},{startsAt:t+1},{endsAt:t},{endsAt:t+5000}]){
  assert.equal(readAdvisorPublicVisual({...s,...patch},t),null);
 }
});

test('paint is text-free, reduced motion static, reservation-safe and leaves actors alone',()=>{
 const d=new AdvisorGestureDirector();d.tick(frame(t0));
 const t=t0+100;
 const out=d.tick(frame(t,{eventSeq:1,signals:[signal('gift',1,t)],reducedMotion:true}));
 const v=out!.publicVisual!;
 assert.deepEqual(advisorPose(v,t+20),advisorPose(v,t+1200));
 const safe={x:80,y:80,w:1000,h:600},foot=[530,440] as const;
 const blocked=[{x:450,y:335,w:220,h:54}];
 assert.equal(advisorBadgePlacement(foot,0,safe,blocked),null);
 assert.equal(advisorBadgePlacement(foot,0,safe,[{x:512,y:340,w:40,h:40}])?.x,554);
 let painted=0,restored=false;
 const ctx={globalAlpha:1,save(){},translate(){},fillRect(){painted++},restore(){restored=true},
  fillText(){throw new Error('projected text is forbidden')}} as unknown as CanvasRenderingContext2D;
 assert.equal(paintAdvisorGesture(ctx,v,foot,t+100,safe,blocked),false);
 assert.equal(painted,0);
 assert.equal(paintAdvisorGesture(ctx,v,foot,t+100,safe,[]),true);
 assert.ok(painted>2&&restored);
 assert.deepEqual(foot,[530,440]);
});
