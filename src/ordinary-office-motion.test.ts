import assert from 'node:assert/strict';
import {test} from 'node:test';
import {deskActivity,idleForOfficeBreak} from '../shared/office-breaks.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {projectOfficeForLive,liveSceneSnapshot} from '../shared/live-office-model.ts';
import {MotionDirector,visibleMotionBubbles,type SpeechBubble} from '../shared/motion.ts';
import {StageRenderer,type StageRenderInput} from '../shared/stage-renderer.ts';
import {createEmptySnapshot,type BotState,type WorldSnapshot} from './types.ts';

const theme=getThemeConfig('startup_office');
function snapshot(title:string|null=null):WorldSnapshot {
 const snap=createEmptySnapshot();
 snap.initialSyncComplete=snap.runtime.connected=true;
 for(let i=0;i<12;i++){
  const id='motion-fixture-'+i;
  snap.botOrder.push(id);
  snap.bots[id]={id,name:id,agent:'',specialty:'',paused:false,status:{kind:'Idle'},currentTool:null,currentTaskTitle:title,
   activeWorkerCount:0,needsYouCount:0,homeChatId:null,lastActivityAt:Date.now()} as BotState;
 }
 return snap;
}
function input(snapshot:WorldSnapshot,motion:MotionDirector):StageRenderInput{
 return {snapshot,motion,themeId:'startup_office',atmosphereMode:'day',weatherMode:'clear',
  selectedBotId:null,redactMode:false,botAppearances:{}};
}

test('the same fully synchronized idle coworkers with display-only old titles can visibly leave seats in regular and anonymous live offices',t=>{
 const office=snapshot('Previous chat or privacy label');
 const initial=JSON.stringify(office);
 const {snapshot:live}=liveSceneSnapshot(projectOfficeForLive(office,{
  theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{}
 }));
 function simulate(world:WorldSnapshot){
  const motion=new MotionDirector(),moving=new Set<string>();
  let facilitiesSeen=0;
  for(let i=0;i<40;i++){
   motion.step(.25,world,theme,undefined,true);
   for(const visit of motion.officeVisits){
    if(visit.phase==='action'&&!deskActivity(visit.kind))facilitiesSeen++;
    const desk=motion.layout.botDesks.get(visit.botId)!;
    if(!deskActivity(visit.kind)&&Math.hypot(visit.position[0]-desk.x,visit.position[1]-desk.y)>20) moving.add(visit.botId);
   }
  }
  return {moving:moving.size,facilitiesSeen};
 }
 const anon=simulate(live),regular=simulate(office);
 assert.ok(anon.moving>=3&&anon.facilitiesSeen>0,JSON.stringify(anon));
 assert.ok(regular.moving>=3&&regular.facilitiesSeen>0,JSON.stringify({regular,anon}));
 t.diagnostic(JSON.stringify({regular,anon}));
 assert.equal(JSON.stringify(office),initial);
});

test('titles never override a real in-progress item, active tool or worker, owner approval, error, or paused state',()=>{
 const world=snapshot();
 const id=world.botOrder[0],bot=world.bots[id];
 // A partial roster with an unresolved title keeps its pre-existing safe fallback.
 world.initialSyncComplete=false;
 bot.currentTaskTitle='unknown until work sync';
 assert.equal(idleForOfficeBreak(bot,world),false);
 world.initialSyncComplete=true;
 assert.equal(idleForOfficeBreak(bot,world),true);
 bot.currentTaskTitle=null;
 for(const status of ['in_progress','needs_you'] as const){
  world.items.a={status,ownerBotId:id} as WorldSnapshot['items'][string];
  assert.equal(idleForOfficeBreak(bot,world),false);
 }
 delete world.items.a;
 assert.equal(idleForOfficeBreak({...bot,currentTool:'code'},world),false);
 assert.equal(idleForOfficeBreak({...bot,activeWorkerCount:1},world),false);
 assert.equal(idleForOfficeBreak({...bot,needsYouCount:1},world),false);
 assert.equal(idleForOfficeBreak({...bot,paused:true},world),false);
 for(const status of [
  {kind:'Working',tool:null},{kind:'WaitingAnswer'},{kind:'Error',message:null},{kind:'Blocked',reason:null}
 ] as const) assert.equal(idleForOfficeBreak({...bot,status},world),false);
});

