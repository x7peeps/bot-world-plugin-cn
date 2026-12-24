import {assert,test} from 'orca/testing';
import {DEFAULT_DISPLAY_INVENTORY,displayAnchor,displayVisible,readDisplayInventory,storeDisplay,placeDisplay,findDisplayPlacement,displayHasImplicitAnchor,displayObjectBody} from '../shared/display-inventory.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
const base=DEFAULT_DISPLAY_INVENTORY;
test('new optional props start in stock, existing and showcase are placed; old docs keep defaults',()=>{
 for(const id of ['token-board','version-board','movie.owner','movie.cinema','showcase-board'] as const)assert.equal(displayVisible(base,id),true);
 for(const id of ['display-rack','whiteboard'] as const)assert.equal(displayVisible(base,id),false);
 assert.equal(readDisplayInventory({schema:1,stowed:['showcase-board'],positions:{'unknown':[100,200]}}),null);
});
test('stowing an object preserves its anchor, removes its body; place validates bounds and collision atomically',()=>{
 const at=[320,728] as const;
 const placed=placeDisplay(base,'whiteboard',at,[]);
 assert.ok(placed);assert.equal(displayVisible(placed!,'whiteboard'),true);
 const stored=storeDisplay(placed!,'whiteboard');
 assert.equal(displayVisible(stored,'whiteboard'),false);
 assert.deepEqual(displayAnchor(stored,'whiteboard'),at);
 assert.equal(displayObjectBody(stored,'whiteboard'),null);
 assert.equal(placeDisplay(stored,'whiteboard',[1300,650],[]),null); // entry keepout
 assert.equal(placeDisplay(stored,'whiteboard',at,[[270,630,390,740]]),null);
 assert.equal(displayVisible(stored,'whiteboard'),false);
 const restored=placeDisplay(stored,'whiteboard',at,[]);
 assert.deepEqual(restored,placed);
});
test('capture accepts only closed inventory ids and bounded anchors; no stock backup or private data',()=>{
 const inv=storeDisplay(base,'movie.owner');
 const clean=safeOfficeScene({theme:'startup_office',connected:true,coworkers:[],displayInventory:inv,displayInventoryBackup:{private:'never'}});
 assert.deepEqual(clean.displayInventory,inv);
 assert.doesNotMatch(JSON.stringify(clean),/private|displayInventoryBackup/);
 const invalid=safeOfficeScene({theme:'startup_office',coworkers:[],displayInventory:{schema:1,stowed:['hidden-private-id'],positions:{}}});
 assert.equal(invalid.displayInventory,undefined);
});

