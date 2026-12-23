import {recordVisit} from './record-player.ts';
import { walkFacing, type WalkFacing } from './walk-facing.ts';
import { facilitySeats,isSharedFitness } from './facility-seats.ts';
import type { OfficeInteractions, OfficeNavigation, OfficePoint, OfficeScreen } from './assets-catalog.ts';
import { officeInteractionRoute, petalWalkRoute,type PetalFloorObstacles } from './map-navigation.ts';
import type { BotState, WorldSnapshot } from '../src/types.ts';
import type { PetalFacility } from './petal-recreation.ts';

export const OFFICE_BREAKS = ['tea','sofa','stretch','phone','nap','books','window','arcade','slack','cycle','dumbbell','yoga','records'] as const;
export type OfficeBreakKind = typeof OFFICE_BREAKS[number];
export type OfficeBreakPhase = 'outbound' | 'action' | 'inbound';
export const OFFICE_BREAK_DURATION: Readonly<Record<OfficeBreakKind, number>> = {
  tea: 17,
  sofa: 25,
  phone: 10,
  window: 15,
  stretch: 13,
  dumbbell: 14,
  yoga: 13,
  slack: 11,
  nap: 12,
  books: 21,
  cycle: 16,
  arcade: 22,
  records: 9,
};
export const MAX_OFFICE_BREAKS = 6;
export const PETAL_WINDOW_PAUSES:readonly OfficePoint[]=[[1019,166],[1095,165]];
const STANCE_OPTIONS=['phone','nap','slack'] as const;
export function deskActivity(kind:OfficeBreakKind):kind is typeof STANCE_OPTIONS[number] {
  return (STANCE_OPTIONS as readonly string[]).includes(kind);
}
const INITIAL_DELAY = 1.2;
const BETWEEN_BREAKS = 2.4;
const WALK_SPEED = 230;
const WAVE_SIZE = 3;
const CARGO_SECONDS = .8;
const EPS = 1e-8;

export type OfficeBreakSeat = { id: string; foot: OfficePoint; screen?: OfficeScreen };
type RunningBreak = {
  // One companion can warm up on nearby equipment while waiting for the bike.
  nextBike?: boolean;
  longSleep?:boolean;
  waking?:boolean;
  automatic?:boolean;
  departureDelay?:number;
  speed: number;
  botId: string;
  slot?: number;
  kind: OfficeBreakKind;
  phase: OfficeBreakPhase;
  time: number;
  path: readonly OfficePoint[];
  distance: number;
  returnPath?: readonly OfficePoint[];
  rerouted?: boolean;
  inboundOffset?: number;
  manualStatus?: BotState['status']['kind'];
  desk: OfficePoint;
  screen?: OfficeScreen;
};

export type OfficeBreakVisual = {
  botId: string;
  slot?: number;
  kind: OfficeBreakKind;
  phase: OfficeBreakPhase;
  time: number;
  progress: number;
  manual?: boolean;
  longSleep?:boolean;
  waking?:boolean;
  /** 0 when carried, 1 when the keepsake is resting beside the facility. */
  cargoProgress?: number;
  position: OfficePoint;
  heading: WalkFacing;
  screen?: OfficeScreen;
};

export function isOfficeVisitAway(visit:OfficeBreakVisual):boolean {
  return !deskActivity(visit.kind)||(visit.longSleep===true||visit.waking===true)&&visit.phase!=='action';
}
export function officeWorkItemOwners(snapshot:WorldSnapshot):ReadonlySet<string>{
  const owners=new Set<string>();
  for(const item of Object.values(snapshot.items))if(item.ownerBotId&&(item.status==='in_progress'||item.status==='needs_you'))owners.add(item.ownerBotId);
  return owners;
}
export function idleForOfficeBreak(bot: BotState | undefined, snapshot?: WorldSnapshot, busyItems?:ReadonlySet<string>): boolean {
  if (!bot || bot.paused || bot.status.kind !== 'Idle' || bot.currentTool ||
      bot.activeWorkerCount || bot.needsYouCount) return false;
  // Normalization can keep the title of a previous chat, and the privacy view
  // adds a display label even for Idle bots. Once Orca has synced the actual
  // statuses and work items, those signals decide eligibility, not this label.
  // Keep the conservative fallback for partial or standalone data.
  if (bot.currentTaskTitle && !(snapshot && (snapshot.initialSyncComplete || bot.homeChatId))) return false;
  if(busyItems)return !busyItems.has(bot.id);
  return !snapshot || !Object.values(snapshot.items).some(item =>
    item.ownerBotId === bot.id && (item.status === 'in_progress' || item.status === 'needs_you'));
}

