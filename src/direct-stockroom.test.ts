import {assert,test} from 'orca/testing';
import {crossedLayoutDragThreshold} from '../shared/direct-layout-gesture.ts';
import {DEFAULT_DISPLAY_INVENTORY,placeDisplay,storeDisplay,readDisplayInventory} from '../shared/display-inventory.ts';
import {allFixtureBodies,photoOfficeFloorPlan,moveOfficeFixture,withInventoryFloor} from '../shared/office-floor-plan.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from '../shared/photo-layout-contract.ts';
import {officePropClear,inventoryPropClear} from '../shared/office-prop-placement.ts';
import {startupRoomObjects as room,officeObjectGeometry} from '../shared/office-layout.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {preservesRoomAccess} from '../shared/room-physical.ts';
import {behindPetalFurniture,clipPetalFurniture} from '../shared/petal-depth.ts';
import {photoOcclusionMasks} from '../shared/photo-studio-depth.ts';
import {LAYOUT_COPY} from '../shared/i18n-office-layout.ts';

test('a normal tap or small pointer tremor remains an interaction at all zooms; a real CSS-pixel drag starts at six',()=>{
 assert.equal(crossedLayoutDragThreshold([0,0],[0,0]),false);
 assert.equal(crossedLayoutDragThreshold([100,200],[103,204]),false);
 assert.equal(crossedLayoutDragThreshold([100,200],[106,200]),true);
 assert.equal(crossedLayoutDragThreshold([100,200],[104,205]),true);
});

test('a physical free floor point inside a formerly forbidden spine is now usable; true collision, walls and door refuse',()=>{
 const prop={id:'whiteboard',body:room.whiteboard.depth,foot:room.whiteboard.footprint};
 const formerlyForbidden=[904,344] as const;
 assert.equal(officePropClear(prop,formerlyForbidden),false);
 assert.equal(inventoryPropClear(prop,formerlyForbidden),true);
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
 assert.ok(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',formerlyForbidden,[...allFixtureBodies(plan),plan.photo.depth]));
 const moved=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',formerlyForbidden,[])!;
 assert.equal(placeDisplay(moved,'display-rack',formerlyForbidden,[]),null);
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[1290,630],[]),null);
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[176,280],[]),null);
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[0,440],[]),null);
});

test('vacating a real fixture removes the former keepout; the original anchor can be reused without ghost occupancy',()=>{
 const home=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
 const old=[992,696] as const;
 assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',old,allFixtureBodies(home)),null);
 const records=moveOfficeFixture(null,'records',[1078,556],home)!;
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,records)!;
 const next=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',old,allFixtureBodies(plan));
 assert.ok(next);assert.deepEqual(next!.positions.whiteboard,old);
 assert.deepEqual(readDisplayInventory(next),next);
});

test('stored objects keep their material-independent anchor, stop obstructing routes, and restore without extra deployment',()=>{
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
 const at=[904,344] as const;
 const placed=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',at,[])!;
 const foot=officeObjectGeometry(room.whiteboard,at).footprint;
 const routed=withInventoryFloor(plan,placed)!;
 assert.ok(routed.floor.some(r=>r.every((n,i)=>n===foot[i])));
 assert.equal(petalFloorSegmentClear(at,at,routed.floor),false);
 const stored=storeDisplay(placed,'whiteboard');
 assert.equal(withInventoryFloor(plan,stored),plan);
 assert.deepEqual(stored.positions.whiteboard,at);
 assert.deepEqual(placeDisplay(stored,'whiteboard',at,[]),placed);
 assert.equal(placeDisplay(stored,'whiteboard',[1290,630],[]),null);
 assert.deepEqual(stored.positions.whiteboard,at);
});

test('the real access gate does not ban an entire lane, but protects an only route or an occupied endpoint',()=>{
 // A real target can be reached by an alternate route around a short new foot.
 assert.equal(preservesRoomAccess([], [900,580,930,650], [[600,630]]),true);
 assert.equal(preservesRoomAccess([], [590,615,630,645], [[600,630]]),false);
 assert.equal(preservesRoomAccess([[1000,108,1030,614],[1000,646,1030,744]],[1000,614,1030,646],[[600,630]]),false);
});

