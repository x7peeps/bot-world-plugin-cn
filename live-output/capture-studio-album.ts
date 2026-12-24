import {encodeStudioAlbumJpeg,studioJpegSize,studioAlbumMarker,STUDIO_ALBUM_JPEG_MAX,type StudioAlbumView,type StudioAlbumImage,type StudioAlbumMarker} from '../shared/studio-photo-album.ts';
type Fetch=(input:string,init:RequestInit)=>Promise<Response>;
const frame=(v:StudioAlbumView|null|undefined):v is StudioAlbumMarker=>!!v&&(v.kind==='ready'||v.kind==='paused');
/** Read only the exact approved current image under the pre-existing capture
 * capability. Never retain photos in browser storage or fetch arbitrary URLs. */
export class CaptureStudioAlbum{
  private wanted:StudioAlbumMarker|null=null;
  private image:StudioAlbumImage|null=null;
  private pending:AbortController|null=null;
  private retryAt=0;
  private authority='';
  constructor(private readonly token:()=>string,private readonly changed:()=>void,private readonly transport:Fetch=(input,init)=>fetch(input,init),private readonly clock=Date.now){}
  clear(){
    this.pending?.abort();this.pending=null;this.wanted=null;this.image=null;this.retryAt=0;this.authority='';
  }
  observe(raw:unknown):StudioAlbumView|undefined{
    const now=this.clock(),next=studioAlbumMarker(raw,now),key=this.token();
    if(this.authority&&this.authority!==key)this.clear();
    if(!key){this.clear();return undefined;}
    if(!frame(next)){this.clear();return next??undefined;}
    if(next.id!==this.wanted?.id||next.width!==this.wanted.width||next.height!==this.wanted.height)this.clear();
    this.wanted=next;this.authority=key;
    if(this.image?.id===next.id)return {...next,jpeg:this.image.jpeg};
    if(!this.pending&&this.retryAt<=now){
      const c=new AbortController();this.pending=c;
      void this.load(next,key,c);
    }
    return next;
  }
  private async load(target:StudioAlbumMarker,key:string,controller:AbortController){
    const allowed=()=>this.pending===controller&&!controller.signal.aborted&&this.token()===key&&this.wanted?.id===target.id&&
      this.wanted.width===target.width&&this.wanted.height===target.height&&this.wanted.expiresAt>this.clock();
    try{
      const response=await this.transport('/capture-studio-image/'+target.id,{headers:{Authorization:'Bearer '+key},cache:'no-store',
        credentials:'same-origin',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3000)])});
      if(!allowed()||response.status!==200||response.headers.get('content-type')!=='image/jpeg')return;
      const len=Number(response.headers.get('content-length'));
      if(!Number.isSafeInteger(len)||len<32||len>STUDIO_ALBUM_JPEG_MAX||!response.body)return;
      // Cap stream before allocation in case a malformed service omits or
      // misstates the declared length.
      const reader=response.body.getReader(),bytes=new Uint8Array(len);
      let offset=0,complete=false;
      try{
        while(allowed()){
          const {done,value}=await reader.read();
          if(done){complete=true;break;}
          if(offset+value.length>len)return;
          bytes.set(value,offset);offset+=value.length;
        }
      }finally{if(!complete)await reader.cancel().catch(()=>{});reader.releaseLock();}
      if(!allowed()||offset!==len||!complete)return;
      const size=studioJpegSize(bytes);
      if(!size||size[0]!==target.width||size[1]!==target.height)return;
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(!allowed()||digest!==target.id)return;
      const jpeg=encodeStudioAlbumJpeg(bytes);
      if(jpeg&&allowed()&&this.wanted){this.image={...this.wanted,jpeg};this.changed();}
    }catch{}finally{
      if(this.pending===controller){this.pending=null;this.retryAt=this.clock()+1000;}
    }
  }
}
