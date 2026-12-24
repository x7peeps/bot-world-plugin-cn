import type {UiLocale,WorldSnapshot} from '../src/types.ts';
import type {OwnerVisit} from '../shared/owner-visit.ts';
import {liveOfficeCoworkerIds} from '../shared/live-office-model.ts';
import {OWNER_VISIT_COPY} from './i18n-owner-visit-control.ts';
import {setTooltip} from '../shared/tooltip.ts';

export function mapLiveVisit(snapshot:WorldSnapshot,visit?:OwnerVisit):OwnerVisit|undefined{
 if(!visit||!Number.isSafeInteger(visit.slot)||visit.slot<0||visit.slot>=snapshot.botOrder.length)return;
 const slot=liveOfficeCoworkerIds(snapshot).indexOf(snapshot.botOrder[visit.slot]);
 if(slot<0)return;
 return {slot,start:visit.start,at:visit.at};
}

type View={locale:UiLocale;visible:boolean;enabled:boolean};
export class OwnerVisitControl{
 private readonly button=document.createElement('button');
 private busy=false;
 private failed=false;
 private previous:boolean|undefined;
 constructor(anchor:HTMLButtonElement,private view:()=>View,save:(enabled:boolean)=>Promise<boolean>,mount?:HTMLElement){
  const button=this.button;
  button.type='button';button.className='bw-live-toolbar-btn bw-showcase-control';
  button.hidden=true;if(mount)mount.append(button);else anchor.after(button);
  button.addEventListener('click',async event=>{
   if(!event.isTrusted||this.busy||button.hidden||document.hidden||!document.hasFocus())return;
   const current=view();
   if(!current.visible||current.enabled!==this.previous){this.sync();return;}
   this.busy=true;this.failed=false;this.sync();
   try{this.failed=!await save(!current.enabled);}
   catch{this.failed=true;}
   finally{this.busy=false;this.sync();}
  });
 }
 sync(){
  const {visible,locale,enabled}=this.view(),c=OWNER_VISIT_COPY[locale],b=this.button;
  if(this.previous!==enabled)this.failed=false;
  this.previous=enabled;b.hidden=!visible;b.disabled=this.busy;
  const label=this.busy?c.saving:this.failed?c.failed:enabled?c.on:c.off;
  if(b.textContent!==label)b.textContent=label;
  b.setAttribute('aria-label',label+' · '+c.hint);b.setAttribute('aria-pressed',String(enabled));
  setTooltip(b,c.hint);
 }
}
