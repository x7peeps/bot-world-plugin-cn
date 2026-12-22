import {OFFICE_MENU_STRINGS as copy} from './i18n-office-menu.ts';
import {botNamePicker} from './dom.ts';
import type {BotWorldStatePayload,UiLocale,WorldSnapshot} from '../src/types.ts';
import type {MotionDirector} from './motion.ts';
import {OfficeLife,matchesHost} from './office-life.ts';
import {isPartyIdle,type PartyKind} from './office-party.ts';
import {getBotRedactedAlias} from './filter.ts';
import {scrubAll} from '../src/redact.ts';

type Context={locale:UiLocale;snapshot:WorldSnapshot;payload:BotWorldStatePayload;demo:boolean;redact:boolean};
type Options={state:()=>Context|null;motion:MotionDirector;home:()=>void;toast:(message:string)=>void;render:()=>void;
 send:(ids:string[],message:string)=>Promise<{accepted:string[];unconfirmed:string[]}>};
function node<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const n=document.createElement(tag);n.textContent=text;return n;
}
function button(label:string,click:()=>void){
 const b=node('button',label);b.type='button';b.title=label;b.onclick=click;return b;
}
const AUTO_KEY='bw-office-auto-downtime';
const modes:PartyKind[]=['game','meeting','talk','dispatch','security'];
export function canBrief(c:Context){
 return !c.demo&&!c.redact&&!c.payload.redactMode&&c.payload.allowQuickSend&&c.snapshot.runtime.connected&&c.snapshot.initialSyncComplete;
}
export class OfficeMenu {
 readonly life=new OfficeLife();
 readonly root=node('div');
 private dialog=node('dialog');
 private entry=button('',()=>this.openMenu());
 private pending=false;
 private mode:PartyKind='game';
 private draft='';
 private selected='';
 private result?: (locale:UiLocale)=>string;
 private locale?:UiLocale;
 // Repaint the exact reviewed recipients. A locale change must never refresh
 // the consent snapshot or start a new dispatch.
 private renderReview?: (locale:UiLocale)=>void;
 private contextKey='';
 private auto=true;
 private readonly onAutoStorage=(e:StorageEvent)=>{
   if(e.key!==AUTO_KEY&&e.key!==null)return;
   this.readAutomatic();
   if(this.dialog.open&&!this.renderReview)this.populate();
   this.options.render();
 };
 private readAutomatic(){
   try{this.auto=localStorage.getItem(AUTO_KEY)!=='off';}catch{/* Session preference if storage is unavailable. */}
   this.options.motion.setOfficeAutoActivity(this.auto);
 }
 destroy(){if(typeof window!=='undefined')window.removeEventListener('storage',this.onAutoStorage);}

