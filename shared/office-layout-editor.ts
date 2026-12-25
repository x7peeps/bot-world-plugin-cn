import {isDisplayId,type DisplayId} from './display-inventory.ts';
import type {DeskPropId,UiLocale} from '../src/types.ts';
import type {StartupRoomObjectId,LayoutPoint} from './office-layout.ts';
import {crossedLayoutDragThreshold} from './direct-layout-gesture.ts';
import {LAYOUT_COPY,layoutObjectLabel} from './i18n-office-layout.ts';
import {svgIcon} from './icons.ts';
import {setTooltip} from './tooltip.ts';
import {TOOLBAR_HINT_STATE} from './i18n-toolbar-hint.ts';
import {deskOrnamentPicker,type DeskPickerBot} from './desk-ornament-picker.ts';

type Direction=readonly [number,number];
type Host={
  active():boolean;allowed():boolean;toggle(on:boolean):void;items():readonly StartupRoomObjectId[];
  select(id:StartupRoomObjectId|null):void;current():StartupRoomObjectId|null;
  move(id:StartupRoomObjectId,by:Direction|null):boolean;
  canUndo():boolean;undo():boolean;
  stock?():readonly DisplayId[];store?(id:DisplayId):boolean;canRestore?():boolean;restore?():boolean;
  previewStock(id:DisplayId,client?:LayoutPoint):boolean;
  moveStock(by:Direction):boolean;finishStock():boolean;cancelStock():void;
  save?():Promise<boolean>;canRestoreLive?():boolean;restoreLive?():Promise<boolean>;
  deskBots?():readonly DeskPickerBot[];deskEquip?(botId:string,prop:DeskPropId):void;
};
function button(cls:string){const b=document.createElement('button');b.className=cls;b.type='button';return b;}
const stockGlyph:Partial<Record<DisplayId,string>>={'token-board':'▦','version-board':'▤','movie.owner':'▣','movie.cinema':'▣','showcase-board':'▧','display-rack':'▥',whiteboard:'▭','decor.cafe-west':'◉','decor.cafe-east':'◉','decor.roll-holder':'▤','decor.tree':'♠'};
/** Private, compact warehouse. No fixed edit bar: normal canvas pointers
 * drag placed objects directly. Inventory uses the same candidate validator
 * and one atomic drop; an invalid release leaves both maps unchanged. */
