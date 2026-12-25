import {assert,test} from 'orca/testing';
import {startupRoomObjects as room,isOfficeObjectMovable,officeObjectGeometry} from '../shared/office-layout.ts';
import {DISPLAY_IDS,DEFAULT_DISPLAY_INVENTORY,displayAnchor,displayVisible,readDisplayInventory,placeDisplay,storeDisplay} from '../shared/display-inventory.ts';
import {photoOfficeFloorPlan,withInventoryFloor,allFixtureBodies,officeThemeWithLayout} from '../shared/office-floor-plan.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from '../shared/photo-layout-contract.ts';
import {petalFloorSegmentClear,petalWalkRoute} from '../shared/map-navigation.ts';
import {DEFAULT_BOTWORLD_DOCUMENT} from './types.ts';
import {captureOfficeLayoutFromDocument} from '../shared/capture-office-layout.ts';
import {decodeBotWorldContent,encodeBotWorldContent} from '../editor/doc-sync.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {LiveOwnerChannel} from '../shared/live-owner-pose.ts';
import {StudioChristmas} from '../shared/studio-christmas.ts';
const ids=['decor.cafe-west','decor.cafe-east','decor.roll-holder','decor.tree'] as const;
const home=()=>photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
const same=(a:readonly number[],b:readonly number[])=>a.length===b.length&&a.every((n,i)=>n===b[i]);
const movedTree=[1063,591] as const;

test('freestanding decoration declarations automatically join the same inventory and remain opt-in movable, not architecture',()=>{
 for(const id of ids){assert.ok(DISPLAY_IDS.includes(id),id);assert.ok(room[id]);assert.ok(isOfficeObjectMovable(room[id]),id);assert.equal(displayVisible(DEFAULT_DISPLAY_INVENTORY,id),true);}
 for(const id of ['architecture.entry','architecture.owner-desk','architecture.coffee'] as const){assert.equal(isOfficeObjectMovable(room[id]),false);assert.equal(DISPLAY_IDS.includes(id),false);}
 assert.deepEqual(readDisplayInventory({schema:1,stowed:['display-rack','whiteboard'],positions:{'movie.owner':[279,729]}}),{schema:1,stowed:['display-rack','whiteboard'],positions:{'movie.owner':[279,729]}});
});

test('moved table and roll-holder release their original floor contacts; stowed decorations do not block either place',()=>{
 const original=home(),at=[891,596] as const,id='decor.cafe-west';
 const old=officeObjectGeometry(room[id],room[id].anchor).footprint;
 assert.ok(original.floor.some(r=>same(r,old)));
 const placed=placeDisplay(DEFAULT_DISPLAY_INVENTORY,id,at,[...allFixtureBodies(original),original.photo.depth]);assert.ok(placed);
 const next=withInventoryFloor(original,placed)!;
 assert.ok(!next.floor.some(r=>same(r,old)),'old table contact removed');
 assert.ok(next.floor.some(r=>same(r,officeObjectGeometry(room[id],at).footprint)),'actual new contact');
 assert.equal(petalFloorSegmentClear(at,at,next.floor),false);
 const stored=storeDisplay(placed,id),after=withInventoryFloor(original,stored)!;
 assert.ok(!after.floor.some(r=>same(r,officeObjectGeometry(room[id],at).footprint)));assert.deepEqual(stored.positions[id],at);
 assert.deepEqual(placeDisplay(stored,id,at,[]),placed);
 assert.equal(placeDisplay(placed,'decor.roll-holder',at,[]),null);
 assert.equal(placeDisplay(placed,id,[1289,633],[]),null);
 assert.equal(placeDisplay(placed,id,[189,284],[]),null);
});

test('tree move and stow share a single saved/captured anchor and preserve true wall and existing object collision rules',()=>{
 const placed=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',movedTree,[...allFixtureBodies(home()),home().photo.depth]);assert.ok(placed);
 const plan=withInventoryFloor(home(),placed)!;assert.deepEqual(plan.treeAnchor,movedTree);
 assert.ok(plan.floor.some(r=>same(r,officeObjectGeometry(room['decor.tree'],movedTree).footprint)));
 assert.ok(!plan.floor.some(r=>same(r,officeObjectGeometry(room['decor.tree'],room['decor.tree'].anchor).footprint)));
 const stored=storeDisplay(placed,'decor.cafe-east',room['decor.cafe-east'].anchor);
 const doc=decodeBotWorldContent(encodeBotWorldContent({...DEFAULT_BOTWORLD_DOCUMENT,displayInventory:stored}));
 assert.deepEqual(displayAnchor(doc.displayInventory,'decor.tree'),movedTree);assert.equal(displayVisible(doc.displayInventory,'decor.cafe-east'),false);
 const captured=captureOfficeLayoutFromDocument(doc);assert.ok(captured);assert.deepEqual(captured.displayInventory,doc.displayInventory);
 assert.equal(withInventoryFloor(home(),storeDisplay(placed,'decor.tree'))!.treeAnchor,null);
 assert.equal(placeDisplay(placed,'whiteboard',movedTree,[]),null);
});

