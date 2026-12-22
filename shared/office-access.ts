import {OWNER_SOFA_COPY} from './i18n-owner-sofa.ts';
import { facilitySeats,isSharedFitness } from './facility-seats.ts';
import { OFFICE_ACTIVITIES } from './i18n-office-activities.ts';
import {botNamePicker} from './dom.ts';
import type {UiLocale} from '../src/types.ts';
import type {ThemeConfig} from './assets-catalog.ts';
import type {MotionDirector,StageLayout} from './motion.ts';
import {PETAL_FACILITIES,petalFacilityBusy,petalFacilityLabel,type PetalFacility} from './petal-recreation.ts';
import {petalAuthoredSeats,resolvePetalDrop,type DeskPlacement} from './petal-seats.ts';

export type OfficeChoiceState='available'|'occupied'|'current';
export type OfficeSeatChoice={slot:number;state:OfficeChoiceState|'exchange';home:boolean;overflow:boolean};
type Desks=StageLayout['botDesks'];
type Visits=Readonly<MotionDirector['officeVisits']>;
export function officeSeatChoices(theme:ThemeConfig,desks:Desks,id:string,visits:Visits=[]):OfficeSeatChoice[]{
  const self=desks.get(id);
  const taken=new Set([...desks.values()].filter(d=>d.screen).map(d=>d.slot));
  return petalAuthoredSeats(theme).map(seat=>{
    const {slot}=seat;
    const state=self?.screen&&self.slot===slot?'current':!taken.has(slot)?'available':
      visits.length&&resolvePetalDrop(theme,desks,id,seat,false,undefined,visits)?.swap?'exchange':'occupied';
    return {slot,home:(self?.homeSlot??self?.slot)===slot,overflow:slot>=14,state};
  });
}
export function requestOfficeSeat(theme:ThemeConfig,desks:Desks,id:string,slot:number,writable:boolean,
    visits:Visits=[],participants:readonly string[]=[]):DeskPlacement|null{
  if(!writable||!desks.has(id)||!Number.isInteger(slot)||participants.includes(id))return null;
  const seat=petalAuthoredSeats(theme)[slot];
  const current=desks.get(id);
  if(!seat || current?.screen && current.slot===slot)return null;
  // Recheck against the live visits. The other bot may have returned while the picker was open.
  const drop=resolvePetalDrop(theme,desks,id,seat,false,undefined,visits);
  return drop?.swap && participants.includes(drop.swap.id)?null:drop;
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
 theme:ThemeConfig; writable:boolean; visits?:Visits; participants?:readonly string[]; ownerFacility?:PetalFacility; botFacility?:string; botFacilities?:readonly string[];ownerLongSofa?:boolean;ownerSofaArrived?:boolean;ownerSofaSaving?:boolean;ownerSofaEnabled?:boolean};
