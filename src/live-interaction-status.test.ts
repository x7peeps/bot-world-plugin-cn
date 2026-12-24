import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {LiveCaptureMenu} from '../shared/live-capture-menu.ts';
import {LiveInteractionEntry} from '../shared/live-interaction-status.ts';
import {ArmedLocalVoice,pullAutomaticWave} from '../shared/auto-owner-voice-controls.ts';
import type {AutoVoiceReply} from './auto-owner-voice-service.ts';
import type {CaptureOutputStatus} from './live-output-server.ts';

class El{
 children:El[]=[];textContent='';hidden=false;disabled=false;open=false;value='';dataset:Record<string,string>={};style={};isConnected=true;attrs:Record<string,string>={};
 append(...elements:El[]){this.children.push(...elements);}
 addEventListener(..._args:unknown[]){}removeEventListener(..._args:unknown[]){}
 getAttribute(k:string){return this.attrs[k]??null;}setAttribute(k:string,v:string){this.attrs[k]=v;}removeAttribute(k:string){delete this.attrs[k];}
 focus(){}remove(){}
}
const file=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('the existing private toolbar button and attached menu summarize ownership and guide entry without enabling any audio',async()=>{
 const prev=['document','window'].map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>true,createElement:()=>new El(),addEventListener(){},removeEventListener(){}}});
 Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener(){},removeEventListener(){}}});
 const capture:CaptureOutputStatus={phase:'ready',width:1920,height:1080,seenAt:null,startedAt:null,canManage:false,canAdopt:true};
 const actions:string[]=[];
 const menu=new LiveCaptureMenu({status:async()=>capture,start:async()=>{actions.push('start');return capture;},
  stop:async()=>{actions.push('stop');return capture;},adopt:async()=>{actions.push('adopt');return capture;}},()=>{});
 const button=new El(); const m=menu as unknown as {attachStatus:(button:El,open:()=>void)=>void;setLiveStatusContext:(live:boolean)=>void;opened:boolean;status:CaptureOutputStatus;paint:()=>void;entrySummary:{root:El;action:El};clearStatus:()=>void};
 try{
  assert.equal(typeof m.attachStatus,'function','bind the existing live capture button, rather than make a second overlay');
  m.attachStatus(button,()=>actions.push('open'));
  m.setLiveStatusContext(false);
  assert.match(button.textContent,/未进入直播模式/);
  assert.ok((menu.root as unknown as El).children.includes(m.entrySummary.root));
  m.opened=true;m.setLiveStatusContext(true);m.status=capture;m.paint();
  assert.match(button.textContent,/待领回/);
  assert.match(m.entrySummary.action.textContent,/管理已恢复/);
  m.status={...capture,canManage:false,canAdopt:false};m.paint();
  assert.match(button.textContent,/非采集操作窗/);
  m.status={...capture,canManage:true,canAdopt:false};m.paint();
  assert.match(button.textContent,/互动待恢复/);
  assert.deepEqual(actions,[]);
  m.opened=false;m.clearStatus();
 }finally{menu.dispose();for(const [i,k] of ['document','window'].entries())if(prev[i])Object.defineProperty(globalThis,k,prev[i]!);else Reflect.deleteProperty(globalThis,k);}
});

