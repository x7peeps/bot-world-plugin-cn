import {OWNER_SOFA_SLOT} from './owner-sofa-rest.ts';
import {OWNER_DESK_FOOT} from './owner-scene.ts';
import { walkFacing } from './walk-facing.ts';
import { type WorldSnapshot, isSafeKey } from '../src/types.ts';
import type { Facing } from './motion.ts';
import type { OfficePoint } from './assets-catalog.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';
import { petalClosestFloor, petalFloorSegmentClear, petalWalkRoute,type PetalFloorObstacles } from './map-navigation.ts';
import { PETAL_OWNER_TIME, type PetalFacility } from './petal-recreation.ts';

export const OWNER_MIN_X = 0.06;
export const OWNER_MAX_X = 0.94;
export const OWNER_MIN_Y = 0.14;
export const OWNER_MAX_Y = 0.9;
export const OWNER_PROXIMITY_RADIUS = 0.11;
export const OWNER_WALK_SPEED = 0.26;
export const OWNER_INTERACTION_COOLDOWN_MS = 3_000;

export type OwnerInteractionAction = 'high_five' | 'coffee';

export type OwnerMoveDir = 'up' | 'down' | 'left' | 'right';

export type OwnerRipple = {
  x: number;
  y: number;
  age: number;
  ttl: number;
};

export type NearbyBotMatch = {
  botId: string;
  distance: number;
};

export function clampOwnerCoord(nx: number, ny: number): [number, number] {
  const cx = Number.isFinite(nx) ? Math.max(OWNER_MIN_X, Math.min(OWNER_MAX_X, nx)) : 0.5;
  const cy = Number.isFinite(ny) ? Math.max(OWNER_MIN_Y, Math.min(OWNER_MAX_Y, ny)) : 0.3;
  return [cx, cy];
}

export function mapKeyToOwnerMoveDir(key: string): OwnerMoveDir | null {
  if (typeof key !== 'string') return null;
  switch (key.toLowerCase()) {
    case 'w':
    case 'arrowup':
      return 'up';
    case 's':
    case 'arrowdown':
      return 'down';
    case 'a':
    case 'arrowleft':
      return 'left';
    case 'd':
    case 'arrowright':
      return 'right';
    default:
      return null;
  }
}

export class OwnerAvatarController {
  roaming = false;
  x = 0.6;
  y = 0.28;
  facing: Facing = 'Right';
  walkPhase = 0;
  isMoving = false;
  targetX: number | null = null;
  targetY: number | null = null;
  ripple: OwnerRipple | null = null;

  private floor: OfficePoint | undefined;
  private floorObstacles:PetalFloorObstacles|undefined;
  private waypoints: Array<[number,number]> = [];
  private automatic = false;
  private automaticStand = false;
  get currentFloorObstacles(){return this.floorObstacles;}
  get autoWalking(){return this.automatic;}
  // An autonomous stroll from the desk can stop outside the desk without
  // turning a previously idle operator into a permanently ticking manual walker.
  get needsRoamFrame(){return this.roaming&&(!this.automaticStand||this.automatic);}
  get autoFoot():OfficePoint|null{
    if(!this.floor||this.leisure||this.heldDirs.size||this.targetX!==null||this.isMoving)return null;
    return this.roaming?[this.x*this.floor[0],this.y*this.floor[1]]:OWNER_DESK_FOOT;
  }
  get autoSegment():readonly [OfficePoint,OfficePoint]|null{
    if(!this.automatic||!this.floor||this.targetX===null||this.targetY===null)return null;
    const [w,h]=this.floor;
    const to:OfficePoint=[this.targetX*w,this.targetY*h];
    const x=this.x*w,y=this.y*h;
    // Recover exact authored axes after division/multiplication in normalized space.
    return [[Math.abs(x-to[0])<1e-7?to[0]:x,Math.abs(y-to[1])<1e-7?to[1]:y],to];
  }
  startAutoWalk(route:readonly OfficePoint[]):boolean{
    const from=this.autoFoot;
    if(!from||!this.floor||route.length<2||route.length>32||
      route[0][0]!==from[0]||route[0][1]!==from[1]||
      !route.every((p,i)=>!i||petalFloorSegmentClear(route[i-1],p,this.floorObstacles)))return false;
    const [w,h]=this.floor;
    if(!this.roaming)this.automaticStand=true;
    this.roaming=true;this.x=from[0]/w;this.y=from[1]/h;
    this.waypoints=route.slice(1).map(([x,y])=>[x/w,y/h]);
    [this.targetX,this.targetY]=this.waypoints.shift()!;
    this.ripple=null;this.automatic=true;
    return true;
  }
  cancelAutoWalk():boolean{
    if(!this.automatic)return false;
    this.automatic=false;this.waypoints=[];
    this.targetX=this.targetY=null;this.isMoving=false;
    return true;
  }
  private leisure: { kind:PetalFacility; foot:OfficePoint; slot:number; age:number; release?:()=>void; ownerLong?:true } | null = null;
  private sofaReturn:[number,number]|null=null;
  get longSofa(){return this.leisure?.ownerLong===true;}
  get sofaResting(){return this.longSofa&&!this.isMoving&&this.targetX===null&&this.waypoints.length===0;}

