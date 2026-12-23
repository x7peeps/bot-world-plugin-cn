import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as runtime from '../shared/office-layout.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';

test('the production registry treats every supported scene object as movable by default and explicitly labels fixed architecture',()=>{
  const office=(runtime as unknown as Record<string,any>).startupRoomObjects;
  assert.ok(office,'the production renderer needs a reusable object registry');
  for(const id of ['token-board','version-board','movie.owner','movie.cinema','photo-corner','arcade','records','cycle']){
    assert.equal(office[id]?.id,id);
    assert.equal(runtime.isOfficeObjectMovable(office[id]),true,id);
  }
  assert.equal(runtime.isOfficeObjectMovable(office['architecture.entry']),false);
  assert.equal(runtime.isOfficeObjectMovable(office['architecture.owner-desk']),false);
});
test('moving a facility translates its footprint, art, access and occupied seat locations together',()=>{
  const office=(runtime as unknown as Record<string,any>).startupRoomObjects;
  assert.ok(office,'the production renderer needs a reusable object registry');
  const def=office.arcade;
  const moved=runtime.officeObjectGeometry(def,[def.anchor[0]+32,def.anchor[1]+64]);
  const stock=runtime.officeObjectGeometry(def,def.anchor);
  assert.deepEqual(moved.seats,stock.seats.map(([x,y])=>[x+32,y+64]));
  assert.deepEqual(moved.access,stock.access.map(([x,y])=>[x+32,y+64]));
  assert.deepEqual(moved.render,[def.anchor[0]+32,def.anchor[1]+64]);
  assert.deepEqual(stock.seats,[getThemeConfig('startup_office').officeInteractions!.spots.arcade.foot,
    getThemeConfig('startup_office').officeInteractions!.spots.arcade.hostFoot]);
});
test('document placement moves real seats, prunes original obstacles, excludes fixed corridors and round-trips without private fields',async()=>{
  const api=await import('../shared/office-floor-plan.ts') as unknown as Record<string,any>;
  assert.equal(typeof api.moveOfficeFixture,'function','no placement controller for functional facilities yet');
  const theme=getThemeConfig('startup_office');
  const before=api.photoOfficeFloorPlan(api.DEFAULT_PHOTO_LAYOUT??{version:1,theme:'startup_office',revision:0,positions:{'photo-corner':[655,470]}});
  assert.equal(api.moveOfficeFixture(null,'arcade',[1290,630],before),null,'entrance is not a candidate');
  assert.equal(api.moveOfficeFixture(null,'arcade',[160,264],before),null,'assigned desks cannot be covered');
  assert.equal(api.moveOfficeFixture(null,'architecture.entry',[875,470],before),null,'sourced IDs are strictly allowlisted');
  const next=api.moveOfficeFixture(null,'arcade',[1081,555],before);
  assert.ok(next,'candidate is valid open floor');
  const moved=api.photoOfficeFloorPlan(before.placement,next);
  assert.deepEqual(api.safeOfficeFixturePlacements(JSON.parse(JSON.stringify(next))),next);
  assert.equal(api.safeOfficeFixturePlacements({schema:1,positions:{'architecture.entry':[100,100]}}),null);
  assert.ok(!moved.floor.some((r:number[])=>r.join(',')==='1155,549,1211,587'),'old arcade is not a ghost obstacle');
  assert.deepEqual(api.officeThemeWithLayout(theme,moved).officeInteractions.spots.arcade.foot,[1059,603]);
  assert.equal(api.moveOfficeFixture(next,'arcade',null,moved).positions.arcade,undefined);
});
test('painted sofa, bookcase, both exercise pads and the weights are registered as intact movable facilities',()=>{
  const office=(runtime as unknown as Record<string,any>).startupRoomObjects;
  for(const id of ['sofa','books','stretch','yoga','dumbbell']){
    assert.equal(office[id]?.type,'facility',id);
    assert.ok(office[id].seats.length>=2,id+' stable visitor seats');
    assert.ok(office[id].access.length,id+' approach');
  }
});

