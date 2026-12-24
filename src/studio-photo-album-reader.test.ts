import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {SYNTHETIC_STUDIO_JPEG} from './studio-photo-album-fixtures.ts';
import {StudioPhotoAlbum,studioAlbumManifestPath,readPrivateStudioManifest,readPrivateStudioPreview} from './studio-photo-album-reader.ts';
import {hasStudioAlbumImage,STUDIO_ALBUM_INTERVAL_MS} from '../shared/studio-photo-album.ts';
function fixture(){
  const root=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'bw-album-fixture-')));
  fs.chmodSync(root,0o700);fs.mkdirSync(join(root,'previews'),{mode:0o700});
  const photo=new Uint8Array(Buffer.from(SYNTHETIC_STUDIO_JPEG,'base64'));
  const id=createHash('sha256').update(photo).digest('hex');
  const id2Bytes=photo.slice();
  // Change the synthetic JFIF pixel-density byte, not image entropy or dimensions.
  id2Bytes[15]=2;
  const id2=createHash('sha256').update(id2Bytes).digest('hex');
  const path=join(root,'photo-album.json'),album='b'.repeat(32);
  const entries=[{id,width:48,height:32,bytes:photo.length},{id:id2,width:48,height:32,bytes:id2Bytes.length}];
  for(const [i,blob]of [photo,id2Bytes].entries()){const p=join(root,'previews',entries[i].id+'.jpg');fs.writeFileSync(p,blob as any);fs.chmodSync(p,0o600);}
  let now=1_800_000_000_000;
  const write=(state:'ready'|'offline'='ready',rows=entries,time=now)=>{
    fs.writeFileSync(path,JSON.stringify({source:'owner-approved-photo-album-v1',approved:true,album,state,updatedAt:time,entries:state==='offline'?[]:rows}));
    fs.chmodSync(path,0o600);
  };
  write();
  return {root,path,entries,album,clock:()=>now,advance:(ms:number)=>{now+=ms;},write,clean:()=>fs.rmSync(root,{recursive:true,force:true})};
}
test('cache reader accepts only canonical owner-private approved manifest and exact digest preview',async()=>{
  const f=fixture();try{
    assert.equal(studioAlbumManifestPath({photoAlbumEnabled:true,photoAlbumManifest:f.path}),f.path);
    assert.equal(studioAlbumManifestPath({photoAlbumManifest:f.path}),null);
    for(const p of ['file://'+f.path,f.root+'/../photo-album.json',f.root+'/photo-album.json?x=1','/tmp/not-manifest.json',f.path+'/'])assert.equal(studioAlbumManifestPath({photoAlbumEnabled:true,photoAlbumManifest:p}),null);
    const m=await readPrivateStudioManifest(f.path,f.clock());assert.ok(m);
    assert.equal(await readPrivateStudioPreview(f.path,f.entries[0]),SYNTHETIC_STUDIO_JPEG);
    fs.chmodSync(f.root,0o755);assert.equal(await readPrivateStudioManifest(f.path,f.clock()),null);
    fs.chmodSync(f.root,0o700);fs.chmodSync(f.path,0o644);assert.equal(await readPrivateStudioManifest(f.path,f.clock()),null);
    fs.chmodSync(f.path,0o600);
    const tile=join(f.root,'previews',f.entries[0].id+'.jpg');
    fs.chmodSync(tile,0o644);assert.equal(await readPrivateStudioPreview(f.path,f.entries[0]),null);
    fs.chmodSync(tile,0o600);
    assert.equal(await readPrivateStudioPreview(f.path,{...f.entries[0],id:f.entries[1].id,bytes:34}),null);
    fs.rmSync(tile);fs.symlinkSync(join(f.root,'previews',f.entries[1].id+'.jpg'),tile);assert.equal(await readPrivateStudioPreview(f.path,f.entries[0]),null);
  }finally{f.clean();}
});
test('worker album rotates at 5s, pins exact approved image, reopens on same pin, clears on revoke and resumes after source failure',async()=>{
  const f=fixture();let allowed=true,changes=0;
  const create=()=>new StudioPhotoAlbum(()=>{changes++},()=>allowed,{clock:f.clock,random:()=>0,automatic:false});
  const s=create();const configuration={photoAlbumEnabled:true,photoAlbumManifest:f.path};
  try{
    s.configure(configuration);await s.refresh();
    const a=s.view();assert.ok(hasStudioAlbumImage(a));assert.equal(changes>0,true);
    f.advance(4999);await s.refresh();assert.equal((s.view() as any).id,a.id);
    f.advance(1);await s.refresh();const b=s.view();assert.ok(hasStudioAlbumImage(b));assert.notEqual(a.id,b.id);
    f.advance(STUDIO_ALBUM_INTERVAL_MS);await s.refresh();assert.equal((s.view() as any).id,a.id);
    const pin=s.pin();assert.ok(pin);s.setPreference({mode:'paused',pin});f.advance(20_000);await s.refresh();
    assert.equal((s.view() as any).id,pin.id);assert.equal(s.view()?.kind,'paused');
    const reopened=create();
    try{reopened.setPreference({mode:'paused',pin});reopened.configure(configuration);await reopened.refresh();
      assert.equal((reopened.view() as any).id,pin.id);assert.equal(reopened.view()?.kind,'paused');
    }finally{reopened.dispose();}
    f.write('offline');await s.refresh();assert.deepEqual(s.view(),{kind:'offline'});
    f.write();await s.refresh();assert.equal((s.view() as any).id,pin.id);
    allowed=false;assert.equal(s.view(),undefined);assert.equal(s.pin(),undefined);
    allowed=true;await s.refresh();assert.equal((s.view() as any).id,pin.id);
    s.setPreference({mode:'manual'});assert.equal(s.view(),undefined);
    s.setPreference({mode:'auto'});await s.refresh();assert.ok(hasStudioAlbumImage(s.view()));
    s.configure({photoAlbumEnabled:false,photoAlbumManifest:f.path});assert.equal(s.view(),undefined);assert.equal(s.pin(),undefined);
  }finally{s.dispose();f.clean();}
});
test('old source completion cannot restore a revoked or reconfigured photo',async()=>{
  const f=fixture();let unblock!:(v:any)=>void;
  const s=new StudioPhotoAlbum(()=>{},()=>true,{clock:f.clock,automatic:false,
    readManifest:()=>new Promise(resolve=>{unblock=resolve;})});
  try{
    s.configure({photoAlbumEnabled:true,photoAlbumManifest:f.path});
    const pending=s.refresh();s.configure({photoAlbumEnabled:false});
    unblock(await readPrivateStudioManifest(f.path,f.clock()));
    await pending;assert.equal(s.view(),undefined);
  }finally{s.dispose();f.clean();}
});
