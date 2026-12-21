import { assert, test } from 'orca/testing';
import type { OfficeBreakVisual, OfficeBreakKind } from '../shared/office-breaks.ts';
import { DEFAULT_CUE_COOLDOWNS_MS, SoundscapeEngine, type AudioContextLike, type StudioFacilityCue } from '../shared/soundscape.ts';
import { StudioFacilitySounds, type StudioSoundFrame } from '../shared/studio-soundscape.ts';

function action(kind: OfficeBreakKind, time=.1, botId='bot-a'): OfficeBreakVisual {
  return { kind,time,botId,phase:'action',position:[70,70],heading:'Left',progress:time/5 };
}
const live: StudioSoundFrame = {theme:'startup_office',live:true,reducedMotion:false,userFoot:[70,60]};

test('facility cues wait for an action, live foreground, nearby listener, and never repeat or defer', ()=>{
  let now=0;
  const played: StudioFacilityCue[]=[];
  const cues=new StudioFacilitySounds({playCue(cue){played.push(cue as StudioFacilityCue);return true;}},()=>now);
  const tick=(args:Partial<StudioSoundFrame>)=>cues.step({...live,...args});
  assert.equal(tick({bot:{...action('tea'),phase:'outbound'}}),null);
  assert.equal(tick({bot:action('tea'),userFoot:[300,100]}),null);
  assert.equal(tick({bot:action('tea',.2)}),null,'listener walks into range after action begins');
  assert.equal(tick({bot:action('sofa')}),'studio_sofa');
  now=3000;
  assert.equal(tick({bot:action('sofa',.4)}),null,'one cue per action, even after global cooldown');
  assert.equal(tick({bot:action('cycle'),live:false}),null);
  assert.equal(tick({bot:action('cycle',.25)}),null,'resuming does not make this sound play later');
  assert.equal(tick({bot:action('arcade'),reducedMotion:true}),null);
  assert.equal(tick({bot:action('arcade',.3)}),null);
  assert.equal(tick({owner:action('tea',.1,'owner'),theme:'cozy_cafe'}),null);
  assert.equal(tick({owner:action('tea',.8,'owner')}),null);
  assert.deepEqual(played,['studio_sofa']);
});

test('owner arrival beats duplicate pair cues, desk-only events are silent, and global cooldown drops overlaps',()=>{
  let now=0;
  const s=new StudioFacilitySounds({playCue:()=>true},()=>now);
  const step=(owner?:OfficeBreakVisual,bot?:OfficeBreakVisual)=>s.step({...live,owner,bot});
  assert.equal(step(action('tea',.1,'owner'),action('arcade')),'studio_coffee');
  assert.equal(step(undefined,action('cycle')),null);
  now=2700;
  assert.equal(step(undefined,action('cycle',.3)),null);
  assert.equal(step(undefined,action('slack')),null);
  assert.equal(step(undefined,action('nap')),null);
  assert.equal(step(undefined,action('books')),'studio_page');
  now=6000;
  assert.equal(step(action('stretch',.02,'owner')),'studio_stretch');
});

test('real soundscape engine starts muted, gates hand gesture and suspension, enforces cooldown and kills active nodes on block',()=>{
  let now=0, created=0, stopped=0, closed=0;
  let state='suspended';
  const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node={connect(d:unknown){return d as any;},disconnect(){}};
  const voice=()=>({...node,start(){created++;},stop(){stopped++;},onended:null});
  const ctx:AudioContextLike={
    destination:node,currentTime:2,sampleRate:22050,get state(){return state;},
    createGain:()=>({...node,gain:param}),
    createOscillator:()=>({...voice(),type:'',frequency:param}),
    createBufferSource:()=>({...voice(),buffer:null,loop:false}),
    createBiquadFilter:()=>({...node,type:'',frequency:param}),
    createBuffer:(_c,len)=>({getChannelData:()=>new Float32Array(len)}),
    resume(){state='running';},close(){closed++;},
  };
  const engine=new SoundscapeEngine({nowMs:()=>now,createAudioContext:()=>ctx});
  assert.equal(engine.getMode(),'off');
  engine.setMode('chimes');
  assert.equal(engine.playCue('studio_coffee'),false);
  assert.equal(created,0);
  assert.equal(engine.unlockFromUserGesture(),true);
  state='suspended';
  assert.equal(engine.playCue('studio_coffee'),false,'interrupted context never queues a later facility sound');
  assert.equal(engine.unlockFromUserGesture(),true);
  assert.equal(engine.playCue('studio_coffee'),true);
  assert.equal(created,3);
  assert.equal(engine.playCue('studio_coffee'),false);
  const before=stopped;
  engine.setPlaybackBlocked(true);
  assert.equal(stopped-before,3,'blur/replay stops all in-flight voices, including future layers');
  now+=DEFAULT_CUE_COOLDOWNS_MS.studio_coffee;
  assert.equal(engine.playCue('studio_coffee'),false);
  engine.setPlaybackBlocked(false);
  assert.equal(created,3,'unblocking never replays a discarded office effect');
  assert.equal(engine.playCue('studio_coffee'),true);
  engine.setMode('off');
  assert.equal(closed,1);
  assert.equal(engine.playCue('studio_arcade'),false);
});
