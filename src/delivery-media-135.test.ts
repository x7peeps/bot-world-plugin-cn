import {test,assert} from 'orca/testing';
import {createHash} from 'node:crypto';
import {ARTIFACT_MEDIA_PART,type ArtifactMediaRef} from '../shared/delivery-media.ts';
import {decodePreviewBatch,DeliveryPreviewQueue} from './delivery-preview-bridge.ts';
import {readPreviewVisual,DELIVERY_PREVIEW_MS} from '../shared/delivery-preview.ts';
import {safeCaptureState,serializeBoundedCaptureState,CAPTURE_STATE_MAX_BYTES} from '../shared/live-output-state.ts';
import {projectOfficeForLive} from '../shared/live-office-model.ts';
import {createEmptySnapshot,type BotState} from './types.ts';

const at=1800000000000,bot='11111111-1111-4111-8111-111111111111',runtime='fixture-runtime',epoch='approved-generation-a';
const raw=(bytes:number)=>new Uint8Array(bytes);
const digest=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
const media=(n:number,kind:'image'|'video'|'file'='image',frames=25):ArtifactMediaRef=>{
 const video=kind==='video',bytes=video?160*90*2*frames:320*180*2;
 return {id:n.toString(16).padStart(32,'0'),codec:video?'rgb565-le-frames-v1':'rgb565-le-v1',w:video?160:320,h:video?90:180,frameCount:video?frames:1,fps:video?5:0,durationMs:video?frames*200:0,bytes,sha256:digest(raw(bytes))};
};
const event=(seq:number,kind:'image'|'video'|'file'='image',more:Record<string,unknown>={})=>({seq,eventId:'fixture-event-'+seq,botId:bot,at,kind,scope:'public',mediaApproved:true,expiresAt:at+300_000,media:media(seq,kind),...more});
const packet=(cursor:number,events:unknown[],more:Record<string,unknown>={})=>({source:'approved-deliverables-v3',runtimeId:runtime,epoch,cursor,events,...more});
const parsed=(cursor:number,events:unknown[])=>decodePreviewBatch(packet(cursor,events),runtime)!;
const eligible=(id:string)=>id===bot;
test('unique v3 contract accepts real bounded inert media metadata for image, silent video, and document cover only when explicitly approved',()=>{
 const accepted=parsed(3,[event(1),event(2,'video'),event(3,'file')]);
 assert.ok(accepted);assert.deepEqual(accepted.events.map(e=>e.media),[media(1),media(2,'video'),media(3,'file')]);
 for(const patch of [
  {mediaApproved:false},{scope:'type'},{scope:'private'},{expiresAt:undefined},{media:{...media(1),url:'https://example.invalid/'}},
  {media:{...media(1),w:4096}},{media:{...media(1),sha256:'bad'}},{media:{...media(1),bytes:4}},{media:{...media(1),frameCount:2}},
  {media:{...media(1),id:'../../path'}},{media:{...media(1),codec:'PNG'}},
 ])assert.equal(parsed(1,[event(1,'image',patch)]).events[0].media,undefined);
 assert.equal(parsed(1,[event(1,'video',{media:media(1,'video',26)})]).events[0].media,undefined);
 assert.equal(decodePreviewBatch(packet(1,[event(1)],{runtimeId:'wrong'}),runtime),null);
 assert.equal(decodePreviewBatch(packet(25,Array.from({length:25},(_,i)=>event(i+1))),runtime),null);
 assert.equal(parsed(2,[event(1),event(2,'file',{revoked:true})]).events.length,1);
});
test('fresh v3 groups wait for approved bytes, one animation per group, real order and remaining count, then a fresh five-second visible window',()=>{
 const q=new DeliveryPreviewQueue();q.consume(parsed(0,[]),at,eligible);
 const rows=[event(1,'image'),event(2,'video'),event(3,'file'),event(4,'video'),event(5,'image')].map((e,i)=>({...e,batchId:'batch-a',ordinal:i+1,batchCount:5}));
 q.consume(parsed(5,rows),at,eligible);
 assert.equal(q.read(at,eligible),null,'no countdown before safe media is fetched');
 const pending=q.mediaPending()!;assert.deepEqual(pending.refs.map(m=>m.id),rows.slice(0,3).map(e=>e.media.id));
 const now=at+1200,first=q.completeMedia(pending,new Set(pending.refs.map(m=>m.id)),now,eligible)!;
 assert.equal(first.startsAt,now);assert.equal(first.format,'media-v3');assert.deepEqual(first.cards?.map(c=>c.kind),['image','video','file']);assert.equal(first.remaining,2);
 assert.ok(first.until-first.startsAt>=DELIVERY_PREVIEW_MS);
 assert.equal(readPreviewVisual(first,now)?.cards?.[2].media?.id,rows[2].media.id);
 const snap=createEmptySnapshot();snap.runtime.connected=true;snap.botOrder=[bot];snap.bots[bot]={id:bot,name:'合成角色',status:{kind:'Idle'}} as BotState;
 const scene=projectOfficeForLive(snap,{theme:'startup_office',atmosphere:'day',weather:'clear',appearances:{},deliveryPreview:first},undefined,now);
 const wire=serializeBoundedCaptureState(safeCaptureState({scene,feed:'connected'},now),now);
 assert.ok(new TextEncoder().encode(wire).length<CAPTURE_STATE_MAX_BYTES);
 assert.doesNotMatch(wire,new RegExp(bot+'|fixture-event|approved-generation|data:|path:'));
 assert.equal(q.read(first.until,eligible),null);
 const second=q.mediaPending()!;assert.deepEqual(second.refs.map(m=>m.id),rows.slice(3).map(e=>e.media.id));
 const next=q.completeMedia(second,new Set(second.refs.map(m=>m.id)),first.until+1200,eligible)!;
 assert.deepEqual(next.cards?.map(c=>c.kind),['video','image']);assert.equal(next.remaining,0);
 assert.equal(q.read(next.until,eligible),null);
 q.consume(parsed(5,rows),next.until,eligible);assert.equal(q.mediaPending(),null);assert.equal(q.read(next.until,eligible),null);
});
test('same cursor revocation invalidates outstanding fetch, stale completion never reappears; first window/restart never replay',()=>{
 const q=new DeliveryPreviewQueue();q.consume(parsed(1,[event(1)]),at,eligible);assert.equal(q.mediaPending(),null);
 q.consume(parsed(2,[event(1),event(2)]),at+5,eligible);const pending=q.mediaPending()!;
 q.reconcile(parsed(2,[event(1)]));assert.equal(q.mediaPending(),null);
 assert.equal(q.completeMedia(pending,new Set([media(2).id]),at+9,eligible),null);
 q.consume(parsed(3,[event(1),event(3)]),at+20,eligible);
 const current=q.mediaPending()!;const fallback=q.completeMedia(current,new Set(),at+30,eligible)!;
 assert.equal(fallback.cards?.[0].media,undefined,'invalid or missing bytes become a truthful type card, not invented media');
 q.reset();q.consume(parsed(3,[event(3)]),at+40,eligible);assert.equal(q.mediaPending(),null);assert.equal(q.read(at+40,eligible),null);
});