  get facility(): PetalFacility | undefined { return this.leisure?.kind; }
  get facilitySlot():number|undefined{return this.leisure?.slot;}

  get recreation(): OfficeBreakVisual | undefined {
    const a=this.leisure;
    if(!a||this.isMoving||this.targetX!==null||this.waypoints.length)return undefined;
    return {botId:'owner',kind:a.kind,slot:a.slot,phase:'action',time:a.age,
      progress:Math.min(1,a.age/PETAL_OWNER_TIME[a.kind]),position:a.foot,heading:this.facing};
  }

  configurePetalFloor(size?:OfficePoint,obstacles?:PetalFloorObstacles): void {
    const sameRoom=this.floor?.[0]===size?.[0]&&this.floor?.[1]===size?.[1];
    if(sameRoom&&this.floorObstacles===obstacles)return;
    this.floorObstacles=size?obstacles:undefined;
    if(sameRoom&&size){
      this.cancelAutoWalk();
      if(!this.roaming||this.sofaResting)return;
      const [w,h]=size,at=petalClosestFloor([this.x*w,this.y*h],obstacles);
      this.x=at[0]/w;this.y=at[1]/h;
      if(this.targetX===null||this.targetY===null)return;
      const end=this.waypoints.at(-1)??[this.targetX,this.targetY];
      const target=petalClosestFloor([end[0]*w,end[1]*h],obstacles);
      const next=petalWalkRoute(at,target,obstacles);
      this.waypoints=next?.slice(1).map(([x,y])=>[x/w,y/h])??[];
      const first=this.waypoints.shift();this.targetX=first?.[0]??null;this.targetY=first?.[1]??null;
      if(!first)this.isMoving=false;
      return;
    }
    this.cancelAutoWalk();
    this.floor=size;
    this.waypoints=[];
    this.releaseLeisure();
    this.targetX=null;
    this.targetY=null;
    if(size&&this.roaming){
      const [x,y]=petalClosestFloor([this.x*size[0],this.y*size[1]],this.floorObstacles);
      this.x=x/size[0];this.y=y/size[1];
    }
  }

  visitFacility(kind:PetalFacility,foot:OfficePoint,slot=0,release?:()=>void,explicitInterrupt=false):boolean {
    if(!this.floor||!this.roaming)return false;
    if(!this.walkToNormalized(foot[0]/this.floor[0],foot[1]/this.floor[1],explicitInterrupt))return false;
    this.leisure={kind,foot,slot,age:0,release};
    return true;
  }

  startLongSofa(foot:OfficePoint,bossDeskNorm:readonly [number,number]):boolean{
    if(!this.floor||this.longSofa)return false;
    if(!this.roaming)this.setRoaming(true,bossDeskNorm);
    const back:[number,number]=[this.x,this.y];
    if(!this.walkToNormalized(foot[0]/this.floor[0],foot[1]/this.floor[1]))return false;
    this.sofaReturn=back;this.leisure={kind:'sofa',foot,slot:OWNER_SOFA_SLOT,age:0,ownerLong:true};
    return true;
  }

  restoreLongSofa(foot:OfficePoint,bossDeskNorm:readonly [number,number]){
    if(!this.floor||this.longSofa)return;
    this.setRoaming(true,bossDeskNorm);
    this.releaseLeisure();this.clearKeys();this.waypoints=[];this.targetX=this.targetY=null;
    this.sofaReturn=clampOwnerCoord(bossDeskNorm[0],bossDeskNorm[1]+.04);
    const [x,y]=petalClosestFloor(foot,this.floorObstacles);
    this.x=x/this.floor[0];this.y=y/this.floor[1];this.isMoving=false;this.ripple=null;this.facing='Left';
    this.leisure={kind:'sofa',foot,slot:OWNER_SOFA_SLOT,age:0,ownerLong:true};
  }

