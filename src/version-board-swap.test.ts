import {assert,test} from 'orca/testing';
import type {OfficePoint} from '../shared/assets-catalog.ts';
import {prepareVersionBoardSwap,VERSION_BOARD_SEEN_STORE} from './version-board-package.ts';
import {readVersionBoardDisplay,versionBoardBody} from '../shared/version-board.ts';
import {BoardSwapJourney,VERSION_BOARD_SWAP_MS} from '../shared/version-board-swap.ts';
import {petalFloorSegmentClear,type PetalFloorObstacles} from '../shared/map-navigation.ts';
import {safeCaptureState,idleOfflineScene} from '../shared/live-output-state.ts';
const now=1800000000000;
const board=(runningVersion:string)=>({runningVersion,changes:['versionBoard'] as const});

test('a stored observed package version permits one real forward swap only, not first install, rollback, re-upgrade, failure or repeated restart',async()=>{
 const db=new Map<string,unknown>(),store={get:async(k:string)=>db.get(k),set:async(k:string,v:unknown)=>{db.set(k,v);}};
 assert.deepEqual(await prepareVersionBoardSwap(board('1.7.36'),store,now),board('1.7.36'));
 const changed=await prepareVersionBoardSwap(board('1.7.38'),store,now+50);
 assert.equal(changed?.swap?.from,'1.7.36');assert.equal(changed?.swap?.until,changed!.swap!.startsAt+VERSION_BOARD_SWAP_MS);
 assert.equal((await prepareVersionBoardSwap(board('1.7.38'),store,now+51))?.swap,undefined);
 assert.equal((await prepareVersionBoardSwap(board('1.7.36'),store,now+60))?.swap,undefined);
 assert.equal((await prepareVersionBoardSwap(board('1.7.38'),store,now+70))?.swap,undefined,'previously shown release does not replay after rollback');
 assert.equal((await prepareVersionBoardSwap(board('1.7.40'),{...store,set:async()=>{throw Error('blocked');}},now+80))?.swap,undefined,'must persist first');
 assert.equal((await prepareVersionBoardSwap(board('1.7.40'),{...store,set:async()=>{}},now+81))?.swap,undefined,'a nonpersistent store cannot authorize a replayable effect');
 assert.equal((await prepareVersionBoardSwap(board('1.7.40'),store,now+90))?.swap?.from,'1.7.38');
 db.set(VERSION_BOARD_SEEN_STORE,{schema:1,version:'1.7.35',highest:'1.7.34'});
 assert.equal((await prepareVersionBoardSwap(board('1.7.41'),store,now+100))?.swap,undefined,'untrusted ledger contradiction establishes baseline, not fake history');
});
test('bounded, identifier-free real-package cue is validated and cleared by stale, malformed, rollback or transport-loss projection',()=>{
 const update={...board('1.7.38'),swap:{from:'1.7.36',startsAt:now,until:now+VERSION_BOARD_SWAP_MS}};
 assert.deepEqual(readVersionBoardDisplay(update,now),update);
 for(const swap of [{...update.swap,from:'1.7.38'},{...update.swap,from:'1.7.40'},{...update.swap,startsAt:now+100000},{...update.swap,until:now+99999},{...update.swap,privatePath:'private'}]){
  assert.equal(readVersionBoardDisplay({...update,swap},now)?.swap,undefined);
 }
 assert.equal(readVersionBoardDisplay(update,now+VERSION_BOARD_SWAP_MS)?.swap,undefined);
 const publicState=safeCaptureState({feed:'live',scene:{theme:'startup_office',connected:true,versionBoard:update}},now,false,true);
 assert.deepEqual(publicState.scene.versionBoard?.swap,update.swap);
 assert.equal(idleOfflineScene(publicState.scene).versionBoard?.swap,undefined);
 assert.equal(safeCaptureState({feed:'retrying',scene:{theme:'startup_office',connected:true,versionBoard:update}},now,false,true).scene.versionBoard?.swap,undefined);
});
test('one decorative maintenance helper moves only on real clear floor next to the current saved board and phases physically withdraw, exchange and lower it',()=>{
 const cue={from:'1.7.36',startsAt:now,until:now+VERSION_BOARD_SWAP_MS};
 for(const point of [[344,728],[649,700]] as const){
  const floor:PetalFloorObstacles=[versionBoardBody(point)];
  const journey=new BoardSwapJourney();
  const poses=[0,900,1700,2400,3000,3800,4400,5200].map(t=>journey.pose(cue,point,floor,[],now+t,false));
  assert.ok(poses.every(Boolean),'near-board clear path '+point);
  assert.equal(poses[0]?.panel,'old');assert.equal(poses[2]?.panel,'old');
  assert.ok((poses[2]?.lift??0)>0,'old sign physically lifts');
  assert.equal(poses[3]?.panel,'none');assert.equal(poses[4]?.panel,'new');
  assert.equal(poses[6]?.lift,0);assert.equal(poses[6]?.panel,'new');
  assert.ok(poses.every(p=>p&&petalFloorSegmentClear(p.point,p.point,floor)));
  assert.ok(Math.abs(poses[1]!.point[0]-point[0])<=145&&Math.abs(poses[1]!.point[1]-point[1])<=145,'actual saved placement, not hardcoded bay');
  assert.equal(journey.pose(cue,point,floor,[],now+VERSION_BOARD_SWAP_MS,false),null);
 }
 const point=[344,728] as const,floor:PetalFloorObstacles=[[35,108,1335,744]];
 assert.equal(new BoardSwapJourney().pose(cue,point,floor,[],now+500,false),null,'unreachable static fallback');
 assert.equal(new BoardSwapJourney().pose(cue,point,[],[],now+500,true),null,'reduced motion static fallback');
 const j=new BoardSwapJourney(),p=j.pose(cue,point,[versionBoardBody(point)],[],now+500,false);assert.ok(p);
 assert.equal(j.pose(cue,[490,728],[versionBoardBody([490,728])],[],now+800,false),null,'reposition mid-gesture cancels, does not jump or move the newly saved board');
});

