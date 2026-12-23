import test from 'node:test';
import assert from 'node:assert/strict';
import {RhythmPractice} from '../shared/rhythm-practice.ts';
import {RHYTHM_COPY} from '../shared/i18n-rhythm-practice.ts';
import {RhythmHistory,RHYTHM_STORAGE_KEY} from '../shared/rhythm-history.ts';
import {RHYTHM_LEVELS} from '../shared/rhythm-engine.ts';
import {RhythmAudio} from '../shared/rhythm-audio.ts';

type EventStub=Record<string,any>;
class Targets{
 listeners=new Map<string,Set<(ev:EventStub)=>void>>();
 addEventListener(type:string,fn:(ev:EventStub)=>void){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type)?.add(fn);}
 removeEventListener(type:string,fn:(ev:EventStub)=>void){this.listeners.get(type)?.delete(fn);}
 emit(type:string,event:EventStub={}){
  const ev={target:this,isTrusted:true,preventDefault(){},stopImmediatePropagation(){},...event};
  for(const fn of this.listeners.get(type)??[])fn(ev);
 }
}
class E extends Targets{
 readonly tag:string;
 constructor(tag='div'){super();this.tag=tag;}
 children:E[]=[];parent:E|null=null;style:Record<string,string>={};dataset:Record<string,string>={};attrs:Record<string,string>={};
 textContent='';className='';value='';open=false;hidden=false;disabled=false;isConnected=true;focused=false;
 append(...items:E[]){for(const i of items){i.parent=this;this.children.push(i);}}
 replaceChildren(...items:E[]){for(const i of this.children)i.parent=null;this.children=[];this.append(...items);}
 by(pred:(e:E)=>boolean):E|null{
  if(pred(this))return this;for(const child of this.children){const match=child.by(pred);if(match)return match;}return null;
 }
 querySelector(selector:string):E|null{
  if(selector.includes(' '))return this.querySelector(selector.split(' ')[0])?.querySelector(selector.split(' ')[1])??null;
  return this.children.map(e=>e.by(n=>selector.startsWith('.')?n.className.split(' ').includes(selector.slice(1)):
   selector==='[data-rhythm-sound]'?n.dataset.rhythmSound!==undefined:selector==='[data-rhythm-mode]'?n.dataset.rhythmMode!==undefined:
   selector==='[data-rhythm-first]'?n.dataset.rhythmFirst!==undefined:selector==='[data-rhythm-danger]'?n.dataset.rhythmDanger!==undefined:
   selector==='[aria-pressed="true"]'?n.attrs['aria-pressed']==='true':n.tag===selector)).find(Boolean)??null;
 }
 closest(selector:string):E|null{return selector.split(',').includes(this.tag)?this:this.parent?.closest(selector)??null;}
 setAttribute(k:string,v:string){this.attrs[k]=v;}
 focus(){this.focused=true;}
 setPointerCapture(_id:number){}
 showModal(){this.open=true;}
 close(){this.open=false;this.emit('close');}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null;}}
 get text():string{return [this.textContent,...this.children.map(c=>c.text)].join(' ');}
}
const tick=()=>new Promise<void>(done=>setImmediate(done));
function fixture(){
 let now=0,next=0,focused=true,allowed=true,soundSafe=false,played=0,attempted=0,muted=0;
 const doc=Object.assign(new Targets(),{hidden:false,createElement:(t:string)=>new E(t),body:new E('body'),hasFocus:()=>focused});
 const media=Object.assign(new Targets(),{matches:false});
 const win=new Targets(),callbacks=new Map<number,FrameRequestCallback>();
 const old=new Map<string,PropertyDescriptor|undefined>();
 const vars:Record<string,unknown>={document:doc,window:win,matchMedia:()=>media,requestAnimationFrame:(cb:FrameRequestCallback)=>{callbacks.set(++next,cb);return next;},cancelAnimationFrame:(id:number)=>callbacks.delete(id)};
 for(const [k,v] of Object.entries(vars)){old.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,configurable:true});}
 const cache=new Map<string,string>(),store={getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>{cache.set(k,v);}};
 const history=new RhythmHistory(store);
 const audio={
  ready:false,enable:async(fn:()=>boolean)=>{attempted++;return (audio.ready=fn());},play:()=>{played++;},
  stop:()=>{muted++;audio.ready=false;},dispose:()=>{},
 };
 const game=new RhythmPractice({allowed:()=>allowed,canSound:async()=>soundSafe,clock:()=>now,history,audio:audio as unknown as RhythmAudio});
 const dialog=game.dialog as unknown as E,anchor=new E('button');
 const press=(text:string,extra:EventStub={})=>{const b=dialog.by(e=>e.tag==='button'&&e.textContent===text&&!e.hidden&&!e.disabled);assert.ok(b,'visible control: '+text);b.emit('click',extra);return b;};
 const move=(t:number)=>{now=t;const batch=[...callbacks.values()];callbacks.clear();for(const cb of batch)cb(now);};
 return {
  game,dialog,anchor,win,doc,media,press,move,history,store,cache,
  open(locale:'zh-CN'|'en'|'ko'='zh-CN',isTrusted=true){return game.open(locale,anchor as unknown as HTMLElement,{isTrusted} as MouseEvent);},
  focus(v:boolean){focused=v;if(!v)win.emit('blur');},
  permit(v:boolean){allowed=v;game.sync();},
  sound(v:boolean){soundSafe=v;},audio:()=>({played,attempted,muted}),
  done(){game.dispose();for(const [k,d] of old){if(d)Object.defineProperty(globalThis,k,d);else Reflect.deleteProperty(globalThis,k);}},
 };
}
test('actual operator dialog routes actions and only a trusted, visible, focused operator can open',()=>{
 const f=fixture();
 try{
  assert.equal(f.open('zh-CN',false),false);assert.equal(f.doc.body.children.length,0);
  f.focus(false);assert.equal(f.open(),false);
  f.focus(true);f.permit(false);assert.equal(f.open(),false);f.permit(true);
  assert.equal(f.open(),true);assert.equal(f.dialog.parent,f.doc.body);
  assert.equal(f.anchor.attrs['aria-expanded'],'true');assert.match(f.dialog.text,/沉肩、自然呼吸，切勿憋气/);
  assert.equal(f.dialog.children.length,2);
  f.press(RHYTHM_COPY['zh-CN'].close);
  assert.equal(f.anchor.attrs['aria-expanded'],'false');assert.equal(f.dialog.parent,null);
 }finally{f.done();}
});
test('actual dialog pointer + Space routes visible timed cues, blocks duplicate keys, and holds pause on focus return',()=>{
 const f=fixture(),c=RHYTHM_COPY['zh-CN'];
 try{
  f.open();f.press(c.start);const grip=f.dialog.querySelector('.bw-rhythm-grip');assert.ok(grip?.focused);
  const first=RHYTHM_LEVELS[0].cues[0];
  for(let t=300;t<=first.start;t+=300)f.move(t);
  grip.emit('pointerdown',{pointerId:1,button:0,pointerType:'touch'});
  f.win.emit('keydown',{key:' ',code:'Space',repeat:false,target:grip});
  for(let t=first.start+300;t<=first.end;t+=300)f.move(t);
  f.win.emit('keyup',{key:' ',code:'Space',target:grip});
  grip.emit('pointerup',{pointerId:1,button:0,pointerType:'touch'});
  assert.match(f.dialog.text,/命中 1\s+漏拍 0/);
  f.focus(false);assert.match(f.dialog.text,/已暂停，回到窗口不会自动继续/);
  f.move(100_000);f.focus(true);f.move(100_400);
  assert.equal(f.dialog.querySelector('.bw-rhythm-paused')?.hidden,false);
  f.press(c.resume);f.move(100_500);
  assert.equal(f.dialog.querySelector('.bw-rhythm-paused')?.hidden,true);
  const second=RHYTHM_LEVELS[0].cues[1],offset=100_400-first.end;
  for(let t=100_700;t<offset+second.start;t+=300)f.move(t);
  f.move(offset+second.start);
  f.win.emit('keydown',{key:' ',code:'Space',repeat:false,target:grip});
  for(let t=offset+second.start+300;t<=offset+second.end;t+=300)f.move(t);
  f.win.emit('keyup',{key:' ',code:'Space',target:grip});
  assert.match(f.dialog.text,/命中 2\s+漏拍 0/);
  f.permit(false);assert.equal(f.game.isOpen,false);assert.equal(f.history.profile('me')?.rounds,0);
 }finally{f.done();}
});
test('actual storage management double-confirms reset and marks test ranks; no audio context if capture is active',async()=>{
 const f=fixture(),c=RHYTHM_COPY.en;
 try{
  const row=f.history.add('Original Demo','bot');assert.ok(row);
  f.sound(false);f.open('en');await tick();
  f.press(c.enableSound);await tick();assert.equal(f.audio().attempted,0);
  assert.match(f.dialog.text,/visual practice still works/);
  f.press(c.rank);f.press(c.botBoard);
  assert.match(f.dialog.text,/Original Demo.*Auto bot demo · not human practice/);
  f.press(c.reset);assert.ok(f.history.profile(row!));
  f.press(c.cancel);assert.ok(f.history.profile(row!));
  f.press(c.reset);f.press(c.confirmReset);
  assert.equal(f.history.profile(row!),null);assert.ok(f.cache.has(RHYTHM_STORAGE_KEY));
  f.game.setLocale('ko');assert.match(f.dialog.text,/꾸욱 잡기/);
 }finally{f.done();}
});
test('visual-only reduced-motion remains playable; off-air audio is explicitly gated and pauses on hide',async()=>{
 const f=fixture(),c=RHYTHM_COPY.en;
 try{
  f.sound(true);f.media.matches=true;f.open('en');await tick();
  assert.equal(f.audio().attempted,0);f.press(c.enableSound);await tick();
  assert.equal(f.audio().attempted,1);
  f.press(c.start);await tick();f.move(300);f.move(550);
  assert.equal(f.dialog.dataset.reduced,'true');assert.equal(f.dialog.querySelector('.bw-rhythm-lane')?.hidden,true);
  const before=f.audio().muted;f.doc.hidden=true;f.doc.emit('visibilitychange');f.doc.hidden=false;f.doc.emit('visibilitychange');
  assert.ok(f.audio().muted>before);assert.equal(f.dialog.querySelector('.bw-rhythm-paused')?.hidden,false);
 }finally{f.done();}
});
test('procedural audio plays only after permitted unlock, bounds the oscillator pool and degrades on construction failure',async()=>{
 let made=0,count=0,stops=0;
 const param={value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}};
 const factory=()=>{
  made++;
  const ctx={currentTime:0,state:'suspended',destination:{},async resume(){this.state='running';},async suspend(){this.state='suspended';},async close(){this.state='closed';},
    createGain:()=>({gain:{...param},connect(){},disconnect(){}}),
    createOscillator:()=>({frequency:{...param},connect(){},disconnect(){},start(){count++;},stop(){stops++;}}),
  };
  return ctx as unknown as AudioContext;
 };
 const audio=new RhythmAudio(factory);
 await audio.enable(()=>false);assert.equal(made,0);
 assert.equal(await audio.enable(()=>true),true);
 for(let i=0;i<10;i++)audio.play('wood','cue',i);
 assert.equal(count,4);audio.stop();assert.ok(stops>=8);
 audio.play('wood','cue');assert.equal(count,4);audio.dispose();
 const broken=new RhythmAudio(()=>{throw Error('audio disabled');});
 assert.equal(await broken.enable(()=>true),false);assert.equal(broken.ready,false);
});
