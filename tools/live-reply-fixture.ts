// Local synthetic UI acceptance only. No worker credentials, send transport, or media source.
import {OfficeLiveConsole} from '../shared/live-office-console.ts';
const query=new URLSearchParams(location.search);
let previewReads=0;
const active=new OfficeLiveConsole(document.body,undefined,{onRehearsalCue:kind=>cues.push(kind),
  companion:query.get('companion')==='1'?async()=>{
    if(++previewReads>1)return {status:'blocked',retryMs:2000,batch:null,pending:0,blocked:0,takeover:true,dalu:'unknown',details:null};
    return {status:'empty',retryMs:2000,batch:null,pending:2,blocked:1,takeover:false,dalu:'ready',details:{
      catalog:[{id:'fixture-night',title:'Synthetic licensed track',durationSec:185,lrcAvailable:true}],
      requests:[{intent:'request_song',title:'Synthetic song request',matchedCount:1}],
      feedback:[{kind:'ux',text:'Synthetic feedback; no real viewers.'}],
      archive:{total:2,approved:1,songRequests:1,feedback:1},
    }};
  }:undefined});
const cues:(string|null)[]=[];
const requested=query.get('locale');
const locale=requested==='en'||requested==='ko'?requested:'zh-CN';
document.documentElement.lang=locale;
active.open(locale);
Object.assign(window,{qaSnapshot:()=>({cues:[...cues],realSendRoute:false,audioElements:document.querySelectorAll('audio,video').length})});
