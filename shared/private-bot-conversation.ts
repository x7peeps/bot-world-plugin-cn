import {actorParentOrSelfBotId,resolveHandle} from '../src/events.ts';
import {scrubAll} from '../src/redact.ts';
import {isSafeKey,type UiLocale,type WorldSnapshot} from '../src/types.ts';
import {PRIVATE_BOT_CONVERSATION_COPY as copy} from './i18n-live-capture-menu.ts';

export type PrivateBotSpeech=Readonly<{botId:string;text:string;until:number}>;
export type PrivateBotConversationInput={snapshot:WorldSnapshot;botId:string|null;allowed:boolean};
const LIMIT=10, BUBBLE_MS=3400;

function display(value:string,limit:number){
 return Array.from(scrubAll(value).replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim()).slice(0,limit).join('');
}
/** Exactly the same synchronized IPC inbox as the normal detail pane. No
 * private files, extra worker read, transcript persistence or capture schema. */
export function privateBotConversationRows(snapshot:WorldSnapshot,botId:string,locale:UiLocale){
 // Use the actual endpoints, not the run's fallback bot (which can be neither speaker nor recipient).
 const related=(h:string)=>h===botId||actorParentOrSelfBotId(resolveHandle(h,null,snapshot,snapshot,locale))===botId;
 if(!isSafeKey(botId)||!Object.hasOwn(snapshot.bots,botId))return [];
 return snapshot.recentMessages.slice().reverse().flatMap(m=>{
  const fromBot=related(m.fromHandle),toBot=related(m.toHandle);
  if(!fromBot&&!toBot)return [];
  const subject=display(m.subject,84),text=display(m.body,180);
  return subject||text?[{id:m.id,sequence:m.sequence,fromBot,subject,text}]:[];
 }).slice(0,LIMIT);
}
function homeChat(input:PrivateBotConversationInput|null){
 if(!input?.allowed||!input.snapshot.runtime.connected||!input.botId||!isSafeKey(input.botId)||!Object.hasOwn(input.snapshot.bots,input.botId))return null;
 const chatId=input.snapshot.bots[input.botId].homeChatId;
 return chatId&&isSafeKey(chatId)?{botId:input.botId,chatId}:null;
}

/** Operates only in the manually expanded private popover. When hidden or
 * refocused, seed the newest seen id instead of speaking the saved backlog. */
export class PrivateBotConversation{
 readonly root=document.createElement('section');
 private readonly label=document.createElement('p');
 private readonly hint=document.createElement('small');
 private readonly messages=document.createElement('ul');
 private readonly native=document.createElement('button');
 private active=false;
 private botId:string|null=null;
 private runtime:string|null=null;
 private latest:number|null=null;
 private spoke:{text:string;until:number}|null=null;
 private signature='';
 constructor(private readonly input:()=>PrivateBotConversationInput,private readonly speak:(cue:PrivateBotSpeech|null)=>void,
   private readonly openNative:(botId:string,chatId:string)=>void,private readonly clock=Date.now){
  this.root.className='bw-private-bot-conversation';this.root.hidden=true;
  this.native.type='button';this.messages.className='bw-private-bot-message-list';
  this.messages.setAttribute('aria-live','polite');
  this.native.addEventListener('click',ev=>{
   if(!ev.isTrusted||!this.active||document.hidden||!document.hasFocus())return;
   const next=homeChat(this.input());if(next)this.openNative(next.botId,next.chatId);
  });
  this.root.append(this.label,this.hint,this.messages,this.native);
 }
 update(locale:UiLocale,shown:boolean){
  const input=shown&&!document.hidden&&document.hasFocus()?this.input():null;
  const snapshot=input?.snapshot,botId=input?.botId;
  if(!input?.allowed||!snapshot?.runtime.connected||!botId||!isSafeKey(botId)||!Object.hasOwn(snapshot.bots,botId)){
   this.clear();return;
  }
  this.active=true;this.root.hidden=false;
  const c=copy[locale],rows=privateBotConversationRows(snapshot,botId,locale);
  this.label.textContent=c.recent;this.hint.textContent=c.hint;this.native.textContent=c.open;
  this.native.hidden=homeChat(input)===null;
  const signature=JSON.stringify([locale,botId,rows]);
  if(signature!==this.signature){
   this.signature=signature;this.messages.replaceChildren();
   if(rows.length)for(const msg of rows){
    const row=document.createElement('li'),direction=document.createElement('small');
    direction.textContent=msg.fromBot?c.from:c.to;
    row.append(direction,document.createTextNode([msg.subject,msg.text].filter(Boolean).join(' · ')));this.messages.append(row);
   }else{
    const row=document.createElement('li');row.textContent=c.empty;this.messages.append(row);
   }
  }
  const runtime=snapshot.runtime.runtimeId;
  const high=rows.reduce((max,msg)=>Math.max(max,msg.sequence),0);
  if(this.botId!==botId||this.runtime!==runtime||this.latest===null){
   this.botId=botId;this.runtime=runtime;this.latest=high;this.spoke=null;
  }else{
   const seen=this.latest,latest=rows.find(m=>m.sequence>seen&&m.fromBot);
   if(latest)this.spoke={text:display(latest.subject||latest.text,64),until:this.clock()+BUBBLE_MS};
   this.latest=Math.max(seen,high);
  }
  this.speak(this.spoke&&this.spoke.until>this.clock()?{botId,text:this.spoke.text,until:this.spoke.until}:null);
 }
 clear(){
  if(!this.active)return;
  this.active=false;this.botId=this.runtime=null;this.latest=null;this.spoke=null;this.signature='';
  this.root.hidden=true;this.messages.replaceChildren();this.speak(null);
 }
}