test('virtual owner tree destination and seasonal delivery use the relocated tree, and a returned tree cannot receive visits or parcels',()=>{
 const inventory=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',movedTree,[])!;
 const plan=withInventoryFloor(home(),inventory)!;
 const g=officeThemeWithLayout(getThemeConfig('startup_office'),plan).officeInteractions!;
 const owner=new LiveOwnerChannel(),now=1_800_000_000_000;
 assert.equal(owner.requestVirtualMove('tree','startup_office',now,plan.floor,g,false),'walking');
 const pose=owner.get('startup_office',now+15_000)!;assert.equal(pose.kind,'roam');
 if(pose.kind==='roam')assert.ok(Math.hypot(pose.x-movedTree[0],pose.y-movedTree[1])<90);
 const gone=withInventoryFloor(home(),storeDisplay(inventory,'decor.tree'))!;
 const none=officeThemeWithLayout(getThemeConfig('startup_office'),gone).officeInteractions!;
 assert.equal(new LiveOwnerChannel().requestVirtualMove('tree','startup_office',now,gone.floor,none,false),'unreachable');
 const c=new StudioChristmas(()=>0),opts={enabled:true,preview:true,reduced:false,treeAnchor:movedTree};
 c.step(now,opts,()=>[]);const drop=c.step(now+6000,opts,()=>[]).drop!;
 assert.equal(drop.point.zone,'tree');assert.ok(Math.abs(drop.point.x-movedTree[0])<40&&Math.abs(drop.point.y-movedTree[1])<30);
 const after=c.step(now+6001,{...opts,treeAnchor:null},()=>[]);assert.equal(after.drop,null);assert.equal(after.gifts.length,0);
});

test('every new object can be recalled, restored at its authored home and decoded without reviving a returned object',()=>{
 const original=home();let stock=DEFAULT_DISPLAY_INVENTORY;
 for(const id of ids){
  const stored=storeDisplay(stock,id,room[id].anchor);
  const gone=withInventoryFloor(original,stored)!;assert.ok(gone);
  assert.ok(!gone.floor.some(r=>same(r,officeObjectGeometry(room[id],room[id].anchor).footprint)),id);
  const doc={...DEFAULT_BOTWORLD_DOCUMENT,displayInventory:stored};
  assert.equal(displayVisible(decodeBotWorldContent(encodeBotWorldContent(doc)).displayInventory,id),false);
  assert.equal(displayVisible(captureOfficeLayoutFromDocument(doc)?.displayInventory,id),false);
  stock=placeDisplay(stored,id,room[id].anchor,[...allFixtureBodies(original),original.photo.depth])!;
  assert.ok(stock,id);assert.ok(captureOfficeLayoutFromDocument({...DEFAULT_BOTWORLD_DOCUMENT,displayInventory:stock}),id);
 }
 const returned=storeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.cafe-west');
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[978,544],[]),null);
 assert.ok(placeDisplay(returned,'whiteboard',[978,544],[]),'freed former table spot is actually usable');
 const holder=[919,309] as const;assert.ok(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.roll-holder',holder,allFixtureBodies(original)));
});

