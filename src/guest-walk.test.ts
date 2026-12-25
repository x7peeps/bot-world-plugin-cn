import {assert,test} from 'orca/testing';
import {GuestWalk} from '../shared/guest-walk.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from '../shared/photo-layout-contract.ts';
import {photoOfficeFloorPlan} from '../shared/office-floor-plan.ts';

const home=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
const start=1_800_000_123_000;

test('the guest walk supports exactly 30 slots and static, distinct reduced motion positions',()=>{
  const walk=new GuestWalk(),spots=new Set<string>();
  for(const slot of [NaN,-1,0,1.5,31])assert.equal(walk.pose(slot,start,start,home,false),null);
  assert.equal(walk.pose(1,start,start-1,home,false),null);
  assert.equal(walk.pose(1,start,NaN,home,false),null);
  for(let slot=1;slot<=30;slot++){
    const pose=walk.pose(slot,start,start,home,true)!;
    assert.equal(pose.moving,false);
    assert.deepEqual(pose,walk.pose(slot,start,start+99_999,home,true));
    assert.ok(petalFloorSegmentClear(pose.point,pose.point,home.floor));
    spots.add(pose.point.join(','));
  }
  assert.equal(spots.size,30);
  assert.ok([...spots].some(p=>Number(p.split(',')[1])>=692),'visible front tree ring uses legal empty floor');
});

test('guests use legal public corridors to gather and stay still, agreeing in a late capture',()=>{
  const walk=new GuestWalk(),late=new GuestWalk();
  const moved=photoOfficeFloorPlan(photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390]))!;
  assert.ok(moved);
  const boards=[[923,220,1010,286],[655,408,752,462]] as const;
  walk.setKeepouts(boards);late.setKeepouts(boards);
  for(const plan of [home,moved]){
    const floor=[...plan.floor,...boards];
    let moving=0,exploring=0;
    for(let slot=1;slot<=30;slot++){
      const first=walk.pose(slot,start,start,plan,false)!;
      assert.equal(first.moving,false);
      assert.equal(first.exploring,false);
      assert.equal(walk.pose(slot,start,start+910,plan,false)?.moving,true);
      for(let age=0;age<=32_000;age+=175){
        const pose=walk.pose(slot,start,start+age,plan,false)!;
        assert.ok(pose.point[0]>=55&&pose.point[0]<=1316&&pose.point[1]<=731);
        assert.ok(petalFloorSegmentClear(pose.point,pose.point,floor));
        if(pose.moving)moving++;
        if(pose.exploring)exploring++;
      }
      const now=start+326_789;
      assert.deepEqual(walk.pose(slot,start,now,plan,false),late.pose(slot,start,now,plan,false));
    }
    assert.ok(moving>0);assert.equal(exploring,0);
  }
});

test('departure starts at the sampled foot, reaches the doorway via legal floor and expires after 15 seconds',()=>{
  const walk=new GuestWalk(),leave=start+345_000;
  for(let slot=1;slot<=30;slot++){
    const before=walk.pose(slot,start,leave,home,false)!;
    const after=walk.pose(slot,start,leave,home,false,leave)!;
    assert.deepEqual(after.point,before.point);
    for(let i=0;i<15_000;i+=125){
      const p=walk.pose(slot,start,leave+i,home,false,leave)!;
      assert.ok(petalFloorSegmentClear(p.point,p.point,home.floor));
      assert.equal(p.exploring,false);
    }
    const end=walk.pose(slot,start,leave+14_999,home,false,leave)!;
    assert.ok(Math.hypot(end.point[0]-1290,end.point[1]-630)<72);
    assert.equal(end.moving,false);
    assert.equal(walk.pose(slot,start,leave+15_000,home,false,leave),null);
  }
});

test('changing a reserved board or resetting the renderer discards old visitor paths',()=>{
  const walk=new GuestWalk();
  const first=walk.pose(1,start,start,home,false)!;
  walk.setKeepouts([[0,0,1376,768]]);
  assert.equal(walk.pose(1,start,start,home,false),null);
  walk.setKeepouts([]);
  walk.clear();
  assert.deepEqual(walk.pose(1,start,start,home,false),first);
});

test('new visitors first walk toward distinct safe collection places beside the tree, not through its footprint',()=>{
 const walk=new GuestWalk(),slots=new Set<string>();
 for(let slot=1;slot<=6;slot++){
  const samples=[];
  for(let ms=7000;ms<12200;ms+=100){
   const p=walk.pose(slot,start,start+ms,home,false)!;
   assert.ok(petalFloorSegmentClear(p.point,p.point,home.floor));
   if(!p.moving&&!p.exploring)samples.push(p.point);
  }
  const near=samples.find(([x,y])=>Math.abs(x-775)+Math.abs(y-675)<220);
  assert.ok(near,'a guest reaches a real open collection point near the tree');
  slots.add(near!.join(','));
 }
 assert.equal(slots.size,6);
});

test('approved guest facility intents follow reachable real zone points, use distinct finite capacity and return to the stationary gathering point',()=>{
 const walk=new GuestWalk(),late=new GuestWalk(),issued=start+20000,sceneTime=issued+6300;
 const requests=Array.from({length:4},(_,i)=>({slot:i+1,enteredAt:start,expiresAt:start+360000,style:0,code:String(i).padStart(3,'0'),
  facilityIntent:{action:'yoga' as const,issuedAt:issued,expiresAt:issued+30000}}));
 walk.prepareFacilities(requests,home,sceneTime,[]);late.prepareFacilities(requests,home,sceneTime,[]);
 const targets=requests.flatMap(g=>walk.facilityPoint(g.slot)?[walk.facilityPoint(g.slot)!]:[]);
 assert.equal(targets.length,2,'only the actual two yoga places are eligible');
 assert.notDeepEqual(targets[0],targets[1]);
 for(const p of targets){assert.ok(petalFloorSegmentClear(p,p,home.floor));assert.ok(Math.abs(p[0]-1000)+Math.abs(p[1]-315)<160);}
 const normal=new GuestWalk();
 for(const g of requests.slice(0,2)){
  assert.deepEqual(walk.pose(g.slot,start,issued,home,false)?.point,normal.pose(g.slot,start,issued,home,false)?.point);
  for(let t=0;t<14000;t+=220){const p=walk.pose(g.slot,start,issued+t,home,false)!;assert.ok(petalFloorSegmentClear(p.point,p.point,home.floor));}
  assert.deepEqual(walk.pose(g.slot,start,sceneTime,home,false),late.pose(g.slot,start,sceneTime,home,false));
  assert.deepEqual(walk.pose(g.slot,start,issued+14000,home,false),normal.pose(g.slot,start,issued+14000,home,false));
 }
 walk.clear();assert.equal(walk.facilityPoint(1),undefined);
});
