import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {ConfiguredLocalServices} from './configured-local-services.ts';
import {readQqMusicBridge} from './qq-music-bridge.ts';
import {COMPANION_SECRET,companionBase,localIntegrationSettings,qqReadUrl,safeCompanionSecret} from '../shared/local-integration-settings.ts';

const companion='http://127.0.0.1:29637',qq='http://127.0.0.1:29638/nowplaying';
const token='fictional_preview_token_abc089';
const turn=()=>new Promise<void>(done=>setImmediate(done));
const current=()=>new Date().toISOString();
const signal=()=>new AbortController().signal;
const approvedHealth={ok:true,mode:'preview_offline',recordingEnabled:false,outboundDanmuEnabled:false,complianceHealthy:true,takeoverLocked:false};
const ok=(value:unknown)=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
function setup(available=true,granted=true){
 const records:{url:string;method:string;headers:Headers}[]=[],secretReads:string[]=[];
 const service=new ConfiguredLocalServices({
  grantedCapabilities:granted?['secrets:own']:[],
  host:{has:()=>true,call:async()=>({status:available?'os-keyring':'unavailable'})},
  secrets:{get:async(key:string)=>{secretReads.push(key);return token;}},
 } as never,async(url,req)=>{
  const headers=new Headers(req.headers);records.push({url,method:req.method??'GET',headers});
  assert.equal(req.redirect,'error');assert.equal(req.credentials,'omit');
  if(url===qq){
   assert.equal(headers.has('x-local-token'),false);
   return ok({source:'ax',updatedAt:current(),ok:true,playing:true,title:'Synthetic title',artist:'Synthetic artist',lyricsCurrentLine:'Synthetic line',reason:null});
  }
  if(url===companion+'/api/botworld/v1/health'){
   assert.equal(headers.get('x-local-token'),token);
   return ok(approvedHealth);
  }
  if(url.includes('/danmu'))return ok({ok:true,mode:'preview_offline',room:'preview-room',cursor:'0',items:[],hasMore:false,streamStatus:'empty'});
  if(url.includes('/qa-review'))return ok({ok:true,mode:'preview_offline',takeoverLocked:false,items:[]});
  return ok(null);
 });
 return {service,records,secretReads};
}
test('default installs make zero integration I/O, even if stale or prefilled addresses exist in settings',async()=>{
 const {service,records,secretReads}=setup();
 const manifest=JSON.parse(readFileSync(new URL('../orca-plugin.json',import.meta.url),'utf8'));
 for(const key of ['localCompanionEnabled','qqMusicBridgeEnabled']){
  assert.equal(manifest.contributes.settings.find((v:Record<string,unknown>)=>v.key===key).default,false);
 }
 assert.equal(manifest.contributes.settings.find((v:Record<string,unknown>)=>v.key==='localCompanionUrl').default,'');
 assert.equal(manifest.contributes.settings.find((v:Record<string,unknown>)=>v.key==='qqMusicBridgeUrl').default,'');
 const denied=[undefined,{localCompanionUrl:companion,qqMusicBridgeUrl:qq},
  {localCompanionEnabled:'true',localCompanionUrl:companion,qqMusicBridgeEnabled:1,qqMusicBridgeUrl:qq}];
 for(const row of denied){
   service.configure(row);
   const c=service.companion;c.manual.arm('private-panel');
   assert.equal((await c.preview.read(c.signal)).status,'blocked');
   assert.equal((await c.manual.prepare('private-panel',{kind:'reply',text:'Hello'},c.signal)).status,'invalid');
   assert.deepEqual(service.music(),{state:'unconfigured'});
 }
 await turn();assert.deepEqual(records,[]);assert.deepEqual(secretReads,[]);
});
test('enabled services are distinct: encrypted plugin-only secret for the single companion origin, anonymous GET to the QQ reader',async()=>{
 const {service,records,secretReads}=setup();
 service.configure({localCompanionEnabled:true,localCompanionUrl:companion,qqMusicBridgeEnabled:true,qqMusicBridgeUrl:qq});
 const c=service.companion,s=await c.preview.read(c.signal);
 assert.equal(s.status,'empty');assert.ok(!JSON.stringify(s).includes(token));
 assert.ok(secretReads.length>0&&secretReads.every(k=>k===COMPANION_SECRET));
 assert.ok(records.every(r=>r.url.startsWith(companion+'/api/botworld/v1/')&&r.method==='GET'&&r.headers.get('x-local-token')===token));
 service.music();await turn();
 const published=service.music();assert.equal(published.state,'playing');
 assert.ok(!JSON.stringify(published).includes(token));assert.equal(records.at(-1)?.url,qq);
 assert.equal(records.at(-1)?.headers.has('x-local-token'),false);
 const before=records.length;
 service.configure({localCompanionUrl:companion,qqMusicBridgeUrl:qq});
 assert.ok(c.signal.aborted);assert.deepEqual(service.music(),{state:'unconfigured'});
 assert.equal((await service.companion.preview.read(signal())).status,'blocked');
 await turn();assert.equal(records.length,before);
});
test('no store permission or no OS keyring means zero credential and network reads; no files or redirect fallback',async()=>{
 for(const f of [setup(false),setup(true,false)]){
  f.service.configure({localCompanionEnabled:true,localCompanionUrl:companion});
  const {preview}=f.service.companion;assert.equal((await preview.read(signal())).status,'blocked');
  assert.deepEqual(f.records,[]);assert.deepEqual(f.secretReads,[]);
 }
 let reads=0;
 assert.equal(await readQqMusicBridge(qq,signal(),async()=>{reads++;return Response.redirect('https://example.invalid');}),null);
 assert.equal(await readQqMusicBridge('file:///example/private.json',signal(),async()=>{reads++;return ok({});}),null);
 assert.equal(await readQqMusicBridge(qq,signal(),async()=>{reads++;return ok({msg:'x'.repeat(6000)});}),null);
 assert.equal(reads,2);
});
test('exact local origin and fixed path are required; no credentials in the URL or host/path ambiguity',()=>{
 assert.equal(companionBase(companion),companion+'/api/botworld/v1');assert.equal(qqReadUrl(qq),qq);
 assert.equal(safeCompanionSecret(token),token);
 assert.deepEqual(localIntegrationSettings({localCompanionEnabled:true,localCompanionUrl:qq}),{companion:null,qq:null});
 for(const bad of ['https://127.0.0.1:29637','http://localhost:29637','http://127.0.0.2:29637','http://[::1]:29637',
  'http://127.0.0.1:29637@sandbox.invalid','http://someone@127.0.0.1:29637','http://127.0.0.1:29637?token=test',
  'http://127.0.0.1:29637#anything','http://127.1:29637','http://2130706433:29637','http://127.0.0.1:02963',
  'http://127.0.0.1:29637/../nowplaying','http://127.0.0.1:29637/%6eowplaying','http://127.0.0.1:65536',
  'http://127.0.0.1:18767','//127.0.0.1:29637','/tmp/nowplaying',' http://127.0.0.1:29637','http://127.0.0.1:29637/nowplaying\n']){
  assert.equal(companionBase(bad),null,bad);assert.equal(qqReadUrl(bad),null,bad);
 }
});

