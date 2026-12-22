import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {QQ_MUSIC_TTL,QqMusicMirror,parseQqMusic,qqMusicLook,safeQqMusic} from '../shared/qq-music.ts';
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
 assert.equal(qqMusicLook({state:'offline'},'zh-CN',clock,false).title,'未检测到 QQ 音乐');
});
test('QQ capture strips test music from a non-rehearsal surface and rejects extra private payloads',()=>{
 const fake=parseQqMusic(song,clock,source,true);
 const body={scene:{theme:'startup_office'},rehearsal:true,qqMusic:{...fake,token:'SECRET-A',fullLrc:'SECRET-B'}};
 assert.equal(safeCaptureState(body,clock,false).qqMusic?.state,'offline');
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
