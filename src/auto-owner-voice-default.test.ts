import {assert,test} from 'orca/testing';
import type {OrcaWorkerApi} from 'orca/worker';
import {AUTO_OWNER_VOICE_DEFAULT_KEY,DefaultOwnerVoiceConsent} from './auto-owner-voice-default.ts';
import {LocalReactionChannel,REACTION_POLL_MS} from './local-reaction-channel.ts';

const settings={ownerRoomAutoVoiceEnabled:true,ownerRoomAutoVoiceUrl:'http://127.0.0.1:29849/v2/owner-voice',localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:29847/danmu'};
const initial=1770000800000;
const tick=()=>new Promise<void>(r=>setImmediate(r));
function backing(){let data:unknown=null;return {store:{get:async(k:string)=>{assert.equal(k,AUTO_OWNER_VOICE_DEFAULT_KEY);return structuredClone(data);},set:async(k:string,v:unknown)=>{assert.equal(k,AUTO_OWNER_VOICE_DEFAULT_KEY);data=structuredClone(v);}} as Pick<OrcaWorkerApi['storage'],'get'|'set'>,data:()=>data};}

test('configured alone is not consent, exact categories survive a restart, explicit stop sticks until verified off-air proof',async()=>{
 let now=initial;const {store,data}=backing(),first=new DefaultOwnerVoiceConsent(store,()=>now);
 await first.configure(settings);await first.load();assert.deepEqual(first.scope,[]);
 assert.equal(await first.save(['welcome','gift']),true);assert.deepEqual(first.scope,['gift','welcome']);
 assert.equal(JSON.stringify(data()).includes('secret'),false);
 const refreshed=new DefaultOwnerVoiceConsent(store,()=>now);await refreshed.configure(settings);await refreshed.load();
 assert.deepEqual(refreshed.scope,['gift','welcome']);assert.equal(refreshed.paused,false);
 assert.equal(await refreshed.pause(),true);assert.equal(refreshed.paused,true);
 now+=2000;const restarted=new DefaultOwnerVoiceConsent(store,()=>now);await restarted.configure(settings);await restarted.load();
 assert.equal(restarted.paused,true);assert.deepEqual(restarted.scope,['gift','welcome']);
 // Earlier/stale evidence cannot undo a stored stop.
 assert.equal(await restarted.observeEnded(initial-1),false);assert.equal(restarted.paused,true);
 assert.equal(await restarted.observeEnded(now),true);assert.equal(restarted.paused,false);
 now+=2000;await restarted.configure(null);assert.deepEqual(restarted.scope,[]); // temporary settings failure fails closed
 await restarted.configure(settings);assert.deepEqual(restarted.scope,['gift','welcome']);
 await restarted.configure({...settings,ownerRoomAutoVoiceEnabled:false});assert.deepEqual(restarted.scope,[]);assert.equal(data(),null);
 await restarted.configure(settings);assert.deepEqual(restarted.scope,[]); // re-enable must not resurrect revoked consent
});

test('a changed room or synthesis endpoint and invalid saved scopes cannot grant voice; a storage failure stays silent',async()=>{
 const {store,data}=backing(),p=new DefaultOwnerVoiceConsent(store,()=>initial);await p.configure(settings);await p.load();
 assert.equal(await p.save(['answer','answer']),false);assert.equal(await p.save(['manual']),false);
 assert.equal(await p.save(['answer']),true);
 await p.configure({...settings,localRoomReactionsUrl:'http://127.0.0.1:29846/danmu'});assert.deepEqual(p.scope,[]);assert.equal(data(),null);
 await p.configure(settings);assert.equal(await p.save(['like']),true);
 await p.configure({...settings,ownerRoomAutoVoiceUrl:'http://127.0.0.1:29850/v2/owner-voice'});assert.deepEqual(p.scope,[]);assert.equal(data(),null);
 const failed=new DefaultOwnerVoiceConsent({get:async()=>null,set:async()=>{throw Error('fixture');}},()=>initial);
 await failed.configure(settings);await failed.load();assert.equal(await failed.save(['like']),false);assert.deepEqual(failed.scope,[]);
});

test('paused preferences do not resume on offline, permission loss, preview or absent process; only fresh idle is end proof',async()=>{
 let now=initial,status='live',extra:Record<string,unknown>={},calls=0;
 const {store}=backing(),pref=new DefaultOwnerVoiceConsent(store,()=>now);await pref.configure(settings);await pref.load();await pref.save(['gift']);await pref.pause();
 const channel=new LocalReactionChannel(async()=>{calls++;return new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:status,items:[],reason:null,...extra}),{headers:{'content-type':'application/json'}});},()=>now);
 channel.configure(settings);
 for(const kind of ['live','unavailable','permission_denied','not_running','idle']){
  now+=REACTION_POLL_MS+1;status=kind;extra=kind==='idle'?{isPreview:true}:{};
  const obs=await channel.verifyDefaultRoom();if(obs.mode==='ended')await pref.observeEnded(obs.at);
  assert.equal(pref.paused,true,kind);
 }
 now+=REACTION_POLL_MS+1;extra={};const idle=await channel.verifyDefaultRoom();assert.equal(idle.mode,'ended');assert.equal(await pref.observeEnded(idle.at),true);
 assert.equal(pref.paused,false);assert.ok(calls>=6);
});

