import type {StudioAlbumView} from './studio-photo-album.ts';
import {DEFAULT_PHOTO_STUDIO,PHOTO_STUDIO_SCENES,PHOTO_STUDIO_CUSTOM,STUDIO_PIXELS_W,STUDIO_PIXELS_H,STUDIO_MIN_INTERVAL,STUDIO_MAX_INTERVAL,freezePhotoStudio,isPhotoStudioRef,studioStillContain,studioInterval,studioIntervalValid,studioPlaylist,encodeStudioPixels,decodeStudioPixels,type PhotoStudioRef,type PhotoStudioSetting,type StudioArtwork} from './photo-studio-backdrops.ts';
import type {UiLocale} from '../src/types.ts';
import {el} from './dom.ts';
import {LIVE_CONTENT_COPY} from './i18n-live-content.ts';
import {PHOTO_MEDIA_COPY,PHOTO_STUDIO_COPY,PHOTO_ALBUM_COPY} from './i18n-photo-scene.ts';
import {withLocalStillImage} from './movie-poster-import.ts';
import {LIVE_REPLY_MAX} from './live-reply-policy.ts';
import {PHOTO_PIXELS_W,PHOTO_PIXELS_H,PHOTO_PRODUCT_SLOTS,PHOTO_PRODUCT_TITLE_MAX,encodePhotoPixels,validPhotoDescription,readPhotoMedia,applyPhotoMedia,readPhotoCatalog,PHOTO_CATALOG_LIMIT,
  type PhotoMediaMode,type PhotoMediaCommand,type PhotoMediaStore,type PhotoProductSlot} from './photo-media.ts';

export function photographLocalStill(file:Blob):Promise<string|null>{
  return withLocalStillImage(file,img=>{
    const canvas=document.createElement('canvas');canvas.width=PHOTO_PIXELS_W;canvas.height=PHOTO_PIXELS_H;
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    const scale=Math.min(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight);
    const width=Math.max(1,Math.round(img.naturalWidth*scale)),height=Math.max(1,Math.round(img.naturalHeight*scale));
    ctx.fillStyle='#292631';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;ctx.drawImage(img,(canvas.width-width)/2,(canvas.height-height)/2,width,height);
    return encodePhotoPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  });
}

/** Reuse the bounded local raster validator; retain only a fixed canvas of opaque pixels. */
export function photographStudioStill(file:Blob):Promise<string|null>{
  return withLocalStillImage(file,img=>{
    const contained=studioStillContain(img.naturalWidth,img.naturalHeight);if(!contained)return null;
    const canvas=document.createElement('canvas');canvas.width=STUDIO_PIXELS_W;canvas.height=STUDIO_PIXELS_H;
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    ctx.fillStyle='#211f2c';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;ctx.drawImage(img,...contained);
    return encodeStudioPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data);
  });
}
function artworkThumbnail(art:StudioArtwork,name:string){
  const c=el('canvas',{role:'img',ariaLabel:name});c.width=STUDIO_PIXELS_W;c.height=STUDIO_PIXELS_H;
  c.style.width='90px';c.style.height='45px';c.style.imageRendering='pixelated';
  const pixels=decodeStudioPixels(art.pixels),ctx=c.getContext('2d');
  if(ctx&&pixels){const data=ctx.createImageData(STUDIO_PIXELS_W,STUDIO_PIXELS_H);data.data.set(pixels);ctx.putImageData(data,0,0);}
  return c;
}

