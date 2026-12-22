import fs from 'node:fs';
import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { StageLayout } from '../shared/motion.ts';
import { type OfficeBreakVisual } from '../shared/office-breaks.ts';
import { type StudioAssistantActor } from '../shared/studio-assistants.ts';
import { studioFilmInk,canUseStudioScreens,classifyStudioWork,paintStudioScreens,STUDIO_SCREEN_FILMS,
  STUDIO_SCREEN_FRAMES,STUDIO_SCREEN_H,STUDIO_SCREEN_W,StudioScreens } from '../shared/studio-screens.ts';
import { createEmptySnapshot, type WorldSnapshot, type WorkerState } from './types.ts';

const theme=getThemeConfig('startup_office');
const create=(names: string[]):WorldSnapshot=>{
  const s=createEmptySnapshot();
  s.runtime.connected=true;
  for(const id of names){
    s.botOrder.push(id);
    s.bots[id]={id,name:id,agent:'claude',paused:false,specialty:'',status:{kind:'Idle'},currentTaskTitle:null,
      currentTool:null,lastActivityAt:0,homeChatId:null,needsYouCount:0,activeWorkerCount:0};
  }
  return s;
};
const worker=(id:string,parent:string,activity:string,tool:string):WorkerState=>({
  dispatchId:id,taskId:'fixture',runId:'fixture',parentBotId:parent,parentBotName:null,provider:'fixture',
  model:null,workerState:'ready',dispatchStatus:'dispatched',terminalState:'attached',terminalHandle:null,
  worktreeId:null,liveness:'Live',activity,toolName:tool,taskTitle:'FAKE_PRIVATE_PROMPT_NEVER_RENDER',updatedAt:0,
});
const visual=(w:WorkerState,phase: StudioAssistantActor['phase']):StudioAssistantActor=>({
  id:w.dispatchId,parentBotId:w.parentBotId!,provider:w.provider,activity:w.activity,phase,
  x:0,y:0,bob:0,facing:'Right',alpha:1,warning:false,
});
function activity(layout:StageLayout, kind:'slack'|'nap', progress:number):OfficeBreakVisual {
  return {botId:'main',kind,phase:'action',time:progress*5,progress,position:[10,10],
    heading:'Right',screen:layout.botDesks.get('main')?.screen};
}

test('filmstrip is pre-baked, small, and aligns with all ten declared films and 12 tile columns', () => {
  const data=fs.readFileSync(new URL('../assets/themes/startup_office/screen-atlas.png',import.meta.url));
  assert.equal(data.readUInt32BE(16), STUDIO_SCREEN_W*STUDIO_SCREEN_FRAMES);
  assert.equal(data.readUInt32BE(20), STUDIO_SCREEN_H*STUDIO_SCREEN_FILMS.length);
  assert.ok(data.length<24_000,'all ten pixel films together are small');
});

test('classification uses recognizable app/task signals without handing text to the renderer', () => {
  assert.deepEqual([
    classifyStudioWork('apply_patch','draft a memo'),
    classifyStudioWork('web_search','private'),
    classifyStudioWork(null,'草拟一篇文案'),
    classifyStudioWork('ffmpeg'),
    classifyStudioWork('image_gen'),
    classifyStudioWork(null,null,'部署运维'),
    classifyStudioWork(null,null,'unknown'),
  ],['code','research','writing','media','design','ops','general']);
  assert.equal(classifyStudioWork('read_file','video editing'),'media');
  assert.equal(classifyStudioWork('read_file'),'research');
});

test('one physical screen has one real occupant film; workers can borrow only a parent screen and cannot beat the pet', () => {
  const s=create(['main','still','second']);
  s.bots.main.status={kind:'Working',tool:'apply_patch'};
  s.bots.main.currentTaskTitle='FAKE_PRIVATE_TASK_TITLE_NOT_DRAWN';
  s.bots.second.status={kind:'Working',tool:'apply_patch'};
  s.workers.a=worker('a','main','working','video');
  s.workers.b=worker('b','still','working','search');
  s.workers.c=worker('c','still','waiting','figma');
  s.workers.d=worker('d','unassigned','working','deploy');
  const crew=[visual(s.workers.a,'working'),visual(s.workers.b,'working'),
    visual(s.workers.c,'waiting'),visual(s.workers.d,'working')];
  const screens=new StudioScreens();
  const unchanged=JSON.stringify(s);
  const layout=StageLayout.fromSnapshot(s,theme);
  screens.sync(s,true);
  const a=screens.playback(layout,crew,activity(layout,'nap',.52),990,false);
  assert.deepEqual(a.map(p=>p.film),['code','code','research','dashboard']);
  assert.ok(a[0].frame!==a[1].frame,'same film plays at different offsets on two desks');
  assert.equal(a[3].screen,theme.officeInteractions!.bossScreen);
  assert.ok(!JSON.stringify(a).includes('FAKE_PRIVATE'));
  const hidden={...s,bots:{...s.bots,main:{...s.bots.main,get currentTaskTitle():string{throw Error('private title read');}}},
    workers:{...s.workers,b:{...s.workers.b,get taskTitle():string{throw Error('private worker title read');}}}};
  screens.sync(hidden,true);
  assert.equal(JSON.stringify(s),unchanged);

  const moved=StageLayout.fromSnapshot(s,theme,{still:{x:620,y:690}});
  assert.ok(!screens.playback(moved,crew,null,990,false).some(p=>p.seat==='still'),'unpainted custom desks cannot steal screens');
  const queued=crew.map(a=>a.id==='b' ? {...a,phase:'waiting' as const}:a);
  assert.ok(!screens.playback(layout,queued,null,990,false).some(p=>p.seat==='still'));
  assert.ok(!screens.playback(StageLayout.fromSnapshot(s,getThemeConfig('cyber_ops')),crew,null,990,false).length);
  for(const id of ['cozy_cafe','corporate_office','cyber_ops'] as const) assert.equal(canUseStudioScreens(id,true,true),false);
  assert.equal(canUseStudioScreens('startup_office',false,true),false);
  assert.equal(canUseStudioScreens('startup_office',true,false),false);
});

