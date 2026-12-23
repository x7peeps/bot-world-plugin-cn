import type {PetalFloorObstacles} from './map-navigation.ts';
import { walkFacing, type WalkFacing } from './walk-facing.ts';
import type { BotState, WorldSnapshot } from '../src/types.ts';
import type { OfficePoint } from './assets-catalog.ts';
import { petalClosestFloor, petalFloorSegmentClear, petalWalkRoute } from './map-navigation.ts';
import { idleForOfficeBreak,officeWorkItemOwners } from './office-breaks.ts';

export { idleForOfficeBreak as isPartyIdle };
export type PartyKind = 'game' | 'meeting' | 'talk' | 'dispatch' | 'security';
export type PartyPose = {footX:number; footY:number; facing:WalkFacing; moving:boolean};
export type PartyFrame = {
  kind:PartyKind;
  phase:'gather'|'hold'|'return';
  progress:number;
  bots:Map<string, PartyPose>;
  owner?:PartyPose;
  leaderId?:string;
};
type Request = {
  floorObstacles?:PetalFloorObstacles;
  arcadeSeats?:Readonly<{owner:OfficePoint;guest:OfficePoint}>;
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
  removeBot(id:string):void;
  sample(nowMs:number):PartyFrame|null;
};

const BOARD:OfficePoint = [290,169];
const SPEED = 0.235; // design pixels/ms
const HOLD:Record<PartyKind,number> = {game:15000, meeting:13000, talk:14000, dispatch:10000, security:10000};

// The board and bookcase end at y=168. The front planters begin at
// y=203. Allow peers to overlap within this narrow aisle, never extend
// the arc behind the host or push the last arrivals onto the desks.
const BRIEF_CENTER:OfficePoint = [290,174];
const BRIEF_RADIUS = 178;
const BRIEF_DEPTH = 26;
function briefingSpot(index:number,count:number):OfficePoint {
  const [cx,cy]=BRIEF_CENTER;
  if(count===1)return [cx,cy+BRIEF_DEPTH];
  const left=Math.ceil(count/2);
  const side=index<left?-1:1;
  const slots=side<0?left:count-left;
  const rank=side<0?left-index-1:index-left;
  // Leave a sightline to the speaker. Space along X so a large group
  // can crowd together without changing either end of the half ellipse.
  const radius=Math.min(BRIEF_RADIUS,Math.max(80,16*count));
  const t = slots === 1 ? (count === 2 ? 0.55 : 1) : rank / (slots-1);
  const dx=44+(radius-44)*t;
  const dy=BRIEF_DEPTH*Math.cos(t*Math.PI/2);
  return [cx+side*dx,cy+dy];
}

// Ordinary meetings retain the original arrangement.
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
function route(start:OfficePoint,end:OfficePoint,briefing:boolean,obstacles?:PetalFloorObstacles):Route|null {
  // The general floor graph also permits a walk behind the owner's desk.
  // For board trips stay south of the wall, including on early dismissal.
  const floor=(p:OfficePoint)=>petalClosestFloor(briefing && p[0]<=560 && p[1]<168?[p[0],174]:p,obstacles);
  const a=floor(start), b=floor(end);
  // From the far side of the room, enter via the north aisle so the
  // general router cannot take a shortcut behind the shelving.
  const gate:OfficePoint=[586,180];
  const needsGate=briefing && (a[1]<168 || b[1]<168);
  const first=petalWalkRoute(a,needsGate?gate:b,obstacles);
  if(!first)return null;
  const second=needsGate?petalWalkRoute(gate,b,obstacles):[];
  if(!second)return null;
  const points=needsGate?[...first,...second.slice(1)]:first;
  if (!points.length) return null;
  if (briefing && points.some(([x,y])=>x<=560 && y<168)) return null;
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
          facing:walkFacing(dx,dy), moving:elapsed>=0};
      }
      travel-=length;
    }
  }
  return {footX:x,footY:y,facing:face,moving:false};
}

