import {RECORD_PREVIEW_COPY} from './i18n-record-player.ts';
import {recordText,type RecordCandidate,type LyricCue} from './record-player.ts';
import type {UiLocale} from '../src/types.ts';
type Client={catalog:()=>Promise<readonly RecordCandidate[]>;clip:(id:string)=>Promise<Readonly<{title:string;cues:readonly LyricCue[]}>|null>};
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,label?:string)=>{const n=document.createElement(tag);if(label)n.textContent=label;return n;};
export class RecordPreview{
  private readonly dialog=make('dialog');
  private epoch=0;
  private clip:Readonly<{scope:'candidate';title:string;cues:readonly LyricCue[];started:number}>|null=null;
  private closeTimer:ReturnType<typeof setTimeout>|null=null;
  private readonly hide=()=>{if(document.hidden)this.stop();};
  constructor(parent:HTMLElement,private readonly client:Client,private readonly render:()=>void){
    this.dialog.className='bw-record-preview';
    this.dialog.addEventListener('cancel',()=>this.stop());
    document.addEventListener('visibilitychange',this.hide);parent.append(this.dialog);
  }
  get visual(){return this.clip?{...this.clip,atMs:Math.max(0,Date.now()-this.clip.started),active:true}:null;}
  stop(){
    const redraw=!!this.clip;this.epoch++;this.clip=null;
    if(this.closeTimer!==null){clearTimeout(this.closeTimer);this.closeTimer=null;}
    if(this.dialog.open)this.dialog.close();this.dialog.replaceChildren();
    if(redraw)this.render();
  }
  destroy(){document.removeEventListener('visibilitychange',this.hide);this.stop();this.dialog.remove();}
  async open(locale:UiLocale){
    if(document.hidden||this.dialog.open)return;
    const words=RECORD_PREVIEW_COPY[locale],stamp=++this.epoch;
    const header=make('h2',words.title),note=make('p',words.note),list=make('div'),close=make('button',words.close);
    close.type='button';close.addEventListener('click',()=>this.stop());
    this.dialog.setAttribute('aria-label',words.title);this.dialog.replaceChildren(header,note,list,close);this.dialog.showModal();
    let rows:readonly RecordCandidate[]=[];
    try{rows=await this.client.catalog();}catch{}
    if(stamp!==this.epoch||!this.dialog.open)return;
    if(!rows.length){list.textContent=words.empty;return;}
    const ul=make('ul'),search=make('input'),more=make('button',words.more);
    search.type='search';search.placeholder=words.search;search.setAttribute('aria-label',words.search);
    more.type='button';let limit=32;
    list.append(search,ul,more);
    const page=()=>{
      ul.replaceChildren();
      const q=search.value.trim().slice(0,48).toLocaleLowerCase();
      const matches=rows.filter(x=>x.title.toLocaleLowerCase().includes(q));
      more.hidden=matches.length<=limit;
      for(const row of matches.slice(0,limit)){
      const title=recordText(row.title,48);if(!title)continue;
      const button=make('button',title);
      button.type='button';button.title=words.preview;const li=make('li');li.append(button);ul.append(li);
      button.addEventListener('click',async event=>{
        if(!event.isTrusted||stamp!==this.epoch||document.hidden||!this.dialog.open)return;
        const request=++this.epoch;
        let clip:Awaited<ReturnType<Client['clip']>>=null;
        try{clip=await this.client.clip(row.id);}catch{}
        if(request!==this.epoch||document.hidden||!this.dialog.open)return;
        if(!clip){list.textContent=words.empty;return;}
        this.dialog.close();
        const now=Date.now();
        const base=clip.cues[0]?.ms??0;
        this.clip={...clip,scope:'candidate',started:now, cues:clip.cues.map(x=>({...x,ms:x.ms-base+450}))};
        const end= Math.min(25_000,(this.clip.cues.at(-1)?.ms??6500)+4000);
        this.closeTimer=setTimeout(()=>this.stop(),end);
        this.render();
      });
      }
    };
    search.addEventListener('input',()=>{limit=32;page();});
    more.addEventListener('click',()=>{limit=Math.min(512,limit+32);page();});
    page();
  }
}
