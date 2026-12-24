import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {BotWorldWorkerController,MAX_IPC_PAYLOAD_BYTES} from './worker.ts';
import {createEmptySnapshot} from './types.ts';
import * as album from '../shared/studio-photo-album.ts';
import {SYNTHETIC_STUDIO_JPEG} from './studio-photo-album-fixtures.ts';
const now=1_800_000_000_000,bytes=Buffer.from(SYNTHETIC_STUDIO_JPEG,'base64');
const id=createHash('sha256').update(bytes).digest('hex');
const frame={kind:'ready',approved:true,id,width:48,height:32,expiresAt:now+30_000,jpeg:SYNTHETIC_STUDIO_JPEG} as const;
const marker=album.studioAlbumMarker(frame,now)!;

test('17-bot private payload keeps the current approved JPEG by trimming historical messages first',()=>{
 const snapshot=createEmptySnapshot();
 for(let n=0;n<17;n++){const key='fixture-'+n;snapshot.botOrder.push(key);(snapshot.bots as any)[key]={id:key,specialty:'fixture',status:{kind:'Idle'},currentTaskTitle:null,currentTool:null};}
 for(let n=0;n<180;n++)(snapshot.recentMessages as any[]).push({id:'history-'+n,body:'synthetic recent message '.repeat(90),sequence:n});
 const payload={snapshot,events:[],keyframes:[],photoAlbum:frame,botAppearances:{},deskKeepsakes:{},rpgProfiles:{},stuckAlerts:[]};
 const bytesOf=()=>Buffer.byteLength(JSON.stringify(payload));assert.ok(bytesOf()>MAX_IPC_PAYLOAD_BYTES);
 const controller={nowMs:()=>now};(BotWorldWorkerController.prototype as any).trimPayloadToBudget.call(controller,payload);
 assert.ok(bytesOf()<=MAX_IPC_PAYLOAD_BYTES);assert.equal(payload.snapshot.botOrder.length,17);
 assert.ok(album.hasStudioAlbumImage(payload.photoAlbum),'actual JPEG survives necessary historical trimming');
 assert.ok(payload.snapshot.recentMessages.length<180);
});

test('the exact current private frame lookup rejects old IDs, arbitrary path, extra fields, and revoked or expired approval',()=>{
 const take=(album as any).privateStudioAlbumFrame;assert.equal(typeof take,'function');
 assert.deepEqual(take({id},frame,now),frame);
 for(const raw of [{id:'a'.repeat(64)},{id,path:'/synthetic'},{id,extra:true},{id:'../something'},null])assert.equal(take(raw,frame,now),null);
 assert.equal(take({id},{kind:'offline'},now),null);assert.equal(take({id},undefined,now),null);assert.equal(take({id},frame,now+30_001),null);
});

test('private operator loader uses inline frames without RPC and never resurrects a superseded or revoked asynchronous frame',async()=>{
 const {PrivateStudioAlbum}=await import('../shared/private-studio-album.ts');
 let clock=now,eligible=true,changes=0;
 const pending:((raw:unknown)=>void)[]=[],requests:string[]=[];
 const loader=new PrivateStudioAlbum(req=>{requests.push(req);return new Promise(ok=>pending.push(ok));},()=>{changes++;},()=>eligible,()=>clock);
 assert.deepEqual(loader.observe(frame),frame);assert.equal(requests.length,0);loader.clear();
 assert.deepEqual(loader.observe(marker),marker);assert.equal(requests.length,1);
 const alt={...marker,id:'b'.repeat(64)};loader.observe(alt);assert.equal(requests.length,2);
 pending[0](frame);await new Promise(r=>setImmediate(r));assert.equal(changes,0);assert.deepEqual(loader.observe(alt),alt);
 eligible=false;loader.observe(alt);pending[1]({...frame,id:alt.id});await new Promise(r=>setImmediate(r));assert.equal(changes,0);assert.equal(loader.observe(alt),undefined);
 eligible=true;loader.observe(marker);pending[2](frame);await new Promise(r=>setImmediate(r));assert.equal(changes,1);assert.ok(album.hasStudioAlbumImage(loader.observe(marker)));
 const paused={...marker,kind:'paused'};assert.equal(loader.observe(paused)?.kind,'paused');assert.equal(requests.length,3);
 assert.deepEqual(loader.observe({kind:'offline'}),{kind:'offline'});assert.equal(loader.observe(undefined),undefined);
 clock=now+31_000;assert.ok(!album.hasStudioAlbumImage(loader.observe(marker)));
});

test('paused marker with a fresh lease may recover after bounded private failures instead of getting stuck loading forever',async()=>{
 const {PrivateStudioAlbum}=await import('../shared/private-studio-album.ts');
 let clock=now,calls=0;
 const loader=new PrivateStudioAlbum(async()=>{calls++;return calls<=4?null:{...frame,expiresAt:clock+30_000};},()=>{},()=>true,()=>clock);
 const paused={...marker,kind:'paused'};
 for(let i=0;i<7;i++){loader.observe(paused);await new Promise(r=>setImmediate(r));clock+=1200;}
 assert.equal(calls,4,'retry bounded per current approval lease');
 const renewal={...paused,expiresAt:clock+30_000};loader.observe(renewal);await new Promise(r=>setImmediate(r));
 assert.equal(calls,5);assert.ok(album.hasStudioAlbumImage(loader.observe(renewal)));
});
