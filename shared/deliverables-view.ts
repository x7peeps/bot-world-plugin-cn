import { DELIVERABLES_STRINGS as copy } from './i18n-deliverables.ts';
import type { UiLocale } from '../src/types.ts';
import type { Rect } from './motion.ts';
import type { DeliverableEntry, DeliverablesApi } from './deliverable-types.ts';

export type DeliverableAnchor={id:string;name:string;left:number;top:number;size:number};
type Context={key:string;locale:UiLocale};
const overlaps=(a:Rect,b:Rect)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function placeDeliverablePin(body:Rect,view:Rect,occupied:readonly Rect[]):Rect|null{
  const [x,y,w]=body,[vx,vy,vw,vh]=view;
  const size=24;
  // Left is only a fallback near the right edge or a neighbor. Never occupy
  // the central head lane reserved for speech, nor intercept the sprite itself.
  for(const side of [1,-1])for(const rise of [9,18,0]){
    const left=side>0?x+w+4:x-size-4,top=y-rise;
    const area:Rect=[left,top,size,size];
    if(left<vx+2||top<vy+2||left+size>vx+vw-2||top+size>vy+vh-2)continue;
    if(!occupied.some(r=>overlaps(r,area)))return area;
  }
  return null;
}

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string){
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  return el;
}
function button(label:string,action:()=>void){
  const el=node('button',label);
  el.type='button';
  el.addEventListener('click',action);
  return el;
}
function appendMarkdown(host:HTMLElement,text:string){
  // A conservative Markdown subset: no HTML, loaded links, images, iframes or code execution.
  let code:string[]|null=null,list:HTMLUListElement|null=null;
  for(const line of text.split(/\r?\n/).slice(0,5000)){
    if(/^\s*```/.test(line)){
      if(code){host.append(node('pre',code.join('\n')));code=null;}
      else code=[];
      list=null;continue;
    }
    if(code){code.push(line);continue;}
    if(!line.trim()){list=null;continue;}
    const h=line.match(/^(#{1,6})\s+(.*)$/);
    if(h){host.append(node(h[1].length===1?'h4':h[1].length===2?'h5':'h6',h[2]));list=null;continue;}
    const m=line.match(/^\s*[-*+]\s+(.*)$/);
    if(m){
      if(!list){list=node('ul');host.append(list);}
      list.append(node('li',m[1]));
      continue;
    }
    list=null;
    host.append(node('p',line));
  }
  if(code)host.append(node('pre',code.join('\n')));
}

export class DeliverablesView{
  readonly root=node('div');
  readonly dialog=node('dialog');
  ids:ReadonlySet<string>=new Set();
  private context:Context|null=null;
  private locale:UiLocale='zh-CN';
  private contextVersion=0;
  private query=0;
  private load=0;
  private catalogPending=false;
  private catalogAt=0;
  private pins=new Map<string,HTMLButtonElement>();
  private selected:{botId:string;name:string}|null=null;
  private selectionButton:HTMLElement|null=null;
  private poll:ReturnType<typeof setInterval>|null=null;
  private pollPending=false;
  private releasePreview:(()=>void)|null=null;

  constructor(parent:HTMLElement,private readonly api:DeliverablesApi,private readonly repaint:()=>void){
    this.root.className='bw-delivery-pins';
    this.dialog.className='bw-delivery-dialog';
    this.dialog.setAttribute('aria-labelledby','bw-delivery-heading');
    this.dialog.addEventListener('close',()=>{
      // A delayed close event from a previous invocation must not reset a new one.
      if(this.dialog.open)return;
      this.resetPreview();
      this.dialog.replaceChildren();
      this.selected=null; this.query++;
      const btn=this.selectionButton;
      this.selectionButton=null;
      if(btn?.isConnected&&!btn.hidden)btn.focus();
    });
    this.dialog.addEventListener('keydown',event=>event.stopPropagation());
    this.dialog.addEventListener('cancel',()=>{this.resetPreview();this.query++;});
    parent.append(this.root,this.dialog);
  }

  sync(next:Context|null){
    const changed=next?.key!==this.context?.key;
    this.context=next;
    if(next)this.locale=next.locale;
    if(changed){
      this.contextVersion++;
      this.catalogPending=false;
      this.catalogAt=0;
      this.ids=new Set();
      this.anchors([]);
      this.clear();
    }
    if(!next||this.catalogPending||Date.now()-this.catalogAt<25_000)return;
    this.catalogAt=Date.now();
    const version=this.contextVersion;
    this.catalogPending=true;
    void this.api.catalog().then(ids=>{
      if(version!==this.contextVersion||!this.context)return;
      this.ids=new Set(ids);
      if(this.selected&&!this.ids.has(this.selected.botId))this.clear();
      this.repaint();
    }).catch(()=>{}).finally(()=>{
      if(version===this.contextVersion)this.catalogPending=false;
    });
  }

  anchors(list:readonly DeliverableAnchor[]){
    const seen=new Set<string>();
    const s=copy[this.locale];
    for(const a of list){
      if(!this.context||!this.ids.has(a.id))continue;
      seen.add(a.id);
      let pin=this.pins.get(a.id);
      if(!pin){
        const id=a.id;
        pin=button('',()=>{const name=pin?.dataset.botName;if(name)void this.open(id,name,pin!);});
        pin.className='bw-delivery-pin';
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 20 20');
        svg.setAttribute('aria-hidden','true');
        const path=document.createElementNS(svg.namespaceURI,'path');
        path.setAttribute('d','M2.5 6h5l1.5 1.8h8.5v7.8H2.5V6Zm0 0V4.7h5.3L9 6h7v1.8');
        svg.append(path);pin.append(svg);
        this.pins.set(a.id,pin); this.root.append(pin);
      }
      const label=a.name+' · '+s.label;
      if(pin.title!==label){
        pin.title=label;pin.setAttribute('aria-label',label);pin.dataset.botName=a.name;
      }
      const pos='translate('+a.left.toFixed(1)+'px,'+a.top.toFixed(1)+'px)';
      if(pin.style.transform!==pos)pin.style.transform=pos;
      pin.hidden=false;
    }
    for(const [id,pin] of this.pins)if(!seen.has(id)){
      if(!this.context||!this.ids.has(id)){pin.remove();this.pins.delete(id);}
      else pin.hidden=true;
    }
  }

  clear(){
    this.query++;
    this.resetPreview();
    this.selected=null;
    if(this.dialog.open)this.dialog.close();
    this.dialog.replaceChildren();
  }

  async open(botId:string,name:string,trigger:HTMLElement){
    if(!this.context||!this.ids.has(botId))return;
    this.resetPreview();
    const q=++this.query;
    this.selectionButton=trigger;
    this.selected={botId,name};
    const s=copy[this.locale];
    const title=node('h3',name+' · '+s.label);title.id='bw-delivery-heading';
    const head=node('header');head.append(title,button(s.close,()=>this.clear()));
    const body=node('div');body.className='bw-delivery-body';
    const list=node('ul');list.className='bw-delivery-list';
    const detail=node('article',s.working);detail.className='bw-delivery-content';
    detail.setAttribute('aria-live','polite');
    body.append(list,detail);
    this.dialog.replaceChildren(head,body);
    if(!this.dialog.open)this.dialog.showModal();
    try{
      const entries=await this.api.list(botId);
      if(q!==this.query||!this.dialog.open||!this.context)return;
      for(const entry of entries){
        const li=node('li');
        const b=button(entry.name,()=>{
          list.querySelectorAll('button').forEach(row=>row.removeAttribute('aria-current'));
          b.setAttribute('aria-current','true');
          void this.preview(botId,entry,detail);
        });
        b.title=entry.name;
        li.append(b); list.append(li);
      }
      detail.textContent=entries.length?s.select:s.empty;
    }catch{
      if(q===this.query&&this.dialog.open)detail.textContent=s.changed;
    }
  }

  private resetPreview(){
    this.load++;
    if(this.poll){clearInterval(this.poll);this.poll=null;}
    this.releasePreview?.();
    this.releasePreview=null;
  }

  private async preview(botId:string,entry:DeliverableEntry,host:HTMLElement){
    this.resetPreview();
    const generation=this.load;
    const isCurrent=()=>generation===this.load&&this.dialog.open&&this.selected?.botId===botId&&!!this.context;
    const s=copy[this.locale];
    const title=node('h4',entry.name);
    const size=entry.size>=1024*1024?(entry.size/(1024*1024)).toFixed(1)+' MiB':entry.size>=1024?(entry.size/1024).toFixed(1)+' KiB':entry.size+' B';
    const meta=node('small',size+' · '+new Date(entry.modifiedMs).toLocaleString(this.locale));
    const area=node('div');
    const fail=(label:string)=>{if(isCurrent()){this.resetPreview();area.textContent=label;}};
    host.replaceChildren(title,meta,area);
    if(entry.kind==='info'||!Number.isSafeInteger(entry.size)||entry.size<=0||entry.size>16*1024*1024){area.textContent=s.unsupported;return;}
    area.textContent=s.working;
    const verify=async()=>{
      if(this.pollPending||!isCurrent())return;
      this.pollPending=true;
      try{if(!await this.api.valid(botId,entry.token))fail(s.changed);}
      catch{fail(s.changed);}
      finally{this.pollPending=false;}
    };
    this.poll=setInterval(()=>void verify(),2500);
    try{
      const bytes=new Uint8Array(entry.size);
      let offset=0;
      while(offset<bytes.length){
        const part=await this.api.part(botId,entry.token,offset);
        if(!isCurrent())return;
        if(!part||part.offset!==offset||part.size<=0||part.size>bytes.length-offset){fail(s.changed);return;}
        const text=atob(part.base64);
        if(text.length!==part.size){fail(s.changed);return;}
        for(let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);
        offset+=text.length;
        if(part.done!==(offset===bytes.length)){fail(s.changed);return;}
      }
      if(!isCurrent())return;
      if(!await this.api.valid(botId,entry.token)){fail(s.changed);return;}
      if(!isCurrent())return;
      area.replaceChildren();
      if(entry.kind==='markdown'||entry.kind==='text'){
        const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
        if(text.includes('\u0000'))throw Error('Not text');
        if(entry.kind==='markdown')appendMarkdown(area,text);
        else area.append(node('pre',text));
      }else if(entry.kind==='pdf'){
        const pdf=await import('./vendor/pdfjs/pdf.min.mjs');
        if(!isCurrent())return;
        pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
        const task=pdf.getDocument({data:bytes,isEvalSupported:false,useWasm:false,enableXfa:false,useWorkerFetch:false,
          disableAutoFetch:true,disableStream:true,stopAtErrors:true,verbosity:0,maxImageSize:16_000_000});
        this.releasePreview=()=>{void task.destroy().catch(()=>{});};
        const doc=await task.promise;
        if(!isCurrent())return;
        if(doc.numPages<1||doc.numPages>120)throw Error('Page count');
        let page=1, renderSeq=0, cancel:(()=>void)|null=null;
        const count=node('span'), canvas=node('canvas');canvas.setAttribute('aria-label',s.page);
        this.releasePreview=()=>{cancel?.();void task.destroy().catch(()=>{});};
        const render=async()=>{
          const seq=++renderSeq;
          prev.disabled=page===1;next.disabled=page===doc.numPages;count.textContent=page+' / '+doc.numPages;
          cancel?.();
          const p=await doc.getPage(page);
          if(!isCurrent()||seq!==renderSeq)return;
          const v=p.getViewport({scale:1});
          const view=p.getViewport({scale:Math.min(1.75,1500/Math.max(1,v.width),1800/Math.max(1,v.height))});
          if(!Number.isFinite(view.width)||!Number.isFinite(view.height)||view.width<1||view.height<1)throw Error('Page size');
          canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
          const renderTask=p.render({canvas,canvasContext:canvas.getContext('2d'),viewport:view,annotationMode:pdf.AnnotationMode.DISABLE});
          cancel=()=>renderTask.cancel();
          try{await renderTask.promise;}catch(e){if(seq===renderSeq&&isCurrent())throw e;}
        };
        const prev=button(s.back,()=>{if(page>1){page--;void render().catch(()=>fail(s.unsupported));}});
        const next=button(s.next,()=>{if(page<doc.numPages){page++;void render().catch(()=>fail(s.unsupported));}});
        const toolbar=node('div');toolbar.className='bw-delivery-pages';toolbar.append(prev,count,next);
        area.append(toolbar,canvas);
        await render();
      }else{
        const url=URL.createObjectURL(new Blob([bytes],{type:entry.mime}));
        this.releasePreview=()=>URL.revokeObjectURL(url);
        if(entry.kind==='image'){
          const img=node('img'); img.alt=s.image;
          img.onerror=()=>fail(s.unsupported);
          img.onload=()=>{if(img.naturalWidth*img.naturalHeight>28_000_000)fail(s.unsupported);};
          img.src=url;
          area.append(img);
        }else{
          const video=node('video');video.preload='metadata';video.controls=true;video.playsInline=true;
          video.onerror=()=>fail(s.unsupported);video.src=url;
          area.append(video);
        }
      }
    }catch{fail(s.unsupported);}
  }
}