test('real loopback registry fetches only exact current approved media body and exposes bounded parts, then revocation clears it',async()=>{
 const {createServer}=await import('node:http');
 const {DeliveryPreviewBridge}=await import('./delivery-preview-bridge.ts');
 let now=at,cursor=0,events:unknown[]=[],mediaHits:string[]=[],allowed=true;
 const server=createServer((req,res)=>{
  if(req.url==='/artifact-previews'){
   const body=JSON.stringify(packet(cursor,events));res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)});res.end(body);return;
  }
  if(req.url==='/artifact-media/'+media(2,'video').id&&allowed){
   mediaHits.push('approved-video');
   const bytes=raw(media(2,'video').bytes);res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);return;
  }
  if(req.url?.startsWith('/artifact-media/'))mediaHits.push('unexpected');res.writeHead(404);res.end();
 });
 await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok));
 const address=server.address() as {port:number};let changes=0;
 const bridge=new DeliveryPreviewBridge(()=>changes++,()=>({runtimeId:runtime,eligible}),undefined,()=>now,()=>()=>{});
 const wait=async(fn:()=>boolean)=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,10));assert.ok(fn());};
 try{
  bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:'+address.port+'/artifact-previews'});
  bridge.read();await new Promise(r=>setTimeout(r,80));
  assert.deepEqual(mediaHits,[]);
  now+=3000;cursor=2;events=[event(1,'image',{botId:'not-member'}),event(2,'video')];bridge.read();
  await wait(()=>!!bridge.read(false)?.cards?.[0]?.media);
  const current=bridge.read(false)!;assert.equal(current.startsAt,now);assert.deepEqual(mediaHits,['approved-video']);
  assert.equal(bridge.mediaBytes(media(2,'video').id)?.bytes.length,720000);
  assert.equal(bridge.mediaBytes(media(1).id),null);
  const part=bridge.mediaPart({id:media(2,'video').id,part:0})!;
  assert.equal(part.data.length,196608);
  assert.ok(Buffer.byteLength(JSON.stringify(part))+1024<220*1024);assert.equal(part.part,0);
  assert.equal(bridge.mediaPart({id:media(2,'video').id,part:100}),null);
  assert.doesNotMatch(JSON.stringify(current),/AAAA{20}|not-member|artifact-media\//);
  allowed=false;events=[];now+=3000;bridge.read();
  await wait(()=>bridge.read(false)===null);assert.equal(bridge.mediaBytes(media(2,'video').id),null);
  assert.ok(changes>=2);
 }finally{bridge.dispose();server.closeAllConnections();server.close();}
});

