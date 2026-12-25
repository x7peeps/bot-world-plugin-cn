import {assert,test} from 'orca/testing';
import {readCaptureOfficeLayout,captureOfficeLayoutFromDocument,captureLayoutFields,captureLayoutToken,isBlankOfficeArrangement} from '../shared/capture-office-layout.ts';
import {DEFAULT_BOTWORLD_DOCUMENT,createEmptySnapshot} from './types.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from '../shared/photo-layout-contract.ts';
import {photoOfficeFloorPlan} from '../shared/office-floor-plan.ts';

const doc={...DEFAULT_BOTWORLD_DOCUMENT,themeId:'startup_office' as const,atmosphereMode:'night' as const,
 tokenBoardPlacement:[270,161] as const,versionBoardPlacement:[514,730] as const,
 movieBoardPlacements:{'movie.owner':[280,728] as const,'movie.cinema':[360,728] as const},
 photoLayout:photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390])!,
 displayInventory:{schema:1 as const,stowed:['token-board','display-rack','whiteboard'] as const,positions:{'movie.owner':[280,728] as const,'movie.cinema':[360,728] as const,'showcase-board':[856,200] as const}}};

test('one selected document creates only bounded layout data and preserves exact photo, board and stock geometry',()=>{
 const layout=captureOfficeLayoutFromDocument({...doc,selectedBotId:'private-bot',botAppearances:{}});assert.ok(layout);
 assert.equal(layout.theme,'startup_office');assert.equal(layout.atmosphere,'night');
 assert.deepEqual(layout.photoLayout,doc.photoLayout);assert.deepEqual(layout.displayInventory,doc.displayInventory);
 assert.deepEqual(layout.movieBoardPlacements,doc.movieBoardPlacements);
 assert.ok(!JSON.stringify(layout).includes('private-bot'));assert.ok(!Object.hasOwn(layout,'selectedBotId'));
 assert.deepEqual(readCaptureOfficeLayout(JSON.parse(JSON.stringify(layout))),layout);
 const fields=captureLayoutFields(layout),now=Date.now(),scene=projectOfficeForLive(createEmptySnapshot(),{
   theme:layout.theme,atmosphere:layout.atmosphere,weather:layout.weather,appearances:{},...fields,tokenBoard:captureLayoutToken(layout,{point:[649,730]}),
   versionBoard:{runningVersion:'1.7.25',changes:['officeLayout']},showMovieBillboards:true,
 },undefined,now);
 assert.deepEqual(scene.photoLayout,doc.photoLayout);assert.deepEqual(scene.displayInventory,doc.displayInventory);
 assert.equal(scene.tokenBoard,undefined,'a stored Token board never resurrects');
 assert.deepEqual(scene.movieBoardPlacements,doc.movieBoardPlacements);
 const floor=photoOfficeFloorPlan(layout.photoLayout,layout.officeFixtures)!;
 assert.deepEqual(floor.photo.seats,photoOfficeFloorPlan(doc.photoLayout)!.photo.seats);
});

test('malformed or conflicting new capture geometry is refused as a whole, never patched into default positions',()=>{
 const layout=captureOfficeLayoutFromDocument(doc)!;
 for(const bad of [
  {...layout,workspace:'/private/path'},
  {...layout,theme:'not-a-theme'},
  {...layout,photoLayout:{...layout.photoLayout,positions:{'photo-corner':[0,0]}}},
  {...layout,officeFixtures:{schema:1,positions:{records:[0,0]}}},
  {...layout,displayInventory:{...layout.displayInventory,positions:{'movie.owner':[0,0]}}},
  {...layout,tokenPoint:[-100,100]},
  {...layout,movieBoardPlacements:{'movie.owner':[0,0]}},
 ])assert.equal(readCaptureOfficeLayout(bad),null);
});

test('another theme keeps the selected document layout privately but never projects startup furniture into that theme',()=>{
 const layout=captureOfficeLayoutFromDocument({...doc,themeId:'cozy_cafe'})!;assert.ok(layout);
 const scene=projectOfficeForLive(createEmptySnapshot(),{theme:layout.theme,atmosphere:layout.atmosphere,weather:layout.weather,appearances:{},...captureLayoutFields(layout)});
 assert.equal(scene.theme,'cozy_cafe');assert.equal(scene.photoLayout,undefined);assert.equal(scene.displayInventory,undefined);
 const original=captureOfficeLayoutFromDocument({...doc,themeId:'startup_office'})!;
 assert.deepEqual(original.displayInventory,layout.displayInventory);
});

