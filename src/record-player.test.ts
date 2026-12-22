import assert from 'node:assert/strict';
import test from 'node:test';
import {recordText} from '../shared/record-player.ts';

test('record label bounds normalize only safe text, not markup, credentials or any source path',()=>{
  assert.equal(recordText('  Autumn    Light ',40),'Autumn Light');
  for(const value of ['https://example.test','file:///private/sound.mp3','/Users/sample/track.mp3','<script>','a@example.test','词'.repeat(41),'词‮词']){
    assert.equal(recordText(value,40),'');
  }
});
test('turntable interaction is only a lightweight visual gesture, with no playback side effects',async()=>{
  const {recordGesture}=await import('../shared/record-player.ts');
  assert.equal(recordGesture(undefined,false),null);
  assert.equal(recordGesture({phase:'outbound',kind:'records',progress:.3,time:2},false),null);
  assert.equal(recordGesture({phase:'action',kind:'tea',progress:.3,time:2},false),null);
  const gesture=recordGesture({phase:'action',kind:'records',progress:.3,time:2},false);
  assert.ok(gesture&&gesture.press>0);
  assert.deepEqual(Object.keys(gesture).sort(),['press','turn']);
  assert.deepEqual(recordGesture({phase:'action',kind:'records',progress:.3,time:2},true),{press:.4,turn:0});
});
