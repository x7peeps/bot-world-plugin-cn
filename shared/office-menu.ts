import {botNamePicker} from './dom.ts';
import type {BotWorldStatePayload,UiLocale,WorldSnapshot} from '../src/types.ts';
import type {MotionDirector} from './motion.ts';
import {OfficeLife,matchesHost} from './office-life.ts';
import {isPartyIdle,type PartyKind} from './office-party.ts';
import {getBotRedactedAlias} from './filter.ts';
import {scrubAll} from '../src/redact.ts';

const copy={
 'zh-CN':{
   title: '主人活动',
   sit: '回座',
   smoke: '抽烟',
   drink: '喝酒',
   phone: '玩手机',
   game: '双人街机',
   meeting: '空闲会议',
   talk: '面对面',
   dispatch: '全员分发',
   security: '安全通报',
   end: '结束活动',
   preview: '仅播放动画',
   review: '核对发送',
   confirm: '确认发送',
   edit: '返回修改',
   contacts: '本地往来',
   noIdle: '没有可邀请的空闲同事',
   noContacts: '暂无可核实的往来记录',
   chooseHost: '选择主持人',
   placeholder: '同一份任务或要点，最多 500 字',
   recipients: '收件人',
   accepted: '已被 Orca 接受',
   unconfirmed: '未确认',
   invalid: '请先核实收件人和发送设置',
   previewOnly: '演示、脱敏、离线或关闭快捷发送时仅可预览',
   close: '关闭',
   sending: '发送中…',
   sources: '最近 30 天桌面发送与主人评论，加上本次插件发送。仅统计可用记录。',
   author: '主持人在看板前分发卡片。确认后，由主人向全员发送同一条消息。',
   gather: '正在集合',
   hold: '活动中',
   returning: '正在返回',
 },
 en:{
   title: 'Owner activities',
   sit: 'Sit',
   smoke: 'Smoke',
   drink: 'Drink',
   phone: 'Phone',
   game: 'Duo arcade',
   meeting: 'Idle meeting',
   talk: 'Face to face',
   dispatch: 'Team brief',
   security: 'Safety alert',
   end: 'End activity',
   preview: 'Play only',
   review: 'Review',
   confirm: 'Confirm send',
   edit: 'Edit',
   contacts: 'Local contacts',
   noIdle: 'No idle coworkers',
   noContacts: 'No verified contacts',
   chooseHost: 'Choose host',
   placeholder: 'Same task or notes, up to 500 characters',
   recipients: 'Recipients',
   accepted: 'Accepted by Orca',
   unconfirmed: 'Unconfirmed',
   invalid: 'Check recipients and settings',
   previewOnly: 'Preview only in demo, privacy mode, offline or with Quick Send off',
   close: 'Close',
   sending: 'Sending…',
   sources: 'Available desktop sends and owner comments over 30 days, plus sends from this plugin session.',
   author: 'Sent by you. The host leads the animation.',
   gather: 'Gathering',
   hold: 'In progress',
   returning: 'Returning',
 },
 ko:{
   title: '주인 활동',
   sit: '착석',
   smoke: '흡연',
   drink: '음주',
   phone: '휴대폰',
   game: '둘이 게임',
   meeting: '대기자 회의',
   talk: '면담',
   dispatch: '전체 전달',
   security: '보안 공지',
   end: '활동 종료',
   preview: '애니메이션만',
   review: '전송 검토',
   confirm: '전송 확인',
   edit: '수정',
   contacts: '로컬 대화',
   noIdle: '대기 중인 동료 없음',
   noContacts: '확인된 대화 없음',
   chooseHost: '진행자 선택',
   placeholder: '같은 작업 또는 요점, 최대 500자',
   recipients: '받는 사람',
   accepted: 'Orca 접수',
   unconfirmed: '미확인',
   invalid: '대상과 설정을 확인하세요',
   previewOnly: '데모, 보호 모드, 오프라인 또는 빠른 전송이 꺼져 있으면 미리보기만 가능',
   close: '닫기',
   sending: '전송 중…',
   sources: '최근 30일 확인된 데스크톱 전송 및 주인 댓글과 이번 플러그인 전송.',
   author: '주인이 전송하고 진행자는 애니메이션을 담당합니다.',
   gather: '모이는 중',
   hold: '진행 중',
   returning: '돌아가는 중',
 }
};
type Context={locale:UiLocale;snapshot:WorldSnapshot;payload:BotWorldStatePayload;demo:boolean;redact:boolean};
type Options={state:()=>Context|null;motion:MotionDirector;home:()=>void;toast:(message:string)=>void;render:()=>void;
 send:(ids:string[],message:string)=>Promise<{accepted:string[];unconfirmed:string[]}>};