test('contour-only restoration and moved art use exact saved offset; stow repairs just original region and draws no copy',async()=>{
 const {paintMovedDecorations,decorationOcclusionMasks}=await import('../shared/office-decor-backdrop.ts');
 const calls:{method:string;args:unknown[]}[]=[];
 const c=new Proxy({}, {get(_o,k){return (...args:unknown[])=>calls.push({method:String(k),args});}}) as CanvasRenderingContext2D;
 const image={} as CanvasImageSource,id='decor.cafe-west',at=[891,596] as const;
 paintMovedDecorations(c,image,DEFAULT_DISPLAY_INVENTORY,'restore');assert.equal(calls.length,0);
 const placed=placeDisplay(DEFAULT_DISPLAY_INVENTORY,id,at,[])!;
 paintMovedDecorations(c,image,placed,'restore');assert.ok(calls.filter(a=>a.method==='lineTo').length>=20);
 const repairs=calls.filter(a=>a.method==='drawImage');assert.ok(repairs.length>0);assert.ok(repairs.every(r=>Number(r.args[7])<=70&&Number(r.args[8])<=80));
 calls.length=0;paintMovedDecorations(c,image,placed,'draw');const d=calls.filter(a=>a.method==='drawImage');assert.equal(d.length,1);
 assert.equal(Number(d[0].args[5])-Number(d[0].args[1]),at[0]-room[id].anchor[0]);assert.equal(Number(d[0].args[6])-Number(d[0].args[2]),at[1]-room[id].anchor[1]);
 const mask=decorationOcclusionMasks(placed);assert.ok(mask.every(m=>m[4]?.length&&m[4]!.length>10));
 assert.ok(!mask.some(m=>m[0]===948&&m[1]===455),'no original occlusion ghost');
 calls.length=0;paintMovedDecorations(c,image,storeDisplay(placed,id),'draw');assert.equal(calls.length,0);
});

test('guest first gathering follows moved tree and no approved self visit is falsely reported after it is stored',async()=>{
 const {GuestWalk}=await import('../shared/guest-walk.ts');
 const moved=withInventoryFloor(home(),placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',movedTree,[]))!;
 const stored=withInventoryFloor(home(),storeDisplay(moved.decorStock,'decor.tree'))!;
 const start=1_800_000_000_000,walk=new GuestWalk();
 const dist=(p:readonly [number,number])=>Math.hypot(p[0]-movedTree[0],p[1]-movedTree[1]);
 const gathered=Array.from({length:4},(_,i)=>walk.pose(i+1,start,start+12_000,moved,false)!.point);assert.ok(gathered.some(p=>dist(p)<120));
 const guest={slot:1,enteredAt:start,expiresAt:start+60_000,facilityIntent:{action:'tree' as const,issuedAt:start+100}};
 walk.prepareFacilities([guest],stored,start+5000);assert.notEqual(walk.pose(1,start,start+5000,stored,false)?.facility,'tree');
});

test('the newly separable background parts do not invalidate legal historical inventory coordinates or prevent returning the original studio',async()=>{
 const old={schema:1,stowed:['display-rack','whiteboard'],positions:{'movie.owner':[903,140]}};
 // This saved physical point was legal in the preceding schema: its tall
 // sign edge can project in front of the original roll-holder artwork.
 assert.deepEqual(readDisplayInventory(old),old);
 const {decorationBodies}=await import('../shared/office-floor-plan.ts');
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'movie.owner',[903,140],decorationBodies(home())),null,'new drags check the actual current visual bodies');
 const moved=photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390])!;assert.ok(moved);
 assert.deepEqual(photoMovePlacement(moved,null)?.positions['photo-corner'],DEFAULT_PHOTO_LAYOUT.positions['photo-corner']);
});

test('seamless restoration matches real horizontal band illumination without copying a bright silhouette',async()=>{
 const {repairDecorPixels}=await import('../shared/office-decor-backdrop.ts');
 const area=[0,0,100,50] as const,outline=[[20,14],[35,14],[37,34],[19,34]] as const;
 const source=new Uint8ClampedArray(100*50*4),under=(x:number,y:number)=>65+Math.round(x/3)+(y%3)*5;
 for(let y=0;y<50;y++)for(let x=0;x<100;x++){
  const i=(y*100+x)*4,covered=x>=19&&x<=37&&y>=14&&y<=34;
  // Bright neighbouring strip (simulates a pool of light) must not become
  // an obvious object-shaped patch, while row material grain is available.
  const color=covered?240:x>=60?175+(y%3)*5+(x%2)*3:under(x,y);
  source[i]=source[i+1]=source[i+2]=color;source[i+3]=255;
 }
 const out=repairDecorPixels(source,area,outline,[{bounds:[19,14,38,35],source:[60,14,92,35]}]);
 const center=(24*100+28)*4;assert.equal(out[center+3],255);assert.ok(Math.abs(out[center]-under(28,24))<=3);
 const edge=(24*100+13)*4;assert.ok(out[edge+3]>0&&out[edge+3]<255,'narrow soft edge');
 assert.equal(out[(24*100+2)*4+3],0);assert.equal(out[(2*100+28)*4+3],0,'untouched floor remains transparent');
 assert.equal(out[(24*100+70)*4+3],0,'never paint opaque donor rectangle');
});
