import {QQ_MUSIC_COPY} from './i18n-qq-music.ts';
import {recordText,type RecordPresentation} from './record-player.ts';
import {isSafeLiveDisplayText,isSafeLiveReply} from './live-reply-policy.ts';
import type {UiLocale} from '../src/types.ts';

export const QQ_MUSIC_INTERVAL=2000;
export const QQ_MUSIC_TTL=10_000;
export const QQ_LYRIC_MAX=40;
export const QQ_LYRIC_REPEAT_MS=4200;
const QQ_LYRIC_INPUT_MAX=192;
const FUTURE_CLOCK=1000, LINE_VISIBLE=3250, TRAIL_MS=2350, LINE_HISTORY=7*24*60*60_000;
const isoStamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u;
type LyricTrail=Readonly<{text:string;at:number;opacity:number;rise:number}>;
export type QqMusicDisplay=
  | Readonly<{state:'offline'|'idle'|'paused'|'unconfigured'}>
  | Readonly<{state:'playing';title:string;artist:string;line:string|null;lineAt:number|null;until:number;fixture:boolean;nextLine?:string;trail?:LyricTrail}>;
export type QqMusicCaptureDisplay=Readonly<{state:'idle'}>|Extract<QqMusicDisplay,{state:'playing'}>;
const unconfigured=Object.freeze({state:'unconfigured'} as const);
const offline:QqMusicDisplay=Object.freeze({state:'offline'});
const idle=Object.freeze({state:'idle'} as const);
const paused:QqMusicDisplay=Object.freeze({state:'paused'});
const row=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const field=(v:unknown,max:number)=>{const t=recordText(v,max);return isSafeLiveReply(t,max)?t:'';};
/** Scan the complete line first; never keep the prefix of an unsafe line. */
export function qqLyricText(value:unknown):string {
 const raw=recordText(value,QQ_LYRIC_INPUT_MAX);
 if(!isSafeLiveDisplayText(raw,QQ_LYRIC_INPUT_MAX))return '';
 if(raw.length<=QQ_LYRIC_MAX)return raw;
 let short='';
 for(const char of raw){
  if(short.length+char.length>QQ_LYRIC_MAX-1)break;
  short+=char;
 }
 return short.trimEnd()+'…';
}

/** Input from one named, trusted transport, never from scene/audience text. A
 * false playing flag without a positive pause marker is not a paused song. */
export function parseQqMusic(raw:unknown,now:number,expectedSource:string,fixture=false):QqMusicDisplay{
  const x=row(raw);
  if(!x||x.source!==expectedSource||typeof x.updatedAt!=='string'||!isoStamp.test(x.updatedAt))return offline;
  const stamp=Date.parse(x.updatedAt);
  if(!Number.isSafeInteger(stamp)||stamp>now+FUTURE_CLOCK||stamp<=now-QQ_MUSIC_TTL||typeof x.playing!=='boolean')return offline;
  if(!x.playing){
    if(x.reason==='qqmusic_not_running'&&(x.ok===true||x.ok===false))return idle;
    if(x.ok!==true)return offline;
    if(x.reason==='qqmusic_paused')return paused;
    if(x.reason!==null&&x.reason!=='qqmusic_idle'&&x.reason!=='qqmusic_stopped')return offline;
    return idle;
  }
  if(x.ok!==true||x.reason!==null)return offline;
  const title=field(x.title,48);
  if(!title)return offline;
  const line=qqLyricText(x.lyricsCurrentLine)||null;
  const next=line?qqLyricText(x.lyricsNextLine):'';
  return {state:'playing',title,artist:field(x.artist,30),line,lineAt:line?Math.min(now,stamp):null,
    until:Math.min(now,stamp)+QQ_MUSIC_TTL,fixture,...(next&&next!==line?{nextLine:next}:{})};
}

/** Only title, artist and the authorized current/optional next display lines cross the local capture boundary;
 * no URL, private account, full lyrics, path, album, timing or source handle. */
export function safeQqMusic(raw:unknown,now:number,allowFixture=false):QqMusicDisplay{
  const x=row(raw);
  if(!x)return offline;
  if(x.state==='unconfigured')return unconfigured;
  if(x.state==='idle')return idle;
  if(x.state==='paused')return paused;
  if(x.state!=='playing'||typeof x.until!=='number'||!Number.isSafeInteger(x.until)||x.until<=now||
    x.until>now+QQ_MUSIC_TTL||typeof x.fixture!=='boolean'||x.fixture&&!allowFixture)return offline;
  const title=field(x.title,48);
  if(!title)return offline;
  // Freshness belongs to the whole report. Keeping the original line time
  // across heartbeats lets a genuinely unchanged current line drift again.
  const lineAt=typeof x.lineAt==='number'&&Number.isSafeInteger(x.lineAt)&&x.lineAt<=now&&x.lineAt>now-LINE_HISTORY?x.lineAt:null;
  const line=lineAt===null?null:qqLyricText(x.line)||null;
  const next=line?qqLyricText(x.nextLine):'';
  const prior=row(x.trail),text=qqLyricText(prior?.text);
  const trail=line&&text&&text!==line&&typeof prior?.at==='number'&&Number.isSafeInteger(prior.at)&&
    prior.at<=now&&prior.at>now-TRAIL_MS&&typeof prior.opacity==='number'&&prior.opacity>0&&prior.opacity<=1&&
    typeof prior.rise==='number'&&prior.rise>=0&&prior.rise<=24
    ?{text,at:prior.at,opacity:prior.opacity,rise:prior.rise}:null;
  return {state:'playing',title,artist:field(x.artist,30),line,lineAt:line?lineAt:null,until:x.until,fixture:x.fixture,
    ...(trail?{trail}:{}),...(next&&next!==line?{nextLine:next}:{})};
}
function plume(lineAt:number,now:number,reduced:boolean){
  if(reduced)return {progress:0,opacity:1,rise:0};
  const age=(now-lineAt)%QQ_LYRIC_REPEAT_MS;
  if(age<0||age>=LINE_VISIBLE)return null;
  const progress=age/LINE_VISIBLE;
  return {progress,opacity:Math.min(1,age/270,(LINE_VISIBLE-age)/950),rise:22*(1-Math.pow(1-progress,1.35))};
}
/** The published canvas gets one neutral idle state. Configuration and
 * failed connection diagnostics belong only to the private office. */