/** Private Creator Studio only. Capture imports only the shared validated pixel web view. */
export function photoMediaEditor(locale:UiLocale,initial:PhotoMediaStore|undefined,send:(action:PhotoMediaCommand)=>Promise<boolean>,albumConfigured=false,albumView?:StudioAlbumView):HTMLElement{
  const copy=PHOTO_MEDIA_COPY[locale];let store=readPhotoMedia(initial);
  const section=el('section',{className:'bw-creator-section'},el('div',{className:'bw-modal-title'},copy.title),el('p',null,copy.note));
  const status=el('div',{role:'status'});
  const modes=el('select',{className:'bw-input',ariaLabel:copy.display});
  for(const name of ['demo','custom','off'] as const)modes.append(el('option',{value:name},copy[name]));
  modes.value=store.mode;
  let busy=false;
  async function commit(command:PhotoMediaCommand){
    if(!section.isConnected)return false;
    try{const ok=await send(command);if(ok)store=applyPhotoMedia(store,command);status.textContent=ok?copy.status:copy.failure;return ok;}
    catch{status.textContent=copy.failure;return false;}
  }
  modes.addEventListener('change',ev=>{
    if(!ev.isTrusted||busy){modes.value=store.mode;return;}
    const mode=modes.value as PhotoMediaMode;busy=true;
    void commit({op:'mode',mode}).then(ok=>{if(!ok)modes.value=store.mode;}).finally(()=>{busy=false;});
  });
  section.append(el('label',null,copy.display,modes));
  const studio=PHOTO_STUDIO_COPY[locale],studioPanel=el('fieldset',{className:'bw-photo-led-editor'},el('legend',null,studio.backdrop),el('small',null,studio.note));
  let backdropState=store;
  const albumControls=el('div',null),controls=el('div',null),playlist=el('div',{className:'bw-photo-led-playlist'});
  const file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',ariaLabel:studio.importScene});
  const approve=el('input',{type:'checkbox',ariaLabel:studio.approveScene});
  const localButton=(label:string,action:()=>void,disabled=false,ariaLabel?:string)=>el('button',{type:'button',className:'bw-btn',disabled,ariaLabel,
    onClick:ev=>{if(ev.isTrusted&&!busy)action();}},label);
  const options=(setting:PhotoStudioSetting)=>({...(setting.intervalSec!==undefined?{intervalSec:setting.intervalSec}:{}),...(setting.playlist?{playlist:setting.playlist}:{})});
  const applyStudio=async(command:PhotoMediaCommand)=>{
    if(await commit(command)){backdropState=applyPhotoMedia(backdropState,command);if(albumConfigured&&command.op==='studio')backdropState={...backdropState,album:{mode:'manual'}};refreshStudio();return true;}
    return false;
  };
  const change=(command:PhotoMediaCommand)=>{
    if(busy)return;busy=true;void applyStudio(command).finally(()=>{busy=false;refreshStudio();});
  };
  function refreshStudio(){
    controls.replaceChildren();playlist.replaceChildren();albumControls.replaceChildren();
    const albumCopy=PHOTO_ALBUM_COPY[locale],albumMode=backdropState.album?.mode??'auto';
    if(albumConfigured){
      albumControls.append(el('div',{className:'bw-modal-title'},albumCopy.title),el('small',null,albumCopy.note),
        el('p',{role:'status'},albumMode==='manual'?albumCopy.manual:albumMode==='paused'?albumCopy.paused:albumView?albumCopy[albumView.kind]:albumCopy.waiting),
        el('div',{className:'bw-creator-row'},localButton(albumCopy.auto,()=>change({op:'albumMode',mode:'auto'}),albumMode==='auto'),
          localButton(albumCopy.pause,()=>change({op:'albumMode',mode:'paused'}),albumMode!=='auto'||albumView?.kind!=='ready'),
          localButton(albumCopy.manual,()=>change({op:'albumMode',mode:'manual'}),albumMode==='manual')));
    }else albumControls.append(el('small',null,albumCopy.unconfigured));
    const current=backdropState.studio??DEFAULT_PHOTO_STUDIO;
    const list=studioPlaylist(current),available:PhotoStudioRef[]=[...PHOTO_STUDIO_SCENES,...PHOTO_STUDIO_CUSTOM.filter(key=>!!backdropState.studioArt?.[key])];
    const select=el('select',{className:'bw-input bw-photo-background-select',ariaLabel:studio.backdrop});
    select.append(el('option',{value:'auto'},studio.auto),el('option',{value:'paused'},studio.pause));
    for(const scene of available)select.append(el('option',{value:'fixed:'+scene},studio.fixed+' · '+studio[scene]));
    select.value=current.mode==='fixed'?'fixed:'+current.scene:current.mode;
    select.addEventListener('change',ev=>{
      if(!ev.isTrusted||busy){refreshStudio();return;}
      const value=select.value,key=value.slice(6);
      const setting:PhotoStudioSetting|null=value==='auto'?{mode:'auto',...options(current)}:value==='paused'?freezePhotoStudio(current,Date.now()):
        value.startsWith('fixed:')&&isPhotoStudioRef(key)&&available.includes(key)?{mode:'fixed',scene:key,...options(current)}:null;
      if(setting)change({op:'studio',setting});else refreshStudio();
    });
    const interval=el('input',{className:'bw-input',type:'number',min:String(STUDIO_MIN_INTERVAL),max:String(STUDIO_MAX_INTERVAL),step:'1',value:String(studioInterval(current)),ariaLabel:studio.interval});
    const applyInterval=()=>{
      if(busy)return;
      if(!studioIntervalValid(Number(interval.value))){status.textContent=studio.badInterval;return;}
      change({op:'studio',setting:{...current,intervalSec:Number(interval.value)}});
    };
    interval.addEventListener('keydown',ev=>{if(ev.isTrusted&&ev.key==='Enter'){ev.preventDefault();applyInterval();}});
    controls.append(el('label',null,studio.mode,select),el('div',{className:'bw-creator-row'},
      el('label',null,studio.interval,interval),localButton(studio.applyInterval,applyInterval,false,studio.applyInterval)),
      el('small',null,studio.intervalNote),localButton(studio.restore,()=>change({op:'studio',setting:DEFAULT_PHOTO_STUDIO})));
    playlist.append(el('p',null,studio.order));
    const reorder=(index:number,offset:number)=>{const next=[...list];[next[index],next[index+offset]]=[next[index+offset],next[index]];change({op:'studio',setting:{...current,playlist:next}});};
    for(const key of [...list,...available.filter(x=>!list.includes(x))]){
      const index=list.indexOf(key),included=index>=0;
      const check=el('input',{type:'checkbox',disabled:included&&list.length===1,ariaLabel:studio.include+' · '+studio[key]});
      check.checked=included;
      check.addEventListener('change',ev=>{
        if(!ev.isTrusted||busy){refreshStudio();return;}
        const next=check.checked?[...list,key]:list.filter(x=>x!==key);
        if(next.length)change({op:'studio',setting:{...current,playlist:next}});else refreshStudio();
      });
      const row=el('div',{className:'bw-creator-row'},el('label',null,check,studio[key]));
      const art=key.startsWith('custom-')?backdropState.studioArt?.[key as typeof PHOTO_STUDIO_CUSTOM[number]]:undefined;
      if(art)row.append(artworkThumbnail(art,studio[key]));
      if(included)row.append(localButton('↑',()=>reorder(index,-1),index===0,studio.up+' · '+studio[key]),
        localButton('↓',()=>reorder(index,1),index===list.length-1,studio.down+' · '+studio[key]));
      if(art)row.append(localButton(studio.deleteScene,()=>change({op:'studioArt',slot:key as typeof PHOTO_STUDIO_CUSTOM[number],image:null})));
      playlist.append(row);
    }
  }
  const saveScene=localButton(studio.importScene,()=>{
    const picked=file.files?.[0],slot=PHOTO_STUDIO_CUSTOM.find(key=>!backdropState.studioArt?.[key]);
    if(!slot){status.textContent=studio.full;return;}
    if(!picked||!approve.checked){status.textContent=copy.failure;return;}
    busy=true;void photographStudioStill(picked).then(async pixels=>{
      if(!pixels||!section.isConnected||!approve.checked||file.files?.[0]!==picked){status.textContent=copy.failure;return;}
      if(await applyStudio({op:'studioArt',slot,image:{approved:true,pixels}})){file.value='';approve.checked=false;}
    }).catch(()=>{status.textContent=copy.failure;}).finally(()=>{busy=false;refreshStudio();});
  });
  studioPanel.append(albumControls,controls,playlist,file,el('label',null,approve,studio.approveScene),saveScene);
  section.append(studioPanel);refreshStudio();
  const field=(slot:PhotoProductSlot|null)=>{
    const heading=slot===null?copy.gallery:copy.product+' '+(slot+1),old=slot===null?store.gallery:store.products[slot];
    const file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',ariaLabel:copy.file+' · '+heading});
    const approved=el('input',{type:'checkbox',ariaLabel:copy.approval+' · '+heading});
    const title=el('input',{type:'text',className:'bw-input',ariaLabel:copy.name+' · '+heading,maxLength:PHOTO_PRODUCT_TITLE_MAX,
      value:slot===null?'':store.products[slot]?.title??''});
    const intro=el('input',{type:'text',className:'bw-input',ariaLabel:copy.intro+' · '+heading,maxLength:LIVE_REPLY_MAX,
      value:slot===null?'':store.products[slot]?.intro??''});
    const button=(label:string,act:()=>void)=>el('button',{type:'button',className:'bw-btn',
      onClick:ev=>{if(ev.isTrusted&&!busy)act();}},label);
    const save=button(copy.save,()=>{
      const picked=file.files?.[0],name=title.value.trim(),line=intro.value.trim();
      if(!picked||!approved.checked||slot!==null&&!validPhotoDescription(name,line)){status.textContent=copy.failure;return;}
      busy=true;
      void photographLocalStill(picked).then(async pixels=>{
        if(!pixels||!section.isConnected||!approved.checked){status.textContent=copy.failure;return;}
        if(await commit(slot===null?{op:'gallery',image:{approved:true,pixels}}:
          {op:'product',slot,value:{approved:true,pixels,title:name,intro:line}})){
          file.value='';approved.checked=false;
        }
      }).catch(()=>{status.textContent=copy.failure;}).finally(()=>{busy=false;});
    });
    const remove=button(slot===null?copy.removeGallery:copy.remove,()=>{
      busy=true;void commit(slot===null?{op:'gallery',image:null}:{op:'product',slot,value:null}).finally(()=>{busy=false;});
    });
    const row=el('fieldset',null,el('legend',null,heading+' · '+(old?copy.ready:copy.empty)),file);
    if(slot!==null)row.append(el('label',null,copy.name,title),el('label',null,copy.intro,intro));
    row.append(el('label',null,approved,copy.approval),el('div',{className:'bw-creator-row'},save,old?remove:null));
    return row;
  };
  const catalog=LIVE_CONTENT_COPY[locale];
  const json=el('input',{type:'file',accept:'.json,application/json',ariaLabel:catalog.catalog});
  const catalogApprove=el('input',{type:'checkbox',ariaLabel:copy.approval});
  const saveCatalog=el('button',{type:'button',className:'bw-btn',onClick:ev=>{
    if(!ev.isTrusted||busy)return;
    const picked=json.files?.[0];
    if(!picked||picked.size>PHOTO_CATALOG_LIMIT||!catalogApprove.checked){status.textContent=catalog.catalogFailure;return;}
    busy=true;void picked.text().then(async text=>{
      if(!section.isConnected||!catalogApprove.checked||json.files?.[0]!==picked)return;
      const products=readPhotoCatalog(JSON.parse(text));
      if(products===null){status.textContent=catalog.catalogFailure;return;}
      if(await commit({op:'catalog',products})){json.value='';catalogApprove.checked=false;modes.value='custom';productRows.replaceChildren(...PHOTO_PRODUCT_SLOTS.map(field));}
    }).catch(()=>{status.textContent=catalog.catalogFailure;}).finally(()=>{busy=false;});
  }},catalog.catalog);
  const catalogField=el('fieldset',null,el('legend',null,catalog.catalog),el('small',null,catalog.catalogNote),json,el('label',null,catalogApprove,copy.approval),saveCatalog);
  const productRows=el('div',null,...PHOTO_PRODUCT_SLOTS.map(field));
  section.append(field(null),catalogField,productRows,status);
  return section;
}