test('withdrawal during an in-flight exact media response cannot resurrect a cue; hash mismatch safely produces a type icon',async()=>{
 const {DeliveryPreviewBridge}=await import('./delivery-preview-bridge.ts');
 let now=at,cursor=0,events:unknown[]=[],resolveMedia:((r:Response)=>void)|null=null,delayed=true;
 const json=()=>new Response(JSON.stringify(packet(cursor,events)),{headers:{'Content-Type':'application/json'}});
 const fetcher=async(url:string)=>{
  if(url.endsWith('/artifact-previews'))return json();
  if(delayed)return await new Promise<Response>(resolve=>resolveMedia=resolve);
  const mismatched=raw(media(3).bytes);mismatched[0]=1;
  return new Response(mismatched,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(mismatched.length)}});
 };
 const bridge=new DeliveryPreviewBridge(()=>{},()=>({runtimeId:runtime,eligible}),fetcher,()=>now,()=>()=>{});
 const tick=async()=>{await new Promise<void>(r=>setImmediate(r));await new Promise<void>(r=>setImmediate(r));};
 try{
  bridge.configure({deliveryPreviewBridgeEnabled:true,deliveryPreviewBridgeUrl:'http://127.0.0.1:23456/artifact-previews'});
  bridge.read();await tick();
  now+=3000;cursor=2;events=[event(2,'video')];bridge.read();await tick();assert.ok(resolveMedia);
  assert.equal(bridge.read(false),null,'no provisional card clock');
  now+=3000;events=[];bridge.read();await tick();
  const bytes=raw(media(2,'video').bytes);
  resolveMedia!(new Response(bytes,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(bytes.length)}}));
  await tick();assert.equal(bridge.read(false),null);assert.equal(bridge.mediaBytes(media(2,'video').id),null);
  delayed=false;now+=3000;cursor=3;events=[event(3,'image')];bridge.read();await tick();await tick();
  assert.equal(bridge.read(false)?.cards?.[0].kind,'image');assert.equal(bridge.read(false)?.cards?.[0].media,undefined);assert.equal(bridge.mediaBytes(media(3).id),null);
 }finally{bridge.dispose();}
});

