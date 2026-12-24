import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {createEmptySnapshot,type UiLocale} from './types.ts';
import {mapLiveVisit,OwnerVisitControl} from '../panel/owner-visit-control.ts';
import {OWNER_VISIT_COPY} from '../panel/i18n-owner-visit-control.ts';
import {ALL_UI_LOCALES,foreignScripts} from './language-scripts.ts';

test('owner visit maps from roster slot to an anonymous displayed slot or disappears',()=>{
 const s=createEmptySnapshot();
 s.runtime.connected=true;
 s.botOrder=['missing','second','third'];
 s.bots.second={} as never;s.bots.third={} as never;
 const visit={slot:2,start:100,at:200,private:'never'};
 assert.deepEqual(mapLiveVisit(s,visit),{slot:1,start:100,at:200});
 assert.equal(mapLiveVisit(s,{...visit,slot:0}),undefined);
 assert.equal(mapLiveVisit(s,{...visit,slot:4}),undefined);
 s.runtime.connected=false;
 assert.equal(mapLiveVisit(s,visit),undefined);
});

test('only private operator actions switch owner chats, language switches do not',async()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 let click!:(event:{isTrusted:boolean})=>Promise<void>,focused=true;
 const button={textContent:'',hidden:false,setAttribute(){},addEventListener(name:string,fn:typeof click){if(name==='click')click=fn;}};
 const doc={hidden:false,hasFocus:()=>focused,createElement:()=>button};
 Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
 try{
  const state={locale:'zh-CN' as UiLocale,visible:true,enabled:true},changes:boolean[]=[];
  const control=new OwnerVisitControl({after(){}} as unknown as HTMLButtonElement,()=>state,async enabled=>{
   changes.push(enabled);state.enabled=enabled;return true;
  });
  control.sync();assert.equal(button.textContent,OWNER_VISIT_COPY['zh-CN'].on);
  await click({isTrusted:false});focused=false;await click({isTrusted:true});focused=true;
  state.visible=false;await click({isTrusted:true});assert.equal(button.hidden,true);assert.deepEqual(changes,[]);
  state.visible=true;control.sync();await click({isTrusted:true});
  for(const locale of ALL_UI_LOCALES){
   state.locale=locale;control.sync();assert.equal(button.textContent,OWNER_VISIT_COPY[locale].off);
   for(const text of Object.values(OWNER_VISIT_COPY[locale]))assert.deepEqual(foreignScripts(locale,text),[]);
  }
  await click({isTrusted:true});assert.deepEqual(changes,[false,true]);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');}
});

test('owner visits use only in-memory commands in the two private toolbars',()=>{
 const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const file of ['panel/main.ts','editor/main.ts']){
  const s=read(file);
  assert.match(s,/new OwnerVisitControl\(toolbarChrome.liveSceneBtn/);
  assert.match(s,/livePayload.showOwnerVisits!==false/);
  assert.equal(s.match(/ownerVisit:currentOwnerVisit\(\)/g)?.length,2);
  if(file==='editor/main.ts')assert.equal(s.match(/ownerVisit:mapLiveVisit\(/g)?.length,1);
  else assert.match(s,/const live=await orca.plugin.request\('botWorld.liveOfficeScene'\)/,'live monitor uses the worker projection rather than reconstituting another office');
 }
 assert.doesNotMatch(read('orca-plugin.json')+read('live-scene/entry.ts')+read('live-output/capture-entry.ts'),/showOwnerVisits|OwnerVisitControl|setOwnerVisits/);
});
