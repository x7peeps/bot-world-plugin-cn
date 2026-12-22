import {assert,test} from 'orca/testing';
import {ConfirmedOwnerVoice,ROOM_VOICE_COOLDOWN_MS} from '../shared/room-owner-voice.ts';
import type {OperatorReaction} from '../shared/local-reaction-policy.ts';

const epoch=1770010200000;
function fakePcm(){
 const wave=new Uint8Array(4044),v=new DataView(wave.buffer);
 const w=(i:number,s:string)=>wave.set(new TextEncoder().encode(s),i);
 w(0,'RIFF');v.setUint32(4,4036,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,4000,true);return wave;
}
function cue(kind:OperatorReaction['kind'],at:number):OperatorReaction{
 return kind==='answer'?{kind,scope:'live',startsAt:at,endsAt:at+5000,answer:'早点休息，看一会儿就好。'}:
 {kind,scope:'live',startsAt:at,endsAt:at+5000};
}
test('room speech defaults off, ignores likes/preview, and accepts only a manual approval of the current safe line',async()=>{
 let now=epoch,allowed=true,played=0;
 const received:unknown[]=[];
 const q=new ConfirmedOwnerVoice(async line=>{received.push(line);return fakePcm();},async()=>{played++;return true;},()=>allowed,()=>now);
 assert.equal(q.offer(cue('gift',now),'zh-CN'),null);
 assert.equal(await q.approve(now,true),false);
 q.setEnabled(true);
 assert.equal(q.offer({...cue('gift',now),scope:'preview'},'zh-CN'),null);
 assert.equal(q.offer(cue('like',now),'zh-CN'),null);
 assert.equal(q.offer(cue('wave',++now),'zh-CN'),null);
 assert.equal(q.offer(cue('gift',++now),'zh-CN')?.text,'谢谢送的礼物，感谢支持！');
 assert.equal(await q.approve(now,false),false);
 assert.equal(await q.approve(now-1,true),false);
 assert.equal(await q.approve(now,true),true);
 assert.equal(await q.approve(now,true),false);
 assert.equal(q.offer(cue('gift',now),'zh-CN'),null);
 assert.equal(q.offer(cue('answer',++now),'zh-CN')?.kind,'answer');
 assert.equal(await q.approve(now,true),false);
 assert.equal(played,1);
 now+=ROOM_VOICE_COOLDOWN_MS;
 allowed=false;assert.equal(await q.approve(now-ROOM_VOICE_COOLDOWN_MS,true),false);
 assert.deepEqual(received,[{kind:'gift',text:'谢谢送的礼物，感谢支持！'}]);
});
test('one WAV job at a time; closing or pausing during synthesis revokes the offer and discards the late result',async()=>{
 let now=epoch,played=0,calls=0,signal:AbortSignal|undefined;
 let release:(buf:Uint8Array|null)=>void=()=>{};
 const q=new ConfirmedOwnerVoice((_row,s)=>{calls++;signal=s;return new Promise(ok=>{release=ok;});},
  async()=>{played++;return true;},()=>true,()=>now);
 q.setEnabled(true);
 q.offer(cue('answer',now),'zh-CN');
 const first=q.approve(now,true);assert.equal(calls,1);
 q.pause();assert.equal(signal?.aborted,true);assert.equal(q.inspect(),null);
 now+=ROOM_VOICE_COOLDOWN_MS+20;q.offer(cue('gift',now),'zh-CN');
 assert.equal(await q.approve(now,true),false);assert.equal(calls,1);
 release(fakePcm());assert.equal(await first,false);assert.equal(played,0);
 const second=q.approve(now,true);release(new Uint8Array([7,8,9]));assert.equal(await second,false);
 assert.equal(await q.approve(now,true),false);assert.equal(played,0);assert.equal(calls,2);
});
