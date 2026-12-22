import {assert,test} from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {MotionDirector} from '../shared/motion.ts';
import {deskActivity,PETAL_WINDOW_PAUSES,MAX_OFFICE_BREAKS} from '../shared/office-breaks.ts';
import {petalFloorSegmentClear,petalWalkRoute} from '../shared/map-navigation.ts';
import {paintPetalMonitors,petalMonitorStates} from '../shared/studio-screens.ts';
import {createEmptySnapshot,type BotState} from './types.ts';

const theme=getThemeConfig('startup_office');
function fixture(n=20){
  const snap=createEmptySnapshot(),motion=new MotionDirector();
  snap.runtime.connected=true;
  for(let i=0;i<n;i++){
    const id='quiet-'+i;
    snap.botOrder.push(id);
    snap.bots[id]={id,name:id,status:{kind:'Idle'},paused:false,currentTool:null,activeWorkerCount:0,needsYouCount:0} as BotState;
  }
  return {snap,motion};
}

test('busy office rotates the idle pool through staggered facility, phone, sleep, arcade and window activities',()=>{
  const {snap,motion}=fixture();
  const active=snap.botOrder[0], working={kind:'Working',tool:'code'} as const;
  snap.bots[active].status=working;
  const seenKinds=new Set<string>(),seenBots=new Set<string>();
  let peak=0;
  for(let i=0;i<1100;i++){
    motion.step(.25,snap,theme,undefined,true);
    const visits=motion.officeVisits,desk=motion.layout.botDesks.get(active)!;
    peak=Math.max(peak,visits.length);
    assert.ok(visits.length<=MAX_OFFICE_BREAKS);
    assert.ok(motion.actorPose('bot:'+active,[desk.x,desk.y]).isWalking===false);
    assert.ok(!visits.some(v=>v.botId===active));
    assert.equal(new Set(visits.filter(v=>!deskActivity(v.kind)&&v.phase!=='inbound').map(v=>v.kind+':'+v.slot)).size,
      visits.filter(v=>!deskActivity(v.kind)&&v.phase!=='inbound').length);
    for(const v of visits){
      assert.ok(petalFloorSegmentClear(v.position,v.position));
      if(v.phase==='action'&&v.time>1){seenKinds.add(v.kind);seenBots.add(v.botId);}
    }
  }
  assert.ok(peak>=5);
  for(const v of ['tea','sofa','slack','nap','phone','arcade','window'])assert.ok(seenKinds.has(v),v);
  assert.ok(seenBots.size>=17);
  assert.equal(petalFloorSegmentClear([958,170],[958,170]),false,'planter floor is not a window seat');
  for(const [n,p] of PETAL_WINDOW_PAUSES.entries()){
    assert.ok(petalFloorSegmentClear(p,p));
    for(const [,d] of motion.layout.botDesks)assert.ok(petalWalkRoute([d.x,d.y],p),String(n));
  }
});

test('turning off automatic downtime returns those visitors without disabling idle manual options',()=>{
  const {snap,motion}=fixture(6);
  for(let i=0;i<22;i++)motion.step(.25,snap,theme,undefined,true);
  assert.ok(motion.officeVisits.length>2);
  motion.setOfficeAutoActivity(false);
  assert.equal(motion.officeVisits.length,0);
  for(let i=0;i<70;i++)motion.step(.25,snap,theme,undefined,true);
  assert.equal(motion.officeVisits.length,0);
  assert.ok(motion.dropOfficeBot(snap,'quiet-0','tea'));
  motion.setOfficeAutoActivity(false);
  assert.ok(motion.officeVisits[0].manual);
  motion.setOfficeAutoActivity(true);
  for(let i=0;i<24;i++)motion.step(.25,snap,theme,undefined,true);
  assert.ok(motion.officeVisits.some(v=>!v.manual));
});

test('an occupied idle monitor has its own visible screensaver, not a fake work film or empty screen',()=>{
  const {snap,motion}=fixture(1);
  motion.step(.1,snap,theme,undefined,true);
  const paints=(clock:number,reduced:boolean)=>{
    const states=petalMonitorStates(motion.layout,snap,clock,reduced);
    const rectangles:unknown[]=[];
    const recording={save(){},restore(){},beginPath(){},rect(){},clip(){},fillStyle:'',globalAlpha:1,
      fillRect(...args:number[]){rectangles.push([recording.fillStyle,...args]);}};
    const ctx=recording as unknown as CanvasRenderingContext2D;
    paintPetalMonitors(ctx,states,{originX:0,originY:0,scale:1,designW:1376,designH:768},1376,768);
    assert.equal(states.find(m=>m.seat===snap.botOrder[0])?.state,'idle');
    return rectangles;
  };
  assert.notDeepEqual(paints(0,false),paints(1200,false));
  assert.deepEqual(paints(0,true),paints(1200,true));
});

test('new work recalls an active visitor to its reassigned chair, then idle rotation resumes',()=>{
  const {snap,motion}=fixture(2);
  motion.setOfficeAutoActivity(false);
  motion.step(.1,snap,theme,undefined,true);
  const [a,b]=snap.botOrder;
  const previous=motion.layout.botDesks.get(a)!,other=motion.layout.botDesks.get(b)!;
  assert.ok(motion.dropOfficeBot(snap,a,'sofa'));
  for(let i=0;i<24;i++)motion.step(.1,snap,theme,undefined,true);
  assert.ok(motion.officeVisits.some(v=>v.botId===a));
  const seatSwap={[a]:{x:other.x,y:other.y},[b]:{x:previous.x,y:previous.y}};
  snap.bots[a].status={kind:'Working',tool:'code'};
  motion.step(.016,snap,theme,seatSwap,true);
  const now=motion.layout.botDesks.get(a)!;
  assert.equal(now.slot,other.slot);
  assert.equal(motion.officeVisits.some(v=>v.botId===a),false);
  const pose=motion.actorPose('bot:'+a,[now.x,now.y]);
  assert.deepEqual([pose.footX,pose.footY,pose.isWalking],[now.x,now.y,false]);
  assert.equal(petalMonitorStates(motion.layout,snap,100,false).find(m=>m.seat===a)?.state,'working');
  snap.bots[a].status={kind:'Idle'};
  motion.setOfficeAutoActivity(true);
  let returned=false;
  for(let i=0;i<650&&!returned;i++){
    motion.step(.1,snap,theme,seatSwap,true);
    returned=motion.officeVisits.some(v=>v.botId===a&&v.phase==='action');
  }
  assert.ok(returned);
});
