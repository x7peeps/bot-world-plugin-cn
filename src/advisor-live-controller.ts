import {AdvisorGestureDirector,type AdvisorPublicVisual,type AdvisorSignal} from '../shared/advisor-gesture-policy.ts';
import {idleForOfficeBreak} from '../shared/office-breaks.ts';
import {isSafeKey,type WorldSnapshot} from './types.ts';

/** Worker-created facts, never an IPC payload, platform item, or public wire authority. */
export type AdvisorRoomProof=Readonly<{
  arm:number;
  leaseUntil:number;
  sampledAt:number;
  eventSeq:number;
  events:readonly AdvisorSignal[];
}>;

type Context=Readonly<{
  now:number;
  owner:string|null;
  capture:number;
  room:AdvisorRoomProof|null;
  snapshot:WorldSnapshot;
  visibleIds:readonly string[];
  occupied:boolean;
}>;

const ROSTER_FRESH_MS=12_000, ROOM_GESTURE_GAP_MS=90_000;
function freshRoster(c:Context):boolean{
  const s=c.snapshot;
  return s.initialSyncComplete&&s.runtime.connected&&Number.isSafeInteger(s.capturedAt)&&
    s.capturedAt>0&&s.capturedAt<=c.now&&c.now-s.capturedAt<=ROSTER_FRESH_MS;
}

/** An explicit, room-local visual designation of a coworker. It cannot assign
 * work or claim that a bot is internally monitoring a room. */
export class AdvisorLiveController{
  private role:{botId:string;owner:string;capture:number;arm:number}|null=null;
  private director=new AdvisorGestureDirector();
  private recentAt=0;
  private nextCueAt=0;
  set(c:Context,botId:string|null):boolean{
    if(!c.owner)return false;
    if(botId===null){
      if(this.role&&this.role.owner!==c.owner)return false;
      this.reset();return true;
    }
    const room=c.room;
    if(!room||!freshRoster(c)||!isSafeKey(botId)||!c.visibleIds.includes(botId)||
      !Object.hasOwn(c.snapshot.bots,botId))return false;
    if(this.assigned(c)&&this.role?.botId===botId)return true;
    this.reset();this.role={botId,owner:c.owner,capture:c.capture,arm:room.arm};
    // Seed the current event watermark on the trusted owner click, not when a viewer reads.
    this.read(c);
    return true;
  }
  assigned(c:Context):boolean{
    const role=this.role;
    if(!role)return false;
    if(!c.room||role.owner!==c.owner||role.capture!==c.capture||role.arm!==c.room.arm||
       !c.visibleIds.includes(role.botId)){this.reset();return false;}
    return true;
  }
  reset(){this.role=null;this.director=new AdvisorGestureDirector();this.recentAt=0;this.nextCueAt=0;}
  read(c:Context):AdvisorPublicVisual|null{
    if(!this.assigned(c)||!this.role||!c.room)return null;
    const room=c.room,slot=c.visibleIds.indexOf(this.role.botId);
    const working=!freshRoster(c)||!idleForOfficeBreak(c.snapshot.bots[this.role.botId],c.snapshot);
    const v=this.director.tick({
      now:c.now,scope:'live',roomEpoch:c.capture,bridgeEpoch:room.arm,optIn:true,ownerApproved:true,captureOwned:true,
      publicMotionAllowed:true,officeLive:true,operatorLease:true,paused:false,takeover:false,leaseUntil:room.leaseUntil,
      bridgeHealthy:true,bridgeSampleAt:room.sampledAt,eventSeq:room.eventSeq,
      advisor:{role:'advisor',slot,dedicated:true,observing:true,sampledAt:c.snapshot.capturedAt,work:working?'working':'idle'},
      occupancy:{owner:c.occupied,voice:false,report:false,artifact:false},
      signals:c.now>=this.nextCueAt?room.events:[],reducedMotion:false,
    })?.publicVisual??null;
    if(v&&v.startsAt!==this.recentAt){this.recentAt=v.startsAt;this.nextCueAt=c.now+ROOM_GESTURE_GAP_MS;}
    return v;
  }
}
