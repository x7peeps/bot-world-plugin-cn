import {assert,test} from 'orca/testing';
import {CaptureVisualBuffer} from '../live-output/capture-visual-buffer.ts';
import {makeVisualRevision,safeVisualCommand,type CaptureVisualLayer,type CaptureVisualAck} from '../shared/live-visual-contract.ts';

const source='a'.repeat(24);
const base=makeVisualRevision('base',0),first=makeVisualRevision('apricot-windows',1),second=makeVisualRevision('turntable-lagoon',2);
const next=()=>new Promise<void>(resolve=>setImmediate(resolve));

test('visual preload is invisible until a separate exact revision commit and only one mounted surface is used',async()=>{
  const render:unknown[]=[],acks:CaptureVisualAck[]=[],load:unknown[]=[];
  const kit=new CaptureVisualBuffer(surface=>{render.push(surface);return true;},
    async ack=>{acks.push(ack);return true;},
    {load:async r=>{load.push(r.id);return {surface:r.id,box:[0,0,1,1]} as unknown as CaptureVisualLayer;},visiblePage:()=>true});
  kit.observe({source,active:base,candidate:first});await next();
  assert.deepEqual(acks.map(x=>x.stage),['ready']);assert.equal(render.length,0);
  kit.observe({source:'b'.repeat(24),active:first,candidate:null});await next();
  assert.equal(render.length,0,'stale source cannot take over');
  kit.observe({source,active:first,candidate:null});await next();
  assert.deepEqual(load,[first.id]);assert.deepEqual(render,[{surface:first.id,box:[0,0,1,1]}]);
  assert.deepEqual(acks.map(x=>x.stage),['ready','applied']);
  kit.observe({source,active:first,candidate:null});await next();
  assert.equal(acks.length,2,'304 cannot reapply successful receipt');assert.equal(render.length,1);
});

test('bad asset, hidden window and late decode never paint the candidate or clear the last good view',async()=>{
  let visible=true,finish:()=>void=()=>{};
  const render:unknown[]=[],acks:CaptureVisualAck[]=[];
  const kit=new CaptureVisualBuffer(layer=>{render.push(layer?.surface);return true;},async a=>{acks.push(a);return true;},{load:async r=>{
    if(r.id===second.id)throw Error('fixture integrity failure');
    if(r.revision>2)await new Promise<void>(ok=>{finish=ok;});
    return {surface:r.id,box:[0,0,1,1]} as unknown as CaptureVisualLayer;
  },visiblePage:()=>visible});
  kit.observe({source,active:base,candidate:first});await next();
  visible=false;kit.observe({source,active:first,candidate:null});await next();
  assert.equal(render.length,0);
  visible=true;kit.observe({source,active:first,candidate:null});await next();
  assert.deepEqual(render,[first.id]);
  kit.observe({source,active:first,candidate:second});await next();
  assert.deepEqual(render,[first.id]);assert.equal(acks.at(-1)?.stage,'failed');
  kit.observe({source,active:first,candidate:makeVisualRevision('base',3)});await next();
  kit.close();finish();await next();
  assert.deepEqual(render,[first.id]);
});

test('native handoff accepts no source URLs, implicit approvals or unrelated command fields',()=>{
  assert.deepEqual(safeVisualCommand({action:'propose',id:first.id,reviewed:true}),{action:'propose',id:first.id,reviewed:true});
  assert.equal(safeVisualCommand({action:'propose',id:first.id,reviewed:true,path:'/private'}),null);
  assert.equal(safeVisualCommand({action:'propose',id:'https://example.invalid/foo.png',reviewed:true}),null);
  assert.equal(safeVisualCommand({action:'prepare',id:first.id,reviewed:true}),null);
  assert.equal(safeVisualCommand({action:'commit',revision:1}),null);
  assert.equal(safeVisualCommand({action:'rollback',reviewed:false}),null);
  assert.equal(safeVisualCommand({action:'commit',revision:0,confirmed:true}),null);
  assert.deepEqual(safeVisualCommand({action:'commit',revision:1,confirmed:true}),{action:'commit',revision:1,confirmed:true});
});

test('a disconnected visual buffer cancels a pending candidate but may resume the same authenticated source',async()=>{
 const paints:unknown[]=[],acks:CaptureVisualAck[]=[];
 let complete:()=>void=()=>{},permit=false;
 const kit=new CaptureVisualBuffer(layer=>{paints.push(layer?.surface);return true;},async ack=>{acks.push(ack);return true;},{
   load:async r=>{
     if(!permit)await new Promise<void>(resolve=>{complete=resolve;});
     return {surface:r.id,box:[0,0,1,1]} as unknown as CaptureVisualLayer;
   },visiblePage:()=>true,
 });
 kit.observe({source,active:first,candidate:null});await next();
 kit.suspend();complete();await next();
 assert.deepEqual(paints,[]);assert.deepEqual(acks,[]);
 permit=true;
 kit.observe({source:'b'.repeat(24),active:first,candidate:null});await next();
 assert.deepEqual(paints,[]);
 kit.observe({source,active:first,candidate:null});await next();
 assert.deepEqual(paints,[first.id]);assert.deepEqual(acks.map(ack=>ack.stage),['applied']);
});
