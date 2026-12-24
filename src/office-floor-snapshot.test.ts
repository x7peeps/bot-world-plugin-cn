import {assert,test} from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {applyOfficeMove,defaultOfficeLayout} from '../shared/office-layout.ts';
import {petalFloorSegmentClear,officeWalkRoute} from '../shared/map-navigation.ts';
import {PHOTO_LAYOUT_REGISTRY,photoOfficeFloorPlan,officeThemeWithLayout} from '../shared/office-floor-plan.ts';
import {behindPetalFurniture} from '../shared/petal-depth.ts';

test('the room floor and hit depth share one validated photo placement, with no old invisible cabinet',()=>{
  const layout=defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY);
  const moved=applyOfficeMove(PHOTO_LAYOUT_REGISTRY,layout,0,['photo-corner'],[0,-80]);
  assert.ok(moved.ok);
  const old=photoOfficeFloorPlan(layout)!;
  const live=photoOfficeFloorPlan(moved.layout)!;
  assert.ok(petalFloorSegmentClear([740,621],[740,621],live.floor));
  assert.equal(petalFloorSegmentClear([740,621],[740,621],old.floor),false);
  assert.equal(petalFloorSegmentClear([740,450],[740,450],live.floor),false);
  assert.equal(behindPetalFurniture(740,561,740,540,old.masks),true); // actual LED, behind its feet
  assert.equal(behindPetalFurniture(740,561,740,540,live.masks),false);
  assert.equal(behindPetalFurniture(740,481,740,450,live.masks),true);
  assert.equal(behindPetalFurniture(740,481,740,450,old.masks),false);
  assert.equal(live.photo.seats[0][1],old.photo.seats[0][1]-80);
  assert.equal(live.photo.card![1],old.photo.card![1]-80);
  const dynamic=officeThemeWithLayout(getThemeConfig('startup_office'),live);
  assert.equal(dynamic.officeNavigation?.floorObstacles,live.floor);
  const route=officeWalkRoute(dynamic.officeNavigation!,[870,621],[740,621]);
  assert.deepEqual(route.at(-1),[740,621]);
  assert.equal(getThemeConfig('startup_office').officeNavigation?.floorObstacles,undefined);
  assert.equal(officeThemeWithLayout(getThemeConfig('cozy_cafe'),live),getThemeConfig('cozy_cafe'));
  assert.deepEqual(Object.keys(live.placement).sort(),['positions','revision','theme','version']);
  assert.equal(photoOfficeFloorPlan({ ...moved.layout,positions:{'photo-corner':[1310,744]}}),null);
});

test('replacing the floor changes the real MotionDirector layout even if bot roster and theme ID are unchanged',async()=>{
  const {MotionDirector}=await import('../shared/motion.ts');
  const {createEmptySnapshot}=await import('./types.ts');
  const snapshot=createEmptySnapshot(),motion=new MotionDirector();
  const initial=defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY);
  const moved=applyOfficeMove(PHOTO_LAYOUT_REGISTRY,initial,0,['photo-corner'],[0,-80]);
  assert.ok(moved.ok);
  const before=photoOfficeFloorPlan(initial)!,after=photoOfficeFloorPlan(moved.layout)!;
  const theme=getThemeConfig('startup_office');
  motion.syncLayout(snapshot,officeThemeWithLayout(theme,before));
  assert.equal(motion.layout.officeNavigation?.floorObstacles,before.floor);
  motion.syncLayout(snapshot,officeThemeWithLayout(theme,after));
  assert.equal(motion.layout.officeNavigation?.floorObstacles,after.floor);
  motion.syncLayout(snapshot,theme);
  assert.equal(motion.layout.officeNavigation?.floorObstacles,undefined);
});

test('the actual actor picker no longer blocks the restored floor yet clips against the moved photo corner',async()=>{
 const {actorAt}=await import('../shared/actor-hit.ts');
 const base=defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY),moved=applyOfficeMove(PHOTO_LAYOUT_REGISTRY,base,0,['photo-corner'],[0,-80]);
 assert.ok(moved.ok);
 const old=photoOfficeFloorPlan(base)!,now=photoOfficeFloorPlan(moved.layout)!;
 const viewport={originX:0,originY:0,scale:1,designW:1376,designH:768};
 const actor=(footY:number,boundsY:number)=>[{botId:'test',rect:[720,boundsY,40,40] as const,body:{
   x:740,y:footY,viewport,flip:false,turn:0,pivot:.5,squash:1,fit:1}}];
 assert.equal(actorAt(actor(561,520),740,540,old.masks),null);
 assert.equal(actorAt(actor(561,520),740,540,now.masks)?.botId,'test');
 assert.equal(actorAt(actor(481,430),740,450,now.masks),null);
});

test('committed photo placement survives its office document and mirrors as coordinates only',async()=>{
 const {encodeBotWorldContent,decodeBotWorldContent,mergeBotWorldDocuments}=await import('../editor/doc-sync.ts');
 const {safeOfficeScene,projectOfficeForLive}=await import('../shared/live-office-model.ts');
 const {createEmptySnapshot,DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
 const initial=defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY),moved=applyOfficeMove(PHOTO_LAYOUT_REGISTRY,initial,0,['photo-corner'],[0,-80]);
 assert.ok(moved.ok);
 const doc={...DEFAULT_BOTWORLD_DOCUMENT,photoLayout:moved.layout},reset={...doc,photoLayout:null};
 assert.deepEqual(decodeBotWorldContent(encodeBotWorldContent(doc)).photoLayout?.positions['photo-corner'],[655,390]);
 assert.equal(mergeBotWorldDocuments(doc,doc,reset).photoLayout,undefined);
 const scene=projectOfficeForLive(createEmptySnapshot(),{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},
   photoLayout:{...moved.layout,workspace:'/hidden',commands:['hidden']} as typeof moved.layout});
 assert.deepEqual(Object.keys(scene.photoLayout??{}).sort(),['positions','revision','theme','version']);
 assert.deepEqual(scene.photoLayout?.positions['photo-corner'],[655,390]);
 assert.equal(safeOfficeScene({...scene,theme:'cozy_cafe'}).photoLayout,undefined);
 const projected=safeOfficeScene({...scene,owner:{kind:'roam',x:740,y:620,facing:'Left',moving:false}});
 assert.equal(projected.owner?.kind,'roam');
 assert.equal(projected.owner.x,740);assert.equal(projected.owner.y,620);
});

test('a photo drop rejects an occupied actor, other boards, egress, and an unsafe reset',async()=>{
 const {photoMovePlacement}=await import('../shared/photo-layout-contract.ts');
 const home=defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY);
 assert.equal(photoMovePlacement(home,[655,390],[],[[740,445]]),null);
 assert.equal(photoMovePlacement(home,[655,390],[[700,407,730,470]]),null);
 assert.equal(photoMovePlacement(home,[1167,590]),null);
 const legal=photoMovePlacement(home,[655,390]);
 assert.deepEqual(legal?.positions['photo-corner'],[655,390]);
 assert.equal(photoMovePlacement(legal,null,[],[[740,622]]),null);
 assert.deepEqual(photoMovePlacement(legal,null)?.positions['photo-corner'],[655,470]);
});
