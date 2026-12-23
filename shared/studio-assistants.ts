import type {PetalFloorObstacles} from './map-navigation.ts';
import { walkFacing, type WalkFacing } from './walk-facing.ts';
import { STAGE_HELPERS_PER_BOT, WORKER_UNVERIFIED_STAGE_LEASE_MS, workerStagePresence, type WorkerState, type WorldEvent, type WorldSnapshot } from '../src/types.ts';
import { OFFICE_ADJACENT_HELPER_SCALE, OFFICE_MONITOR_SEAT_SCALE } from './assets-catalog.ts';
import { petalClosestFloor, petalWalkRoute, officeWalkRoute, petalExitRoute, petalFloorSegmentClear, PETAL_FLOOR_OBSTACLES, type PetalExitLane } from './map-navigation.ts';
import type { StageLayout } from './motion.ts';

type Point = [number, number];
type Bounds = readonly [number, number, number, number];
const BOT_SIZE = 90 * OFFICE_MONITOR_SEAT_SCALE;
const petInk = ([x,y]:Point):Bounds => [x-22,y-54,44,62];
const HELPER_SIZE = 74 * OFFICE_ADJACENT_HELPER_SCALE;
const seatBounds = ([x,y]: Point, size: number): Bounds => [x-size/2,y-size*.9,size,size];
const overlaps = (a: Bounds,b: Bounds): boolean =>
  a[0] < b[0]+b[2] && b[0] < a[0]+a[2] && a[1] < b[1]+b[3] && b[1] < a[1]+a[3];

// In the studio, the standing sprite's opaque strip is 79/192 of its square.
export function studioQueueInkBounds([x,y]: Point): Bounds {
  return [x-8,y-30,16,32];
}

type Intent = 'working' | 'waiting';
export type StudioAssistantPhase = 'working' | 'waiting' | 'entering' | 'moving' | 'leaving' | 'threshold' | 'fading';
export type StudioAssistantActor = {
  id: string;
  parentBotId: string;
  provider: string;
  activity: string;
  phase: StudioAssistantPhase;
  x: number;
  y: number;
  bob: number;
  facing: WalkFacing;
  alpha: number;
  warning: boolean;
  age?: number;
  phaseAge?: number;
  hopProgress?: number;
  exitLane?: PetalExitLane | 'local';
};
export type StudioCrewSelection = { botId: string } | { assistantId: string };

/** Only resolve a family on demand, using stable live IDs rather than names or coordinates. */
export function studioCrewFamily(
  actors: readonly StudioAssistantActor[],
  selection: StudioCrewSelection,
): { parentBotId: string; assistantIds: ReadonlySet<string> } | null {
  const visible = (actor: StudioAssistantActor): boolean => actor.alpha > .18;
  const parentBotId = 'botId' in selection ? selection.botId :
    actors.find(actor => actor.id === selection.assistantId && visible(actor))?.parentBotId;
  if (!parentBotId) return null;
  const assistantIds = new Set(actors.filter(actor => actor.parentBotId === parentBotId && visible(actor)).map(actor => actor.id));
  return assistantIds.size ? { parentBotId, assistantIds } : null;
}

type Trail = { from: Point; to: Point; length: number; walked: number };
type Track = {
  actor: StudioAssistantActor;
  intent: Intent;
  target: Point;
  path: Trail[];
  exit: boolean;
  threshold: number;
  distance: number;
  delay: number;
  blocked: number;
  following: boolean;
  repathAt?: number;
  nextHopAt: number;
  exitRoute?: Point[];
  entryPending?:true;
  fallbackFade?:true;
  exitAge:number;
  gateWait:number;
  verified:boolean;
  unverifiedAge:number;
  runId:string|null;
  entryAge:number;
};


export type StudioParentFrame = { position: Point; kind: 'desk' | 'travel' };
const SPEED = 320;
const THRESHOLD_SECONDS = .34;
const HOP_DURATION = .56;
const HOP_FIRST_AT = 28;
const HOP_MIN_WORKING_AGE = 12;
const VISUAL_EXIT_DEADLINE=48;
const STUCK_EXIT_SECONDS=6;
const ENTRY_INTERVAL=.26;
const TOMBSTONE_SECONDS=60*60;
/** Confirmed but unlinked helpers wait beside the automation board, not in
 * the cabinet/doorway or on another Bot's desk. At most two visible actors. */
export const UNASSIGNED_ASSISTANT_BAYS:readonly Point[]=[[155,207],[208,213],[245,205]];
export function studioAssistantIntent(w:WorkerState,nowMs=0):Intent|null{return workerStagePresence(w,nowMs);}

function hash(s: string): number {
  let n = 2166136261;
  for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619);
  return (n ^ n >>> 16) >>> 0;
}

type QueueFoot={ parent:string; point:Point };
const unit=(n:number)=>n/0x100000000;
const quarter=(n:number)=>Math.round(n*4)/4;
const frac=(n:number)=>n-Math.floor(n);

