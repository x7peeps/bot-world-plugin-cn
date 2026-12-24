import type {UiLocale} from '../src/types.ts';
import {SHOWCASE_CONTROL_COPY} from './i18n-showcase-control.ts';
import {setTooltip} from './tooltip.ts';

type View={locale:UiLocale;visible:boolean;enabled:boolean;hasCards:boolean};
/** Attached to the original operator toolbar. Never mount inside a scene. */
export class ShowcaseControl{
 private readonly button=document.createElement('button');
 private busy=false;
 private failed=false;
 private lastEnabled:boolean|undefined;
 constructor(anchor:HTMLButtonElement,private readonly view:()=>View,private readonly save:(enabled:boolean)=>Promise<boolean>,mount?:HTMLElement){
  this.button.type='button';
  this.button.className='bw-live-toolbar-btn bw-showcase-control';
  this.button.hidden=true;
  if(mount)mount.append(this.button);else anchor.after(this.button);
  this.button.addEventListener('click',async event=>{
   if(!event.isTrusted||this.busy||this.button.hidden||document.hidden||!document.hasFocus())return;
   const current=this.view();
   if(!current.visible||current.enabled!==this.lastEnabled){this.sync();return;}
   this.busy=true;this.failed=false;this.sync();
   try{this.failed=!await this.save(!current.enabled);}
   catch{this.failed=true;}
   finally{this.busy=false;this.sync();}
  });
 }
 sync(){
  const {visible,locale,enabled,hasCards}=this.view(),c=SHOWCASE_CONTROL_COPY[locale],b=this.button;
  if(this.lastEnabled!==enabled)this.failed=false;
  this.lastEnabled=enabled;
  b.hidden=!visible;b.disabled=this.busy;
  const action=enabled?(hasCards?c.disable:c.empty):c.enable;
  const label=this.busy?c.saving:this.failed?c.failed:action;
  const tip=enabled?c.hide:c.expose;
  if(b.textContent!==label)b.textContent=label;
  b.setAttribute('aria-label',action+' · '+tip);
  b.setAttribute('aria-pressed',String(enabled));
  setTooltip(b,tip);
 }
}