function pathLength(points: readonly OfficePoint[]): number {
  return points.slice(1).reduce((d,[x,y],i)=>d+Math.hypot(x-points[i][0],y-points[i][1]),0);
}

function pathPosition(path: readonly OfficePoint[], distance: number): { position: OfficePoint; heading: WalkFacing } {
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const length = Math.hypot(bx - ax, by - ay);
    if (length <= EPS) continue;
    if (distance + EPS < length || i === path.length - 1) {
      const t = Math.min(1, distance / length);
      return { position: [ax + (bx - ax) * t, ay + (by - ay) * t], heading: walkFacing(bx-ax,by-ay) };
    }
    distance -= length;
  }
  return { position: path[path.length - 1], heading: 'Right' };
}

/** Purely decorative, bounded and memory-only. No status, notifications or events are written. */
export class OfficeBreaks {
  private readonly running = new Map<string, RunningBreak>();
  private floor:PetalFloorObstacles|undefined;
  private readonly settling = new Map<string, number>();
  private untilNext = INITIAL_DELAY;
  private nextKind = 0;
  private nextSeat = 0;
  private nextDeskBreak=0;
  private auto=true;
  private enabled = false;
  private reservedByOwner?: PetalFacility;
  private sharedSofaWithOwner=false;
  private ownerSlot?:number;

  private walkRoute(a:OfficePoint,b:OfficePoint){return petalWalkRoute(a,b,this.floor);}

  useFloor(floor?:PetalFloorObstacles):void{
    if(this.floor===floor)return;
    this.floor=floor;
    for(const [id,a] of this.running){
      const at=this.frame(a).position;
      const destination=a.phase==='inbound'?a.desk:a.path.at(-1)??a.desk;
      const home=this.walkRoute(destination,a.desk);
      if(!home){this.settleFor(id);continue;}
      if(a.phase==='action'){a.returnPath=home;continue;}
      const next=this.walkRoute(at,destination);
      if(!next){this.settleFor(id);continue;}
      a.path=a.phase==='inbound'?[...next].reverse():next;
      a.distance=pathLength(next);a.inboundOffset=0;a.time=0;
      if(a.phase==='outbound')a.returnPath=home;
    }
  }

  reset(): void {
    this.running.clear();
    this.settling.clear();
    this.enabled = false;
    this.untilNext = INITIAL_DELAY;
    this.nextKind = 0;
    this.nextSeat = 0;
    this.nextDeskBreak=0;
    this.reservedByOwner=undefined;this.ownerSlot=undefined;this.sharedSofaWithOwner=false;
  }

  setAutomatic(enabled:boolean){
    if(this.auto===enabled)return;
    this.auto=enabled;
    if(!enabled){
      for(const v of this.running.values())if(v.automatic)this.settleFor(v.botId);
    }else this.untilNext=Math.min(this.untilNext,INITIAL_DELAY);
  }

  cancelFor(id: string): void {
    this.running.delete(id);
  }

  settleFor(id: string): void {
    this.cancelFor(id);
    this.settling.set(id, BETWEEN_BREAKS);
  }

  /** Keep a visitor on its current leg. Replan only the remaining trip to the replacement desk. */
  redirectHome(seat: OfficeBreakSeat): boolean {
    const visit = this.running.get(seat.id);
    if(!visit)return false;
    if(visit.longSleep&&visit.kind==='nap'){
      visit.desk=seat.foot;visit.screen=seat.screen;
      if(visit.phase==='action'){visit.path=[seat.foot];visit.distance=0;return true;}
      const path=this.walkRoute(this.frame(visit).position,seat.foot);
      if(!path)return false;
      visit.path=path;visit.distance=pathLength(path);visit.time=0;return true;
    }
    if(deskActivity(visit.kind)&&!visit.waking)return false;
    const inbound = visit.phase==='inbound';
    const origin = inbound ? this.frame(visit).position : visit.path.at(-1)!;
    const route = this.walkRoute(origin,seat.foot);
    if (!route) return false;
    visit.desk = seat.foot;
    visit.screen = seat.screen;
    visit.rerouted = true;
    if (inbound) {
      visit.inboundOffset = visit.time * visit.speed;
      visit.path = [...route].reverse();
      visit.distance = visit.inboundOffset + pathLength(route);
    } else {
      visit.returnPath = route;
    }
    return true;
  }

