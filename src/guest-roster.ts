import {GUEST_IDLE,GUEST_FX,GUEST_SPEECH_MOMENT_MS,SPEECH_MS,guestEndAt,guestSpeechText,guestText,safeLiveGuests,type GuestEffect,type LiveGuest} from '../shared/live-guests.ts';
import {RoomGuestEngagement,type GuestEngagementSignal,type GuestFacilityIntent} from '../shared/guest-engagement.ts';

// Address validation stays in localReactionUrl; no additional endpoint or default.
export const GUEST_PORT=18_793;
export type GuestSignal={key:string;kind:'enter'|'follow'|'share'|GuestEffect;nickname?:string|null;avatar?:string|null;speech?:string;
  engagement?:GuestEngagementSignal;badgeLevel?:number|null;effectCount?:number;giftLabel?:string;actionText?:string;speechOnly?:true};
type Pending={at:number;nickname?:string;avatar?:string;effect?:GuestEffect;effectAt?:number;effectCount?:number;giftLabel?:string;localLevel?:number;badgeLevel?:number;facilityIntent?:GuestFacilityIntent};
function look(alias:string){
  let n=2166136261;
  for(const c of alias)n=Math.imul(n^c.charCodeAt(0),16777619);
  n^=n>>>16;
  return n&65535;
}
/** Memory only. Silent entrant admission is paced. A bounded current
 * approved caption is immediately visible on its verified actual avatar. */
