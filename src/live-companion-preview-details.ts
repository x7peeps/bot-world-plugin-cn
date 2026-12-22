import {recordText} from '../shared/record-player.ts';
import {scrubAll} from './redact.ts';
type Json=Record<string,unknown>;
const TRACK=/^[a-zA-Z0-9_:\p{Script=Han}-]{1,64}$/u;
const SHA=/^[0-9a-f]{64}$/u;
const EVENT=/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/u;
const unsafe=/执行|\b(?:sudo|curl|chmod|bash|terminal|shell|token|password)\b|密码|令牌|隐私|手机号|微信|二维码|\b(?:https?|www)\b|개인정보|비밀번호|명령|[\/\\<>]/iu;
const kindSet=['feature','bug','ux','praise','other'] as const;
type FeedbackKind=typeof kindSet[number];
type SongIntent='request_song'|'ask_song';
type Grant={id:string;title:string;sha256:string};
type Song={id:string;title:string;durationSec:number;lrcAvailable:boolean};
export type PreviewDetails=Readonly<{
  catalog:readonly Song[]|null;requests:readonly {intent:SongIntent;title:string;matchedCount:number}[];
  feedback:readonly {kind:FeedbackKind;text:string}[];
  archive:Readonly<{total:number;approved:number;songRequests:number;feedback:number}>|null;
}>;
const obj=(v:unknown):Json|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Json:null;
const preview=(v:Json|null)=>v?.ok===true&&v.mode==='preview_offline';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=10_000_000;
function reviewedText(v:unknown,max:number){
  return typeof v==='string'&&scrubAll(v)===v&&!unsafe.test(v.normalize('NFKC'))?recordText(v,max):'';
}
function extractCatalog(o:Json|null,grants:readonly Grant[]){
  if(!o||!preview(o)||o.recordingEnabled!==false||!Array.isArray(o.items)||o.items.length>512||o.count!==o.items.length)return null;
  const verified=new Map(grants.slice(0,512).map(g=>[g.id,g])),ids=new Set<string>(),songs:Song[]=[];
  for(const val of o.items){
    const r=obj(val);
    if(!r||typeof r.trackId!=='string'||!TRACK.test(r.trackId)||ids.has(r.trackId)||typeof r.sha256!=='string'||!SHA.test(r.sha256)||
      r.licenseScope!=='2_better_owned'||r.liveAllowed!==true||!Array.isArray(r.allowedUse)||r.allowedUse.length!==2||
      !r.allowedUse.includes('live')||!r.allowedUse.includes('24h_replay')||
      typeof r.durationSec!=='number'||!Number.isFinite(r.durationSec)||r.durationSec<=0||r.durationSec>7200||
      typeof r.lrcAvailable!=='boolean')continue;
    const grant=verified.get(r.trackId),title=recordText(grant?.title,48);
    if(!grant||grant.sha256!==r.sha256||!title)continue;
    ids.add(r.trackId);songs.push({id:r.trackId,title,durationSec:r.durationSec,lrcAvailable:r.lrcAvailable});
  }
  return songs;
}
function previewItems(o:Json|null){
  if(!o||!preview(o)||!Array.isArray(o.items)||o.items.length>50)return [];
  const seen=new Set<string>();
  return o.items.flatMap(v=>{
    const r=obj(v);
    if(!r||r.isPreview!==true||typeof r.eventId!=='string'||!EVENT.test(r.eventId)||seen.has(r.eventId)||
      !Array.isArray(r.riskTags)||r.riskTags.length!==0)return [];
    seen.add(r.eventId);return [r];
  }).slice(0,20);
}
export function decodeCompanionExtras(music:Json|null,song:Json|null,stats:Json|null,feedback:Json|null,grants:readonly Grant[]):PreviewDetails{
  const catalog=extractCatalog(music,grants), mapped=new Set(catalog?.map(x=>x.id));
  const requests:PreviewDetails['requests']=previewItems(song).flatMap(row=>{
    const intent=row.songIntent;
    if(row.songRequested!==true||(intent!=='request_song'&&intent!=='ask_song'))return [];
    const title=reviewedText(row.guessedTitle,32);
    if(!title&&intent!=='ask_song')return [];
    const matches=Array.isArray(row.matchedCatalogIds)?new Set(row.matchedCatalogIds.slice(0,20).filter(id=>typeof id==='string'&&mapped.has(id))):new Set();
    return [{title,intent,matchedCount:matches.size}];
  });
  const suggestions:PreviewDetails['feedback']=previewItems(feedback).flatMap(row=>{
    if(row.productFeedback!==true||row.feedbackTarget!=='botworld_cn'||!kindSet.includes(row.suggestionIntent as FeedbackKind)||
      (row.confidence!=='high'&&row.confidence!=='medium'))return [];
    const text=reviewedText(row.feedbackExcerpt,80);
    return text?[{kind:row.suggestionIntent as FeedbackKind,text}]:[];
  });
  const archive=stats&&preview(stats)&&stats.isPreview===true&&stats.recordingEnabled===false&&count(stats.totalDanmu)&&
    count(stats.approvedCount)&&count(stats.songRequestCount)&&count(stats.productFeedbackCount)?
    {total:stats.totalDanmu,approved:stats.approvedCount,songRequests:stats.songRequestCount,feedback:stats.productFeedbackCount}:null;
  return {catalog,requests,archive,feedback:suggestions};
}
