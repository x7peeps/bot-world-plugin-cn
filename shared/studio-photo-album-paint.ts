import {PHOTO_STUDIO_GEOMETRY} from './photo-studio-backdrops.ts';
import {PHOTO_ALBUM_COPY} from './i18n-photo-scene.ts';
import {readStudioAlbumView,hasStudioAlbumImage,studioAlbumContain,STUDIO_ALBUM_FADE_MS,type StudioAlbumView,type StudioAlbumImage} from './studio-photo-album.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

type Schedule=Readonly<{animating:boolean;nextWakeAt:number}>;
/** A single decoded frame per stage. Retire its pixels immediately on absent,
 * invalid, changed or expired approval; fade from the dark LED matte instead
 * of retaining a previous photograph across a source/permission boundary. */
export class StudioPhotoAlbumPainter{
  private lastRaw:unknown=undefined;
  private view:StudioAlbumView|null=null;
  private image:HTMLImageElement|null=null;
  private loading:HTMLImageElement|null=null;
  private generation=0;
  private loadedAt=0;
  private failed=false;
  constructor(private readonly invalidate:()=>void){}
  private discard(){
    this.generation++;
    for(const image of [this.loading,this.image])if(image){image.onload=null;image.onerror=null;image.removeAttribute('src');}
    this.image=null;this.loading=null;this.loadedAt=0;this.failed=false;
  }
  clear(){this.discard();this.lastRaw=undefined;this.view=null;}
  private update(raw:unknown,now:number){
    if(raw===this.lastRaw)return;
    this.lastRaw=raw;
    const old=this.view,next=readStudioAlbumView(raw,now);
    this.view=next;
    if(hasStudioAlbumImage(old)&&hasStudioAlbumImage(next)&&old.id===next.id&&old.jpeg===next.jpeg)return;
    this.discard();
    if(!hasStudioAlbumImage(next)||typeof Image==='undefined')return;
    const target=next,load=new Image(),generation=this.generation;this.loading=load;
    load.decoding='async';
    load.onload=()=>{
      if(generation!==this.generation||this.loading!==load)return;
      this.loading=null;
      const current=this.view;
      if(!hasStudioAlbumImage(current)||current.id!==target.id||current.expiresAt<=Date.now()||load.naturalWidth!==current.width||load.naturalHeight!==current.height){
        load.removeAttribute('src');this.failed=true;
      }else{this.image=load;this.loadedAt=Date.now();}
      this.invalidate();
    };
    load.onerror=()=>{if(generation===this.generation){this.loading=null;load.removeAttribute('src');this.failed=true;this.invalidate();}};
    load.src='data:image/jpeg;base64,'+next.jpeg;
  }
  paint(c:CanvasRenderingContext2D,anchor:OfficePoint,input:StudioAlbumView,locale:UiLocale,now:number,reduced:boolean):Schedule{
    this.update(input,now);let view=this.view;
    if(view&&(view.kind==='ready'||view.kind==='paused')&&view.expiresAt<=now){
      this.discard();this.view=view={kind:'offline'};
    }
    const [l,t,r,b]=PHOTO_STUDIO_GEOMETRY.backdrop,w=r-l,h=b-t,copy=PHOTO_ALBUM_COPY[locale];
    c.save();c.translate(...anchor);c.beginPath();c.rect(l,t,w,h);c.clip();
    c.fillStyle='#252631';c.fillRect(l,t,w,h);
    let animating=false,nextWakeAt=Infinity;
    if(view&&(view.kind==='ready'||view.kind==='paused')){
      nextWakeAt=view.expiresAt;
      if(this.image&&hasStudioAlbumImage(view)){
        const box=studioAlbumContain(view.width,view.height,w,h);
        if(box){
          const elapsed=Math.max(0,now-this.loadedAt),alpha=reduced?1:Math.min(1,elapsed/STUDIO_ALBUM_FADE_MS);
          if(alpha<1){animating=true;nextWakeAt=Math.min(nextWakeAt,this.loadedAt+STUDIO_ALBUM_FADE_MS);}
          c.save();c.globalAlpha*=alpha;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
          c.drawImage(this.image,l+box[0],t+box[1],box[2],box[3]);c.restore();
        }
      }else this.notice(c,l,t,w,h,this.failed?copy.offline:copy.loading);
    }else this.notice(c,l,t,w,h,view?.kind==='waiting'?copy.waiting:copy.offline);
    // Preserve the fixed three-panel hardware and original office scene.
    c.fillStyle='#171927a0';for(const x of [l+w/3,l+w*2/3])c.fillRect(x,t,1,h);
    c.fillStyle='#b8d6ff28';c.fillRect(l,t,w,1);c.restore();
    return {animating,nextWakeAt};
  }
  private notice(c:CanvasRenderingContext2D,l:number,t:number,w:number,h:number,text:string){
    c.fillStyle='#d2d5da';c.font='8px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,l+w/2,t+h/2,w-8);
  }
}
