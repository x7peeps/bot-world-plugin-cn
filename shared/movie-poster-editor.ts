import {MOVIE_BILLBOARDS_COPY} from './i18n-movie-billboards.ts';
import {MOVIE_POSTER_SLOTS,MOVIE_POSTER_TITLE_MAX,posterTitle,type MoviePosterCommand,type MoviePosterDisplay} from './movie-poster-store.ts';
import {importLocalMoviePoster} from './movie-poster-import.ts';
import {el} from './dom.ts';
import type {UiLocale} from '../src/types.ts';

/** Only mounted by the existing private Creator Studio. Never imported by the capture scene. */
export function moviePosterEditor(locale:UiLocale,initial:MoviePosterDisplay|null|undefined,send:(cmd:MoviePosterCommand)=>Promise<boolean>):HTMLElement{
  const copy=MOVIE_BILLBOARDS_COPY[locale];
  const section=el('section',{className:'bw-creator-section'},el('div',{className:'bw-modal-title'},copy.editorTitle),el('p',null,copy.editorNote));
  for(const slot of MOVIE_POSTER_SLOTS){
    const previous=initial?.[slot];
    const title=el('input',{type:'text',className:'bw-input',ariaLabel:copy.title+' · '+copy[slot].title,maxLength:MOVIE_POSTER_TITLE_MAX,value:previous?previous.title:copy[slot].title});
    const file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',ariaLabel:copy.select+' · '+copy[slot].title});
    const approved=el('input',{type:'checkbox',ariaLabel:copy.approve});
    const setDefault=el('input',{type:'checkbox',ariaLabel:copy.makeDefault});
    const visible=el('input',{type:'checkbox',ariaLabel:copy.visible+' · '+copy[slot].title});visible.checked=previous!==false;
    const status=el('div',{role:'status'});
    let busy=false;
    async function save(cmd:MoviePosterCommand):Promise<boolean>{
      if(!section.isConnected)return false;
      try{const ok=await send(cmd);status.textContent=ok?copy.saved:copy.failed;return ok;}catch{status.textContent=copy.failed;return false;}
    }
    const button=(label:string,act:()=>void)=>el('button',{type:'button',className:'bw-btn',onClick:(ev)=>{if(ev.isTrusted&&!busy)act();}},label);
    const label=(child:HTMLElement,text:string)=>el('label',null,child,text);
    visible.addEventListener('change',ev=>{if(ev.isTrusted&&!busy){const enabled=visible.checked;void save({op:'visibility',slot,enabled}).then(ok=>{if(!ok)visible.checked=!enabled;});}});
    const importer=button(copy.import,()=>{
      const f=file.files?.[0],nextTitle=title.value.trim();
      if(!f||!approved.checked||!posterTitle(nextTitle)){status.textContent=copy.failed;return;}
      busy=true;void importLocalMoviePoster(f).then(async pixels=>{
        if(!pixels||!section.isConnected||!approved.checked){status.textContent=copy.failed;return;}
        if(await save({op:'import',slot,poster:{approved:true,title:nextTitle,pixels},makeDefault:setDefault.checked})){visible.checked=true;file.value='';approved.checked=false;setDefault.checked=false;}
      }).catch(()=>{status.textContent=copy.failed;}).finally(()=>{busy=false;});
    });
    section.append(el('fieldset',null,el('legend',null,copy[slot].title),label(title,copy.title),file,
      label(approved,copy.approve),label(setDefault,copy.makeDefault),
      el('div',{className:'bw-creator-row'},importer,button(copy.rename,()=>{
        if(!approved.checked||!posterTitle(title.value.trim())){status.textContent=copy.failed;return;}
        void save({op:'rename',slot,title:title.value.trim()}).then(ok=>{if(ok)approved.checked=false;});
      }),button(copy.restore,()=>{void save({op:'restore',slot}).then(ok=>{if(ok)visible.checked=true;});})),
      label(visible,copy.visible),button(copy.clear,()=>{void save({op:'clear',slot});}),status));
  }
  return section;
}
