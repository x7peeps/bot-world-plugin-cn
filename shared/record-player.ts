import {RECORD_COPY} from './i18n-record-player.ts';
import type {UiLocale} from '../src/types.ts';
export const RECORD_VISIT_POSITION=[943,686] as const;
export const RECORD_POSITION={x:990,y:692,width:62,height:50} as const;
export function isRecordPlayerPoint(x:number,y:number){
  return Math.abs(x-RECORD_POSITION.x)<=35&&y>=RECORD_POSITION.y-47&&y<=RECORD_POSITION.y+29;
}
export type LyricCue=Readonly<{ms:number;text:string}>;
export type RecordLyricBubble=LyricCue&{progress:number;opacity:number;rise?:number};
export type RecordPresentation=Readonly<{title:string;brand:string;artist?:string;notice:string|null;rehearsal:boolean;spinning:boolean;cue:RecordLyricBubble|null;priorCue?:RecordLyricBubble|null}>;
type Projection={privateAllowed:boolean;published:boolean;locale:UiLocale;reduced:boolean};
const textUnsafe=/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]|(?:[a-z]+:\/\/)|(?:^|\s)\/(?:Users|home|tmp)\/|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu;
const itemId=/^[a-zA-Z0-9_:\p{Script=Han}-]{1,64}$/u;
const object=(o:unknown):Record<string,unknown>|null=>!!o&&typeof o==='object'&&!Array.isArray(o)?o as Record<string,unknown>:null;
export function recordText(value:unknown,max:number){
  if(typeof value!=='string'||value.length>max*2||textUnsafe.test(value))return '';
  const s=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return Array.from(s).length<=max?s:'';
}
function timeOf(m:string,s:string,part:string|undefined){
  const value=Number(m)*60_000+Number(s)*1000+Number((part??'').padEnd(3,'0'));
  return Number(s)<60&&value<=7_200_000?value:null;
}
/** LRC only. Untimed / invalid lines never become timed text. Nothing in a lyric controls the renderer. */
export function parseRecordLrc(raw:string):readonly LyricCue[]{
  if(typeof raw!=='string'||raw.length>48_000)return [];
  const values:LyricCue[]=[];
  for(const l of raw.replace(/^\ufeff/,'').split(/\r?\n/u).slice(0,550)){
    let rest=l;
    const stamps:number[]=[];
    for(let j=0;j<4;j++){
      const hit=/^\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/u.exec(rest);
      if(!hit)break;
      const ms=timeOf(hit[1],hit[2],hit[3]);
      if(ms!==null)stamps.push(ms);
      rest=rest.slice(hit[0].length);
    }
    const text=stamps.length&&recordText(rest,46);
    if(text)for(const ms of stamps)values.push({ms,text});
  }
  values.sort((a,b)=>a.ms-b.ms);
  const results:LyricCue[]=[];
  for(const v of values){
    if(results.length&&v.ms-results[results.length-1].ms<1800)continue;
    results.push(v);if(results.length>=256)break;
  }
  return results;
}
export function recordCueAt(cues:readonly LyricCue[],at:number){
  if(!Number.isFinite(at)||at<0||at>7_200_000||cues.length>256||
    cues.some(c=>!c||typeof c.ms!=='number'||!Number.isSafeInteger(c.ms)||c.ms<0||c.ms>7_200_000))return null;
  let l=0,r=cues.length;
  while(l<r){const n=(l+r)>>>1;if(cues[n].ms<=at)l=n+1;else r=n;}
  const row=cues[l-1];
  if(!row||at-row.ms>3700)return null;
  const text=recordText(row.text,46);
  if(!text)return null;
  const age=at-row.ms,progress=Math.max(0,Math.min(1,age/3700));
  return {ms:row.ms,text,progress,opacity:Math.max(0,Math.min(1,age/250,(3700-age)/750))};
}
/** No candidate or QQ text is ever eligible for the capture projection. */
export function recordLook(raw:unknown,opt:Projection):RecordPresentation{
  const words=RECORD_COPY[opt.locale],r=object(raw);
  const standby={brand:opt.published?'2_better Music':words.qq,title:opt.published?words.mute:words.standby,
    notice:null,rehearsal:false,spinning:false,cue:null};
  if(opt.published||!opt.privateAllowed||!r)return standby;
  const scope=r.scope;
  if(scope!=='candidate'&&scope!=='qq'&&scope!=='fixture')return standby;
  const title=recordText(r.title,48);if(!title)return standby;
  const draft=scope!=='qq';
  return {
    brand:draft?'2_better Music':words.qq,title,spinning:!opt.reduced&&r.active===true,
    notice:scope==='fixture'?words.demo:scope==='candidate'?words.draft:r.active===true&&!Array.isArray(r.cues)?words.quiet:null,
    rehearsal:draft,
    cue:Array.isArray(r.cues)?recordCueAt(r.cues as LyricCue[],
      typeof r.started==='number'?Math.max(0,Date.now()-r.started):typeof r.atMs==='number'?r.atMs:-1):null,
  };
}
export type RecordCandidate=Readonly<{id:string;title:string;instrumental:boolean;lrcAvailable:boolean}>;
/** Accepts a metadata inventory; strips absolute paths, hashes, filenames, and accounts. */
export function localCandidateTracks(raw:unknown,source:'candidate'|'expanded'|'approved'='candidate'):readonly RecordCandidate[]{
  const top=object(raw), rows=source==='expanded'?top?.candidates:top?.tracks;
  if(!Array.isArray(rows)||rows.length>512)return [];
  const seen=new Set<string>();
  return rows.flatMap((v,i)=>{
    const row=object(v);if(!row||typeof row.instrumental!=='boolean'||typeof row.sha256!=='string'||!/^[0-9a-f]{64}$/u.test(row.sha256)||seen.has(row.sha256))return [];
    const title=recordText(row.title,48);if(!title)return [];
    seen.add(row.sha256);return [{id:source+'-'+i,title,instrumental:row.instrumental,lrcAvailable:typeof row.lrc_path==='string'&&row.lrc_path.length>0}];
  });
}
/** Proof is supplied by a separately verified connector, not by a viewer or an unreviewed inventory. */
export function verifiedLiveTrack(catalog:unknown,verifiedProof:unknown,id:string){
  const list=object(catalog)?.live_whitelist, row=object(verifiedProof);
  if(!itemId.test(id)||!Array.isArray(list)||list.length>512||!list.some(x=>x===id)||!row||row.id!==id||
    row.licenseScope!=='2_better_owned'||row.liveAllowed!==true||typeof row.confirmedBy!=='string'||!itemId.test(row.confirmedBy)||
    typeof row.confirmedAt!=='number'||!Number.isSafeInteger(row.confirmedAt)||row.confirmedAt<=0||
    !Array.isArray(row.scopes)||!['stream','replay24h'].every(scope=>(row.scopes as string[]).includes(scope)))return null;
  const title=recordText(row.title,48);
  return title?{id,title}:null;
}

export function recordGesture(visit:{phase:string;kind:string;progress:number;time:number}|undefined,reduced:boolean){
  if(visit?.kind!=='records'||visit.phase!=='action')return null;
  if(reduced)return {press:.4,turn:0};
  const p=visit.progress;
  const press=Math.max(0,1-Math.abs(p-.31)/.15)+.65*Math.max(0,1-Math.abs(p-.77)/.10);
  return {press,turn:p>.32&&p<.84?visit.time*3:0};
}

/** A manual suggestion only. Respect authored order, complete a pass, and stop after two uses. */
export function suggestAuthorizedNext(ordered:readonly string[],counts:ReadonlyMap<string,number>){
  const tracks=[...new Set(ordered.filter(s=>itemId.test(s)))].slice(0,512);
  return tracks.find(id=>(counts.get(id)??0)===0)??tracks.find(id=>counts.get(id)===1)??null;
}