test('actual capture media route requires existing capability, current approved anonymous cue, exact inert bytes and expiry',async()=>{
 const {LiveOutputServer}=await import('./live-output-server.ts'),{fileURLToPath}=await import('node:url'),{randomBytes}=await import('node:crypto');
 const root=fileURLToPath(new URL('../',import.meta.url)),ref=media(2,'video'),bytes=raw(ref.bytes);
 let now=at,key=randomBytes(24).toString('hex'),available=true,integrity=true;
 const original={theme:'startup_office',connected:true,coworkers:[{status:'Idle'}],
  deliveryPreview:{slot:0,kind:'video',startsAt:at,until:at+8000,format:'media-v3',cards:[{kind:'video',media:ref}],remaining:0}};
 let rawScene:unknown={scene:original,feed:'connected'};
 const keyStore={async loadOrCreate(){return key;},async rememberRunning(){return true;},async rememberStopped(){return true;},
  async readResume(){return null;},async rotate(){return key=randomBytes(24).toString('hex');}};
 const s=new LiveOutputServer(root,()=>rawScene,{port:0,clock:()=>now,keyStore,readArtifactMedia:(id:string)=>available&&id===ref.id?{ref,bytes:integrity?bytes:new Uint8Array(1)}:null});
 try{
  const info=await s.start();assert.equal(info.phase,'ready');
  const base=new URL(info.url!).origin,h={Authorization:'Bearer '+key},path='/capture-artifact-media/'+ref.id;
  const state=await(await fetch(base+'/capture-state',{headers:h})).json();
  assert.deepEqual(state.scene.deliveryPreview.cards[0].media,ref);
  assert.equal((await fetch(base+path)).status,401);
  assert.equal((await fetch(base+path,{headers:{...h,Origin:'https://example.invalid'}})).status,403);
  assert.equal((await fetch(base+path,{method:'POST',headers:h})).status,405);
  assert.equal((await fetch(base+'/capture-artifact-media/'+'f'.repeat(32),{headers:h})).status,404);
  const response=await fetch(base+path,{headers:h});assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'application/octet-stream');assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('content-length'),String(ref.bytes));
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes);
  integrity=false;assert.equal((await fetch(base+path,{headers:h})).status,404);integrity=true;
  available=false;assert.equal((await fetch(base+path,{headers:h})).status,404);available=true;
  rawScene={scene:{...original,deliveryPreview:undefined},feed:'connected'};assert.equal((await fetch(base+path,{headers:h})).status,404);
  rawScene={scene:original,feed:'retrying'};assert.equal((await fetch(base+path,{headers:h})).status,404);
  rawScene={scene:original,feed:'connected'};now=at+8000;assert.equal((await fetch(base+path,{headers:h})).status,404);
  now=at;assert.equal((await s.stop()).phase,'stopped');assert.equal((await fetch(base+path,{headers:h})).status,410);
  assert.ok(!JSON.stringify(s.diagnostics()).includes(ref.id)&&!JSON.stringify(s.diagnostics()).includes(key));
 }finally{s.dispose();}
});

