import {CaptureVisualControls,type CaptureVisualClient} from './live-visual-controls.ts';
import {CAPTURE_TOKEN_PATTERN} from './live-output-state.ts';
import {CAPTURE_CONTROL_COPY} from './i18n-live-office.ts';
import type {UiLocale} from '../src/types.ts';
import type {CaptureOutputStatus,CaptureStartResult} from '../src/live-output-server.ts';

export type CaptureControlsApi={
  visual?:CaptureVisualClient;
  status:()=>Promise<CaptureOutputStatus>;
  start:(rehearsal:boolean)=>Promise<CaptureStartResult>;
  stop:()=>Promise<CaptureOutputStatus>;
};
const q=<K extends keyof HTMLElementTagNameMap>(tag:K,t?:string)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
const checkedUrl=(v:unknown)=>{
  if(typeof v!=='string')return null;
  try{
    const u=new URL(v),keys=new URLSearchParams(u.hash.slice(1));
    let keyCount=0;keys.forEach(()=>{keyCount++;});
    return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port==='18767'&&u.pathname==='/capture/'&&
      !u.search&&!u.username&&!u.password&&keyCount===1&&CAPTURE_TOKEN_PATTERN.test(keys.get('key')??'')?u.href:null;
  }catch{return null;}
};
/** Only mounted in the private control panel. Never navigates, launches a window or starts a stream. */
export class LiveCaptureControls{
  static privateLink(url:unknown){return checkedUrl(url);}
  readonly root=q('section');
  private locale:UiLocale='zh-CN';
  private epoch=0;
  private link:string|null=null;
  private reveal=false;
  private running=false;
  private rehearsal=false;
  private trouble:CaptureStartResult['error'];
  private copied=false;
  private result:CaptureOutputStatus|null=null;
  private readonly hot:CaptureVisualControls|null;
  constructor(private readonly client:CaptureControlsApi){
    this.root.className='bw-live-capture-controls';this.hot=client.visual?new CaptureVisualControls(client.visual):null;
  }
  close(preserveActive=false){
    this.hot?.hide();this.epoch++;this.reveal=false;
    if(!preserveActive||this.result?.phase!=='ready')this.link=null;
    this.copied=false;this.running=false;this.root.replaceChildren();
  }
  compact(next:boolean){this.root.classList.toggle('bw-live-capture-compact',next);}
  clearLinkPresentation(){this.reveal=false;this.copied=false;this.paint();}
  async refresh(locale:UiLocale){
    this.locale=locale;this.paint();
    const stamp=this.epoch;
    try{const s=await this.client.status();if(stamp===this.epoch){this.result=s;if(s.phase!=='ready'||s.canManage===false){this.link=null;this.reveal=false;}this.paint();}}catch{}
  }
  setLocale(locale:UiLocale){if(this.locale!==locale){this.locale=locale;this.paint();}}
  private async change(start:boolean,event:MouseEvent){
    if(!event.isTrusted||document.hidden||this.running)return;
    this.running=true;this.copied=false;this.trouble=undefined;this.paint();const stamp=this.epoch;
    try{
      const answer=start?await this.client.start(this.rehearsal):await this.client.stop();
      if(stamp!==this.epoch)return;
      this.result=answer;this.trouble=(answer as CaptureStartResult).error;
      this.link=start?checkedUrl((answer as CaptureStartResult).url):null;
      this.reveal=false;
    }catch{if(stamp===this.epoch)this.trouble='unavailable';}
    finally{if(stamp===this.epoch){this.running=false;this.paint();}}
  }
  private paint(){
    const c=CAPTURE_CONTROL_COPY[this.locale],header=q('h3',c.title),note=q('p',c.note);
    const phase=this.result?.phase??'stopped';
    const badge=q('p',this.trouble?this.trouble==='occupied'?c.occupied:this.trouble==='closing'?c.closing:c.error:
      phase==='ready'?c.ready:phase==='closing'?c.closing:c.off);
    badge.className='bw-capture-source-phase';badge.setAttribute('role','status');this.root.replaceChildren(header,note,badge);
    if(phase!=='ready'){
      const line=q('label'),box=q('input');
      box.type='checkbox';box.checked=this.rehearsal;box.disabled=this.running||phase==='closing';
      box.addEventListener('change',()=>{this.rehearsal=box.checked;});line.append(box,document.createTextNode(c.rehearsal));
      this.root.append(line);
    }
    const b=q('button',phase==='ready'?c.stop:c.start);b.dataset.captureAction=phase==='ready'?'stop':'start';
    b.type='button';b.disabled=this.running||phase==='closing'||this.result?.canManage===false;
    b.addEventListener('click',e=>void this.change(phase!=='ready',e));
    this.root.append(b);
    if(phase==='closing'){
      const refresh=q('button',c.refresh);refresh.type='button';refresh.dataset.captureAction='refresh';
      refresh.addEventListener('click',()=>void this.refresh(this.locale));this.root.append(refresh);
    }
    if(this.hot&&phase==='ready'&&this.rehearsal){
      this.root.append(this.hot.root);this.hot.show(this.locale);
    }else this.hot?.hide();
    if(phase!=='ready'||!this.link)return;
    const copy=q('button',this.copied?c.copied:c.copy);copy.type='button';
    copy.dataset.captureAction='copy';
    copy.addEventListener('click',event=>{
      if(!event.isTrusted||!this.link||document.hidden)return;
      const gen=this.epoch,link=this.link;
      const result=(wasCopied:boolean)=>{
        if(gen!==this.epoch||link!==this.link||document.hidden)return;
        this.copied=wasCopied;this.reveal=!wasCopied;this.paint();
      };
      if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(link).then(()=>result(true),()=>result(false));
      else result(false);
    });
    const show=q('button',this.reveal?c.hide:c.show);show.type='button';
    show.addEventListener('click',ev=>{if(ev.isTrusted){this.reveal=!this.reveal;this.paint();}});
    this.root.append(copy,show);
    if(this.reveal){
      const url=q('input');url.type='text';url.readOnly=true;url.autocomplete='off';url.spellcheck=false;
      url.value=this.link;url.setAttribute('aria-label',c.localLink);this.root.append(url);
    }
  }
}
