import {recordText} from '../shared/record-player.ts';
import {scrubAll} from './redact.ts';
type Json=Record<string,unknown>;
const EVENT=/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/u;
const unsafe=/执行|\b(?:sudo|curl|chmod|bash|terminal|shell|token|password)\b|密码|令牌|隐私|手机号|微信|二维码|\b(?:https?|www)\b|개인정보|비밀번호|명령|[\/\\<>]/iu;
const kindSet=['feature','bug','ux','praise','other'] as const;
type FeedbackKind=typeof kindSet[number];
type SongIntent='request_song'|'ask_song';
export type PreviewDetails=Readonly<{
  requests:readonly {intent:SongIntent;title:string}[];
  feedback:readonly {kind:FeedbackKind;text:string}[];
  archive:Readonly<{total:number;approved:number;songRequests:number;feedback:number}>|null;
}>;
const obj=(v:unknown):Json|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Json:null;
const preview=(v:Json|null)=>v?.ok===true&&v.mode==='preview_offline';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=10_000_000;
function reviewedText(v:unknown,max:number){
  return typeof v==='string'&&scrubAll(v)===v&&!unsafe.test(v.normalize('NFKC'))?recordText(v,max):'';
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
export function decodeCompanionExtras(song:Json|null,stats:Json|null,feedback:Json|null):PreviewDetails{
  const requests:PreviewDetails['requests']=previewItems(song).flatMap(row=>{
    const intent=row.songIntent;
    if(row.songRequested!==true||(intent!=='request_song'&&intent!=='ask_song'))return [];
    const title=reviewedText(row.guessedTitle,32);
    if(!title&&intent!=='ask_song')return [];
    return [{title,intent}];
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
  return {requests,archive,feedback:suggestions};
}