  reconcile(enabled: boolean, canAct: (id: string) => boolean): void {
    if (!enabled) {
      if (this.enabled) this.reset();
      return;
    }
    this.enabled = true;
    for(const [id,visit] of this.running)if(!canAct(id)&&!visit.waking){
      if(!visit.longSleep||!this.wakeSleeper(visit))this.cancelFor(id);
    }
  }

  private freeSlot(kind: PetalFacility|'window'|'records', g: OfficeInteractions, id: string) {
    if (this.reservedByOwner===kind&&!isSharedFitness(kind)&&!(kind==='sofa'&&this.sharedSofaWithOwner)) return -1;
    const busy = new Set<number>();
    if(this.reservedByOwner===kind&&(isSharedFitness(kind)||kind==='sofa'&&this.sharedSofaWithOwner))busy.add(this.ownerSlot??0);
    for (const v of this.running.values()) {
      if(v.botId===id||v.waking)continue;
      if (kind === 'cycle' && v.nextBike) return -1;
      // Hold the landing until the departing bot has cleared its first steps.
      if (v.kind === kind && (v.phase !== 'inbound' || v.time < .35)) busy.add(v.slot ?? 0);
    }
    return (kind==='window'?PETAL_WINDOW_PAUSES:kind==='records'?[recordVisit(g.fixtures)]:facilitySeats(kind,g)).findIndex((_,i)=>!busy.has(i));
  }

  isLongSleeper(id:string){return this.running.get(id)?.longSleep===true;}
  get sleepingIds(){return new Set([...this.running.values()].filter(x=>x.longSleep).map(x=>x.botId));}

  private wakeSleeper(a:RunningBreak){
    const origin=this.frame(a).position;
    const route=this.walkRoute(origin,a.desk);
    if(!route||route.length<2)return false;
    a.path=[...route].reverse();a.distance=pathLength(route);a.inboundOffset=0;
    a.phase='inbound';a.time=0;a.longSleep=false;a.waking=true;
    a.nextBike=false;a.returnPath=undefined;a.departureDelay=0;
    return true;
  }

  syncLongSleep(wanted:ReadonlySet<string>,seats:readonly OfficeBreakSeat[],decor:OfficeInteractions){
    if(!this.enabled)return;
    if(!wanted.size&&![...this.running.values()].some(x=>x.longSleep||x.waking))return;
    const live=new Set(seats.map(s=>s.id));
    for(const [id,r] of this.running){
      if(!live.has(id)){this.running.delete(id);continue;}
      if(r.longSleep&&!wanted.has(id)&&!this.wakeSleeper(r))this.running.delete(id);
    }
    for(const seat of seats){
      if(!wanted.has(seat.id)||this.isLongSleeper(seat.id))continue;
      const origin=this.visualFor(seat.id)?.position??seat.foot;
      const couch=facilitySeats('sofa',decor);
      const busy=new Set([...this.running.values()].filter(v=>v.botId!==seat.id&&v.kind==='sofa'&&!v.waking&&
        (v.phase!=='inbound'||v.time<.35)).map(v=>v.slot??0));
      // Reserve the original host cushion for the owner. Nearby bots go to the
      // other two cushions; everybody else powers down at their own desk.
      let slot=-1;
      if(this.reservedByOwner!=='sofa'||this.sharedSofaWithOwner)for(const i of [0,2]){
        const p=couch[i];
        if(p&&!busy.has(i)&&Math.hypot(origin[0]-p[0],origin[1]-p[1])<=850){slot=i;break;}
      }
      let kind:'sofa'|'nap'=slot<0?'nap':'sofa';
      let target=slot<0?seat.foot:couch[slot];
      let path=this.walkRoute(origin,target);
      if(!path||!this.walkRoute(target,seat.foot)){
        kind='nap';slot=-1;target=seat.foot;path=this.walkRoute(origin,target);
      }
      if(!path)continue;
      const distance=pathLength(path);
      this.running.set(seat.id,{botId:seat.id,kind,slot:Math.max(0,slot),longSleep:true,
        time:0,distance,path,speed:WALK_SPEED,desk:seat.foot,screen:seat.screen,
        phase:distance>EPS?'outbound':'action'});
    }
  }