type Actions={state:()=>RequestModel|null; select:(id:string)=>void; move:(id:string,slot:number)=>boolean;
 go:(id:PetalFacility)=>Promise<'started'|'occupied'|'current'|'unavailable'>; stop:()=>void; pauseKeys:()=>void;
 rest?:()=>Promise<boolean>;rise?:()=>Promise<boolean>};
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
 private lie=btn('bw-office-owner-lie');
 private rise=btn('bw-office-owner-rise');
 private sofaError=false;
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
   const funActions=element('div','bw-office-actions');funActions.append(this.go,this.stop,this.lie);
   deskGroup.append(this.chosenBot.row,this.chosenSeat.row,deskActions,this.note);
   leisure.append(this.chosenFacility.row,funActions);
   this.modal.append(header,deskGroup,leisure,this.status);
   this.tip.setAttribute('role','status');this.tip.hidden=true;this.tip.append(this.tipText,this.dismiss);
   this.root.append(this.entry,this.rise,this.tip,this.modal,this.announcement);
   this.rise.hidden=true;this.lie.hidden=true;
   this.entry.onclick=()=>this.openAt();
   this.lie.onclick=async ev=>{
     if(!ev.isTrusted||this.measuringAction||!this.action.rest)return;
     this.sofaError=false;this.measuringAction=true;this.refresh();
     try{if(await this.action.rest()){if(this.modal.open)this.modal.close();}
       else this.sofaError=true;}
     finally{this.measuringAction=false;this.refresh();}
   };
   this.rise.onclick=async ev=>{
     if(!ev.isTrusted||this.measuringAction||!this.action.rise)return;
     this.sofaError=false;this.measuringAction=true;this.refresh();
     try{if(!await this.action.rise())this.sofaError=true;}
     finally{this.measuringAction=false;this.refresh();}
   };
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
   this.go.onclick=async ev=>{const state=this.action.state();if(!state||state.ownerLongSofa&&!ev.isTrusted)return;
     const id=this.facility.value as PetalFacility;this.measuringAction=true;this.refresh();
     try{const res=await this.action.go(id);
       if(res==='started'){this.announcedFacility=id;this.modal.close();}
       else {this.statusKey=res;}
     }catch{this.statusKey='unavailable';}
     finally{this.measuringAction=false;this.refresh();}
   };
   this.stop.onclick=async ev=>{
     if(this.action.state()?.ownerLongSofa){if(ev.isTrusted&&this.action.rise)await this.action.rise();}
     else this.action.stop();
     this.statusKey='cancelled';this.refresh();
   };
 }
 openSofa(){this.openAt('sofa');}
 private openAt(facility?:PetalFacility){
   if(!this.action.state()||this.modal.open)return;
   this.action.pauseKeys();this.statusKey=undefined;this.announcedFacility=undefined;this.sofaError=false;
   this.closeTip();this.refresh();this.modal.showModal();this.refresh();
   if(facility){this.facility.value=facility;this.refresh();(this.lie.hidden?this.facility:this.lie).focus();}
   else this.bot.focus();
   this.refreshTimer=window.setInterval(()=>this.refresh(),350);
 }
 private strings(){const data=this.action.state();return data&&OFFICE_ACTIVITIES[data.locale].access;}
 get open():boolean{return this.modal.open;}
 refresh():void{
   const state=this.action.state();
   this.root.hidden=!state;
   if(!state){this.closeTip();if(this.modal.open)this.modal.close();return;}
   const t=OFFICE_ACTIVITIES[state.locale].access,sofa=OWNER_SOFA_COPY[state.locale];
   const announcement=this.announcedFacility?t.moving+petalFacilityLabel(this.announcedFacility,state.locale):'';
   if(this.announcement.textContent!==announcement)this.announcement.textContent=announcement;
   const message=this.sofaError?sofa.failed:this.statusKey?t[this.statusKey]:'';
   this.rise.hidden=!state.ownerLongSofa||!this.action.rise;
   this.rise.disabled=!!state.ownerSofaSaving||this.measuringAction;
   this.rise.textContent=sofa.rise;
   this.rise.title=state.ownerSofaArrived?sofa.resting:sofa.going;
   this.rise.setAttribute('aria-label',sofa.rise+' · '+this.rise.title);
   if(this.status.textContent!==message)this.status.textContent=message;
   if(!this.tip.hidden && this.tipText.textContent!==t.tip){
     this.tipText.textContent=t.tip;this.dismiss.textContent=t.dismiss;
   }
   if(this.entry.textContent!==t.title)this.entry.textContent=t.title;
   if(!this.modal.open)return;
   this.heading.textContent=t.title;this.close.setAttribute('aria-label',t.close);this.close.textContent='×';
   this.chosenBot.n.textContent=t.bot;this.chosenSeat.n.textContent=t.seat;this.chosenFacility.n.textContent=t.facility;
   this.view.textContent=t.openBot;this.go.textContent=t.go;this.stop.textContent=state.ownerLongSofa?sofa.rise:t.stop;
   this.lie.textContent=sofa.lie;
   const sleeping=state.visits?.some(v=>v.botId===state.selected&&v.longSleep);
   this.note.hidden=state.writable&&!sleeping;this.note.textContent=sleeping?t.sleeping:t.readOnly;
   const bots=state.botOptions.map(o=>({value:o.id,label:o.label}));
   choiceOptions(this.bot,bots.length?bots:[{value:'',label:t.none}],state.selected??'');
   this.botPicker.sync();
   const seats=officeSeatChoices(state.theme,state.desks,this.bot.value,state.visits);
   choiceOptions(this.seat,seats.map(c=>({value:String(c.slot),label:[
     (c.overflow?t.overflow:t.work)+' '+String(c.slot+1).padStart(2,'0'),...(c.home?[t.home]:[]),t[c.state],
   ].join(' · ')})),String(seats.find(c=>c.state==='current')?.slot??0));
   const geometry=state.theme.officeInteractions;
   const facilities=officeFacilityChoices(state.ownerFacility,state.botFacilities??state.botFacility).map(c=>{
     const sleepingSofa=c.id==='sofa'&&state.visits?.some(v=>v.kind==='sofa'&&v.longSleep);
     if(!geometry||!isSharedFitness(c.id)&&!sleepingSofa)return {...c,label:t[c.state]};
     const seats=facilitySeats(c.id,geometry);
     const used=new Set((state.visits??[]).filter(v=>v.kind===c.id&&!v.waking&&(v.phase!=='inbound'||v.time<.35)).map(v=>v.slot??0)).size;
     const self=state.ownerFacility===c.id;
     const occupied=Math.min(seats.length,used+Number(self));
     const status=self?'current':occupied>=seats.length?'occupied':'available';
     return {...c,state:status,label:occupied+'/'+seats.length+' · '+(status==='occupied'?t.fitnessFull:t[status])};
   });
   choiceOptions(this.facility,facilities.map(c=>({value:c.id,label:petalFacilityLabel(c.id,state.locale)+' · '+c.label})),'tea');
   this.view.disabled=!this.bot.value;
   const destination=seats[Number(this.seat.value)]?.state;
   this.move.textContent=destination==='exchange'?t.swap:t.move;
   this.move.disabled=!state.writable||!this.bot.value||Boolean(state.participants?.includes(this.bot.value))||
     (destination!=='available'&&destination!=='exchange');
   this.go.disabled=this.measuringAction||facilities.find(c=>c.id===this.facility.value)?.state!=='available';
   this.stop.disabled=!state.ownerFacility||!!state.ownerSofaSaving;
   this.lie.hidden=!this.action.rest||state.ownerSofaEnabled===false||this.facility.value!=='sofa'||!!state.ownerLongSofa;
   this.lie.disabled=!!state.ownerSofaSaving||this.measuringAction;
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
