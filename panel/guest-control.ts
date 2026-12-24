import type {UiLocale} from '../src/types.ts';
import {LIVE_CONTENT_COPY} from '../shared/i18n-live-content.ts';
import {GUEST_CONTROL_COPY} from './i18n-guest-control.ts';
import {setTooltip} from '../shared/tooltip.ts';

type GuestView={locale:UiLocale;visible:boolean;enabled:boolean;anonymous?:boolean;capacity?:20|30;confirmed:boolean};
type GuestCommand={enabled:boolean;capacity?:20|30};
/** This operator-only control never grants room interaction consent. */
export class GuestControl{
 private readonly action=document.createElement('button');
 private readonly limit=document.createElement('select');
 private readonly hide=document.createElement('button');
 private busy=false;
 private failed=false;
 private previous:GuestView|null=null;
 constructor(anchor:HTMLButtonElement,private view:()=>GuestView,save:(cmd:GuestCommand)=>Promise<boolean>,confirmRoom:()=>void,mount?:HTMLElement){
  const button=this.action,limit=this.limit;
  button.type='button';button.setAttribute('data-live-guest-action','consent');limit.setAttribute('data-live-guest-action','limit');button.className='bw-live-toolbar-btn bw-showcase-control';
  limit.className='bw-live-toolbar-btn';
  for(const value of ['20','30']){
   const option=document.createElement('option');option.value=value;option.textContent=value;limit.append(option);
  }
  button.hidden=limit.hidden=true;limit.value='20';
    this.hide.type='button';this.hide.className='bw-live-toolbar-btn';this.hide.hidden=true;
  this.hide.addEventListener('click',async event=>{
   if(!event.isTrusted||this.busy||this.hide.hidden||document.hidden||!document.hasFocus()||!view().anonymous)return;
   this.busy=true;try{await save({enabled:false});}catch{this.failed=true;}finally{this.busy=false;this.sync();}
  });
  if(mount)mount.append(button,limit,this.hide);else anchor.after(button,limit,this.hide);
  button.addEventListener('click',async event=>{
   if(!event.isTrusted||this.busy||button.hidden||document.hidden||!document.hasFocus())return;
   const current=view();
   if(!this.previous||current.enabled!==this.previous.enabled){this.sync();return;}
   if(!current.enabled){
    if(!current.visible||current.confirmed!==this.previous.confirmed){this.sync();return;}
    if(!current.confirmed){confirmRoom();return;}
   }
   const cmd:GuestCommand=current.enabled?{enabled:false}:{enabled:true,capacity:limit.value==='30'?30:20};
   this.busy=true;this.failed=false;this.sync();
   try{this.failed=!await save(cmd);}
   catch{this.failed=true;}
   finally{this.busy=false;this.sync();}
  });
 }
 sync(){
  const state=this.view(),{visible,locale,enabled,confirmed}=state,c=GUEST_CONTROL_COPY[locale],b=this.action;
  if(this.previous?.enabled!==enabled||this.previous?.confirmed!==confirmed)this.failed=false;
  if(enabled)this.limit.value=state.capacity===30?'30':'20';
  else if(!visible||!confirmed||this.previous?.enabled)this.limit.value='20';
  this.previous={...state};
  b.hidden=!visible&&!enabled;b.disabled=this.busy;
  this.hide.hidden=!visible||!state.anonymous||enabled;this.hide.disabled=this.busy;this.hide.textContent=LIVE_CONTENT_COPY[locale].hideVisitors;
  this.limit.hidden=!enabled&&(!visible||!confirmed);this.limit.disabled=this.busy||enabled;
  this.limit.setAttribute('aria-label',c.capacity);setTooltip(this.limit,c.capacity);
  const action=enabled?c.clear:confirmed?c.enable:c.confirm;
  const label=this.busy?c.saving:this.failed?c.failed:action;
  const hint=enabled?c.clearHint:confirmed?c.showHint:c.confirm+' · '+c.showHint;
  if(b.textContent!==label)b.textContent=label;
  b.setAttribute('aria-label',label+' · '+hint);
  b.setAttribute('aria-pressed',String(enabled));setTooltip(b,hint);
 }
}
