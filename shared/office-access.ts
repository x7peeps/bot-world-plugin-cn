import { OFFICE_ACTIVITIES } from './i18n-office-activities.ts';
import {botNamePicker} from './dom.ts';
import type {UiLocale} from '../src/types.ts';
import type {ThemeConfig} from './assets-catalog.ts';
import type {StageLayout} from './motion.ts';
import {PETAL_FACILITIES,petalFacilityBusy,petalFacilityLabel,type PetalFacility} from './petal-recreation.ts';
import {petalAuthoredSeats,resolvePetalDrop,type DeskPlacement} from './petal-seats.ts';

export type OfficeChoiceState='available'|'occupied'|'current';
export type OfficeSeatChoice={slot:number;state:OfficeChoiceState;home:boolean;overflow:boolean};
type Desks=StageLayout['botDesks'];
export function officeSeatChoices(theme:ThemeConfig,desks:Desks,id:string):OfficeSeatChoice[]{
  const self=desks.get(id);
  const taken=new Set([...desks].filter(([who,desk])=>who!==id&&Boolean(desk.screen)).map(([,d])=>d.slot));
  return petalAuthoredSeats(theme).map(({slot})=>({slot,home:(self?.homeSlot??self?.slot)===slot,
    overflow:slot>=14,state:self?.screen&&self.slot===slot?'current':taken.has(slot)?'occupied':'available'}));
}
export function requestOfficeSeat(theme:ThemeConfig,desks:Desks,id:string,slot:number,writable:boolean):DeskPlacement|null{
  if(!writable||!desks.has(id)||!Number.isInteger(slot))return null;
  const choice=officeSeatChoices(theme,desks,id).find(c=>c.slot===slot);
  const seat=choice?.state==='available'&&petalAuthoredSeats(theme)[slot];
  return seat?resolvePetalDrop(theme,desks,id,seat):null;
}
export function officeFacilityChoices(owner:PetalFacility|undefined,other:string|readonly string[]|undefined){
  return PETAL_FACILITIES.map(id=>({id,state:(owner===id?'current':petalFacilityBusy(owner,other,id)?'occupied':'available') as OfficeChoiceState}));
}
export { requestOfficeFacility } from './petal-recreation.ts';

const OFFICE_HINT_KEY='botworld-petal-roam-tip-v1';
export function takeOfficeHint(state:{seen:boolean},storage:Pick<Storage,'getItem'|'setItem'>|undefined,active:boolean):boolean{
  if(!active||state.seen)return false;
  state.seen=true;
  try {
    if(storage?.getItem(OFFICE_HINT_KEY))return false;
    storage?.setItem(OFFICE_HINT_KEY,'1');
  } catch { /* Sandboxed frames can fall back to a per-view hint. */ }
  return true;
}
function hintStorage():Storage|undefined { try{return window.localStorage;}catch{return undefined;} }

type RequestModel={locale:UiLocale; botOptions:{id:string;label:string}[]; selected:string|null; desks:Desks;
 theme:ThemeConfig; writable:boolean; ownerFacility?:PetalFacility; botFacility?:string; botFacilities?:readonly string[]};
type Actions={state:()=>RequestModel|null; select:(id:string)=>void; move:(id:string,slot:number)=>boolean;
 go:(id:PetalFacility)=>Promise<'started'|'occupied'|'current'|'unavailable'>; stop:()=>void; pauseKeys:()=>void};
