import {assert,test} from 'orca/testing';
import {safeOfficeScene,projectOfficeForLive} from '../shared/live-office-model.ts';
import {safeCaptureState,idleOfflineScene} from '../shared/live-output-state.ts';
import {PublicLines,workLabel,readPublicWork,type PublicWork} from '../shared/public-work.ts';
import {boardArea} from '../shared/showcase-paint.ts';
import {createEmptySnapshot,type BotState} from './types.ts';

test('sixteen worker states reach the public projection without task, tool, identity or invented progress',()=>{
 const world=createEmptySnapshot();world.runtime.connected=true;
 for(let i=0;i<16;i++){
  const id='PRIVATE-'+i;world.botOrder.push(id);
  world.bots[id]={id,name:id,specialty:id,currentTaskTitle:id,homeChatId:id,status:{kind:'Working',tool:id},currentTool:id} as BotState;
 }
 const scene=projectOfficeForLive(world,{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{}});
 const clean=safeCaptureState({scene,feed:'connected'},1000).scene;
 assert.equal(clean.coworkers.length,16);
 assert.doesNotMatch(JSON.stringify(clean),/PRIVATE|progressPct|phase|tool|prompt|message|botId/);
 for(const row of clean.coworkers){
  assert.equal(row.speechKey,'Working');
  assert.deepEqual((['zh-CN','en','ko','zh-CN'] as const).map(l=>workLabel(row,l)),['工作中','Working','작업 중','工作中']);
 }
});
test('progress accepts only integer percentages and closed phases for a working actor',()=>{
 for(const p of [-1,101,1.5,Infinity,NaN,{},'60%',null]){
  const row=readPublicWork('Working',{speechKey:'PRIVATE',phase:'PRIVATE',progressPct:p});
  assert.deepEqual(row,{status:'Working'});
 }
 const row={phase:'checking',progressPct:60,speechKey:'Working',text:'PRIVATE',name:'PRIVATE',bubble:'PRIVATE'};
 assert.deepEqual(readPublicWork('Idle',row),{status:'Idle'});
 const scene=safeOfficeScene({connected:true,coworkers:[{status:'Working',...row}]});
 assert.equal(workLabel(scene.coworkers[0],'zh-CN'),'检查中 60%');
 assert.doesNotMatch(JSON.stringify(scene),/PRIVATE/);
});
test('public lines limit simultaneous speech, expire, cancel on state changes and respect cooldown',()=>{
 const lines=new PublicLines();
 const rows=(status:PublicWork['status'])=>Array.from({length:16},()=>({status,speechKey:status}));
 lines.update(rows('Idle'),0);assert.deepEqual(lines.read(0),[]);
 lines.update(rows('Working'),10);assert.deepEqual(lines.read(11),[0,1]);
 lines.update(rows('Paused'),20);assert.deepEqual(lines.read(20),[2,3]);
 assert.deepEqual(lines.read(3500),[]);
 lines.update([],4000);lines.update(rows('Working'),4100);
 assert.deepEqual(lines.read(4200),[0]);
});
test('stale and rehearsal capture drops the showcase; malformed public fields fail closed',()=>{
 const report={kind:'report',title:'Studio notes',lines:['Spring colors']};
 const scene={connected:true,theme:'startup_office',deliveryShowcase:[report],coworkers:[]};
 const fresh=safeCaptureState({scene,feed:'connected'},0).scene;
 assert.deepEqual(fresh.deliveryShowcase,[report]);
 assert.equal(idleOfflineScene(fresh).deliveryShowcase,undefined);
 for(const changes of [{feed:'retrying'},{rehearsal:true}])assert.equal(safeCaptureState({scene,...changes},0).scene.deliveryShowcase,undefined);
 for(const extra of [{botId:'PRIVATE'},{title:'/tmp/private'},{lines:['private message']}]){
  assert.equal(safeOfficeScene({...scene,deliveryShowcase:[{...report,...extra}]}).deliveryShowcase,undefined);
 }
});
test('board space is disjoint from the complete office at supported sizes',()=>{
 for(const [w,h] of [[1920,1080],[1600,900],[1280,720],[960,540],[420,800],[720,420]]){
  for(let n=0;n<=5;n++){
   const b=boardArea(w,h,n);
   assert.ok(b.stageW>0&&b.stageH>0&&(b.stageW<=b.x||b.stageH<=b.y));
   assert.ok(b.x+b.width<=w&&b.y+b.height<=h);
  }
 }
});

test('a quiet office rotates only factual state lines, without a fake completion or offline speech',()=>{
 const lines=new PublicLines();
 lines.update([{status:'Idle',speechKey:'Idle'},{status:'Idle',speechKey:'Idle'}],1);
 lines.pulse(15000);assert.deepEqual(lines.read(15000),[0]);
 lines.pulse(30000);assert.deepEqual(lines.read(30000),[1]);
 lines.update([{status:'Idle'}],31000);
 lines.pulse(45000);assert.deepEqual(lines.read(45000),[]);
});

test('selected working agent supplies structured details only, preserving rotating studio and redaction',async()=>{
 const {recomputeBotStatuses}=await import('./normalize.ts');
 const w=createEmptySnapshot();w.runtime.connected=true;
 w.botOrder=['hidden'];w.bots.hidden={id:'hidden',name:'PRIVATE',status:{kind:'Idle'},currentTaskTitle:null} as BotState;
 const project=()=>safeCaptureState({feed:'connected',scene:projectOfficeForLive(w,{
  theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},photoStudio:{mode:'auto'},
  deliveryShowcase:[{kind:'report',title:'Studio',lines:['Garden scene']}],
 })},100).scene;
 const raw={state:'working',taskTitle:'PRIVATE',toolName:'PRIVATE',activity:{phase:'checking',progressPct:60,message:'PRIVATE'}};
 recomputeBotStatuses(w,new Map([['PRIVATE',[raw]]]));
 const scene=project();
 assert.equal(workLabel(scene.coworkers[0],'zh-CN'),'检查中 60%');
 assert.deepEqual(scene.photoStudio,{mode:'auto'});assert.equal(scene.deliveryShowcase?.length,1);
 assert.doesNotMatch(JSON.stringify(scene),/PRIVATE|hidden|toolName|message/);
 recomputeBotStatuses(w,new Map());
 assert.equal(workLabel(project().coworkers[0],'en'),'Working');
 recomputeBotStatuses(w,new Map([['PRIVATE',[{...raw,activity:{phase:'PRIVATE',progressPct:'70%'}}]]]));
 assert.equal(workLabel(project().coworkers[0],'en'),'Working');
 recomputeBotStatuses(w,new Map([['PRIVATE',[{...raw,state:'waiting'}]]]));
 assert.equal(workLabel(project().coworkers[0],'en'),'Waiting');
});