export function publicQqMusic(raw:unknown,now:number,allowFixture=false):QqMusicCaptureDisplay{
  const v=safeQqMusic(raw,now,allowFixture);
  return v.state==='playing'?v:idle;
}
export function qqMusicHint(raw:unknown,locale:UiLocale,now:number){
  const q=QQ_MUSIC_COPY[locale],r=safeQqMusic(raw,now,true);
  return r.state==='unconfigured'?{label:q.brand+' · '+q.unconfigured,detail:q.setupTip}:
    r.state==='offline'?{label:q.brand+' · '+q.offline,detail:q.offlineTip}:null;
}
export function qqMusicLook(raw:unknown,locale:UiLocale,now:number,reduced:boolean,surface:'office'|'capture'='office'):RecordPresentation{
  const q=QQ_MUSIC_COPY[locale],r=surface==='capture'?publicQqMusic(raw,now,true):safeQqMusic(raw,now,true);
  if(!('title' in r))return {brand:q.brand,title:r.state==='paused'?q.paused:r.state==='idle'?q.idle:r.state==='unconfigured'?q.unconfigured:q.offline,
    notice:null,rehearsal:false,spinning:false,cue:null};
  const phase=r.line&&r.lineAt!==null?plume(r.lineAt,now,reduced):null;
  const old=!reduced?r.trail:undefined;
  const oldProgress=old?Math.min(1,(now-old.at)/TRAIL_MS):0;
  const lyricStrip=r.line?{current:r.line,...(r.nextLine?{next:r.nextLine}:{}),age:Math.max(0,now-(r.lineAt??now)),progress:reduced?1:Math.max(0,Math.min(1,(now-(r.lineAt??now))/2200))}:undefined;
  return {
    brand:q.brand,title:r.title,artist:r.artist,notice:r.fixture?q.fixture:null,
    rehearsal:r.fixture,spinning:!reduced,...(lyricStrip?{lyricStrip}:{}),
    cue:phase&&r.line?{ms:r.lineAt??0,text:r.line,...phase}:null,
    priorCue:old?{ms:old.at,text:old.text,progress:oldProgress,
      opacity:old.opacity*(1-oldProgress)*.86,rise:Math.min(35,old.rise+12*oldProgress)}:null,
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
        if(q.state==='playing'&&'title' in q&&old.state==='playing'&&'title' in old&&
          old.until>t&&q.title===old.title&&q.artist===old.artist&&q.line){
          if(q.line===old.line){
            this.state={...q,lineAt:old.lineAt,...(old.trail&&t-old.trail.at<TRAIL_MS?{trail:old.trail}:{})};
          }else{
            const prev=old.line&&old.lineAt!==null?plume(old.lineAt,t,false):null;
            this.state={...q,lineAt:t,...(prev&&prev.opacity>.05&&old.line?
              {trail:{at:t,text:old.line,opacity:prev.opacity,rise:prev.rise}}:{})};
          }
        }else this.state=q; // Not playing, no line or switched track: forget the old bubble.
      }).catch(()=>{if(session===this.epoch)this.state=offline;}).finally(()=>{if(session===this.epoch){this.ctl=null;this.queued=false;}});
    }
    return safeQqMusic(this.state,now,this.source?.fixture===true);
  }
  reset(){this.epoch++;this.ctl?.abort();this.ctl=null;this.queued=false;this.next=0;this.state=offline;}
}

/** One panel reader; only office views configured to stay active keep polling when hidden. */
export class QqMusicPanelPoll {
  private epoch=0;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private enabled=false;
  private readEpoch:number|null=null;
  private readonly visibility=()=>{
    if(!this.enabled)return;
    if(document.hidden&&!this.keepOffice){
      this.epoch++;if(this.timer!==null)clearTimeout(this.timer);
      this.timer=null;this.paint(offline);
    }else void this.poll();
  };
  constructor(private readonly read:Read,private readonly paint:(q:QqMusicDisplay)=>void,private readonly keepOffice=false){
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
    if(!this.enabled||document.hidden&&!this.keepOffice)return;
    const gen=this.epoch;if(this.readEpoch===gen)return;
    if(this.timer!==null){clearTimeout(this.timer);this.timer=null;}
    this.readEpoch=gen;
    try{const q=await this.read();if(gen===this.epoch&&this.enabled&&(this.keepOffice||!document.hidden))this.paint(safeQqMusic(q,Date.now()));}
    catch{if(gen===this.epoch&&this.enabled)this.paint(offline);}
    finally{if(this.readEpoch===gen)this.readEpoch=null;
      if(gen===this.epoch&&this.enabled&&(this.keepOffice||!document.hidden))this.timer=setTimeout(()=>void this.poll(),QQ_MUSIC_INTERVAL);}
  }
  close(){this.show(false);document.removeEventListener('visibilitychange',this.visibility);}
}