function element<K extends keyof HTMLElementTagNameMap>(tag:K,className?:string):HTMLElementTagNameMap[K]{
 const node=document.createElement(tag);if(className)node.className=className;return node;
}
function btn(className?:string){const n=element('button',className);n.type='button';return n;}
function fieldset(c:HTMLElement){const row=element('label','bw-office-field'),n=element('span');row.append(n,c);return {row,n};}
function choiceOptions(select:HTMLSelectElement,items:readonly {value:string;label:string}[],fallback:string){
 const wanted=select.value;
 const key=JSON.stringify(items);
 if(select.dataset.key!==key){
   select.replaceChildren(...items.map(({value,label})=>{const o=element('option');o.value=value;o.textContent=label;return o;}));
   select.dataset.key=key;
   select.value=items.some(i=>i.value===wanted)?wanted:items.some(i=>i.value===fallback)?fallback:items[0]?.value??'';
 } else if(!wanted&&select.selectedIndex<0)select.value=items.some(i=>i.value===fallback)?fallback:items[0]?.value??'';
}
export class OfficeMapAccess {
 readonly root=element('div','bw-office-access');
 private entry=btn('bw-office-entry');
 private modal=element('dialog','bw-office-dialog');
 private heading=element('h2');
 private close=btn('bw-office-icon-close');
 private bot=element('select');
 private seat=element('select');
 private facility=element('select');
 private botPicker=botNamePicker(this.bot);
 private chosenBot=fieldset(this.botPicker.root);
 private chosenSeat=fieldset(this.seat);
 private chosenFacility=fieldset(this.facility);
 private view=btn();
 private move=btn('bw-office-primary');
 private go=btn('bw-office-primary');
 private stop=btn();
 private status=element('p','bw-office-status');
 private note=element('p','bw-office-note');
 private tip=element('div','bw-office-tip');
 private tipText=element('p');
 private dismiss=btn();
 private announcement=element('span','bw-sr-only');
 private hint={seen:false};
 private hintTimer=0;
 private refreshTimer=0;
 private measuringAction=false;
 private statusKey?: 'moved'|'unavailable'|'occupied'|'current'|'cancelled';
 private announcedFacility?: PetalFacility;
 constructor(private readonly action:Actions){
   this.root.hidden=true;
   this.entry.setAttribute('aria-haspopup','dialog');
   this.heading.id='bw-office-access-title';
   this.modal.setAttribute('aria-labelledby',this.heading.id);
   this.status.setAttribute('role','status');
   this.announcement.setAttribute('role','status');
   const header=element('header');header.append(this.heading,this.close);
   const deskGroup=element('section'), leisure=element('section');
   const deskActions=element('div','bw-office-actions');deskActions.append(this.view,this.move);
   const funActions=element('div','bw-office-actions');funActions.append(this.go,this.stop);
   deskGroup.append(this.chosenBot.row,this.chosenSeat.row,deskActions,this.note);
   leisure.append(this.chosenFacility.row,funActions);
   this.modal.append(header,deskGroup,leisure,this.status);
   this.tip.setAttribute('role','status');this.tip.hidden=true;this.tip.append(this.tipText,this.dismiss);
   this.root.append(this.entry,this.tip,this.modal,this.announcement);
   this.entry.onclick=()=>{this.action.pauseKeys();this.statusKey=undefined;this.announcedFacility=undefined;this.closeTip();this.refresh();this.modal.showModal();this.refresh();this.bot.focus();this.refreshTimer=window.setInterval(()=>this.refresh(),350);};
   this.close.onclick=()=>this.modal.close();
   this.modal.addEventListener('close',()=>{clearInterval(this.refreshTimer);this.refreshTimer=0;if(!this.root.hidden)this.entry.focus();});
   // Native Escape closes the dialog and arrow keys operate native selects, not the game.
   this.modal.addEventListener('keydown',ev=>ev.stopPropagation());
   this.dismiss.onclick=()=>{this.closeTip();this.entry.focus();};
   for(const input of [this.bot,this.seat,this.facility]){
     input.addEventListener('change',()=>{if(input===this.bot)this.seat.value='';this.refresh();});
     // Some webviews open the OS picker on the first Arrow key. Keep stepped
     // keyboard navigation deterministic; Enter/Space can still open that native picker.
     input.addEventListener('keydown',ev=>{
       const d=ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0;
       const end=ev.key==='Home'?0:ev.key==='End'?input.options.length-1:null;
       if((!d&&end===null)||ev.ctrlKey||ev.metaKey||ev.altKey||!input.options.length)return;
       ev.preventDefault();
       input.selectedIndex=end??Math.min(input.options.length-1,Math.max(0,input.selectedIndex+d));
       input.dispatchEvent(new Event('change'));
     });
   }
   this.view.onclick=()=>{this.action.select(this.bot.value);this.modal.close();};
   this.move.onclick=()=>{if(!this.action.state())return;
     const success=this.action.move(this.bot.value,Number(this.seat.value));
     this.statusKey=success?'moved':'unavailable';this.refresh();
   };
   this.go.onclick=async()=>{const state=this.action.state();if(!state)return;
     const id=this.facility.value as PetalFacility;this.measuringAction=true;this.refresh();
     try{const res=await this.action.go(id);
       if(res==='started'){this.announcedFacility=id;this.modal.close();}
       else {this.statusKey=res;}
     }catch{this.statusKey='unavailable';}
     finally{this.measuringAction=false;this.refresh();}
   };
   this.stop.onclick=()=>{this.action.stop();this.statusKey='cancelled';this.refresh();};
 }
 private strings(){const data=this.action.state();return data&&OFFICE_ACTIVITIES[data.locale].access;}
 get open():boolean{return this.modal.open;}
 refresh():void{
   const state=this.action.state();
   this.root.hidden=!state;
   if(!state){this.closeTip();if(this.modal.open)this.modal.close();return;}
   const t=OFFICE_ACTIVITIES[state.locale].access;
   const announcement=this.announcedFacility?t.moving+petalFacilityLabel(this.announcedFacility,state.locale):'';
   if(this.announcement.textContent!==announcement)this.announcement.textContent=announcement;
   const message=this.statusKey?t[this.statusKey]:'';
   if(this.status.textContent!==message)this.status.textContent=message;
   if(!this.tip.hidden && this.tipText.textContent!==t.tip){
     this.tipText.textContent=t.tip;this.dismiss.textContent=t.dismiss;
   }
   if(this.entry.textContent!==t.title)this.entry.textContent=t.title;
   if(!this.modal.open)return;
   this.heading.textContent=t.title;this.close.setAttribute('aria-label',t.close);this.close.textContent='×';
   this.chosenBot.n.textContent=t.bot;this.chosenSeat.n.textContent=t.seat;this.chosenFacility.n.textContent=t.facility;
   this.view.textContent=t.openBot;this.move.textContent=t.move;this.go.textContent=t.go;this.stop.textContent=t.stop;
   this.note.hidden=state.writable;this.note.textContent=t.readOnly;
   const bots=state.botOptions.map(o=>({value:o.id,label:o.label}));
   choiceOptions(this.bot,bots.length?bots:[{value:'',label:t.none}],state.selected??'');
   this.botPicker.sync();
   const seats=officeSeatChoices(state.theme,state.desks,this.bot.value);
   choiceOptions(this.seat,seats.map(c=>({value:String(c.slot),label:[
     (c.overflow?t.overflow:t.work)+' '+String(c.slot+1).padStart(2,'0'),...(c.home?[t.home]:[]),t[c.state],
   ].join(' · ')})),String(seats.find(c=>c.state==='current')?.slot??0));
   const facilities=officeFacilityChoices(state.ownerFacility,state.botFacilities??state.botFacility);
   choiceOptions(this.facility,facilities.map(c=>({value:c.id,label:petalFacilityLabel(c.id,state.locale)+' · '+t[c.state]})),'tea');
   this.view.disabled=!this.bot.value;
   this.move.disabled=!state.writable||!this.bot.value||seats[Number(this.seat.value)]?.state!=='available';
   this.go.disabled=this.measuringAction||facilities.find(c=>c.id===this.facility.value)?.state!=='available';
   this.stop.disabled=!state.ownerFacility;
 }
 showRoamHint(active:boolean):void{
   if(!active){this.closeTip();return;}
   const t=this.strings();if(!t||!takeOfficeHint(this.hint,hintStorage(),true))return;
   this.tipText.textContent=t.tip;this.dismiss.textContent=t.dismiss;
   this.tip.hidden=false;
   this.hintTimer=window.setTimeout(()=>this.closeTip(),7600);
 }
 private closeTip(){this.tip.hidden=true;clearTimeout(this.hintTimer);this.hintTimer=0;}
}
