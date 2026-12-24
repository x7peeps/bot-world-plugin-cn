import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {guestText} from '../shared/live-guests.ts';
import {PHOTO_STUDIO_GEOMETRY} from '../shared/photo-studio-backdrops.ts';
import {boardArea} from '../shared/showcase-paint.ts';

test('studio selected concept: wide panoramic screen and front-left camera stay inside the exhibit',()=>{
 const {backdrop,camera}=PHOTO_STUDIO_GEOMETRY;
 assert.ok(backdrop[2]-backdrop[0]>=130);
 assert.equal((backdrop[2]-backdrop[0])/(backdrop[3]-backdrop[1]),2);
 assert.ok(camera[0]<25&&camera[2]<55&&camera[1]>backdrop[3]);
});
test('approved showcase never shrinks office or reserves an external column',async()=>{
 const {composeViewportTransform,createStageViewport}=await import('../shared/camera.ts');
 for(const [w,h] of [[2560,1440],[1920,1080],[960,540],[390,844]]){
  const b=boardArea(w,h,5);
  assert.equal(b.stageW,w);assert.equal(b.stageH,h);
  for(const cam of [{zoom:1,panX:0,panY:0},{zoom:1.75,panX:80,panY:-36}]){
   const before=composeViewportTransform(createStageViewport(w,h,[1376,768]),cam);
   const after=composeViewportTransform(createStageViewport(b.stageW,b.stageH,[1376,768]),cam);
   assert.deepEqual(after,before,'full floor-to-screen transform is identical with showcase on and off');
  }
 }
});
test('full visitor input is rejected rather than shortened before display',()=>{
 assert.equal(guestText('小雨 🌈',16),'小雨 🌈');
 assert.equal(guestText('春'.repeat(60),48),undefined);
 assert.equal(guestText('春'.repeat(48)+'微信',48),undefined);
 assert.equal(guestText('漂亮！优惠券限时下单',48),undefined);
 assert.equal(guestText('电话 ١٣٨١٢٣٤٥٦٧٨',48),undefined);
});
test('public factual states are no longer separate head labels',()=>{
 const render=readFileSync(new URL('../shared/stage-renderer.ts',import.meta.url),'utf8');
 assert.ok(!render.includes('const line=workLabel(row,locale)'));
 assert.ok(render.includes('paintLevelTag'));assert.ok(render.includes('rankedBubbles'));
});


test('one private Live Mode configuration contains existing feature controls and capture is read only',()=>{
 const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const file of ['editor/main.ts','panel/main.ts']){
  const src=read(file);
  assert.match(src,/captureMenu\.attachConfiguration\(toolbarChrome\.liveSceneBtn/);
  assert.equal(src.match(/captureMenu\.featureRoot/g)?.length,1);
  assert.equal(src.match(/captureMenu\.optionalFeatureRoot/g)?.length,2);
  assert.doesNotMatch(src,/onLiveConsole:\s*\(/);
 }
 assert.doesNotMatch(read('live-output/capture-entry.ts')+read('live-output/index.html'),/featureRoot|OfficeLayoutEditor|displayInventoryBackup|setLiveGuests|ownerVoice/);
});
