import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as studio from '../shared/photo-studio-backdrops.ts';
import * as media from '../shared/photo-media.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {idleOfflineScene,safeCaptureState,CAPTURE_STATE_MAX_BYTES} from '../shared/live-output-state.ts';
import {MOVIE_POSTER_PACKED_LENGTH} from '../shared/movie-poster-store.ts';

const art=()=>({approved:true as const,pixels:'A'.repeat(studio.STUDIO_PIXELS_BASE64)});
const slot='custom-1' as const, second='custom-2' as const, extra='custom-3' as const;
const setting={mode:'auto',intervalSec:15,playlist:[slot,'city',second,extra]} as const;
test('ordered approved scene refs and a bounded interval determine synchronized frames',()=>{
 assert.deepEqual(studio.readPhotoStudioSetting(setting),setting);
 assert.equal(studio.photoStudioFrame(setting,0,false).scene,slot);
 assert.equal(studio.photoStudioFrame(setting,15_000,false).scene,'city');
 assert.equal(studio.photoStudioFrame(setting,30_000,false).scene,second);
 assert.equal(studio.photoStudioFrame(setting,60_000,false).scene,slot);
 assert.equal(studio.photoStudioFrame(setting,14_650,false).next,'city');
 assert.equal(studio.photoStudioFrame(setting,14_650,true).mix,0);
 assert.deepEqual(studio.freezePhotoStudio(setting,14_999),{...setting,mode:'paused',scene:'city'});
 for(const bad of [{...setting,intervalSec:9},{...setting,intervalSec:301},{...setting,intervalSec:15.5},{...setting,playlist:[]},{...setting,playlist:[slot,slot]},{...setting,playlist:['https://invalid']},{...setting,path:'private'},{...setting,scene:'city'}])
  assert.equal(studio.readPhotoStudioSetting(bad),null);
 assert.equal(studio.photoStudioFrame({mode:'fixed',scene:slot,playlist:[slot]},99999,false).scene,slot);
});
test('private approved backdrop import and deletion preserve local gallery and product and normalize selected refs',()=>{
 const gallery={approved:true as const,pixels:'A'.repeat(media.PHOTO_PIXELS_BASE64)};
 let store=media.readPhotoMedia({version:1,mode:'custom',gallery,products:[null,null,null],studio:{mode:'fixed',scene:'garden'}});
 const cmd=media.readPhotoMediaCommand({op:'studioArt',slot,image:art()});
 assert.ok(cmd);store=media.applyPhotoMedia(store,cmd);
 assert.deepEqual(store.studioArt?.[slot],art());
 assert.ok(store.studio?.playlist?.includes(slot));assert.deepEqual(store.gallery,gallery);
 assert.equal(media.readPhotoMediaCommand({op:'studioArt',slot,image:{...art(),filename:'private.png'}}),null);
 assert.equal(media.readPhotoMediaCommand({op:'studioArt',slot,image:{...art(),approved:false}}),null);
 assert.equal(media.readPhotoMediaCommand({op:'studioArt',slot,image:{...art(),pixels:'bad'}}),null);
 assert.equal(media.readPhotoMediaCommand({op:'studioArt',slot:'custom-5',image:art()}),null);
 const fixed=media.readPhotoMediaCommand({op:'studio',setting:{mode:'fixed',scene:slot,playlist:[slot]}});
 assert.ok(fixed);store=media.applyPhotoMedia(store,fixed);
 assert.equal(store.studio?.mode,'fixed');
 const remove=media.readPhotoMediaCommand({op:'studioArt',slot,image:null});
 assert.ok(remove);store=media.applyPhotoMedia(store,remove);
 assert.equal(store.studioArt?.[slot],undefined);
 assert.notEqual(store.studio?.mode==='fixed'&&store.studio.scene,slot);
 assert.deepEqual(store.gallery,gallery);
 assert.equal(media.readPhotoMedia(store).studioArt?.[slot],undefined);
});
test('public projection includes only approved active/upcoming background pixels, drops them on retry, no metadata',()=>{
 const store=media.readPhotoMedia({version:1,mode:'demo',studio:setting,studioArt:{[slot]:art(),[second]:art(),[extra]:art(),'custom-4':{...art(),filename:'secret'}}});
 assert.equal(store.studioArt?.['custom-4'],undefined);
 const view=media.publicPhotoMedia(store,undefined,0);
 assert.deepEqual(Object.keys(view.studioArt??{}),[slot]);
 const view2=media.publicPhotoMedia(store,undefined,30_000);
 assert.deepEqual(Object.keys(view2.studioArt??{}),[second,extra]);
 assert.ok(!JSON.stringify(view2).includes('filename'));
 const now=30_000,scene=safeOfficeScene({theme:'startup_office',connected:true,photoStudio:store.studio,photoMedia:view2,coworkers:[]},now);
 assert.deepEqual(scene.photoMedia?.studioArt,view2.studioArt);
 assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.photoMedia,undefined);
 assert.equal(idleOfflineScene(scene).photoMedia,undefined);
 assert.ok(!media.visibleStudioSetting(store,false)?.playlist?.some(x=>x.startsWith('custom-')));
});
test('strictly bounded portrait import is contained with matte bars, quantized stills contain no raw photo or URI',()=>{
 assert.deepEqual(studio.studioStillContain(300,600),[22,0,15,30]);
 assert.deepEqual(studio.studioStillContain(120,60),[0,0,60,30]);
 assert.equal(studio.studioStillContain(0,100),null);
 assert.equal(studio.studioStillContain(4097,1),null);
 const rgba=new Uint8ClampedArray(studio.STUDIO_PIXELS_W*studio.STUDIO_PIXELS_H*4);
 rgba.set([255,223,255,255]);
 const packed=studio.encodeStudioPixels(rgba);assert.ok(packed);
 assert.equal(packed.length,studio.STUDIO_PIXELS_BASE64);
 assert.deepEqual(Array.from(studio.decodeStudioPixels(packed!)!.slice(0,4)),[255,219,255,255]);
 assert.equal(studio.decodeStudioPixels('data:image/png;base64,abcd'),null);
});

