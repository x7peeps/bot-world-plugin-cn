// Local synthetic UI acceptance only. No worker credentials, send transport, or media source.
import {OfficeLiveConsole} from '../shared/live-office-console.ts';
const active=new OfficeLiveConsole(document.body,undefined,{onRehearsalCue:kind=>cues.push(kind)});
const cues:(string|null)[]=[];
const requested=new URLSearchParams(location.search).get('locale');
const locale=requested==='en'||requested==='ko'?requested:'zh-CN';
document.documentElement.lang=locale;
active.open(locale);
Object.assign(window,{qaSnapshot:()=>({cues:[...cues],realSendRoute:false,audioElements:document.querySelectorAll('audio,video').length})});