test('real .botworld wire round-trips the new per-office anchors and merges distinct document edits',async()=>{
  const {encodeBotWorldContent,decodeBotWorldContent,mergeBotWorldDocuments}=await import('../editor/doc-sync.ts');
  const {DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
  const base={...DEFAULT_BOTWORLD_DOCUMENT};
  const office={...base,tokenBoardPlacement:[488,728] as const,officeFixtures:{schema:1 as const,positions:{arcade:[1081,555] as const}}};
  const round=decodeBotWorldContent(encodeBotWorldContent(office));
  assert.deepEqual(round.tokenBoardPlacement,[488,728]);
  assert.deepEqual(round.officeFixtures?.positions.arcade,[1081,555]);
  const remote={...base,officeFixtures:{schema:1 as const,positions:{books:[764,341] as const}}};
  const merged=mergeBotWorldDocuments(base,remote,office);
  assert.deepEqual(merged.officeFixtures?.positions,{arcade:[1081,555],books:[764,341]});
  assert.equal(base.officeFixtures,undefined,'another office has no edit');
});

test('all eight functional fixtures have valid non-default placement and interaction geometry survives the public wire',async()=>{
  const {DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
  const {photoOfficeFloorPlan,moveOfficeFixture,officeThemeWithLayout}=await import('../shared/office-floor-plan.ts');
  const {safeOfficeScene}=await import('../shared/live-office-model.ts');
  const {petalFacilityAt}=await import('../shared/petal-recreation.ts');
  const {recordPoint,recordVisit}=await import('../shared/record-player.ts');
  const {facilitySeats}=await import('../shared/facility-seats.ts');
  const original=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
  const candidates={
    arcade:[1081,555],records:[1078,556],cycle:[1186,287],sofa:[1123,667],books:[764,341],
    yoga:[1080,557],stretch:[1082,557],dumbbell:[1000,597],
  } as const;
  for(const [id,point] of Object.entries(candidates) as [keyof typeof candidates,readonly [number,number]][]){
    const next=moveOfficeFixture(null,id,point,original);assert.ok(next?.positions[id],id+' has a genuine empty position');
    const projected=safeOfficeScene({theme:'startup_office',weather:'clear',officeFixtures:next,layoutEditing:true,
      privateFile:'Never copy world file to capture',connected:true,coworkers:[]});
    assert.equal(Object.hasOwn(projected,'layoutEditing'),false);
    assert.equal(Object.hasOwn(projected,'privateFile'),false);
    assert.deepEqual(projected.officeFixtures,next,id+' round-trips in capture');
    const relocated=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,projected.officeFixtures)!;
    const props=officeThemeWithLayout(getThemeConfig('startup_office'),relocated).officeInteractions!;
    if(id==='records'){
      assert.deepEqual(recordPoint(props.fixtures),point);
      assert.deepEqual(recordVisit(props.fixtures),[point[0]-47,point[1]-6]);
    }else{
      const geo=runtime.officeObjectGeometry(runtime.startupRoomObjects[id],point);
      assert.deepEqual(facilitySeats(id,props),geo.seats,id+' every seat moves');
      const old=getThemeConfig('startup_office').officeInteractions!;
      assert.equal(props.spots[id].foot[0]-old.spots[id].foot[0],point[0]-runtime.startupRoomObjects[id].anchor[0]);
      if(id==='arcade')assert.equal(petalFacilityAt(point[0],point[1],props),'arcade');
    }
  }
});

test('trusted owner long sofa rest follows only the committed couch, including in capture',async()=>{
  const {DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
  const {photoOfficeFloorPlan,moveOfficeFixture,officeThemeWithLayout}=await import('../shared/office-floor-plan.ts');
  const {safeOfficeScene}=await import('../shared/live-office-model.ts');
  const {captureOwnerPresentation}=await import('../shared/live-owner-pose.ts');
  const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
  const officeFixtures=moveOfficeFixture(null,'sofa',[1123,667],plan);
  const clean=safeOfficeScene({theme:'startup_office',officeFixtures,coworkers:[],ownerSofaRest:true,
    owner:{kind:'roam',x:1,y:2,facing:'Left',moving:false,sofa:'resting'}});
  assert.deepEqual(clean.owner&&'x' in clean.owner?[clean.owner.x,clean.owner.y]:null,[1164,710]);
  const out=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,officeFixtures)!;
  const result=captureOwnerPresentation('startup_office','en',null,true,20,out.floor,officeThemeWithLayout(getThemeConfig('startup_office'),out).officeInteractions);
  assert.equal(result.avatar?.ownerSofaResting,true);
  assert.equal(result.avatar?.y,710/768);
});

test('moved fixtures clear both-way collisions and refuse live actors in their footprint',async()=>{
  const {DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
  const {photoOfficeFloorPlan,moveOfficeFixture}=await import('../shared/office-floor-plan.ts');
  const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
  assert.equal(moveOfficeFixture(null,'arcade',[1081,555],plan,[],[[1085,560]]),null);
  assert.equal(moveOfficeFixture(null,'arcade',[1081,555],plan,[[1040,538,1100,556]]),null);
  const first=moveOfficeFixture(null,'arcade',[1081,555],plan)!;
  assert.equal(moveOfficeFixture(first,'records',[1078,556],photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,first)),null);
  const second=moveOfficeFixture(null,'sofa',[1123,667],plan)!;
  assert.equal(moveOfficeFixture(second,'sofa',null,photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,second),[],[[1123,670]]),null);
});

test('backdrop repairs and redraws an independently moved baked object only; default office pixels are untouched',async()=>{
  const {paintMovedFixtures}=await import('../shared/office-fixture-backdrop.ts');
  const {DEFAULT_OFFICE_FIXTURES,safeOfficeFixturePlacements}=await import('../shared/office-fixture-placement.ts');
  const calls:{op:string;values:unknown[]}[]=[];
  const ctx=new Proxy({}, {get(_o,op){return (...values:unknown[])=>calls.push({op:String(op),values});}}) as CanvasRenderingContext2D;
  const img={} as CanvasImageSource;
  paintMovedFixtures(ctx,img,DEFAULT_OFFICE_FIXTURES);
  assert.deepEqual(calls,[]);
  const moved=safeOfficeFixturePlacements({schema:1,positions:{sofa:[1123,667]}})!;
  paintMovedFixtures(ctx,img,moved);
  const draws=calls.filter(c=>c.op==='drawImage');
  assert.ok(draws.length>=3);
  assert.ok(draws.slice(0,-1).every(c=>c.values[0]===img),'floor restoration samples only bundled art');
  const sofa=draws.at(-1)!.values;
  assert.deepEqual([sofa[5],sofa[6]],[1042,626]);
  assert.deepEqual([sofa[3],sofa[4]],[sofa[7],sofa[8]],'no stretched furniture');
});