function sampleWave(){
 const b=new Uint8Array(1044),v=new DataView(b.buffer),tag=(i:number,t:string)=>b.set(new TextEncoder().encode(t),i);
 tag(0,'RIFF');v.setUint32(4,1036,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,1000,true);return b;
}
test('WAV diagnostics distinguish local completion from synthesis delivery without playing audio',async()=>{
 const events:string[]=[],handle='44e140af-79d9-4b91-bc51-9afe03de67fb';
 const bytes=sampleWave(),signal=new AbortController().signal;
 let outcome=true;
 const client=async(cmd:{op:string}):Promise<AutoVoiceReply>=>{
  if(cmd.op==='autoNext')return {status:'wave',handle,size:bytes.length};
  if(cmd.op==='autoPart')return {status:'part',offset:0,done:true,data:Buffer.from(bytes).toString('base64')};
  return {status:'silent'};
 };
 const pull=pullAutomaticWave as (...args:any[])=>Promise<boolean>;
 assert.equal(await pull(client,handle,signal,()=>true,async()=>outcome,(state:string)=>events.push(state)),true);
 assert.deepEqual(events,['received','played']);
 events.length=0;outcome=false;
 assert.equal(await pull(client,handle,signal,()=>true,async()=>outcome,(state:string)=>events.push(state)),false);
 assert.deepEqual(events,['received','playback-failed']);
 events.length=0;
 assert.equal(await pull(async()=>({status:'silent'}),handle,signal,()=>true,async()=>true,(state:string)=>events.push(state)),false);
 assert.deepEqual(events,[],'an empty queue is not proof of a playback or synthesis failure');
});
test('the single entry is wired to both actual operator panes and never the independent capture document',()=>{
 for(const f of ['panel/main.ts','editor/main.ts']){
  const src=file(f);
  assert.match(src,/captureMenu\.attachConfiguration\(toolbarChrome\.liveSceneBtn/);
  assert.match(src,/captureMenu\.setLiveStatusContext\(liveScene\.dialog\.open\)/);
  assert.match(src,/setAutomaticView\(visible&&liveScene\.dialog\.open\)/);
 }
 assert.doesNotMatch(file('live-output/capture-entry.ts')+file('live-output/index.html'),/live-interaction-status|attachStatus|owner-voice-controls|AudioContext|new Audio/);
});

test('voice reason and authorization status stay separate; the translated summary is private and honest',()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>new El()}});
 try{
  const entry=new LiveInteractionEntry(()=>{throw Error('painting status is read-only');});
  const button=new El(),d={automatic:true,mode:'live' as const,hasFreshEffect:true,
   voice:{gate:'owner' as const,state:'active' as const,last:{kind:'played' as const,at:123000}}};
  entry.attach(button as unknown as HTMLButtonElement);
  entry.paint('zh-CN',true,'owner',d);
  assert.match(button.textContent,/本机播放已完成/);
  assert.ok((entry.root as unknown as El).children.some(c=>/无法读取或保证/.test(c.textContent)));
  entry.paint('en',true,'owner',{...d,voice:{...d.voice,last:{kind:'decode-failed',at:124000}}});
  assert.match(button.textContent,/Not played/);assert.match(button.attrs['aria-label'],/decode failed/);assert.match(entry.action.textContent,/Voice settings/);
  entry.paint('ko',true,'owner',{...d,voice:{...d.voice,state:'unlock',last:null}});
  assert.match(button.textContent,/잠금 해제/);assert.match(entry.action.textContent,/시험음 없음/);
  entry.paint('zh-CN',false,'owner',d);assert.match(button.textContent,/未进入直播模式/);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');}
});

test('the native audio adapter reports a stopped context or failed decode without touching real audio',async()=>{
 const doc=Object.getOwnPropertyDescriptor(globalThis,'document'),ac=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
 let broken=true;
 class MockContext{
  state='suspended';
  async resume(){this.state='running';}
  async close(){this.state='closed';}
  async decodeAudioData(){if(broken)throw Error('synthetic decode denial');return {};}
  createBufferSource(){const node={buffer:null,onended:null as null|(()=>void),connect(){},disconnect(){},stop(){},start(){queueMicrotask(()=>node.onended?.());}};return node;}
  destination={};
 }
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}});
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:MockContext});
 const player=new ArmedLocalVoice(),wave=sampleWave(),signal=new AbortController().signal;
 try{
  assert.equal(await player.play(wave,signal),false);assert.equal(player.failureReason(),'context-stopped');
  assert.equal(await player.arm(),true);assert.equal(await player.play(wave,signal),false);assert.equal(player.failureReason(),'decode-failed');
  broken=false;assert.equal(await player.play(wave,signal),true);assert.equal(player.failureReason(),null);
 }finally{
  player.close();
  if(doc)Object.defineProperty(globalThis,'document',doc);else Reflect.deleteProperty(globalThis,'document');
  if(ac)Object.defineProperty(globalThis,'AudioContext',ac);else Reflect.deleteProperty(globalThis,'AudioContext');
 }
});

