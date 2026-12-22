export const CAPTURE_FALLBACK_MS=165;
export const CAPTURE_POLL_MAX_MS=1200;
export const OFFICE_TAB_FALLBACK_MS=300;
export function shouldKeepOfficeRendering(capture:boolean,operatorLive:boolean){return capture||operatorLive;}

type Timer=ReturnType<typeof setTimeout>|number;
type Driver={
 now:()=>number;
 raf:(callback:(stamp:number)=>void)=>number;
 cancelRaf:(handle:number)=>void;
 timer:(callback:()=>void,delay:number)=>Timer;
 cancelTimer:(handle:Timer)=>void;
};
const browser:Driver={
 now:()=>performance.now(),raf:callback=>requestAnimationFrame(callback),cancelRaf:handle=>cancelAnimationFrame(handle),
 timer:(callback,delay)=>setTimeout(callback,delay),cancelTimer:handle=>clearTimeout(handle),
};
/** One outstanding animation frame and at most one low-rate fallback. Only a
 * stage with background rendering enabled requests the timer. Whichever
 * arrives first cancels the other;
 * late callbacks cannot revive a stopped or revoked source. */
export class OfficeFrameClock{
 private display:number|null=null;
 private fallback:Timer|null=null;
 private generation=0;
 private worker:Worker|null=null;
 private workerFailed=false;
 private workerActive=false;
 constructor(private readonly keepLive:boolean,private readonly d:Driver=browser,private readonly allowWorker=false){}
 get scheduled(){return this.display!==null||this.fallback!==null;}
 schedule(frame:(stamp:number)=>void,keep=this.keepLive,delay=CAPTURE_FALLBACK_MS,useWorker=false){
  if(this.scheduled)return;
  const serial=++this.generation;
  const run=(stamp:number)=>{
   if(serial!==this.generation)return;
   this.cancel();frame(stamp);
  };
  // Use the same monotonic clock for RAF and fallback; an Orca WebView may
  // deliver an older compositor timestamp after occlusion or a tab switch.
  this.display=this.d.raf(()=>run(this.d.now()));
  if(keep){
   const clock=useWorker?this.workerClock():null;
   if(clock){
    this.workerActive=true;
    clock.onmessage=ev=>{if(ev.data===serial)run(this.d.now());};
    clock.postMessage({serial,delay});
   }
   this.fallback=this.d.timer(()=>run(this.d.now()),delay+(clock?55:0));
  }
 }
 private workerClock():Worker|null{
  if(!this.allowWorker||this.workerFailed||typeof Worker==='undefined')return null;
  if(this.worker)return this.worker;
  try{
   // The same static module exports only a one-shot timing function inside a
   // dedicated Worker. No location chosen by data, blob URL, network or IO.
   const w=new Worker(import.meta.url,{type:'module',name:'office-timing'});
   w.onerror=ev=>{ev.preventDefault();w.terminate();this.worker=null;this.workerActive=false;this.workerFailed=true;};
   return this.worker=w;
  }catch{this.workerFailed=true;return null;}
 }
 cancel(){
  this.generation++;
  if(this.display!==null)this.d.cancelRaf(this.display);
  if(this.fallback!==null)this.d.cancelTimer(this.fallback);
  this.display=this.fallback=null;
  if(this.worker&&this.workerActive){
   this.workerActive=false;this.worker.onmessage=null;
   this.worker.postMessage('cancel');
  }
 }
 dispose(){this.cancel();this.worker?.terminate();this.worker=null;}
}

// A worker receives no scene/actor/input bytes. Each task sleeps once and
// returns only the scheduling serial. Main-thread Canvas remains the renderer.
const workerScope=globalThis as typeof globalThis&{onmessage?:((ev:MessageEvent)=>void)|null;postMessage?:(value:number)=>void};
if(typeof document==='undefined'&&typeof workerScope.postMessage==='function'&&typeof workerScope.onmessage!=='undefined'){
 let ticket:Timer|null=null;
 workerScope.onmessage=event=>{
  if(ticket!==null)clearTimeout(ticket);
  ticket=null;
  const d=event.data;
  if(!d||typeof d!=='object'||!Number.isSafeInteger(d.serial)||d.serial<1||
    Object.keys(d).length!==2||!Number.isInteger(d.delay)||d.delay<150||d.delay>350)return;
  ticket=setTimeout(()=>{ticket=null;workerScope.postMessage?.(d.serial);},d.delay);
 };
}