function node<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const n=document.createElement(tag);n.textContent=text;return n;
}
function button(label:string,click:()=>void){
 const b=node('button',label);b.type='button';b.onclick=click;return b;
}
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
 private result='';
 private contextKey='';
 constructor(private options:Options){
   this.root.className='bw-office-access bw-life';
   this.entry.className='bw-office-entry';
   this.entry.setAttribute('aria-haspopup','dialog');
   this.dialog.className='bw-office-dialog bw-life-dialog';
   this.dialog.onkeydown=e=>e.stopPropagation();
   this.root.append(this.entry,this.dialog);
   this.root.hidden=true;
 }
 get open(){return this.dialog.open;}
 refresh(){
   const c=this.options.state();
   const key=c?JSON.stringify([c.locale,c.demo,c.redact,c.payload.redactMode,c.snapshot.runtime.runtimeId]):'';
   if(key!==this.contextKey){
     this.dialog.close();this.life.reset(this.options.motion);
     this.draft=this.result=this.selected='';this.contextKey=key;
   }
   this.root.hidden=!c;
   if(c)this.entry.textContent=copy[c.locale].title;
 }
 private openMenu(){
   this.populate();
   if(!this.root.hidden)this.dialog.showModal();
 }
 private populate(){
   const c=this.options.state();if(!c)return;
   const s=copy[c.locale],snap=c.snapshot,life=this.life,kind=this.mode;
   const label=(id:string)=>c.redact||c.payload.redactMode?getBotRedactedAlias(id,snap,c.locale):scrubAll(snap.bots[id].name);
   const head=node('header');
   head.append(node('h2',s.title),button(s.close,()=>this.dialog.close()));
   const desk=node('section'),tabs=node('section'),controls=node('section'),note=node('p',this.result);
   desk.className=tabs.className='bw-life-grid';
   note.setAttribute('role','status');
   this.dialog.setAttribute('aria-label',s.title);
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
   for(const k of modes){
     const b=button(s[k],()=>{this.mode=k;this.selected=this.result=this.draft='';this.populate();});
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
     if(ok){this.dialog.close();this.options.render();}else note.textContent=s.invalid;
   };
   const preview=button(s.preview,()=>{
     const current=this.options.state();if(current)start(current);
   });
   actions.append(preview);
   const review=button(s.review,()=>{
     const message=body.value.trim().replace(/\t/g,' ');
     const ids=brief?bots.map(b=>b.id):[picker.value];
     const proof=node('pre',message),back=button(s.edit,()=>this.populate());
     const key=this.contextKey;
     const confirm=button(s.confirm,async()=>{
       const current=this.options.state();
       if(this.pending||!current||!canBrief(current)||key!==this.contextKey||
          current.snapshot.runtime.runtimeId!==snap.runtime.runtimeId||
          (brief&&Object.keys(current.snapshot.bots).length!==ids.length)||
          ids.some(id=>!Object.hasOwn(current.snapshot.bots,id)||current.snapshot.bots[id].name!==snap.bots[id].name||
             current.snapshot.bots[id].homeChatId!==snap.bots[id].homeChatId||
             current.snapshot.bots[id].terminalHandle!==snap.bots[id].terminalHandle)){
         note.textContent=s.invalid;confirm.disabled=true;return;
       }
       this.pending=true;confirm.disabled=true;this.result='';this.populate();
       try{
         const out=await this.options.send(ids,message);
         if(key!==this.contextKey)return;
         this.result=s.accepted+' '+out.accepted.length+' / '+ids.length+(out.unconfirmed.length?' · '+s.unconfirmed+' '+out.unconfirmed.map(label).join('、'):'');
         this.draft='';
         const latest=this.options.state();
         if(out.accepted.length&&latest&&canBrief(latest))start(latest);
         this.options.toast(this.result);
       }catch{if(key===this.contextKey){this.result=s.unconfirmed+' · '+s.invalid;this.options.toast(this.result);}}
       finally{this.pending=false;if(this.dialog.open)this.populate();}
     });
     confirm.className='bw-office-primary';
     const buttons=node('div');buttons.className='bw-office-actions';buttons.append(back,confirm);
     const names=ids.map(id=>label(id)+' ('+id+')').join('、');
     this.dialog.replaceChildren(head,node('h3',s.recipients+' · '+ids.length),node('p',names),proof,buttons,note);
     note.textContent='';back.focus();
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
