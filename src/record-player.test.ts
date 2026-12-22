import assert from 'node:assert/strict';
import test from 'node:test';
import {parseRecordLrc,recordCueAt,recordLook,localCandidateTracks,verifiedLiveTrack} from '../shared/record-player.ts';

test('LRC timing is parsed without executing markup or exposing URLs; metadata and fake time are ignored',()=>{
  const cues=parseRecordLrc('[ar:Artist]\n[00:02.40]Good evening\n[00:09.1]Still here\n[00:04.00]https://not.local/example\n[00:50.01]<script>no</script>\n[00:61]No\n[00:12.00]Keep moving\n[00:12.01]Too soon');
  assert.deepEqual(cues.map(c=>[c.ms,c.text]),[[2400,'Good evening'],[9100,'Still here'],[12000,'Keep moving']]);
  assert.equal(recordCueAt(cues,2700)?.text,'Good evening');
  assert.equal(recordCueAt(cues,8000),null);
});
test('public capture is always quiet and cannot show a local-only candidate even when passed a real title or words',()=>{
  const source={scope:'candidate',title:'Private song',atMs:3170,cues:[{ms:3000,text:'Private line'}]};
  assert.equal(recordLook(source,{privateAllowed:true,locale:'en',published:true,reduced:false}).title,'Muted');
  assert.equal(recordLook(source,{privateAllowed:true,locale:'en',published:true,reduced:false}).cue,null);
  const p=recordLook(source,{privateAllowed:true,locale:'en',published:false,reduced:false});
  assert.equal(p.title,'Private song');assert.equal(p.rehearsal,true);assert.equal(p.cue?.text,'Private line');
  assert.equal(recordLook(source,{privateAllowed:false,locale:'en',published:false,reduced:false}).title,'Standby');
});
test('QQ display only accepts safe metadata and hides extras; no song state yields a branded standby',()=>{
  const options={privateAllowed:true,locale:'en',published:false,reduced:false} as const;
  const idle=recordLook(null,options);
  assert.equal(idle.brand,'QQ Music');assert.equal(idle.title,'Standby');
  assert.equal(recordLook({scope:'qq',title:'Great track',account:'SECRET',path:'/tmp/private',atMs:10},options).title,'Great track');
  assert.equal(recordLook({scope:'qq',title:'https://untrusted.test'},options).title,'Standby');
});
test('catalog only emits bounded safe metadata, hides user paths, and live requires exact independently confirmed scope',()=>{
  const item={title:'Test track',instrumental:false,sha256:'a'.repeat(64),lrc_path:'/private/text.lrc',audio_path:'/private/file.mp3'};
  const rows=localCandidateTracks({tracks:[item,{...item,title:'<bad>'},{...item,sha256:'b'.repeat(64)}]});
  assert.deepEqual(rows,[{id:'candidate-0',title:'Test track',instrumental:false,lrcAvailable:true},{id:'candidate-2',title:'Test track',instrumental:false,lrcAvailable:true}]);
  assert.equal(verifiedLiveTrack({live_whitelist:['demo']},null,'demo'),null);
  const reviewed={id:'demo',title:'Test track',licenseScope:'2_better_owned',liveAllowed:true,confirmedBy:'verified-owner',
    confirmedAt:1760000000000,scopes:['stream','replay24h','recording']};
  assert.equal(verifiedLiveTrack({live_whitelist:['demo']},reviewed,'demo')?.title,'Test track');
  assert.equal(verifiedLiveTrack({live_whitelist:[]},reviewed,'demo'),null);
  assert.equal(verifiedLiveTrack({live_whitelist:['demo']},{...reviewed,scopes:['stream']},'demo'),null);
});
test('dynamic 150-track inventories remain usable; protected service IDs are not paths and invalid lyric arrays fail closed',()=>{
  const rows=Array.from({length:150},(_,i)=>({title:'Track '+i,instrumental:true,sha256:String(i).padStart(64,'0')}));
  assert.equal(localCandidateTracks({tracks:rows}).length,150);
  assert.equal(localCandidateTracks({tracks:[...rows,...rows,...rows,...rows]}).length,0);
  assert.equal(recordLook({scope:'candidate',title:'Fixture',cues:[null,{}],atMs:1000},
    {privateAllowed:true,published:false,reduced:false,locale:'en'}).cue,null);
  const id='album:demo-01',proof={id,licenseScope:'2_better_owned',liveAllowed:true,confirmedBy:'owner_chat_item400',
    confirmedAt:1760000000000,scopes:['stream','replay24h','recording'],title:'Fixture'};
  assert.deepEqual(verifiedLiveTrack({live_whitelist:[id]},proof,id),{id,title:'Fixture'});
  assert.equal(verifiedLiveTrack({live_whitelist:['../demo']},{...proof,id:'../demo'},'../demo'),null);
});
test('turntable interaction is only a lightweight visual gesture, with no playback side effects',async()=>{
  const {recordGesture}=await import('../shared/record-player.ts');
  assert.equal(recordGesture(undefined,false),null);
  assert.equal(recordGesture({phase:'outbound',kind:'records',progress:.3,time:2},false),null);
  assert.equal(recordGesture({phase:'action',kind:'tea',progress:.3,time:2},false),null);
  const gesture=recordGesture({phase:'action',kind:'records',progress:.3,time:2},false);
  assert.ok(gesture&&gesture.press>0);
  assert.deepEqual(Object.keys(gesture).sort(),['press','turn']);
  assert.deepEqual(recordGesture({phase:'action',kind:'records',progress:.3,time:2},true),{press:.4,turn:0});
});
test('expanded candidate records have independent lookup prefixes and cannot grant playback',()=>{
  const expanded={candidates:[{title:'Found tape',instrumental:true,sha256:'a'.repeat(64),liveAllowed:true}]};
  assert.equal(localCandidateTracks(expanded).length,0);
  assert.equal(localCandidateTracks(expanded,'expanded')[0]?.id,'expanded-0');
  assert.equal(verifiedLiveTrack(expanded,null,'expanded-0'),null);
});
test('manual next suggestion completes each approved pass and stops after two plays per track',async()=>{
  const {suggestAuthorizedNext}=await import('../shared/record-player.ts');
  const list=['two','one','three','one'];
  const used=new Map<string,number>();
  const actual=[];
  for(let i=0;i<7;i++){
    const next=suggestAuthorizedNext(list,used);
    actual.push(next);
    if(next)used.set(next,(used.get(next)??0)+1);
  }
  assert.deepEqual(actual,['two','one','three','two','one','three',null]);
});
