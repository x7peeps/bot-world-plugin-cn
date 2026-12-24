import {assert,test} from 'orca/testing';
import {LiveCaptureMenu} from '../shared/live-capture-menu.ts';
import type {CaptureOutputStatus} from './live-output-server.ts';

class ElementStub{
 children:ElementStub[]=[];hidden=false;open=false;disabled=false;textContent='';value='';dataset:Record<string,string>={};style={};isConnected=true;
 append(...children:ElementStub[]){this.children.push(...children);}
 addEventListener(..._args:unknown[]){}removeEventListener(..._args:unknown[]){}setAttribute(..._args:unknown[]){}removeAttribute(..._args:unknown[]){}
 focus(){}remove(){}
}
test('actual private menu mounts the first migration control outside collapsed details and requires two clicks for new key creation',async()=>{
 const keys=['document','window'] as const;
 const previous=keys.map(k=>Object.getOwnPropertyDescriptor(globalThis,k));
 const doc={hidden:false,hasFocus:()=>true,createElement:()=>new ElementStub(),addEventListener(){},removeEventListener(){}};
 Object.defineProperty(globalThis,'document',{configurable:true,value:doc});
 Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener(){},removeEventListener(){}}});
 const status:CaptureOutputStatus={phase:'stopped',width:1920,height:1080,startedAt:null,seenAt:null,canImport:true};
 const calls:unknown[][]=[],imports:string[]=[];
 const menu=new LiveCaptureMenu({status:async()=>status,
  start:async(rehearsal,createNew)=>{calls.push([rehearsal,createNew]);return {...status,phase:'ready',canImport:false};},
  stop:async()=>status,importLink:async url=>{imports.push(url);return {...status,phase:'ready',canImport:false,imported:true};},adopt:async()=>status,resetLink:async()=>status},()=>{});
 const m=menu as unknown as {root:ElementStub;firstChoice:ElementStub;importButton:ElementStub;linkOptions:ElementStub;advanced:ElementStub;buttons:ElementStub[];
  opened:boolean;trigger:ElementStub|null;status:CaptureOutputStatus;paint:()=>void;action:(a:string,e:unknown)=>Promise<void>;clearStatus:()=>void;confirmNewAction:string|null;migrationInput:ElementStub;linkAction:(kind:string,event:unknown)=>Promise<void>};
 try{
  m.status=status;m.opened=true;m.trigger=new ElementStub();m.paint();
  assert.ok(m.root.children.includes(m.advanced)&&m.advanced.children.includes(m.linkOptions),'reset management remains available in collapsed advanced options');
  assert.ok(m.root.children.includes(m.importButton),'import button must be connected directly, not hidden by a collapsed details');
  assert.equal(m.linkOptions.open,false);assert.equal(m.importButton.hidden,false);assert.equal(m.firstChoice.hidden,false);
  assert.match(m.importButton.textContent,/保留旧采集链接/);assert.match(m.buttons[0].textContent,/新建采集链接/);
  await m.action('start',{isTrusted:false});assert.equal(calls.length,0);
  await m.action('start',{isTrusted:true});assert.equal(calls.length,0);assert.equal(m.confirmNewAction,'start');
  assert.match(m.buttons[0].textContent,/确认新建链接/);
  await m.action('start',{isTrusted:true});assert.deepEqual(calls,[[false,true]]);
  // The direct migration action remains operable while the unrelated details
  // are collapsed; a second trusted click is required, with a masked input.
  m.status=status;m.paint();
  const testUrl='http://127.0.0.1:18767/capture/#key='+'12'.repeat(24);
  await m.linkAction('import',{isTrusted:true});assert.equal(m.migrationInput.hidden,false);assert.equal(imports.length,0);
  m.migrationInput.value=testUrl;await m.linkAction('import',{isTrusted:true});
  assert.deepEqual(imports,[testUrl]);assert.equal(m.migrationInput.value,'');assert.deepEqual(calls,[[false,true]]);
  m.opened=false;m.clearStatus();await new Promise(r=>setImmediate(r));
 }finally{m.opened=false;m.clearStatus();menu.dispose();keys.forEach((k,i)=>{if(previous[i])Object.defineProperty(globalThis,k,previous[i]!);else delete (globalThis as never as Record<string,unknown>)[k];});}
});