test('browser media client assembles only exact bounded private parts, verifies content, and discards late bytes at revocation',async()=>{
 const {ArtifactMediaClient,readPrivateArtifactMedia}=await import('../shared/artifact-media-client.ts');
 const ref=media(2,'video'),bytes=raw(ref.bytes),partSize=ARTIFACT_MEDIA_PART;
 let now=at,n=0;
 const request=async(id:string,part:number)=>{
  assert.equal(id,ref.id);n++;
  return {id,sha256:ref.sha256,part,parts:Math.ceil(ref.bytes/partSize),data:Buffer.from(bytes.subarray(part*partSize,(part+1)*partSize)).toString('base64')};
 };
 assert.deepEqual(await readPrivateArtifactMedia(ref,request,new AbortController().signal),bytes);assert.equal(n,5);
 assert.equal(await readPrivateArtifactMedia(ref,async(id,part)=>({...await request(id,part),part:99}),new AbortController().signal),null);
 const cue={kind:'video' as const,startsAt:at,until:at+8000,format:'media-v3' as const,cards:[{kind:'video' as const,media:ref}],remaining:0};
 let complete=0,release:((v:Uint8Array)=>void)|null=null;
 const client=new ArtifactMediaClient(async()=>await new Promise<Uint8Array>(resolve=>release=resolve),()=>complete++,()=>now);
 assert.equal(client.observe(cue),false);assert.ok(release);
 client.observe(null);release!(bytes);await new Promise(r=>setImmediate(r));assert.equal(client.bytesFor(ref),null);assert.equal(complete,0);
 const ready=new ArtifactMediaClient(async()=>bytes,()=>complete++,()=>now);
 assert.equal(ready.observe(cue),false);
 for(let i=0;i<30&&!ready.observe(cue);i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(ready.observe(cue),true);assert.deepEqual(ready.bytesFor(ref)?.bytes,bytes);
 now=at+8000;assert.equal(ready.bytesFor(ref),null);assert.equal(ready.observe(cue),false);ready.clear();
});

test('frame selection is real 5fps ordered inert source frames, with static reduced-motion fallback and no playback beyond the source',async()=>{
 const {artifactFrameIndex}=await import('../shared/delivery-media.ts');
 const ref=media(2,'video',3);
 assert.deepEqual([0,199,200,399,400,599,600,9999].map(n=>artifactFrameIndex(ref,n)),[0,0,1,1,2,2,2,2]);
 assert.equal(artifactFrameIndex(ref,9999,true),0);
});

test('five-second display starts at actual successful paint, not approval, download or occluded placement; it never replays a hidden cue',async()=>{
 const {ArtifactDisplayClock}=await import('../shared/delivery-media.ts');
 const clock=new ArtifactDisplayClock(),cue={startsAt:at,until:at+8000,key:'current'};
 assert.equal(clock.effect(cue,at+500,false,false),null);
 assert.ok(clock.effect(cue,at+1500,true,false),'tentative placement before the first actual paint');
 assert.ok(clock.effect(cue,at+2500,true,false));
 clock.painted(cue,at+2500);
 assert.equal(clock.elapsed(cue,at+2500),0);
 assert.ok(clock.effect(cue,at+7499,true,false));assert.equal(clock.effect(cue,at+7500,true,false),null);
 clock.clear();assert.equal(clock.effect(cue,at+7600,true,false),null);
 const future={startsAt:at+8000,until:at+16000,key:'next'};
 assert.equal(clock.effect(future,at+11001,true,false),null,'late download cannot consume an expired display runway or extend approval');
 const last={startsAt:at+16000,until:at+24000,key:'after'};
 assert.deepEqual(clock.effect(last,at+17000,true,true),{rise:0,alpha:1});
});

test('actual inert canvas painter decodes source RGB565 frames only at frame changes and reduces motion to the first real frame',async()=>{
 const {DeliveryPreviewPainter}=await import('../shared/delivery-preview-paint.ts');
 const ref=media(2,'video',2),frameBytes=160*90*2,bytes=raw(frameBytes*2);
 // Entirely synthetic red and green source frames, no audio or real media.
 for(let i=0;i<frameBytes;i+=2){bytes[i]=0;bytes[i+1]=0xf8;bytes[frameBytes+i]=0xe0;bytes[frameBytes+i+1]=0x07;}
 const actual={...ref,sha256:digest(bytes)},images:number[][]=[],draws:number[][]=[];
 let current:number[]=[];
 const getContext=()=>({createImageData(w:number,h:number){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(frame:{data:Uint8ClampedArray}){current=Array.from(frame.data.slice(0,4));images.push(current);}});
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){return {width:0,height:0,getContext};}}});
 const stub=new Proxy({globalAlpha:1,measureText:()=>({width:25}),drawImage(){draws.push(current);}} as Record<string,unknown>,{get(target,key){if(key in target)return target[key as string];return ()=>{};}}) as unknown as CanvasRenderingContext2D;
 try{
  const p=new DeliveryPreviewPainter(),card={kind:'video' as const,media:actual},data={ref:actual,bytes};
  for(const t of [0,30,199,200,250,999])p.draw(stub,card,'zh-CN',[10,10,64,49],1,0,data,t,false);
  assert.deepEqual(images,[[255,0,0,255],[0,255,0,255]]);
  assert.deepEqual(draws,[[255,0,0,255],[255,0,0,255],[255,0,0,255],[0,255,0,255],[0,255,0,255],[0,255,0,255]]);
  p.draw(stub,card,'zh-CN',[10,10,64,49],1,0,data,500,true);
  assert.deepEqual(images.at(-1),[255,0,0,255]);
  const count=draws.length;p.clear();p.draw(stub,card,'zh-CN',[10,10,64,49],1,0,null,500,false);
  assert.equal(draws.length,count,'cleared approved bytes may only become a type icon');
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');}
});

