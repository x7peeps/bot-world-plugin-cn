import {test,assert} from 'orca/testing';
import {LocalMusicDucking} from '../shared/live-music-duck.ts';

test('only the attached local music channel ducks by at least 18 dB and restores after 400 ms without changing mute',()=>{
 const timers:{fn:()=>void;ms:number}[]=[];
 const m=new LocalMusicDucking((fn,ms)=>{const job={fn,ms};timers.push(job);return ()=>{const at=timers.indexOf(job);if(at>=0)timers.splice(at,1);};});
 const audio={volume:.72,muted:true,paused:false},other={volume:.88,muted:false,paused:false},session={};
 assert.equal(m.attach(session,audio),true);
 const draw=m.duck(session);
 assert.ok(audio.volume<=.72*.126);
 assert.equal(audio.muted,true);assert.equal(other.volume,.88);
 draw();
 assert.equal(timers[0].ms,400);
 timers[0].fn();
 assert.equal(audio.volume,.72);
 assert.equal(audio.muted,true);
});
test('an ended or changed session never restores stale volume, and an owner volume change wins',()=>{
 const timers:(()=>void)[]=[];
 const mix=new LocalMusicDucking(fn=>{timers.push(fn);return ()=>{};});
 const a={volume:.7,muted:false,paused:false},b={volume:.5,muted:true,paused:false};
 const old={},replacement={};
 mix.attach(old,a);const release=mix.duck(old);release();
 mix.detach(old);mix.attach(replacement,b);
 for(const t of timers)t();
 assert.equal(b.volume,.5);assert.equal(b.muted,true);
 const restore=mix.duck(replacement);b.volume=.27;restore();for(const t of timers)t();
 assert.equal(b.volume,.27);
});