/** Waiting only: sample actual 2D sectors around the chair rather than first-fit in x columns. */
function scatteredQueueFoot(id:string,parent:string,desk:Point,preferred:number,hasPartner:boolean,
  placed:readonly QueueFoot[],masks:readonly Bounds[],bodies:readonly Bounds[],lanes:readonly number[],spines:readonly number[],floor?:PetalFloorObstacles,
):Point|undefined {
  const [x,y]=desk, key=id+':'+parent;
  const angleSeed=unit(hash('angle:'+key)), radialSeed=unit(hash('radius:'+key));
  const wantY=(angleSeed-.5)*32;
  const wantX=31+radialSeed*12;
  const family=placed.filter(p=>p.parent===parent);
  const onSide=(side:number)=>family.filter(q=>Math.sign(q.point[0]-x)===side);
  const left=onSide(-1),right=onSide(1);
  const sides=[[preferred,preferred<0?left:right],[-preferred,preferred<0?right:left]] as const;
  const clear=(pt:Point)=>{
    if(!petalFloorSegmentClear(pt,pt,floor)||lanes.some(l=>Math.abs(pt[1]-l)<2.5)||
      spines.some(x=>Math.abs(pt[0]-x)<4))return false;
    const ink=studioQueueInkBounds(pt);
    return !masks.some(m=>overlaps(ink,m))&&!bodies.some(b=>overlaps(ink,b));
  };
  let best:Point|undefined,value=Infinity;
  const offer=(p:Point,side:number,siblings:readonly QueueFoot[])=>{
    if(!clear(p))return;
    const [px,py]=p, radius=Math.hypot(px-x,py-y);
    if(placed.some(q=>Math.hypot(px-q.point[0],py-q.point[1])<(q.parent===parent?3.6:7)))return;
    const balance=(siblings.length-Math.min(left.length,right.length))*8.6;
    const preference=side===preferred?0:hasPartner?4.8:3.25;
    let cost=balance+preference+Math.hypot((Math.abs(px-x)-wantX)*.44,(py-y-wantY)*.48)+Math.max(0,radius-43)*.35;
    // Resist stacking on either axis. Family members can still partly overlap as requested.
    for(const q of family){
      cost+=Math.max(0,4.75-Math.abs(py-q.point[1]))*2.75;
      if(Math.sign(q.point[0]-x)===side)cost+=Math.max(0,5.75-Math.abs(px-q.point[0]))*2.55;
    }
    if(cost<value){value=cost;best=p;}
  };
  // Independent phase/radius sequences. Each legal point is reproducible after refresh, not re-rolled.
  for(const [side,siblings] of sides){
    for(let i=0;i<117;i++){
      const theta=(frac(angleSeed+i*.618033989)-.5)*1.61;
      const radius=30.3+frac(radialSeed+i*.754877666)*15.3;
      offer([x+side*quarter(Math.cos(theta)*radius),y+quarter(Math.sin(theta)*radius)],side,siblings);
    }
  }
  if(best)return best;
  // A custom desk may sit on furniture or another worker may occupy the only near sector.
  // Expand the same certified floor search, never normalizing everyone to one row.
  for(const [side,siblings] of sides){
    for(let i=0;i<132;i++) {
      const theta=(frac(angleSeed+i*.618033989)-.5)*2.55;
      const radius=38+frac(radialSeed+i*.754877666)*37;
      offer([x+side*quarter(Math.cos(theta)*radius),y+quarter(Math.sin(theta)*radius)],side,siblings);
    }
  }
  if(best)return best;
  const fallback:Point[]=sides.flatMap(([side])=>[34,44,54,65,77,91].flatMap(dx=>
    [y-18,y,y+18,y-38,y+38,...lanes].map(py=>[x+side*dx,py] as Point)));
  // If a pathological custom desk has no safe nearby ground, do not render on a screen or a pet.
  return fallback.find(p => clear(p) && placed.every(q =>
    Math.hypot(p[0]-q.point[0],p[1]-q.point[1]) >= (q.parent===parent ? 3.6 : 7)));
}

export function studioSeatedPose(id: string, worker = false): { turn: number; x: number; y: number } {
  const n = hash(id);
  const turns = [-.065, -.043, -.019, .022, .045, .067, 0];
  return { turn: turns[n % turns.length], x: (((n >>> 5) % 7) - 3) * (worker ? .24 : .28),
    y: (((n >>> 12) % 5) - 2) * .35 };
}

type Lifecycle = Extract<WorldEvent, {kind: 'WorkerStart' | 'WorkerDone' | 'WorkerFailed' | 'WorkerExited' | 'WorkerReleased'}>;
export function isStudioWorkerLifecycle(event: WorldEvent): event is Lifecycle {
  return event.kind === 'WorkerStart' || event.kind === 'WorkerDone' || event.kind === 'WorkerFailed' ||
    event.kind === 'WorkerExited' || event.kind === 'WorkerReleased';
}

export class StudioAssistants {
  enabled = false;
  private tracks = new Map<string, Track>();
  private finished = new Map<string,{runId:string|null;until:number}>();
  private expiredUnverified=new Map<string,string|null>();
  private syncedLayout: StageLayout | null = null;
  private syncedKeys = '';
  private exitSerial = 0;
  private thresholdOwner: Track | null = null;
  private entryOwner:Track|null=null;
  private nextEntryAt=0;
  private crewTime = 0;
  private nextHopAt = HOP_FIRST_AT;
  private hopSerial = 0;
  private hopping: { track: Track; since: number } | null = null;

  reset(): void {
    this.enabled = false;
    this.tracks.clear();
    this.finished.clear();
    this.expiredUnverified.clear();
    this.syncedLayout = null;
    this.syncedKeys = '';
    this.exitSerial = 0;
    this.thresholdOwner = null;
    this.entryOwner=null;this.nextEntryAt=0;
    this.crewTime = 0;
    this.nextHopAt = HOP_FIRST_AT;
    this.hopSerial = 0;
    this.hopping = null;
  }

  get hasAnimation(): boolean {
    return [...this.tracks.values()].some(t => t.exit || t.entryPending || t.path.length > 0);
  }

  get hasWorkingMembers(): boolean {
    for (const t of this.tracks.values()) if (t.actor.phase === 'working') return true;
    return false;
  }

  actors(): StudioAssistantActor[] {
    return [...this.tracks.values()].filter(t=>!t.entryPending).map(({actor})=>actor);
  }

