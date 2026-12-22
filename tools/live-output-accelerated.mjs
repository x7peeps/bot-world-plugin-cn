// Pure simulation with an accelerated clock. Duration is not wall time or a real stream.
import { performance } from 'node:perf_hooks';
import { createEmptySnapshot } from '../src/types.ts';
import { MotionDirector } from '../shared/motion.ts';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { RetryCadence } from '../shared/live-output-state.ts';
const scene=createEmptySnapshot();scene.runtime.connected=true;scene.initialSyncComplete=true;
let simNow=1_797_970_000_000;
const motion=new MotionDirector({now:()=>simNow}), theme=getThemeConfig('startup_office');
for(let i=0;i<20;i++){
  const id='sim-'+i;
  scene.botOrder.push(id);
  scene.bots[id]={id,name:'',status:{kind:i%5===0?'Working':'Idle'},paused:false,currentTool:null,activeWorkerCount:0,needsYouCount:0};
}
const since=performance.now(), simSecs=86400, step=.5, heap=[], actions=new Set();
let peak=0,peakSleeping=0,wakingSamples=0,visits=0;
for(let tick=0;tick<simSecs/step;tick++){
  simNow+=step*1000;
  if(tick&&tick%157===0){
    const index=Math.floor(tick/157)%10,id=scene.botOrder[index];
    scene.bots[id].status={kind:scene.bots[id].status.kind==='Idle'?'Working':'Idle'};
  }
  if(tick&&tick%16800===0){
    const index=10+Math.floor(tick/16800)%10,id=scene.botOrder[index];
    scene.bots[id].status={kind:scene.bots[id].status.kind==='Idle'?'Working':'Idle'};
  }
  motion.step(step,scene,theme,undefined,true);
  const active=motion.officeVisits;
  const leisure=active.filter(v=>!v.longSleep&&!v.waking),asleep=active.filter(v=>v.longSleep);
  const onSofa=asleep.filter(v=>v.kind==='sofa');
  visits+=leisure.length;
  peak=Math.max(peak,leisure.length);peakSleeping=Math.max(peakSleeping,asleep.length);wakingSamples+=active.filter(v=>v.waking).length;
  if(leisure.length>6||onSofa.length>2||new Set(onSofa.map(v=>v.slot)).size!==onSofa.length||active.some(v=>
    !Number.isFinite(v.position[0])||!Number.isFinite(v.position[1])||
    (!v.waking&&scene.bots[v.botId].status.kind!=='Idle')))throw Error('Unexpected roaming state');
  for(const v of active)if(v.phase==='action')actions.add(v.kind);
  if(tick%7200===0){global.gc?.();heap.push(process.memoryUsage().heapUsed);}
}
if(peakSleeping<2||wakingSamples<1)throw Error('Long sleep / waking were not exercised');
const backoff=new RetryCadence(); let outages=0,recovery=0;
for(let t=0;t<simSecs*1000;){
  if(t%80000<61000){t+=backoff.failed();outages++;}
  else {t+=backoff.success();recovery++;}
}
console.log(JSON.stringify({synthetic:true,simulatedHours:simSecs/3600,steps:simSecs/step,realSeconds:(performance.now()-since)/1000,
  coworkers:20,peakSimultaneousLeisure:peak,peakSleeping,wakingSamples,visitedActions:[...actions],visitSamples:visits,outages,recovery,heapBytesAfterGc:heap},null,2));
