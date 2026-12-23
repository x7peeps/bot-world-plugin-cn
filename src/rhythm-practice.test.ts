import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RHYTHM_LEVELS,RhythmRound,starsFor} from '../shared/rhythm-engine.ts';
import {RhythmHistory,RHYTHM_STORAGE_KEY,loadRhythmData,sortRhythmProfiles} from '../shared/rhythm-history.ts';

function memory() {
  const m=new Map<string,string>();
  return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},values:m};
}
const play=(n:number)=>{
  const round=new RhythmRound(RHYTHM_LEVELS[n],0);
  for(const cue of RHYTHM_LEVELS[n].cues){round.press(cue.start,'test');round.release(cue.end,'test');}
  round.advance(RHYTHM_LEVELS[n].duration);
  return round;
};
test('five independently playable fixed beat charts progress from 36 to 144 seconds and stay comfortable',()=>{
  assert.deepEqual(RHYTHM_LEVELS.map(x=>x.duration),[36000,60000,75000,144000,90000]);
  for(const level of RHYTHM_LEVELS){
    assert.ok(level.cues.length>5);assert.ok(level.cues.some(c=>c.flow));
    for(const [i,c] of level.cues.entries()){
      assert.ok(c.end-c.start<=5400);
      assert.ok(c.end<level.duration);
      if(i)assert.ok(c.start-level.cues[i-1].end>250);
    }
    const result=play(RHYTHM_LEVELS.indexOf(level)).result!;
    assert.equal(result.hits,level.cues.length);assert.equal(result.stars,3);assert.equal(result.crown,true);
  }
  assert.equal(starsFor(0,10),0);assert.equal(starsFor(5,10),1);assert.equal(starsFor(8,10),2);assert.equal(starsFor(10,10),3);
});
test('timing and hold length are enforced; wrong or duplicate source cannot auto-hold more notes',()=>{
  const r=new RhythmRound(RHYTHM_LEVELS[0],0),[a,b]=RHYTHM_LEVELS[0].cues;
  assert.equal(r.press(a.start,'touch'),true);
  assert.equal(r.press(a.start+50,'space'),false);
  assert.equal(r.release(a.start+100,'space'),false);
  assert.equal(r.release(a.start+100,'touch'),false);
  assert.equal(r.view(a.start+100).misses,1);
  assert.equal(r.press(b.start,'space'),true);
  assert.equal(r.release(b.end,'space'),true);
  assert.equal(r.view(b.end).combo,1);
  r.advance(RHYTHM_LEVELS[0].duration);
  assert.equal(r.result?.hits,1);assert.equal(r.result?.effectiveMs,36000);
});
test('pause cancels a held contact, excludes hidden time, needs explicit resume and never rewards stale releases',()=>{
  const a=RHYTHM_LEVELS[0].cues[0],r=new RhythmRound(RHYTHM_LEVELS[0],0);
  r.press(a.start,'space');r.pause(a.start+500);
  r.advance(90_000);assert.equal(r.view(90_000).elapsed,a.start+500);
  assert.equal(r.view(90_000).phase,'paused');assert.equal(r.release(90_000,'space'),false);
  assert.equal(r.resume(90_000),true);assert.equal(r.resume(90_001),false);
  r.advance(90_000+(36000-a.start-500));
  assert.equal(r.result?.effectiveMs,0);assert.equal(r.result?.hits,0);
});
test('automated practice is deterministic, cannot act while paused and has a distinct leaderboard',()=>{
  const level=RHYTHM_LEVELS[2],r=new RhythmRound(level,0,true);
  r.advance(5000);r.pause(5000);r.advance(290000);
  assert.equal(r.view(290000).elapsed,5000);
  r.resume(290000);r.advance(290000+level.duration-5000);
  assert.equal(r.result?.automated,true);assert.ok(r.result!.hits>0);
  const disk=memory(),h=new RhythmHistory(disk);const bot=h.add('测试 Bot','bot')!;
  assert.equal(h.record('me','round-a',r.result!),false);
  assert.equal(h.record(bot,'round-a',r.result!),true);
  assert.equal(sortRhythmProfiles(h.data,'practice','human').length,1);
  assert.equal(sortRhythmProfiles(h.data,'practice','bot')[0].id,bot);
});
test('local profiles support CRUD without losing others; final results count and unlock only once',()=>{
  const disk=memory();const h=new RhythmHistory(disk);
  const m=h.add('第二个练习者','human')!;
  assert.ok(m);assert.equal(h.rename(m,'新昵称'),true);
  assert.equal(h.record(m,'round-a',play(0).result!),true);
  assert.equal(h.record(m,'round-a',play(0).result!),false);
  const reboot=new RhythmHistory(disk);assert.equal(reboot.highestUnlocked(m),1);
  assert.equal(reboot.profile(m)?.rounds,1);assert.equal(reboot.profile(m)?.practiceMs,36000);
  assert.equal(reboot.remove(m),true);assert.ok(reboot.profile('me'));
  assert.equal(reboot.remove('me'),false);
});
test('malformed or private-shaped history is never persisted over, quota failures keep in-session results',()=>{
  const disk=memory();
  disk.setItem(RHYTHM_STORAGE_KEY,'{"v":1,"private":"/tmp/token"}');
  assert.equal(loadRhythmData(disk.getItem(RHYTHM_STORAGE_KEY)).status,'invalid');
  const h=new RhythmHistory(disk);assert.equal(h.persistence,'damaged');
  assert.equal(h.add('guest@example.com','human'),null);
  assert.equal(h.add('https://domain/test','human'),null);
  assert.equal(h.add('名字\u202E覆盖','human'),null);
  h.record('me','round-a',play(0).result!);
  assert.equal(h.profile('me')?.rounds,1);
  assert.equal(disk.getItem(RHYTHM_STORAGE_KEY),'{"v":1,"private":"/tmp/token"}');
  const failing=new RhythmHistory({getItem:()=>null,setItem:()=>{throw Error('quota');}});
  assert.equal(failing.record('me','r-safe',play(0).result!),true);
  assert.equal(failing.persistence,'volatile');assert.equal(failing.profile('me')?.rounds,1);
});
test('main owner entries only; does not contribute any change to the public capture player',()=>{
  const repo=process.env.ORCA_PLUGIN_TEST_ROOT??process.cwd();
  for(const path of ['editor/main.ts','panel/main.ts']){
    const text=readFileSync(repo+'/'+path,'utf8');assert.match(text,/RhythmPractice/);assert.match(text,/onOpenRhythm/);
  }
  for(const path of ['live-output/capture-entry.ts','live-output/index.html','live-scene/index.html']){
    assert.doesNotMatch(readFileSync(repo+'/'+path,'utf8'),/rhythm-practice|RhythmHistory|RhythmPractice|RHYTHM_STORAGE_KEY/i);
  }
});
test('two operator panes refresh from the same local store before writes, preserving the other history',()=>{
 const disk=memory(),a=new RhythmHistory(disk),b=new RhythmHistory(disk);
 const other=a.add('演示档案','human')!;assert.ok(other);
 assert.equal(b.record('me','secondary-a',play(0).result!),true);
 assert.equal(a.record(other,'secondary-b',play(0).result!),true);
 const after=new RhythmHistory(disk);
 assert.equal(after.profile('me')?.practiceMs,36_000);assert.equal(after.profile(other)?.practiceMs,36_000);
 assert.equal(sortRhythmProfiles(after.data,'practice','human')[0].id,'me');
 assert.equal(after.add('12345678901','human'),null);
});
test('fresh human profiles cannot record locked stages; counts and best score survive through an actual second level',()=>{
 const disk=memory(),h=new RhythmHistory(disk);
 assert.equal(h.record('me','r-second',play(1).result!),false);
 assert.equal(h.record('me','r-first',play(0).result!),true);
 assert.equal(h.record('me','r-second',play(1).result!),true);
 const p=new RhythmHistory(disk).profile('me')!;
 assert.equal(p.practiceMs,96_000);assert.equal(p.rounds,2);assert.equal(p.topLevel,2);assert.ok(p.bestScore>0);
 assert.equal(h.record('me','r-fake',{...play(1).result!,score:Infinity}),false);
});
test('cancelling pointer capture never grants a flow, and elapsed game time is monotonic',()=>{
 const level=RHYTHM_LEVELS[0],r=new RhythmRound(level,250);
 const cue=level.cues[3];
 assert.equal(r.press(cue.start+250,'touch'),true);
 assert.ok(r.view(cue.start+500).flow>0);
 r.cancel('touch');assert.equal(r.view(cue.start+500).flow,0);
 assert.equal(r.release(cue.end+250,'touch'),false);
 const later=r.view(cue.end+250).elapsed;
 assert.equal(r.view(cue.end+150).elapsed,later);
});
