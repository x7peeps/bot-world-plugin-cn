import {OFFICE_RECOVERY_COPY} from './i18n-office-recovery.ts';
import type {UiLocale} from '../src/types.ts';

const WAITS=[300,1200,3300] as const;
export type OfficeFault='graphics'|'asset'|'connection';
export class OfficeRetryBudget {
  private retries=0;
  take(){return WAITS[this.retries++]??null;}
  reset(){this.retries=0;}
}
/** A local, noninteractive (when readonly) copy of bundled art, not the prior
 * work canvas or a new URL from the worker. Revocation never uses this fallback. */
export class OfficeRenderRecovery {
  private readonly budget=new OfficeRetryBudget();
  private root:HTMLElement|null=null;
  private label:HTMLElement|null=null;
  private retry:HTMLButtonElement|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private fault:OfficeFault|null=null;
  private exhausted=false;
  private locale:UiLocale='zh-CN';
  private announced=0;
  private stopped=false;
  constructor(private readonly canvas:HTMLCanvasElement,private readonly privateRetry:boolean,
    private readonly attempt:()=>void,private readonly visible:()=>boolean){}
  get recovering(){return this.fault!==null;}
  get blocked(){return this.stopped||this.timer!==null||this.exhausted;}
  fail(reason:OfficeFault,locale:UiLocale,auto=true){
    if(this.stopped)return;
    this.locale=locale;
    const first=this.fault===null;
    this.fault=reason;
    if(first&&this.announced<6){this.announced++;console.warn('Bot World office recovery',reason,this.announced);}
    if(auto&&this.timer===null&&!this.exhausted){
      const wait=this.budget.take();
      if(wait===null)this.exhausted=true;
      else this.timer=setTimeout(()=>{
        this.timer=null;
        if(!this.stopped&&this.fault&&this.visible())this.attempt();
      },wait);
    }
    this.paint();
  }
  healthy(){
    if(!this.fault&&!this.root&&this.timer===null)return;
    if(this.timer!==null)clearTimeout(this.timer);
    this.timer=null;this.fault=null;this.exhausted=false;this.budget.reset();
    this.root?.remove();this.root=null;this.label=null;this.retry=null;
    if(this.canvas.dataset)delete this.canvas.dataset.officeFallback;
  }
  stop(){this.healthy();this.stopped=true;}
  private paint(){
    const parent=this.canvas.parentElement;
    if(!parent||!this.fault)return;
    if(!this.root){
      const doc=this.canvas.ownerDocument;
      const outer=doc.createElement('section');
      outer.className='bw-office-recovery';outer.dataset.officeRecovery='1';
      const message=doc.createElement('p');
      message.setAttribute('role','status');outer.append(message);this.label=message;
      if(this.privateRetry){
        const control=doc.createElement('button');control.type='button';
        control.addEventListener('click',ev=>{
          if(!ev.isTrusted||this.stopped||!this.visible())return;
          if(this.timer!==null)clearTimeout(this.timer);
          this.timer=null;this.exhausted=false;this.budget.reset();this.attempt();
        });
        this.retry=control;outer.append(control);
      }
      parent.append(outer);this.root=outer;
    }
    this.canvas.dataset.officeFallback='1';
    this.root.dataset.officeReason=this.fault;
    const copy=OFFICE_RECOVERY_COPY[this.locale];
    this.label!.textContent=this.exhausted?copy.limited:copy[this.fault];
    if(this.retry)this.retry.textContent=copy.retry;
  }
}
