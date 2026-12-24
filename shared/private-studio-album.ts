import {readStudioAlbumView,hasStudioAlbumImage,type StudioAlbumImage,type StudioAlbumMarker,type StudioAlbumView} from './studio-photo-album.ts';
type Read=(id:string)=>Promise<unknown>;
const frame=(v:StudioAlbumView|null|undefined):v is StudioAlbumMarker=>!!v&&(v.kind==='ready'||v.kind==='paused');
const same=(a:StudioAlbumMarker|null,b:StudioAlbumMarker)=>a?.id===b.id&&a.width===b.width&&a.height===b.height;
/** In the ordinary/private operator UI only. A large private snapshot may
 * carry a marker instead of its bounded JPEG. Read just that approved current
 * digest through the existing trusted Orca plugin channel. Nothing persists,
 * a changed/revoked marker drops all prior pixels (including in-flight RPCs),
 * and no public capture credential or source path is used. */
export class PrivateStudioAlbum {
 private wanted:StudioAlbumMarker|null=null;
 private image:StudioAlbumImage|null=null;
 private lastRaw:unknown;private parsed:StudioAlbumView|null=null;
 private generation=0;private pending=false;private retryAt=0;private failures=0;
 constructor(private readonly read:Read,private readonly changed:()=>void,private readonly eligible:()=>boolean=()=>true,private readonly clock=Date.now){}
 clear(){this.generation++;this.pending=false;this.wanted=null;this.image=null;this.lastRaw=undefined;this.parsed=null;this.retryAt=0;this.failures=0;}
 observe(raw:unknown):StudioAlbumView|undefined{
  if(!this.eligible()){if(this.wanted||this.image||this.pending)this.clear();return undefined;}
  const now=this.clock();
  if(raw!==this.lastRaw){this.lastRaw=raw;this.parsed=readStudioAlbumView(raw,now);}
  const next=this.parsed;
  if(!frame(next)||next.expiresAt<=now){if(this.wanted||this.image||this.pending)this.clear();return frame(next)?{kind:'offline'}:next??undefined;}
  if(!same(this.wanted,next)){this.generation++;this.pending=false;this.image=null;this.retryAt=0;this.failures=0;}
  else if(this.wanted!.expiresAt!==next.expiresAt){this.failures=0;}
  this.wanted=next;
  if(hasStudioAlbumImage(next)){this.image=next;return next;}
  if(this.image&&same(this.image,next)&&this.image.expiresAt>now)return {...next,jpeg:this.image.jpeg};
  if(!this.pending&&now>=this.retryAt&&this.failures<4){
   this.pending=true;const generation=this.generation;
   void this.load(next,generation);
  }
  return next;
 }
 private async load(target:StudioAlbumMarker,generation:number){
  const allowed=()=>generation===this.generation&&this.eligible()&&this.wanted&&same(this.wanted,target)&&this.wanted.expiresAt>this.clock();
  try{
   const raw=await this.read(target.id),next=readStudioAlbumView(raw,this.clock());
   if(!allowed()||!hasStudioAlbumImage(next)||!same(next,target))return;
   this.image=next;this.failures=0;this.changed();
  }catch{}finally{
   if(generation===this.generation){this.pending=false;this.retryAt=this.clock()+1000;if(!this.image)this.failures++;}
  }
 }
}