 constructor(private options:Options){
   this.root.className='bw-office-access bw-life';
   this.entry.className='bw-office-entry';
   this.entry.setAttribute('aria-haspopup','dialog');
   this.dialog.className='bw-office-dialog bw-life-dialog';
   this.dialog.onkeydown=e=>e.stopPropagation();
   this.root.append(this.entry,this.dialog);
   this.root.hidden=true;
   this.readAutomatic();
   if(typeof window!=='undefined')window.addEventListener('storage',this.onAutoStorage);
 }
 get open(){return this.dialog.open;}
 refresh(){
   const c=this.options.state();
   const key=c?JSON.stringify([c.demo,c.redact,c.payload.redactMode,c.snapshot.runtime.runtimeId]):'';
   if(key!==this.contextKey){
     this.dialog.close();this.life.reset(this.options.motion);
     this.draft=this.selected='';this.result=this.renderReview=undefined;this.contextKey=key;
   }
   this.root.hidden=!c;
   if(c){
     this.entry.title=this.entry.textContent=copy[c.locale].title;
     this.root.lang=c.locale;
     if(this.locale!==c.locale && this.dialog.open){
       if(this.renderReview)this.renderReview(c.locale);
       else this.populate();
     }
     this.locale=c.locale;
   }
 }
 private openMenu(){
   this.populate();
   if(!this.root.hidden)this.dialog.showModal();
 }
 private header(locale:UiLocale){
   const head=node('header'),s=copy[locale];
   head.append(node('h2',s.title),button(s.close,()=>this.dialog.close()));
   this.dialog.setAttribute('aria-label',s.title);
   return head;
 }
 private populate(){
   this.renderReview=undefined;
   const c=this.options.state();if(!c)return;
   const s=copy[c.locale],snap=c.snapshot,life=this.life,kind=this.mode;
   const label=(id:string)=>c.redact||c.payload.redactMode?getBotRedactedAlias(id,snap,c.locale):scrubAll(snap.bots[id].name);
   const head=this.header(c.locale);
   const desk=node('section'),tabs=node('section'),controls=node('section'),note=node('p',this.result?.(c.locale));
   desk.className=tabs.className='bw-life-grid';
   note.setAttribute('role','status');
   this.dialog.replaceChildren(head,desk,tabs,controls,note);
   if(this.pending){this.dialog.replaceChildren(head,node('p',s.sending));return;}
   for(const a of ['sit','smoke','drink','phone'] as const){
     const b=button(s[a],()=>{
       this.options.home();life.reset(this.options.motion);life.action=a;
       this.dialog.close();this.options.render();
     });
     b.setAttribute('aria-pressed',String(life.action===a&&!life.party));
     desk.append(b);
   }
   const automatic=button(s.autoActivity,()=>{
     this.auto=!this.auto;
     try{localStorage.setItem(AUTO_KEY,this.auto?'on':'off');}catch{/* Keep the choice for this panel. */}
     this.options.motion.setOfficeAutoActivity(this.auto);
     automatic.setAttribute('aria-pressed',String(this.auto));
     this.options.render();
   });
   automatic.setAttribute('aria-pressed',String(this.auto));
   automatic.setAttribute('aria-description',s.autoActivityHint);
   desk.append(automatic);
   for(const k of modes){
     const b=button(s[k],()=>{this.mode=k;this.selected=this.draft='';this.result=undefined;this.populate();});
     b.setAttribute('aria-pressed',String(kind===k));tabs.append(b);
   }
   if(life.party){
     const phase=life.frame?.phase;
     tabs.append(button(s.end,()=>{life.finish();this.dialog.close();this.options.render();}));
     controls.append(node('p',s[life.party.kind]+' · '+s[phase==='return'?'returning':phase??'gather']));
   }
   const bots=Object.values(snap.bots);
   const idle=bots.filter(b=>isPartyIdle(b,snap));
   const brief=kind==='dispatch'||kind==='security';
   const contacts=(c.demo||c.redact||c.payload.redactMode?[]:c.payload.ownerContacts??[]).filter(r=>r.count>0&&Object.hasOwn(snap.bots,r.botId));
   const picker=node('select');
   const allowSend=brief||kind==='talk';
   if(allowSend){
     const people=brief?bots.map(b=>({id:b.id,text:label(b.id)})):
       contacts.map(r=>({id:r.botId,text:label(r.botId)+' · '+r.count+(r.pluginCount?' ('+r.historyCount+' + '+r.pluginCount+')':'')}));
     const preferred=brief?bots.find(b=>matchesHost(b,kind))?.id:contacts.find(r=>idle.some(b=>b.id===r.botId))?.botId;
     const prompt=brief?s.chooseHost:s.contacts;
     picker.setAttribute('aria-label',prompt);
     if(brief)picker.add(new Option(prompt,''));
     for(const p of people)picker.add(new Option(p.text,p.id));
     picker.value=people.some(p=>p.id===this.selected)?this.selected:preferred||picker.options[0]?.value||'';
     const field=node('label',prompt);field.className='bw-office-field';field.append(botNamePicker(picker).root);
     controls.append(field,node('p',brief?s.author:s.sources));
     if(!people.length){note.textContent=s.noContacts;return;}
   }else{
     controls.append(node('p',idle.length?idle.map(b=>label(b.id)).join(' · '):s.noIdle));
   }
   const body=node('textarea');body.rows=3;body.maxLength=500;body.placeholder=s.placeholder;body.value=this.draft;
   body.setAttribute('aria-label',s.placeholder);
   const actions=node('div');actions.className='bw-office-actions';
   const start=(current:Context)=>{
     this.options.home();
     const ok=life.start(kind,current.snapshot,this.options.motion,brief?picker.value:undefined,kind==='talk'?picker.value:undefined);
     if(ok){this.dialog.close();this.options.render();}else note.textContent=copy[current.locale].invalid;
   };
   const preview=button(s.preview,()=>{
     const current=this.options.state();if(current)start(current);
   });
   actions.append(preview);
   const review=button(s.review,()=>{
     const message=body.value.trim().replace(/\t/g,' ');
     const ids=brief?bots.map(b=>b.id):[picker.value];
     const key=this.contextKey;
     this.renderReview=(locale)=>{
       const s=copy[locale],head=this.header(locale);
       const proof=node('pre',message),back=button(s.edit,()=>this.populate());
       const confirm=button(s.confirm,async()=>{
         const current=this.options.state();
         if(!this.dialog.open||!this.dialog.contains(confirm)||this.pending||!current||!canBrief(current)||key!==this.contextKey||
            current.snapshot.runtime.runtimeId!==snap.runtime.runtimeId||
            (brief&&Object.keys(current.snapshot.bots).length!==ids.length)||
            ids.some(id=>!Object.hasOwn(current.snapshot.bots,id)||current.snapshot.bots[id].name!==snap.bots[id].name||
               current.snapshot.bots[id].homeChatId!==snap.bots[id].homeChatId||
               current.snapshot.bots[id].terminalHandle!==snap.bots[id].terminalHandle)){
           note.textContent=s.invalid;confirm.disabled=true;return;
         }
         this.pending=true;confirm.disabled=true;this.result=undefined;this.populate();
         try{
           const out=await this.options.send(ids,message);
           if(key!==this.contextKey)return;
           const names=out.unconfirmed.map(label);
           this.result=lang=>{
             const text=copy[lang];
             return text.accepted+' '+out.accepted.length+' / '+ids.length+
               (names.length?' · '+text.unconfirmed+' '+names.join(text.separator):'');
           };
           this.draft='';
           const latest=this.options.state();
           if(out.accepted.length&&latest&&canBrief(latest))start(latest);
           this.options.toast(this.result(latest?.locale??locale));
         }catch{if(key===this.contextKey){this.result=lang=>copy[lang].unconfirmed+' · '+copy[lang].invalid;
           this.options.toast(this.result(this.options.state()?.locale??locale));}}
         finally{this.pending=false;if(this.dialog.open)this.populate();}
       });
       confirm.className='bw-office-primary';
       const buttons=node('div');buttons.className='bw-office-actions';buttons.append(back,confirm);
       const names=ids.map(id=>label(id)+' ('+id+')').join(s.separator);
       this.dialog.replaceChildren(head,node('h3',s.recipients+' · '+ids.length),node('p',names),proof,buttons,note);
       note.textContent='';back.focus();
     };
     this.renderReview(c.locale);
   });
   review.className='bw-office-primary';
   const update=()=>{
     this.selected=picker.value;this.draft=body.value;
     preview.disabled=allowSend?!picker.value||brief&&bots.length<2:!idle.length;
     review.disabled=preview.disabled||!body.value.trim()||!canBrief(c);
   };
   picker.onchange=body.oninput=update;update();
   if(allowSend){
     if(canBrief(c)){controls.append(body);actions.append(review);}
     else controls.append(node('p',s.previewOnly));
   }
   controls.append(actions);
 }
}
