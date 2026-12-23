import {assert,test} from 'orca/testing';
import {getThemeConfig,type OfficePoint} from '../shared/assets-catalog.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {bindOwnerIdleRoam,OwnerIdleRoam,OWNER_IDLE_ROAM_MS,ownerIdleRoute,ownerIdleSegmentClear} from '../shared/owner-idle-roam.ts';
import {OWNER_DESK_FOOT} from '../shared/owner-scene.ts';
import {ownerSofaFoot} from '../shared/owner-sofa-rest.ts';
import {captureOwnerPresentation,projectLiveOwner} from '../shared/live-owner-pose.ts';
import {OfficeLife} from '../shared/office-life.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';

const cfg=getThemeConfig('startup_office','en'), [w,h]=cfg.designSize;
const desk=[cfg.bossDesk.x/w,cfg.bossDesk.y/h] as const;
const foot=(owner:OwnerAvatarController):OfficePoint=>[owner.x*w,owner.y*h];

test('the visible real office waits ten minutes, and trusted activity starts a fresh wait',()=>{
  const roam=new OwnerIdleRoam(0);
  let walks=0;
  const attempt=()=>{walks++; return true;};
  roam.tick(599_999,true,attempt);
  assert.equal(walks,0);
  roam.tick(OWNER_IDLE_ROAM_MS,true,attempt);
  assert.equal(walks,1);
  roam.interact(650_000);
  roam.tick(1_249_999,true,attempt);
  assert.equal(walks,1);
  roam.tick(1_250_000,true,attempt);
  assert.equal(walks,2);
});

test('unsafe office never arms and time spent out of scope does not count',()=>{
  const roam=new OwnerIdleRoam(0);
  let walks=0;
  const attempt=()=>{walks++; return true;};
  roam.tick(590_000,false,attempt);
  roam.tick(800_000,true,attempt);
  roam.tick(1_399_999,true,attempt);
  assert.equal(walks,0);
  roam.tick(1_400_000,true,attempt);
  assert.equal(walks,1);
});

test('blocked attempts are bounded and successful walks have a quiet interval',()=>{
  const roam=new OwnerIdleRoam(0);
  let attempts=0;
  roam.tick(600_000,true,()=>{attempts++;return false;});
  for(let ms=600_001;ms<620_000;ms++)roam.tick(ms,true,()=>{attempts++;return false;});
  assert.equal(attempts,1);
  roam.tick(620_000,true,()=>{attempts++;return true;});
  assert.equal(attempts,2);
  for(let ms=620_001;ms<670_000;ms++)roam.tick(ms,true,()=>{attempts++;return true;});
  assert.equal(attempts,2);
});

test('authored walks stay in the office and avoid occupied paths and mobile props',()=>{
  const options={persons:[],tokenBoard:[649,730] as OfficePoint};
  const route=ownerIdleRoute(OWNER_DESK_FOOT,.2,options);
  assert.ok(route);
  for(let i=1;i<route.length;i++)assert.ok(petalFloorSegmentClear(route[i-1],route[i]));
  assert.equal(ownerIdleSegmentClear([835,190],[876,190],{persons:[[862,190]]}),false);
  assert.equal(ownerIdleSegmentClear([649,710],[649,742],options),false);
  assert.equal(ownerIdleSegmentClear([1289,568],[1289,665],options),false);
  assert.equal(ownerIdleSegmentClear([775,655],[775,730],options),false);
  assert.equal(ownerIdleSegmentClear([900,661],[990,661],options),false);
  assert.equal(ownerIdleRoute(OWNER_DESK_FOOT,.2,{persons:[OWNER_DESK_FOOT]}),null);
  assert.equal(ownerIdleRoute([300,270],.2,options),null);
});

test('the seated host starts from their own desk; manual input cancels only the automatic target',()=>{
  const owner=new OwnerAvatarController();
  owner.configurePetalFloor([w,h]);
  const route=ownerIdleRoute(OWNER_DESK_FOOT,.2,{persons:[]});
  assert.ok(route);
  assert.equal(owner.startAutoWalk(route),true);
  assert.deepEqual(foot(owner),OWNER_DESK_FOOT);
  assert.equal(owner.autoWalking,true);
  assert.equal(owner.needsRoamFrame,true);
  owner.step(.05);
  const before=foot(owner);
  assert.equal(owner.cancelAutoWalk(),true);
  assert.deepEqual(foot(owner),before);
  assert.equal(owner.targetX,null);
  assert.equal(owner.isMoving,false);
  assert.equal(owner.needsRoamFrame,false);
  assert.equal(owner.cancelAutoWalk(),false);
  assert.equal(owner.walkToNormalized(830/w,108/h),true);
  assert.equal(owner.cancelAutoWalk(),false);
  assert.notEqual(owner.targetX,null);
  assert.equal(owner.needsRoamFrame,true);
});

test('automatic visits can never wake long sleep or override a manual route or facility',()=>{
  const owner=new OwnerAvatarController();
  owner.configurePetalFloor([w,h]);
  owner.restoreLongSofa(ownerSofaFoot(cfg.officeInteractions!),desk);
  const route=ownerIdleRoute(OWNER_DESK_FOOT,.2,{persons:[]});
  assert.ok(route);
  assert.equal(owner.startAutoWalk(route),false);
  assert.equal(owner.sofaResting,true);
  assert.equal(owner.cancelAutoWalk(),false);
  assert.equal(owner.sofaResting,true);
  assert.equal(owner.clearKeys(),undefined);
  assert.equal(owner.setMoveKey('w',true),true);
  assert.equal(owner.sofaResting,true);
  assert.equal(owner.leaveLongSofa(desk),true);
  assert.equal(owner.startAutoWalk(route),false);
});