export class OfficeLayoutEditor {
  readonly root=document.createElement('div');
  readonly trigger=button('bw-btn bw-icon-btn bw-layout-toggle');
  private readonly drawer=document.createElement('div');
  private readonly heading=document.createElement('strong');
  private readonly stockGrid=document.createElement('div');
  private readonly empty=document.createElement('small');
  private readonly hint=document.createElement('small');
  private readonly controls=document.createElement('div');
  private readonly list=document.createElement('select');
  private readonly status=document.createElement('small');
  private readonly undo=button('bw-layout-undo');
  private readonly reset=button('bw-layout-reset');
  private readonly store=button('bw-layout-store');
  private readonly backup=button('bw-layout-restore');
  private readonly placed=document.createElement('small');
  private readonly placedStore=button('bw-layout-recall');
  private readonly tree=button('bw-layout-tree');
  private readonly save=button('bw-layout-save');
  private readonly recover=button('bw-layout-recover');
  private readonly desk=document.createElement('details');
  private readonly deskTitle=document.createElement('summary');
  private readonly deskList=document.createElement('select');
  private readonly deskPicker=document.createElement('div');
  private deskListKey='';private deskPickerKey='';private saving=false;
  private readonly arrows:Array<[HTMLButtonElement,'left'|'right'|'up'|'down']>=[];
  private locale:UiLocale='en';
  private stockKey='';private itemKey='';
  private selectedAnchor:LayoutPoint|null=null;
  private pointer:{id:DisplayId;pointerId:number;start:LayoutPoint;button:HTMLButtonElement;dragged:boolean}|null=null;
  private keyboard:DisplayId|null=null;
  private suppressClick=false;
  constructor(private readonly host:Host){
    this.root.className='bw-layout-editor';
    this.trigger.append(svgIcon('warehouse'));this.trigger.hidden=true;
    this.trigger.setAttribute('aria-controls','bw-office-stockroom');this.trigger.setAttribute('aria-expanded','false');
    this.drawer.className='bw-layout-warehouse';this.drawer.id='bw-office-stockroom';this.drawer.setAttribute('role','group');
    this.stockGrid.className='bw-layout-stock-grid';
    this.hint.className=this.empty.className=this.placed.className='bw-layout-hint';
    this.controls.className='bw-layout-controls';
    this.status.className='bw-layout-status';this.status.setAttribute('role','status');this.status.setAttribute('aria-live','polite');
    this.list.addEventListener('change',()=>{this.host.select(this.host.items().find(v=>v===this.list.value)??null);this.sync(this.locale);});
    this.trigger.addEventListener('click',e=>{
      if(!e.isTrusted||!this.host.allowed())return;
      const on=!this.host.active();if(!on)this.abortStock();
      this.host.toggle(on);this.status.textContent='';this.sync(this.locale);
      if(on&&e.detail===0)(this.stockGrid.querySelector('button')??this.list).focus({preventScroll:true});
    });
    const allowed=(e:Event)=>e.isTrusted&&this.host.allowed()&&!document.hidden&&document.hasFocus();
    this.undo.addEventListener('click',e=>{if(allowed(e))this.result(this.host.undo());});
    this.reset.addEventListener('click',e=>{if(allowed(e))this.perform(null);});
    const recall=(e:Event)=>{
      const id=this.host.current();
      if(allowed(e)&&isDisplayId(id)){
        const ok=!!this.host.store?.(id);if(ok)this.host.select(null);this.result(ok);
      }
    };
    this.store.addEventListener('click',recall);this.placedStore.addEventListener('click',recall);
    this.tree.addEventListener('click',e=>{if(allowed(e)&&this.host.items().includes('decor.tree')){this.host.select('decor.tree');this.sync(this.locale);}});
    const save=async(e:Event,restore:boolean)=>{
      if(!allowed(e)||this.saving)return;this.saving=true;this.sync(this.locale);
      try{const ok=await (restore?this.host.restoreLive?.():this.host.save?.());this.status.textContent=LAYOUT_COPY[this.locale][ok?(restore?'restoredLive':'savedLocal'):'saveFailed'];}
      finally{this.saving=false;this.sync(this.locale);}
    };
    this.save.addEventListener('click',e=>void save(e,false));this.recover.addEventListener('click',e=>void save(e,true));
    this.desk.className='bw-layout-desk-section';this.deskPicker.className='bw-layout-desk-picker';
    this.desk.append(this.deskTitle,this.deskList,this.deskPicker);
    this.deskList.addEventListener('change',()=>this.syncDesk());this.desk.addEventListener('toggle',()=>this.syncDesk());
    this.backup.addEventListener('click',e=>{if(allowed(e))this.result(!!this.host.restore?.());});
    const directions=[['left','←',[-8,0]],['up','↑',[0,-8]],['down','↓',[0,8]],['right','→',[8,0]]] as const;
    for(const [name,glyph,change] of directions){
      const b=button('bw-layout-arrow');b.textContent=glyph;
      b.addEventListener('click',e=>{if(allowed(e))this.perform(change);});this.arrows.push([b,name]);
    }
    const escape=(ev:KeyboardEvent)=>{
      if(ev.key!=='Escape')return;
      if(!this.host.active()&&!this.host.current()&&!this.pointer&&!this.keyboard)return;
      ev.preventDefault();ev.stopPropagation();this.dismiss();this.trigger.focus({preventScroll:true});
    };
    this.root.addEventListener('keydown',escape);this.drawer.addEventListener('keydown',escape);this.trigger.addEventListener('keydown',escape);
    document.addEventListener('pointerdown',ev=>{if(this.host.active()&&ev.target instanceof Node&&!this.contains(ev.target))this.dismiss();},true);
    window.addEventListener('resize',()=>this.positionPopover());
    document.addEventListener('scroll',()=>this.positionPopover(),true);
    window.addEventListener('blur',()=>this.dismiss());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.dismiss();});
    this.controls.append(this.placed,this.tree,this.list,this.placedStore,...this.arrows.map(([b])=>b),this.reset,this.undo,this.backup,this.save,this.recover);
    this.drawer.append(this.heading,this.hint,this.stockGrid,this.empty,this.controls,this.desk);
    this.root.append(this.store,this.status);document.body.append(this.drawer);
    this.root.hidden=this.drawer.hidden=this.store.hidden=true;
  }
  contains(target:Node|null){return !!target&&(this.root.contains(target)||this.drawer.contains(target)||this.trigger.contains(target));}
  private positionPopover(){
    if(this.drawer.hidden||!this.host.active()||!this.host.allowed())return;
    const r=this.trigger.getBoundingClientRect(),w=Math.min(295,innerWidth-16);
    this.drawer.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';
    this.drawer.style.top=Math.max(8,r.bottom+6)+'px';
    this.drawer.style.maxHeight=Math.max(80,innerHeight-r.bottom-14)+'px';
  }
  dismiss(){
    this.abortStock();this.host.select(null);if(this.host.active())this.host.toggle(false);this.sync(this.locale);
  }
  result(ok:boolean){
    this.status.textContent=LAYOUT_COPY[this.locale][ok?'ready':'failed'];this.sync(this.locale);
  }
  setSelectedAnchor(at:LayoutPoint|null){
    if((!at&&!this.selectedAnchor)||at&&this.selectedAnchor&&at[0]===this.selectedAnchor[0]&&at[1]===this.selectedAnchor[1])return;
    this.selectedAnchor=at;this.positionStore();
  }
  private positionStore(){
    const enabled=!!this.selectedAnchor&&!this.pointer&&!this.keyboard&&this.host.allowed()&&isDisplayId(this.host.current());
    this.store.hidden=!enabled;
    if(!enabled||!this.selectedAnchor)return;
    const [x,y]=this.selectedAnchor,w=this.root.clientWidth,h=this.root.clientHeight;
    // Keep the small contextual action near the upper corner of the selected
    // object, but never outside the visible editor or under the pointer.
    if(x<0||x>w||y<0||y>h){this.store.hidden=true;return;}
    this.store.style.left=Math.max(4,Math.min(w-108,x+5))+'px';
    this.store.style.top=Math.max(4,Math.min(h-30,y-28))+'px';
  }
  private perform(by:Direction|null){
    const id=this.host.current();
    if(id&&this.host.allowed()){const ok=this.host.move(id,by);this.result(ok);if(ok&&by===null)this.host.select(null);}
  }
  private stockAllowed(){return this.host.active()&&this.host.allowed()&&!document.hidden&&document.hasFocus();}
  private abortStock(){
    const old=this.pointer;this.pointer=null;this.keyboard=null;
    if(old)try{old.button.releasePointerCapture(old.pointerId);}catch{}
    this.root.removeAttribute('data-dragging');this.drawer.removeAttribute('data-dragging');this.host.cancelStock();
  }
  private finishStock(){
    const ok=this.host.finishStock();
    this.abortStock();if(ok){this.host.select(null);this.host.toggle(false);}this.result(ok);
    this.trigger.focus({preventScroll:true});
  }
  private makeStock(id:DisplayId,locale:UiLocale){
    const b=button('bw-layout-stock-item');b.dataset.stockId=id;
    const glyph=document.createElement('span');glyph.textContent=stockGlyph[id]??'□';glyph.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=layoutObjectLabel(id,locale);b.append(glyph,label);
    b.title=label.textContent+' · '+LAYOUT_COPY[locale].drag;
    b.addEventListener('pointerdown',ev=>{
      if(!ev.isTrusted||ev.button!==0||ev.isPrimary===false||!this.stockAllowed()||this.pointer)return;
      ev.preventDefault();b.focus({preventScroll:true});this.abortStock();this.host.select(null);this.suppressClick=false;
      this.pointer={id,pointerId:ev.pointerId,start:[ev.clientX,ev.clientY],button:b,dragged:false};
      try{b.setPointerCapture(ev.pointerId);}catch{}
    });
    b.addEventListener('pointermove',ev=>{
      const p=this.pointer;if(!p||p.pointerId!==ev.pointerId||!ev.isTrusted)return;
      if(!this.stockAllowed()){this.abortStock();return;}
      p.dragged||=crossedLayoutDragThreshold(p.start,[ev.clientX,ev.clientY]);
      if(!p.dragged)return;
      this.root.dataset.dragging='true';this.drawer.dataset.dragging='true';this.host.previewStock(id,[ev.clientX,ev.clientY]);ev.preventDefault();
    });
    b.addEventListener('pointerup',ev=>{
      const p=this.pointer;if(!p||p.pointerId!==ev.pointerId)return;
      if(!ev.isTrusted||!this.stockAllowed()){this.abortStock();return;}
      const dragged=p.dragged||crossedLayoutDragThreshold(p.start,[ev.clientX,ev.clientY]);
      this.pointer=null;this.suppressClick=dragged;
      try{b.releasePointerCapture(ev.pointerId);}catch{}
      if(dragged){this.host.previewStock(id,[ev.clientX,ev.clientY]);this.finishStock();ev.preventDefault();}
      else {this.abortStock();this.sync(this.locale);}
    });
    b.addEventListener('pointercancel',()=>{this.abortStock();this.sync(this.locale);});
    b.addEventListener('lostpointercapture',ev=>{if(this.pointer?.pointerId===ev.pointerId){this.abortStock();this.sync(this.locale);}});
    // Accessible alternative: focus the card, press Enter to preview, arrows
    // choose an adjacent legal position, Enter again commits. No deployment
    // is required for ordinary pointer drag from the inventory card.
    const begin=()=>{this.abortStock();this.host.select(null);this.keyboard=id;this.host.previewStock(id);this.status.textContent=LAYOUT_COPY[this.locale].keyboard;};
    b.addEventListener('click',ev=>{
      // A pointer drag can suppress its trailing pointer click, never an
      // assistive-technology activation (detail 0) or the next keyboard input.
      if(this.suppressClick){this.suppressClick=false;if(ev.detail>0)return;}
      if(!ev.isTrusted||!this.stockAllowed())return;
      if(this.keyboard===id)this.finishStock();else begin();
    });
    b.addEventListener('keydown',ev=>{
      // Do not depend on the webview synthesizing a click from a key. Consume
      // one trusted activation, suppress its default click and ignore repeats.
      if(ev.key==='Enter'||ev.key===' '){
        if(!ev.isTrusted||!this.stockAllowed())return;
        ev.preventDefault();ev.stopPropagation();if(ev.repeat)return;
        this.suppressClick=false;if(this.keyboard===id)this.finishStock();else begin();
        return;
      }
      const change=({ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]} as Record<string,Direction>)[ev.key];
      if(!change||!this.stockAllowed()||!ev.isTrusted)return;
      ev.preventDefault();ev.stopPropagation();if(this.keyboard!==id)begin();this.host.moveStock(change);
    });
    b.addEventListener('blur',()=>{if(this.keyboard===id&&!this.pointer)this.abortStock();});
    return b;
  }
  private syncDesk(){
    if(!this.desk.open||!this.host.deskBots)return;
    const bots=this.host.deskBots(),copy=LAYOUT_COPY[this.locale],current=this.deskList.value;
    const listKey=JSON.stringify([this.locale,bots.map(b=>[b.id,b.name])]);
    if(listKey!==this.deskListKey){
      this.deskListKey=listKey;this.deskList.replaceChildren(...bots.map(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;return o;}));
      if(bots.some(b=>b.id===current))this.deskList.value=current;
    }
    this.deskList.setAttribute('aria-label',copy.chooseBot);
    const bot=bots.find(b=>b.id===this.deskList.value);
    const key=JSON.stringify([this.locale,bot??null]);
    if(key===this.deskPickerKey)return;this.deskPickerKey=key;
    this.deskPicker.replaceChildren(...(bot?[deskOrnamentPicker(bot.id,bot.profile,bot.keepsake,bot.display,this.locale,(id,prop)=>{
      if(this.host.allowed()&&this.host.active()&&!document.hidden&&document.hasFocus())this.host.deskEquip?.(id,prop);
    })]:[]));
  }
  sync(locale:UiLocale){
    this.locale=locale;const copy=LAYOUT_COPY[locale],enabled=this.host.allowed(),active=enabled&&this.host.active();
    this.root.hidden=!enabled;this.trigger.hidden=!enabled;this.drawer.hidden=!active;
    this.trigger.classList.toggle('bw-btn-active',active);
    this.trigger.setAttribute('aria-expanded',String(active));this.trigger.setAttribute('aria-label',copy.warehouse);
    setTooltip(this.trigger,copy.warehouse+' · '+(active?TOOLBAR_HINT_STATE[locale].open:TOOLBAR_HINT_STATE[locale].closed));
    if(active)this.positionPopover();
    if(!enabled){this.abortStock();this.store.hidden=true;this.selectedAnchor=null;return;}
    this.store.textContent=copy.store;this.store.setAttribute('aria-label',copy.store);this.positionStore();
    if(!active)return;
    this.heading.textContent=copy.warehouse;this.drawer.setAttribute('aria-label',copy.warehouse);
    this.hint.textContent=copy.drag;this.empty.textContent=copy.emptyStock;
    this.undo.textContent=copy.undo;this.undo.disabled=!this.host.canUndo();this.reset.textContent=copy.reset;
    this.backup.textContent=copy.backup;this.backup.disabled=!this.host.canRestore?.();
    this.placed.textContent=copy.placed;this.tree.textContent=copy.tree;this.save.textContent=copy.save;this.recover.textContent=copy.restoreLive;
    this.save.hidden=!this.host.save;this.save.disabled=this.saving;this.recover.hidden=!this.host.canRestoreLive?.();this.recover.disabled=this.saving;
    this.desk.hidden=!this.host.deskBots;this.deskTitle.textContent=copy.desk;this.syncDesk();
    const stocked=this.host.stock?.()??[],stockKey=locale+'|'+stocked.join(',');
    if(!this.pointer&&stockKey!==this.stockKey){this.stockKey=stockKey;this.stockGrid.replaceChildren(...stocked.map(id=>this.makeStock(id,locale)));}
    this.empty.hidden=stocked.length!==0;this.stockGrid.hidden=!stocked.length;
    this.list.setAttribute('aria-label',copy.pick);
    const items=this.host.items(),key=locale+'|'+items.join(',');
    if(key!==this.itemKey){
      this.itemKey=key;const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=copy.pick;
      this.list.replaceChildren(placeholder,...items.map(id=>{const o=document.createElement('option');o.value=id;o.textContent=layoutObjectLabel(id,locale);return o;}));
    }
    const id=items.includes(this.host.current() as StartupRoomObjectId)?this.host.current():null;
    this.list.value=id??'';this.reset.disabled=!id;
    this.tree.hidden=!items.includes('decor.tree');this.tree.setAttribute('aria-pressed',String(id==='decor.tree'));
    this.placedStore.textContent=copy.store;this.placedStore.hidden=!isDisplayId(id);
    for(const [b,dir] of this.arrows){b.setAttribute('aria-label',copy[dir]);b.title=copy[dir];b.disabled=!id;}
  }
}