test('private live overlay drops transient activity on transport loss without losing the selected office geometry',async()=>{
 const {anonymousLayoutFallback}=await import('../shared/live-office-scene.ts');
 const layout=captureOfficeLayoutFromDocument(doc)!;
 const initial=projectOfficeForLive(createEmptySnapshot(),{
  theme:layout.theme,atmosphere:layout.atmosphere,weather:layout.weather,appearances:{},...captureLayoutFields(layout),
  versionBoard:{runningVersion:'1.7.26',changes:['captureLayoutSync']},
 });
 const fallback=anonymousLayoutFallback(initial);
 assert.deepEqual(fallback.photoLayout,initial.photoLayout);assert.deepEqual(fallback.officeFixtures,initial.officeFixtures);
 assert.deepEqual(fallback.displayInventory,initial.displayInventory);assert.deepEqual(fallback.movieBoardPlacements,initial.movieBoardPlacements);
 assert.deepEqual(fallback.versionBoardPlacement,initial.versionBoardPlacement);
 assert.equal(fallback.atmosphere,'night');assert.equal(fallback.connected,false);
 assert.equal(fallback.liveGuests,undefined);assert.equal(fallback.reaction,undefined);
});

test('a stale full office cannot silently replace the selected capture; only a current expected layout or exact no-op is valid',async()=>{
 const {captureLayoutUpdateAllowed}=await import('../shared/capture-office-layout.ts');
 const live=captureOfficeLayoutFromDocument(doc)!;
 const other=captureOfficeLayoutFromDocument({...doc,atmosphereMode:'day'})!;
 assert.equal(captureLayoutUpdateAllowed(live,null,other),false);
 assert.equal(captureLayoutUpdateAllowed(live,other,other),false);
 assert.equal(captureLayoutUpdateAllowed(live,live,other),true);
 assert.equal(captureLayoutUpdateAllowed(live,live,{...other,theme:'cozy_cafe'}),false);
 assert.equal(captureLayoutUpdateAllowed(live,null,live),true);
 assert.equal(captureLayoutUpdateAllowed(null,null,live),true);
});

test('restore imports only an explicit selected same-theme layout to the current document and never carries foreign identity fields',async()=>{
 const {documentWithSelectedCaptureLayout,monitorSelectedOffice}=await import('../shared/capture-office-layout.ts');
 const live=captureOfficeLayoutFromDocument(doc)!;
 const local={...DEFAULT_BOTWORLD_DOCUMENT,themeId:'startup_office' as const,selectedBotId:'private-local',redactMode:true,botAppearances:{'private-local':'ddochi' as const}};
 const next=documentWithSelectedCaptureLayout(local,live);assert.ok(next);
 assert.deepEqual(captureOfficeLayoutFromDocument(next!),live);
 assert.equal(next!.selectedBotId,local.selectedBotId);assert.equal(next!.redactMode,true);
 assert.deepEqual(next!.botAppearances,local.botAppearances);
 assert.equal(documentWithSelectedCaptureLayout({...local,themeId:'cozy_cafe'},live),null);
 assert.equal(documentWithSelectedCaptureLayout(local,{...live,extra:'private'}),null);
 assert.equal(monitorSelectedOffice(live,'cozy_cafe'),undefined);
 assert.deepEqual(monitorSelectedOffice(live,'startup_office'),live);
 assert.equal(local.tokenBoardPlacement,undefined,'restore never modifies the old document');
});

test('only untouched visual arrangements qualify for owner-context inheritance',()=>{
 assert.equal(isBlankOfficeArrangement(DEFAULT_BOTWORLD_DOCUMENT),true);
 for(const edit of [{tokenBoardPlacement:[270,161] as const},{atmosphereMode:'night' as const},{displayInventory:{schema:1 as const,stowed:[],positions:{}}}])
  assert.equal(isBlankOfficeArrangement({...DEFAULT_BOTWORLD_DOCUMENT,...edit}),false);
});