test('remembered restoration verifies live, seeds the entire first packet, and never upgrades a manual or alien holder',async()=>{
 let t=initial,seq=1,allowed=true,status='live',count=0;
 const channel=new LocalReactionChannel(async()=>{count++;return new Response(JSON.stringify({ok:true,updatedAt:new Date(t).toISOString(),roomStatus:status,reason:null,items:[{eventId:'ax-gift-'+String(seq).padStart(5,'0'),seq,tsMs:t,type:'gift',aliasHash:'0123456789ab',source:'webcast_mate_ax'}]}),{headers:{'content-type':'application/json'}});},()=>t);
 channel.configure(settings);assert.equal(await channel.resumeDefaultRoom('owner',()=>false),false);assert.equal(count,0);
 assert.equal(await channel.resumeDefaultRoom('owner',()=>allowed),true);
 assert.equal(channel.status().mode,'live');assert.equal(channel.status().automatic,true);assert.equal(channel.read(),null);
 assert.equal(channel.authorizeAutomaticVoice('owner','control',['gift']),true);assert.equal(channel.nextAutomaticVoice('owner','control'),null);
 t+=REACTION_POLL_MS+1;seq++;assert.equal(channel.lease('owner',true),true);channel.read();await tick();
 assert.equal(channel.nextAutomaticVoice('owner','control')?.kind,'gift');assert.equal(channel.nextAutomaticVoice('owner','control'),null);
 assert.equal(await channel.resumeDefaultRoom('other',()=>allowed),false);
 channel.pause('owner');assert.equal(channel.arm('owner',true),true);assert.equal(await channel.resumeDefaultRoom('owner',()=>allowed),false);
 channel.pause('owner');allowed=false;assert.equal(await channel.resumeDefaultRoom('owner',()=>allowed),false);
});

test('default enrollment is one-time, remembers an explicit forget and claims one real-room greeting across reload',async()=>{
 let now=initial;const {store}=backing(),a=new DefaultOwnerVoiceConsent(store,()=>now);
 await a.configure(settings);await a.load();assert.equal(a.canEnrollFromEntry,true);assert.deepEqual(a.scope,[]);
 assert.equal(await a.enrollFromEntry(),true);assert.deepEqual(a.scope,['gift','answer','welcome','like']);
 assert.equal(await a.claimWelcome(),true);assert.equal(await a.claimWelcome(),false);
 const b=new DefaultOwnerVoiceConsent(store,()=>now);await b.configure(settings);await b.load();
 assert.equal(b.canEnrollFromEntry,false);assert.equal(await b.claimWelcome(),false);
 now+=1000;assert.equal(await b.observeEnded(now),true);assert.equal(await b.claimWelcome(),true);
 assert.equal(await b.forget(),true);assert.deepEqual(b.scope,[]);assert.equal(b.canEnrollFromEntry,false);
 const c=new DefaultOwnerVoiceConsent(store,()=>now);await c.configure(settings);await c.load();
 assert.equal(c.canEnrollFromEntry,false);assert.equal(await c.enrollFromEntry(),false);assert.equal(await c.claimWelcome(),false);
 assert.equal(await c.save(['gift']),true);assert.deepEqual(c.scope,['gift']);
});
