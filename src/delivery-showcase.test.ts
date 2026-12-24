import {assert,test} from 'orca/testing';
import {DeliveryPreviewBridge} from './delivery-preview-bridge.ts';
import {safeShowcase} from '../shared/delivery-showcase.ts';

const start=12_000_000,pixels='ab'.repeat(192);
const settings={deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:18797/artifact-previews',showDeliveryShowcase:true};
const report={category:'analysis',title:'Quiet skies',lines:['First line.','Second line.','Last line.']};
const visible={kind:'report',title:report.title,lines:report.lines.slice(0,2)};
const row=(seq:number,extra:Record<string,unknown>={})=>({
 seq,eventId:'delivery-'+seq,botId:'member-a',at:start-7_000_000,kind:'report',scope:'public',reportApproved:true,report,...extra,
});
const image=(seq:number)=>row(seq,{kind:'image',previewApproved:true,pixels});
const batch=(cursor:number,events:unknown[])=>({source:'registered-deliverables-v1',runtimeId:'demo',epoch:'one',cursor,events});
const flush=()=>new Promise<void>(done=>setTimeout(done,0));
function fixture(){
 const state={now:start,raw:batch(1,[row(1)]) as unknown,connected:true,member:true,available:true,fetches:0,updates:0};
 const alarms=new Set<{fire:()=>void;due:number}>();
 const bridge=new DeliveryPreviewBridge(()=>{state.updates++;},
  ()=>state.connected?{runtimeId:'demo',member:id=>state.member&&id==='member-a',eligible:id=>state.available&&state.member&&id==='member-a'}:null,
  async(_url,opts)=>{
   state.fetches++;
   assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
   if(!state.raw)throw Error('disconnected');
   return new Response(JSON.stringify(state.raw),{headers:{'Content-Type':'application/json'}});
  },()=>state.now,(fire,delay)=>{
   const alarm={fire,due:state.now+delay};alarms.add(alarm);
   return ()=>{alarms.delete(alarm);};
  });
 async function next(){
  const alarm=[...alarms].sort((a,b)=>a.due-b.due)[0];
  assert.ok(alarm);alarms.delete(alarm);state.now=alarm.due;alarm.fire();await flush();
 }
 return {state,bridge,alarms,next};
}
test('showcase is off by default, explicitly bound to the approved route and cleared on consent loss',async()=>{
 const {bridge,state,alarms}=fixture();
 try{
  for(const config of [{},{...settings,showDeliveryShowcase:'true'},{...settings,deliveryPreviewBridgeEnabled:false},
   {...settings,showDeliveryPreviews:false},{...settings,deliveryPreviewBridgeUrl:'http://127.0.0.1:18798/artifact-previews'}]){
   bridge.configure(config);assert.equal(bridge.showcase,undefined);
  }
  assert.equal(state.fetches,0);
  bridge.configure(settings);bridge.read();await flush();assert.deepEqual(bridge.showcase,[visible]);
  bridge.configure({...settings,showBroadcastReports:false});bridge.read();await flush();
  assert.deepEqual(bridge.showcase,[]);
  bridge.configure({...settings,showDeliveryShowcase:false});assert.equal(bridge.showcase,undefined);
  assert.equal(alarms.size,0);
 }finally{bridge.dispose();}
});
test('first window backfills only approved items; a quiet ordinary office renews beyond 8s without popup replay',async()=>{
 const {bridge,state,next,alarms}=fixture();
 try{
  state.raw=batch(14,[row(1),image(2),row(3),image(4),row(5,{scope:'type'}),row(6,{scope:'private'}),
    row(7,{botId:'unknown'}),row(8,{reportApproved:'true'}),row(9,{report:{...report,title:'https://invalid.example'}}),
    row(10,{kind:'image',pixels,previewApproved:false}),row(11,{at:start+1_000_000}),
    row(12,{revoked:true}),row(13,{expiresAt:start}),row(14,{report:{...report,title:'member-a'}})]);
  bridge.configure(settings);bridge.read();await flush();
  const expected=[{kind:'image',pixels},visible,{kind:'image',pixels}];
  assert.deepEqual(bridge.showcase,expected);
  assert.doesNotMatch(JSON.stringify(bridge.showcase),/member-a|delivery-|runtimeId|botId|category|Last line|eventId/);
  const notices=state.updates;
  for(let i=0;i<3;i++){await next();assert.equal(bridge.read(false),null);assert.deepEqual(bridge.showcase,expected);}
  assert.equal(state.now,start+9000);assert.equal(state.updates,notices);
  state.raw=batch(15,[row(15,{at:state.now})]);await next();
  assert.deepEqual(bridge.showcase,[visible]);assert.equal(bridge.read(false),null);
  state.raw=batch(15,[row(15,{reportApproved:false})]);await next();
  assert.deepEqual(bridge.showcase,[]);
  state.raw=batch(15,[]);await next();assert.deepEqual(bridge.showcase,[]);
  state.raw=batch(16,[image(16),row(15)]);bridge.configure({...settings,deliveryShowcaseCount:1});
  bridge.read();await flush();assert.deepEqual(bridge.showcase,[{kind:'image',pixels}]);
  state.member=false;assert.deepEqual(bridge.showcase,[]);
 }finally{bridge.dispose();assert.equal(alarms.size,0);}
});
test('invalid source, expiry and stale lease clear on time; reconnect establishes a new popup watermark',async()=>{
 const {bridge,state,next}=fixture();
 try{
  state.raw=batch(1,[row(1,{expiresAt:start+1500})]);
  bridge.configure(settings);bridge.read();await flush();assert.deepEqual(bridge.showcase,[visible]);
  await next();assert.equal(state.now,start+1500);assert.deepEqual(bridge.showcase,[]);
  state.raw=batch(2,[image(2)]);await next();assert.equal(bridge.showcase?.length,1);
  state.raw=null;await next();assert.deepEqual(bridge.showcase,[]);
  state.raw=batch(3,[row(3,{scope:'type',at:state.now}),image(2)]);await next();
  assert.equal(bridge.read(false),null);assert.deepEqual(bridge.showcase,[{kind:'image',pixels}]);
  state.raw={...batch(3,[row(3)]),runtimeId:'wrong'};await next();assert.deepEqual(bridge.showcase,[]);
  state.raw=batch(4,[row(4)]);await next();assert.equal(bridge.showcase?.length,1);
  state.now+=6000;assert.deepEqual(bridge.showcase,[]);
  state.connected=false;assert.deepEqual(bridge.showcase,[]);
 }finally{bridge.dispose();}
});
test('withdrawal with an unchanged cursor also invalidates the short-lived legacy popup',async()=>{
 const {bridge,state}=fixture();
 try{
  bridge.configure({...settings,showDeliveryShowcase:false});bridge.read();await flush();
  state.now+=3000;state.raw=batch(2,[{...image(2),at:state.now}]);bridge.read();await flush();
  assert.equal(bridge.read(false)?.pixels,pixels);
  state.now+=3000;state.raw=batch(2,[]);bridge.read();await flush();assert.equal(bridge.read(false),null);
 }finally{bridge.dispose();}
});
test('public showcase decoder excludes raw registry envelopes, internal identifiers and non-approved fields',()=>{
 for(const bad of [row(1),{...visible,botId:'private'},{kind:'image',pixels:'bad'},
  {...visible,title:'bot-12'}, {...visible,title:'private chat'}, {...visible,lines:['/private/data']},
  {...visible,lines:report.lines},{kind:'image',pixels,url:'https://invalid.example'}]){
  assert.equal(safeShowcase([bad]),undefined);
 }
 assert.equal(safeShowcase(Array(6).fill(visible)),undefined);
 assert.deepEqual(safeShowcase([visible,{kind:'image',pixels}]),[visible,{kind:'image',pixels}]);
});

test('an approved board entry survives an unavailable author, but not removal from the runtime',async()=>{
 const {bridge,state,next}=fixture();
 try{
  state.available=false;
  bridge.configure(settings);bridge.read();await flush();
  assert.deepEqual(bridge.showcase,[visible]);
  state.available=true;await next();state.available=false;await next();
  assert.deepEqual(bridge.showcase,[visible]);
  state.member=false;assert.deepEqual(bridge.showcase,[]);
 }finally{bridge.dispose();}
});
