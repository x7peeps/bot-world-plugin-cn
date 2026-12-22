import {CAPTURE_VISUAL_COPY} from './i18n-capture-visual.ts';
import {captureVisualId,type CaptureVisualCommand,type CaptureVisualId} from './live-visual-contract.ts';
import type {VisualStatus} from '../src/live-visual-revisions.ts';
import type {UiLocale} from '../src/types.ts';

export type CaptureVisualClient=(cmd:CaptureVisualCommand)=>Promise<VisualStatus|null>;
const make=<K extends keyof HTMLElementTagNameMap>(tag:K)=>document.createElement(tag);
const choice=['apricot-windows','turntable-lagoon'] as const;
const artKey={base:'base','apricot-windows':'windows','turntable-lagoon':'records'} as const;
export class CaptureVisualControls{
  readonly root=make('section');
  private readonly title=make('h4');
  private readonly notice=make('p');
  private readonly status=make('p');
  private readonly check=make('input');
  private readonly checkText=make('span');
  private readonly select=make('select');
  private readonly preload=make('button');
  private readonly rollback=make('button');
  private readonly confirm=make('button');
  private readonly cancel=make('button');
  private readonly refresh=make('button');
  private readonly options=choice.map(id=>{const option=make('option');option.value=id;return option;});
  private locale:UiLocale='zh-CN';
  private state:VisualStatus|null=null;
  private active=false;
  private busy=false;
  private generation=0;
  private timer:ReturnType<typeof setTimeout>|null=null;
  constructor(private readonly client:CaptureVisualClient){
    this.root.className='bw-capture-visual';this.root.hidden=true;
    this.status.setAttribute('role','status');this.status.setAttribute('aria-live','polite');
    const label=make('label');
    this.check.type='checkbox';label.append(this.check,this.checkText);
    this.check.addEventListener('change',()=>this.paint());
    this.select.append(...this.options);
    this.select.addEventListener('change',()=>this.paint());
    const buttons=[this.preload,this.rollback,this.confirm,this.cancel,this.refresh];
    buttons.forEach((b,i)=>{b.type='button';b.dataset.visualControl=['prepare','rollback','confirm','cancel','refresh'][i];});
    this.preload.addEventListener('click',ev=>{
      const id=this.select.value;
      if(this.check.checked&&captureVisualId(id)&&id!=='base')void this.act(ev,{action:'propose',id,reviewed:true});
    });
    this.rollback.addEventListener('click',ev=>{if(this.check.checked)void this.act(ev,{action:'rollback',reviewed:true});});
    this.confirm.addEventListener('click',ev=>{
      if(this.state?.phase==='ready'&&this.state.candidate)void this.act(ev,{action:'commit',revision:this.state.candidate.revision,confirmed:true});
    });
    this.cancel.addEventListener('click',ev=>{
      if(this.state?.candidate)void this.act(ev,{action:'cancel',revision:this.state.candidate.revision});
    });
    this.refresh.addEventListener('click',ev=>void this.act(ev,{action:'status'}));
    this.root.append(this.title,this.notice,this.status,label,this.select,...buttons);
  }
  show(locale:UiLocale){this.locale=locale;if(!this.active){this.active=true;void this.update({action:'status'});}this.paint();}
  hide(){
    if(!this.active)return;
    this.active=false;this.generation++;this.state=null;this.busy=false;this.check.checked=false;
    if(this.timer!==null)clearTimeout(this.timer);
    this.timer=null;this.paint();
  }
  private async act(ev:MouseEvent,cmd:CaptureVisualCommand){
    if(!ev.isTrusted||document.hidden||!this.active||this.busy)return;
    if(cmd.action==='propose'||cmd.action==='rollback')this.check.checked=false;
    await this.update(cmd);
  }
  private async update(cmd:CaptureVisualCommand){
    if(!this.active||this.busy||document.hidden)return;
    if(this.timer!==null)clearTimeout(this.timer);this.timer=null;
    const nonce=this.generation;this.busy=true;
    if(cmd.action!=='status')this.paint();
    try{const s=await this.client(cmd);if(nonce===this.generation)this.state=s;}
    catch{if(nonce===this.generation)this.state=null;}
    finally{
      if(nonce===this.generation){
        this.busy=false;this.paint();
        if(this.active&&this.state&&['preloading','committing'].includes(this.state.phase))
          this.timer=setTimeout(()=>void this.update({action:'status'}),450);
      }
    }
  }
  private paint(){
    const copy=CAPTURE_VISUAL_COPY[this.locale],s=this.state;
    this.root.hidden=!this.active||!s||!s.active;
    if(this.root.hidden||!s?.active)return;
    const label=(id:CaptureVisualId)=>copy[artKey[id]];
    this.title.textContent=copy.title;this.notice.textContent=copy.notice;
    this.checkText.textContent=copy.reviewed;this.select.setAttribute('aria-label',copy.choose);
    this.options.forEach((o,i)=>o.textContent=label(choice[i]));
    const use={inactive:copy.denied,idle:copy.idle,preloading:copy.preloading,ready:copy.ready,committing:copy.committing,
      applied:copy.applied,failed:copy.failed,denied:copy.denied,busy:copy.busy,'not-ready':copy.notReady,limited:copy.limited};
    const status=copy.active+': '+label(s.active.id)+(s.candidate?' · '+copy.candidate+': '+label(s.candidate.id):'')+' · '+use[s.phase];
    if(this.status.textContent!==status)this.status.textContent=status;
    this.root.dataset.visualPhase=s.phase;
    const pending=s.candidate!==null||s.phase==='committing';
    this.preload.textContent=copy.prepare;this.preload.disabled=this.busy||pending||!this.check.checked||s.active.id===this.select.value;
    this.rollback.textContent=copy.rollback;this.rollback.disabled=this.busy||pending||!this.check.checked||s.previous===null;
    this.confirm.textContent=copy.apply;this.confirm.disabled=this.busy||s.phase!=='ready'||s.candidate===null;
    this.cancel.textContent=copy.cancel;this.cancel.disabled=this.busy||s.candidate===null;
    this.refresh.textContent=copy.refresh;this.refresh.disabled=this.busy;
  }
}
