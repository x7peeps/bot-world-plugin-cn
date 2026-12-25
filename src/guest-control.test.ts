import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {GuestControl} from '../panel/guest-control.ts';
import {GUEST_CONTROL_COPY} from '../panel/i18n-guest-control.ts';
import {ALL_UI_LOCALES,foreignScripts} from './language-scripts.ts';
import type {UiLocale} from './types.ts';

test('guests require a visible trusted action after live confirmation and can always be cleared',async()=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 let click!:(event:{isTrusted:boolean})=>Promise<void>,focused=true,asks=0;
 class El{
  hidden=false;disabled=false;textContent='';value='';
  append(){}setAttribute(){}removeAttribute(){}
  addEventListener(name:string,fn:typeof click){if(name==='click')click=fn;}
 }
 let button!:El,limit!:El;
 const doc={hidden:false,hasFocus:()=>focused,createElement:()=>new El()};
 Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
 try{
  const state={locale:'zh-CN' as UiLocale,visible:true,confirmed:false,enabled:false,capacity:20 as 20|30};
  const writes:unknown[]=[];
  const control=new GuestControl({after:(a:El,b:El)=>{button=a;limit=b;}} as unknown as HTMLButtonElement,
   ()=>state,async cmd=>{writes.push(cmd);state.enabled=cmd.enabled;state.capacity=cmd.capacity??20;return true;},()=>asks++);
  const press=()=>click({isTrusted:true});
  control.sync();assert.match(button.textContent,/先确认本场互动/);assert.equal(limit.hidden,true);
  await press();assert.equal(asks,1);assert.deepEqual(writes,[]);
  state.confirmed=true;control.sync();assert.equal(button.textContent,'本场展示公开昵称及弹幕');assert.equal(limit.value,'20');
  await click({isTrusted:false});focused=false;await press();focused=true;doc.hidden=true;await press();doc.hidden=false;
  state.confirmed=false;await press();assert.deepEqual(writes,[]);
  state.confirmed=true;control.sync();await press();
  assert.equal(button.textContent,'隐藏并清场');assert.equal(limit.disabled,true);
  state.confirmed=false;state.visible=false;control.sync();assert.equal(button.hidden,false);await press();
  assert.equal(button.hidden,true);state.visible=true;state.confirmed=true;control.sync();limit.value='30';
  for(const locale of ['en','ko','zh-CN'] as const){
   state.locale=locale;control.sync();assert.equal(button.textContent,GUEST_CONTROL_COPY[locale].enable);assert.equal(limit.value,'30');
  }
  await press();await press();assert.equal(limit.value,'20');
  assert.deepEqual(writes,[{enabled:true,capacity:20},{enabled:false},{enabled:true,capacity:30},{enabled:false}]);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else Reflect.deleteProperty(globalThis,'document');}
});

test('guest controls are operator-only, trilingual and not persistent',()=>{
 for(const locale of ALL_UI_LOCALES){
  const copy=GUEST_CONTROL_COPY[locale];
  assert.match(copy.enable,/本场展示公开昵称及弹幕|public nicknames and chat this stream|이번 방송 공개 닉네임 및 채팅/);
  assert.match(copy.showHint,/公开弹幕缺失时不显示气泡|No public message means no bubble|공개 채팅이 없으면 말풍선을 표시하지 않습니다/);
  assert.match(copy.showHint,/访客序号|room visitor numbers|방문객 번호/);
  assert.match(copy.showHint,/不保存|does not persist|저장하지 않습니다/);
  assert.deepEqual(Object.keys(copy),Object.keys(GUEST_CONTROL_COPY.en));
  for(const text of Object.values(copy))assert.deepEqual(foreignScripts(locale,text),[]);
 }
 const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const file of ['panel/main.ts','editor/main.ts']){
  const source=read(file);
  assert.match(source,/new GuestControl\(toolbarChrome.liveSceneBtn/);
  assert.match(source,/confirmed:captureMenu.reactions\?\.isLiveArmed===true/);
  if(file==='panel/main.ts'){
   assert.match(source,/const live=await orca.plugin.request\('botWorld.liveOfficeScene'\)/,'monitor reads the actual selected, worker-filtered live scene');
   assert.match(source,/return \{\.\.\.live,scene:state.payload.captureOfficeLayout\?scene/);
  }else{
   assert.equal(source.match(/^\s*liveGuests:/gm)?.length,1);
   assert.equal(source.match(/^\s*liveTransfers:/gm)?.length,1);
   assert.match(source,/const \[selected,qqMusic\]=await Promise\.all\(\[showcaseVisible\(\)&&captureOwnerPublisher.active\?orca.plugin.request\('botWorld.captureOutputStatus'/);
   assert.match(source,/status.phase==='ready'&&status.canManage===true/);
   assert.match(source,/scene:scene\?\?ownOfficeLiveScene\(\)/);
   assert.match(source,/selectedAnonymousRoom\(\)\?livePayload.roomPublishedAnswer:undefined/);
  }
 }
 assert.doesNotMatch(read('orca-plugin.json'),/showLiveGuests|liveGuestCapacity/);
 const description=JSON.parse(read('orca-plugin.json')).description;
 for(const phrase of ['公开昵称及弹幕','public nicknames and chat','공개 닉네임 및 채팅'])assert.ok(description.includes(phrase));
 assert.doesNotMatch(read('live-output/capture-entry.ts')+read('live-output/index.html')+read('live-scene/entry.ts'),/GuestControl|setLiveGuests|guest-control/);
});