test('two imported active frames and existing posters remain bounded; excess drops upcoming pixel art before current',async()=>{
 const {serializeBoundedCaptureState}=await import('../shared/live-output-state.ts');
 const raw={scene:{theme:'startup_office',connected:true,coworkers:Array.from({length:20},()=>({character:'ddochi',status:'Idle'})),
   photoStudio:{mode:'auto',playlist:[slot,second]},photoMedia:{mode:'demo',studioArt:{[slot]:art(),[second]:art()}},
   approvedMoviePosters:{owner:{approved:true,pixels:'A'.repeat(MOVIE_POSTER_PACKED_LENGTH-1)+'='},cinema:{approved:true,pixels:'A'.repeat(MOVIE_POSTER_PACKED_LENGTH-1)+'='}}}};
 const state=safeCaptureState(raw,0),serialized=serializeBoundedCaptureState(state,0);
 assert.ok(Buffer.byteLength(serialized)<=CAPTURE_STATE_MAX_BYTES);
 assert.deepEqual(JSON.parse(serialized).scene.photoMedia.studioArt,state.scene.photoMedia?.studioArt);
 // Exercise the existing cap with an intentionally oversized synthetic extra field.
 const padding='x'.repeat(CAPTURE_STATE_MAX_BYTES-Buffer.byteLength(serialized)+100);
 const crowded={...state,padding};
 const bounded=JSON.parse(serializeBoundedCaptureState(crowded,0));
 assert.deepEqual(Object.keys(bounded.scene.photoMedia.studioArt),[slot]);
 assert.ok(Buffer.byteLength(JSON.stringify(bounded))<=CAPTURE_STATE_MAX_BYTES);
 assert.deepEqual(bounded.scene.approvedMoviePosters,state.scene.approvedMoviePosters);
 assert.equal(bounded.padding,padding);
});