  exitRoutes(): Array<{ id: string; lane: StudioAssistantActor['exitLane']; points: readonly Point[] }> {
    return [...this.tracks.values()].flatMap(t=>t.exitRoute ? [{id:t.actor.id,lane:t.actor.exitLane,points:t.exitRoute}] : []);
  }

  private make(w: WorkerState, parentBotId: string, intent: Intent, point: Point, facing: 'Left' | 'Right'): Track {
    const actor: StudioAssistantActor = {
      id: w.dispatchId, parentBotId, provider: w.provider, activity: w.activity, phase: intent,
      x: point[0], y: point[1], bob: 0, facing, alpha: 1, warning: w.liveness === 'Unverifiable', age:0, phaseAge:0,
    };
    const record:Track = { actor, intent, target: point, path: [], exit: false, threshold: 0, distance: 0,
      delay:0,blocked:0,following:false,nextHopAt:0,exitAge:0,gateWait:0,verified:w.liveness==='Live',unverifiedAge:0,runId:w.runId,entryAge:0 };
    this.tracks.set(w.dispatchId, record);
    return record;
  }

  private move(t: Track, layout: StageLayout, target: Point, phase: StudioAssistantPhase, local = false): void {
    const start: Point = [t.actor.x, t.actor.y];
    const points: Point[] = local && layout.officeNavigation?.storageDivider
      ? petalWalkRoute(start, target,layout.officeNavigation.floorObstacles) ?? [start]
      : !layout.officeNavigation || local
      ? (start[0] !== target[0] && start[1] !== target[1] ? [start, [start[0], target[1]], target] : [start, target])
      : officeWalkRoute(layout.officeNavigation, start, target);
    t.actor.phase = phase;
    t.actor.phaseAge = 0;
    t.actor.hopProgress = undefined;
    t.target = target;
    t.distance = 0;
    t.path = points.slice(1).flatMap((to, i) => {
      const from = points[i], length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      return length > .1 ? [{ from, to, length, walked: 0 }] : [];
    });
    if (!t.path.length && !t.exit) t.actor.phase = t.intent;
  }

  private remove(t:Track):void{
    if(this.thresholdOwner===t)this.thresholdOwner=null;
    if(this.entryOwner===t)this.entryOwner=null;
    this.tracks.delete(t.actor.id);
  }
  private remember(id:string,runId:string|null):void{
    if(this.finished.has(id))return;
    if(this.finished.size>=512){const key=this.finished.keys().next().value;if(key!==undefined)this.finished.delete(key);}
    this.finished.set(id,{runId,until:this.crewTime+TOMBSTONE_SECONDS});
  }
  private fallback(t:Track):void{
    if(t.entryPending){this.remove(t);return;}
    if(this.entryOwner===t)this.entryOwner=null;
    if(this.thresholdOwner===t)this.thresholdOwner=null;
    t.exit=true;t.fallbackFade=true;t.exitRoute=undefined;t.path=[];t.delay=0;t.threshold=0;
    t.actor.phase='fading';t.actor.bob=0;t.actor.hopProgress=undefined;t.following=false;
  }
  private exit(t: Track, layout: StageLayout): void {
    if(t.exit)return;
    if(t.entryPending){this.remove(t);return;}
    if(this.entryOwner===t)this.entryOwner=null;
    t.exit=true;t.exitAge=0;
    t.actor.hopProgress=undefined;
    // Start from the displayed position, not the old chair; subsequent completion messages do not replay it.
    const from:Point=[t.actor.x,t.actor.y], door=layout.officeDoor;
    const choice = hash(t.actor.id) + this.exitSerial++;
    const nav=layout.officeNavigation;
    const desk=layout.botDesks.get(t.actor.parentBotId);
    const neighbors=t.actor.phase==='waiting'?[...this.tracks.values()].filter(o=>o!==t&&
      o.actor.parentBotId===t.actor.parentBotId&&o.actor.phase==='waiting'&&Math.hypot(o.actor.x-from[0],o.actor.y-from[1])<18):[];
    let route:ReturnType<typeof petalExitRoute>=null;
    if(nav&&desk&&neighbors.length){
      // Fanned queues can start only a few pixels apart. First peel away from the chair
      // towards open carpet; joining a vertical lane immediately can be blocked by a sibling.
      const side=from[0]<desk.x?-1:1;
      for(const offset of [17,22,12]) {
        const q:Point=[from[0]+side*offset,from[1]];
        const towardSibling=neighbors.some(({actor:a})=>Math.abs(a.y-from[1])<5.5 &&
          (a.x-from[0])*side>0&&(a.x-q[0])*side<10);
        if(towardSibling||!petalFloorSegmentClear(from,q,nav.floorObstacles))continue;
        const next=petalExitRoute(nav,q,door,choice);
        if(next){route={...next,points:[from,...next.points]};break;}
      }
    }
    route ??= nav?petalExitRoute(nav,from,door,choice):null;
    if (!route && nav) {
      // A manually dragged custom desk may be inside furniture. Step out of the nearest edge
      // from that exact point, then use the same checked floor graph for the rest.
      const mask=(nav.floorObstacles??PETAL_FLOOR_OBSTACLES).find(([l,u,r,d])=>from[0]>=l&&from[0]<=r&&from[1]>=u&&from[1]<=d);
      if (mask) {
        const [l,u,r,d]=mask;
        const edges:Point[]=[[l-2,from[1]],[r+2,from[1]],[from[0],u-2],[from[0],d+2]];
        edges.sort((p,q)=>Math.hypot(p[0]-from[0],p[1]-from[1])-Math.hypot(q[0]-from[0],q[1]-from[1]));
        for(const edge of edges) {
          const next=petalExitRoute(nav,edge,door,choice);
          if(next) {route={lane:next.lane,points:[from,...next.points]};break;}
        }
      }
    }
    if (!route) {
      // Non-default edge/HUD custom placements still move continuously to an established corridor.
      if (nav) {
        const rail:Point=[Math.max(35,Math.min(1335,from[0])), Math.max(108,Math.min(744,from[1]))];
        const next=petalExitRoute(nav,rail,door,choice);
        if (next) route={lane:next.lane,points:[from,[rail[0],from[1]],...next.points]};
      }
    }
    if (route) {
      t.actor.phase='leaving';
      t.actor.phaseAge=0;
      t.actor.exitLane=route.lane;
      t.exitRoute=[...route.points,[door[0],door[1]-17]];
      t.path=this.legs(t.exitRoute);
    } else if(nav?.storageDivider){
      // No defensible floor route: fade where the actor actually is. Never
      // add a synthetic last leg from a door the actor did not reach.
      this.fallback(t);return;
    } else {
      this.move(t,layout,door,'leaving');
      const last=t.path.at(-1)?.to??from;
      if(last[0]!==door[0]||last[1]!==door[1]){this.fallback(t);return;}
      t.path.push({from:door,to:[door[0],door[1]-17],length:17,walked:0});
    }
    t.delay=this.reserveExit(t,(choice%6)*.13);
    t.following=false;
  }

