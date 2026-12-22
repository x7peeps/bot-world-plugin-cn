import { assert,test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { petalFloorSegmentClear,petalWalkRoute } from '../shared/map-navigation.ts';
import { petalFacilityDrop } from '../shared/petal-seats.ts';
import { MotionDirector } from '../shared/motion.ts';
import { OwnerAvatarController } from '../shared/owner-avatar.ts';
import { handlePetalFacilityTap,PETAL_FACILITIES,PETAL_FACILITY_HITS,petalOwnerFoot } from '../shared/petal-recreation.ts';
import { createEmptySnapshot,type BotState } from './types.ts';

const theme=getThemeConfig('startup_office'), props=theme.officeInteractions!;
function fixture(){
  const snapshot=createEmptySnapshot();snapshot.runtime.connected=true;
  for(let n=0;n<20;n++){
    const id='pet-'+n;snapshot.botOrder.push(id);
    snapshot.bots[id]={id,name:id,agent:'claude',paused:false,specialty:'dev',status:{kind:'Idle'},
      currentTool:null,currentTaskTitle:null,lastActivityAt:0,homeChatId:null,needsYouCount:0,activeWorkerCount:0} as BotState;
  }
  const motion=new MotionDirector();motion.syncLayout(snapshot,theme);motion.syncOfficeBreak(snapshot,true);
  const owner=new OwnerAvatarController();
  owner.configurePetalFloor(theme.designSize);
  owner.setRoaming(true,[theme.bossDesk.x/1376,theme.bossDesk.y/768]);
  return {snapshot,motion,owner};
}

test('every full desk and the roaming owner have checked paths to all eight physical leisure stations',()=>{
  const {motion}=fixture();
  for(const k of PETAL_FACILITIES){
    const spot=props.spots[k];
    for(const [x,y] of [...[...motion.layout.botDesks.values()].map(d=>[d.x,d.y]),[820,191],[1290,630]]) {
      for(const end of [spot.foot,petalOwnerFoot(props,k)]){
        const way=petalWalkRoute([x,y],end)!;
        assert.ok(way?.length&&way.every((p,i)=>!i||petalFloorSegmentClear(way[i-1],p)),JSON.stringify({k,x,y,end,way}));
        assert.deepEqual(way.at(-1),end);
      }
    }
  }
});

test('real owner facility selection routes, arrives, releases, or cancels by walking; no task state changes',()=>{
  const {snapshot,motion,owner}=fixture();
  for(const k of PETAL_FACILITIES){
    const [x,y,w,h]=PETAL_FACILITY_HITS[k];
    assert.equal(handlePetalFacilityTap(owner,motion,snapshot,props,x+w/2,y+h/2),true);
    assert.equal(owner.facility,k);
    let action=false;let last:[number,number]=[owner.x*1376,owner.y*768];
    for(let i=0;i<430;i++){
      owner.step(.04);
      const next:[number,number]=[owner.x*1376,owner.y*768];
      assert.ok(petalFloorSegmentClear(next,next),JSON.stringify({k,next}));
      assert.ok(Math.hypot(next[0]-last[0],next[1]-last[1])<20);
      last=next;
      if(owner.recreation){
        assert.equal(owner.recreation.kind,k);
        assert.deepEqual(owner.recreation.position,petalOwnerFoot(props,k));
        action=true;
      }
      if(action&&!owner.facility)break;
    }
    assert.ok(action,k);assert.equal(owner.facility,undefined);
  }
  assert.ok(owner.visitFacility('tea',petalOwnerFoot(props,'tea')));
  owner.setMoveKey('ArrowUp',true);
  assert.equal(owner.facility,undefined);
  assert.ok(Object.values(snapshot.bots).every(b=>b.status.kind==='Idle'));
});

test('arcade lets an idle bot take the other controller; real work preempts and no seated worker is drafted',()=>{
  const {snapshot,motion,owner}=fixture();
  for(const id of snapshot.botOrder.slice(1))snapshot.bots[id].status={kind:'Working',tool:'read_file'};
  const [x,y]=props.spots.arcade.prop;
  handlePetalFacilityTap(owner,motion,snapshot,props,x,y);
  assert.equal(motion.officeBreak?.kind,'arcade');
  assert.equal(motion.officeBreak?.botId,'pet-0');
  assert.notDeepEqual(props.spots.arcade.foot,petalOwnerFoot(props,'arcade'));
  motion.reserveStudioFacility('arcade');
  for(let i=0;i<65;i++){owner.step(.1);motion.step(.1,snapshot,theme,undefined,true);}
  assert.equal(owner.recreation?.kind,'arcade');
  assert.equal(motion.officeBreak?.phase,'action');
  snapshot.bots['pet-0'].status={kind:'Working',tool:'read_file'};
  motion.syncOfficeBreak(snapshot,true);
  assert.equal(motion.officeBreak,null);
  assert.equal(owner.recreation?.kind,'arcade');
  for(let i=0;i<60;i++)motion.step(.1,snapshot,theme,undefined,true);
  assert.equal(motion.officeBreak,null);
});

test('transient real coffee / high-five frames do not write to world history or use the old stamp',()=>{
 const {snapshot,motion}=fixture();
 const before=JSON.stringify(snapshot);
 for(const kind of ['coffee','high_five'] as const){
  motion.triggerOwnerInteraction(kind,[773,400],'pet-0',[821,397],'zh-CN','petal');
  assert.equal(motion.ownerSocial?.kind,kind);
  assert.equal(motion.flyingProps.length,0);
  for(let i=0;i<20;i++)motion.step(.1,snapshot,theme,undefined,false);
  assert.equal(motion.ownerSocial,null);
 }
 assert.equal(JSON.stringify(snapshot),before);
});

test('gym taps and drops use the painted mats, dumbbell rack and bike independently',()=>{
  const {motion,snapshot,owner}=fixture();
  motion.setOfficeAutoActivity(false);
  // Sample painted pixels rather than deriving hits from the same configuration.
  const stations=[
    ['yoga',1000,254,[1000,269]], ['stretch',1098,254,[1098,269]],
    ['cycle',1174,212,[1194,286]], ['dumbbell',1200,159,[1135,180]],
  ] as const;
  for(const [i,[kind,x,y,foot]] of stations.entries()){
    assert.equal(petalFacilityDrop(theme,{x,y}),kind);
    assert.ok(handlePetalFacilityTap(owner,motion,snapshot,props,x,y));
    assert.equal(owner.facility,kind);
    assert.deepEqual(petalOwnerFoot(props,kind),foot);
    owner.cancelFacility();
    assert.ok(motion.dropOfficeBot(snapshot,snapshot.botOrder[i],kind));
    const visit=motion.officeVisits.find(v=>v.kind===kind);
    assert.deepEqual(visit?.position,foot);
    assert.equal(visit?.cargoProgress,0);
    const full = false; // Each individually drawn fitness station now has two places.
    assert.equal(motion.dropOfficeBot(snapshot,'pet-9',kind),!full);
    if (!full) {
      const other = motion.officeVisits.find(v=>v.botId==='pet-9')!;
      assert.notDeepEqual(other.position,foot);
      motion.cancelOfficeBreakFor('pet-9');
    }
  }
  for(let i=0;i<12;i++)motion.step(.1,snapshot,theme,undefined,true);
  assert.equal(motion.officeVisits.length,4);
  assert.ok(motion.officeVisits.every(v=>v.phase==='action'&&v.cargoProgress===1&&v.progress>0));
  assert.equal(petalFacilityDrop(theme,{x:1047,y:255}),null);
});

test('two-person workouts reserve distinct places for the owner and idle bots; full and work paths do not steal seats',async()=>{
  const {requestOfficeFacility}=await import('../shared/petal-recreation.ts');
  for(const kind of ['cycle','stretch','yoga','dumbbell'] as const){
    const {snapshot,motion,owner}=fixture();
    motion.setOfficeAutoActivity(false);
    assert.ok(motion.dropOfficeBot(snapshot,'pet-0',kind));
    assert.equal(requestOfficeFacility(owner,motion,snapshot,props,kind),'started');
    assert.equal(owner.facilitySlot,1);
    assert.equal(requestOfficeFacility(owner,motion,snapshot,props,kind),'current');
    let ownerArrived=false;
    for(let i=0;i<60;i++){
      owner.step(.1);motion.step(.1,snapshot,theme,undefined,true);
      if(owner.recreation){ownerArrived=true;break;}
    }
    assert.ok(ownerArrived,kind);
    assert.equal(owner.recreation?.slot,1);
    assert.equal(motion.officeVisits.find(v=>v.botId==='pet-0')?.slot,0);
    assert.notDeepEqual(motion.officeVisits.find(v=>v.botId==='pet-0')?.position,owner.recreation?.position);
    snapshot.bots['pet-0'].status={kind:'Working',tool:'read_file'};
    motion.syncOfficeBreak(snapshot,true);
    assert.ok(!motion.officeVisits.some(v=>v.botId==='pet-0'&&v.phase==='action'));
    assert.equal(motion.dropOfficeBot(snapshot,'pet-0',kind),false);
    owner.cancelFacility();
    assert.ok(motion.dropOfficeBot(snapshot,'pet-1',kind));
    assert.ok(motion.dropOfficeBot(snapshot,'pet-2',kind));
    assert.equal(requestOfficeFacility(owner,motion,snapshot,props,kind),'occupied');
    assert.equal(owner.facility,undefined);
    assert.equal(new Set(motion.officeVisits.filter(v=>v.kind===kind).map(v=>v.slot)).size,2);
  }
});
