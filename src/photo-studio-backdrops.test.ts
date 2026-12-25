import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as media from '../shared/photo-media.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {idleOfflineScene} from '../shared/live-output-state.ts';
import {officeObjectGeometry,startupRoomObjects} from '../shared/office-layout.ts';

test('trusted private editor can store only a closed backdrop choice, preserving the existing approved media',async()=>{
  const studio=await import('../shared/photo-studio-backdrops.ts');
  assert.deepEqual(studio.photoStudioFrame(undefined,0,false).scene,'sunset');
  const store=media.readPhotoMedia({version:1,mode:'custom',gallery:{approved:true,pixels:'A'.repeat(media.PHOTO_PIXELS_BASE64)},products:[null,null,null]});
  const command=media.readPhotoMediaCommand({op:'studio',setting:{mode:'fixed',scene:'garden'}});
  assert.ok(command);
  const result=media.readPhotoMedia(media.applyPhotoMedia(store,command));
  assert.deepEqual(result.studio,{mode:'fixed',scene:'garden'});
  assert.deepEqual(result.gallery,store.gallery);
  for(const bad of [
    {op:'studio',setting:{mode:'fixed',scene:'unknown'}},
    {op:'studio',setting:{mode:'auto',path:'../x'}},
    {op:'studio',setting:{mode:'paused',scene:'garden',anything:true}},
    {op:'studio',setting:{mode:'auto'},token:'x'},
  ])assert.equal(media.readPhotoMediaCommand(bad),null);
});

test('all surfaces choose the same timed scene, transition gently and reduced motion changes on the boundary only',async()=>{
  const s=await import('../shared/photo-studio-backdrops.ts');
  const span=s.PHOTO_STUDIO_ROTATE_MS,fade=s.PHOTO_STUDIO_FADE_MS;
  assert.ok(span>=30_000&&fade>=500&&fade<=2000&&fade<span/10);
  const first=s.photoStudioFrame(null,span/2,false);
  assert.equal(first.scene,'sunset');assert.equal(first.mix,0);
  const transition=s.photoStudioFrame(null,span-fade/2,false);
  assert.equal(transition.scene,'sunset');assert.equal(transition.next,'garden');
  assert.ok(transition.mix>0&&transition.mix<1);
  assert.equal(s.photoStudioFrame(null,span,true).scene,'garden');
  assert.equal(s.photoStudioFrame(null,span-fade/2,true).mix,0);
  assert.equal(s.photoStudioFrame({mode:'fixed',scene:'snow'},span*20,false).scene,'snow');
  const held=s.freezePhotoStudio(null,span*2+123);
  assert.deepEqual(held,{mode:'paused',scene:'city'});
  assert.deepEqual(s.photoStudioFrame(held,span*40,false).scene,'city');
});

test('only backdrop enum data survives the anonymous scene, including the quiet retry scene',async()=>{
  const input={theme:'startup_office',connected:true,coworkers:[],photoStudio:{mode:'paused',scene:'garden'},camera:'not included'};
  const clean=safeOfficeScene(input);
  assert.deepEqual(clean.photoStudio,{mode:'paused',scene:'garden'});
  assert.equal(Object.hasOwn(clean,'camera'),false);
  assert.deepEqual(idleOfflineScene(clean).photoStudio,clean.photoStudio);
  assert.equal(safeOfficeScene({...input,photoStudio:{mode:'fixed',scene:'garden',url:'invalid'}}).photoStudio,undefined);
  assert.equal(safeOfficeScene({...input,theme:'cyber_ops'}).photoStudio,undefined);
});

test('the stage, camera and gallery fit the existing moveable zone and do not cover the product card',async()=>{
  const {PHOTO_STUDIO_GEOMETRY:b}=await import('../shared/photo-studio-backdrops.ts');
  const room=officeObjectGeometry(startupRoomObjects['photo-corner'],[0,0]);
  const intersects=([l,t,r,b]:readonly number[],[a,c,d,e]:readonly number[])=>l<d&&r>a&&t<e&&b>c;
  const {PHOTO_LOCAL_CARD_SCALE:k}=await import('../shared/photo-local-card.ts');
  const card=[room.card![0]-k,room.card![1]-k,room.card![0]+73*k,room.card![1]+55*k];
  assert.ok(card[2]<=205&&card[3]<=180,'compact product card stays within the same footprint');
  for(const art of [b.backdrop,b.camera,b.gallery]){
    assert.ok(art[0]>=0&&art[2]<=205&&art[1]>=0&&art[3]<=180);
    assert.ok(!intersects(art,card),'camera/board/gallery must not obscure the product');
  }
  assert.ok(room.seats.every(([x,y])=>x>b.camera[2]+5&&y>b.camera[3]));
  assert.ok(room.seats.every(p=>p[0]>=b.backdrop[0]-8&&p[0]<=b.backdrop[2]+8));
});

