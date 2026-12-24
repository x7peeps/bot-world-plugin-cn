import {GUEST_EXIT,GUEST_IDLE,GUEST_FX,safeLiveGuests,type GuestEffect,type LiveGuest} from '../shared/live-guests.ts';
import {RoomGuestEngagement,type GuestEngagementSignal,type GuestFacilityIntent} from '../shared/guest-engagement.ts';

// Address validation stays in localReactionUrl; no additional endpoint or default.
export const GUEST_PORT=18_793;
export type GuestSignal={key:string;kind:'enter'|'follow'|'share'|GuestEffect;nickname?:string|null;avatar?:string|null;speech?:string;
  engagement?:GuestEngagementSignal;badgeLevel?:number|null;effectCount?:number;giftLabel?:string;actionText?:string};
type Pending={at:number;speech?:string;speechAt?:number;nickname?:string;avatar?:string;effect?:GuestEffect;effectAt?:number;effectCount?:number;giftLabel?:string;localLevel?:number;badgeLevel?:number;facilityIntent?:GuestFacilityIntent};
function look(alias:string){
  let n=2166136261;
  for(const c of alias)n=Math.imul(n^c.charCodeAt(0),16777619);
  n^=n>>>16;
  return {style:n&65535,tag:(n>>>16)&4095};
}
/** Memory only. Admission is paced on projection, never a burst. */
export class GuestRoster{
  private present=new Map<string,LiveGuest>();
  private readonly engagement=new RoomGuestEngagement();
  private queue=new Map<string,Pending>();
  private nextAt=0;
  private since:number|null=null;
  capacity:20|30=20;
  get enabled(){return this.since!==null;}
  open(now:number,capacity:20|30){
    if(this.enabled)return this.capacity===capacity;
    this.capacity=capacity;this.since=now;this.nextAt=now;this.engagement.start(now);return true;
  }
  close(){
    this.present.clear();this.queue.clear();this.engagement.stop();this.since=null;this.capacity=20;
  }
  /** A private operator's departure cannot retain permission to identify guests. */
  anonymize(){
    for(const [key,{nickname,avatar,speech,speechAt,badgeLevel,giftLabel,...guest}] of this.present)this.present.set(key,guest);
    for(const [key,{nickname,avatar,speech,speechAt,badgeLevel,giftLabel,...waiting}] of this.queue)this.queue.set(key,waiting);
  }
  accept(event:GuestSignal,at:number,now:number){
    if(this.since===null||at<=this.since)return;
    const verified=event.engagement?.stableViewer===true&&event.engagement.viewerAlias===event.key&&/^[0-9a-f]{16,64}$/u.test(event.key);
    if(!verified&&!/^[a-f0-9]{12}$/iu.test(event.key))return;
    const key=event.key.toLowerCase(),{kind,nickname,avatar,speech,badgeLevel,effectCount,giftLabel}=event;
    const p=this.present.get(key),waiting=this.queue.get(key);
    if(!(p&&p.expiresAt+GUEST_EXIT>now)&&!waiting&&kind!=='enter')return;
    const progress=verified?this.engagement.offer(event.engagement!,now):null;
    const intent=verified&&progress&&kind==='danmu'&&p&&event.actionText?this.engagement.intent(event.engagement!,event.actionText,now):null;
    const name={...(nickname===undefined?{}:{nickname:nickname??undefined}),...(avatar===undefined?{}:{avatar:avatar??undefined}),
      ...(badgeLevel===undefined?{}:{badgeLevel:badgeLevel??undefined}),...(progress?{localLevel:progress.level}:{}),...(intent?{facilityIntent:intent}:{})};
    const effect:Partial<Pick<LiveGuest,'effect'|'effectAt'|'effectCount'|'giftLabel'>>=kind==='like'||kind==='gift'?{effect:kind,effectAt:now,effectCount,giftLabel}:{};
    if(p&&p.expiresAt+GUEST_EXIT>now){
      this.present.delete(key);
      const say=kind==='danmu'&&speech&&now-(p.speechAt??-Infinity)>=2000;
      this.present.set(key,{...p,...name,expiresAt:now+GUEST_IDLE,
        ...effect,
        ...(say?{speech,speechAt:now}:kind==='danmu'&&!speech?{speech:undefined,speechAt:undefined}:{})});
      return;
    }
    if(kind!=='enter'&&!waiting)return;
    if(!waiting&&this.queue.size>=this.capacity)this.queue.delete(this.queue.keys().next().value!);
    this.queue.set(key,{...waiting,...name,at:now,
      ...(speech&&kind==='danmu'&&now-(waiting?.speechAt??-Infinity)>=2000?{speech,speechAt:now}:kind==='danmu'&&!speech?{speech:undefined,speechAt:undefined}:{}),...effect});
  }
  read(now:number){
    if(!this.enabled)return;
    for(const [k,p] of this.present)if(p.expiresAt+GUEST_EXIT<=now)this.present.delete(k);
    for(const [key,p] of this.queue){
      if(now-p.at>20000){this.queue.delete(key);continue;}
      if(now<this.nextAt)break;
      this.queue.delete(key);
      if(this.present.size>=this.capacity)this.present.delete(this.present.keys().next().value!);
      const used=[...this.present.values()];
      let slot=1;
      while(used.some(g=>g.slot===slot))slot++;
      const {style,tag}=look(key);
      let code=tag.toString(16).padStart(3,'0'),step=0;
      while(used.some(g=>g.code===code))code=((tag+(++step))%4096).toString(16).padStart(3,'0');
      this.present.set(key,{slot,style,code,enteredAt:now,expiresAt:now+GUEST_IDLE,nickname:p.nickname,avatar:p.avatar,localLevel:p.localLevel,badgeLevel:p.badgeLevel,facilityIntent:p.facilityIntent,
        ...(p.speech&&p.speechAt!==undefined&&now-p.speechAt<2000?{speech:p.speech,speechAt:now}:{}),
        ...(p.effect&&p.effectAt!==undefined&&now-p.effectAt<GUEST_FX?{effect:p.effect,effectAt:now,effectCount:p.effectCount,giftLabel:p.giftLabel}:{})});
      this.nextAt=now+550;
      break;
    }
    return safeLiveGuests([...this.present.values()].reverse(),now);
  }
}
