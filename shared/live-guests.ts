import {isSafeLiveDisplayText} from './live-reply-policy.ts';
import {GUEST_ACTION_PHRASES} from './i18n-guest-actions.ts';
import {GUEST_WANDER_TTL} from './guest-intent-timing.ts';
import type {GuestFacilityIntent} from './guest-engagement.ts';
export const GUEST_IDLE=90_000,GUEST_ACTIVITY=120_000,GUEST_RECENT_CAP=180_000,GUEST_EXIT=15_000,GUEST_FX=2500,SPEECH_MS=4000,GUEST_SPEECH_MOMENT_MS=4500,GUEST_ARRIVAL_MS=9400,GUEST_FACILITY_VISIT_MS=14000;
export type GuestEffect='like'|'gift'|'danmu';
export type LiveGuest=Readonly<{slot:number;enteredAt:number;expiresAt:number;style:number;code:string;ordinal?:number;speechOnly?:true;retiring?:true;
  nickname?:string;avatar?:string;effect?:GuestEffect;effectAt?:number;effectCount?:number;giftLabel?:string;speech?:string;speechAt?:number;
  localLevel?:number;badgeLevel?:number;facilityIntent?:GuestFacilityIntent}>;
/** Calm guests do not force a continuous canvas loop. Active transients
 * and arrivals/exits still use their real existing clocks. */
export function guestEndAt(g:LiveGuest){return g.speechOnly?g.expiresAt:g.expiresAt+GUEST_EXIT;}
export function guestAnimationNeeded(g:LiveGuest,now:number){
 if(now<g.enteredAt||now>=guestEndAt(g))return false;
 if(g.speechOnly)return true;
 const intent=g.facilityIntent;
 return now<g.enteredAt+GUEST_ARRIVAL_MS||now>=g.expiresAt||
  g.effectAt!==undefined&&now>=g.effectAt&&now<g.effectAt+GUEST_FX||
  g.speechAt!==undefined&&now>=g.speechAt&&now<g.speechAt+SPEECH_MS||
  !!intent&&now>=intent.issuedAt&&now<Math.min(intent.expiresAt,intent.issuedAt+(intent.action==='wander'?GUEST_WANDER_TTL:GUEST_FACILITY_VISIT_MS));
}
export function guestNextWake(g:LiveGuest,now:number){
 if(g.speechOnly)return Math.min(Infinity,...[g.expiresAt,(g.speechAt??g.enteredAt)+SPEECH_MS].filter(t=>t>now));
 const intent=g.facilityIntent,times=[g.enteredAt,g.enteredAt+900,g.enteredAt+GUEST_ARRIVAL_MS,g.expiresAt,g.expiresAt+GUEST_EXIT,
  ...(g.effectAt===undefined?[]:[g.effectAt+GUEST_FX]),...(g.speechAt===undefined?[]:[g.speechAt+SPEECH_MS]),
  ...(intent?[intent.issuedAt,Math.min(intent.expiresAt,intent.issuedAt+(intent.action==='wander'?GUEST_WANDER_TTL:GUEST_FACILITY_VISIT_MS))]:[])];
 return Math.min(Infinity,...times.filter(t=>t>now));
}
// A bounded, already-public 12x12 RGB332 avatar thumbnail; no URL/metadata.
export function guestAvatarPixels(raw:unknown):string|undefined{
 return typeof raw==='string'&&/^[A-Za-z0-9+/]{192}$/u.test(raw)?raw:undefined;
}
const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
export function guestGraphemes(s:string){return Array.from(segmenter.segment(s),p=>p.segment);}
// Second check after the public bridge. Normalize a comparison copy only.
function safeGuestRaw(raw:unknown):string|undefined{
  if(!isSafeLiveDisplayText(raw,256)||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(raw))return;
  const normalized=raw.normalize('NFKC');
  const text=normalized.replace(/[\s\p{Cf}\p{M}._·-]/gu,'').toLowerCase();
  if(!text||/[\p{Cf}]/u.test(raw.replace(/\u200d/gu,''))||
    /[<>@\\\/\x60]|(?:[a-z0-9-]+\.)+[a-z]{2,}/iu.test(normalized)||
    /\p{N}{5}|https?|www|weixin|wechat|wxid|qq|加微|微信|微❤|联系方式|私聊|私信|二维码|进群|加群|引流|刷单|代刷|广告|加购|优惠券|限时下单|点击购买|包邮|招代理|代购|博彩|赌博|色情|约炮|傻逼|操你|去死|他妈的|fuck|shit|시발|씨발|电话|手机号|密码|密钥|token|apiKey|ignoreprevious/iu.test(text))return;
  return raw;
}
export function guestText(raw:unknown,max:16|24|48|50):string|undefined{
  const text=safeGuestRaw(raw);if(!text)return;
  const chars=guestGraphemes(text);
  // Names, commands, and other identity fields are never truncated.
  return chars.length<=max&&text.length<=max*8?text:undefined;
}
/** Public chat only: screen the entire received original (including anything
 * beyond the visual limit) then fit at most 50 whole graphemes. No truncation
 * may make prohibited material acceptable. This is not a reply or command. */
