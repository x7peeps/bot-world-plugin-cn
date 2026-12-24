import {constants} from 'node:fs';
import {lstat,open,realpath} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {STUDIO_ALBUM_INTERVAL_MS,STUDIO_ALBUM_MANIFEST_MAX,STUDIO_ALBUM_MANIFEST_AGE_MS,STUDIO_ALBUM_FRAME_LEASE_MS,STUDIO_ALBUM_JPEG_MAX,
  DEFAULT_STUDIO_ALBUM_PREFERENCE,hasStudioAlbumImage,isStudioAlbumId,encodeStudioAlbumJpeg,studioJpegSize,readStudioAlbumManifest,readStudioAlbumPreference,
  StudioAlbumShuffle,type StudioAlbumEntry,type StudioAlbumManifest,type StudioAlbumPreference,type StudioAlbumView,type StudioAlbumImage} from '../shared/studio-photo-album.ts';

const MANIFEST_NAME='photo-album.json';
type Stamp=Awaited<ReturnType<typeof lstat>>;
const owned=(s:Stamp,mode:number)=>typeof process.getuid==='function'&&s.uid===process.getuid()&&(s.mode&0o7777)===mode;
const stamp=(s:Stamp)=>[s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs,s.mode,s.uid,s.nlink].join(':');
const directoryStamp=(s:Stamp)=>[s.dev,s.ino,s.mode,s.uid].join(':');
export function studioAlbumManifestPath(raw:unknown):string|null{
  const s=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null,p=s?.photoAlbumManifest;
  // An explicit private cache manifest only. Never enumerate source folders or
  // accept URL, tilde expansion, environment variable, relative path or glob.
  if(s?.photoAlbumEnabled!==true||typeof p!=='string'||p.length>2048||/[\x00-\x1f\x7f]/u.test(p)||
     !isAbsolute(p)||resolve(p)!==p||join(dirname(p),MANIFEST_NAME)!==p)return null;
  return p;
}
async function privateDir(p:string){
  try{const s=await lstat(p);return s.isDirectory()&&!s.isSymbolicLink()&&owned(s,0o700)&&await realpath(p)===p?s:null;}catch{return null;}
}
async function privateStat(p:string,max:number){
  try{const s=await lstat(p);return s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.size>=1&&s.size<=max&&owned(s,0o600)&&await realpath(p)===p?s:null;}catch{return null;}
}
async function readPrivateFile(path:string,root:string,max:number,parent=root):Promise<Uint8Array|null>{
  try{
    const home=await privateDir(root),folder=parent===root?home:await privateDir(parent),before=await privateStat(path,max);
    if(!home||!folder||!before)return null;
    const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      if(stamp(await fd.stat())!==stamp(before))return null;
      const data=new Uint8Array(before.size);
      let pos=0;while(pos<data.length){const read=await fd.read(data,pos,data.length-pos,pos);if(!read.bytesRead)return null;pos+=read.bytesRead;}
      const after=await privateStat(path,max),homeAfter=await privateDir(root),folderAfter=parent===root?homeAfter:await privateDir(parent);
      if(!after||stamp(after)!==stamp(before)||stamp(await fd.stat())!==stamp(before)||
        !homeAfter||directoryStamp(homeAfter)!==directoryStamp(home)||!folderAfter||directoryStamp(folderAfter)!==directoryStamp(folder))return null;
      return data;
    }finally{await fd.close();}
  }catch{return null;}
}
export async function readPrivateStudioManifest(path:string,now:number):Promise<StudioAlbumManifest|null>{
  if(studioAlbumManifestPath({photoAlbumEnabled:true,photoAlbumManifest:path})!==path)return null;
  const raw=await readPrivateFile(path,dirname(path),STUDIO_ALBUM_MANIFEST_MAX);
  try{return raw?readStudioAlbumManifest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),now):null;}catch{return null;}
}
export async function readPrivateStudioPreview(path:string,entry:StudioAlbumEntry):Promise<string|null>{
  if(studioAlbumManifestPath({photoAlbumEnabled:true,photoAlbumManifest:path})!==path||!isStudioAlbumId(entry.id)||
    !Number.isSafeInteger(entry.bytes)||entry.bytes<32||entry.bytes>STUDIO_ALBUM_JPEG_MAX)return null;
  const root=dirname(path),folder=join(root,'previews');
  const data=await readPrivateFile(join(folder,entry.id+'.jpg'),root,entry.bytes,folder);
  if(!data||data.length!==entry.bytes||createHash('sha256').update(data).digest('hex')!==entry.id)return null;
  const size=studioJpegSize(data);
  return size&&size[0]===entry.width&&size[1]===entry.height?encodeStudioAlbumJpeg(data):null;
}
type ReaderOptions={
  clock?:()=>number;random?:()=>number;automatic?:boolean;
  readManifest?:typeof readPrivateStudioManifest;readPreview?:typeof readPrivateStudioPreview;
};
/** One central slideshow shared by all surfaces. Only a configured, currently
 * authorized local cache is ever read; no I/O from capture clients. */
