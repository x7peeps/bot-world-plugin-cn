import type {OfficePoint} from './assets-catalog.ts';
import {petalFloorSegmentClear,petalWalkRoute,type PetalFloorObstacles} from './map-navigation.ts';
import type {MotionDirector} from './motion.ts';

export const OWNER_IDLE_ROAM_MS=600_000;
const BLOCKED_RETRY_MS=20_000, WALK_GAP_MS=50_000, CHECK_PATH_MS=110;
type Rect=readonly [number,number,number,number];
export type OwnerIdleObstacles=Readonly<{persons:readonly OfficePoint[];tokenBoard?:OfficePoint;floor?:PetalFloorObstacles}>;

// Small stopping bays around the owner's desk and inner aisles: no desk,
// doorway, facility seat, record player or lower-right caption reservation.
const BAYS:readonly OfficePoint[]=[
  [816,154],[837,203],[858,229],[867,320],[868,405],[865,477],
  [855,553],[629,218],[633,397],[642,488],[644,594],
];
const PROTECTED:readonly Rect[]=[
  [1250,585,1335,744], // entrance and assistant staging
  [944,653,1248,744], // record player, couch and caption approach
  [701,652,847,744],  // holiday tree and its gift bays
];
const nearest=(a:number,x:number,y:number)=>Math.max(Math.min(x,y),Math.min(Math.max(x,y),a));

export function ownerIdleSegmentClear(a:OfficePoint,b:OfficePoint,obstacles:OwnerIdleObstacles):boolean{
  if(!petalFloorSegmentClear(a,b,obstacles.floor))return false;
  const crosses=([l,t,r,d]:Rect)=>Math.max(a[0],b[0])>=l&&Math.min(a[0],b[0])<=r&&
    Math.max(a[1],b[1])>=t&&Math.min(a[1],b[1])<=d;
  if(PROTECTED.some(crosses))return false;
  const p=obstacles.tokenBoard;
  if(p&&crosses([p[0]-39,p[1]-16,p[0]+39,p[1]+14]))return false;
  return !obstacles.persons.some(([x,y])=>{
    const n=a[0]===b[0]?[a[0],nearest(y,a[1],b[1])]:[nearest(x,a[0],b[0]),a[1]];
    return (n[0]-x)**2+(n[1]-y)**2<32**2;
  });
}

/** Reuse already-rendered actor positions; no snapshots, paths, or task data are read by the planner. */
export function ownerIdleObstacles(motion:MotionDirector,tokenBoard?:OfficePoint):OwnerIdleObstacles{
  const persons:OfficePoint[]=[];
  for(const [id,desk] of motion.layout.botDesks){
    const p=motion.actorPose('bot:'+id,[desk.x,desk.y]);
    persons.push([p.footX,p.footY]);
    if(persons.length>=48)break;
  }
  for(const a of motion.studioAssistants.actors()){
    if(persons.length>=96)break;
    if(a.alpha>.18)persons.push([a.x,a.y]);
  }
  return {persons,tokenBoard,floor:motion.layout.officeNavigation?.floorObstacles};
}

/** At most three attempts, and only when a new walk is due. */
export function ownerIdleRoute(from:OfficePoint,seed:number,obstacles:OwnerIdleObstacles):OfficePoint[]|null{
  const sample=Number.isFinite(seed)?Math.max(0,Math.min(.9999,seed)):0;
  const nearby=BAYS.filter(([x,y])=>{
    const distance=Math.abs(x-from[0])+Math.abs(y-from[1]);
    return distance>=56&&distance<=265&&ownerIdleSegmentClear([x,y],[x,y],obstacles);
  });
  const start=Math.floor(sample*nearby.length);
  for(let i=0;i<Math.min(3,nearby.length);i++){
    const route=petalWalkRoute(from,nearby[(start+i)%nearby.length],obstacles.floor);
    if(route&&route.length>1&&route.every((p,j)=>!j||ownerIdleSegmentClear(route[j-1],p,obstacles)))return route;
  }
  return null;
}

