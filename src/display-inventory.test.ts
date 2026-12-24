import {assert,test} from 'orca/testing';
import {DEFAULT_DISPLAY_INVENTORY,displayAnchor,displayVisible,readDisplayInventory,storeDisplay,placeDisplay,displayObjectBody} from '../shared/display-inventory.ts';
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
