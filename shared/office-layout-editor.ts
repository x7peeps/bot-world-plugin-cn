import {isDisplayId,type DisplayId} from './display-inventory.ts';
import type {UiLocale} from '../src/types.ts';
import type {StartupRoomObjectId} from './office-layout.ts';
import {LAYOUT_COPY,layoutObjectLabel} from './i18n-office-layout.ts';

type Direction=readonly [number,number];
type Host={
  active():boolean;allowed():boolean;toggle(on:boolean):void;items():readonly StartupRoomObjectId[];
  select(id:StartupRoomObjectId|null):void;current():StartupRoomObjectId|null;
  move(id:StartupRoomObjectId,by:Direction|null):boolean;
  canUndo():boolean;undo():boolean;
  stock?():readonly DisplayId[];store?(id:DisplayId):boolean;place?(id:DisplayId):boolean;canRestore?():boolean;restore?():boolean;
};
/** Private document controls. This module is not imported by the capture
 * entry or worker. Pointer and keyboard edits share the renderer's validator. */
export class OfficeLayoutEditor {
  readonly root=document.createElement('div');
  private readonly toggle=document.createElement('button');
  private readonly row=document.createElement('div');
  private readonly list=document.createElement('select');
  private readonly hint=document.createElement('small');
  private readonly status=document.createElement('small');
  private readonly undo=document.createElement('button');
  private readonly reset=document.createElement('button');
  private readonly stockList=document.createElement('select');
  private readonly place=document.createElement('button');
  private readonly store=document.createElement('button');
  private readonly backup=document.createElement('button');
  private readonly arrows:Array<[HTMLButtonElement,'left'|'right'|'up'|'down']>=[];
  private locale:UiLocale='en';
  private itemKey='';
  constructor(private readonly host:Host){
    this.root.className='bw-layout-editor';
    this.toggle.type='button';this.toggle.className='bw-layout-toggle';
    this.row.className='bw-layout-bar';
    this.status.setAttribute('role','status');this.status.setAttribute('aria-live','polite');
    this.list.addEventListener('change',()=>{
      const id=this.host.items().find(v=>v===this.list.value)??null;
      this.host.select(id);this.sync(this.locale);
    });
    this.toggle.addEventListener('click',()=>{
      if(!this.host.allowed())return;
      this.host.toggle(!this.host.active());
      this.status.textContent='';this.sync(this.locale);
      if(this.host.active())this.list.focus();
    });
    this.undo.type='button';this.undo.addEventListener('click',()=>this.result(this.host.undo()));
    this.reset.type='button';this.reset.addEventListener('click',()=>this.perform(null));
    this.stockList.className='bw-layout-stock';
    this.place.type=this.store.type=this.backup.type='button';
    this.place.className='bw-layout-place';this.store.className='bw-layout-store';this.backup.className='bw-layout-restore';
    const allowed=(e:MouseEvent)=>e.isTrusted&&this.host.active()&&this.host.allowed()&&!document.hidden&&document.hasFocus();
    this.place.addEventListener('click',event=>{const id=this.stockList.value;if(allowed(event)&&isDisplayId(id))this.result(!!this.host.place?.(id));});
    this.store.addEventListener('click',event=>{const id=this.host.current();if(allowed(event)&&isDisplayId(id))this.result(!!this.host.store?.(id));});
    this.backup.addEventListener('click',event=>{if(allowed(event))this.result(!!this.host.restore?.());});
    const directions=[['left','←',[-8,0]],['up','↑',[0,-8]],['down','↓',[0,8]],['right','→',[8,0]]] as const;
    for(const [name,glyph,change] of directions){
      const b=document.createElement('button');b.type='button';b.textContent=glyph;
      b.addEventListener('click',()=>this.perform(change));this.arrows.push([b,name]);
    }
    this.root.addEventListener('keydown',ev=>{
      if(ev.key!=='Escape'||!this.host.active())return;
      ev.preventDefault();ev.stopPropagation();this.host.toggle(false);this.sync(this.locale);this.toggle.focus();
    });
    this.row.append(this.hint,this.list,...this.arrows.map(([b])=>b),this.undo,this.reset,this.store,this.stockList,this.place,this.backup,this.status);
    this.root.append(this.toggle,this.row);this.root.hidden=true;this.row.hidden=true;
  }
  result(ok:boolean){
    this.status.textContent=LAYOUT_COPY[this.locale][ok?'ready':'failed'];
    this.sync(this.locale);
  }
  private perform(by:Direction|null){
    const id=this.host.current();
    if(id&&this.host.active()&&this.host.allowed())this.result(this.host.move(id,by));
  }
  sync(locale:UiLocale){
    this.locale=locale;
    const text=LAYOUT_COPY[locale],enabled=this.host.allowed(),active=enabled&&this.host.active();
    this.root.hidden=!enabled;this.row.hidden=!active;
    this.toggle.textContent=active?text.done:text.open;
    this.toggle.setAttribute('aria-pressed',String(active));
    if(!active)return;
    this.hint.textContent=text.hint;this.list.setAttribute('aria-label',text.pick);
    this.undo.textContent=text.undo;this.undo.disabled=!this.host.canUndo();
    this.reset.textContent=text.reset;
    this.store.textContent=text.store;this.stockList.setAttribute('aria-label',text.stock);
    this.place.textContent=text.place;this.backup.textContent=text.backup;
    this.backup.disabled=!this.host.canRestore?.();
    const stocked=this.host.stock?.()??[],oldStock=this.stockList.value;
    this.stockList.replaceChildren(...stocked.map(id=>{const o=document.createElement('option');o.value=id;o.textContent=layoutObjectLabel(id,locale);return o;}));
    if(stocked.includes(oldStock as DisplayId))this.stockList.value=oldStock;
    this.stockList.disabled=this.place.disabled=!stocked.length;
    this.stockList.hidden=this.place.hidden=this.store.hidden=this.backup.hidden=!this.host.stock;
    for(const [b,dir] of this.arrows){b.setAttribute('aria-label',text[dir]);b.title=text[dir];}
    const items=this.host.items(),key=locale+'|'+items.join(',');
    if(key!==this.itemKey){
      this.itemKey=key;this.list.replaceChildren(...items.map(id=>{
        const option=document.createElement('option');option.value=id;option.textContent=layoutObjectLabel(id,locale);return option;
      }));
    }
    const id=items.includes(this.host.current() as StartupRoomObjectId)?this.host.current():items[0]??null;
    if(id&&this.host.current()!==id)this.host.select(id);
    this.list.value=id??'';this.reset.disabled=!id;this.store.disabled=!isDisplayId(id);
    for(const [b] of this.arrows)b.disabled=!id;
  }
}