  private reserveExit(t:Track, naturalDelay:number): number {
    const others=[...this.tracks.values()].filter(o=>o!==t&&o.exit&&o.path.length);
    if(!others.length) return naturalDelay;
    const duration=(o:Track)=>o.path.reduce((sum,s)=>sum+s.length-s.walked,0)/SPEED;
    const sample=(o:Track,seconds:number):Point=> {
      let need=seconds*SPEED;
      if (need<=0) return [o.actor.x,o.actor.y];
      for (const part of o.path) {
        const remain=part.length-part.walked;
        if(need<=remain) {
          const t=(need+part.walked)/part.length;
          return [part.from[0]+(part.to[0]-part.from[0])*t,part.from[1]+(part.to[1]-part.from[1])*t];
        }
        need-=remain;
      }
      return o.path.at(-1)?.to??[o.actor.x,o.actor.y];
    };
    const tick=.035;
    const planned = others.map(o=> {
      const end=o.delay+duration(o)+THRESHOLD_SECONDS;
      return {end,points:Array.from({length:Math.ceil(end/tick)+1},(_,i)=>sample(o,i*tick-o.delay))};
    });
    const ownDuration=duration(t)+THRESHOLD_SECONDS;
    for(let slot=0;slot<=75;slot++) {
      const delay=naturalDelay+slot*.21;
      let conflict=false;
      for(let i=Math.floor(delay/tick)+2;i<=Math.ceil((delay+ownDuration)/tick);i++) {
        const time=i*tick, point=sample(t,time-delay);
        if(planned.some(({end,points})=>time<end&&points[i]&&
            Math.hypot((point[0]-points[i][0])/18,(point[1]-points[i][1])/9.5)<1)) {conflict=true;break;}
      }
      if(!conflict) return delay;
    }
    // Exceptionally busy entrances keep a single-file schedule rather than allowing a pass through.
    return Math.max(...planned.map(p=>p.end))+.18;
  }

  private legs(points: readonly Point[]): Trail[] {
    return points.slice(1).flatMap((to,i)=>{
      const from=points[i],length=Math.hypot(to[0]-from[0],to[1]-from[1]);
      return length>.10 ? [{from,to,length,walked:0}] : [];
    });
  }