test('studio depth masks correspond to solid monitor, light and camera shapes, not the carpet or empty tripod gaps',()=>{
 const [x,y]=room['photo-corner'].anchor,masks=photoOcclusionMasks([x,y]);
 assert.ok(masks.length>10);assert.ok(masks.every(m=>m[4]?.length));
 const behind=(fx:number,fy:number,px:number,py:number)=>behindPetalFurniture(x+fx,y+fy,x+px,y+py,masks);
 assert.equal(behind(105,96,105,65),true); // monitor
 assert.equal(behind(105,121,105,65),false); // foreground in front of monitor
 assert.equal(behind(197,92,185,70),false); // blank beside the right light
 assert.equal(behind(197,53,185,40),true); // light's face
 assert.equal(behind(65,145,60,137),false); // clean floor / seat marks
 assert.equal(behind(29,148,24,123),true); // actual camera body
 assert.equal(behind(48,155,48,92),false); // no giant rectangle
 const moved=photoOcclusionMasks([x,y-80]);
 assert.equal(behindPetalFurniture(x+105,y+16,x+105,y-15,moved),true);
 assert.equal(behindPetalFurniture(x+105,y+96,x+105,y+65,moved),false);
});

test('actor clipping uses actual polygons and no full-width studio erase; labels retain ordinary unmasked layering',()=>{
 const calls:string[]=[];
 const c=new Proxy({}, {get(_o,k){return (..._args:unknown[])=>calls.push(String(k));}}) as CanvasRenderingContext2D;
 const vt={originX:0,originY:0,scale:1,designW:1376,designH:768};
 const [x,y]=room['photo-corner'].anchor,masks=photoOcclusionMasks([x,y]);
 clipPetalFurniture(c,vt,x+195,y+62,1376,768,masks);
 assert.ok(calls.includes('lineTo'));assert.ok(calls.includes('clip'));
 // Each polygon has only the full-canvas outside rectangle, not its
 // bounding rectangle as a second clipping hole.
 assert.equal(calls.filter(op=>op==='rect').length,calls.filter(op=>op==='clip').length);
});

test('moved studio and all its components share authoritative original coordinates, while the old footprint clears',()=>{
 const moved=photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390]);assert.ok(moved);
 const a=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!,b=photoOfficeFloorPlan(moved)!;
 assert.equal(b.photo.card![1],a.photo.card![1]-80);
 assert.deepEqual(b.photo.seats,a.photo.seats.map(([x,y])=>[x,y-80]));
 assert.ok(petalFloorSegmentClear([740,621],[740,621],b.floor));
 assert.ok(!b.floor.some(box=>box.every((n,i)=>n===a.photo.footprint[i])));
 assert.ok(LAYOUT_COPY['zh-CN'].warehouse.includes('仓库'));
 for(const locale of ['zh-CN','en','ko'] as const)assert.ok(LAYOUT_COPY[locale].keyboard.length>8);
});