test('actual stage paints the old sign and helper at the moved point, removes it, installs the current sign, and static fallback in ordinary, live and capture surfaces',async t=>{
 const {StageRenderer}=await import('../shared/stage-renderer.ts'),{MotionDirector}=await import('../shared/motion.ts'),{liveSceneSnapshot}=await import('../shared/live-office-model.ts');
 let time=now; t.mock.method(Date,'now',()=>time);
 const restores:(()=>void)[]=[];
 const replace=(key:string,value:unknown)=>{const old=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});restores.push(()=>old?Object.defineProperty(globalThis,key,old):Reflect.deleteProperty(globalThis,key));};
 let frame=0;replace('requestAnimationFrame',()=>++frame);replace('cancelAnimationFrame',()=>{});replace('Image',class{complete=true;naturalWidth=1376;naturalHeight=768;});
 const noop=()=>{},stages:InstanceType<typeof StageRenderer>[]=[];
 const cue={from:'1.7.36',startsAt:now,until:now+VERSION_BOARD_SWAP_MS};
 const updated={...board('1.7.38'),swap:cue},anchor=[344,728] as const;
 try{
  for(const mode of ['ordinary','operator','capture'] as const){
   time=now+500;
   const {scene}=safeCaptureState({feed:'live',scene:{theme:'startup_office',atmosphere:'day',weather:'clear',connected:true,versionBoard:updated,versionBoardPlacement:anchor,showMovieBillboards:false}},time,false,true);
   assert.deepEqual(scene.versionBoardPlacement,anchor);
   const {snapshot,appearances}=liveSceneSnapshot(scene);
   const text:string[]=[],colors:string[]=[],trans:OfficePoint[]=[];
   const ctx=new Proxy({globalAlpha:1,fillStyle:'',fillText(value:string){text.push(value);},fillRect(){colors.push(String(ctx.fillStyle));},translate(x:number,y:number){trans.push([x,y]);},isContextLost:()=>false,measureText:(v:string)=>({width:v.length*6}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>Reflect.get(o,k)??noop});
   const canvas={isConnected:true,width:1376,height:768,style:{},dataset:{},addEventListener:noop,removeEventListener:noop,getBoundingClientRect:()=>({top:0,left:0,width:1376,height:768}),getContext:()=>ctx} as unknown as HTMLCanvasElement;
   const stage=new StageRenderer(canvas,{onSelectBot:noop,backgroundOffice:mode==='ordinary',keepAnimatingWhenHidden:mode==='operator',liveOnlyControls:mode==='operator',captureOutput:mode==='capture'?{width:1920,height:1080,frameMs:50}:undefined});
   stages.push(stage);
   const input={snapshot,motion:new MotionDirector(),themeId:'startup_office' as const,locale:'zh-CN' as const,atmosphereMode:'day' as const,weatherMode:'clear' as const,selectedBotId:null,botAppearances:appearances,redactMode:mode!=='ordinary',publishRecordPlayer:mode!=='ordinary',versionBoard:scene.versionBoard,versionBoardPlacement:anchor,showMovieBillboards:false};
   stage.update(input);
   assert.ok(text.includes('Bot World 中文版 1.7.36'),mode+' actually draws the prior sign');
   assert.ok(colors.includes('#ac8d70'),mode+' actual decorative helper paint');
   assert.ok(trans.some(([x,y])=>x===anchor[0]&&y===anchor[1]),mode+' moved sign anchor');
   text.length=0;time=now+2400;stage.renderNow();assert.ok(!text.some(x=>x.startsWith('Bot World 中文版')),mode+' board pulled out');
   text.length=0;time=now+3300;stage.renderNow();assert.ok(text.includes('Bot World 中文版 1.7.38'),mode+' current board installed');
   text.length=0;colors.length=0;time=now+VERSION_BOARD_SWAP_MS;stage.renderNow();
   assert.ok(text.includes('Bot World 中文版 1.7.38'));assert.ok(!colors.includes('#ac8d70'),mode+' no lingering helper');
   time=now+100;const privateStage=stage as unknown as {reduceStudioMotion:{matches:boolean;removeEventListener:()=>void}};
   privateStage.reduceStudioMotion={matches:true,removeEventListener:noop};
   text.length=0;colors.length=0;stage.update(input);
   assert.ok(text.includes('Bot World 中文版 1.7.38')&&!colors.includes('#ac8d70'),mode+' reduced motion paints current static sign');
   stage.dispose();stages.pop();
  }
 }finally{for(const stage of stages)stage.dispose();for(const restore of restores.reverse())restore();}
});
