import {assert,test} from 'orca/testing';
import {RoomOwnerVoiceService,ownerVoiceEndpoint,readOwnerVoiceCommand,validOwnerVoiceLine,type OwnerVoiceCommand} from './room-owner-voice-service.ts';
import {pullConfirmedOwnerWave} from '../shared/room-owner-voice-controls.ts';
import {OWNER_VOICE_COPY} from '../shared/i18n-owner-voice.ts';
import {OWNER_VOICE_SECRET} from '../shared/local-integration-settings.ts';
import {ROOM_VOICE_MAX_BYTES,ROOM_VOICE_COOLDOWN_MS,OWNER_VOICE_CHUNK} from '../shared/room-owner-voice.ts';
import {LiveLocalAudio} from '../shared/live-audio-player.ts';
import {type OrcaWorkerApi} from 'orca/worker';
const address='http://127.0.0.1:29849/v1/owner-voice';
const config={ownerRoomVoiceEnabled:true,ownerRoomVoiceUrl:address};
const line={kind:'manual',text:OWNER_VOICE_COPY['zh-CN'].line} as const;
const synthKey='test-only-scope-for-local-synthesis-0123456789';
const signal=new AbortController().signal;
function silence(n=48_000){
 const bytes=new Uint8Array(44+n),v=new DataView(bytes.buffer);
 const w=(p:number,s:string)=>bytes.set(new TextEncoder().encode(s),p);
 w(0,'RIFF');v.setUint32(4,bytes.length-8,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n,true);return bytes;
}
function wav(n?:number){return new Response(silence(n),{headers:{'content-type':'audio/wav'}});}
function fakeHost(protection='os-keyring',capability=true){
 const calls:string[]=[];
 const mock={grantedCapabilities:capability?['secrets:own']:[],host:{has:()=>true,call:async(k:string)=>{calls.push(k);return {status:protection};}},
  secrets:{get:async(k:string)=>{calls.push(k);return synthKey;}}};
 return {host:mock as unknown as OrcaWorkerApi,calls};
}
test('the loopback contract only permits literal configured synthesis and bounded exact prompts',()=>{
 assert.equal(ownerVoiceEndpoint(address),address);
 for(const candidate of [undefined,'http://127.0.0.1:29849/v1/owner-voice?token=x','http://127.0.0.1:29849/v1/owner-voice\n',
  'http://localhost:29849/v1/owner-voice','https://127.0.0.1:29849/v1/owner-voice', 'http://127.0.0.1:18767/v1/owner-voice','http://127.0.0.1:29849/tts','http://10.0.1.1:29849/v1/owner-voice'])assert.equal(ownerVoiceEndpoint(candidate),null);
 assert.equal(readOwnerVoiceCommand({op:'prepare',kind:'manual'}),null);
 assert.equal(readOwnerVoiceCommand({op:'prepare',kind:'manual',offAir:true,text:'arbitrary'}),null);
 assert.equal(validOwnerVoiceLine({kind:'manual',text:'Unapproved preview text.'}),null);
 assert.equal(validOwnerVoiceLine({kind:'answer',text:'a'.repeat(50)}),null);
 assert.equal(validOwnerVoiceLine({kind:'answer',text:'看 https://example.invalid'}),null);
 assert.deepEqual(validOwnerVoiceLine(line),line);
});
test('configured synthesis consumes a private confirmation once; only its owner can read sequential bounded chunks',async()=>{
 const host=fakeHost(),seen:unknown[]=[];let tm=1770010200000;
 const instance=new RoomOwnerVoiceService(host.host,async(url,init)=>{seen.push([url,init]);return wav(100000);},()=>tm);
 const allow=()=>true;
 try{
  assert.equal(instance.configured,false);assert.equal(instance.prepare('owner',line,allow).status,'silent');
  instance.configure(config);assert.equal(instance.configured,true);assert.deepEqual(host.calls,[]);
  assert.equal(instance.prepare('owner',line,()=>false).status,'silent');
  const draft=instance.prepare('owner',line,allow);assert.equal(draft.status,'prepared');if(draft.status!=='prepared')return;
  assert.deepEqual(host.calls,[]);
  assert.equal((await instance.commit('other',draft.offer.ticket,signal,allow)).status,'silent');
  const prepared=await instance.commit('owner',draft.offer.ticket,signal,allow);assert.equal(prepared.status,'wave');if(prepared.status!=='wave')return;
  assert.deepEqual(host.calls,['secrets.protection',OWNER_VOICE_SECRET]);
  assert.equal((await instance.commit('owner',draft.offer.ticket,signal,allow)).status,'silent');assert.equal(seen.length,1);
  const [url,req]=seen[0] as [string,RequestInit];assert.equal(url,address);assert.equal(req.method,'POST');assert.equal(req.redirect,'error');
  const headers=req.headers as Record<string,string>;
  assert.equal(headers['X-Local-Token'],synthKey);assert.notEqual(headers['Idempotency-Key'],draft.offer.ticket);
  assert.deepEqual(JSON.parse(String(req.body)),{kind:line.kind,text:line.text,confirmedAtMs:tm});
  assert.doesNotMatch(JSON.stringify(prepared),/test-only|owner-voice|这是/);
  assert.equal(instance.part('other',prepared.handle,0,allow).status,'silent');
  assert.equal(instance.part('owner',prepared.handle,1,allow).status,'silent');
  const p1=instance.part('owner',prepared.handle,0,allow);assert.equal(p1.status,'part');if(p1.status!=='part')return;
  assert.equal(Buffer.from(p1.data,'base64').length,OWNER_VOICE_CHUNK);assert.equal(p1.done,false);
  assert.equal(instance.part('owner',prepared.handle,0,allow).status,'silent');
  const p2=instance.part('owner',prepared.handle,OWNER_VOICE_CHUNK,allow);assert.equal(p2.status,'part');
  const p3=instance.part('owner',prepared.handle,OWNER_VOICE_CHUNK*2,allow);assert.equal(p3.status,'part');if(p3.status!=='part')return;
  assert.equal(p3.done,true);assert.equal(instance.part('owner',prepared.handle,0,allow).status,'silent');
  assert.equal(instance.prepare('owner',line,allow).status,'silent');tm+=ROOM_VOICE_COOLDOWN_MS;
  assert.equal(instance.prepare('owner',line,allow).status,'prepared');
 }finally{instance.dispose();}
});
test('missing OS-backed secret, unavailability, malicious responses, cancellation and mode loss always stay silent',async()=>{
 for(const [label,response] of Object.entries({busy:()=>new Response(null,{status:429}),html:()=>new Response('<html/>',{headers:{'content-type':'text/html'}}),
    over:()=>wav(ROOM_VOICE_MAX_BYTES),redirect:()=>Response.redirect('https://example.invalid'),
    mismatch:()=>new Response(silence(),{headers:{'content-type':'audio/wav','content-length':'45'}})})){
  const host=fakeHost(),instance=new RoomOwnerVoiceService(host.host,async()=>response());
  try{
   instance.configure(config);const p=instance.prepare('owner',line,()=>true);assert.equal(p.status,'prepared');
   if(p.status==='prepared')assert.equal((await instance.commit('owner',p.offer.ticket,signal,()=>true)).status,'silent',label);
  }finally{instance.dispose();}
 }
 for(const host of [fakeHost('plaintext'),fakeHost('os-keyring',false)]){
  const instance=new RoomOwnerVoiceService(host.host,async()=>{throw Error('must never transport');});
  try{instance.configure(config);const p=instance.prepare('owner',line,()=>true);
   if(p.status==='prepared')assert.equal((await instance.commit('owner',p.offer.ticket,signal,()=>true)).status,'silent');
   assert.equal(host.calls.includes(OWNER_VOICE_SECRET),false);
  }finally{instance.dispose();}
 }
 const h=fakeHost();let release:(r:Response)=>void=()=>{};
 const instance=new RoomOwnerVoiceService(h.host,()=>new Promise(resolve=>{release=resolve;}));
 try{
  instance.configure(config);const p=instance.prepare('owner',line,()=>true);assert.equal(p.status,'prepared');if(p.status!=='prepared')return;
  const first=instance.commit('owner',p.offer.ticket,signal,()=>true);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(instance.prepare('owner',line,()=>true).status,'silent');
  instance.configure(null);release(wav());assert.equal((await first).status,'silent');
 }finally{instance.dispose();}
});
test('private frame reassembles true bounded PCM on a matching confirmed line, no real audio',async()=>{
 const src=silence(120000),calls:OwnerVoiceCommand[]=[];
 const {owner}= {owner:'synthetic'};
 const {host}=fakeHost();const svc=new RoomOwnerVoiceService(host,async()=>new Response(src,{headers:{'content-type':'audio/wav'}}));
 const allowed=()=>true;
 try{
  svc.configure(config);
  const wave=await pullConfirmedOwnerWave(async(cmd)=>{
   calls.push(cmd);
   if(cmd.op==='prepare')return svc.prepare(owner,line,allowed);
   if(cmd.op==='commit')return svc.commit(owner,cmd.ticket,signal,allowed);
   if(cmd.op==='part')return svc.part(owner,cmd.handle,cmd.offset,allowed);
   return {status:'silent'};
  },{op:'prepare',kind:'manual',offAir:true},line,signal,allowed);
  assert.deepEqual(wave,src);assert.deepEqual(calls.map(c=>c.op),['prepare','commit','part','part','part']);
  let played=0,revoke=0;const events=new Map<string,()=>void>();
  const audio=new LiveLocalAudio(async()=>null,{create:()=> 'blob:synth-no-audio',revoke:()=>{revoke++;},hidden:()=>false,
   audio:()=>({src:'',play:async()=>{played++;events.get('ended')?.();},pause:()=>{},removeAttribute:()=>{},load:()=>{},
    addEventListener:(name,f)=>{events.set(name,f as ()=>void);},removeEventListener:name=>{events.delete(name);}})});
  assert.equal(await audio.playWave(wave!,signal),true);assert.equal(played,1);assert.equal(revoke,1);
 }finally{svc.dispose();}
});