  leaveLongSofa(bossDeskNorm:readonly [number,number]):boolean{
    if(!this.longSofa)return false;
    const back=this.sofaReturn??clampOwnerCoord(bossDeskNorm[0],bossDeskNorm[1]+.04);
    this.releaseLeisure();this.clearKeys();
    this.waypoints=[];this.targetX=this.targetY=null;this.isMoving=false;
    if(!this.walkToNormalized(back[0],back[1]))this.anchorToBossDesk(bossDeskNorm);
    return true;
  }

  private releaseLeisure(){
    const exit=this.leisure?.release;
    this.leisure=null;this.sofaReturn=null;
    exit?.();
  }

  cancelFacility(): void {
    if(!this.leisure||this.longSofa)return;
    this.releaseLeisure();
    this.targetX=null;this.targetY=null;this.waypoints=[];this.ripple=null;this.isMoving=false;
  }

  private readonly heldDirs = new Set<OwnerMoveDir>();
  private readonly cooldowns = new Map<string, number>();

  anchorToBossDesk(bossDeskNorm: readonly [number, number]): void {
    if(this.longSofa)return;
    this.cancelAutoWalk();this.automaticStand=false;
    const [cx, cy] = clampOwnerCoord(bossDeskNorm[0], bossDeskNorm[1]);
    this.x = cx;
    this.y = cy;
    this.targetX = null;
    this.targetY = null;
    this.isMoving = false;
    this.ripple = null;
    this.waypoints=[];this.releaseLeisure();
  }

  setRoaming(enabled: boolean, bossDeskNorm?: readonly [number, number]): void {
    this.cancelAutoWalk();this.automaticStand=false;
    if (this.roaming === enabled||this.longSofa) return;
    this.roaming = enabled;
    this.heldDirs.clear();
    this.targetX = null;
    this.targetY = null;
    this.isMoving = false;
    this.ripple = null;
    this.waypoints=[];this.releaseLeisure();
    if (bossDeskNorm) {
      if (enabled) {
        // Step just in front of the Owner Desk so the avatar is immediately visible
        const [cx, cy] = clampOwnerCoord(bossDeskNorm[0], bossDeskNorm[1] + 0.04);
        this.x = cx;
        this.y = cy;
      } else {
        this.anchorToBossDesk(bossDeskNorm);
      }
    }
  }

  toggleRoaming(bossDeskNorm?: readonly [number, number]): boolean {
    this.setRoaming(!this.roaming, bossDeskNorm);
    return this.roaming;
  }

  clearKeys(): void {
    this.heldDirs.clear();
  }

  setMoveKey(key: string, pressed: boolean): boolean {
    const dir = mapKeyToOwnerMoveDir(key);
    if (!dir) return false;
    if(this.longSofa)return true;
    if (pressed) {
      this.cancelAutoWalk();this.automaticStand=false;
      this.heldDirs.add(dir);
      this.waypoints=[];this.releaseLeisure();
      this.targetX = null;
      this.targetY = null;
    } else {
      this.heldDirs.delete(dir);
    }
    return true;
  }

  walkToNormalized(nx: number, ny: number,explicitInterrupt=false): boolean {
    if (!this.roaming||this.longSofa&&!explicitInterrupt) return false;
    this.cancelAutoWalk();this.automaticStand=false;
    let [cx, cy] = clampOwnerCoord(nx, ny);
    if(this.floor) {
      const [w,h]=this.floor;
      const from:OfficePoint=[this.x*w,this.y*h];
      const to=petalClosestFloor([nx*w,ny*h],this.floorObstacles);
      const route=petalWalkRoute(from,to,this.floorObstacles);
      if(!route)return false;
      this.waypoints=route.slice(1).map(([x,y])=>[x/w,y/h]);
      [cx,cy]=to.map((v,i)=>v/this.floor![i]) as [number,number];
    }
    const next=this.waypoints.shift()??[cx,cy];
    this.releaseLeisure();
    this.heldDirs.clear();
    [this.targetX,this.targetY]=next;
    this.ripple = { x: cx, y: cy, age: 0, ttl: 0.75 };
    return true;
  }

