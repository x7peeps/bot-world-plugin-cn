import {test,assert} from 'orca/testing';
import {DeliveryPreviewQueue,decodePreviewBatch} from './delivery-preview-bridge.ts';
import {readArtifactThumbnail,readPreviewVisual,deliveryPreviewEffect,placeDeliveryCards,DELIVERY_CARD_GROUP_MS} from '../shared/delivery-preview.ts';
import {createEmptySnapshot,type BotState} from './types.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';

const now=50000,thumbnail={codec:'rgb565-v1',width:2,height:2,data:'AAAA+AD4HwA='};
const item=(seq:number,more:Record<string,unknown>={})=>({seq,at:now,eventId:'artifact-'+seq,botId:'bot-a',kind:'image',scope:'public',batchId:'approved-batch',ordinal:seq,batchCount:7,thumbnailApproved:true,thumbnail,...more});
const packet=(cursor:number,events:unknown[],source='registered-deliverables-v2')=>({source,runtimeId:'runtime-abc',epoch:'epoch-a',cursor,events});
const decoded=(n:number,events:unknown[])=>decodePreviewBatch(packet(n,events),'runtime-abc')!;
const all=()=>true;
test('only exact approved bounded raw RGB565 raster is accepted, without files/metadata/URLs',()=>{
 assert.deepEqual(readArtifactThumbnail(thumbnail),thumbnail);
 for(const v of [{...thumbnail,width:0},{...thumbnail,width:257},{...thumbnail,data:thumbnail.data+'='},{...thumbnail,path:'/private'},{...thumbnail,data:'https://invalid.test/'},{...thumbnail,codec:'png'}])assert.equal(readArtifactThumbnail(v),null);
 const b=decoded(3,[item(1),item(2,{thumbnailApproved:false}),item(3,{scope:'type',filename:'private.doc'})]);
 assert.deepEqual(b.events[0].thumbnail,thumbnail);assert.equal(b.events[1].thumbnail,undefined);assert.equal(b.events[2].thumbnail,undefined);
 assert.ok(!JSON.stringify(b).includes('private.doc'));
 assert.equal(decodePreviewBatch(packet(1,[item(1)],'registered-deliverables-v1'),'runtime-abc')!.events[0].thumbnail,undefined);
});
test('complete actual batch rotates in sequence (up to four, then actual remaining), no replay or fictitious count',()=>{
 const q=new DeliveryPreviewQueue();q.consume(decoded(0,[]),now,all);
 const rows=Array.from({length:7},(_,i)=>item(i+1,{kind:i===3?'video':i===5?'file':'image'}));
 q.consume(decoded(7,rows),now,all);
 const first=q.read(now,all)!;
 assert.equal(first.cards?.length,4);assert.deepEqual(first.cards?.map(c=>c.kind),['image','image','image','video']);
 assert.equal(first.remaining,3);assert.equal(first.until,now+DELIVERY_CARD_GROUP_MS);
 assert.ok(deliveryPreviewEffect(first,now+2000,false)!.rise>0);
 assert.equal(deliveryPreviewEffect(first,now+2000,true)?.rise,0);
 const second=q.read(first.until,all)!;assert.equal(second.cards?.length,3);assert.equal(second.remaining,0);
 assert.deepEqual(second.cards?.map(c=>c.kind),['image','file','image']);assert.equal(second.cards?.[1].thumbnail,undefined);
 assert.equal(q.read(second.until,all),null);
 q.consume(decoded(7,rows),second.until,all);assert.equal(q.read(second.until,all),null);
});
test('first watermarks, duplicate ordinal, withdrawal, expired and private group never project',()=>{
 const q=new DeliveryPreviewQueue();q.consume(decoded(1,[item(1)]),now,all);assert.equal(q.read(now,all),null);
 assert.equal(decodePreviewBatch(packet(3,[item(2),item(3,{ordinal:2})]),'runtime-abc'),null);
 q.consume(decoded(3,[item(1),item(2),item(3)]),now,all);
 assert.equal(q.read(now,all)?.cards?.length,2);
 q.reconcile(decoded(3,[item(2)]));assert.equal(q.read(now,all),null);
 q.reset();q.consume(decoded(0,[]),now,all);q.consume(decoded(2,[item(1,{scope:'private'}),item(2,{expiresAt:now+100})]),now,all);
 assert.equal(q.read(now,all)?.publicCue,false);
});
test('cards survive anonymous capture sanitizing and clear on retry; invalid raster degrades to icon',()=>{
 const v=readPreviewVisual({kind:'image',startsAt:now,until:now+DELIVERY_CARD_GROUP_MS,cards:[{kind:'image',thumbnail},{kind:'video',thumbnail:{...thumbnail,data:'bad'}}],remaining:1},now)!;
 assert.equal(v.cards?.length,2);assert.equal(v.cards?.[1].thumbnail,undefined);
 const w=createEmptySnapshot();w.runtime.connected=true;w.botOrder=['bot-a'];w.bots['bot-a']={id:'bot-a',name:'test',status:{kind:'Idle'}} as BotState;
 const scene=projectOfficeForLive(w,{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},deliveryPreview:{...v,botId:'bot-a',publicCue:true}},undefined,now);
 assert.equal(scene.deliveryPreview?.cards?.length,2);assert.ok(!JSON.stringify(scene.deliveryPreview).includes('bot-a'));
 assert.equal(safeCaptureState({feed:'connected',scene},now).scene.deliveryPreview?.cards?.length,2);
 assert.equal(safeCaptureState({feed:'retrying',scene},now).scene.deliveryPreview,undefined);
 assert.equal(readPreviewVisual({...v,remaining:99},now),null);
});
test('placement is bounded and up to four complete distinct boxes, with no collision',()=>{
 const boxes=placeDeliveryCards([200,150,24,30],[0,0,400,300],[],1,0,4)!;
 assert.equal(boxes.length,4);
 for(const [x,y,w,h] of boxes)assert.ok(x>=0&&y>=0&&x+w<=400&&y+h<=150);
 assert.equal(placeDeliveryCards([200,150,24,30],[0,0,400,300],[[0,0,400,149]],1,0,4),null);
});

test('new image cues coexist with the already configured showcase; stable v2 group ordinal cannot replay with a new event id',()=>{
 const q=new DeliveryPreviewQueue();q.consume(decoded(0,[]),now,all);
 q.consume(decoded(1,[item(1)]),now,all);
 assert.equal(q.read(now,all)?.cards?.length,1);
 assert.equal(q.read(now+DELIVERY_CARD_GROUP_MS,all),null);
 q.consume(decoded(2,[item(2,{ordinal:1,at:now+DELIVERY_CARD_GROUP_MS})]),now+DELIVERY_CARD_GROUP_MS,all);
 assert.equal(q.read(now+DELIVERY_CARD_GROUP_MS,all),null);
});