export class OwnerIdleRoam{
  private allowed:boolean|undefined;
  private due:number;
  constructor(now:number){this.due=now+OWNER_IDLE_ROAM_MS;}
  interact(now:number){this.due=now+OWNER_IDLE_ROAM_MS;}
  tick(now:number,allowed:boolean,tryWalk:()=>boolean):number {
    if(this.allowed!==undefined&&this.allowed!==allowed)this.interact(now);
    this.allowed=allowed;
    if(!allowed)return BLOCKED_RETRY_MS;
    if(now>=this.due)this.due=now+(tryWalk()?WALK_GAP_MS:BLOCKED_RETRY_MS);
    return Math.max(1,this.due-now);
  }
}

type OwnerIdleBinding={
  allowed:()=>boolean;
  tryWalk:()=>boolean;
  walking:()=>boolean;
  cancel:()=>boolean;
  pathClear:()=>boolean;
  changed:()=>void;
  manualActivity?:()=>void;
};

/** Only the operator frame may bind this. No raw input, action, timer, or
 * autonomous route is published to a capture/viewer or plugin storage. */
export function bindOwnerIdleRoam(win:Window,input:OwnerIdleBinding){
  const clock=()=>win.performance.now(), plan=new OwnerIdleRoam(clock());
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  let timer:number|null=null, due=0, pathCheck=0, disposed=false;
  let pressed:number|null=null, notifyPending=false;
  const allowed=()=>!disposed&&!motion.matches&&pressed===null&&input.allowed();
  const notify=()=>{
    if(notifyPending)return;
    notifyPending=true;
    queueMicrotask(()=>{notifyPending=false;if(!disposed)input.changed();});
  };
  const stop=()=>{if(input.cancel())notify();};
  function sync(){
    if(disposed)return;
    const now=clock(), canWalk=allowed();
    if(!canWalk)stop();
    const wait=plan.tick(now,canWalk,()=>{
      if(!input.tryWalk())return false;
      pathCheck=0;notify();return true;
    });
    const next=now+wait;
    if(timer!==null&&Math.abs(next-due)<250)return;
    if(timer!==null)win.clearTimeout(timer);
    due=next;timer=win.setTimeout(()=>{timer=null;sync();},wait);
  }
  const activity=()=>{stop();plan.interact(clock());input.manualActivity?.();sync();};
  const keyboard=(ev:KeyboardEvent)=>{if(ev.isTrusted)activity();};
  const scroll=(ev:WheelEvent)=>{if(ev.isTrusted)activity();};
  const pointer=(ev:PointerEvent)=>{
    if(!ev.isTrusted)return;
    if(ev.isPrimary)pressed=ev.pointerId;
    activity();
  };
  const release=(ev:PointerEvent)=>{
    if(!ev.isTrusted||pressed!==ev.pointerId)return;
    pressed=null;activity();
  };
  const blur=()=>{pressed=null;sync();};
  motion.addEventListener('change',sync);
  win.addEventListener('keydown',keyboard,true);
  win.addEventListener('wheel',scroll,{capture:true,passive:true});
  win.addEventListener('pointerdown',pointer,true);
  win.addEventListener('pointerup',release,true);
  win.addEventListener('pointercancel',release,true);
  win.addEventListener('blur',blur);
  win.addEventListener('focus',sync);
  return {
    sync,
    frame(now:number){
      if(!input.walking())return;
      if(!allowed()){stop();return;}
      if(now<pathCheck)return;
      pathCheck=now+CHECK_PATH_MS;
      if(!input.pathClear())stop();
    },
    dispose(){
      disposed=true;stop();
      if(timer!==null)win.clearTimeout(timer);
      win.removeEventListener('keydown',keyboard,true);
      win.removeEventListener('wheel',scroll,true);
      win.removeEventListener('pointerdown',pointer,true);
      win.removeEventListener('pointerup',release,true);
      win.removeEventListener('pointercancel',release,true);
      win.removeEventListener('blur',blur);
      win.removeEventListener('focus',sync);
      motion.removeEventListener('change',sync);
    },
  };
}
