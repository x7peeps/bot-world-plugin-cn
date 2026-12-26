import {assert,test} from 'orca/testing';
import {parseQqMusic,QQ_MUSIC_TTL} from '../shared/qq-music.ts';
import {readQqMusicBridge} from './qq-music-bridge.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';
import {liveSceneSnapshot} from '../shared/live-office-model.ts';
import {RECORD_POSITION} from '../shared/record-player.ts';
import {TOKEN_BOARD_BAYS,boardBody} from '../shared/token-board.ts';
import {StageRenderer} from '../shared/stage-renderer.ts';
import {MotionDirector} from '../shared/motion.ts';

const timeOrigin=Date.UTC(2026,11,23,4,1);
const lyric='微光停在窗边';
const bridge='http://127.0.0.1:29847/nowplaying';

test('authorized synthetic QQ lyric paints above the turntable in ordinary, live operator and independent capture stages',async t=>{
 let time=timeOrigin;
 t.mock.method(Date,'now',()=>time);
 const restores:Array<()=>void>=[];
 function swap(key:string,value:unknown){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  restores.push(()=>{if(original)Object.defineProperty(globalThis,key,original);else Reflect.deleteProperty(globalThis,key);});
 }
 let rafId=0;
 swap('requestAnimationFrame',()=>++rafId);swap('cancelAnimationFrame',()=>{});
 swap('Image',class {complete=true;naturalWidth=1376;naturalHeight=768;});
 const noop=()=>{};
 const stages:StageRenderer[]=[];
 try{
  const raw={ok:true,playing:true,title:'测试歌名',artist:'测试乐队',lyricsCurrentLine:lyric,
   updatedAt:new Date(timeOrigin).toISOString(),reason:null,source:'ax',album:'PRIVATE_METADATA'};
  const json=await readQqMusicBridge(bridge,undefined,async (url,init)=>{
   assert.equal(url,bridge);assert.equal(init.method,'GET');
   return new Response(JSON.stringify(raw),{headers:{'content-type':'application/json'}});
  });
  const q=parseQqMusic(json,time,'ax');
  const envelope=safeCaptureState({scene:{theme:'startup_office',atmosphere:'day',weather:'clear',connected:true},qqMusic:q},time);
  assert.doesNotMatch(JSON.stringify(envelope),/PRIVATE_METADATA|29847|nowplaying/);
  const {snapshot,appearances}=liveSceneSnapshot(envelope.scene);
  for(const mode of ['ordinary','operator','capture'] as const){
   time=timeOrigin+500;
   const texts:{text:string;y:number;alpha:number}[]=[];
   const ctx=new Proxy({
    globalAlpha:1,
    fillText(text:string,_x:number,y:number){texts.push({text,y,alpha:ctx.globalAlpha});},
    isContextLost:()=>false,measureText:(text:string)=>({width:Array.from(text).length*6}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
   },{get:(target,key)=>Reflect.get(target,key)??noop});
   const canvas={width:1376,height:768,isConnected:true,style:{},dataset:{},addEventListener:noop,removeEventListener:noop,
    getBoundingClientRect:()=>({top:0,left:0,width:1376,height:768}),getContext:()=>ctx} as unknown as HTMLCanvasElement;
   const stage=new StageRenderer(canvas,{onSelectBot:noop,backgroundOffice:mode==='ordinary',
    keepAnimatingWhenHidden:mode==='operator',liveOnlyControls:mode==='operator',qqStatusHelp:mode!=='capture',
    captureOutput:mode==='capture'?{width:1920,height:1080,frameMs:50}:undefined});
   stages.push(stage);stage.setBackgroundOffice(mode==='ordinary');
   stage.setPageVisible(false);
   assert.equal(stage.isPageVisible(),true,mode);
   stage.update({snapshot,motion:new MotionDirector(),themeId:'startup_office',locale:'zh-CN',atmosphereMode:'day',weatherMode:'clear',
    selectedBotId:null,botAppearances:appearances,redactMode:mode!=='ordinary',publishRecordPlayer:mode!=='ordinary'});
   stage.setQqMusic(mode==='capture'?envelope.qqMusic:q);
   const first=texts.find(p=>p.text==='♪ '+lyric);
   assert.ok(first&&first.y<-51,mode+' draws the current line above the turntable');
   texts.length=0;
   const next=parseQqMusic({...raw,lyricsNextLine:'测试文本第二行',updatedAt:new Date(time).toISOString()},time,'ax');
   stage.setQqMusic(next);
   assert.ok(texts.some(p=>p.text==='测试文本第二行'),mode+' a next-line-only update must paint immediately without a RAF');
   assert.ok((stage as unknown as {qqExpiryTimer:unknown}).qqExpiryTimer,mode+' bounded stale timer independent of motion');
   texts.length=0;stage.setQqMusic(q);assert.ok(!texts.some(p=>p.text==='测试文本第二行'),mode+' clear changed next line immediately');
   time=timeOrigin+2200;texts.length=0;assert.equal(stage.renderNow(),true);
   const after=texts.find(p=>p.text==='♪ '+lyric);
   assert.ok(after&&after.y<first.y,mode+' line actually rises in the renderer');
   const noLine=parseQqMusic({...raw,lyricsCurrentLine:null,updatedAt:new Date(time).toISOString()},time,'ax');
   stage.setQqMusic(noLine);texts.length=0;stage.renderNow();
   assert.equal(texts.some(p=>p.text.includes(lyric)),false,mode+' null clears old lyric');
   assert.ok(texts.some(p=>p.text===raw.title),mode+' track name is independent');
   // Simulate a short remaining freshness window. No RAF is ever delivered
   // by this stage fixture; the bounded one-shot wake must clear the display.
   stage.setQqMusic({...q,until:time+15});texts.length=0;time+=16;
   await new Promise<void>(resolve=>setTimeout(resolve,25));
   assert.equal((stage as unknown as {qqExpiryTimer:unknown}).qqExpiryTimer,null);
   assert.ok(texts.length>0,mode+' freshness expiry actually repaints even with no frame loop');
   assert.equal(texts.some(p=>p.text.includes(lyric)),false,mode+' stale source clears old lyric');
   time=timeOrigin+QQ_MUSIC_TTL;stage.setQqMusic(q);texts.length=0;stage.renderNow();
   assert.equal(texts.some(p=>p.text.includes(lyric)),false,mode+' expired poll cannot resurrect the old line');
   stage.dispose();stages.pop();
  }
 }finally{for(const s of stages)s.dispose();for(const r of restores.reverse())r();}
});

test('the longest possible two-line fade footprint stays out of all snap positions and off the record lid',()=>{
 const bubble=[RECORD_POSITION.x-62,RECORD_POSITION.y-111,RECORD_POSITION.x+62,RECORD_POSITION.y-48] as const;
 for(const p of TOKEN_BOARD_BAYS){
  const board=boardBody(p),overlaps=board[0]<bubble[2]&&board[2]>bubble[0]&&board[1]<bubble[3]&&board[3]>bubble[1];
  assert.ok(!overlaps,JSON.stringify(p));
 }
 assert.ok(bubble[3]<RECORD_POSITION.y-45,'the bubble clears the lid');
});