test('ordinary stage accumulates real monotonic seconds rather than subtracting its own painting cost on every queued frame',t=>{
 let now=1_000,paints=0;
 let next=0;
 const raf=new Map<number,FrameRequestCallback>();
 const restore:Array<()=>void>=[];
 let ownedStage:StageRenderer|undefined;
 t.after(()=>{
  try{ownedStage?.dispose();}finally{for(const reset of restore.reverse())reset();}
 });
 const swap=(name:string,value:unknown)=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});
  restore.push(()=>{if(before)Object.defineProperty(globalThis,name,before);else Reflect.deleteProperty(globalThis,name);});
 };
 const win=new EventTarget();
 swap('window',win);
 swap('performance',{now:()=>now});
 swap('requestAnimationFrame',(cb:FrameRequestCallback)=>{raf.set(++next,cb);return next;});
 swap('cancelAnimationFrame',(i:number)=>{raf.delete(i);});
 swap('Image',class {complete=true;naturalWidth=1376;naturalHeight=768;});
 const noop=()=>{};
 const ctx=new Proxy({
  clearRect:()=>{paints++;now+=14;},
  isContextLost:()=>false,
  measureText:(s:string)=>({width:s.length*8}),
  createLinearGradient:()=>({addColorStop:noop}),
  createRadialGradient:()=>({addColorStop:noop}),
 },{get:(target,key)=>Reflect.get(target,key)??noop});
 const canvas={
  width:1376,height:768,style:{},dataset:{},
  addEventListener:noop,removeEventListener:noop,
  getBoundingClientRect:()=>({left:0,top:0,width:1376,height:768}),
  getContext:()=>ctx,
 } as unknown as HTMLCanvasElement;
 const stage=ownedStage=new StageRenderer(canvas,{onSelectBot:noop,backgroundOffice:true});
 stage.setBackgroundOffice(true);
 const motion=new MotionDirector(),world=snapshot();
 world.bots[world.botOrder[0]].status={kind:'Working',tool:'code'};
 stage.update(input(world,motion));
 assert.equal(raf.size,1);
 const start=now;
 const sets=new Map<string,Set<string>>();
 for(let i=1;i<=600;i++){
  now=Math.round(start+i*1000/60);
  const pending=[...raf.values()];
  assert.equal(pending.length,1);
  if(i===100)win.dispatchEvent(new Event('blur'));
  if(i===200)win.dispatchEvent(new Event('focus'));
  pending[0](i>=200&&i<300?now-5_000:now); // host's stale compositor timestamp

  for(const v of motion.officeVisits)if(!deskActivity(v.kind)){
   const positions=sets.get(v.botId)??new Set();
   positions.add(v.position.map(x=>Math.round(x)).join(','));
   sets.set(v.botId,positions);
  }
 }
 assert.ok(paints>90,String(paints));
 assert.ok(motion.elapsedSecs>=9.8,JSON.stringify({activeSeconds:motion.elapsedSecs,paints}));
 const walkers=[...sets.values()].filter(p=>p.size>=5).length;
 assert.ok(walkers>=3);
 t.diagnostic(JSON.stringify({simulatedHostSeconds:10,officeElapsedSeconds:Number(motion.elapsedSecs.toFixed(3)),canvasPaints:paints,distinctWalkers:walkers}));
 assert.equal(motion.officeVisits.some(v=>world.bots[v.botId].status.kind==='Working'),false);
 stage.setPageVisible(false);
 const beforeHide=motion.elapsedSecs;
 for(let i=0;i<3;i++){
  now+=300;
  const pending=[...raf.values()];
  assert.equal(pending.length,1);
  pending[0](now-5_000);
 }
 assert.ok(motion.elapsedSecs-beforeHide>=.7&&motion.elapsedSecs-beforeHide<1);
 stage.setPageVisible(true);
 stage.setActive(false);
 assert.equal(raf.size,0);
 const beforeRestart=motion.elapsedSecs;
 now+=60_000;
 stage.setActive(true);
 now+=17;
 [...raf.values()][0](now-60_000);
 assert.ok(motion.elapsedSecs>beforeRestart&&motion.elapsedSecs-beforeRestart<.1);
});


test('only real or explicitly triggered bubble content reaches the ordinary renderer; simulated banter still allows office motion',()=>{
 const base:SpeechBubble={id:1,anchorActorKey:'bot:fixture',fallbackPos:[0,0],normalText:'真实交付',redactedText:'真实交付',kind:'Normal',ttl:2,maxTtl:2};
 const banter={...base,id:2,banterPairIdx:0,normalText:'虚构闲谈'},encounter={...base,id:3,encounter:true,normalText:'虚构相遇'};
 const alert={...base,id:4,kind:'Alert' as const};
 assert.deepEqual(visibleMotionBubbles([banter,encounter,base,alert]),[base,alert]);
});