test('ordinary drawing and the anonymous live/capture pose use the same position, not another route',()=>{
  const owner=new OwnerAvatarController();
  owner.configurePetalFloor([w,h]);
  const route=ownerIdleRoute(OWNER_DESK_FOOT,.2,{persons:[]});
  assert.ok(route&&owner.startAutoWalk(route));
  for(let i=0;i<8;i++)owner.step(.027);
  const pose=projectLiveOwner(owner,new OfficeLife(),'startup_office',true);
  assert.equal(pose?.kind,'roam');
  const capture=captureOwnerPresentation('startup_office','en',pose);
  assert.ok(capture.avatar?.isMoving);
  assert.ok(Math.abs(capture.avatar.x-owner.x)*w<.3);
  assert.ok(Math.abs(capture.avatar.y-owner.y)*h<.3);
  assert.ok(!('autoWalking' in (pose??{})));
  for(let i=0;i<300;i++)owner.step(.05);
  assert.equal(owner.autoWalking,false);
});

test('unsafe autonomous paths cannot mutate a seated host, even if submitted directly to its controller',()=>{
  const owner=new OwnerAvatarController();
  owner.configurePetalFloor([w,h]);
  assert.equal(owner.startAutoWalk([[300,200],[301,203]]),false);
  assert.equal(owner.startAutoWalk([OWNER_DESK_FOOT,[692,330]]),false);
  assert.equal(owner.roaming,false);
});

test('operator binding ignores injected input; trusted control, obstruction, and reduced motion stop safely',async()=>{
  let now=0,next=0,started=0,changed=0,walking=false,allowed=true,path=true;
  const listeners=new Map<string,(ev:unknown)=>void>();
  const timers=new Set<number>();
  let preference:()=>void=()=>{};
  const media={matches:false,addEventListener:(_:string,fn:()=>void)=>{preference=fn;},removeEventListener:()=>{}};
  const fixture={
    performance:{now:()=>now},
    matchMedia:()=>media,
    setTimeout:()=>{timers.add(++next);return next;},clearTimeout:(id:number)=>timers.delete(id),
    addEventListener:(name:string,fn:(ev:unknown)=>void)=>listeners.set(name,fn),
    removeEventListener:(name:string)=>listeners.delete(name),
  } as unknown as Window;
  const binding=bindOwnerIdleRoam(fixture,{
    allowed:()=>allowed,tryWalk:()=>{started++;walking=true;return true;},walking:()=>walking,
    cancel:()=>{const prior=walking;walking=false;return prior;},
    pathClear:()=>path,changed:()=>{changed++;},
  });
  binding.sync();
  now=599_999;listeners.get('keydown')?.({isTrusted:false});binding.sync();
  assert.equal(started,0);
  now=600_000;binding.sync();
  assert.equal(started,1);
  await Promise.resolve();assert.equal(changed,1);
  assert.equal(timers.size,1);
  listeners.get('pointerdown')?.({isTrusted:true,isPrimary:true,pointerId:1});
  assert.equal(walking,false);
  now=1_800_000;binding.sync();
  assert.equal(started,1); // a held drag never starts a walk
  listeners.get('pointerup')?.({isTrusted:true,pointerId:1});
  now=2_400_000;binding.sync();assert.equal(started,2);
  path=false;binding.frame(now);assert.equal(walking,false);
  path=true;now=2_450_000;binding.sync();assert.equal(started,3);
  media.matches=true;preference();assert.equal(walking,false);
  now=3_050_000;binding.sync();assert.equal(started,3);
  media.matches=false;preference();now=3_650_000;binding.sync();assert.equal(started,4);
  allowed=false;binding.frame(now);assert.equal(walking,false);
  binding.dispose();assert.equal(timers.size,0);assert.equal(listeners.size,0);
});

test('a physical scroll or zoom hands the office back immediately and restarts the full idle delay',()=>{
  let now=0,next=0,count=0,walking=false;
  const listeners=new Map<string,(ev:unknown)=>void>();
  const fixture={
    performance:{now:()=>now},
    matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),
    setTimeout:()=>++next,clearTimeout(){},
    addEventListener:(name:string,fn:(ev:unknown)=>void)=>listeners.set(name,fn),
    removeEventListener:(name:string)=>listeners.delete(name),
  } as unknown as Window;
  const binding=bindOwnerIdleRoam(fixture,{
    allowed:()=>true,tryWalk:()=>{count++;walking=true;return true;},walking:()=>walking,
    cancel:()=>{const was=walking;walking=false;return was;},pathClear:()=>true,changed(){},
  });
  try{
    binding.sync();now=600_000;binding.sync();assert.equal(walking,true);
    listeners.get('wheel')?.({isTrusted:false});assert.equal(walking,true);
    now=600_100;listeners.get('wheel')?.({isTrusted:true});assert.equal(walking,false);
    now=1_200_099;binding.sync();assert.equal(count,1);
    now=1_200_100;binding.sync();assert.equal(count,2);
  }finally{binding.dispose();}
  assert.ok(!listeners.has('wheel'));
});