  dropAt(kind: PetalFacility, seat: OfficeBreakSeat, decor: OfficeInteractions, bot: BotState, snapshot?: WorldSnapshot): boolean {
    if (!this.enabled || !idleForOfficeBreak(bot,snapshot) || !Object.hasOwn(decor.spots,kind) || (this.reservedByOwner===kind&&!isSharedFitness(kind)&&!(kind==='sofa'&&this.sharedSofaWithOwner))) return false;
    let slot = this.freeSlot(kind,decor,seat.id);
    let nextBike = false;
    if (slot < 0 && (kind === 'stretch' || kind === 'yoga')) {
      kind = kind === 'stretch' ? 'yoga' : 'stretch';
      slot = this.freeSlot(kind,decor,seat.id);
    } else if (slot < 0 && kind === 'cycle') {
      if ([...this.running.values()].some(v=>v.nextBike && v.botId!==seat.id)) return false;
      const warmup = (['dumbbell','stretch','yoga'] as const).find(k=>this.freeSlot(k,decor,seat.id)>=0);
      if (!warmup) return false;
      kind = warmup;
      slot = this.freeSlot(kind,decor,seat.id);
      nextBike = true;
    }
    if (slot < 0) return false;
    const foot = facilitySeats(kind,decor)[slot];
    const returnPath = this.walkRoute(foot, seat.foot);
    if (!returnPath) return false;
    this.running.set(seat.id, {
      botId: seat.id, kind, slot, nextBike, speed: WALK_SPEED-slot*12,
      phase: 'action', time: 0, path: [foot], distance: 0, returnPath,
      desk: seat.foot, screen: seat.screen, manualStatus: bot.status.kind,
    });
    return true;
  }

  private switchToBike(a:RunningBreak, g:OfficeInteractions) {
    const slot=this.freeSlot('cycle',g,a.botId);
    if(slot<0)return false;
    const bike=facilitySeats('cycle',g)[slot];
    const route = this.walkRoute(a.path.at(-1)!,bike);
    const home = this.walkRoute(bike,a.desk);
    if (!route || !home) return false;
    a.nextBike = false;
    a.kind = 'cycle';
    a.slot = slot;
    a.phase = 'outbound';
    a.path = route;
    a.returnPath = home;
    a.distance = pathLength(route);
    return true;
  }

  reserveForOwner(kind?:PetalFacility,slot?:number,shareSofa=false):void {
    const shared=kind==='sofa'&&slot===1&&shareSofa;
    if(shared&&!this.sharedSofaWithOwner){
      // The center is the host's for long rest only. Existing short visits
      // get a walking exit; the established three-person short break still
      // works when no one has asked to lie here.
      for(const visit of this.running.values()){
        if(visit.kind==='sofa'&&visit.slot===1&&visit.phase!=='inbound'&&!this.wakeSleeper(visit))
          this.settleFor(visit.botId);
      }
    }
    this.reservedByOwner=kind;this.sharedSofaWithOwner=shared;
    this.ownerSlot=Number.isInteger(slot)?slot:undefined;
  }