  sync(snapshot: WorldSnapshot, layout: StageLayout, enabled: boolean, startIds: ReadonlySet<string> = new Set()): void {
    if (!enabled) {
      if (this.enabled) this.reset();
      return;
    }
    const initializing = !this.enabled;
    this.enabled = true;
    const workers = Object.values(snapshot.workers);
    const candidateAt=snapshot.capturedAt>0?snapshot.capturedAt:0;
    const keys=JSON.stringify(workers.map(w=>[w.dispatchId,w.runId,w.parentBotId,w.parentBotName,
      w.provider,w.activity,w.workerState,w.dispatchStatus,w.terminalState,w.liveness,studioAssistantIntent(w,candidateAt)]));
    if (!initializing && this.syncedLayout === layout && this.syncedKeys === keys && !startIds.size) return;
    const floor=layout.officeNavigation?.floorObstacles;
    if(this.syncedLayout?.officeNavigation?.floorObstacles!==floor){
      for(const t of this.tracks.values()){
        const origin:Point=[t.actor.x,t.actor.y];
        const route=[origin,...t.path.map(leg=>leg.to)];
        if(route.every((p,i)=>!i||petalFloorSegmentClear(route[i-1],p,floor)))continue;
        if(t.exit){t.exit=false;this.exit(t,layout);}
        else if(!t.entryPending)this.move(t,layout,petalClosestFloor(t.target,floor),t.actor.phase,true);
      }
    }
    this.syncedLayout = layout;
    this.syncedKeys = keys;
    const desired = new Set<string>();
    const workersByParent = new Map<string, { w: WorkerState; intent: Intent }[]>();
    const unassigned:WorkerState[]=[];
    for(const [id,entry] of this.finished){
      const w=Object.hasOwn(snapshot.workers,id)?snapshot.workers[id]:null;
      if(this.crewTime>=entry.until||w?.runId&&entry.runId&&w.runId!==entry.runId)this.finished.delete(id);
    }
    for(const [id,runId] of this.expiredUnverified){
      const w=Object.hasOwn(snapshot.workers,id)?snapshot.workers[id]:null;
      if(!w||w.liveness==='Live'||w.runId!==runId)this.expiredUnverified.delete(id);
    }
    for (const w of workers) {
      if(this.finished.has(w.dispatchId)||this.expiredUnverified.has(w.dispatchId))continue;
      const pid = w.parentBotId ?? (w.parentBotName ? layout.botNameToId.get(w.parentBotName) : null);
      const intent=studioAssistantIntent(w,candidateAt);
      if(!intent)continue;
      if(!pid){
        if(w.liveness==='Live'&&layout.officeNavigation?.storageDivider)unassigned.push(w);
        continue;
      }
      if(!layout.botDesks.has(pid))continue;
      const items = workersByParent.get(pid) ?? [];
      items.push({w,intent});
      workersByParent.set(pid, items);
    }
    const budgeted=new Set<string>();
    for(const [pid,rows] of workersByParent){
      rows.sort((a,b)=>Number(b.intent==='working')-Number(a.intent==='working')||
        Number(this.tracks.has(b.w.dispatchId))-Number(this.tracks.has(a.w.dispatchId))||
        a.w.dispatchId.localeCompare(b.w.dispatchId));
      for(const row of rows.slice(STAGE_HELPERS_PER_BOT))budgeted.add(row.w.dispatchId);
      workersByParent.set(pid,rows.slice(0,STAGE_HELPERS_PER_BOT));
    }
    const staticMasks: Bounds[] = [...(layout.officeInteractions?.screens ?? [])];
    if (layout.officeInteractions) staticMasks.push(layout.officeInteractions.bossScreen);
    const occupied: Bounds[] = [];
    const queueMasks = [...staticMasks];
    const queueBodies: Bounds[] = [];
    const queuedFeet: QueueFoot[] = [];
    const navigation=layout.officeNavigation;
    const spineX=navigation?[navigation.spineX,...(navigation.storageDivider?[navigation.storageDivider.innerSpineX]:[])]:[];
    const primaryHelpers = new Map<string, Point>();
    for (const [pid,desk] of layout.botDesks) {
      occupied.push(seatBounds([desk.x,desk.y],BOT_SIZE + 2));
      // The current name sits on the avatar; the old desk-side label no longer reserves space.
      queueBodies.push(petInk([desk.x,desk.y]));
      queueMasks.push([desk.x-23,desk.y-13,46,14]);
      const primary = workersByParent.get(pid)?.some(item => item.intent === 'working');
      if (primary) {
        const location: Point = [desk.x+desk.workerOffset[0],desk.y+desk.workerOffset[1]];
        primaryHelpers.set(pid,location);
        occupied.push(seatBounds(location,HELPER_SIZE + 2));
        queueBodies.push(seatBounds(location,HELPER_SIZE));
      }
    }
    // Normalize parent order as well as sibling order; an equivalent snapshot arriving
    // from a differently ordered IPC record must not reshuffle two neighboring families.
    for (const [pid, desk] of layout.botDesks) {
      const items = workersByParent.get(pid);
      if (!items) continue;
      const facing = desk.facing === 'left' ? 'Left' : 'Right';
      let working = 0;
      // Queue position is independent of input object insert order.
      for (const {w,intent} of items.sort((a,b) => Number(b.intent==='working')-Number(a.intent==='working') || a.w.dispatchId.localeCompare(b.w.dispatchId))) {
        desired.add(w.dispatchId);
        const sign = desk.workerOffset[0] < 0 ? -1 : 1;
        let target: Point;
        if (intent === 'working') {
          if (working++ === 0) {
            target = primaryHelpers.get(pid)!;
          } else {
            // Extra helpers first try local work lanes; preserve every default desk and primary helper.
            // This also avoids allocating any working chair in the display or label strip.
            const local:Point[]=[[desk.x+52,desk.y-1],[desk.x-52,desk.y-1]];
            const around=(layout.officeNavigation?.workLanes ?? [desk.y]).flatMap(y =>
              Array.from({length: 28},(_,i): Point => [52+i*21, y-6]))
              .sort((a,b) => Math.hypot(a[0]-desk.x,a[1]-desk.y) - Math.hypot(b[0]-desk.x,b[1]-desk.y));
            const available=[...local,...around];
            target = available.find(pt => {
              const box = seatBounds(pt, HELPER_SIZE + 2);
              return petalFloorSegmentClear(pt,pt,floor) && ![...occupied,...queueMasks].some(ob => overlaps(box,ob));
            }) ?? [desk.x+desk.workerOffset[0], desk.y + Math.min(22,working*4)];
            occupied.push(seatBounds(target,HELPER_SIZE + 2));
            queueBodies.push(seatBounds(target,HELPER_SIZE));
          }
        } else {
          const hasPartner=primaryHelpers.has(pid);
          const preferred=hasPartner?-sign:hash('side:'+w.dispatchId+':'+pid)%2?1:-1;
          const spot=scatteredQueueFoot(w.dispatchId,pid,[desk.x,desk.y],preferred,hasPartner,queuedFeet,queueMasks,queueBodies,
            navigation?.workLanes??[],spineX,floor);
          if(!spot){desired.delete(w.dispatchId);continue;}
          target=spot;
          queuedFeet.push({parent:pid,point:target});

        }
        target = [Math.max(24, Math.min(layout.designSize[0]-24,target[0])), Math.max(60, Math.min(layout.designSize[1]-15,target[1]))];
        if (navigation?.storageDivider) target = petalClosestFloor(target,floor);
        this.place(w,pid,intent,target,facing,layout,initializing,startIds);
      }
    }
    const waitingBays=new Set<number>();
    unassigned.sort((a,b)=>Number(this.tracks.has(b.dispatchId))-Number(this.tracks.has(a.dispatchId))||
      a.dispatchId.localeCompare(b.dispatchId));
    for(const w of unassigned){
      if(waitingBays.size>=2){budgeted.add(w.dispatchId);continue;}
      const t=this.tracks.get(w.dispatchId);
      const old=UNASSIGNED_ASSISTANT_BAYS.findIndex(p=>p[0]===t?.target[0]&&p[1]===t?.target[1]);
      const candidates=[old,...UNASSIGNED_ASSISTANT_BAYS.map((_p,i)=>i)].filter(i=>i>=0&&!waitingBays.has(i));
      const bay=candidates.find(i=>{
        const p=UNASSIGNED_ASSISTANT_BAYS[i],box=studioQueueInkBounds(p);
        return petalFloorSegmentClear(p,p,floor)&&
          ![...queueBodies,...queueMasks].some(mask=>overlaps(box,mask));
      });
      if(bay===undefined)continue;
      waitingBays.add(bay);desired.add(w.dispatchId);
      this.place(w,'','waiting',UNASSIGNED_ASSISTANT_BAYS[bay],'Right',layout,initializing,startIds);
    }
    // When a batch completes together, reserve passage downstream-first;
    // otherwise workers beside the aisle can step in front of already routed queues.
    const completed=[...this.tracks.values()].filter(t=>!t.exit&&!desired.has(t.actor.id));
    for(const t of this.exitOrder(completed)){
      const w=Object.hasOwn(snapshot.workers,t.actor.id)?snapshot.workers[t.actor.id]:null;
      if(budgeted.has(t.actor.id)){this.fallback(t);continue;}
      if(w&&!studioAssistantIntent(w,candidateAt)&&!w.stageExpired)this.remember(t.actor.id,w.runId);
      t.actor.activity='left';
      this.exit(t,layout);
    }
  }