test('real loopback smoke: an unconfigured installation emits no traffic; the two opt-in requests stay separate',async()=>{
 const {createServer}=await import('node:http');
 const seen:{route:string;key:string|null}[]=[];
 const server=createServer((req,res)=>{
  seen.push({route:req.url??'',key:String(req.headers['x-local-token']??'')||null});
  res.setHeader('Content-Type','application/json');
  if(req.url==='/nowplaying')res.end(JSON.stringify({source:'ax',updatedAt:current(),ok:true,playing:true,title:'Fictional track',
   artist:'',lyricsCurrentLine:null,reason:null}));
  else if(req.url?.endsWith('/health'))res.end(JSON.stringify(approvedHealth));
  else res.end(JSON.stringify({ok:false}));
 });
 try{
  await new Promise<void>((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',()=>done());});
  const addr=server.address();if(!addr||typeof addr==='string')throw Error();
  const base='http://127.0.0.1:'+addr.port;
  const own=new ConfiguredLocalServices({
   grantedCapabilities:['secrets:own'],
   host:{has:()=>true,call:async()=>({status:'os-keyring'})},
   secrets:{get:async(key:string)=>{assert.equal(key,COMPANION_SECRET);return token;}},
  } as never);
  assert.equal((await own.companion.preview.read(signal())).status,'blocked');
  own.music();await turn();assert.deepEqual(seen,[]);
  own.configure({qqMusicBridgeEnabled:true,qqMusicBridgeUrl:base+'/nowplaying'});
  own.music();for(let i=0;i<30&&own.music().state==='offline';i++)await new Promise(r=>setTimeout(r,15));
  assert.equal(own.music().state,'playing');
  assert.deepEqual(seen,[{route:'/nowplaying',key:null}]);
  own.configure({localCompanionEnabled:true,localCompanionUrl:base});
  await own.companion.preview.read(signal());
  assert.deepEqual(seen.map(r=>[r.route,r.key===token]),[
   ['/nowplaying',false],['/api/botworld/v1/health',true],
   ['/api/botworld/v1/danmu?room=preview-room&cursor=0&limit=20',true],
  ]);
  own.dispose();
 }finally{
  server.closeAllConnections();
  await new Promise<void>(done=>server.close(()=>done()));
 }
});

test('an absent bridge and an invalid configured address differ privately without either making a request',async()=>{
 let calls=0;
 const s=new ConfiguredLocalServices({host:{has:()=>false},secrets:{get:async()=>null},grantedCapabilities:[]} as never,
  async()=>{calls++;return new Response(null,{status:503});});
 assert.deepEqual(s.music(),{state:'unconfigured'});
 s.configure({qqMusicBridgeEnabled:true,qqMusicBridgeUrl:''});
 assert.deepEqual(s.music(),{state:'unconfigured'});
 s.configure({qqMusicBridgeEnabled:true,qqMusicBridgeUrl:'https://example.invalid/nowplaying'});
 assert.deepEqual(s.music(),{state:'offline'});
 await turn();assert.equal(calls,0);
 s.configure({qqMusicBridgeEnabled:false,qqMusicBridgeUrl:'http://127.0.0.1:29637/nowplaying'});
 assert.deepEqual(s.music(),{state:'unconfigured'});
 await turn();assert.equal(calls,0);s.dispose();
});
