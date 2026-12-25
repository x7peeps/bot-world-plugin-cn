import {test,assert} from 'orca/testing';
import {officeRegions,officeRegionFont,officeRegionSolids,paintOfficeRegionLabels,OFFICE_REGION_COPY} from '../shared/office-region-labels.ts';
import {photoOfficeFloorPlan,withInventoryFloor} from '../shared/office-floor-plan.ts';
import {DEFAULT_PHOTO_LAYOUT,photoMovePlacement} from '../shared/photo-layout-contract.ts';
import {DEFAULT_DISPLAY_INVENTORY,placeDisplay,storeDisplay} from '../shared/display-inventory.ts';
import type {Rect} from '../shared/motion.ts';
const home=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
const overlaps=([x,y,w,h]:Rect,[a,b,c,d]:Rect)=>x<a+c&&x+w>a&&y<b+d&&y+h>b;
const fake=()=>{
 let font='9px';const drawn:string[]=[],ctx=new Proxy({font:'9px',save(){},restore(){},fillRect(){},strokeRect(){},fillText(text:string){drawn.push(text);},
  measureText(text:string){const n=Number(/(\d+)px/u.exec(font)?.[1]??9);return {width:Array.from(text).reduce((sum,c)=>sum+n*(/\p{Script=Han}|\p{Script=Hangul}/u.test(c)?1:.52),0)};}},
 {set(obj,key,value){if(key==='font')font=value;Reflect.set(obj,key,value);return true;}}) as unknown as CanvasRenderingContext2D;
 return {ctx,drawn};
};
test('closed regions follow actual photo/trees, no phantom stock or team labels',()=>{
 const moved=photoOfficeFloorPlan(photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390]))!;
 assert.deepEqual(officeRegions(moved).find(r=>r.id==='photo')?.point,[760,399]);
 const stock=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',[1063,591],[])!;
 const movedTree=withInventoryFloor(home,stock)!;
 assert.notDeepEqual(officeRegions(movedTree).find(r=>r.id==='tree')?.point,officeRegions(home).find(r=>r.id==='tree')?.point);
 const stored=withInventoryFloor(home,storeDisplay(stock,'decor.tree'))!;
 assert.equal(officeRegions(stored).some(r=>r.id==='tree'),false);
 assert.equal(officeRegions(stored).length,14);
 for(const locale of ['zh-CN','en','ko'] as const){
  assert.equal(Object.keys(OFFICE_REGION_COPY[locale]).length,15);
  assert.ok(Object.values(OFFICE_REGION_COPY[locale]).every(s=>s.length<=16));
 }
});
test('compact labels avoid real furniture, lower-priority objects yield to protected text, maintain mobile bounds/no overlap',()=>{
 for(const w of [1920,1376,390]){
  const scale=w/1376,view:Rect=[0,0,w,768*scale],vt={originX:0,originY:0,scale};
  const {ctx,drawn}=fake(),blocked:Rect[]=[[650*scale,430*scale,80*scale,28*scale],[1150*scale,640*scale,110*scale,35*scale]];
  const boxes=paintOfficeRegionLabels(ctx,home,vt,view,blocked,'zh-CN');
  assert.ok(boxes.length>=11,'meaningful area signage still visible on narrow canvas');
  assert.equal(boxes.length,drawn.length);assert.ok(drawn.includes('摄影区'));
  const solids=officeRegionSolids(home).map(([l,t,r,b])=>[l*scale,t*scale,(r-l)*scale,(b-t)*scale] as Rect);
  for(const [i,box] of boxes.entries()){
   assert.ok(box[0]>=0&&box[1]>=0&&box[0]+box[2]<=view[2]&&box[1]+box[3]<=view[3]);
   assert.ok(![...blocked,...solids,...boxes.slice(0,i)].some(other=>overlaps(other,box)));
  }
  assert.ok(officeRegionFont(scale)>=8);if(w===1376)assert.equal(officeRegionFont(scale),9);
  // Dynamic text gets absolute priority, even if that leaves no label slot.
  assert.equal(paintOfficeRegionLabels(ctx,home,vt,view,[view],'zh-CN').length,0);
 }
});