  private place(w:WorkerState,pid:string,intent:Intent,target:Point,facing:'Left'|'Right',layout:StageLayout,
    initializing:boolean,startIds:ReadonlySet<string>):void{
    let t=this.tracks.get(w.dispatchId);
    if(!t){
      const entering=!initializing||startIds.has(w.dispatchId);
      t=this.make(w,pid,intent,entering?layout.officeDoor:target,facing);
      if(entering){
        t.entryPending=true;t.actor.alpha=0;
        this.move(t,layout,target,'entering');
        if(!t.path.length)this.remove(t);
      }
      return;
    }
    if(t.exit)return;
    t.actor.parentBotId=pid;t.actor.provider=w.provider;t.actor.activity=w.activity;
    t.actor.warning=w.liveness==='Unverifiable';t.verified=w.liveness==='Live';
    if(t.verified)t.unverifiedAge=0;
    if(t.intent!==intent||t.target[0]!==target[0]||t.target[1]!==target[1]){
      const close=Math.hypot(t.actor.x-target[0],t.actor.y-target[1])<42;
      t.intent=intent;
      this.move(t,layout,target,t.actor.phase==='entering'?'entering':'moving',close);
    }
    if(t.path.length===0)t.actor.facing=facing;
  }

  private exitOrder(tracks: Track[]): Track[] {
    return tracks.sort((a,b)=>b.actor.x-a.actor.x || a.actor.id.localeCompare(b.actor.id));
  }

  events(events: readonly WorldEvent[], snapshot: WorldSnapshot, layout: StageLayout): void {
    if (!this.enabled) return;
    const startIds = new Set<string>();
    const completed = new Set<Track>();
    for (const e of events) {
      if (!isStudioWorkerLifecycle(e)) continue;
      if (e.kind === 'WorkerStart') {
        startIds.add(e.dispatchId);
        continue;
      }
      const w = Object.hasOwn(snapshot.workers , e.dispatchId) ? snapshot.workers[e.dispatchId] : null;
      if(w)this.remember(e.dispatchId,w.runId);
      else if(this.tracks.has(e.dispatchId))this.remember(e.dispatchId,null);
      const t = this.tracks.get(e.dispatchId);
      if (t) {
        t.actor.activity = e.kind === 'WorkerFailed' ? 'failed' : e.kind === 'WorkerDone' ? 'done' : 'left';
        completed.add(t);
      }
    }
    for (const t of this.exitOrder([...completed])) this.exit(t,layout);
    this.syncedLayout = null;
    this.sync(snapshot,layout,true,startIds);
  }

