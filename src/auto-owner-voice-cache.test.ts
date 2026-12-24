import {assert,test} from 'orca/testing';
import {AuthorizedNamedVoiceCache,namedVoiceCacheKey,NAMED_VOICE_TTL_MS} from './auto-owner-voice-cache.ts';
const key={subject:'a'.repeat(64),epoch:'425298d0-3bb0-4ae8-935c-711d343cc308',scope:['welcome','like'],revision:'thanks-v3',phraseId:'thanks-01',kind:'welcome',text:'小鱼你好',voiceId:'ref-a',referenceId:'reference-a',paramsId:'params-a'} as const;
function wave(){const bytes=new Uint8Array(284),d=new DataView(bytes.buffer),put=(p:number,s:string)=>bytes.set(new TextEncoder().encode(s),p);
 put(0,'RIFF');d.setUint32(4,276,true);put(8,'WAVE');put(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,24000,true);d.setUint32(28,48000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);put(36,'data');d.setUint32(40,240,true);return bytes;}
test('named cache requires identity, exact template/text, current scope and engine reference/parameters; no cleartext key',()=>{
 const k=namedVoiceCacheKey(key)!;assert.match(k,/^[a-f0-9]{64}$/u);assert.ok(!k.includes(key.subject)&&!k.includes(key.text));
 for(const changed of [{subject:'b'.repeat(64)},{text:'小鱼谢谢'},{phraseId:'thanks-02'},{revision:'thanks-v4'},{voiceId:'ref-b'},{referenceId:'reference-b'},{paramsId:'params-b'},{epoch:'other-room'},{scope:['welcome']}])assert.notEqual(namedVoiceCacheKey({...key,...changed}),k);
 assert.equal(namedVoiceCacheKey({...key,subject:'nickname'}),null);assert.equal(namedVoiceCacheKey({...key,scope:['like']}),null);
});
test('bounded memory cache copies raw data, expires and clears immediately, no persistence',()=>{
 const c=new AuthorizedNamedVoiceCache(),k=namedVoiceCacheKey(key)!;
 assert.equal(c.put(k,wave(),100),true);
 const take=c.get(k,101)!;take[44]=100;assert.equal(c.get(k,102)![44],0);
 assert.equal(c.get(k,100+NAMED_VOICE_TTL_MS),null);
 for(let i=0;i<205;i++)c.put(namedVoiceCacheKey({...key,phraseId:'p-'+i}),wave(),200+i);
 assert.equal(c.size,200);assert.ok(c.bytes<=16*1024*1024);
 c.clear();assert.equal(c.size,0);assert.equal(c.bytes,0);
});