type Member = { id?:string; out:Route; back:Route; home:OfficePoint; delay:number; face:PartyPose['facing'] };

/** Presentation only. Callers supply the actual speaker/recipient and handle confirmation separately. */
export function createParty(input:Request):OfficeParty|null {
  const {kind, bots, snapshot, origins, homes, nowMs, owner, targetId,floorObstacles} = input;
  const briefing=kind==='dispatch'||kind==='security';
  const leaderId=briefing?input.leaderId:undefined;
  const blocked=snapshot?officeWorkItemOwners(snapshot):undefined;
  const available=bots.filter(b=>idleForOfficeBreak(b,snapshot,blocked));
  if(briefing && (!leaderId || !available.some(b=>b.id===leaderId)))return null;

  let guests=available.filter(b=>briefing ? b.id!==leaderId : kind!=='talk' || b.id===targetId);
  if(kind==='game' && guests.length){
    guests=targetId?guests.filter(b=>b.id===targetId):[guests[Math.floor(Math.random()*guests.length)]];
  }
  if(!guests.length)return null;

  const members:Member[]=[];
  const add=(id:string|undefined,destination:OfficePoint,face:PartyPose['facing'],delay:number)=>{
    const start=id===undefined?owner:origins.get(id);
    if(!start)return false;
    const home=id===undefined?owner:homes?.get(id)??start;
    if(briefing && (destination[1]<BRIEF_CENTER[1] || destination[1]>BRIEF_CENTER[1]+BRIEF_DEPTH ||
      Math.abs(destination[0]-BRIEF_CENTER[0])>BRIEF_RADIUS ||
      !petalFloorSegmentClear(destination,destination,floorObstacles)))return false;
    const out=route(start,destination,briefing,floorObstacles);
    if(!out)return false;
    const back=home[0]===start[0] && home[1]===start[1]?
      {points:out.points.slice().reverse(),ms:out.ms}:route(destination,home,briefing,floorObstacles);
    if(!back)return false;
    members.push({id,out,back,home,face,delay});
    return true;
  };
  const host:OfficePoint=kind==='game'?(input.arcadeSeats?.owner??[1206,619]):kind==='talk'?[818,191]:briefing?BRIEF_CENTER:BOARD;
  if(!add(leaderId,host,kind==='game'?'Left':'Right',0))return null;
  for(const [i,guest] of guests.entries()){
    const spot:OfficePoint=kind==='game'?(input.arcadeSeats?.guest??[1163,619]):kind==='talk'?[875,191]:
      briefing?briefingSpot(i,guests.length):audience(i,guests.length);
    if(!add(guest.id,spot,spot[0]>host[0]?'Left':'Right',70*(i%8)))return null;
  }
  const gather=Math.max(1,...members.map(m=>m.out.ms+m.delay));
  const holdAtMs=nowMs+gather;
  let returnAt=holdAtMs+HOLD[kind];
  let duration=Math.max(1,...members.map(m=>m.back.ms+m.delay));
  return {
    kind,leaderId,holdAtMs,get ids(){return members.flatMap(m=>m.id===undefined?[]:[m.id]);},
    removeBot(id){
      const i=members.findIndex(m=>m.id===id);
      if(i>=0)members.splice(i,1);
    },
    finish(t){
      if(t>=returnAt)return;
      if(t<holdAtMs){
        // Interrupt from each participant's actual foot position, even mid-corridor.
        for(const m of members){
          const p=pose(m.out,t-nowMs-m.delay,m.face);
          const back=route([p.footX,p.footY],m.home,briefing,floorObstacles);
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
        const p=phase==='return'?pose(m.back,t-returnAt-m.delay,'Right')
          :pose(m.out,phase==='hold'?m.out.ms:t-nowMs-m.delay,m.face);
        if(m.id===undefined)frame.owner=p;
        else frame.bots.set(m.id,p);
      }
      return frame;
    },
  };
}