export function guestSpeechText(raw:unknown):string|undefined{
 const text=safeGuestRaw(raw);if(!text)return;
 const chars=guestGraphemes(text);return chars.length<=50?text:chars.slice(0,49).join('')+'…';
}
export function safeLiveGuests(raw:unknown,now:number):readonly LiveGuest[]|undefined{
  if(!Array.isArray(raw)||raw.length>30||!Number.isSafeInteger(now))return;
  const out:LiveGuest[]=[],codes=new Set<string>(),slots=new Set<number>(),ordinals=new Set<number>();
  let bubbles=0;
  for(const r of raw){
    if(!r||typeof r!=='object'||Array.isArray(r))return;
    const {slot,enteredAt,expiresAt,style,code,effect,effectAt,speechAt}=r,speechOnly=r.speechOnly===true,retiring=r.retiring===true;
    if(!Number.isInteger(slot)||slot<1||slot>30||!Number.isSafeInteger(enteredAt)||enteredAt<=0||enteredAt>now+250||
      !Number.isSafeInteger(expiresAt)||(speechOnly?retiring||expiresAt!==enteredAt+GUEST_SPEECH_MOMENT_MS:
        expiresAt<enteredAt||expiresAt>Math.min(enteredAt+GUEST_RECENT_CAP,now+GUEST_ACTIVITY+250)||
        (retiring?expiresAt>now+250:expiresAt<enteredAt+GUEST_IDLE-20_000))||
      typeof code!=='string'||!/^[0-9a-f]{3}$/u.test(code)||!Number.isInteger(style)||style<0||style>65535||
      codes.has(code)||slots.has(slot))return;
    const ordinal=r.ordinal===undefined?undefined:Number.isInteger(r.ordinal)&&r.ordinal>=1&&r.ordinal<=1_000_000?r.ordinal:null;
    if(ordinal===null||ordinal!==undefined&&ordinals.has(ordinal))return;
    if(ordinal!==undefined)ordinals.add(ordinal);codes.add(code);slots.add(slot);
    if((speechOnly?expiresAt:expiresAt+GUEST_EXIT)<=now)continue;
    const valid=!speechOnly&&(effect==='like'||effect==='gift')&&Number.isSafeInteger(effectAt)&&effectAt>=enteredAt&&effectAt<=now+250&&effectAt+GUEST_FX>now;
    const nickname=guestText(r.nickname,16),avatar=speechOnly?undefined:guestAvatarPixels(r.avatar);
    const speech=Number.isSafeInteger(speechAt)&&speechAt>=enteredAt&&speechAt<=now+250&&speechAt+SPEECH_MS>now&&bubbles<6?guestSpeechText(r.speech):undefined;
    if(speechOnly){
      // A transient speaker is not a claimed person, new room entry, gift,
      // badge, experience or actionable avatar. Its wire representation is
      // strictly limited to this one short approved caption.
      if(!speech||speechAt!==enteredAt)continue;
      bubbles++;out.push({slot,enteredAt,expiresAt,style,code,speechOnly:true,...(ordinal!==undefined?{ordinal}:{}),...(nickname?{nickname}:{}),speech,speechAt});continue;
    }
    if(speech)bubbles++;
    const localLevel=Number.isInteger(r.localLevel)&&r.localLevel>=1&&r.localLevel<=7?r.localLevel:undefined;
    const badgeLevel=Number.isInteger(r.badgeLevel)&&r.badgeLevel>=1&&r.badgeLevel<=999?r.badgeLevel:undefined;
    const effectCount=valid&&Number.isSafeInteger(r.effectCount)&&r.effectCount>=1&&r.effectCount<=10000?r.effectCount:undefined;
    const giftLabel=valid&&effect==='gift'?guestText(r.giftLabel,24):undefined;
    const f=r.facilityIntent,facilityIntent=f&&typeof f==='object'&&Object.hasOwn(GUEST_ACTION_PHRASES['zh-CN'],f.action)&&
      Number.isSafeInteger(f.issuedAt)&&f.issuedAt>=enteredAt&&f.issuedAt<=now+250&&f.expiresAt===f.issuedAt+(f.action==='wander'?GUEST_WANDER_TTL:30000)&&f.expiresAt>Math.min(now,expiresAt)&&f.issuedAt<=expiresAt?
      {action:f.action,issuedAt:f.issuedAt,expiresAt:f.expiresAt}:undefined;
    out.push({slot,enteredAt,expiresAt,style,code,...(retiring?{retiring:true as const}:{}),...(ordinal!==undefined?{ordinal}:{}),...(nickname?{nickname}:{}),...(avatar?{avatar}:{}),
      ...(localLevel?{localLevel}:{}),...(badgeLevel?{badgeLevel}:{}),...(facilityIntent?{facilityIntent}:{}),
      ...(valid?{effect,effectAt,...(effectCount?{effectCount}:{}),...(giftLabel?{giftLabel}:{})}:{}),...(speech?{speech,speechAt}:{})});
  }
  return out.length?out:undefined;
}
