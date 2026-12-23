import {LIVE_CAPTURE_MENU_COPY} from './i18n-live-capture-menu.ts';
import {attachTooltips,type TooltipController} from './tooltip.ts';
import type {UiLocale} from '../src/types.ts';

export const LIVE_TOOLBAR_HIDE_MS=1800;

/** Relocate the original toolbar DOM. Do not duplicate its controls or state,
 * and do not reserve a single pixel of office content for the collapsed toolbar. */
export class QuietLiveToolbar {
  private readonly pocket=document.createElement('div');
  private readonly hot=document.createElement('button');
  private marker:Comment|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private hover=false;
  private keyboard=false;
  private hold=false;
  private mounted=false;
  private mountedAt=0;
  private liveTooltip:TooltipController|null=null;
  private locale:UiLocale|undefined;
  constructor(private readonly scene:HTMLDialogElement,private readonly toolbar:HTMLElement){
    this.pocket.className='bw-live-quiet-toolbar';
    this.pocket.dataset.quietToolbar='1';
    this.hot.type='button';this.hot.className='bw-live-toolbar-hotzone';
    const hit=()=>{this.hover=true;this.reveal();};
    // Ignore a synthetic enter when the toolbar is reparented directly under
    // a stationary pointer at modal open. A real move or intentional click works immediately.
    const enter=(e:PointerEvent)=>{if(e.isTrusted&&performance.now()-this.mountedAt>=120)hit();};
    this.hot.addEventListener('pointerenter',enter);
    this.hot.addEventListener('pointerover',enter);
    this.hot.addEventListener('pointermove',hit);
    this.hot.addEventListener('pointerleave',(e)=>{if(!this.pocket.contains(e.relatedTarget as Node)){this.hover=false;this.schedule();}});
    this.hot.addEventListener('click',()=>{this.reveal();this.schedule();});
    this.hot.addEventListener('focus',()=>{if(this.keyboard)this.reveal();});
    this.pocket.addEventListener('pointerenter',()=>{if(this.pocket.dataset.open==='true'){this.hover=true;this.reveal();}});
    this.pocket.addEventListener('pointerleave',()=>{this.hover=false;this.schedule();});
    this.pocket.addEventListener('pointerdown',()=>{this.keyboard=false;});
    this.pocket.addEventListener('focusin',()=>{if(this.keyboard)this.reveal();});
    this.pocket.addEventListener('focusout',()=>queueMicrotask(()=>this.schedule()));
    document.addEventListener('keydown',this.onKey,true);
    this.scene.append(this.hot,this.pocket);
    this.hot.hidden=this.pocket.hidden=true;
  }
  setLocale(locale:UiLocale){
    if(this.locale!==locale)this.liveTooltip?.hide(false);
    this.locale=locale;
    this.hot.setAttribute('aria-label',LIVE_CAPTURE_MENU_COPY[locale].showTools);
  }
  mount(locale:UiLocale){
    if(this.mounted||!this.toolbar.parentNode)return;
    this.setLocale(locale);this.marker=document.createComment('original-toolbar-slot');
    this.toolbar.before(this.marker);this.pocket.append(this.toolbar);
    // Reparenting also moves the toolbar outside the ordinary #app listener.
    this.liveTooltip=attachTooltips(this.pocket,{portal:this.scene});
    this.mounted=true;this.mountedAt=performance.now();this.hot.hidden=this.pocket.hidden=false;
    this.hide();
  }
  unmount(){
    this.hide();this.liveTooltip?.dispose();this.liveTooltip=null;
    this.mounted=false;this.hover=false;this.keyboard=false;this.hold=false;
    if(this.marker){this.marker.replaceWith(this.toolbar);this.marker=null;}
    this.hot.hidden=this.pocket.hidden=true;
  }
  setMenuOpen(open:boolean){this.hold=open;if(open)this.reveal();else this.schedule();}
  dispose(){this.unmount();document.removeEventListener('keydown',this.onKey,true);this.hot.remove();this.pocket.remove();}
  private readonly onKey=(e:KeyboardEvent)=>{
    if(!this.mounted||!this.scene.open||e.defaultPrevented)return;
    // Reparenting can legitimately leave focus at BODY after mouse use.
    // Still reveal on keyboard, but never intercept another open dialog.
    const focused=e.target instanceof Element?e.target.closest('dialog'):null;
    if(focused&&focused!==this.scene||
      Array.from(document.querySelectorAll('dialog[open]')).some(d=>d!==this.scene))return;
    if((e.key==='Alt'||e.key==='ArrowDown'&&e.altKey)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
      e.preventDefault();this.keyboard=true;this.reveal();this.hot.focus({preventScroll:true});
    }else if(e.key==='Tab'){
      this.keyboard=true;this.reveal();this.schedule();
    }
  };
  private reveal(){
    if(!this.mounted)return;
    this.cancel();this.pocket.dataset.open='true';
  }
  private hide(){this.cancel();this.liveTooltip?.hide(false);this.pocket.dataset.open='false';}
  private cancel(){if(this.timer!==null)clearTimeout(this.timer);this.timer=null;}
  private schedule(){
    if(!this.mounted||this.hold||this.hover||this.keyboard&&
      (this.pocket.contains(document.activeElement)||document.activeElement===this.hot))return;
    this.cancel();
    this.timer=setTimeout(()=>this.hide(),LIVE_TOOLBAR_HIDE_MS);
  }
}