  step(dt: number, layout: StageLayout, parentFrame?: (id:string)=>StudioParentFrame | null,
    botFeet: readonly Point[] = []): void {
    const capacity = Math.max(0, dt);
    const hitAlong = (from:Point,to:Point,center:Point,rx:number,ry:number) => {
      const metric=(p:Point)=>Math.hypot((p[0]-center[0])/rx,(p[1]-center[1])/ry);
      const before=metric(from), after=metric(to);
      return after<1 && after<before-.001;
    };
    for (const [id,t] of this.tracks) {
      const a=t.actor;
      if(!t.exit&&!t.verified){
        t.unverifiedAge+=capacity;
        if(t.unverifiedAge>=WORKER_UNVERIFIED_STAGE_LEASE_MS/1000){
          if(this.expiredUnverified.size>=512){
            const oldest=this.expiredUnverified.keys().next().value;
            if(oldest!==undefined)this.expiredUnverified.delete(oldest);
          }
          this.expiredUnverified.set(id,t.runId);this.exit(t,layout);
          if(t.entryPending)continue;
        }
      }
      if(t.exit){t.exitAge+=capacity;if(!t.fallbackFade&&t.exitAge>=VISUAL_EXIT_DEADLINE)this.fallback(t);}
      if(t.fallbackFade){
        // Local fade never affects the queue or claims that Orca ended a task.
        t.threshold+=capacity;a.alpha=Math.max(0,1-t.threshold/.32);
        if(a.alpha===0)this.remove(t);
        continue;
      }
      if(t.entryPending){
        const [dx,dy]=layout.officeDoor;
        const others=[...this.tracks.values()].filter(o=>o!==t&&o.actor.alpha>.18);
        const family=others.filter(o=>o.actor.parentBotId===a.parentBotId).length;
        const occupied=others.some(o=>Math.abs(o.actor.x-dx)<=15&&o.actor.y>=dy-18&&o.actor.y<=dy+11)||
          botFeet.some(([x,y])=>Math.abs(x-dx)<=13&&Math.abs(y-dy)<9);
        if(family>=STAGE_HELPERS_PER_BOT)continue;
        t.entryAge+=capacity;
        if(this.thresholdOwner||this.entryOwner||occupied||this.crewTime<this.nextEntryAt){
          if(t.entryAge<35)continue;
          // An occupied doorway is not a new work-state claim. Only an already
          // confirmed live actor can quietly appear at its valid chair instead.
          if(!t.verified){this.remove(t);continue;}
          [a.x,a.y]=t.target;t.path=[];a.phase=t.intent;a.alpha=1;t.entryPending=undefined;
        }else{
          t.entryPending=undefined;t.actor.alpha=1;this.entryOwner=t;this.nextEntryAt=this.crewTime+ENTRY_INTERVAL;
        }
      }
      a.age=(a.age??0)+capacity;
      a.phaseAge=(a.phaseAge??0)+capacity;
      const parent=layout.botDesks.get(a.parentBotId);
      const following=!t.exit && a.phase!=='entering' && parent ? parentFrame?.(a.parentBotId) : null;
      const escort = following && parent && (following.kind==='desk'||t.intent==='waiting');
      if (escort && following && parent) {
        const goal: Point = [following.position[0]+t.target[0]-parent.x, following.position[1]+t.target[1]-parent.y];
        // Follow via the same corridors as the parent. Throttle replanning on pointer moves
        // and preserve the assigned seat, so release can route back from the current foot.
        if (!t.following || (a.age??0) >= (t.repathAt??0)) {
          const home = t.target;
          this.move(t, layout, layout.officeNavigation?.storageDivider ? petalClosestFloor(goal,layout.officeNavigation.floorObstacles) : goal, 'moving', true);
          t.target = home;
          t.following = true;
          t.repathAt = (a.age??0) + .08;
        }
      } else if (t.following) {
        t.following=false;
        this.move(t,layout,t.target,'moving',true);
      }
      let available=capacity;
      if(t.delay>0) {const hold=Math.min(t.delay,available);t.delay-=hold;available-=hold;}
      let budget=available*(escort ? 700 : SPEED);
      while (budget > .001 && t.path.length) {
        const leg=t.path[0];
        const travel=Math.min(budget,leg.length-leg.walked,t.exit?4.5:Infinity);
        const ratio=(leg.walked+travel)/leg.length;
        const next:Point=[leg.from[0]+(leg.to[0]-leg.from[0])*ratio,leg.from[1]+(leg.to[1]-leg.from[1])*ratio];
        if(t.exit) {
          // Every route merges here. Forecast offsets can drift when a walker yields to
          // a bot; the actual final leg remains exclusive through its owner's fade.
          const [doorX, doorY] = layout.officeDoor;
          const doorway=t.path.length===1||(Math.abs(next[0]-doorX)<=14&&next[1]>=doorY-18&&next[1]<=doorY+11);
          if(doorway&&(this.entryOwner||this.thresholdOwner&&this.thresholdOwner!==t)){
            a.bob=0;t.gateWait+=capacity;
            if(t.gateWait>STUCK_EXIT_SECONDS)this.fallback(t);
            break;
          }
          t.gateWait=0;
          const here:Point=[a.x,a.y];
          const blocked = botFeet.some(p=>hitAlong(here,next,p,14,5.2)) ||
            [...this.tracks.values()].some(o=>o!==t && o.actor.alpha>.18 &&
              hitAlong(here,next,[o.actor.x,o.actor.y],9.5,5.5));
          if(blocked) {
            a.bob=0;
            t.blocked += capacity;
            // If a stationary actor is parked ahead, try a short, checked sidestep, never through furniture.
            if(t.blocked>STUCK_EXIT_SECONDS)this.fallback(t);
            else if(t.blocked>.38)this.detour(t,leg,botFeet);
            break;
          }
          t.blocked=0;
          if (doorway) this.thresholdOwner = t;
        }
        leg.walked += travel;
        t.distance += travel;
        budget -= travel;
        a.x=next[0];a.y=next[1];
        if(this.entryOwner===t&&Math.hypot(a.x-layout.officeDoor[0],a.y-layout.officeDoor[1])>24)this.entryOwner=null;
        a.facing=walkFacing(leg.to[0]-leg.from[0],leg.to[1]-leg.from[1]);
        a.bob=-Math.abs(Math.sin(t.distance * .12))*2.2*Math.min(1, t.distance/8);
        if (ratio >= 1-1e-9) t.path.shift();
      }
      if(t.fallbackFade||t.path.length)continue;
      if(this.entryOwner===t)this.entryOwner=null;
      a.bob=0;
      if (escort) { a.phase='moving'; continue; }
      if (t.exit) {
        a.phase='threshold';
        t.threshold+=budget/SPEED;
        a.alpha=Math.max(0,1-t.threshold/THRESHOLD_SECONDS);
        if (a.alpha===0) {
          this.remove(t);
        }
      } else {
        const desk = layout.botDesks.get(a.parentBotId);
        a.facing=desk?.facing === 'left' ? 'Left' : 'Right';
        if(a.phase!==t.intent){a.phase=t.intent;a.phaseAge=0;}
      }
    }
    this.stepOccasionalHop(capacity);
  }

