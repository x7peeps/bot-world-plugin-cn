import {buildCredentialsControl,type CredentialsUiHost} from './live-companion-credentials.ts';
import {LIVE_CAPTURE_MENU_COPY} from './i18n-live-capture-menu.ts';
import type {CaptureVisualControls} from './live-visual-controls.ts';
import {isSafeLiveReply,LIVE_REPLY_MAX,liveReplyLength} from './live-reply-policy.ts';
import type {CompanionPreview} from '../src/live-companion-preview.ts';
import {LiveCaptureControls,type CaptureControlsApi} from './live-capture-controls.ts';
import {CompanionManualControls,type CompanionManualApi} from './live-companion-manual-controls.ts';
import {LIVE_COPY,LIVE_REVIEW_COPY,COMPANION_PREVIEW_COPY,COMPANION_DETAILS_COPY,LIVE_REPLY_COPY,approvedLivePreset} from './i18n-live-office.ts';
import {displayText,LiveRoomControl,type LiveDraft,type LiveReceipt} from './live-office-model.ts';
import type {UiLocale} from '../src/types.ts';

const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{
  const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;
};
const button=(label:string,onClick:()=>void)=>{
  const e=node('button',label);e.type='button';e.addEventListener('click',onClick);return e;
};
/** This is never mounted inside the capture view and has no route to the task bridge. */
export class OfficeLiveConsole{
  readonly dialog=node('dialog');
  private readonly output:LiveCaptureControls|null;
  private readonly manual:CompanionManualControls|null;
  private locale:UiLocale='zh-CN';
  private trigger:HTMLElement|null=null;
  private status:LiveReceipt|null=null;
  private voice=false;
  private generation=0;
  private testing=false;
  private includeCapture=true;
  private companion:CompanionPreview|null=null;
  private previewPending=false;
  private previewQueried=false;
  private sequence=0;
  private current:LiveRoomControl;
  private reviews:{at:number;original:string;reply:string;accepted:boolean}[]=[];
  private lastApproved:{kind:LiveDraft['kind'];reply:string}|null=null;
  private readonly visibility=()=>{if(document.hidden&&this.dialog.open)this.close();};
  private readonly leave=()=>{if(this.dialog.open)this.close();};
  constructor(
    mount:HTMLElement,
    private readonly production=new LiveRoomControl(),
    private readonly options:{voiceAvailable?:boolean;read?:(signal:AbortSignal)=>Promise<unknown>;capture?:CaptureControlsApi;captureView?:LiveCaptureControls;rehearsalVisual?:CaptureVisualControls|null;companion?:()=>Promise<CompanionPreview|null>;credentials?:CredentialsUiHost;manual?:CompanionManualApi;onRehearsalCue?:(kind:LiveDraft['kind']|null)=>void}={},
  ){
    this.current=this.production;
    this.output=options.captureView??(options.capture?new LiveCaptureControls(options.capture):null);
    this.manual=options.manual?new CompanionManualControls(options.manual,()=>this.dialog.open&&this.testing&&
      !this.companion?.takeover&&(this.companion?.status==='ready'||this.companion?.status==='empty')):null;
    this.dialog.className='bw-live-console';
    this.dialog.addEventListener('cancel',ev=>{ev.preventDefault();this.close();});
    this.dialog.addEventListener('keydown',ev=>ev.stopPropagation());
    this.dialog.addEventListener('close',()=>{if(!this.dialog.open)this.clear();});
    this.dialog.addEventListener('click',ev=>{if(ev.target===this.dialog)this.close();});
    document.addEventListener('visibilitychange',this.visibility);
    window.addEventListener('pagehide',this.leave);
    mount.append(this.dialog);
  }
  private reading:AbortController|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  get opened(){return this.dialog.open;}
  private get room(){return this.current;}
  open(locale:UiLocale,trigger:HTMLElement|null=null,includeCapture=true){
    if(this.dialog.open)return;
    this.locale=locale;this.trigger=trigger;this.includeCapture=includeCapture;this.room.open();this.status=null;this.voice=false;
    this.generation++;
    this.render();this.dialog.showModal();
    if(this.includeCapture)void this.output?.refresh(locale);void this.read();
  }
  private async read(){
    if(!this.options.read||this.testing||document.hidden||!this.dialog.open||this.reading)return;
    const c=new AbortController();this.reading=c;const gen=this.generation;
    try{
      const row=await this.options.read(c.signal);
      if(c.signal.aborted||gen!==this.generation||!this.dialog.open)return;
      this.ingest(row);
    }catch{/* A disconnected transport never opens a send route. */}
    finally{
      if(this.reading===c)this.reading=null;
      if(gen===this.generation&&this.dialog.open&&!document.hidden)
        this.timer=setTimeout(()=>void this.read(),2000);
    }
  }
  /** Also used by the strictly synthetic browser acceptance harness. */
  ingest(row:unknown){
    if(this.dialog.open&&!this.testing&&this.room.ingest(row))this.render();
  }
  setLocale(locale:UiLocale){if(this.locale!==locale){this.locale=locale;if(this.dialog.open)this.render();}}
  private clear(){
    this.generation++;this.room.close();this.voice=false;
    if(this.testing)this.manual?.close();
    this.options.rehearsalVisual?.hide();
    if(this.testing)this.options.onRehearsalCue?.(null);
    this.testing=false;this.companion=null;this.previewQueried=false;this.previewPending=false;this.current=this.production;this.reviews=[];this.lastApproved=null;if(this.includeCapture)this.output?.close(true);
    this.reading?.abort();this.reading=null;if(this.timer)clearTimeout(this.timer);this.timer=null;
    this.dialog.replaceChildren();
    const anchor=this.trigger;this.trigger=null;
    if(anchor?.isConnected)anchor.focus();
  }
  close(){this.clear();if(this.dialog.open)this.dialog.close();}
  dispose(){this.close();document.removeEventListener('visibilitychange',this.visibility);window.removeEventListener('pagehide',this.leave);this.dialog.remove();}
  private changeTesting(active:boolean){
    this.generation++;this.room.close();this.status=null;this.voice=false;
    if(this.testing&&!active){this.manual?.close();this.options.rehearsalVisual?.hide();}
    this.reading?.abort();this.reading=null;if(this.timer)clearTimeout(this.timer);this.timer=null;
    if(this.testing&&!active)this.options.onRehearsalCue?.(null);
    this.testing=active;this.companion=null;this.previewQueried=false;this.previewPending=false;this.reviews=[];this.lastApproved=null;
    this.current=active?new LiveRoomControl(Date.now,{mode:'fixture',async commit(){return 'preview-only';}}):this.production;
    this.room.open();
    this.render();if(!active)void this.read();
  }
  private async readCompanion(event:MouseEvent){
    if(!event.isTrusted||document.hidden||!this.dialog.open||!this.testing||!this.options.companion||this.previewPending)return;
    const gen=this.generation;
    this.previewPending=true;this.previewQueried=true;
    if(event.currentTarget instanceof HTMLButtonElement)event.currentTarget.disabled=true;
    let result:CompanionPreview|null=null;
    try{result=await this.options.companion();}catch{}
    if(gen!==this.generation||document.hidden||!this.dialog.open||!this.testing)return;
    this.previewPending=false;this.companion=result;
    if(result?.takeover){
      this.room.close();this.room.open();this.lastApproved=null;this.reviews=[];
      this.manual?.close();
      this.options.onRehearsalCue?.(null);
    }else if(result?.batch){
      this.room.ingest({version:1,room:'local-preview',cursor:'companion-'+result.batch.cursor,
        events:result.batch.events.map(e=>({...e,id:('companion-'+e.id).slice(0,96)}))});
    }
    this.render();this.dialog.querySelector<HTMLButtonElement>('[data-companion-preview]')?.focus();
  }
  private addExamples(lines:readonly string[]){
    if(!this.testing||!this.dialog.open||this.companion?.takeover)return;
    const now=Date.now();
    const events=lines.map(text=>({id:'test-'+(++this.sequence),at:now,alias:'',text:displayText(text,240),kind:'message'})).filter(e=>e.text);
    if(events.length&&this.room.ingest({version:1,room:'local-preview',cursor:'batch-'+(++this.sequence),events}))this.render();
  }
  private reviewLocal(draft:LiveDraft,accepted:boolean){
    if(!this.testing||!isSafeLiveReply(draft.body))return;
    const item=this.room.feed.find(e=>e.id===draft.eventId);
    if(!item)return;
    this.reviews.unshift({at:Date.now(),original:item.text,reply:draft.body,accepted});
    this.reviews=this.reviews.slice(0,20);
    if(accepted){
      this.lastApproved={kind:draft.kind,reply:draft.body};
      // The independent test HUD accepts reviewed presets only, never a freeform private answer.
      this.options.onRehearsalCue?.(approvedLivePreset(this.locale,draft.kind)===draft.body?draft.kind:null);
    }
  }
  private async approve(draft:LiveDraft,event:MouseEvent){
    if(!event.isTrusted||document.hidden||!this.dialog.open||this.companion?.takeover||!isSafeLiveReply(draft.body)||!this.room.mayConfirm())return;
    const gen=this.generation;const request=this.room.confirm(draft,this.voice);
    this.render();
    const result=await request;
    if(gen===this.generation&&this.dialog.open){if(result==='preview-only')this.reviewLocal(draft,true);this.status=result;this.render();}
  }
  private renderDetails(v:NonNullable<CompanionPreview['details']>){
    const c=COMPANION_DETAILS_COPY[this.locale];
    const details=node('details');details.dataset.companionReadOnly='1';
    details.append(node('summary',c.title));
    if(v.archive){
      const a=v.archive;
      details.append(node('p',c.archive.replace('{total}',String(a.total)).replace('{approved}',String(a.approved))
        .replace('{song}',String(a.songRequests)).replace('{feedback}',String(a.feedback))));
    }
    for(const [title,rows] of [[c.requests,v.requests.map(row=>row.title||c.unknown)],
      [c.feedback,v.feedback.map(row=>row.text)]] as const){
      details.append(node('h3',title));
      if(!rows.length){details.append(node('p',c.empty));continue;}
      const list=node('ul');
      for(const line of rows)list.append(node('li',line));
      details.append(list);
    }
    details.append(node('p',c.locked));
    return details;
  }
  private render(){
    const s=LIVE_COPY[this.locale],q=LIVE_REVIEW_COPY[this.locale],menu=LIVE_CAPTURE_MENU_COPY[this.locale];
    this.dialog.setAttribute('aria-labelledby','bw-live-console-title');
    const layout=node('section');
    const header=node('header');const title=node('h2',menu.privateTitle);title.id='bw-live-console-title';
    header.append(title,button(s.close,()=>this.close()));
    const state=node('p',this.room.mode==='fixture'?menu.test:this.room.mode==='offline'?menu.offline:undefined);
    state.className='bw-live-connection-msg';
    layout.append(header,state);
    if(this.output&&this.includeCapture){this.output.compact(false);this.output.setLocale(this.locale);layout.append(this.output.root);}
    // Preview is explicit and separate. It never pulls, logs or transmits real viewer data.
    layout.append(button(this.testing?q.stop:q.enable,()=>this.changeTesting(!this.testing)));
    if(this.testing){
      if(this.options.rehearsalVisual){
        const details=node('details');
        details.append(node('summary',LIVE_CAPTURE_MENU_COPY[this.locale].test));
        details.append(this.options.rehearsalVisual.root);
        const visual=this.options.rehearsalVisual;visual.hide();
        details.addEventListener('toggle',()=>{if(details.open)visual.show(this.locale);else visual.hide();});
        layout.append(details);
      }
      if(this.options.credentials)layout.append(buildCredentialsControl(this.locale,this.options.credentials,
        ()=>this.dialog.open&&this.testing,()=>{
          this.manual?.close();this.companion=null;this.previewQueried=false;
          this.dialog.querySelector('[data-companion-manual]')?.remove();
        }));
      if(this.options.companion){
        const c=COMPANION_PREVIEW_COPY[this.locale],read=node('button',c.button);
        read.type='button';read.dataset.companionPreview='1';read.disabled=this.previewPending;
        read.addEventListener('click',e=>void this.readCompanion(e));layout.append(read);
        if(this.previewQueried){
          const msg=node('p',this.companion?.takeover?c.takeover:this.companion?.status==='ready'?c.ready:
            this.companion?.status==='empty'?c.empty:c.offline);
          msg.setAttribute('role','status');layout.append(msg);
        }
        if(this.companion&&(this.companion.status==='ready'||this.companion.status==='empty')){
          const v=this.companion;
          layout.append(node('p',c.pending.replace('{total}',String(v.pending)).replace('{blocked}',String(v.blocked))),
            node('p',v.dalu==='ready'?c.dalu:c.daluOff));
          if(v.details)layout.append(this.renderDetails(v.details));
          if(this.manual){this.manual.open(this.locale);layout.append(this.manual.root);}
        }
      }
      const form=node('form');
      const input=node('input');input.maxLength=480;input.placeholder=q.input;input.setAttribute('aria-label',q.input);
      const submit=node('button',q.add);submit.type='submit';
      form.append(input,submit);
      form.addEventListener('submit',(ev)=>{ev.preventDefault();this.addExamples([input.value]);});
      const preset=button(q.preset,()=>this.addExamples(q.examples));
      if(this.companion?.takeover)input.disabled=submit.disabled=preset.disabled=true;
      layout.append(form,preset,node('h3',q.review));
      const figure=node('figure');figure.className='bw-live-content-preview';
      const image=node('img');image.alt=q.previewTitle;image.src=new URL('../assets/themes/startup_office/bg.jpg',import.meta.url).href;
      const label=node('figcaption',q.previewTitle);
      const hint=node('p',q.previewHint);
      figure.append(image,label,hint);
      if(this.lastApproved){const question=node('p',q.publicQuestions[this.lastApproved.kind]);question.dataset.publicQuestion='1';figure.append(question,node('p',this.lastApproved.reply));}
      layout.append(figure);
    }
    const feed=node('ol');feed.className='bw-live-feed';
    for(const entry of this.room.feed){
      const row=node('li'),alias=node('strong',entry.alias||s.anonymous),text=node('p',entry.text||s.reaction);
      // Deliberately never emit anchors or markup for user-controlled strings.
      const preview=button(s.preview,()=>{this.status=null;const draft=this.room.preview(entry.id,this.locale);this.render();if(draft)this.dialog.querySelector<HTMLElement>(draft.fixedBoundary?'[data-live-confirm]':'[data-live-reply]')?.focus();});
      row.append(alias,text,preview);feed.append(row);
    }
    if(!this.room.feed.length)feed.append(node('li',s.empty));
    layout.append(feed);
    const draft=this.room.currentDraft;
    if(draft){
      const review=node('section');review.dataset.liveDraft='1';
      const copy=LIVE_REPLY_COPY[this.locale];
      const intro=node('h3',s.preview);
      const editor=node('input');editor.type='text';editor.value=draft.body;editor.maxLength=LIVE_REPLY_MAX;
      editor.autocomplete='off';editor.spellcheck=false;editor.id='bw-live-reply-editor';
      editor.dataset.liveReply='1';editor.className='bw-live-answer';editor.readOnly=draft.fixedBoundary;
      editor.setAttribute('aria-describedby','bw-live-reply-counter bw-live-reply-notice');
      const label=node('label',copy.label);label.htmlFor=editor.id;
      const budget=node('p');budget.id='bw-live-reply-counter';budget.dataset.liveReplyBudget='1';budget.setAttribute('role','status');
      const notice=node('p');notice.id='bw-live-reply-notice';notice.dataset.liveReplyNotice='1';notice.setAttribute('role','status');
      const cancel=button(s.cancel,()=>{this.room.cancelDraft();this.render();});
      const confirm=node('button',this.testing?q.approve:s.confirm);
      confirm.type='button';confirm.dataset.liveConfirm='1';
      let attempted=0;
      const refresh=()=>{
        const count=Math.max(attempted,liveReplyLength(editor.value)), over=count>LIVE_REPLY_MAX;
        const safe=!over&&isSafeLiveReply(editor.value);
        budget.textContent=copy.budget.replace('{used}',String(count)).replace('{max}',String(LIVE_REPLY_MAX))
          .replace('{remaining}',String(Math.max(0,LIVE_REPLY_MAX-count)));
        notice.textContent=over?copy.tooLong:!safe?copy.unsafe:editor.readOnly?copy.fixed:'';
        notice.hidden=!notice.textContent;
        editor.setAttribute('aria-invalid',String(!safe));
        confirm.disabled=!safe||!this.room.mayConfirm()||this.room.currentDraft?.body!==editor.value||this.companion?.takeover===true;
      };
      const update=()=>{
        attempted=0;
        const active=this.room.currentDraft;
        if(active&&!active.fixedBoundary)this.room.editReply(active,editor.value);
        refresh();
      };
      const preventClipping=(event:Event,insert:string|null|undefined)=>{
        if(editor.readOnly||!insert)return;
        const a=editor.selectionStart??editor.value.length,b=editor.selectionEnd??a;
        const intended=editor.value.slice(0,a)+insert+editor.value.slice(b);
        if(liveReplyLength(intended)>LIVE_REPLY_MAX){
          event.preventDefault();attempted=liveReplyLength(intended);refresh();
        }
      };
      editor.addEventListener('beforeinput',e=>preventClipping(e,e.data??e.dataTransfer?.getData('text/plain')));
      editor.addEventListener('paste',e=>preventClipping(e,e.clipboardData?.getData('text/plain')));
      editor.addEventListener('drop',e=>preventClipping(e,e.dataTransfer?.getData('text/plain')));
      editor.addEventListener('input',update);
      confirm.addEventListener('click',e=>{
        refresh();
        const exact=this.room.currentDraft;
        if(!confirm.disabled&&exact&&exact.body===editor.value)void this.approve(exact,e);
      });
      const restore=button(copy.restore,()=>{
        const preset=approvedLivePreset(this.locale,draft.kind);
        if(!preset||editor.readOnly)return;
        editor.value=preset;update();editor.focus();
      });
      restore.hidden=draft.fixedBoundary;
      refresh();
      review.append(intro,label,editor,budget,notice,cancel,confirm,restore);
      if(this.testing)review.append(button(q.reject,()=>{
        const active=this.room.currentDraft;if(active)this.reviewLocal(active,false);
        this.room.cancelDraft();this.render();
      }));
      layout.append(review);
    }
    if(this.options.voiceAvailable&&this.room.mode==='verified'){
      const lb=node('label'),box=node('input');box.type='checkbox';box.checked=this.voice;
      box.addEventListener('change',()=>{this.voice=box.checked;});
      lb.append(box,document.createTextNode(s.voice));layout.append(lb);
    }
    if(this.testing&&this.reviews.length){
      const log=node('details');log.append(node('summary',q.history));
      const rows=node('ol');for(const r of this.reviews){
        const decision=(r.accepted?q.approved:q.rejected)+' · '+q.reviewer+' · '+new Date(r.at).toLocaleTimeString(this.locale);
        const row=node('li');row.append(node('strong',decision),node('p',r.original),node('p',r.reply));rows.append(row);
      }
      log.append(rows);layout.append(log);
    }
    const outcome=this.status?this.status==='preview-only'?s.previewOnly:this.status==='sent'?s.sent:
      this.status==='offline'?s.offline:this.status==='throttled'?s.throttled:s.rejected:'';
    const status=node('p',outcome);status.setAttribute('role','status');layout.append(status);
    this.dialog.replaceChildren(layout);
  }
}