  inviteArcade(nav:OfficeNavigation, decor:OfficeInteractions, seats:readonly OfficeBreakSeat[]):boolean {
    if (!this.enabled) return false;
    const player = this.at('arcade');
    if ([...this.running.values()].some(v=>v.kind==='arcade' && v.slot===1 && v.phase!=='inbound')) return false;
    if (player?.manualStatus && !seats.some(s=>s.id===player.botId)) return false;
    if (player && seats.some(s=>s.id===player.botId) && player.phase !== 'inbound') {
      if (player.phase === 'action') player.time = 0;
      return true;
    }
    if (player) {
      const seat = seats.find(s=>s.id===player.botId);
      if (seat) return this.start('arcade',seat,nav,decor);
      this.cancelFor(player.botId);
    }
    // Invite a free bot first. A current visitor can join if every idle bot is away.

    return seats.filter(s => this.running.size < MAX_OFFICE_BREAKS || this.running.has(s.id)).sort((a,b)=>Math.hypot(a.foot[0]-decor.spots.arcade.foot[0],a.foot[1]-decor.spots.arcade.foot[1])-
      Math.hypot(b.foot[0]-decor.spots.arcade.foot[0],b.foot[1]-decor.spots.arcade.foot[1]))
      .sort((a,b) => Number(this.running.has(a.id)) - Number(this.running.has(b.id)))
      .some(seat=>this.start('arcade',seat,nav,decor));
  }

  private at(kind: OfficeBreakKind) {
    return [...this.running.values()].find(a => a.kind === kind);
  }

  private start(kind:OfficeBreakKind,seat:OfficeBreakSeat,nav:OfficeNavigation,interactions:OfficeInteractions,automatic=false,departureDelay=0):boolean {
    const atDesk=deskActivity(kind);
    const slot = atDesk ? 0 : this.freeSlot(kind,interactions,seat.id);
    if (slot<0) return false;
    const spot=atDesk?undefined: kind==='window'
      ? {...interactions.spots.stretch,foot:PETAL_WINDOW_PAUSES[slot]}
      : kind==='records'?{...interactions.spots.sofa,foot:recordVisit(interactions.fixtures)}
      : {...interactions.spots[kind],foot:facilitySeats(kind,interactions)[slot]};
    const origin = this.visualFor(seat.id)?.position ?? seat.foot;
    const path=spot?(nav.storageDivider?this.walkRoute(origin,spot.foot):officeInteractionRoute(nav,seat.foot,spot)):[seat.foot];
    if(!path)return false;
    const returnPath = origin !== seat.foot && spot ? this.walkRoute(spot.foot,seat.foot) : undefined;
    if (returnPath === null) return false;
    const distance = pathLength(path);
    this.running.set(seat.id,{botId:seat.id,kind,slot,automatic,departureDelay,speed:WALK_SPEED-slot*12,phase:distance>EPS?'outbound':'action',time:0,path,returnPath,distance,desk:seat.foot,screen:seat.screen});
    return true;
  }

  get hasAnimation(): boolean { return this.running.size > 0; }

  visualFor(id: string): OfficeBreakVisual | null {
    const visit = this.running.get(id);
    return visit ? this.frame(visit) : null;
  }

  get visual(): OfficeBreakVisual | null {
    const first=this.at('arcade')??[...this.running.values()].find(v=>!v.longSleep&&!v.waking)??this.running.values().next().value;
    return first ? this.frame(first) : null;
  }

  get visuals(): OfficeBreakVisual[] {
    return Array.from(this.running.values(), a => this.frame(a));
  }

  private frame(a: RunningBreak): OfficeBreakVisual {
    const action = a.phase === 'action';
    const duration = action ? OFFICE_BREAK_DURATION[a.kind] : a.distance / a.speed;
    const manual = !!a.manualStatus;
    const time = manual && action ? Math.max(0, Math.min(duration, a.time - CARGO_SECONDS)) : a.time;
    const cargoProgress = manual && action
      ? Math.min(1, a.time / CARGO_SECONDS, (duration + 2 * CARGO_SECONDS - a.time) / CARGO_SECONDS)
      : 0;
    const p = action
      ? { position: a.path.at(-1) ?? a.desk, heading: a.kind==='window'?'Up' as const:a.kind==='records'?'Right' as const:'Left' as const }
      : pathPosition(a.phase === 'outbound' ? a.path : [...a.path].reverse(), a.time * a.speed - (a.inboundOffset ?? 0));
    return {
      botId: a.botId, slot: a.slot, kind: a.kind, phase: a.phase, time, manual, cargoProgress,longSleep:a.longSleep,waking:a.waking,
      progress: a.longSleep&&action ? .55 : duration > EPS ? Math.min(1, time / duration) : 1,
      ...p, screen: a.screen,
    };
  }

