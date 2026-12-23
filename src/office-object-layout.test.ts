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