test('menu positioning stays below the original toolbar during its live reveal transform',()=>{
 const values={document:{hidden:false,hasFocus:()=>true,createElement:()=>new El(),addEventListener(){},removeEventListener(){}},
   window:{addEventListener(){},removeEventListener(){}},innerWidth:900,innerHeight:600};
 const old=Object.keys(values).map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 for(const [key,value] of Object.entries(values))Object.defineProperty(globalThis,key,{configurable:true,value});
 const capture={phase:'ready',width:1920,height:1080,seenAt:null,startedAt:null} as const;
 const menu=new LiveCaptureMenu({status:async()=>capture,start:async()=>capture,stop:async()=>capture},()=>{});
 const m=menu as unknown as {opened:boolean;trigger:unknown;position:()=>void;root:{style:{top:string;maxHeight:string}}};
 try{
  m.opened=true;m.trigger={getBoundingClientRect:()=>({right:440,bottom:-3}),closest:()=>({offsetHeight:67})};
  m.position();assert.equal(m.root.style.top,'74px');assert.equal(m.root.style.maxHeight,'518px');
  assert.match(file('shared/styles.css'),/bw-live-interaction-status\{position:static/);
 }finally{m.opened=false;menu.dispose();for(const [i,k] of Object.keys(values).entries())if(old[i])Object.defineProperty(globalThis,k,old[i]!);else Reflect.deleteProperty(globalThis,k);}
});

test('compact live configuration keeps the original icon and shows only applicable primary actions',()=>{
 const values={document:{hidden:false,hasFocus:()=>true,createElement:()=>new El(),addEventListener(){},removeEventListener(){}},
   window:{addEventListener(){},removeEventListener(){}}};
 const old=Object.keys(values).map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 for(const [key,value] of Object.entries(values))Object.defineProperty(globalThis,key,{configurable:true,value});
 const stopped:CaptureOutputStatus={phase:'stopped',width:1920,height:1080,seenAt:null,startedAt:null,canManage:true};
 let confirmed=false,background=false,backgroundPaused=false;const actions:string[]=[];
 const menu=new LiveCaptureMenu({status:async()=>stopped,start:async()=>{actions.push('start');return stopped;},
   stop:async()=>{actions.push('stop');return stopped;},ownerLink:async()=>null},()=>{});
 const button=new El();button.setAttribute('data-live-icon','true');button.textContent='original icon';
 const m=menu as unknown as {attachConfiguration:(b:El,s:()=>void,f:()=>{guests:boolean;showcase:boolean;confirmed:boolean})=>void;opened:boolean;status:CaptureOutputStatus|null;paint:()=>void;buttons:El[];advanced:El;linkOptions:El;optionalFeatureRoot:El;featureRoot:El;clearStatus:()=>void;};
 try{
  m.attachConfiguration(button,()=>actions.push('mode'),()=>({guests:false,showcase:false,confirmed,background,backgroundPaused}));
  m.opened=true;m.status=stopped;m.paint();
  assert.equal(button.textContent,'original icon');assert.equal(button.attrs['data-live-confirmed'],'false');
  assert.equal(button.attrs['aria-expanded'],'false');
  assert.equal(m.buttons[0].hidden,false);assert.equal(m.buttons[1].hidden,true);assert.equal(m.buttons[2].hidden,true);
  assert.equal(m.advanced.open,false);assert.ok(m.advanced.children.includes(m.linkOptions));assert.ok(m.advanced.children.includes(m.optionalFeatureRoot));
  menu.setLiveStatusContext(true);m.status={...stopped,phase:'ready'};m.paint();
  assert.equal(m.buttons[0].hidden,true);assert.equal(m.buttons[1].hidden,false);assert.equal(m.buttons[2].hidden,false);
  assert.equal(m.featureRoot.hidden,true);
  confirmed=true;menu.setLiveStatusContext(true);m.paint();
  assert.equal(m.featureRoot.hidden,false);assert.equal(button.attrs['data-live-confirmed'],'true');assert.equal(button.textContent,'original icon');
  confirmed=false;background=true;menu.setLiveStatusContext(false);m.paint();
  assert.equal(button.attrs['data-live-active'],'true','running saved browser capture is still live without an operation pane');
  assert.equal(button.attrs['data-live-confirmed'],'true','the top status dot reflects the confirmed backend, not local checkboxes');
  assert.ok(!button.attrs['aria-label'].includes('未进入'),'do not suggest the retained capture requires re-entering');
  assert.equal(m.featureRoot.hidden,true,'status correction never grants unrelated operation-pane controls');
  background=false;backgroundPaused=true;m.paint();
  assert.equal(button.attrs['data-live-active'],'true');assert.equal(button.attrs['data-live-confirmed'],'false');
  m.status=null;m.paint();assert.equal(m.buttons[0].disabled,true);assert.equal(m.buttons[3].disabled,true);
  assert.deepEqual(actions,[]);
 }finally{m.opened=false;m.clearStatus();menu.dispose();for(const [i,k] of Object.keys(values).entries())if(old[i])Object.defineProperty(globalThis,k,old[i]!);else Reflect.deleteProperty(globalThis,k);}
});