test('each of the four original pixel paintings is distinct; only the backdrop rectangle is blended',async()=>{
  const {paintPhotoStudioArt,paintPhotoStudioBackdrop}=await import('../shared/photo-studio-art.ts');
  const {PHOTO_STUDIO_SCENES,photoStudioFrame,PHOTO_STUDIO_ROTATE_MS,PHOTO_STUDIO_FADE_MS}=await import('../shared/photo-studio-backdrops.ts');
  const signatures=[];
  for(const scene of PHOTO_STUDIO_SCENES){
    const ops:unknown[]=[];
    const brush={fillStyle:'',fillRect(x:number,y:number,w:number,h:number){ops.push([this.fillStyle,x,y,w,h]);}};
    paintPhotoStudioArt(brush as CanvasRenderingContext2D,scene);
    assert.ok(ops.length>20&&ops.length<2000);
    signatures.push(JSON.stringify(ops));
  }
  assert.equal(new Set(signatures).size,4);
  const calls:Array<[string,unknown[]]>=[];
  const stack:number[]=[];
  const values:Record<string,unknown>={globalAlpha:1,
    save(){stack.push(Number(values.globalAlpha));},restore(){values.globalAlpha=stack.pop();}};
  const c=new Proxy(values,{get(target,key){if(key in target)return target[key as string];return (...args:unknown[])=>calls.push([String(key),args]);}}) as unknown as CanvasRenderingContext2D;
  const frame=photoStudioFrame(null,PHOTO_STUDIO_ROTATE_MS-PHOTO_STUDIO_FADE_MS/2,false);
  paintPhotoStudioBackdrop(c,[655,470],frame);
  assert.deepEqual(calls.find(([op])=>op==='translate')?.[1],[655,470]);
  assert.deepEqual(calls.find(([op])=>op==='rect')?.[1],[36,27,138,69]);
  assert.equal(values.globalAlpha,1,'fade is not applied outside its clip');
  assert.equal(calls.filter(([op])=>op==='clip').length,1);
});

test('camera art stays decorative, uses its fixed tripod footprint and has no capture or external operation',async()=>{
  const {paintPhotoExhibit}=await import('../shared/photo-exhibit.ts');
  const calls:Array<[string,unknown[],unknown]>=[];
  const values:Record<string,unknown>={fillStyle:'',globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})};
  const c=new Proxy(values,{get(target,key){if(key in target)return target[key as string];return (...args:unknown[])=>calls.push([String(key),args,target.fillStyle]);}}) as unknown as CanvasRenderingContext2D;
  paintPhotoExhibit(c,{naturalWidth:1376,naturalHeight:768} as HTMLImageElement,{locale:'zh-CN',night:false,anchor:[655,390]});
  assert.ok(calls.some(([op,args])=>op==='translate'&&args[0]===655&&args[1]===390));
  assert.ok(calls.some(([op,params])=>op==='lineTo'&&params[0]===8&&params[1]===167),'tripod leg');
  assert.ok(calls.some(([op,params])=>op==='fillRect'&&params[0]===10&&params[1]===117),'camera body');
  assert.ok(calls.some(([op,p])=>op==='fillRect'&&p[0]===31&&p[1]===20&&p[2]===148&&p[3]===81),'wide LED bezel');
  assert.ok(calls.some(([op,p])=>op==='translate'&&p[0]===7&&p[1]===0),'left trapezoid light');
  assert.ok(calls.some(([op,p])=>op==='translate'&&p[0]===200&&p[1]===0),'right mirrored light');
  assert.ok(calls.filter(([op,p])=>op==='ellipse'&&p[1]===110&&p[2]===7&&p[3]===7).length===2,'two film reels');
  const {readFileSync}=await import('node:fs');
  for(const name of ['photo-studio-art.ts','photo-studio-backdrops.ts','photo-exhibit.ts']){
    const src=readFileSync(new URL('../shared/'+name,import.meta.url),'utf8');
    assert.doesNotMatch(src,/getUserMedia|getDisplayMedia|MediaRecorder|navigator\.mediaDevices|fetch\(|XMLHttpRequest/);
  }
});

test('the compact shared photo sign follows the actual saved anchor and the old large title is not baked into artwork',async()=>{
 const {paintPhotoExhibit}=await import('../shared/photo-exhibit.ts');
 const {officeRegions,OFFICE_REGION_COPY,officeRegionFont}=await import('../shared/office-region-labels.ts');
 const {photoOfficeFloorPlan}=await import('../shared/office-floor-plan.ts');
 const {photoMovePlacement,DEFAULT_PHOTO_LAYOUT}=await import('../shared/photo-layout-contract.ts');
 const plan=photoOfficeFloorPlan(photoMovePlacement(DEFAULT_PHOTO_LAYOUT,[655,390]))!;
 const point=plan.placement.positions['photo-corner'];
 assert.deepEqual(officeRegions(plan).find(r=>r.id==='photo')?.point,[point[0]+105,point[1]+9]);
 assert.equal(officeRegionFont(1),9);
 for(const [locale,label] of [['zh-CN','摄影区'],['en','Photo Studio'],['ko','촬영 구역']] as const){
  const calls:Array<[string,unknown[]]>=[];
  const properties:Record<string,unknown>={fillStyle:'',globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})};
  const ctx=new Proxy(properties,{get(target,key){if(key in target)return target[key as string];return (...args:unknown[])=>calls.push([String(key),args]);}}) as unknown as CanvasRenderingContext2D;
  paintPhotoExhibit(ctx,{naturalWidth:1376,naturalHeight:768} as HTMLImageElement,{locale,night:true,anchor:[710,430],floorRestored:true});
  assert.ok(calls.some(([op,args])=>op==='translate'&&args[0]===710&&args[1]===430));
  assert.ok(!calls.some(([op,args])=>op==='fillText'&&args[0]===label),'there is no baked duplicate plaque');
  assert.equal(OFFICE_REGION_COPY[locale].photo,label);
 }
});
