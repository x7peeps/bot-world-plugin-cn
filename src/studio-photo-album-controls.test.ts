import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readPhotoMedia,readPhotoMediaCommand,applyPhotoMedia} from '../shared/photo-media.ts';
test('existing manual and automatic scenic backgrounds remain available and album mode is closed',()=>{
 const s=readPhotoMedia({version:1,mode:'custom',gallery:null,products:[],album:{mode:'auto'}});
 const pause=readPhotoMediaCommand({op:'albumMode',mode:'paused'});assert.ok(pause);
 const next=applyPhotoMedia(s,pause);
 assert.deepEqual(next.album,{mode:'paused'});
 assert.equal(next.mode,'custom');
 const manual=readPhotoMediaCommand({op:'studio',setting:{mode:'fixed',scene:'garden'}})!;
 assert.deepEqual(applyPhotoMedia(next,manual).album,{mode:'manual'});
 assert.deepEqual(applyPhotoMedia(applyPhotoMedia(next,manual),{op:'albumMode',mode:'auto'}).album,{mode:'auto'});
 for(const raw of [{op:'albumMode',mode:'paused',pin:{album:'b'.repeat(32),id:'a'.repeat(64)}},{op:'albumMode',mode:'unknown'},{op:'albumMode',path:'/unapproved'}]){
  assert.equal(readPhotoMediaCommand(raw),null);
 }
 const restored=readPhotoMedia({...next,album:{mode:'paused',pin:{album:'a'.repeat(32),id:'b'.repeat(64)}}});
 assert.deepEqual(restored.album?.pin,{album:'a'.repeat(32),id:'b'.repeat(64)});
 assert.equal(readPhotoMedia({...next,album:{mode:'paused',pin:{album:'wrong',id:'bad'}}}).album,undefined);
});
