import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from './live-output-server.ts';
import {safeCaptureState,serializeBoundedCaptureState,idleOfflineScene,CAPTURE_STATE_MAX_BYTES} from '../shared/live-output-state.ts';
import {SYNTHETIC_STUDIO_JPEG} from './studio-photo-album-fixtures.ts';

const root=fileURLToPath(new URL('../',import.meta.url));
const image=Buffer.from(SYNTHETIC_STUDIO_JPEG,'base64'),id=createHash('sha256').update(image).digest('hex');
const now=1_800_000_000_000,photoAlbum={kind:'ready',approved:true,id,width:48,height:32,expiresAt:now+30_000,jpeg:SYNTHETIC_STUDIO_JPEG};
const scene={theme:'startup_office',connected:true,coworkers:[],photoAlbum};
test('only current authorized marker fits the existing capture state; no bytes, private paths or expired state',()=>{
 const state=safeCaptureState({scene},now);
 const wire=serializeBoundedCaptureState(state,now);
 assert.ok(wire.length<CAPTURE_STATE_MAX_BYTES);
 assert.ok(!wire.includes(SYNTHETIC_STUDIO_JPEG));assert.equal(JSON.parse(wire).scene.photoAlbum.id,id);
 assert.equal(JSON.parse(wire).scene.photoAlbum.jpeg,undefined);
 assert.equal(idleOfflineScene(state.scene).photoAlbum,undefined);
 assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.photoAlbum,undefined);
 assert.equal(safeCaptureState({scene},now+30_001).scene.photoAlbum,undefined);
 assert.equal(safeCaptureState({scene:{...scene,festivePaused:true}},now).scene.photoAlbum,undefined);
});
test('actual localhost current still route requires the same active capability, not a file path; revoke/stop denies it',async()=>{
 let raw:unknown={scene},key=randomBytes(24).toString('hex'),clock=now;
 const keyStore={async loadOrCreate(){return key;},async rememberRunning(){return true;},async rememberStopped(){return true;},
  async readResume(){return null;},async rotate(){return key=randomBytes(24).toString('hex');}};
 const s=new LiveOutputServer(root,()=>raw,{port:0,clock:()=>clock,keyStore});
 try{
   const info=await s.start();assert.equal(info.phase,'ready');
   const base=new URL(info.url!).origin;const h={Authorization:'Bearer '+key};
   const route='/capture-studio-image/'+id;
   const state=await(await fetch(base+'/capture-state',{headers:h})).json();
   assert.equal(state.scene.photoAlbum.id,id);assert.equal(state.scene.photoAlbum.jpeg,undefined);
   assert.equal((await fetch(base+route)).status,401);
   assert.equal((await fetch(base+route,{headers:{...h,Origin:'https://example.invalid'}})).status,403);
   assert.equal((await fetch(base+route,{method:'POST',headers:h})).status,405);
   assert.equal((await fetch(base+'/capture-studio-image/'+'1'.repeat(64),{headers:h})).status,404);
   const authorized=await fetch(base+route,{headers:h});assert.equal(authorized.status,200);
   assert.equal(authorized.headers.get('cache-control'),'no-store');assert.equal(authorized.headers.get('content-type'),'image/jpeg');
   assert.deepEqual(new Uint8Array(await authorized.arrayBuffer()),new Uint8Array(image));
   raw={scene:{...scene,photoAlbum:{kind:'offline'}}};
   assert.equal((await fetch(base+route,{headers:h})).status,404);
   raw={scene};clock+=30_001;assert.equal((await fetch(base+route,{headers:h})).status,404);
   clock=now;assert.equal((await s.stop()).phase,'stopped');assert.equal((await fetch(base+route,{headers:h})).status,410);
   assert.ok(!JSON.stringify(s.diagnostics()).includes(key));
 }finally{s.dispose();}
});