test('media group counts only still approved queued records, without restarting the active visible clock',()=>{
 const rows=Array.from({length:6},(_,i)=>({...event(i+1),batchId:'batch-a',ordinal:i+1,batchCount:6}));
 const q=new DeliveryPreviewQueue();q.consume(parsed(0,[]),at,eligible);q.consume(parsed(6,rows),at,eligible);
 const pending=q.mediaPending()!;
 assert.equal(pending.records.length,4);
 q.reconcile(parsed(6,rows.slice(0,5)));
 const current=q.completeMedia(pending,new Set(pending.refs.map(m=>m.id)),at+900,eligible)!;
 assert.equal(current.remaining,1,'a withdrawn pending item is not included in +N');
 q.reconcile(parsed(6,rows.slice(0,4)));
 const unchanged=q.read(at+1000,eligible)!;
 assert.equal(unchanged.remaining,0,'an active card group immediately loses withdrawn queued count');
 assert.equal(unchanged.startsAt,current.startsAt);assert.equal(unchanged.until,current.until);
 assert.deepEqual(unchanged.cards,current.cards);
});

test('largest four-card private group needs at most eight bounded serial IPC pieces; each JSON response fits the existing 220KiB budget',async()=>{
 const {artifactPartCount,artifactPartSize}=await import('../shared/delivery-media.ts');
 const refs=[media(1,'image'),media(2,'video'),media(3,'file'),media(4,'image')];
 assert.ok(refs.reduce((sum,m)=>sum+artifactPartCount(m),0)<=8,
   'avoid the measured private-view startup deadline loss from too many serial round-trips');
 for(const ref of refs){
  const pieces=artifactPartCount(ref);
  let delivered=0;
  for(let part=0;part<pieces;part++){
   const size=artifactPartSize(ref,part);delivered+=size;
   assert.ok(size<=ARTIFACT_MEDIA_PART&&size>0);
   const envelope={id:ref.id,sha256:ref.sha256,part,parts:pieces,data:Buffer.alloc(size).toString('base64')};
   assert.ok(Buffer.byteLength(JSON.stringify(envelope))+1024<=220*1024,'serialized response plus IPC envelope headroom');
  }
  assert.equal(delivered,ref.bytes);
  assert.equal(artifactPartSize(ref,pieces),0);
 }
});

test('only a genuinely changed approved media cue or its withdrawal wakes the operator scene',async()=>{
 const {deliveryMediaCueChanged}=await import('../shared/delivery-preview.ts');
 const cue={botId:bot,kind:'image' as const,publicCue:true,format:'media-v3' as const,startsAt:at,until:at+8000,cards:[{kind:'image' as const,media:media(1)}],remaining:0};
 assert.equal(deliveryMediaCueChanged(null,cue),true);
 assert.equal(deliveryMediaCueChanged(cue,structuredClone(cue)),false,'ordinary repeated state snapshots must not cause extra polling');
 assert.equal(deliveryMediaCueChanged(cue,{...cue,remaining:1}),true);
 assert.equal(deliveryMediaCueChanged(cue,null),true,'withdrawal wakes the visible operator without waiting for the interval');
 assert.equal(deliveryMediaCueChanged(null,{...cue,publicCue:false}),false);
 assert.equal(deliveryMediaCueChanged(null,{...cue,format:undefined}),false);
});

