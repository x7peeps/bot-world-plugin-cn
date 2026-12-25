import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import * as album from '../shared/studio-photo-album.ts';

// An ENTIRELY synthetic baseline JPEG (48x32) made from a two-colour generated rectangle.
// No owner photographs, no metadata, no network asset.
import {SYNTHETIC_STUDIO_JPEG} from './studio-photo-album-fixtures.ts';
const jpeg=SYNTHETIC_STUDIO_JPEG;
const bytes=new Uint8Array(Buffer.from(jpeg,'base64'));
const id=createHash('sha256').update(bytes).digest('hex');
const now=1_800_000_000_000, albumId='f'.repeat(32);
const entry={id,width:48,height:32,bytes:bytes.length};
const manifest={source:'owner-approved-photo-album-v1',approved:true,album:albumId,updatedAt:now,state:'ready',entries:[entry]};
const view={kind:'ready',approved:true,id,width:48,height:32,expiresAt:now+30_000,jpeg};
test('only approved bounded landscape metadata-free JPEG is projected',()=>{
  assert.deepEqual(album.studioJpegSize(bytes),[48,32]);
  assert.ok(album.readStudioAlbumView(view,now));
  for(const bad of [{...view,approved:false},{...view,width:32,height:48},{...view,id:'../secret'},{...view,expiresAt:now-1},
    {...view,expiresAt:now+100_000},{...view,jpeg:jpeg+'AAAA'},{...view,jpeg:'AAAA'},{...view,path:'/private.jpg'}]){
    assert.equal(album.readStudioAlbumView(bad,now),null);
  }
  const metadata=new Uint8Array(bytes.length+8);metadata.set(bytes.slice(0,2));metadata.set([255,225,0,6,1,2,3,4],2);metadata.set(bytes.slice(2),10);
  assert.equal(album.studioJpegSize(metadata),null);
  const withTail=new Uint8Array(bytes.length+1);withTail.set(bytes);
  assert.equal(album.studioJpegSize(withTail),null);
  assert.deepEqual(album.studioAlbumMarker(view,now),{kind:'ready',approved:true,id,width:48,height:32,expiresAt:now+30_000});
});
test('private manifest is exact, fresh, bounded, duplicate-free, and approves only landscape',()=>{
  assert.deepEqual(album.readStudioAlbumManifest(manifest,now),manifest);
  for(const bad of [{...manifest,source:'other'},{...manifest,approved:false},{...manifest,path:'/'},{...manifest,updatedAt:now-601_000},
    {...manifest,updatedAt:now+5000},{...manifest,entries:[{...entry,height:48}]},{...manifest,entries:[{...entry,file:'/secret'}]},
    {...manifest,entries:[entry,entry]},{...manifest,entries:new Array(1025).fill(entry)},{...manifest,state:'offline',entries:[entry]}]){
    assert.equal(album.readStudioAlbumManifest(bad,now),null);
  }
  assert.ok(album.readStudioAlbumManifest({...manifest,state:'offline',entries:[]},now));
});
test('updating and wrapping a shuffled catalog cannot pick the same picture consecutively',()=>{
  const cycle=new album.StudioAlbumShuffle(()=>0);
  const ids=['a','b','c','d'];
  let previous='';let drawn:string[]=[];
  for(let i=0;i<16;i++){
    const next=cycle.take(ids,previous);
    assert.ok(ids.includes(next!));assert.notEqual(next,previous);
    drawn.push(next!);previous=next!;
  }
  assert.equal(new Set(drawn.slice(0,4)).size,4);
  assert.equal(cycle.take(['x'],previous),'x');
  assert.equal(cycle.take(['x'],'x'),'x');
  assert.equal(cycle.take([],previous),null);
});
test('contain preserves original ratio instead of stretching the 3:2 photo to 2:1 LED',()=>{
  assert.deepEqual(album.studioAlbumContain(600,400,138,69),[17.25,0,103.5,69]);
  assert.deepEqual(album.studioAlbumContain(800,400,138,69),[0,0,138,69]);
  assert.equal(album.studioAlbumContain(0,400,138,69),null);
});

test('approved photo cover is centered, never stretched, and fills all LED area',()=>{
 assert.deepEqual(album.studioAlbumCover(600,400,138,69),[0,-11.5,138,92]);
 assert.deepEqual(album.studioAlbumCover(800,400,138,69),[0,0,138,69]);
 const wide=album.studioAlbumCover(1200,400,138,69)!;
 assert.equal(wide[0],-34.5);assert.equal(wide[1],0);assert.equal(wide[2]/wide[3],3);
 assert.equal(album.studioAlbumCover(0,400,138,69),null);
});
