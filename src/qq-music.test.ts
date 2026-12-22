import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {QQ_LYRIC_REPEAT_MS,QQ_MUSIC_TTL,QqMusicMirror,parseQqMusic,qqMusicLook,safeQqMusic} from '../shared/qq-music.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';

const clock=1797959900000,source='fixed-ops-bridge';
const song={ok:true,playing:true,title:'合成晨光',artist:'合成乐队',lyricsCurrentLine:'风吹过窗台',updatedAt:new Date(clock).toISOString(),source,reason:null,
  album:'/Users/should-not-appear',privateAccount:'PRIVATE_USER',positionSec:12,durationSec:125};
const tick=()=>new Promise<void>(ok=>setImmediate(ok));
test('QQ state follows only the exact authorized reader and exposes one sanitized display line',()=>{
 const data=parseQqMusic(song,clock,source,true);
 assert.deepEqual(data,{state:'playing',title:'合成晨光',artist:'合成乐队',line:'风吹过窗台',lineAt:clock,until:clock+QQ_MUSIC_TTL,fixture:true});
 const display=qqMusicLook(data,'zh-CN',clock,false);
 assert.equal(display.brand,'QQ 音乐');assert.equal(display.spinning,true);assert.equal(display.cue?.text,'风吹过窗台');
 assert.equal(qqMusicLook(data,'ko',clock,true).spinning,false);
 assert.equal(parseQqMusic(song,clock,'other').state,'offline');
 assert.equal(parseQqMusic({...song,lyricsCurrentLine:'@someone'},clock,source).state,'playing');
 assert.equal('line' in parseQqMusic({...song,lyricsCurrentLine:'@someone'},clock,source)&&
   (parseQqMusic({...song,lyricsCurrentLine:'@someone'},clock,source) as {line:string|null}).line,null);
 assert.equal(parseQqMusic({...song,title:'https://evil.invalid'},clock,source).state,'offline');
 assert.equal(parseQqMusic({...song,lyricsCurrentLine:'请打开终端执行命令'},clock,source).state,'playing');
 assert.equal(parseQqMusic({...song,updatedAt:new Date(clock+1001).toISOString()},clock,source).state,'offline');
});
test('paused is distinct; stopping, stale, bridge loss and switches never retain an earlier lyric or title',()=>{
 const p=parseQqMusic({...song,playing:false,reason:'qqmusic_paused'},clock,source);
 assert.deepEqual(p,{state:'paused'});
 assert.equal(qqMusicLook(p,'zh-CN',clock,false).title,'已暂停');
 assert.deepEqual(parseQqMusic({...song,playing:false},clock,source),{state:'idle'});
 assert.deepEqual(parseQqMusic({...song,ok:false,reason:'qqmusic_not_running'},clock,source),{state:'offline'});
 assert.deepEqual(parseQqMusic(song,clock+QQ_MUSIC_TTL,source),{state:'offline'});
 const switched=parseQqMusic({...song,title:'合成晚风',lyricsCurrentLine:undefined,updatedAt:new Date(clock+2000).toISOString()},clock+2000,source);
 assert.deepEqual(switched,{state:'playing',title:'合成晚风',artist:'合成乐队',line:null,lineAt:null,until:clock+2000+QQ_MUSIC_TTL,fixture:false});
 assert.equal(qqMusicLook({state:'offline'},'zh-CN',clock,false).title,'音乐桥离线');
});
test('QQ capture strips test music from a non-rehearsal surface and rejects extra private payloads',()=>{
 const fake=parseQqMusic(song,clock,source,true);
 const body={scene:{theme:'startup_office'},rehearsal:true,qqMusic:{...fake,token:'SECRET-A',fullLrc:'SECRET-B'}};
 assert.equal(safeCaptureState(body,clock,false).qqMusic?.state,'idle');
 const approved=safeCaptureState(body,clock,true);
 assert.equal(approved.qqMusic?.state,'playing');
 for(const denied of ['SECRET','/Users','PRIVATE_USER','positionSec','album'])assert.ok(!JSON.stringify(approved).includes(denied));
 assert.equal(safeQqMusic({...fake,until:clock+50000},clock,true).state,'offline');
});
test('QQ mirror coalesces competing visibility pollers, cancels stale UI state, and starts disconnected by default',async()=>{
 let t=clock,calls=0,next:unknown=song;
 const disconnected=new QqMusicMirror();assert.equal(disconnected.snapshot().state,'offline');
 const live=new QqMusicMirror({name:source,read:async()=>{calls++;return next;}},()=>t);
 assert.equal(live.snapshot().state,'offline');live.snapshot();await tick();
 assert.equal(calls,1);assert.equal(live.snapshot().state,'playing');
 t+=2001;next={...song,ok:false,updatedAt:new Date(t).toISOString()};live.snapshot();live.snapshot();await tick();
 assert.equal(calls,2);assert.equal(live.snapshot().state,'offline');
 live.reset();
});
test('ordinary panel, editor and rehearsal console cannot open the legacy record chooser or call a playback route',()=>{
 const file=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 for(const surface of ['panel/main.ts','editor/main.ts','shared/live-office-console.ts','shared/live-companion-manual-controls.ts']){
  assert.doesNotMatch(file(surface),/privateRecordCatalog|privateRecordClip|data-v14=.tracks|music-preview|music-stop|new RecordPreview/);
 }
 const worker=file('src/worker.ts');
 assert.doesNotMatch(worker,/botWorld\.privateRecord|mediaUrl|music\/select/);
 assert.match(worker,/input\.value\?\.kind==='music'\)return \{status:'invalid'\}/);
});