  step(dtSecs: number): boolean {
    const dt = Number.isFinite(dtSecs) ? Math.max(0, Math.min(0.25, dtSecs)) : 0;
    if (dt <= 0) return false;

    let changed = false;
    if (this.ripple) {
      this.ripple.age += dt;
      if (this.ripple.age >= this.ripple.ttl) {
        this.ripple = null;
      }
      changed = true;
    }

    if (!this.roaming) {
      this.isMoving = false;
      return changed;
    }

    let vx = 0;
    let vy = 0;
    if (this.heldDirs.has('left')) vx -= 1;
    if (this.heldDirs.has('right')) vx += 1;
    if (this.heldDirs.has('up')) vy -= 1;
    if (this.heldDirs.has('down')) vy += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      const stepDist = OWNER_WALK_SPEED * dt;
      const dx = (vx / len) * stepDist;
      const dy = (vy / len) * stepDist;
      this.facing=walkFacing(dx,dy);
      const [nx, ny] = this.floor ? [this.x+dx,this.y+dy] : clampOwnerCoord(this.x + dx, this.y + dy);
      if(this.floor){
        const [w,h]=this.floor;
        const a:OfficePoint=[this.x*w,this.y*h], q:OfficePoint=[nx*w,ny*h];
        if(petalFloorSegmentClear(a,[q[0],a[1]],this.floorObstacles))this.x=nx;
        if(petalFloorSegmentClear([this.x*w,a[1]],[this.x*w,q[1]],this.floorObstacles))this.y=ny;
      } else { this.x=nx;this.y=ny; }
      this.walkPhase += dt * 13;
      this.isMoving = true;
      return true;
    }

    if (this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      const stepDist = OWNER_WALK_SPEED * dt;
      if (dist <= stepDist || dist < 0.002) {
        const [nx, ny] = this.floor ? [this.targetX,this.targetY] : clampOwnerCoord(this.targetX, this.targetY);
        this.x = nx;
        this.y = ny;
        const next=this.waypoints.shift();
        this.targetX=next?.[0]??null;
        this.targetY=next?.[1]??null;
        this.isMoving=Boolean(next);
        if(!next)this.automatic=false;
      } else {
        this.facing=walkFacing(dx,dy);
        const x=this.x+(dx/dist)*stepDist, y=this.y+(dy/dist)*stepDist;
        const [nx,ny]=this.floor?[x,y]:clampOwnerCoord(x,y);
        this.x = nx;
        this.y = ny;
        this.walkPhase += dt * 13;
        this.isMoving = true;
      }
      return true;
    }

    if(this.leisure&&!this.leisure.ownerLong) {
      this.leisure.age+=dt;
      if(this.leisure.age>=PETAL_OWNER_TIME[this.leisure.kind])this.releaseLeisure();
      changed=true;
    }
    if (this.isMoving) {
      this.isMoving = false;
      changed = true;
    }
    return changed;
  }

  findNearbyBot(
    snapshot: WorldSnapshot,
    botPositionsNorm: ReadonlyMap<string, readonly [number, number]>,
    radius: number = OWNER_PROXIMITY_RADIUS
  ): NearbyBotMatch | null {
    if (!this.roaming||this.longSofa) return null;
    let best: NearbyBotMatch | null = null;
    for (const [botId, pos] of botPositionsNorm.entries()) {
      if (!isSafeKey(botId) || !Object.hasOwn(snapshot.bots, botId)) continue;
      const d = this.floor ? Math.hypot((pos[0]-this.x)*this.floor[0],(pos[1]-this.y)*this.floor[1])
        : Math.hypot(pos[0] - this.x, pos[1] - this.y);
      if (d <= (this.floor?66:radius) && (!best || d < best.distance || (d === best.distance && botId < best.botId))) {
        best = { botId, distance: d };
      }
    }
    return best;
  }

  cooldownRemainingMs(
    botId: string,
    action: OwnerInteractionAction,
    nowMs: number = Date.now(),
    cooldownMs: number = OWNER_INTERACTION_COOLDOWN_MS
  ): number {
    const key = `${botId}:${action}`;
    const last = this.cooldowns.get(key);
    if (last === undefined) return 0;
    return Math.max(0, cooldownMs - (nowMs - last));
  }

  canInteract(
    botId: string,
    action: OwnerInteractionAction,
    nowMs: number = Date.now(),
    cooldownMs: number = OWNER_INTERACTION_COOLDOWN_MS
  ): boolean {
    return this.cooldownRemainingMs(botId, action, nowMs, cooldownMs) === 0;
  }

  recordInteraction(
    botId: string,
    action: OwnerInteractionAction,
    nowMs: number = Date.now()
  ): void {
    const key = `${botId}:${action}`;
    if (this.cooldowns.size >= 512) {
      const oldest = this.cooldowns.keys().next().value;
      if (oldest !== undefined) this.cooldowns.delete(oldest);
    }
    this.cooldowns.set(key, nowMs);
  }
}