test('stockroom entry is in the original editor toolbar, with one standard icon and an anchored private popover',async()=>{
 const {readFileSync}=await import('node:fs');
 const main=readFileSync('editor/main.ts','utf8'),ui=readFileSync('shared/office-layout-editor.ts','utf8'),css=readFileSync('shared/styles.css','utf8');
 assert.match(main,/toolbarChrome\.studioBtn\.after\(layoutEditor\.trigger\)/);
 assert.match(ui,/bw-btn bw-icon-btn bw-layout-toggle/);assert.match(ui,/svgIcon\('warehouse'\)/);
 assert.match(ui,/setTooltip\(this\.trigger/);assert.match(ui,/aria-expanded/);assert.match(ui,/pointerdown.*contains/s);
 assert.doesNotMatch(ui,/this\.root\.append\(this\.trigger/);
 assert.match(css,/\.bw-layout-warehouse\{pointer-events:auto;position:fixed/);
 assert.doesNotMatch(css,/\.bw-layout-toggle\{position:absolute/);
 for(const locale of ['zh-CN','en','ko'] as const)assert.ok(LAYOUT_COPY[locale].warehouse.length);
});

test('trusted Enter and Space on a focused stock card preview then commit without relying on browser-generated clicks',async()=>{
 const {OfficeLayoutEditor}=await import('../shared/office-layout-editor.ts');
 class El{
  textContent='';dataset:Record<string,string>={};events:Record<string,(event:any)=>void>={};
  append(..._children:El[]){}setAttribute(..._args:unknown[]){}
  addEventListener(name:string,fn:(event:unknown)=>void){this.events[name]=fn;}
 }
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>new El()}});
 const calls:string[]=[];
 const editor=Object.create(OfficeLayoutEditor.prototype) as any;
 Object.assign(editor,{stockAllowed:()=>true,locale:'zh-CN',keyboard:null,pointer:null,suppressClick:true,status:new El(),
  abortStock:()=>{editor.keyboard=null;},finishStock:()=>{calls.push('placed');editor.keyboard=null;},
  host:{select:()=>{},previewStock:()=>{calls.push('preview');return true;},moveStock:()=>{calls.push('move');return true;}}});
 try{
  const card=editor.makeStock('display-rack','zh-CN') as El;
  let prevented=0;
  const send=(key:string,isTrusted=true,repeat=false)=>card.events.keydown({key,isTrusted,repeat,preventDefault:()=>prevented++,stopPropagation(){}});
  send('Enter',false);assert.deepEqual(calls,[]);
  send('Enter');assert.deepEqual(calls,['preview']);
  send('Enter',true,true);assert.deepEqual(calls,['preview'],'a held key must not commit');
  send('ArrowRight');assert.deepEqual(calls,['preview','move']);
  send('Enter');assert.deepEqual(calls,['preview','move','placed']);
  send(' ');send(' ');assert.deepEqual(calls,['preview','move','placed','preview','placed']);
  assert.equal(prevented,6);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');}
});

test('guest-label studio obstacle projector is bound by the actual stage renderer and covers only opaque fixture shapes',async()=>{
 const {readFileSync}=await import('node:fs');
 const {photoVisibleSolidRects}=await import('../shared/photo-studio-depth.ts');
 const source=readFileSync('shared/stage-renderer.ts','utf8');
 // This branch is active only if capture has guests or a visiting owner.
 // A synthetic guest scene caught an unbound named projector at runtime.
 assert.match(source,/import\s*\{[^}]*\bphotoVisibleSolidRects\b[^}]*\}\s*from\s*['"]\.\/photo-studio-depth\.ts['"]/);
 const [x,y]=room['photo-corner'].anchor,rects=photoVisibleSolidRects([x,y]);
 assert.ok(rects.length>10);
 assert.ok(rects.every(([l,t,r,b])=>r>l&&b>t&&r-l<200));
 assert.ok(!rects.some(([l,t,r,b])=>x+85>=l&&x+85<=r&&y+146>=t&&y+146<=b),'floor between the fixtures remains clear of label obstacles');
});

test('free placement saves consecutive non-grid integer coordinates and retains actual collision and access limits',async()=>{
 const {snapDisplayPoint,displayAnchor}=await import('../shared/display-inventory.ts');
 const {fixtureSnap,safeOfficeFixturePlacements,fixtureAt}=await import('../shared/office-fixture-placement.ts');
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
 for(const p of [[903,343],[904,343],[905,345],[907,347]] as const){
  assert.deepEqual(snapDisplayPoint('whiteboard',[p[0]+.3,p[1]-.2]),p);
  const placed=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',p,[...allFixtureBodies(plan),plan.photo.depth]);
  assert.ok(placed,JSON.stringify(p));assert.deepEqual(displayAnchor(readDisplayInventory(placed),'whiteboard'),p);
  assert.equal(placeDisplay(placed!,'display-rack',p,[]),null);
  assert.equal(placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[1291,631],[]),null);
 }
 const a=[1079,557] as const;
 assert.deepEqual(fixtureSnap('records',[1079.2,557.4]),a);
 const moved=moveOfficeFixture(null,'records',a,plan);assert.ok(moved);
 assert.deepEqual(fixtureAt(safeOfficeFixturePlacements(moved)!,'records'),a);
 const photo=photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[656.2,391.1]);assert.ok(photo);
 assert.deepEqual(photo!.positions['photo-corner'],[656,391]);
 assert.ok(photoOfficeFloorPlan(photo));
 assert.equal(photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[1288,631]),null);
 const {DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
 const {decodeBotWorldContent,encodeBotWorldContent}=await import('../editor/doc-sync.ts');
 const {captureOfficeLayoutFromDocument}=await import('../shared/capture-office-layout.ts');
 const doc={...DEFAULT_BOTWORLD_DOCUMENT,photoLayout:photo,displayInventory:placeDisplay(DEFAULT_DISPLAY_INVENTORY,'whiteboard',[903,343],[])};
 const saved=decodeBotWorldContent(encodeBotWorldContent(doc));
 assert.deepEqual(saved.photoLayout?.positions['photo-corner'],[656,391]);assert.deepEqual(saved.displayInventory?.positions.whiteboard,[903,343]);
 assert.ok(captureOfficeLayoutFromDocument(saved));
});