export class StudioPhotoAlbum{
  private path:string|null=null;
  private preference:StudioAlbumPreference=DEFAULT_STUDIO_ALBUM_PREFERENCE;
  private current:StudioAlbumView|undefined;
  private album:string|null=null;
  private previousId:string|null=null;
  private nextAt=0;
  private generation=0;
  private pending:Promise<void>|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private disposed=false;
  private readonly shuffle:StudioAlbumShuffle;
  constructor(private readonly changed:()=>void,private readonly scope:()=>boolean,private readonly options:ReaderOptions={}){
    this.shuffle=new StudioAlbumShuffle(options.random);
  }
  get configured(){return !!this.path&&!this.disposed;}
  private now(){return (this.options.clock??Date.now)();}
  private allowed(){return this.configured&&this.preference.mode!=='manual'&&this.scope();}
  private publish(next:StudioAlbumView|undefined){
    // Do not post IPC on every lease renewal when the picture and state stay
    // identical? A renewed lease must reach quiet operators before expiry.
    const old=this.current;this.current=next;
    if(old!==next&&JSON.stringify(old)!==JSON.stringify(next))this.changed();
  }
  private cancel(){
    this.generation++;this.pending=null;
    if(this.timer!==null)clearTimeout(this.timer);this.timer=null;
  }
  private reset(){
    this.cancel();this.album=null;this.previousId=null;this.nextAt=0;this.shuffle.reset();
  }
  private schedule(delay=STUDIO_ALBUM_INTERVAL_MS){
    if(this.options.automatic===false||!this.configured||this.timer!==null)return;
    this.timer=setTimeout(()=>{this.timer=null;void this.refresh().finally(()=>this.schedule());},delay);
  }
  configure(raw:unknown){
    if(this.disposed)return;
    const next=studioAlbumManifestPath(raw);if(next===this.path)return;
    this.path=next;this.reset();
    this.publish(this.allowed()?{kind:'waiting'}:undefined);this.schedule(0);
  }
  setPreference(raw:unknown){
    const next=readStudioAlbumPreference(raw)??DEFAULT_STUDIO_ALBUM_PREFERENCE;
    if(JSON.stringify(next)===JSON.stringify(this.preference))return;
    this.preference=next;this.cancel();this.nextAt=0;
    // When the operator freezes an actual image, do not flash a different
    // scenic fallback before revalidating its current album authorization.
    const freeze=next.mode==='paused'&&hasStudioAlbumImage(this.current)&&next.pin?.album===this.album&&next.pin?.id===this.current.id&&this.current.expiresAt>this.now();
    if(freeze&&this.allowed())this.publish({...this.current as StudioAlbumImage,kind:'paused'});
    else this.publish(this.allowed()?{kind:'waiting'}:undefined);
    this.schedule(0);
  }
  pin():{album:string;id:string}|undefined{
    const view=this.view();return this.album&&hasStudioAlbumImage(view)?{album:this.album,id:view.id}:undefined;
  }
  view():StudioAlbumView|undefined{
    if(!this.allowed()){
      // Immediately suppress pixels on privacy change/takeover, even when a
      // file descriptor from a previous scope is still resolving.
      if(this.current!==undefined||this.pending){this.reset();this.current=undefined;this.schedule();}
      return undefined;
    }
    if(this.current&&(this.current.kind==='ready'||this.current.kind==='paused')&&this.current.expiresAt<=this.now())return {kind:'offline'};
    return this.current??{kind:'waiting'};
  }
  refresh():Promise<void>{
    if(!this.allowed()){this.view();return Promise.resolve();}
    if(this.pending)return this.pending;
    const path=this.path!,generation=this.generation,valid=()=>this.allowed()&&this.generation===generation&&this.path===path;
    const run=async()=>{
      try{
        const now=this.now(),manifest=await (this.options.readManifest??readPrivateStudioManifest)(path,now);
        if(!valid())return;
        if(!manifest||manifest.state!=='ready'||!manifest.entries.length){this.publish({kind:manifest?.state==='ready'?'waiting':'offline'});return;}
        if(this.album!==manifest.album){this.album=manifest.album;this.previousId=null;this.nextAt=0;this.shuffle.reset();this.publish({kind:'waiting'});}
        const lease=Math.min(this.now()+STUDIO_ALBUM_FRAME_LEASE_MS,manifest.updatedAt+STUDIO_ALBUM_MANIFEST_AGE_MS);
        if(lease<=this.now()){this.publish({kind:'offline'});return;}
        const mode=this.preference.mode;
        const pinned=this.preference.pin?.album===manifest.album?this.preference.pin?.id:null;
        const currentImage=hasStudioAlbumImage(this.current)?this.current:null;
        const prior=currentImage?manifest.entries.find(e=>e.id===currentImage.id):undefined;
        const id=mode==='paused'?pinned:prior&&now<this.nextAt?prior.id:this.shuffle.take(manifest.entries.map(x=>x.id),this.previousId);
        const chosen=manifest.entries.find(e=>e.id===id);
        if(!chosen){this.publish({kind:mode==='paused'?'waiting':'offline'});return;}
        if(!prior||prior.id!==chosen.id||!hasStudioAlbumImage(this.current)){
          this.previousId=chosen.id;
          const jpeg=await (this.options.readPreview??readPrivateStudioPreview)(path,chosen);
          if(!valid())return;
          // Re-read the authoritative manifest following a file read. A
          // removed entry, replaced album, offline or revoke must never flash.
          const current=await (this.options.readManifest??readPrivateStudioManifest)(path,this.now());
          if(!valid())return;
          if(!jpeg||!current||current.state!=='ready'||current.album!==manifest.album||
            !current.entries.some(e=>e.id===chosen.id&&e.bytes===chosen.bytes&&e.width===chosen.width&&e.height===chosen.height)){
            this.publish({kind:'offline'});return;
          }
          const until=Math.min(this.now()+STUDIO_ALBUM_FRAME_LEASE_MS,current.updatedAt+STUDIO_ALBUM_MANIFEST_AGE_MS);
          if(until<=this.now()){this.publish({kind:'offline'});return;}
          this.nextAt=this.now()+STUDIO_ALBUM_INTERVAL_MS;
          this.publish({kind:mode==='paused'?'paused':'ready',approved:true,id:chosen.id,width:chosen.width,height:chosen.height,expiresAt:until,jpeg});
        }else{
          if(mode==='auto'&&now>=this.nextAt)this.nextAt=now+STUDIO_ALBUM_INTERVAL_MS;
          this.publish({...this.current,kind:mode==='paused'?'paused':'ready',expiresAt:lease});
        }
      }catch{if(valid())this.publish({kind:'offline'});}
    };
    const job=run();this.pending=job;
    return job.finally(()=>{if(this.pending===job)this.pending=null;});
  }
  dispose(){this.disposed=true;this.path=null;this.reset();this.current=undefined;}
}