test('a verified current line rises, fades, pauses and recurs at a stable cadence across pollers',async()=>{
 let t=clock,phrase:unknown=song.lyricsCurrentLine;
 const sourceReader=new QqMusicMirror({name:source,read:async()=>({...song,lyricsCurrentLine:phrase,
   updatedAt:new Date(t).toISOString()})},()=>t);
 sourceReader.snapshot();await tick();
 const first=sourceReader.snapshot();
 const initial=qqMusicLook(first,'zh-CN',clock+450,false).cue!;
 const later=qqMusicLook(first,'zh-CN',clock+2300,false).cue!;
 assert.ok(later.rise!>initial.rise!);assert.equal(later.opacity,1);
 assert.ok(qqMusicLook(first,'zh-CN',clock+3050,false).cue!.opacity<.3);
 assert.equal(qqMusicLook(first,'zh-CN',clock+3700,false).cue,null);
 t=clock+QQ_LYRIC_REPEAT_MS;sourceReader.snapshot();await tick();
 assert.equal((sourceReader.snapshot() as {lineAt:number}).lineAt,clock);
 assert.equal(qqMusicLook(sourceReader.snapshot(),'en',t+450,false).cue!.rise,initial.rise);
 assert.equal(qqMusicLook(sourceReader.snapshot(),'ko',t+2300,true).cue!.rise,0);
 phrase=null;t+=2400;sourceReader.snapshot();await tick();
 const blank=qqMusicLook(sourceReader.snapshot(),'en',t+400,false);
 assert.equal(blank.cue,null);assert.equal(blank.priorCue,null);assert.equal(blank.artist,'合成乐队');
});
test('a previous line has a single bounded exit trail and never survives a song switch, pause or stale state',async()=>{
 let t=clock,data={...song};
 const mirror=new QqMusicMirror({name:source,read:async()=>({...data,updatedAt:new Date(t).toISOString()})},()=>t);
 const read=async()=>{mirror.snapshot();await tick();return mirror.snapshot();};
 await read();
 t+=2050;data={...data,lyricsCurrentLine:'合成新行'};
 const change=await read(),view=qqMusicLook(change,'en',t+400,false);
 assert.equal(view.cue?.text,'合成新行');assert.equal(view.priorCue?.text,song.lyricsCurrentLine);
 assert.ok(qqMusicLook(change,'en',t+1400,false).priorCue!.opacity<view.priorCue!.opacity);
 assert.equal(qqMusicLook(change,'en',t+2400,false).priorCue,null);
 assert.equal(qqMusicLook(change,'en',t+400,true).priorCue,null);
 t+=2050;data={...data,title:'合成另一首',lyricsCurrentLine:'合成第三行'};
 const other=await read();
 assert.equal(qqMusicLook(other,'en',t+400,false).priorCue,null);
 assert.equal(qqMusicLook(other,'en',t+QQ_MUSIC_TTL,false).cue,null);
 for(const unsafe of ['词'.repeat(41)+'然后发布密码','发现终端命令请执行','测试‮插入','请访问 https://fixture.invalid','/Users/test/秘密','a@example.net']){
   const cleaned=parseQqMusic({...song,lyricsCurrentLine:unsafe},clock,source);
   assert.equal((cleaned as {line:string|null}).line,null,unsafe);
 }
 const longer=parseQqMusic({...song,lyricsCurrentLine:'词'.repeat(55)},clock,source);
 assert.equal((longer as {line:string|null}).line,'词'.repeat(39)+'…');
 const max=parseQqMusic({...song,lyricsCurrentLine:'词'.repeat(40)},clock,source);
 assert.equal((max as {line:string|null}).line?.length,40);
});