  step(
    dt: number,
    nav: OfficeNavigation,
    interactions: OfficeInteractions,
    eligibleSeats: () => readonly OfficeBreakSeat[],
  ): void {
    if (!this.enabled) return;
    for (const [id, remaining] of this.settling) {
      if (remaining <= dt) this.settling.delete(id);
      else this.settling.set(id, remaining-dt);
    }
    for (const a of this.running.values()) {
      if(a.longSleep&&a.phase==='action'){a.time=(a.time+dt)%12;continue;}
      if(a.departureDelay){
        const waiting=Math.min(dt,a.departureDelay);
        a.departureDelay-=waiting;
        a.time+=dt-waiting;
      }else a.time+=dt;
      // Hold the warm-up pose with cargo down until the bike is free, then
      // collect the item and walk over. No overlap between physical bikes and waiting on the floor.
      if (a.nextBike && a.phase==='action' && this.freeSlot('cycle',interactions,a.botId)<0) {
        const end = OFFICE_BREAK_DURATION[a.kind]+CARGO_SECONDS;
        if (a.time>=end) a.time = end-3;
      }

      // Carry unused tick time across phase edges; no teleport in ordinary playback.
      while (this.running.has(a.botId)) {
        const limit = a.phase === 'action' ? OFFICE_BREAK_DURATION[a.kind] + (a.manualStatus ? 2 * CARGO_SECONDS : 0) : a.distance / a.speed;
        if (a.time + EPS < limit) break;
        a.time = Math.max(0, a.time - limit);
        if (a.phase === 'outbound') {a.phase='action';if(a.longSleep)break;}
        else if (a.phase === 'action' && (a.distance > EPS || a.returnPath)) {
          if (a.nextBike && this.switchToBike(a,interactions)) continue;
          a.phase = 'inbound';
          if (a.returnPath) {
            a.path = [...a.returnPath].reverse();
            a.distance = pathLength(a.path);
          }
        }
        else {
          if (a.manualStatus || a.rerouted || a.automatic) this.settleFor(a.botId);
          else this.running.delete(a.botId);
        }
      }
    }

    this.untilNext = Math.max(0, this.untilNext - dt);
    const regular=Array.from(this.running.values()).filter(a=>!a.longSleep&&!a.waking).length;
    if (!this.auto || this.untilNext > EPS || regular >= MAX_OFFICE_BREAKS) return;
    this.untilNext = .6; // Retry empty or occupied rooms at a bounded rate.
    const seats = eligibleSeats().filter(s=>!this.settling.has(s.id));
    const available = seats.filter(s=>!this.running.has(s.id));
    const count = Math.min(WAVE_SIZE, MAX_OFFICE_BREAKS-regular, available.length);
    if (!count) return;
    let started = 0;
    // Launch together. On a group outing use adjacent seats for the first
    // pair and a different destination for the third visitor.
    let companion: OfficeBreakKind | undefined;
    for (let attempt=0; attempt<OFFICE_BREAKS.length+1 && started<count; ++attempt) {
      let kind:OfficeBreakKind = companion ?? OFFICE_BREAKS[this.nextKind++ % OFFICE_BREAKS.length];
      companion=undefined;
      const atDesk = deskActivity(kind);
      if (atDesk && [...this.running.values()].filter(v=>deskActivity(v.kind)).length>=2) continue;
      if (atDesk) kind=STANCE_OPTIONS[this.nextDeskBreak % STANCE_OPTIONS.length];
      if (!deskActivity(kind) && this.freeSlot(kind,interactions,'')<0) continue;
      for (let n=0; n<seats.length; ++n) {
        const seat = seats[this.nextSeat++ % seats.length];
        if (this.running.has(seat.id) || (atDesk && !seat.screen)) continue;
        if (!this.start(kind,seat,nav,interactions,true,atDesk?0:started*.19)) continue;
        started++;
        if (deskActivity(kind)) this.nextDeskBreak++;
        else if (started===1 && (kind==='tea'||kind==='arcade'||kind!=='window'&&kind!=='records'&&isSharedFitness(kind as PetalFacility)) && this.freeSlot(kind,interactions,'')>=0) companion=kind;
        break;
      }
    }
    if (started) this.untilNext=BETWEEN_BREAKS;
  }
}