test('operator fast marker requires exactly the same already confirmed real roster; maps only an approved current anonymous slot',async()=>{
 const {approvedOperatorMediaCue,sameOperatorMediaRoster}=await import('../shared/delivery-preview.ts');
 const scope='a'.repeat(64),ids=['another-bot',bot],cue={botId:bot,kind:'image' as const,publicCue:true,format:'media-v3' as const,startsAt:at,until:at+8000,cards:[{kind:'image' as const,media:media(1)}],remaining:0};
 assert.equal(sameOperatorMediaRoster(ids,[...ids]),true);
 assert.equal(sameOperatorMediaRoster(ids,[bot,'another-bot']),false);
 assert.equal(sameOperatorMediaRoster([],[]),false);
 const projected=approvedOperatorMediaCue(cue,ids,ids,scope,scope,at)!;
 assert.equal(projected.slot,1);assert.equal(projected.format,'media-v3');
 assert.ok(!JSON.stringify(projected).includes(bot)&&!Object.hasOwn(projected,'publicCue'));
 for(const current of [[],[bot,'another-bot'],['different',bot]])assert.equal(approvedOperatorMediaCue(cue,ids,current,scope,scope,at),undefined);
 assert.equal(approvedOperatorMediaCue({...cue,publicCue:false},ids,ids,scope,scope,at),undefined);
 assert.equal(approvedOperatorMediaCue({...cue,botId:'unknown'},ids,ids,scope,scope,at),undefined);
 assert.equal(approvedOperatorMediaCue(cue,ids,ids,scope,scope,at+8000),undefined);
 assert.equal(approvedOperatorMediaCue(cue,ids,ids,scope,'b'.repeat(64),at),undefined);
 assert.equal(approvedOperatorMediaCue(cue,ids,ids,undefined,undefined,at),undefined);
});

test('only the private operator may read two parts of the same medium concurrently; cancellation drops both late parts and never requests another',async()=>{
 const {readPrivateArtifactMedia}=await import('../shared/artifact-media-client.ts');
 const original=media(2,'video'),bytes=raw(original.bytes);
 for(let i=0;i<bytes.length;i++)bytes[i]=i%251;
 const ref={...original,sha256:digest(bytes)};
 const receipt=(part:number)=>({id:ref.id,sha256:ref.sha256,part,parts:Math.ceil(ref.bytes/ARTIFACT_MEDIA_PART),data:Buffer.from(bytes.subarray(part*ARTIFACT_MEDIA_PART,(part+1)*ARTIFACT_MEDIA_PART)).toString('base64')});
 let running=0,max=0,total=0;
 const actual=await readPrivateArtifactMedia(ref,async(id,part)=>{
  assert.equal(id,ref.id);running++;max=Math.max(max,running);total++;
  await new Promise<void>(done=>setImmediate(done));running--;
  return receipt(part);
 },new AbortController().signal,2);
 assert.deepEqual(actual,bytes);assert.equal(max,2);assert.equal(total,5);
 const abort=new AbortController(),pending:Array<{part:number;resolve:(value:unknown)=>void}>=[];
 const late=readPrivateArtifactMedia(ref,(_id,part)=>new Promise(resolve=>pending.push({part,resolve})),abort.signal,2);
 assert.equal(pending.length,2);abort.abort();
 pending[1].resolve(receipt(pending[1].part));pending[0].resolve(receipt(pending[0].part));
 assert.equal(await late,null);assert.equal(pending.length,2);
});
