import {COMPANION_MANUAL_COPY} from './i18n-companion-manual.ts';
import {LIVE_REPLY_MAX,isSafeLiveReply,liveReplyLength} from './live-reply-policy.ts';
import {approvedLivePreset} from './i18n-live-office.ts';
import type {CompanionTestCommand,CompanionTestDraft,CompanionTestResponse} from '../src/live-companion-manual.ts';
import type {UiLocale} from '../src/types.ts';

export type CompanionManualApi=(input:CompanionTestCommand)=>Promise<CompanionTestResponse>;
type Track=Readonly<{id:string;title:string}>;
const element=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{
  const dom=document.createElement(tag);if(text!==undefined)dom.textContent=text;return dom;
};
export class CompanionManualControls{
  readonly root=element('details');
  private session=0;
  private language:UiLocale='zh-CN';
  private inProgress=false;
  private tracks:readonly Track[]=[];
  private candidate:CompanionTestDraft|null=null;
  private input='';
  private track='';
  private canVoice=false;
  private result:CompanionTestResponse=null;
  private clock:ReturnType<typeof setInterval>|null=null;
  private get copy(){return COMPANION_MANUAL_COPY[this.language];}
  constructor(private readonly api:CompanionManualApi,private readonly visible:()=>boolean){
    this.root.className='bw-live-manual';
    this.root.dataset.companionManual='1';
  }
  open(language:UiLocale,tracks:readonly Track[]){
    if(this.language!==language||!this.input)this.input=approvedLivePreset(language,'office')??'';
    this.language=language;this.tracks=tracks;
    if(!this.tracks.some(v=>v.id===this.track))this.track='';
    this.paint();
  }
  close(){
    this.session++;this.inProgress=false;this.result=null;this.candidate=null;this.canVoice=false;
    this.track='';this.input='';this.root.open=false;this.tracks=[];this.stopClock();
    this.root.replaceChildren();
    void this.api({op:'close'}).catch(()=>{});
  }
  private stopClock(){if(this.clock!==null){clearInterval(this.clock);this.clock=null;}}
  private async go(command:CompanionTestCommand,event:MouseEvent){
    if(!event.isTrusted||this.inProgress||document.hidden||!this.visible())return;
    if(command.op==='prepare'&&(this.candidate||!this.root.open))return;
    if(command.op==='commit'&&(!this.candidate||this.candidate.handle!==command.handle||this.candidate.expiresAt<=Date.now()))return;
    if(command.op==='voice'&&!this.canVoice)return;
    const who=this.session;this.inProgress=true;
    if(command.op==='commit')this.candidate=null;
    this.paint();
    let answer:CompanionTestResponse=null;
    try{answer=await this.api(command);}catch{}
    if(who!==this.session||document.hidden||!this.visible())return;
    this.inProgress=false;this.result=answer??{status:'offline'};
    this.candidate=answer?.status==='ready'?answer.draft:null;
    if(answer?.status==='accepted'&&answer.kind==='reply')this.canVoice=answer.voiceReady===true;
    if(command.op==='voice'&&answer?.status!=='busy')this.canVoice=false;
    if(answer?.status==='locked')this.canVoice=false;
    this.paint();
  }
  private makeButton(label:string,name:string,command:()=>CompanionTestCommand,disabled=false){
    const b=element('button',label);b.type='button';b.dataset.v14=name;b.disabled=disabled||this.inProgress;
    b.addEventListener('click',e=>void this.go(command(),e));return b;
  }
  private status(){
    const c=this.copy,r=this.result;if(!r)return '';
    if(r.status==='ready')return c.ready;
    if(r.status==='accepted')return r.kind==='reply'?c.replyOk:r.kind==='qa'?c.qaOk:c.musicOk;
    if(r.status==='wav')return c.wav.replace('{ms}',String(r.milliseconds));
    if(r.status==='text-only')return c.textOnly;
    return c[r.status];
  }
  private paint(){
    this.stopClock();
    const c=this.copy;
    this.root.replaceChildren(element('summary',c.title),element('p',c.note));
    const status=element('p',this.status());status.dataset.v14='status';status.setAttribute('role','status');
    if(this.candidate){
      const draft=this.candidate,card=element('section');card.dataset.v14='draft';
      const heading=element('h4',c.ready);
      const exact=element('p',draft.text??draft.title??draft.reviewId??'');
      const remaining=element('p');remaining.setAttribute('role','status');
      const yes=this.makeButton(c.confirm,'confirm',()=>({op:'commit',handle:draft.handle}));
      const no=element('button',c.cancel);no.type='button';no.dataset.v14='cancel';
      no.addEventListener('click',e=>{if(e.isTrusted){this.candidate=null;this.result=null;this.paint();}});
      const update=()=>{
        const seconds=Math.max(0,Math.ceil((draft.expiresAt-Date.now())/1_000));
        remaining.textContent=seconds?c.remaining.replace('{seconds}',String(seconds)):c.expired;
        if(seconds===0){yes.disabled=true;this.stopClock();}
      };
      update();if(!yes.disabled)this.clock=setInterval(update,250);
      card.append(heading,exact,remaining,no,yes);this.root.append(status,card);return;
    }
    const label=element('label',c.input),input=element('input');
    input.type='text';input.dataset.v14='reply-input';input.maxLength=LIVE_REPLY_MAX;input.value=this.input;input.disabled=this.inProgress;
    input.autocomplete='off';input.spellcheck=false;label.append(input);
    const count=element('p');count.dataset.v14='count';count.setAttribute('role','status');
    const reply=this.makeButton(c.previewReply,'reply-preview',()=>({op:'prepare',value:{kind:'reply',text:input.value}}));
    let attempted=0;
    const countIt=()=>{
      const used=Math.max(attempted,liveReplyLength(input.value));
      count.textContent=c.count.replace('{used}',String(used)).replace('{left}',String(Math.max(0,LIVE_REPLY_MAX-used)));
      reply.disabled=this.inProgress||attempted>LIVE_REPLY_MAX||!isSafeLiveReply(input.value);
      input.setAttribute('aria-invalid',String(reply.disabled&&!this.inProgress));
    };
    const noClip=(e:Event,insert:string|null|undefined)=>{
      if(!insert)return;
      const a=input.selectionStart??input.value.length,b=input.selectionEnd??a;
      const length=liveReplyLength(input.value.slice(0,a)+insert+input.value.slice(b));
      if(length>LIVE_REPLY_MAX){e.preventDefault();attempted=length;countIt();}
    };
    input.addEventListener('beforeinput',e=>noClip(e,e.data??e.dataTransfer?.getData('text/plain')));
    input.addEventListener('paste',e=>noClip(e,e.clipboardData?.getData('text/plain')));
    input.addEventListener('drop',e=>noClip(e,e.dataTransfer?.getData('text/plain')));
    input.addEventListener('input',()=>{this.input=input.value;attempted=0;countIt();});
    countIt();
    this.root.append(label,count,reply);
    if(this.canVoice)this.root.append(this.makeButton(c.voice,'voice',()=>({op:'voice'})));
    const approve=this.makeButton(c.qaApprove,'qa-approve',()=>({op:'prepare',value:{kind:'qa',id:'qa-prev-001',action:'edit_and_approve',
      text:approvedLivePreset(this.language,'office')}}));
    const reject=this.makeButton(c.qaReject,'qa-reject',()=>({op:'prepare',value:{kind:'qa',id:'qa-prev-002',action:'reject'}}));
    this.root.append(element('h4',c.qaTitle),approve,reject);
    const field=element('label',c.choose),select=element('select');select.dataset.v14='tracks';select.disabled=this.inProgress;
    const empty=element('option',c.choose);empty.value='';select.append(empty);
    for(const track of this.tracks){const item=element('option',track.title);item.value=track.id;select.append(item);}
    select.value=this.track;
    const one=this.makeButton(c.musicSelect,'music-preview',()=>({op:'prepare',value:{kind:'music',action:'play_2better',trackId:select.value}}),!this.track);
    // A selection is only an editable local draft. The preview and final
    // confirmation buttons still require separate trusted user gestures.
    select.addEventListener('change',()=>{this.track=select.value;one.disabled=this.inProgress||!select.value;});
    field.append(select);
    const stop=this.makeButton(c.musicStop,'music-stop',()=>({op:'prepare',value:{kind:'music',action:'stop'}}));
    this.root.append(element('h4',c.musicTitle),field,one,stop,status);
  }
}
