import {assert,test} from 'orca/testing';
import {broadcastReportDuration,placeBroadcastReport,readBroadcastReport} from '../shared/broadcast-report.ts';
import {decodePreviewBatch,DeliveryPreviewQueue} from './delivery-preview-bridge.ts';
import {readPreviewVisual} from '../shared/delivery-preview.ts';
import {createEmptySnapshot,type BotState} from './types.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
import {idleOfflineScene,safeCaptureState} from '../shared/live-output-state.ts';
const now=700_000;
const raw={category:'news',title:'办公室速报',lines:['新版办公室地图已经完成。','直播操作说明同步更新。']};
const event=(seq:number,over:Record<string,unknown>={})=>({seq,eventId:'note-'+seq,botId:'registered-agent',at:now,kind:'report',scope:'public',reportApproved:true,report:raw,...over});
const batch=(cursor:number,events:unknown[])=>({source:'registered-deliverables-v1',runtimeId:'report-runtime',epoch:'first',cursor,events});
const read=(cursor:number,events:unknown[],show=true)=>decodePreviewBatch(batch(cursor,events),'report-runtime',show)!;

test('report approval and all safe summary fields are required; no partially sanitized secrets or unknown kind',()=>{
 const result=read(1,[event(1)]).events[0].report!;
 assert.deepEqual(result,raw);
 for(const extra of [{reportApproved:false},{reportApproved:'true'},{scope:'private'},{scope:'type'},{kind:'text'},
  {report:{...raw,title:'访问 https://example.invalid'}},{report:{...raw,lines:['本地 C:\\Users\\Private']}},
  {report:{...raw,lines:['文字\n换行']}},{report:{...raw,lines:['联系 @private']}},
  {report:{...raw,lines:['个人信息不可展示']}},{report:{...raw,category:'anything'}},
  {report:{...raw,title:'x'.repeat(37)}},{report:{...raw,lines:['a','b','c','d']}}]){
   assert.equal(read(1,[event(1,extra)]).events[0].report,undefined);
 }
 assert.equal(read(1,[event(1)],false).events[0].report,undefined);
 assert.equal(readBroadcastReport({...raw,lines:['好的。'],untrusted:'DO_NOT_PROJECT'})?.title,raw.title);
 assert.equal(broadcastReportDuration(readBroadcastReport({category:'report',title:'成稿',lines:['完成。']})!),8000);
 assert.equal(broadcastReportDuration(readBroadcastReport({category:'report',title:'x'.repeat(30),lines:Array(3).fill('字'.repeat(44))})!),15000);
});

test('one queue uses first watermark, limited presentation time, skip on loss and no private summary or raw event ID in capture',()=>{
 const q=new DeliveryPreviewQueue(),allow=()=>true;
 q.consume(read(1,[event(1)]),now,allow);assert.equal(q.read(now,allow),null);
 q.consume(read(3,[event(2),event(3,{botId:'other',scope:'private'})]),now+1,allow);
 const first=q.read(now+1,allow)!;
 assert.deepEqual(first.report,raw);assert.equal(first.until-first.startsAt,broadcastReportDuration(readBroadcastReport(raw)!));
 assert.equal(readPreviewVisual({...first,until:first.until+1},now+1),null);
 const world=createEmptySnapshot();world.runtime.connected=true;world.botOrder=['registered-agent'];
 world.bots['registered-agent']={id:'registered-agent',name:'EXTERNAL PRIVATE NAME',status:{kind:'Idle'}} as BotState;
 const scene=projectOfficeForLive(world,{theme:'startup_office',atmosphere:'night',weather:'clear',appearances:{},deliveryPreview:first},undefined,now+1);
 assert.deepEqual(scene.deliveryPreview?.report,raw);
 assert.ok(!JSON.stringify(scene).match(/EXTERNAL PRIVATE NAME|note-2|registered-agent/));
 assert.equal(safeCaptureState({scene,feed:'retrying'},now+1).scene.deliveryPreview,undefined);
 assert.equal(safeCaptureState({scene,feed:'connected',rehearsal:true},now+1,true).scene.deliveryPreview,undefined);
 assert.equal(idleOfflineScene(scene).deliveryPreview,undefined);
 assert.equal(q.read(first.until,allow)?.report,undefined);
 q.reset();q.consume(read(3,[event(3)]),now+1000,allow);assert.equal(q.read(now+1000,allow),null);
});

test('expanded panel stays below header, off HUD and obstacles, with at most forty percent width',()=>{
 const v=[0,0,1280,720] as const,closed=[0,40,450,580] as const,body=[790,220,200,110] as const;
 const box=placeBroadcastReport(v,3,[closed,body]);
 assert.ok(box&&box[2]<=1280*.4&&box[1]>=44&&box[1]+box[3]<=628);
 assert.ok(box&&(box[0]+box[2]<=body[0]||box[0]>=body[0]+body[2]||box[1]+box[3]<=body[1]||box[1]>=body[1]+body[3]));
 assert.equal(placeBroadcastReport(v,3,[[0,0,1280,720]]),null);
 assert.equal(placeBroadcastReport([0,0,320,300],1,[]),null);
});
