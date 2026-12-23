import {
  CAPTURE_VISUALS,makeVisualRevision,
  type CaptureVisualAck,type CaptureVisualLayer,type CaptureVisualRevision,type CaptureVisualState,
} from '../shared/live-visual-contract.ts';

type Slot={revision:CaptureVisualRevision;layer:CaptureVisualLayer|null};
type Work={source:string;revision:CaptureVisualRevision};
type Delivery=(report:CaptureVisualAck)=>Promise<boolean>;
type BufferOptions={
  load?:typeof loadCaptureVisual;
  switched?:(revision:CaptureVisualRevision)=>void;
  visiblePage?:()=>boolean;
};
const same=(a:CaptureVisualRevision,b:CaptureVisualRevision)=>a.id===b.id&&a.revision===b.revision&&a.digest===b.digest;
const reference=(a:Work)=>a.source+':'+a.revision.revision+':'+a.revision.id;
const base=()=>({revision:makeVisualRevision('base',0),layer:null});

/** Bound by a compiled entry, not by the state payload. No execution, URL, user file,
 * layout, or canvas dimensions can be supplied by an operator or an audience. */
export async function loadCaptureVisual(revision:CaptureVisualRevision,signal:AbortSignal):Promise<CaptureVisualLayer|null>{
  const item=CAPTURE_VISUALS[revision.id];
  if(!item.file)return null;
  const r=await fetch(item.file,{cache:'no-store',credentials:'same-origin',redirect:'error',
    signal:AbortSignal.any([signal,AbortSignal.timeout(2800)])});
  if(!r.ok||r.headers.get('content-type')!=='image/png'||r.headers.get('content-length')!==String(item.bytes)||!r.body)throw Error('visual media');
  const reader=r.body.getReader(),bytes=new Uint8Array(item.bytes);
  let n=0;
  try{
    for(;;){
      const part=await reader.read();
      if(part.done)break;
      if(n+part.value.length>bytes.length)throw Error('visual bound');
      bytes.set(part.value,n);n+=part.value.length;
    }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  if(n!==item.bytes||signal.aborted)throw Error('visual size');
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==item.digest||signal.aborted)throw Error('visual digest');
  const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
  try{
    const [,,w,h]=item.box;
    if(image.width!==w||image.height!==h||signal.aborted)throw Error('visual geometry');
    const spare=document.createElement('canvas');
    spare.width=w;spare.height=h;
    const draw=spare.getContext('2d',{willReadFrequently:true});
    if(!draw)throw Error('visual compositor');
    draw.drawImage(image,0,0);
    const pixels=draw.getImageData(0,0,w,h).data;
    let nonempty=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>24&&++nonempty>16)break;
    if(nonempty<=16)throw Error('empty visual');
    return {surface:spare,box:item.box};
  }finally{image.close();}
}

/** A visible buffer and one spare. No DOM replacement, time reset or audio call.
 * Missing/failed input never blanks the previously painted canvas. */
export class CaptureVisualBuffer{
  private visible:Slot=base();
  private spare:Slot|null=null;
  private state:CaptureVisualState|null=null;
  private source='';
  private busy=false;
  private locked=false;
  private failed='';
  private done='';
  private confirmedPaint='';
  private work:AbortController|null=null;
  private cachedReceipt:{key:string;tries:number;ok:boolean}|null=null;
  constructor(private readonly replace:(visual:CaptureVisualLayer|null)=>boolean,private readonly report:Delivery,
    private readonly options:BufferOptions={}){}
  observe(state:CaptureVisualState){
    if(this.locked)return;
    // A new source gets a new authenticated page. A late response from another
    // source/dead generation must not reset what the viewer was watching.
    if(this.source&&this.source!==state.source)return;
    this.source=state.source;this.state=state;void this.pump();
  }
  suspend(){this.work?.abort();this.spare=null;this.state=null;}
  close(){this.locked=true;this.suspend();this.visible=base();}
  private desired():Work|null{
    const s=this.state;
    if(!s)return null;
    const revision=!same(s.active,this.visible.revision)?s.active:s.candidate;
    return revision?{source:s.source,revision}:null;
  }
  private async receipt(work:Work,stage:CaptureVisualAck['stage']){
    if(this.locked)return;
    const ref=reference(work);
    if(stage==='applied'&&this.confirmedPaint===ref)return;
    const ix=ref+':'+stage;
    if(this.cachedReceipt?.key!==ix)this.cachedReceipt={key:ix,tries:0,ok:false};
    const current=this.cachedReceipt;
    if(current.ok||current.tries>=3)return;
    current.tries++;
    try{
      current.ok=await this.report({...work.revision,source:work.source,stage});
      if(current.ok&&stage==='applied')this.confirmedPaint=ref;
    }catch{}
  }
  private async pump(){
    if(this.locked||!this.state||this.busy)return;
    this.busy=true;
    const wanted=this.desired();
    const ctl=new AbortController();this.work=ctl;
    try{
      if(!wanted){
        if(this.done===reference({source:this.state.source,revision:this.visible.revision})){
          await this.receipt({source:this.state.source,revision:this.visible.revision},'applied');
        }
        return;
      }
      const ref=reference(wanted);
      if(this.failed===ref){await this.receipt(wanted,'failed');return;}
      const revision=wanted.revision;
      if(!this.spare||this.spare.revision.id!==revision.id||this.spare.revision.digest!==revision.digest){
        this.spare=null;
        const material=await (this.options.load??loadCaptureVisual)(revision,ctl.signal);
        if(this.locked||ctl.signal.aborted)return;
        if(revision.id!=='base'&&!material)throw Error('missing visual');
        const refreshed=this.desired();
        if(!refreshed||reference(refreshed)!==ref)return;
        this.spare={revision,layer:material};
      }else this.spare={revision,layer:this.spare.layer};
      if(ctl.signal.aborted||!this.state)return;
      if(!same(this.state.active,revision)){
        await this.receipt(wanted,'ready');return;
      }
      if(!(this.options.visiblePage?.()??!document.hidden))return;
      const next=this.spare;
      // The synchronous paint replaces only the graphic layer, not the canvas.
      if(!this.replace(next.layer))return;
      this.spare=this.visible;this.visible=next;this.done=ref;
      this.options.switched?.(revision);
      if(revision.revision>0)await this.receipt(wanted,'applied');
    }catch{
      if(wanted&&!this.locked&&!ctl.signal.aborted){this.failed=reference(wanted);await this.receipt(wanted,'failed');}
    }finally{
      if(this.work===ctl)this.work=null;
      this.busy=false;
    }
  }
}