test('only idle pets get arcade and lock; wake restores current work, or reveals original glass when still idle', () => {
  const s=create(['main']);
  const layout=StageLayout.fromSnapshot(s,theme);
  const show=new StudioScreens();
  show.sync(s,true);
  const pick=(kind:'slack'|'nap',p:number,reduced=false)=>show.playback(layout,[],activity(layout,kind,p),0,reduced)[0];
  assert.equal(pick('slack',.2).film,'game');
  assert.notEqual(pick('slack',.2).frame,pick('slack',.31).frame);
  assert.equal(pick('nap',.18).film,'lock');
  assert.ok(pick('nap',.18).frame<7);
  assert.equal(pick('nap',.5).frame,8);
  assert.ok(pick('nap',.92).frame>=10);
  assert.equal(pick('nap',.18,true).frame,pick('nap',.80,true).frame);
  assert.equal(pick('slack',.2,true).frame,pick('slack',.3,true).frame);
  assert.deepEqual(show.playback(layout,[],null,0,false),[]);
  s.bots.main.status={kind:'Working',tool:'ffmpeg'};
  show.sync(s,true);
  const frame=show.playback(layout,[],activity(layout,'nap',.94),2000,false);
  assert.deepEqual(frame.map(p=>p.film),['media','dashboard']);
  assert.deepEqual(show.playback(layout,[],null,0,true),show.playback(layout,[],null,9900,true));
  show.sync(s,false);
  assert.deepEqual(show.playback(layout,[],null,9900,false),[]);
});

test('atlas paint uses clip and one crop per visible screen, with no animated pixels outside the physical glass', () => {
  const s=create(['main']);
  const layout=StageLayout.fromSnapshot(s,theme);
  const m=new StudioScreens();m.sync(s,true);
  const work = m.playback(layout,[],activity(layout,'slack',.21),999,false);
  const calls:unknown[][]=[];
  const c={
    globalAlpha:1,
    save(){calls.push(['save']);},
    restore(){calls.push(['restore']);},
    beginPath(){ calls.push(['begin']);},
    rect(...a:number[]){calls.push(['rect',...a]);},
    clip(){calls.push(['clip']);},
    drawImage(...a:unknown[]){calls.push(['draw',...a]);},
  } as unknown as CanvasRenderingContext2D;
  const atlas={} as CanvasImageSource;
  const vt={originX:18,originY:24,scale:.75,designW:1376,designH:768};
  paintStudioScreens(c,atlas,work,vt,1400,800);
  const [x,y,w,h]=work[0].screen;
  const actual=[18+x*.75,24+y*.75,w*.75,h*.75];
  assert.deepEqual(calls.filter(a=>a[0]==='rect'),[['rect',...actual]]);
  assert.deepEqual(calls.filter(a=>a[0]==='draw'),[
    ['draw',atlas,work[0].frame*64,STUDIO_SCREEN_FILMS.indexOf('game')*28,64,28,...actual],
  ]);
  assert.ok(calls.findIndex(a=>a[0]==='clip') < calls.findIndex(a=>a[0]==='draw'));
  calls.length=0;
  paintStudioScreens(c,atlas,work,{...vt,originX:-1500},1400,800);
  assert.ok(!calls.some(a=>a[0]==='draw'));
});

test('each work film has a distinctive high-contrast pixel mark for narrow workstation screens',()=>{
 const films=['code','research','writing','media','design','ops','general'] as const;
 const swatches=films.map(f=>studioFilmInk(f));
 assert.equal(new Set(swatches.map(a=>a[1])).size,7);
 const light=(h:string)=>{const s=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return .2126*s[0]+.7152*s[1]+.0722*s[2];};
 for(const [bg,glyph] of swatches)assert.ok((light(glyph)+.05)/(light(bg)+.05)>=4.5,'tiny category icon readable without relying on hue');
});

test('absent parent blocks borrowed assistant film, glow and on-desk easter eggs until return',()=>{
  const s=create(['main']);
  s.workers.a=worker('a','main','working','video');
  const crew=[visual(s.workers.a,'working')];
  const screens=new StudioScreens();
  const layout=StageLayout.fromSnapshot(s,theme);
  screens.sync(s,true);
  const away=new Set(['main']);
  const game=activity(layout,'slack',.4);
  assert.deepEqual(screens.playback(layout,crew,game,500,false,away),[]);
  assert.deepEqual(screens.playback(layout,[],game,500,true,away),[]);
  const films=screens.playback(layout,crew,null,500,false);
  assert.equal(films[0].film,'media');
  screens.lockedSeats(layout,s,new Set(),[],100);
  assert.equal(screens.lockedSeats(layout,s,new Set(),films,65000).size,0);
  assert.equal(screens.lockedSeats(layout,s,new Set(),[],66000).size,0);
});