  private stepOccasionalHop(dt: number): void {
    this.crewTime += dt;
    const now = this.crewTime;
    if (this.hopping) {
      const { track, since } = this.hopping;
      const progress = (now - since) / HOP_DURATION;
      if (progress < 1 && track.actor.phase === 'working' &&
          (track.actor.phaseAge ?? 0) >= HOP_MIN_WORKING_AGE && this.tracks.get(track.actor.id) === track) {
        track.actor.hopProgress = progress;
        return;
      }
      track.actor.hopProgress = undefined;
      this.hopping = null;
    }
    if (now < this.nextHopAt) return;
    // One brief flourish in the whole office. The slot, cooldown, and recipient are
    // independent of chatter and live screen ticks, and don't reset on tool updates.
    const token = 'hop:' + this.hopSerial;
    let candidate: Track | undefined, best = Infinity;
    for (const t of this.tracks.values()) {
      if (t.actor.phase !== 'working' || (t.actor.phaseAge ?? 0) < HOP_MIN_WORKING_AGE || now < t.nextHopAt) continue;
      const score = hash(token + ':' + t.actor.id);
      if (score < best) { candidate = t; best = score; }
    }
    if (!candidate) { this.nextHopAt = now + 2.5; return; }
    this.hopSerial++;
    // 35–53s shared floor cooldown and 125–172s for an individual still seated.
    this.nextHopAt = now + 35 + (hash('next:' + token + ':' + candidate.actor.id) % 191) * .095;
    candidate.nextHopAt = now + 125 + (hash('rest:' + token + ':' + candidate.actor.id) % 101) * .47;
    candidate.actor.hopProgress = 0;
    this.hopping = { track:candidate, since:now };
  }

  private detour(t:Track, leg:Trail, bots:readonly Point[]): void {
    const a=t.actor, start:Point=[a.x,a.y], alongX=leg.from[0]!==leg.to[0];
    // The single-file threshold is exempt from passing: wait for the person ahead instead.
    const door=t.exitRoute?.at(-1);
    if (door && Math.hypot(start[0]-door[0],start[1]-door[1])<54) return;
    const sign=Math.sign(alongX ? leg.to[0]-a.x : leg.to[1]-a.y);
    const rest=leg.length-leg.walked;
    if(rest<.1) return;
    const solids=[...bots,...this.actors().filter(o=>o!==a&&o.alpha>.18).map((o):Point=>[o.x,o.y])];
    const near=(p:Point,q:Point,o:Point)=>{
      const cx=Math.max(Math.min(p[0],q[0]),Math.min(Math.max(p[0],q[0]),o[0]));
      const cy=Math.max(Math.min(p[1],q[1]),Math.min(Math.max(p[1],q[1]),o[1]));
      const closest = Math.hypot((cx-o[0])/12,(cy-o[1])/5.5);
      const initial = Math.hypot((p[0]-o[0])/12,(p[1]-o[1])/5.5);
      return closest < 1 && closest < initial-.001;
    };
    // Rejoin after the corner rather than repeatedly fighting for precisely the
    // same junction pixel. This clears crossing queues in narrow work aisles.
    const nextLeg=t.path[1];
    if (nextLeg && (nextLeg.from[0]!==nextLeg.to[0]) !== alongX && rest<=32) {
      const nextSign=Math.sign(alongX?nextLeg.to[1]-leg.to[1]:nextLeg.to[0]-leg.to[0]);
      for(const sidestep of [14,22,34,45,57,68]) {
        if (sidestep>=nextLeg.length) break;
        const p:Point=alongX?[a.x,a.y+nextSign*sidestep]:[a.x+nextSign*sidestep,a.y];
        const q:Point=alongX?[leg.to[0],p[1]]:[p[0],leg.to[1]];
        const points:Point[]=[start,p,q,nextLeg.to];
        if(!points.every((v,i)=>i===0||petalFloorSegmentClear(points[i-1],v,this.syncedLayout?.officeNavigation?.floorObstacles))) continue;
        if(solids.some(o=>near(start,p,o)||near(p,q,o))) continue;
        t.path.splice(0,2,...this.legs(points));
        t.blocked=0;
        return;
      }
    }
    // A pawn at a corner can trap a walker against a desk edge. Back up a few
    // pixels if the direct sidestep would approach it, then go around on clean floor.
    for(const back of [0,7,13,20]) {
      const pivot:Point=alongX?[a.x-sign*back,a.y]:[a.x,a.y-sign*back];
      for(const shift of [7,-7,12,-12,19,-19,25,-25,34,-34,43,-43]){
        for (const span of [...new Set([20,34,48,64,85].map(n=>Math.min(n,rest)))]) {
          const p:Point=alongX?[pivot[0],pivot[1]+shift]:[pivot[0]+shift,pivot[1]];
          const q:Point=alongX?[a.x+sign*span,p[1]]:[p[0],a.y+sign*span];
          const rejoin:Point=alongX?[q[0],a.y]:[a.x,q[1]];
          const points:Point[]=[start,pivot,p,q,rejoin,leg.to];
          if(!points.every((v,i)=>i===0||petalFloorSegmentClear(points[i-1],v,this.syncedLayout?.officeNavigation?.floorObstacles))) continue;
          if(solids.some(o=>points.slice(1,-1).some((v,i)=>near(points[i],v,o)))) continue;
          t.path.splice(0,1,...this.legs(points));
          t.blocked=0;
          return;
        }
      }
    }
  }
}
