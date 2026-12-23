import {DEFAULT_PHOTO_STUDIO,PHOTO_STUDIO_SCENES,freezePhotoStudio,isPhotoStudioScene,type PhotoStudioSetting} from './photo-studio-backdrops.ts';
import type {UiLocale} from '../src/types.ts';
import {el} from './dom.ts';
import {PHOTO_MEDIA_COPY,PHOTO_STUDIO_COPY} from './i18n-photo-scene.ts';
import {withLocalStillImage} from './movie-poster-import.ts';
import {LIVE_REPLY_MAX} from './live-reply-policy.ts';
import {PHOTO_PIXELS_W,PHOTO_PIXELS_H,PHOTO_PRODUCT_SLOTS,PHOTO_PRODUCT_TITLE_MAX,encodePhotoPixels,validPhotoDescription,readPhotoMedia,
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

/** Private Creator Studio only. Capture imports only the shared validated pixel web view. */
export function photoMediaEditor(locale:UiLocale,initial:PhotoMediaStore|undefined,send:(action:PhotoMediaCommand)=>Promise<boolean>):HTMLElement{
  const copy=PHOTO_MEDIA_COPY[locale],store=readPhotoMedia(initial);
  const section=el('section',{className:'bw-creator-section'},el('div',{className:'bw-modal-title'},copy.title),el('p',null,copy.note));
  const status=el('div',{role:'status'});
  const modes=el('select',{className:'bw-input',ariaLabel:copy.display});
  for(const name of ['demo','custom','off'] as const)modes.append(el('option',{value:name},copy[name]));
  modes.value=store.mode;
  let busy=false;
  async function commit(command:PhotoMediaCommand){
    if(!section.isConnected)return false;
    try{const ok=await send(command);status.textContent=ok?copy.status:copy.failure;return ok;}
    catch{status.textContent=copy.failure;return false;}
  }
  modes.addEventListener('change',ev=>{
    if(!ev.isTrusted||busy){modes.value=store.mode;return;}
    const mode=modes.value as PhotoMediaMode;busy=true;
    void commit({op:'mode',mode}).then(ok=>{if(!ok)modes.value=store.mode;}).finally(()=>{busy=false;});
  });
  section.append(el('label',null,copy.display,modes));
  const studio=PHOTO_STUDIO_COPY[locale],background=el('select',{className:'bw-input bw-photo-background-select',ariaLabel:studio.backdrop});
  let current:PhotoStudioSetting=store.studio??DEFAULT_PHOTO_STUDIO;
  const optionFor=(p:PhotoStudioSetting)=>p.mode==='fixed'?'fixed:'+p.scene:p.mode;
  background.append(el('option',{value:'auto'},studio.auto),el('option',{value:'paused'},studio.pause));
  for(const scene of PHOTO_STUDIO_SCENES)background.append(el('option',{value:'fixed:'+scene},studio.fixed+' · '+studio[scene]));
  background.value=optionFor(current);
  background.addEventListener('change',ev=>{
    if(!ev.isTrusted||busy){background.value=optionFor(current);return;}
    const value=background.value,key=value.slice(6);
    const setting:PhotoStudioSetting|null=value==='auto'?DEFAULT_PHOTO_STUDIO:
      value==='paused'?freezePhotoStudio(current,Date.now()):
      value.startsWith('fixed:')&&isPhotoStudioScene(key)?{mode:'fixed',scene:key}:null;
    if(!setting){background.value=optionFor(current);return;}
    busy=true;void commit({op:'studio',setting}).then(ok=>{if(ok)current=setting;else background.value=optionFor(current);})
      .finally(()=>{busy=false;});
  });
  section.append(el('label',null,studio.backdrop,background),el('small',null,studio.note));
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
  section.append(field(null),...PHOTO_PRODUCT_SLOTS.map(field),status);
  return section;
}
