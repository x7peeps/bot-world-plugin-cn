import {createHash} from 'node:crypto';
import {DALU_WAV_MAX,isDaluWav} from '../shared/live-wav.ts';
export {isDaluWav} from '../shared/live-wav.ts';
import type {LiveLocale,ReplyKind} from '../shared/live-office-model.ts';
import {approvedLivePreset} from '../shared/i18n-live-office.ts';

const HEALTH='http://127.0.0.1:8771/health';
const SPEECH='http://127.0.0.1:8771/tts';
const LIMIT=20_000,UNCERTAIN=130_000;
export type LocalFetch=(url:string,init:RequestInit)=>Promise<Response>;
type ApprovedTemplate=Readonly<{locale:LiveLocale;kind:ReplyKind}>;
function failureCode(e:unknown):unknown{
  return e instanceof Error && e.cause && typeof e.cause==='object' && 'code' in e.cause ? e.cause.code : undefined;
}
async function boundedBytes(r:Response,max:number):Promise<Uint8Array|null>{
  const len=r.headers.get('content-length');
  if(len&&Number(len)>max){await r.body?.cancel().catch(()=>{});return null;}
  const reader=r.body?.getReader();
  if(!reader)return null;
  let total=0;const chunks:Uint8Array[]=[];
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;
      total+=value?.byteLength??0;if(total>max){await reader.cancel().catch(()=>{});return null;}
      if(value)chunks.push(value);
    }
    const bytes=new Uint8Array(total);let pos=0;
    for(const b of chunks){bytes.set(b,pos);pos+=b.length;}
    return bytes;
  }finally{reader.releaseLock();}
}
const pause=(ms:number,signal:AbortSignal)=>new Promise<boolean>(resolve=>{
  if(signal.aborted){resolve(false);return;}
  const onAbort=()=>{clearTimeout(timer);resolve(false);};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve(true);},ms);
  signal.addEventListener('abort',onAbort,{once:true});
});

/** Used only after a trusted live-reply acknowledgement. It accepts template IDs, not feed or user text. */
export class DaluSpeech{
  private active=false;
  private epoch=0;
  private holdUntil=0;
  private cache=new Map<string,Uint8Array>();
  constructor(private readonly transport:LocalFetch=fetch,private readonly clock:()=>number=Date.now,
    private readonly delay:(ms:number,signal:AbortSignal)=>Promise<boolean>=pause){}
  clearSession(){this.epoch++;this.cache.clear();}
  private async healthy(external:AbortSignal):Promise<boolean>{
    try{
      const signal=AbortSignal.any([external,AbortSignal.timeout(3_000)]);
      const r=await this.transport(HEALTH,{method:'GET',redirect:'error',signal});
      if(!r.ok||r.redirected||(r.url!==''&&r.url!==HEALTH)||!r.headers.get('content-type')?.startsWith('application/json'))return false;
      const data=await boundedBytes(r,1024);
      if(!data)return false;
      const v=JSON.parse(new TextDecoder().decode(data));
      return v?.status==='ok'&&v?.voice==='dalu'&&v?.model==='qwen3-tts-1.7b-8bit-mlx';
    }catch{return false;}
  }
  async speakApproved(template:ApprovedTemplate,signal:AbortSignal):Promise<Uint8Array|null>{
    if(signal.aborted||this.active||this.clock()<this.holdUntil||!template||typeof template!=='object'||
      Array.isArray(template)||Object.keys(template).length!==2)return null;
    const text=approvedLivePreset(template?.locale,template?.kind);
    if(!text)return null;
    const key=createHash('sha256').update(text).digest('hex');
    const hit=this.cache.get(key);
    if(hit){this.cache.delete(key);this.cache.set(key,hit);return hit.slice();}
    this.active=true;const epoch=this.epoch;
    try{
      // Retry only when a connection was refused before accepting the request.
      // On timeout, cancellation, or HTTP 504, health cannot prove synthesis has stopped.
      for(let attempt=0;attempt<2;attempt++){
        if(signal.aborted||this.epoch!==epoch||!await this.healthy(signal))return null;
        const deadline=AbortSignal.timeout(LIMIT);
        try{
          const r=await this.transport(SPEECH,{method:'POST',redirect:'error',
            headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:AbortSignal.any([signal,deadline])});
          if(r.status===504)this.holdUntil=this.clock()+UNCERTAIN;
          if(!r.ok||r.redirected||(r.url!==''&&r.url!==SPEECH)||!r.headers.get('content-type')?.startsWith('audio/wav'))return null;
          const wave=await boundedBytes(r,DALU_WAV_MAX);
          if(!wave||signal.aborted||this.epoch!==epoch||!isDaluWav(wave))return null;
          this.cache.set(key,wave);
          if(this.cache.size>8)this.cache.delete(this.cache.keys().next().value!);
          return wave.slice();
        }catch(e){
          if(signal.aborted||deadline.aborted||failureCode(e)!=='ECONNREFUSED'){
            this.holdUntil=this.clock()+UNCERTAIN;
            return null;
          }
          if(attempt||!await this.delay(4000,signal))return null;
        }
      }
      return null;
    }finally{this.active=false;}
  }
}
