import {assert,test} from 'orca/testing';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {safeCaptureState,idleOfflineScene,CAPTURE_STATE_MAX_BYTES} from '../shared/live-output-state.ts';
import {photoOfficeFloorPlan} from '../shared/office-floor-plan.ts';
import {DEFAULT_PHOTO_LAYOUT} from '../shared/photo-layout-contract.ts';
import {MOVIE_POSTER_PACKED_LENGTH} from '../shared/movie-poster-store.ts';

test('configuring local pictures requires exact explicit approval, strips private metadata and accepts 1–3 products of no more than 49 characters',async()=>{
 const m=await import('../shared/photo-media.ts');
 const pixels='A'.repeat(m.PHOTO_PIXELS_BASE64);
 const base=m.readPhotoMedia(null);
 assert.deepEqual(base,{version:1,mode:'demo',gallery:null,products:[null,null,null]});
 const gallery=m.readPhotoMediaCommand({op:'gallery',image:{approved:true,pixels}});
 assert.ok(gallery);assert.deepEqual(m.applyPhotoMedia(base,gallery!).gallery,{approved:true,pixels});
 const product={approved:true,pixels,title:'原创桌面支架',intro:'好'.repeat(49)};
 const replaced=m.readPhotoMediaCommand({op:'product',slot:1,value:product});
 assert.ok(replaced);assert.deepEqual(m.applyPhotoMedia(base,replaced!).products,[null,product,null]);
 for(const input of [
   {op:'gallery',image:{approved:false,pixels}}, {op:'product',slot:3,value:product},
   {op:'product',slot:0,value:{...product,intro:'长'.repeat(50)}}, {op:'product',slot:2,value:{...product,intro:'加微信或访问 https://example.com'}},
   {op:'product',slot:1,value:{...product,title:'../private/image.jpg'}}, {op:'gallery',image:{approved:true,pixels,filename:'sensitive.png'}},
   {op:'gallery',image:{approved:true,pixels:'oversize'.repeat(3000)}}, {op:'product',slot:0,value:{...product,price:3}},
 ])assert.equal(m.readPhotoMediaCommand(input),null);
 assert.equal(m.readPhotoMedia({version:1,mode:'unchecked',gallery:{approved:true,pixels:'not pixels'}}).mode,'demo');
 assert.equal(m.readPhotoMediaCommand({op:'mode',mode:'off'})?.op,'mode');
});
test('photo projection sends only the authorized gallery and current arrived product, then drops media on disconnect',async()=>{
 const m=await import('../shared/photo-media.ts');
 const pixels='A'.repeat(m.PHOTO_PIXELS_BASE64);
 const first={title:'First allowed item',intro:'Short safe line.',approved:true,pixels};
 const second={...first,title:'Second allowed item',intro:'Current item.'};
 const store=m.readPhotoMedia({version:1,mode:'custom',gallery:{approved:true,pixels,filename:'PRIVATE_FILE'},products:[first,second,null],account:'PRIVATE_ACCOUNT'});
 const view=m.publicPhotoMedia(store,1);
 assert.deepEqual(view,{mode:'custom',gallery:{approved:true,pixels},product:second});
 assert.equal(m.publicPhotoMedia(store,undefined).product,undefined);
 assert.equal(m.publicPhotoMedia({...store,products:[null,null,null]},0).product,undefined);
 assert.equal(m.publicPhotoMedia({...store,mode:'off'},1).product,undefined);
 const plan=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;const now=Date.now();
 const route=plan.visitorRoute(plan.photo.access[0],0)!;
 const photoVisitors={at:now,anchor:plan.placement.positions['photo-corner'],traces:[{slot:1,seat:0,start:now-4000,path:route,phase:'out'}],cardSlot:1,productIndex:1};
 const still={approved:true,pixels:'A'.repeat(MOVIE_POSTER_PACKED_LENGTH-1)+'='};
 const coworker={character:'ddochi',status:'Idle'},raw={theme:'startup_office',connected:true,photoVisitors,photoMedia:view,
   coworkers:Array.from({length:20},()=>coworker),approvedMoviePosters:{owner:still,cinema:still}};
 const scene=safeOfficeScene(raw,now);
 assert.equal(scene.photoMedia?.product?.title,second.title);
 assert.ok(!JSON.stringify(scene).includes('First allowed item')&&!JSON.stringify(scene).includes('PRIVATE'));
 const captured=safeCaptureState({scene,feed:'connected'},now);
 assert.ok(Buffer.byteLength(JSON.stringify(captured))<CAPTURE_STATE_MAX_BYTES);
 assert.deepEqual(captured.scene.photoMedia,scene.photoMedia);
 assert.equal(idleOfflineScene(captured.scene).photoMedia,undefined);
 assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.photoMedia,undefined);
 assert.equal(safeOfficeScene({...raw,photoVisitors:undefined},now).photoMedia?.product,undefined);
 assert.equal(safeOfficeScene({...raw,coworkers:[{...coworker,status:'Working'}]},now).photoMedia?.product,undefined);
 assert.equal(safeOfficeScene({...raw,theme:'cozy_cafe'},now).photoMedia,undefined);
});
test('small fixed RGB photos validate and decode to bounded color pixels without source dimensions',async()=>{
 const m=await import('../shared/photo-media.ts');
 const unchecked=new Uint8ClampedArray(m.PHOTO_PIXELS_W*m.PHOTO_PIXELS_H*4);
 unchecked[0]=255;unchecked[1]=223;unchecked[2]=255;unchecked[3]=255;
 const packed=m.encodePhotoPixels(unchecked);assert.ok(packed&&packed.length===m.PHOTO_PIXELS_BASE64);
 assert.equal(m.decodePhotoPixels('abc'),null);
 assert.equal(m.encodePhotoPixels(new Uint8ClampedArray(128)),null);
 assert.deepEqual(Array.from(m.decodePhotoPixels(packed!)!.slice(0,4)),[255,219,255,255]);
});


test('the private Creator Studio owns media mutations, while the capture graph has only bounded display logic',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const file of ['editor/main.ts','panel/main.ts']){
   assert.match(read(file),/!liveScene\.dialog\.open\?photoMediaEditor/);
   assert.match(read(file),/orca\.plugin\.request\('botWorld\.photoMediaEdit',cmd\)/);
 }
 assert.match(read('shared/photo-media-editor.ts'),/ev\.isTrusted/);
 assert.match(read('shared/photo-media-editor.ts'),/approved\.checked/);
 assert.doesNotMatch(read('live-output/capture-entry.ts'),/photoMediaEdit|photo-media-editor|camera\.|navigator\.mediaDevices/);
 assert.doesNotMatch(read('shared/photo-media-paint.ts'),/fetch\(|FileReader|URL\./);
 const writes=read('src/worker.ts').split("handle('botWorld.photoMediaEdit'")[1].split("handle('botWorld.moviePosterEdit'")[0];
 assert.match(writes,/!canControlCapture\(ctx\?\.panel\)/);
 assert.match(writes,/orca\.storage\.set\(PHOTO_MEDIA_STORE/);
});