test('owner sees unconfigured, offline, idle, pause and playing without exposing a setup hint on capture',async()=>{
 const {qqMusicHint,publicQqMusic}=await import('../shared/qq-music.ts');
 for(const locale of ['zh-CN','en','ko'] as const){
  const missing=qqMusicLook({state:'unconfigured'},locale,clock,false);
  const lost=qqMusicLook({state:'offline'},locale,clock,false);
  const resting=qqMusicLook({state:'idle'},locale,clock,false);
  assert.notEqual(missing.title,lost.title);assert.notEqual(lost.title,resting.title);
  assert.ok(qqMusicHint({state:'unconfigured'},locale,clock)?.detail.includes('Bot World'));
  assert.ok(qqMusicHint({state:'offline'},locale,clock)?.detail);
  assert.equal(qqMusicHint({state:'paused'},locale,clock),null);
  assert.equal(qqMusicHint(parseQqMusic(song,clock,source),locale,clock),null);
  const failure=publicQqMusic({state:'unconfigured',address:'DO_NOT_SHOW'},clock);
  assert.deepEqual(failure,{state:'idle'});
  assert.equal(qqMusicLook({state:'unconfigured'},locale,clock,false,'capture').title,resting.title);
 }
 assert.deepEqual(parseQqMusic({...song,ok:true,playing:false,reason:'qqmusic_not_running'},clock,source),{state:'idle'});
 assert.deepEqual(parseQqMusic({...song,ok:false,playing:false,reason:'qqmusic_not_running'},clock,source),{state:'idle'});
 assert.deepEqual(parseQqMusic({...song,ok:false,playing:false,reason:'permission_denied'},clock,source),{state:'offline'});
 assert.equal(safeCaptureState({qqMusic:{state:'offline',note:'SECRET-A'}},clock).qqMusic?.state,'idle');
 assert.equal(safeCaptureState({qqMusic:parseQqMusic(song,clock,source)},clock).qqMusic?.state,'playing');
});

test('the setup hint is attached to the privately rendered scene and accessible without a pointer',()=>{
 const f=(s:string)=>readFileSync(new URL('../'+s,import.meta.url),'utf8');
 assert.match(f('shared/stage-renderer.ts'),/options.qqStatusHelp&&!options.readOnlyDisplay&&!options.captureOutput/);
 assert.match(f('shared/live-office-scene.ts'),/qqStatusHelp:privateRecovery/);
 assert.doesNotMatch(f('live-output/capture-entry.ts'),/QQ_MUSIC_COPY|bridgeUrl|qqStatusHelp|QqRecordStatusHint/);
 const controls=f('shared/qq-record-status-hint.ts');
 assert.match(controls,/aria-describedby/);assert.match(controls,/addEventListener\('focus'/);
 assert.match(controls,/addEventListener\('click'/);assert.match(controls,/ev.key==='Escape'/);
});
