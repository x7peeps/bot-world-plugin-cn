import {assert,test} from 'orca/testing';
import {placeDeliverablePin} from '../shared/deliverables-view.ts';
import {placeSpeechBubble,speechTail} from '../shared/speech-layout.ts';
import type {Rect} from '../shared/motion.ts';

test('a deliverable button is diagonal, leaves speech centred, and skips occupied controls',()=>{
  const view:Rect=[0,0,400,220],body:Rect=[160,110,55,62];
  const pin=placeDeliverablePin(body,view,[body]);
  assert.deepEqual(pin,[219,101,24,24]);
  const bubble=placeSpeechBubble(body,64,17,view,[pin!],[body]);
  assert.ok(bubble);
  assert.equal(bubble[0]+bubble[2]/2,187.5);
  assert.deepEqual(speechTail(body,bubble).slice(2),[187.5,110]);
  assert.equal(placeDeliverablePin(body,view,[[0,0,400,220]]),null);
  const edge=placeDeliverablePin([370,120,24,51],view,[]);
  assert.deepEqual(edge,[342,111,24,24]);
});
