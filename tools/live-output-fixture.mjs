// Local synthetic acceptance fixture. This never reads Orca or any broadcast service.
import {fileURLToPath} from 'node:url';
import {LiveOutputServer} from '../src/live-output-server.ts';
import {fixtureCaptureKeys} from './capture-fixture-key-store.mjs';
import {writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const [readyFile,reportFile,hudControl]=process.argv.slice(2);
if(!readyFile||!reportFile)throw Error('Temporary ready and report output files are required');
const start=Date.now();
const phase=Number(process.env.BW_FIXTURE_HUD||0);
let firstRead=0,requestedAt=0;
const characters=['ddochi','security','iac','cloud_ops','cost','internal_tools','personal_assist','cve','doc_review','bot_world'];
const server=new LiveOutputServer(fileURLToPath(new URL('../',import.meta.url)),()=>{
  const now=Date.now();if(hudControl&&!requestedAt&&existsSync(hudControl))requestedAt=now;firstRead||=now;const since=now-firstRead,rotation=Math.floor(since/75000);
  return {
    locale:'zh-CN',rehearsal:true,feed:'offline',
    scene:{connected:true,theme:'startup_office',weather:'rain',atmosphere:'night',
      coworkers:Array.from({length:20},(_,n)=>({status:(n+rotation)%4===0?'Working':'Idle',character:characters[n%characters.length]}))},
    cue:requestedAt&&now<requestedAt+18_000?{kind:'office',scope:'rehearsal',expiresAt:requestedAt+18_000}:
      phase>0&&since>=phase&&since<phase+18_000?{kind:'office',scope:'rehearsal',expiresAt:firstRead+phase+18_000}:null,
  };
},{port:0,rehearsalFixtures:true,keyStore:fixtureCaptureKeys()});
const result=await server.start();
if(!result.url)throw Error('The local synthetic capture fixture did not start: '+result.error);
await writeFile(readyFile,JSON.stringify({url:result.url,pid:process.pid}),{mode:0o600,flag:'wx'});
let end=false;
async function close(){
  if(end)return;end=true;
  const report={startedAt:start,elapsedMs:Date.now()-start,...server.diagnostics(),memory:process.memoryUsage()};
  server.dispose();
  await writeFile(reportFile,JSON.stringify(report,null,2),{mode:0o600});
}
process.on('SIGTERM',()=>void close());
process.on('SIGINT',()=>void close());
