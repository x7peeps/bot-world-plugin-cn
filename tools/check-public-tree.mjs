#!/usr/bin/env node
/** Read-only check of staged/tracked and not-ignored files, or an unpacked git
 * archive. Suppress matched text: only the file and rule name are reported. */
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
const archive=process.argv[2]===undefined?null:resolve(process.argv[2]),root=archive??process.cwd();
const textRules=[
 ['operator bridge URL',new RegExp('127\\.0\\.0\\.1:(?:'+[18_765,18_789,18_791,18_793,18_795,8_771].join('|')+')\\b','iu')],
 ['cross-bot secret path',new RegExp(['bot','12'].join('-')+'.{0,30}'+['local','token'].join('_'),'iu')],
 ['operator token literal path',new RegExp(['runtime','local'+'_token'].join('/'),'iu')],
 ['operator home',new RegExp('/Users/'+['pwnda','zhang'].join(''),'iu')],
 ['operator music root',new RegExp(['Documents','Music'].join('/')+'(?:/|[\x60"\\s])|'+['赚钱','作战室'].join(''),'iu')],
 ['operator music inventory',new RegExp(['2','better-live-library'].join('_'),'iu')],
];
function walk(p){return readdirSync(p,{withFileTypes:true}).flatMap(e=>{
  const path=join(p,e.name);if(e.isSymbolicLink())return [];return e.isDirectory()?walk(path):[relative(root,path)];
});}
const files=archive?walk(root):execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{
 cwd:root,maxBuffer:8_000_000}).toString().split('\0').filter(Boolean);
const issues=[];
let checked=0;
for(const name of new Set(files)){
 const path=join(root,name);let stat;
 try{stat=statSync(path);}catch{continue;}
 if(!stat.isFile())continue;
 if(stat.size>70_000_000){issues.push([name,'file too large to verify']);continue;}
 checked++;
 const parts=[name,readFileSync(path).toString('utf8')];
 for(const [label,rule] of textRules)if(parts.some(p=>rule.test(p)))issues.push([name,label]);
}
const manifest=JSON.parse(readFileSync(join(root,'orca-plugin.json'),'utf8'));
for(const path of ['orca-plugin.json','README.md','README.zh-CN.md','README.ko.md',`docs/releases/${manifest.version}.md`]){
 const s=readFileSync(join(root,path),'utf8');
 if(!s.includes(manifest.version))issues.push([path,'version mismatch']);
 if(/local candidate|本地候选|로컬 후보/iu.test(s))issues.push([path,'non-release label']);
}
if(manifest.contributes.settings.find(x=>x.key==='showTokenUsageBoard')?.default!==false)issues.push(['orca-plugin.json','unexpected token board default']);
for(const key of ['localCompanionEnabled','qqMusicBridgeEnabled','tokenUsageBridgeEnabled','localRoomReactionsEnabled','publicRoomAnswerReviewEnabled','ownerRoomVoiceEnabled','ownerRoomVoiceUrl','ownerRoomAutoVoiceEnabled','ownerRoomAutoVoiceUrl','localCompanionUrl','qqMusicBridgeUrl','tokenUsageBridgeUrl','localRoomReactionsUrl']){
 const expected=key.endsWith('Enabled')?false:'';
 if(manifest.contributes.settings.find(x=>x.key===key)?.default!==expected)issues.push(['orca-plugin.json','unexpected bridge defaults']);
}
for(const key of ['publicRoomFixedActionsEnabled','publicRoomWelcomeEnabled']){
 if(manifest.contributes.settings.find(x=>x.key===key)?.default!==true)issues.push(['orca-plugin.json','unexpected fixed visual default']);
}
if(issues.length){
 for(const [file,kind] of issues)console.error(kind+': '+file);
 process.exitCode=1;
}else console.log('Public tree checked: '+checked+' files; no personal bridge, home, credential or catalog values.');
