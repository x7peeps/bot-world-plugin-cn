import {COMPANION_CREDENTIALS_COPY} from './i18n-companion-credentials.ts';
import {COMPANION_SECRET,safeCompanionSecret} from './local-integration-settings.ts';
import type {UiLocale} from '../src/types.ts';

export type CredentialsUiHost={
  feature:()=>Promise<boolean>;
  write:(key:string,value:string)=>Promise<void>;
  remove:(key:string)=>Promise<void>;
  invalidate:()=>Promise<unknown>;
};
export function buildCredentialsControl(locale:UiLocale,host:CredentialsUiHost,allowed:()=>boolean,onChange:()=>void){
  const s=COMPANION_CREDENTIALS_COPY[locale],section=document.createElement('details'),summary=document.createElement('summary'),
    note=document.createElement('p'),input=document.createElement('input'),label=document.createElement('label'),
    save=document.createElement('button'),remove=document.createElement('button'),status=document.createElement('p');
  section.className='bw-live-credential-settings';
  summary.textContent=s.title;note.textContent=s.note;label.textContent=s.label;
  input.type='password';input.autocomplete='off';input.spellcheck=false;input.maxLength=252;
  input.setAttribute('aria-label',s.label);label.append(input);
  save.type=remove.type='button';save.textContent=s.save;remove.textContent=s.remove;
  status.setAttribute('role','status');
  let busy=false;
  const update=async(ev:MouseEvent,clear:boolean)=>{
    if(!ev.isTrusted||busy||!allowed()||document.hidden)return;
    const secret=clear?null:safeCompanionSecret(input.value);
    input.value='';
    if(!clear&&!secret){status.textContent=s.invalid;return;}
    busy=true;save.disabled=remove.disabled=true;
    try{
      if(!await host.feature()||!allowed()||document.hidden){status.textContent=s.unsupported;return;}
      if(clear)await host.remove(COMPANION_SECRET);else await host.write(COMPANION_SECRET,secret!);
      await host.invalidate();onChange();
      status.textContent=clear?s.removed:s.saved;
    }catch{status.textContent=s.failed;}
    finally{busy=false;save.disabled=remove.disabled=false;}
  };
  save.addEventListener('click',e=>void update(e,false));
  remove.addEventListener('click',e=>void update(e,true));
  section.addEventListener('toggle',()=>{if(!section.open)input.value='';});
  section.append(summary,note,label,save,remove,status);return section;
}