export class GuestRoster{
  private present=new Map<string,LiveGuest>();
  private readonly engagement=new RoomGuestEngagement();
  private queue=new Map<string,Pending>();
  private nextAt=0;
  private since:number|null=null;
  private ordinal=0;
  capacity:20|30=20;
  get enabled(){return this.since!==null;}
  open(now:number,capacity:20|30){
    if(this.enabled)return this.capacity===capacity;
    this.capacity=capacity;this.ordinal=0;this.since=now;this.nextAt=now;this.engagement.start(now);return true;
  }
  close(){
    this.present.clear();this.queue.clear();this.engagement.stop();this.since=null;this.capacity=20;this.ordinal=0;
  }
  /** A private operator's departure cannot retain permission to identify guests. */
  anonymize(){
    for(const [key,{nickname,avatar,speech,speechAt,badgeLevel,giftLabel,...guest}] of this.present)if(guest.speechOnly)this.present.delete(key);else this.present.set(key,guest);
    for(const [key,{nickname,avatar,badgeLevel,giftLabel,...waiting}] of this.queue)this.queue.set(key,waiting);
  }
  /** Loss of verified person identity immediately retires on-map control. */
  revokeSelfActions(now:number){
    this.engagement.start(now);
    for(const [key,{facilityIntent,localLevel,...guest}] of this.present)this.present.set(key,guest);
    for(const [key,{facilityIntent,localLevel,...waiting}] of this.queue)this.queue.set(key,waiting);
  }
  private admitIdentity(key:string){
    const used=[...this.present.values()];let slot=1;while(used.some(g=>g.slot===slot))slot++;
    const style=look(key),code=slot.toString(16).padStart(3,'0');
    do{this.ordinal=this.ordinal%1_000_000+1;}while(used.some(g=>g.ordinal===this.ordinal));
    return {slot,style,code,ordinal:this.ordinal};
  }
  private prunePresent(now:number){for(const [key,g] of this.present)if(guestEndAt(g)<=now)this.present.delete(key);}
  private speaking(g:LiveGuest,now:number){return !!g.speech&&g.speechAt!==undefined&&g.speechAt<=now&&g.speechAt+SPEECH_MS>now;}
  private speechCount(now:number){return [...this.present.values()].filter(g=>this.speaking(g,now)).length;}
  private admit(key:string,p:Pending,now:number,speech?:string){
    if(this.present.size>=this.capacity){
      const entries=[...this.present];
      const victim=entries.find(([,g])=>g.speechOnly&&!this.speaking(g,now))??entries.find(([,g])=>!this.speaking(g,now))??entries[0];
      if(victim)this.present.delete(victim[0]);
    }
    this.present.set(key,{...this.admitIdentity(key),enteredAt:now,expiresAt:now+GUEST_IDLE,nickname:p.nickname,avatar:p.avatar,localLevel:p.localLevel,badgeLevel:p.badgeLevel,facilityIntent:p.facilityIntent,
      ...(speech?{speech,speechAt:now}:{}),
      ...(p.effect&&p.effectAt!==undefined&&now-p.effectAt<GUEST_FX?{effect:p.effect,effectAt:now,effectCount:p.effectCount,giftLabel:p.giftLabel}:{})});
    this.nextAt=Math.max(this.nextAt,now+550);
  }
  private speechMoment(event:GuestSignal,now:number){
    if(event.kind!=='danmu'||!/^speech:ax-dm-\d{5,12}$/u.test(event.key))return;
    const speech=guestSpeechText(event.speech);if(!speech)return;
    this.prunePresent(now);
    if(this.present.has(event.key)||this.present.size>=this.capacity||this.speechCount(now)>=6)return;
    const nickname=guestText(event.nickname,16);
    // A distinct temporary speaker represents this approved current event,
    // not any existing weak alias or a claim of stable viewer identity.
    this.present.set(event.key,{...this.admitIdentity(event.key),enteredAt:now,expiresAt:now+GUEST_SPEECH_MOMENT_MS,
      speechOnly:true,...(nickname?{nickname}:{}),speech,speechAt:now});
  }
  accept(event:GuestSignal,at:number,now:number){
    if(this.since===null||at<=this.since)return;
    if(event.speechOnly===true){this.speechMoment(event,now);return;}
    this.prunePresent(now);
    const verified=event.engagement?.stableViewer===true&&event.engagement.viewerAlias===event.key&&/^[0-9a-f]{16,64}$/u.test(event.key);
    if(!verified&&!/^[a-f0-9]{12}$/iu.test(event.key))return;
    const key=event.key.toLowerCase(),{kind,nickname,avatar,badgeLevel,effectCount,giftLabel}=event;
    const speech=guestSpeechText(event.speech);
    const p=this.present.get(key),waiting=this.queue.get(key);
    if(!(p&&guestEndAt(p)>now)&&!waiting&&kind!=='enter'&&!(verified&&kind==='danmu'&&speech))return;
    const progress=verified?this.engagement.offer(event.engagement!,now):null;
    const intent=verified&&progress&&kind==='danmu'&&p&&event.actionText?this.engagement.intent(event.engagement!,event.actionText,now):null;
    const name={...(nickname===undefined?{}:{nickname:nickname??undefined}),...(avatar===undefined?{}:{avatar:avatar??undefined}),
      ...(badgeLevel===undefined?{}:{badgeLevel:badgeLevel??undefined}),...(progress?{localLevel:progress.level}:{}),...(intent?{facilityIntent:intent}:{})};
    const effect:Partial<Pick<LiveGuest,'effect'|'effectAt'|'effectCount'|'giftLabel'>>=kind==='like'||kind==='gift'?{effect:kind,effectAt:now,effectCount,giftLabel}:{};
    if(p&&guestEndAt(p)>now){
      this.present.delete(key);
      const say=kind==='danmu'&&speech&&now-(p.speechAt??-Infinity)>=2000&&(!verified||this.speaking(p,now)||this.speechCount(now)<6);
      this.present.set(key,{...p,...name,expiresAt:now+GUEST_IDLE,
        ...effect,
        ...(say?{speech,speechAt:now}:kind==='danmu'&&!speech?{speech:undefined,speechAt:undefined}:{})});
      return;
    }
    if(kind!=='enter'&&!waiting&&!(verified&&kind==='danmu'&&speech))return;
    const next:Pending={...waiting,...name,at:now,...effect};
    // First chat, or a verified speaker in an entrance backlog, is current
    // evidence of that very person's presence. Admit at receipt and keep its
    // four-second caption clock. Never put a caption into the paced queue:
    // overload may still admit the silent visitor later, not replay speech.
    if(verified&&kind==='danmu'&&speech&&this.speechCount(now)<6){
      this.queue.delete(key);this.admit(key,next,now,speech);return;
    }
    if(!waiting&&this.queue.size>=this.capacity)this.queue.delete(this.queue.keys().next().value!);
    this.queue.set(key,next);
  }
  read(now:number){
    if(!this.enabled)return;
    this.prunePresent(now);
    for(const [key,p] of this.queue){
      if(now-p.at>20000){this.queue.delete(key);continue;}
      if(now<this.nextAt)break;
      this.queue.delete(key);
      this.admit(key,p,now);
      break;
    }
    return safeLiveGuests([...this.present.values()].reverse(),now);
  }
}
