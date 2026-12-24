import {assert,mockHost,mountWorker,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {ShowcaseControl} from '../shared/showcase-control.ts';
import {BotWorldWorkerController} from './worker.ts';
import type {UiLocale} from './types.ts';

test('only a trusted visible operator click changes board consent across language switches',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 let click!:(event:{isTrusted:boolean})=>Promise<void>,attached=false,focused=true;
 const attrs=new Map<string,string>();
 const button={hidden:false,textContent:'',addEventListener:(name:string,fn:typeof click)=>{if(name==='click')click=fn;},
  setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k)};
 const doc={hidden:false,hasFocus:()=>focused,createElement:()=>button};
 Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
 try{
  const state={locale:'zh-CN' as UiLocale,visible:true,enabled:false,hasCards:false},writes:boolean[]=[];
  const control=new ShowcaseControl({after:(node:unknown)=>{attached=node===button;}} as unknown as HTMLButtonElement,
   ()=>state,async enabled=>{writes.push(enabled);state.enabled=enabled;return true;});
  control.sync();assert.ok(attached);assert.equal(button.hidden,false);assert.equal(button.textContent,'开启成果展板');
  await click({isTrusted:false});focused=false;await click({isTrusted:true});focused=true;
  doc.hidden=true;await click({isTrusted:true});doc.hidden=false;state.visible=false;await click({isTrusted:true});
  assert.deepEqual(writes,[]);state.visible=true;control.sync();
  await click({isTrusted:true});assert.equal(attrs.get('aria-pressed'),'true');assert.match(button.textContent,/暂无成果/);
  state.locale='en';state.hasCards=true;control.sync();assert.match(button.textContent,/Board on/);
  state.locale='ko';control.sync();assert.match(button.textContent,/성과판 켜짐/);
  state.locale='zh-CN';control.sync();assert.match(button.textContent,/已开/);
  await click({isTrusted:true});assert.deepEqual(writes,[true,false]);assert.equal(attrs.get('aria-pressed'),'false');
 }finally{if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');}
});

test('only private surfaces can persist the board flag, never enabling the registry',async()=>{
 const host=mockHost({settings:{defaultTheme:'startup_office',deliveryPreviewBridgeEnabled:false}});
 let controller!:BotWorldWorkerController;
 const handlers=new Map<string,Function>();
 const launch=()=>mountWorker({default:async orca=>{
  const panels={...orca.panels,handle:(name:string,fn:Function)=>{handlers.set(name,fn);return orca.panels.handle(name as never,fn as never);}};
  controller=new BotWorldWorkerController({...orca,panels} as typeof orca);
  await controller.init({disableAutoLoop:true});
 },deactivate:()=>controller.dispose()},{host});
 const request=(input:unknown,contributionId='bot-world',surface='panel')=>handlers.get('botWorld.setDeliveryShowcase')!(
  input,{panel:{id:'offline',surface,contributionId},signal:new AbortController().signal});
 const first=await launch();
 try{
  assert.equal((await first.request('botWorld.getState')).showDeliveryShowcase,false);
  assert.equal(await request({enabled:true},'live-scene'),false);
  assert.equal(await request({enabled:true},'bot-world-stage','panel'),false);
  assert.equal(await request({enabled:1}),false);
  assert.equal(await request({enabled:true,url:'untrusted'}),false);
  assert.equal(await request({enabled:true}),true);
  assert.equal((await first.request('botWorld.getState')).showDeliveryShowcase,true);
  assert.equal(host.data().settings.deliveryPreviewBridgeEnabled,false);
 }finally{await first.deactivate();}
 const second=await launch();
 try{
  assert.equal((await second.request('botWorld.getState')).showDeliveryShowcase,true);
  assert.equal(await request({enabled:false},'bot-world-stage','editor'),true);
  assert.equal((await second.request('botWorld.getState')).showDeliveryShowcase,false);
 }finally{await second.deactivate();}
});

test('the office and live operator share the toolbar toggle, capture contains no control',()=>{
 const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const file of ['panel/main.ts','editor/main.ts']){
  const source=read(file);
  assert.match(source,/new ShowcaseControl\(toolbarChrome\.liveSceneBtn/);
  if(file==='editor/main.ts')assert.equal(source.match(/deliveryShowcase:currentShowcase\(\)/g)?.length,3);
  else{
   assert.equal(source.match(/deliveryShowcase:currentShowcase\(\)/g)?.length,2,'ordinary panel still uses its private feature gate');
   assert.match(source,/deliveryShowcase:state.payload.showDeliveryShowcase===true&&!state.payload.redactMode&&!companionFestivePaused/,'initial live monitor respects the explicit board preference and privacy');
   assert.match(source,/const live=await orca.plugin.request\('botWorld.liveOfficeScene'\)/,'live monitor follows the worker-selected office and its public showcase');
   const worker=read('src/worker.ts');
   assert.match(worker,/deliveryShowcase:this.lastSettings.showDeliveryShowcase&&this.deliveryPreviews.showcase!==undefined&&!this.prefs.redactMode&&!this.companionTakeover&&theme==='startup_office'/,'worker independently gates the selected public showcase');
  }
 }
 assert.doesNotMatch(read('live-output/capture-entry.ts')+read('live-output/index.html')+read('live-scene/entry.ts'),/ShowcaseControl|setDeliveryShowcase|showcase-control/);
});