test('private display stock survives encode, decode and three-way document merge, backup stays private',async()=>{
 const {DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
 const {encodeBotWorldContent,decodeBotWorldContent,mergeBotWorldDocuments}=await import('../editor/doc-sync.ts');
 const before={...DEFAULT_BOTWORLD_DOCUMENT},after={...before,displayInventory:storeDisplay(base,'token-board'),displayInventoryBackup:base};
 const decoded=decodeBotWorldContent(encodeBotWorldContent(after));
 assert.deepEqual(decoded.displayInventory,after.displayInventory);
 assert.deepEqual(decoded.displayInventoryBackup,base);
 assert.deepEqual(mergeBotWorldDocuments(before,{...before,redactMode:true},after).displayInventory,after.displayInventory);
 assert.deepEqual(mergeBotWorldDocuments(before,after,{...before,redactMode:true}).displayInventory,after.displayInventory);
 const scene=safeOfficeScene({theme:'startup_office',connected:true,coworkers:[],displayInventory:decoded.displayInventory,displayInventoryBackup:base,tokenBoard:{point:[649,730]}});
 assert.equal(scene.tokenBoard,undefined);assert.equal('displayInventoryBackup' in scene,false);
});

test('legacy relocated token, release/movie boards and photography retain their exact positions through stock save, reopen, replace and undo',async()=>{
 const {DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
 const {DEFAULT_PHOTO_LAYOUT,photoMovePlacement,safePhotoLayout}=await import('../shared/photo-layout-contract.ts');
 const {encodeBotWorldContent,decodeBotWorldContent,mergeBotWorldDocuments}=await import('../editor/doc-sync.ts');
 const moved=photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390]);assert.ok(moved);
 const old={...DEFAULT_BOTWORLD_DOCUMENT,tokenBoardPlacement:[270,161] as const,versionBoardPlacement:[514,730] as const,
  movieBoardPlacements:{'movie.owner':[280,728] as const,'movie.cinema':[360,728] as const},photoLayout:moved};
 const check=(doc:typeof old)=>{
  assert.deepEqual(doc.tokenBoardPlacement,old.tokenBoardPlacement);
  assert.deepEqual(doc.versionBoardPlacement,old.versionBoardPlacement);
  assert.deepEqual(doc.movieBoardPlacements,old.movieBoardPlacements);
  assert.deepEqual(safePhotoLayout(doc.photoLayout)?.positions['photo-corner'],[655,390]);
 };
 const decoded=decodeBotWorldContent(encodeBotWorldContent(old));check(decoded as typeof old);
 const stock=storeDisplay(base,'movie.owner',old.movieBoardPlacements['movie.owner']);
 assert.equal(displayObjectBody(stock,'movie.owner'),null);
 const saved={...decoded,displayInventory:stock,displayInventoryBackup:base};
 const reopened=decodeBotWorldContent(encodeBotWorldContent(saved));check(reopened as typeof old);
 assert.equal(displayVisible(reopened.displayInventory,'movie.owner'),false);
 const again=placeDisplay(reopened.displayInventory!,'movie.owner',old.movieBoardPlacements['movie.owner'],[displayObjectBody(base,'movie.cinema',old.movieBoardPlacements['movie.cinema'])!]);
 assert.ok(again);assert.deepEqual(displayAnchor(again,'movie.owner'),old.movieBoardPlacements['movie.owner']);
 const restored=decodeBotWorldContent(encodeBotWorldContent({...reopened,displayInventory:again,displayInventoryBackup:stock}));check(restored as typeof old);
 const undone=mergeBotWorldDocuments(restored,restored,{...restored,displayInventory:stock,displayInventoryBackup:again});check(undone as typeof old);
 assert.equal(displayVisible(undone.displayInventory,'movie.owner'),false);
 const mirror=safeOfficeScene({theme:'startup_office',connected:true,coworkers:[],tokenBoard:{point:old.tokenBoardPlacement},
  versionBoard:{runningVersion:'1.7.24',changes:[]},versionBoardPlacement:old.versionBoardPlacement,
  movieBoardPlacements:old.movieBoardPlacements,photoLayout:moved,displayInventory:restored.displayInventory,displayInventoryBackup:stock});
 assert.deepEqual(mirror.tokenBoard?.point,old.tokenBoardPlacement);assert.deepEqual(mirror.movieBoardPlacements,old.movieBoardPlacements);
 assert.deepEqual(mirror.photoLayout?.positions['photo-corner'],[655,390]);assert.equal('displayInventoryBackup' in mirror,false);
});

test('an occupied historical off-grid home searches an actual aligned grid instead of rejecting every alternate',()=>{
 const reserved=[[252,650,308,732],[332,650,388,732],[457,667,571,735]] as const;
 const at=[232,732] as const;assert.equal(placeDisplay(base,'whiteboard',at,reserved),null);
 const placed=findDisplayPlacement(base,'whiteboard',at,reserved);assert.ok(placed);
 assert.ok(placed.positions.whiteboard!.every(n=>n%8===0));
 assert.notDeepEqual(placed.positions.whiteboard,at);
});

test('full bottom-row arrangement still allows placing a stowed board on legal empty ground elsewhere',()=>{
 const occupied=[[226.5,105,313.5,166],[457,667,571,735],[252,650,308,732],[332,650,388,732],
 [665,400,853,555],[1151,529,1219,595],[953,640,1028,730],[1162,183,1282,310],[1042,630,1192,724],
 [650,206,836,388],[957,204,1043,311],[1053,204,1143,311],[1112,124,1236,190],[95,652,241,741]] as const;
 const placed=findDisplayPlacement(base,'whiteboard',[232,732],occupied);
 assert.ok(placed,'there is legal open floor outside the crowded local radius');
 assert.ok(placed.positions.whiteboard!.every(n=>n%8===0));
 assert.equal(displayVisible(placed,'whiteboard'),true);
});

test('an implicit showcase reflows to a free original bay when a recalled legacy movie returns; a saved anchor is not implicit',()=>{
 const oldMovie=[252,650,308,732] as const,other=[332,650,388,732] as const,version=[457,667,571,735] as const;
 const returned=storeDisplay(base,'movie.owner',[280,728]);
 const whileStored=findDisplayPlacement(returned,'showcase-board',[312,732],[other,version]);
 assert.ok(whileStored);assert.equal(displayHasImplicitAnchor(returned,'showcase-board'),true);
 const oldAnchor=whileStored!.positions['showcase-board']!;
 const after=findDisplayPlacement(base,'showcase-board',[312,732],[oldMovie,other,version]);
 assert.ok(after);assert.notDeepEqual(after.positions['showcase-board'],oldAnchor);
 assert.equal(displayHasImplicitAnchor(after,'showcase-board'),false);
});
