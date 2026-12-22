import type { BotState, WorldSnapshot } from '../src/types.ts';
import type { OfficePoint } from './assets-catalog.ts';
import { petalClosestFloor, petalWalkRoute } from './map-navigation.ts';
import { idleForOfficeBreak } from './office-breaks.ts';

export { idleForOfficeBreak as isPartyIdle };
export type PartyKind = 'game' | 'meeting' | 'talk' | 'dispatch' | 'security';
export type PartyPose = {footX:number; footY:number; facing:'Left'|'Right'; moving:boolean};
export type PartyFrame = {
  kind:PartyKind;
  phase:'gather'|'hold'|'return';
  progress:number;
  bots:Map<string, PartyPose>;
  owner?:PartyPose;
  leaderId?:string;
};
type Request = {
  kind:PartyKind;
  bots:readonly BotState[];
  snapshot?:WorldSnapshot;
  origins:ReadonlyMap<string,OfficePoint>;
  homes?:ReadonlyMap<string,OfficePoint>;
  owner:OfficePoint;
  leaderId?:string;
  targetId?:string;
  nowMs:number;
};
export type OfficeParty = {
  kind:PartyKind;
  ids:string[];
  leaderId?:string;
  holdAtMs:number;
  finish(nowMs:number):void;
  sample(nowMs:number):PartyFrame|null;
};

const BOARD:OfficePoint = [290,169];
const SPEED = 0.235; // design pixels/ms
const HOLD:Record<PartyKind,number> = {game:15000, meeting:13000, talk:14000, dispatch:10000, security:10000};

// The strip in front of the board is wide and shallow. Use equal steps along
// the perimeter so the left and right ends do not bunch up like a polar fan.
function audience(index:number, count:number):OfficePoint {
  const w = Math.min(458, Math.max(140, count * 24));
  const h = 108;
  const x = BOARD[0] - w/2, y = BOARD[1] - h/2;
  const d = (index * 2 * (w+h) / count + h/2) % (2*(w+h));
  if (d<h) return [x,y+d];
  if (d<h+w) return [x+d-h,y+h];
  if (d<2*h+w) return [x+w,y+2*h+w-d];
  return [x+2*(w+h)-d,y];
}

type Route = { points:OfficePoint[]; ms:number };
function route(start:OfficePoint,end:OfficePoint):Route|null {
  const points = petalWalkRoute(petalClosestFloor(start),petalClosestFloor(end));
  if (!points?.length) return null;
  let length=0;
  for(let i=1;i<points.length;i++){
    length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  }
  return {points,ms:length/SPEED};
}

function pose({points,ms}:Route,elapsed:number,face:PartyPose['facing']):PartyPose {
  let travel = Math.max(0,elapsed)*SPEED;
  const [x,y] = points[points.length-1];
  if (elapsed < ms) {
    for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1], [bx,by]=points[i];
      const dx=bx-ax, dy=by-ay, length=Math.hypot(dx,dy);
      if(travel<length){
        return {footX:ax+dx*travel/length, footY:ay+dy*travel/length,
          facing:(dx || x-ax)<0?'Left':'Right', moving:elapsed>=0};
      }
      travel-=length;
    }
  }
  return {footX:x,footY:y,facing:face,moving:false};
}

type Member = { id?:string; out:Route; back:Route; home:OfficePoint; delay:number; face:PartyPose['facing'] };

/** Presentation only. Callers supply the actual speaker/recipient and handle confirmation separately. */
export function createParty(input:Request):OfficeParty|null {
  const {kind, bots, snapshot, origins, homes, nowMs, owner, targetId} = input;
  const briefing=kind==='dispatch'||kind==='security';
  const leaderId=briefing?input.leaderId:undefined;
  if(briefing && (!leaderId || !bots.some(b=>b.id===leaderId)))return null;

  let guests=bots.filter(b=>briefing ? b.id!==leaderId :
    kind==='talk' ? b.id===targetId : idleForOfficeBreak(b,snapshot));
  if(kind==='game' && guests.length){
    guests=targetId?guests.filter(b=>b.id===targetId):[guests[Math.floor(Math.random()*guests.length)]];
  }
  if(!guests.length)return null;

  const members:Member[]=[];
  const add=(id:string|undefined,destination:OfficePoint,face:PartyPose['facing'],delay:number)=>{
    const start=id===undefined?owner:origins.get(id);
    if(!start)return false;
    const home=id===undefined?owner:homes?.get(id)??start;
    const out=route(start,destination);
    if(!out)return false;
    const back=home[0]===start[0] && home[1]===start[1]?
      {points:out.points.slice().reverse(),ms:out.ms}:route(destination,home);
    if(!back)return false;
    members.push({id,out,back,home,face,delay});
    return true;
  };
  const host:OfficePoint=kind==='game'?[1206,619]:kind==='talk'?[818,191]:BOARD;
  if(!add(leaderId,host,kind==='game'?'Left':'Right',0))return null;
  for(const [i,guest] of guests.entries()){
    const spot:OfficePoint=kind==='game'?[1163,619]:kind==='talk'?[875,191]:audience(i,guests.length);
    if(!add(guest.id,spot,spot[0]>host[0]?'Left':'Right',70*(i%8)))return null;
  }
  const gather=Math.max(1,...members.map(m=>m.out.ms+m.delay));
  const holdAtMs=nowMs+gather;
  let returnAt=holdAtMs+HOLD[kind];
  let duration=Math.max(1,...members.map(m=>m.back.ms+m.delay));
  return {
    kind,leaderId,holdAtMs,ids:members.flatMap(m=>m.id===undefined?[]:[m.id]),
    finish(t){
      if(t>=returnAt)return;
      if(t<holdAtMs){
        // Interrupt from each participant's actual foot position, even mid-corridor.
        for(const m of members){
          const p=pose(m.out,t-nowMs-m.delay,m.face);
          const back=route([p.footX,p.footY],m.home);
          if(back)m.back=back;
          m.delay=0;
        }
        duration=Math.max(1,...members.map(m=>m.back.ms));
      }
      returnAt=t;
    },
    sample(t){
      if(t>=returnAt+duration)return null;
      const phase=t>=returnAt?'return':t>=holdAtMs?'hold':'gather';
      const progress=phase==='return'?(t-returnAt)/duration:phase==='hold'?
        (t-holdAtMs)/HOLD[kind]:Math.max(0,t-nowMs)/gather;
      const frame:PartyFrame={kind,phase,progress,bots:new Map(),leaderId};
      for(const m of members){
        const p=phase==='return'?pose(m.back,t-returnAt-m.delay,'Right'):pose(m.out,t-nowMs-m.delay,m.face);
        if(m.id===undefined)frame.owner=p;
        else frame.bots.set(m.id,p);
      }
      return frame;
    },
  };
}
