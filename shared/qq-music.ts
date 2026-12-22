import {QQ_MUSIC_COPY} from './i18n-qq-music.ts';
import {recordText,type RecordPresentation} from './record-player.ts';
import {isSafeLiveReply} from './live-reply-policy.ts';
import type {UiLocale} from '../src/types.ts';

export const QQ_MUSIC_INTERVAL=2000;
export const QQ_MUSIC_TTL=10_000;
const FUTURE_CLOCK=1000, LINE_VISIBLE=3900;
const isoStamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
export type QqMusicDisplay=
  | Readonly<{state:'offline'|'idle'|'paused'}>
  | Readonly<{state:'playing';title:string;artist:string;line:string|null;lineAt:number|null;until:number;fixture:boolean}>;
const offline:QqMusicDisplay=Object.freeze({state:'offline'});
const idle:QqMusicDisplay=Object.freeze({state:'idle'});
const paused:QqMusicDisplay=Object.freeze({state:'paused'});
const row=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const field=(v:unknown,max:number)=>{const t=recordText(v,max);return isSafeLiveReply(t,max)?t:'';};

/** Input from one named, trusted transport, never from scene/audience text. A
 * false playing flag without a positive pause marker is not a paused song. */
export function parseQqMusic(raw:unknown,now:number,expectedSource:string,fixture=false):QqMusicDisplay{
  const x=row(raw);
  if(!x||x.source!==expectedSource||typeof x.updatedAt!=='string'||!isoStamp.test(x.updatedAt))return offline;
  const stamp=Date.parse(x.updatedAt);
  if(!Number.isSafeInteger(stamp)||stamp>now+FUTURE_CLOCK||stamp<=now-QQ_MUSIC_TTL||x.ok!==true||typeof x.playing!=='boolean')return offline;
  if(!x.playing){
    if(x.reason==='qqmusic_paused')return paused;
    if(x.reason==='qqmusic_not_running')return offline;
    if(x.reason!==null&&x.reason!=='qqmusic_idle'&&x.reason!=='qqmusic_stopped')return offline;
    return idle;
  }
  if(x.reason!==null)return offline;
  const title=field(x.title,48);
  if(!title)return offline;
  const line=field(x.lyricsCurrentLine,42)||null;
  return {state:'playing',title,artist:field(x.artist,30),line,lineAt:line?Math.min(now,stamp):null,
    until:Math.min(now,stamp)+QQ_MUSIC_TTL,fixture};
}

/** Only title, artist and one current line cross the local capture boundary;
 * no URL, private account, full lyrics, path, album, timing or source handle. */
export function safeQqMusic(raw:unknown,now:number,allowFixture=false):QqMusicDisplay{
  const x=row(raw);
  if(!x)return offline;
  if(x.state==='idle')return idle;
  if(x.state==='paused')return paused;
  if(x.state!=='playing'||typeof x.until!=='number'||!Number.isSafeInteger(x.until)||x.until<=now||
    x.until>now+QQ_MUSIC_TTL||typeof x.fixture!=='boolean'||x.fixture&&!allowFixture)return offline;
  const title=field(x.title,48);
  if(!title)return offline;
  const lineAt=typeof x.lineAt==='number'&&Number.isSafeInteger(x.lineAt)&&x.lineAt<=now&&x.lineAt>now-QQ_MUSIC_TTL?x.lineAt:null;
  const line=lineAt===null?null:field(x.line,42)||null;
  return {state:'playing',title,artist:field(x.artist,30),line,lineAt:line?lineAt:null,until:x.until,fixture:x.fixture};
}
export function qqMusicLook(raw:unknown,locale:UiLocale,now:number,reduced:boolean):RecordPresentation{
  const q=QQ_MUSIC_COPY[locale],r=safeQqMusic(raw,now,true);
  if(!('title' in r))return {brand:q.brand,title:r.state==='paused'?q.paused:r.state==='idle'?q.idle:q.offline,
    notice:null,rehearsal:false,spinning:false,cue:null};
  const age=r.lineAt===null?Infinity:now-r.lineAt;
  return {
    brand:q.brand,title:r.title,artist:r.artist,notice:r.fixture?q.fixture:null,
    rehearsal:r.fixture,spinning:r.state==='playing'&&!reduced,
    cue:r.line&&age<LINE_VISIBLE?{ms:r.lineAt??0,text:r.line,progress:age/LINE_VISIBLE,opacity:reduced?1:Math.min(1,age/250,(LINE_VISIBLE-age)/800)}:null,
  };
}

type Read=(signal?:AbortSignal)=>Promise<unknown>;
/** Real transport is explicitly configured by deployment, never inferred from
 * user text. Deduplicates panel/capture readers and fails closed on disconnect. */
export class QqMusicMirror {
  private state:QqMusicDisplay=offline;
  private next=0;
  private queued=false;
  private epoch=0;
  private ctl:AbortController|null=null;
  constructor(private readonly source:Readonly<{name:string;read:Read;fixture?:boolean}>|null=null,private readonly clock=Date.now){}
  snapshot(){
    const now=this.clock();
    if(this.source&&!this.queued&&now>=this.next){
      const origin=this.source,session=this.epoch;
      this.queued=true;this.next=now+QQ_MUSIC_INTERVAL;
      const ctl=new AbortController();this.ctl=ctl;
      void Promise.resolve().then(()=>origin.read(ctl.signal)).then(raw=>{
        if(session!==this.epoch||ctl.signal.aborted)return;
        const t=this.clock(),q=parseQqMusic(raw,t,origin.name,origin.fixture===true),old=this.state;
        if(q.state==='playing'&&'title' in q&&old.state==='playing'&&'title' in old&&q.title===old.title&&q.artist===old.artist&&q.line===old.line)
          this.state={...q,lineAt:old.lineAt};
        else this.state=q;
      }).catch(()=>{if(session===this.epoch)this.state=offline;}).finally(()=>{if(session===this.epoch){this.ctl=null;this.queued=false;}});
    }
    return safeQqMusic(this.state,now,this.source?.fixture===true);
  }
  reset(){this.epoch++;this.ctl?.abort();this.ctl=null;this.queued=false;this.next=0;this.state=offline;}
}

/** One panel reader; no polling while hidden, in replay, or outside the map. */
export class QqMusicPanelPoll {
  private epoch=0;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private enabled=false;
  private readonly visibility=()=>{
    if(!this.enabled)return;
    if(document.hidden){
      this.epoch++;if(this.timer!==null)clearTimeout(this.timer);
      this.timer=null;this.paint(offline);
    }else void this.poll();
  };
  constructor(private readonly read:Read,private readonly paint:(q:QqMusicDisplay)=>void){
    document.addEventListener('visibilitychange',this.visibility);
  }
  show(enabled:boolean){
    if(this.enabled===enabled)return;
    this.enabled=enabled;
    if(enabled){void this.poll();return;}
    this.epoch++;if(this.timer!==null)clearTimeout(this.timer);
    this.timer=null;this.paint(offline);
  }
  private async poll(){
    if(!this.enabled||document.hidden)return;
    const gen=this.epoch;
    try{const q=await this.read();if(gen===this.epoch&&this.enabled&&!document.hidden)this.paint(safeQqMusic(q,Date.now()));}
    catch{if(gen===this.epoch&&this.enabled)this.paint(offline);}
    finally{if(gen===this.epoch&&this.enabled&&!document.hidden)this.timer=setTimeout(()=>void this.poll(),QQ_MUSIC_INTERVAL);}
  }
  close(){this.show(false);document.removeEventListener('visibilitychange',this.visibility);}
}
