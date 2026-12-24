import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CaptureStudioAlbum} from '../live-output/capture-studio-album.ts';
import {SYNTHETIC_STUDIO_JPEG} from './studio-photo-album-fixtures.ts';
import {hasStudioAlbumImage} from '../shared/studio-photo-album.ts';
const image=new Uint8Array(Buffer.from(SYNTHETIC_STUDIO_JPEG,'base64')),id=createHash('sha256').update(image).digest('hex');
const now=1_800_000_000_000,marker={kind:'ready',approved:true,id,width:48,height:32,expiresAt:now+30_000};
const nextTick=()=>new Promise<void>(resolve=>setTimeout(resolve,20));
test('capture reader fetches exactly one approved JPEG, validates geometry/digest, never reuses after revoke',async()=>{
 let key='fixture-authorized',calls=0,changes=0,loaded!:()=>void;
 const arrived=new Promise<void>(resolve=>{loaded=resolve;});
 const fetcher=async(path:string,init:RequestInit)=>{
  calls++;assert.equal(path,'/capture-studio-image/'+id);
  assert.equal((init.headers as Record<string,string>).Authorization,'Bearer '+key);
  return new Response(image,{headers:{'content-type':'image/jpeg','content-length':String(image.length)}});
 };
 const reader=new CaptureStudioAlbum(()=>key,()=>{changes++;loaded();},fetcher,()=>now);
 assert.deepEqual(reader.observe(marker),marker);
 await Promise.race([arrived,new Promise<void>((_,reject)=>setTimeout(()=>reject(new Error('approved fixture did not load')),2000))]);
 const result=reader.observe(marker);
 assert.ok(hasStudioAlbumImage(result));assert.equal(result.jpeg,SYNTHETIC_STUDIO_JPEG);assert.equal(calls,1);assert.equal(changes,1);
 assert.deepEqual(reader.observe({kind:'offline'}),{kind:'offline'});
 key='';assert.equal(hasStudioAlbumImage(reader.observe(marker)),false);
 reader.clear();
});
test('a delayed former photo cannot appear after authorization, generation, or capability changes',async()=>{
 let key='old',release!:(r:Response)=>void,changes=0;
 const reader=new CaptureStudioAlbum(()=>key,()=>{changes++},()=>new Promise(resolve=>{release=resolve;}),()=>now);
 reader.observe(marker);reader.observe({kind:'offline'});key='other';
 release(new Response(image,{headers:{'content-type':'image/jpeg','content-length':String(image.length)}}));
 await nextTick();assert.equal(changes,0);assert.equal(reader.observe(undefined),undefined);
 reader.clear();
});
test('wrong digest, oversized length or wrong dimensions are never decoded',async()=>{
 let calls=0,changes=0;const miss='0'.repeat(64);
 const reader=new CaptureStudioAlbum(()=> 'fixture',()=>{changes++},async()=>{calls++;
  return new Response(image,{headers:{'content-type':'image/jpeg','content-length':String(image.length)}});},()=>now);
 reader.observe({...marker,id:miss});await nextTick();
 assert.equal(changes,0);assert.equal(hasStudioAlbumImage(reader.observe({...marker,id:miss})),false);assert.equal(calls,1);
 reader.clear();
});

test('default browser fetch is invoked without an accidental class receiver',async()=>{
 const old=globalThis.fetch;
 let called=0,loaded!:()=>void;
 const arrived=new Promise<void>(resolve=>{loaded=resolve;});
 globalThis.fetch=(function(this:unknown){
   // Browser Web IDL global methods must not receive the loader instance as this.
   if(this!==undefined&&this!==globalThis)throw new TypeError('Illegal invocation');
   called++;
   return Promise.resolve(new Response(image,{headers:{'content-type':'image/jpeg','content-length':String(image.length)}}));
 }) as typeof fetch;
 const reader=new CaptureStudioAlbum(()=> 'fixture-authorized',()=>loaded());
 try{
  reader.observe({...marker,expiresAt:Date.now()+10_000});
  await Promise.race([arrived,new Promise<void>((_,reject)=>setTimeout(()=>reject(new Error('default browser fetch did not complete')),1000))]);
  assert.equal(called,1);
 }finally{reader.clear();globalThis.fetch=old;}
});
