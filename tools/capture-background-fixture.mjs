// Synthetic office data for a draw/transport test. This never connects to Orca, a chat bridge or a platform.
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from '../src/live-output-server.ts';
import {fixtureCaptureKeys} from './capture-fixture-key-store.mjs';
import {writeFile} from 'node:fs/promises';
import {createInterface} from 'node:readline';
const path=process.argv[2];if(!path)throw Error('Expected a private temporary readiness file');
let cue=null,phase=0;
const server=new LiveOutputServer(fileURLToPath(new URL('../',import.meta.url)),()=>{
 const now=Date.now();
 return {locale:'zh-CN',rehearsal:true,feed:'offline',
  scene:{theme:'startup_office',atmosphere:'night',weather:'rain',connected:true,
   reaction:cue,owner:{kind:'roam',x:866+phase*6,y:647,facing:'Left',moving:false},
   tokenBoard:{point:[649,730],readout:{today:phase,total:4000000002,asOf:now-(now%60000)}},
   coworkers:Array.from({length:20},(_,n)=>({status:(n+phase)%4===0?'Working':'Idle',character:['ddochi','iac','cloud_ops','cost'][n%4]}))},
  qqMusic:{state:'playing',title:phase?'Synthetic test two':'Synthetic test one',artist:'Fixture',
   line:null,lineAt:null,fixture:true,until:now-(now%2000)+6000}};
},{port:0,rehearsalFixtures:true,keyStore:fixtureCaptureKeys()});
const result=await server.start({owner:'synthetic-generation',rehearsal:true});
if(!result.url)throw Error('Could not start ephemeral capture');
await writeFile(path,JSON.stringify({url:result.url,pid:process.pid}),{mode:0o600,flag:'wx'});
try{
 for await(const line of createInterface({input:process.stdin})){
  const msg=JSON.parse(line);
  if(msg.op==='stop'){void server.stop();console.log('revoked');}
  else if(msg.op==='step'){
   phase++;
   const t=Date.now();cue={kind:phase%2===1?'wave':'heart',startsAt:t,endsAt:t+5000,scope:'preview'};
   console.log('changed');
  }
  else if(msg.op==='exit')break;
 }
}finally{server.dispose();}
