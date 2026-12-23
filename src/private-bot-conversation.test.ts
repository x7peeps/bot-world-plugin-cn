import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {applyBotList} from './normalize.ts';
import {createEmptySnapshot,type InboxMessage} from './types.ts';
import {PrivateBotConversation,privateBotConversationRows,type PrivateBotSpeech} from '../shared/private-bot-conversation.ts';
import {liveOfficeCoworkerIds,projectOfficeForLive,safeOfficeScene} from '../shared/live-office-model.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';
import {StageRenderer} from '../shared/stage-renderer.ts';
const a='bot-a',b='bot-b';
function m(sequence:number,fromHandle:string,toHandle:string,body:string):InboxMessage{
 return {id:'msg-'+sequence,sequence,msgType:'reply',fromHandle,toHandle,runId:'run-a',subject:'',body,createdAt:null,threadId:null,payload:null};
}
function fixture(){
 const snapshot=createEmptySnapshot();snapshot.runtime.connected=true;snapshot.runtime.runtimeId='synth';snapshot.initialSyncComplete=true;
 applyBotList(snapshot,{ok:true,result:{bots:[{id:a,name:'Fixture A'},{id:b,name:'Fixture B'}]}});
 snapshot.chatIndex['chat-a']=a;snapshot.bots[a].homeChatId='chat-a';snapshot.runBotIndex['run-a']=a;
 snapshot.recentMessages=[m(5,'orca_session_id:chat-a','owner','Known synthetic private reply'),m(6,'somebody','unrelated','Unrelated run text'),m(7,'owner',a,'Question for this bot')];
 return snapshot;
}
test('private recent history scopes actual from/to addresses, scrubs text, and is never projected',()=>{
 const snap=fixture();snap.recentMessages.push(m(8,b,a,'Sample email fixture@example.org'));
 assert.deepEqual(privateBotConversationRows(snap,a,'en').map(x=>x.id),['msg-8','msg-7','msg-5']);
 assert.deepEqual(privateBotConversationRows(snap,b,'en').map(x=>x.id),['msg-8']);
 assert.equal(privateBotConversationRows(snap,a,'en').some(x=>x.text.includes('fixture@example.org')),false);
 assert.equal(privateBotConversationRows(snap,a,'en')[1].fromBot,false);
 assert.equal(privateBotConversationRows(snap,a,'en')[2].fromBot,true);
 assert.deepEqual(liveOfficeCoworkerIds(snap),[a,b]);
 const scene=projectOfficeForLive(snap,{theme:'startup_office',atmosphere:'auto',weather:'auto',appearances:{}});
 const json=JSON.stringify(safeCaptureState({scene:safeOfficeScene({...scene,privateBotIds:[a,b],privateSpeech:'Known synthetic private reply'}),privateConversation:snap.recentMessages}));
 assert.doesNotMatch(json,/synthetic private reply|privateBotIds|privateSpeech|privateConversation|bot-a|chat-a|Question for/);
});
test('private expanded menu shows selected recent history and only speaks fresh outgoing bot messages',()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 let focused=true,allowed=true,botId:string|null=a,now=10000;
 const snapshot=fixture(),played:(PrivateBotSpeech|null)[]=[],opened:unknown[][]=[];
 class NodeStub{
  hidden=false; textContent=''; children:unknown[]=[]; listeners:Record<string,(ev:{isTrusted:boolean})=>void>={};
  append(...items:unknown[]){this.children.push(...items);}replaceChildren(){this.children=[];}
  setAttribute(..._args:unknown[]){} addEventListener(type:string,cb:(ev:{isTrusted:boolean})=>void){this.listeners[type]=cb;}
 }
 Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false,hasFocus:()=>focused,createElement:()=>new NodeStub(),createTextNode:(text:string)=>text}});
 const view=new PrivateBotConversation(()=>({snapshot,botId,allowed}),c=>played.push(c),(...args)=>opened.push(args),()=>now);
 const root=view.root as unknown as NodeStub,list=root.children[2] as NodeStub,button=root.children[3] as NodeStub;
 try{
  view.update('en',false);assert.equal(root.hidden,true);assert.deepEqual(played,[]);
  view.update('en',true);assert.equal(root.hidden,false);assert.equal(list.children.length,2);
  assert.equal(played.at(-1),null); // existing terminal/inbox history must not play back
  button.listeners.click({isTrusted:false});assert.deepEqual(opened,[]);
  button.listeners.click({isTrusted:true});assert.deepEqual(opened,[[a,'chat-a']]);
  snapshot.recentMessages.push(m(9,'owner',a,'Follow-up question'));
  view.update('en',true);assert.equal(played.at(-1),null);
  snapshot.recentMessages.push(m(10,'orca_session_id:chat-a','owner','New synthetic reply'));
  view.update('en',true);assert.deepEqual(played.at(-1),{botId:a,text:'New synthetic reply',until:13400});
  now=15000;view.update('en',true);assert.equal(played.at(-1),null);
  botId=b;view.update('en',true);assert.equal(list.children.length,1);assert.equal(played.at(-1),null);
  focused=false;view.update('en',true);assert.equal(root.hidden,true);assert.equal(list.children.length,0);
  snapshot.recentMessages.push(m(11,b,'owner','While unfocused'));
  focused=true;view.update('en',true);assert.equal(played.at(-1),null);
  allowed=false;view.update('en',true);assert.equal(root.hidden,true);
  button.listeners.click({isTrusted:true});assert.equal(opened.length,1);
 }finally{
  view.clear();if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');
 }
});
test('only an operator live renderer can receive a short private bubble; independent capture has no route',()=>{
 const stage=StageRenderer.prototype;
 const now=Date.now(),cue={slot:0,text:'Private synthetic',until:now+3100};
 const fake=(operatorDisplay:boolean,liveOnlyControls:boolean,captureOutput?:object)=>({operatorDisplay,liveOnlyControls,captureOutput,destroyed:false,privateBotSpeech:null,privateSpeechTimer:null});
 for(const candidate of [fake(false,false),fake(true,false),fake(true,true,{})]){
  stage.setPrivateBotSpeech.call(candidate as unknown as StageRenderer,cue);
  assert.equal(candidate.privateBotSpeech,null);
 }
 const privateStage=fake(true,true),live=privateStage as unknown as StageRenderer;
 try{
  stage.setPrivateBotSpeech.call(live,cue);assert.deepEqual(privateStage.privateBotSpeech,cue);
  stage.setPrivateBotSpeech.call(live,null);assert.equal(privateStage.privateBotSpeech,null);
 }finally{stage.setPrivateBotSpeech.call(live,null);}
 for(const name of ['../live-output/capture-entry.ts','../shared/live-output-state.ts','./live-output-server.ts']){
  const source=readFileSync(new URL(name,import.meta.url),'utf8');assert.doesNotMatch(source,/PrivateBotConversation|privateBotIds|setPrivateBotSpeech/);
 }
});
