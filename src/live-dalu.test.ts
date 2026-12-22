import {assert,test} from 'orca/testing';
import {DaluSpeech,isDaluWav,type LocalFetch} from './live-dalu.ts';
import {REPLY_LINES} from '../shared/live-office-model.ts';

function wav(){
  const b=new Uint8Array(284);const d=new DataView(b.buffer),a=new TextEncoder();
  b.set(a.encode('RIFF'),0);d.setUint32(4,276,true);b.set(a.encode('WAVEfmt '),8);
  d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,24000,true);
  d.setUint32(28,48000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);b.set(a.encode('data'),36);d.setUint32(40,240,true);
  return b;
}
const health=()=>new Response(JSON.stringify({status:'ok',voice:'dalu',model:'qwen3-tts-1.7b-8bit-mlx'}),{headers:{'content-type':'application/json'}});
const voice=()=>new Response(wav(),{headers:{'content-type':'audio/wav'}});
const signal=()=>new AbortController().signal;
const template={locale:'zh-CN',kind:'thanks'} as const;

test('Dalu uses only fixed loopback and static acknowledged template, WAV PCM 24kHz and ephemeral memoization',async()=>{
  for(const values of Object.values(REPLY_LINES))for(const text of Object.values(values))assert.ok(text.length<=40);
  const trace:unknown[]=[];
  const mock:LocalFetch=async(url,init)=>{trace.push([url,init.method,init.redirect,init.body]);return init.method==='GET'?health():voice();};
  const dalu=new DaluSpeech(mock);
  const first=await dalu.speakApproved(template,signal());assert.ok(first&&isDaluWav(first));
  assert.deepEqual(trace,[
    ['http://127.0.0.1:8771/health','GET','error',undefined],
    ['http://127.0.0.1:8771/tts','POST','error',JSON.stringify({text:REPLY_LINES['zh-CN'].thanks})],
  ]);
  assert.deepEqual(await dalu.speakApproved(template,signal()),first);
  assert.equal(trace.length,2);
  dalu.clearSession();
  assert.ok(await dalu.speakApproved(template,signal()));
  assert.equal(trace.length,4);
  assert.equal(await dalu.speakApproved({locale:'zh-CN',kind:'please read me'} as never,signal()),null);
  assert.equal(trace.length,4);
  const invalid=wav();new DataView(invalid.buffer).setUint16(22,2,true);
  assert.equal(isDaluWav(invalid),false);
});

test('Dalu health fails closed and an ambiguous 504 does not overlap or retry',async()=>{
  let healthHits=0,posts=0;
  const d=new DaluSpeech(async(_url,init)=>{
    if(init.method==='GET'){healthHits++;return healthHits===1?new Response('offline',{status:503}):health();}
    posts++;return new Response('timed out',{status:504});
  },()=>0,async()=>{throw Error('must not retry unknown service state');});
  assert.equal(await d.speakApproved(template,signal()),null);assert.equal(posts,0);
  assert.equal(await d.speakApproved(template,signal()),null);assert.equal(posts,1);
  assert.equal(await d.speakApproved(template,signal()),null);assert.equal(healthHits,2);
});

test('a confirmed refusal retries once only, and a pending Dalu call blocks other syntheses',async()=>{
  let attempts=0,delay=0;
  let resolveRequest:((r:Response)=>void)|null=null;
  const d=new DaluSpeech(async (_url,init)=>{
    if(init.method==='GET')return health();
    attempts++;
    if(attempts===1)throw new Error('refused',{cause:{code:'ECONNREFUSED'}});
    return new Promise(resolve=>{resolveRequest=resolve;});
  },Date.now,async(ms)=>{delay=ms;return true;});
  const pending=d.speakApproved(template,signal());
  for(let n=0;n<40&&!resolveRequest;n++)await Promise.resolve();
  assert.equal(delay,4000);assert.equal(attempts,2);
  assert.equal(await d.speakApproved({...template,kind:'office'},signal()),null);
  assert.equal(attempts,2);
  (resolveRequest as ((r:Response)=>void)|null)?.(voice());
  assert.ok(await pending);
});

test('playback accepts only approved local WAV, and revokes it when the owner closes or audio fails',async()=>{
  const {LiveLocalAudio,matchApprovedVoice}=await import('../shared/live-audio-player.ts');
  const trace:string[]=[];
  const track=new class extends EventTarget {
    src='';
    async play(){trace.push('play');}
    pause(){trace.push('pause');}
    removeAttribute(){this.src='';}
    load(){trace.push('load');}
  };
  const player=new LiveLocalAudio(async t=>{
    assert.deepEqual(t,template);trace.push('read fixture');return wav();
  },{
    create(blob){assert.equal(blob.type,'audio/wav');trace.push('local URL');return 'blob:fixture';},
    revoke(url){assert.equal(url,'blob:fixture');trace.push('revoked');},audio:()=>track,hidden:()=>false,
  });
  assert.equal(matchApprovedVoice('untrusted bullet text'),null);
  assert.equal(await player.playApproved('read private text',signal()),false);
  assert.deepEqual(trace,[]);
  const c=new AbortController(),first=player.playApproved(REPLY_LINES['zh-CN'].thanks,c.signal);
  await Promise.resolve();assert.equal(track.src,'blob:fixture');
  assert.equal(await player.playApproved(REPLY_LINES['zh-CN'].thanks,signal()),false);
  c.abort();
  assert.equal(await first,false);
  assert.deepEqual(trace,['read fixture','local URL','play','pause','load','revoked']);
});

test('the speech adapter rejects requests smuggling arbitrary reply text in a template token',async()=>{
  let calls=0;
  const speech=new DaluSpeech(async()=>{calls++;return new Response(null,{status:400});});
  const smuggled={locale:'zh-CN',kind:'feedback',text:'字'.repeat(50)} as const;
  assert.equal(await speech.speakApproved(smuggled,signal()),null);
  assert.equal(calls,0);
});
