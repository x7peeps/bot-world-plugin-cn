import {guestText} from './live-guests.ts';
import {GUEST_ACTION_PHRASES,GUEST_ROLE_ACTION_PHRASES,GUEST_WANDER_ALIASES} from './i18n-guest-actions.ts';
import {GUEST_WANDER_TTL,GUEST_WANDER_COOLDOWN} from './guest-intent-timing.ts';
import {THANKS_KINDS,type ThanksKind} from './room-thanks.ts';

export type GuestFacilityAction=keyof typeof GUEST_ACTION_PHRASES['zh-CN'];
export type GuestProgress=Readonly<{level:number;scale:number}>;
export type GuestEngagementSignal=Readonly<{eventId:string;at:number;kind:ThanksKind;stableViewer?:true;viewerAlias?:string}>;
export type GuestFacilityIntent=Readonly<{action:GuestFacilityAction;issuedAt:number;expiresAt:number}>;
const tiers=[[0,.62],[1,.68],[5,.74],[20,.80],[50,.86],[100,.92],[300,.98]] as const;
const fresh=18_000,maxViewers=256,maxEvents=2048,interval=60_000,actionGap=14_000,actionTtl=30_000;
export {GUEST_WANDER_TTL,GUEST_WANDER_COOLDOWN};
const identity=(e:GuestEngagementSignal)=>e.stableViewer===true&&typeof e.viewerAlias==='string'&&/^[0-9a-f]{16,64}$/u.test(e.viewerAlias)?e.viewerAlias:null;
const valid=(e:GuestEngagementSignal,now:number,opened:number)=>THANKS_KINDS.includes(e.kind)&&
 Number.isSafeInteger(now)&&Number.isSafeInteger(e.at)&&e.at>opened&&e.at<=now+250&&now-e.at<fresh&&
 typeof e.eventId==='string'&&new RegExp('^ax-'+(e.kind==='danmu'?'dm':e.kind)+'-\\d{5,12}$','u').test(e.eventId);
export function guestScaleForLevel(level:unknown):number{
 return typeof level==='number'&&Number.isInteger(level)&&level>=1&&level<=7?tiers[level-1][1]:.62;
}
export function guestProgress(xp:number):GuestProgress{
 const n=Number.isSafeInteger(xp)?Math.max(0,Math.min(300,xp)):0;
 let i=0;while(i+1<tiers.length&&n>=tiers[i+1][0])i++;
 return {level:i+1,scale:tiers[i][1]};
}
/** A platform public badge is not the local room participation level. */
export function publicGuestBadgeLevel(raw:unknown,approved:boolean):number|undefined{
 return approved&&typeof raw==='number'&&Number.isSafeInteger(raw)&&raw>=1&&raw<=999?raw:undefined;
}
export function readGuestFacilityIntent(raw:unknown):GuestFacilityAction|null{
 const exact=guestText(raw,48);
 if(!exact)return null;
 if(Object.values(GUEST_WANDER_ALIASES).some(list=>(list as readonly string[]).includes(exact)))return 'wander';
 for(const choices of [...Object.values(GUEST_ACTION_PHRASES),...Object.values(GUEST_ROLE_ACTION_PHRASES)]){
  for(const [action,text] of Object.entries(choices))if(exact===text)return action as GuestFacilityAction;
 }
 return null;
}
/** Unweighted local participation only. All valid event types contribute
 * equally, at most once per stable verified viewer per minute. Gift prices,
 * item counts, gift names, and platform ranks cannot change this progression.
 * Exact intents can target only an accepted danmu event of the same viewer;
 * this produces a local enum for the existing map, not an RPC or tool action.
 * A caller still must find a current matching on-map guest and reachable
 * unoccupied physical position. */
export class RoomGuestEngagement{
 private opened=Infinity;
 private profiles=new Map<string,{xp:number;last:number;actionAt:number;holdUntil:number}>();
 private events=new Map<string,{alias:string;kind:ThanksKind;at:number;used:boolean}>();
 start(at:number){this.stop();if(Number.isSafeInteger(at))this.opened=at;}
 stop(){this.opened=Infinity;this.profiles.clear();this.events.clear();}
 private prune(now:number){for(const [id,e] of this.events)if(now-e.at>=fresh)this.events.delete(id);}
 progress(alias:string):GuestProgress|null{const p=this.profiles.get(alias);return p?guestProgress(p.xp):null;}
 offer(e:GuestEngagementSignal,now:number):GuestProgress|null{
  const key=identity(e);
  if(!key||!valid(e,now,this.opened))return null;
  this.prune(now);
  if(this.events.has(e.eventId)||this.events.size>=maxEvents)return null;
  let p=this.profiles.get(key);
  if(!p){if(this.profiles.size>=maxViewers)return null;p={xp:0,last:-Infinity,actionAt:-Infinity,holdUntil:-Infinity};this.profiles.set(key,p);}
  this.events.set(e.eventId,{alias:key,kind:e.kind,at:e.at,used:false});
  if(now-p.last>=interval){p.last=now;p.xp=Math.min(300,p.xp+1);}
  return guestProgress(p.xp);
 }
 intent(e:GuestEngagementSignal,raw:unknown,now:number):GuestFacilityIntent|null{
  const key=identity(e),action=readGuestFacilityIntent(raw);
  if(!key||!action||e.kind!=='danmu'||!valid(e,now,this.opened))return null;
  const seen=this.events.get(e.eventId),p=this.profiles.get(key);
  if(!seen||seen.used||seen.alias!==key||seen.at!==e.at||seen.kind!=='danmu'||!p)return null;
  seen.used=true;
  if(now-p.actionAt<actionGap||now<p.holdUntil)return null;
  p.actionAt=now;if(action==='wander')p.holdUntil=now+GUEST_WANDER_COOLDOWN;
  return {action,issuedAt:now,expiresAt:now+(action==='wander'?GUEST_WANDER_TTL:actionTtl)};
 }
}
