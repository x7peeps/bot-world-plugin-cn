import {assert,test} from 'orca/testing';
import {OfficeFrameClock,CAPTURE_FALLBACK_MS,shouldKeepOfficeRendering} from '../shared/office-frame-clock.ts';
type Fn=(now:number)=>void;
function clock(){
 let time=0,id=0;
 const raf=new Map<number,Fn>(),timers=new Map<number,()=>void>();
 const driver={
  now:()=>time,
  raf:(callback:Fn)=>{raf.set(++id,callback);return id;},
  cancelRaf:(handle:number)=>{raf.delete(handle);},
  timer:(callback:()=>void,delay:number)=>{
   assert.equal(delay,CAPTURE_FALLBACK_MS);
   timers.set(++id,callback);return id;
  },
  cancelTimer:(handle:number)=>{timers.delete(handle);},
 };
 return {driver,n:(x:number)=>{time=x;},raf,timers};
}
test('normal views remain visibility-bound; only dedicated capture and private live keep drawing',()=>{
 assert.equal(shouldKeepOfficeRendering(false,false),false);
 assert.equal(shouldKeepOfficeRendering(false,true),true);
 assert.equal(shouldKeepOfficeRendering(true,false),true);
});
test('when display RAF stalls the capture renders without it, one bounded frame at a time, and stop cancels both',()=>{
 const f=clock(),c=new OfficeFrameClock(true,f.driver),frames:number[]=[];
 c.schedule(x=>frames.push(x));c.schedule(x=>frames.push(999));
 assert.equal(f.raf.size,1);assert.equal(f.timers.size,1);
 const lost=[...f.raf.values()][0],background=[...f.timers.values()][0];
 f.n(CAPTURE_FALLBACK_MS);background();lost(1);
 assert.deepEqual(frames,[CAPTURE_FALLBACK_MS]);assert.equal(f.raf.size+f.timers.size,0);
 c.schedule(x=>frames.push(x));const deferred=[...f.timers.values()][0];
 c.cancel();deferred();assert.equal(frames.length,1);assert.equal(f.raf.size+f.timers.size,0);
 c.schedule(x=>frames.push(x));f.n(215);[...f.raf.values()][0](13);
 assert.deepEqual(frames,[CAPTURE_FALLBACK_MS,215]);assert.equal(f.timers.size,0);
});
test('normal visible office never adds a fallback timer and can cancel the one pending frame',()=>{
 const f=clock(),c=new OfficeFrameClock(false,f.driver);
 c.schedule(()=>assert.fail('cancelled'));assert.equal(f.timers.size,0);assert.equal(f.raf.size,1);
 c.cancel();assert.equal(f.raf.size,0);
});
