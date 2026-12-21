import type { OfficeInteractions, OfficeNavigation, OfficePoint, OfficeScreen } from './assets-catalog.ts';
import { officeInteractionRoute, petalWalkRoute } from './map-navigation.ts';
import type { BotState } from '../src/types.ts';
import type { PetalFacility } from './petal-recreation.ts';

export const OFFICE_BREAKS = ['tea', 'sofa', 'stretch', 'slack', 'nap', 'books', 'cycle', 'arcade'] as const;
export type OfficeBreakKind = typeof OFFICE_BREAKS[number];
export type OfficeBreakPhase = 'outbound' | 'action' | 'inbound';
export const OFFICE_BREAK_DURATION: Readonly<Record<OfficeBreakKind, number>> = {
  tea: 5.2,
  sofa: 4.8,
  stretch: 4.5,
  slack: 5.2,
  nap: 5.8,
  books: 6.6,
  cycle: 7.3,
  arcade: 8.4,
};
const INITIAL_DELAY = 9;
const BETWEEN_BREAKS = 5;
const WALK_SPEED = 230;
const EPS = 1e-8;

export type OfficeBreakSeat = { id: string; foot: OfficePoint; screen?: OfficeScreen };
type RunningBreak = {
  botId: string;
  kind: OfficeBreakKind;
  phase: OfficeBreakPhase;
  time: number;
  path: readonly OfficePoint[];
  distance: number;
  desk: OfficePoint;
  screen?: OfficeScreen;
};

export type OfficeBreakVisual = {
  botId: string;
  kind: OfficeBreakKind;
  phase: OfficeBreakPhase;
  time: number;
  progress: number;
  position: OfficePoint;
  heading: 'Left' | 'Right';
  screen?: OfficeScreen;
};

export function idleForOfficeBreak(bot: BotState | undefined): boolean {
  return Boolean(bot && !bot.paused && bot.status.kind === 'Idle' &&
    !bot.currentTaskTitle && !bot.currentTool && !bot.activeWorkerCount);
}

function pathPosition(path: readonly OfficePoint[], distance: number): { position: OfficePoint; heading: 'Left' | 'Right' } {
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const length = Math.hypot(bx - ax, by - ay);
    if (length <= EPS) continue;
    if (distance <= length || i === path.length - 1) {
      const t = Math.min(1, distance / length);
      return { position: [ax + (bx - ax) * t, ay + (by - ay) * t], heading: bx < ax ? 'Left' : 'Right' };
    }
    distance -= length;
  }
  return { position: path[path.length - 1], heading: 'Right' };
}

/** Purely decorative, single-slot and memory-only. No status, notifications or events are written. */
export class OfficeBreaks {
  private running: RunningBreak | null = null;
  private untilNext = INITIAL_DELAY;
  private nextKind = 0;
  private nextSeat = 0;
  private enabled = false;
  private reservedByOwner?: PetalFacility;

  reset(): void {
    this.running = null;
    this.enabled = false;
    this.untilNext = INITIAL_DELAY;
    this.nextKind = 0;
    this.nextSeat = 0;
    this.reservedByOwner=undefined;
  }

  cancelFor(id: string): void {
    if (this.running?.botId === id) {
      this.running = null;
      this.untilNext = BETWEEN_BREAKS;
    }
  }

  reconcile(enabled: boolean, canAct: (id: string) => boolean): void {
    if (!enabled) {
      if (this.enabled) this.reset();
      return;
    }
    this.enabled = true;
    if (this.running && !canAct(this.running.botId)) this.cancelFor(this.running.botId);
  }

  reserveForOwner(kind?:PetalFacility):void { this.reservedByOwner=kind; }

  inviteArcade(nav:OfficeNavigation, decor:OfficeInteractions, seats:readonly OfficeBreakSeat[]):boolean {
    if(!this.enabled||this.running)return false;
    return [...seats].sort((a,b)=>Math.hypot(a.foot[0]-decor.spots.arcade.foot[0],a.foot[1]-decor.spots.arcade.foot[1])-
      Math.hypot(b.foot[0]-decor.spots.arcade.foot[0],b.foot[1]-decor.spots.arcade.foot[1]))
      .some(seat=>this.start('arcade',seat,nav,decor));
  }

  private start(kind:OfficeBreakKind,seat:OfficeBreakSeat,nav:OfficeNavigation,interactions:OfficeInteractions):boolean {
    const atDesk=kind==='slack'||kind==='nap';
    const spot=atDesk?undefined:interactions.spots[kind];
    const path=spot?(nav.storageDivider?petalWalkRoute(seat.foot,spot.foot):officeInteractionRoute(nav,seat.foot,spot)):[seat.foot];
    if(!path)return false;
    const distance=path.slice(1).reduce((d,[x,y],i)=>d+Math.hypot(x-path[i][0],y-path[i][1]),0);
    this.running={botId:seat.id,kind,phase:distance>EPS?'outbound':'action',time:0,path,distance,desk:seat.foot,screen:seat.screen};
    return true;
  }

  get hasAnimation(): boolean { return this.running !== null; }

  visualFor(id: string): OfficeBreakVisual | null {
    return this.running?.botId === id ? this.visual : null;
  }

  get visual(): OfficeBreakVisual | null {
    const a = this.running;
    if (!a) return null;
    const action = a.phase === 'action';
    const duration = action ? OFFICE_BREAK_DURATION[a.kind] : a.distance / WALK_SPEED;
    const p = action
      ? { position: a.path.at(-1) ?? a.desk, heading: 'Left' as const }
      : pathPosition(a.phase === 'outbound' ? a.path : [...a.path].reverse(), a.time * WALK_SPEED);
    return {
      botId: a.botId, kind: a.kind, phase: a.phase, time: a.time,
      progress: duration > EPS ? Math.min(1, a.time / duration) : 1,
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
    const a = this.running;
    if (a) {
      a.time += dt;
      const walkDuration = a.distance / WALK_SPEED;
      // Carry unused tick time across phase edges; no teleport in ordinary playback.
      while (this.running === a) {
        const limit = a.phase === 'action' ? OFFICE_BREAK_DURATION[a.kind] : walkDuration;
        if (a.time + EPS < limit) break;
        a.time = Math.max(0, a.time - limit);
        if (a.phase === 'outbound') a.phase = 'action';
        else if (a.phase === 'action' && a.distance > EPS) a.phase = 'inbound';
        else {
          this.running = null;
          this.untilNext = BETWEEN_BREAKS;
        }
      }
      return;
    }

    this.untilNext = Math.max(0, this.untilNext - dt);
    if (this.untilNext > EPS) return;
    const seats = eligibleSeats();
    if (seats.length === 0) return;
    for (let tryKind = 0; tryKind < OFFICE_BREAKS.length; tryKind++) {
      const kind = OFFICE_BREAKS[this.nextKind++ % OFFICE_BREAKS.length];
      const atDesk = kind === 'slack' || kind === 'nap';
      const candidates = atDesk ? seats.filter((s) => s.screen) : seats;
      if (candidates.length === 0) continue;
      if(kind!=='arcade'&&kind===this.reservedByOwner)continue;
      for(let n=0;n<candidates.length;n++) {
        const seat=candidates[this.nextSeat++%candidates.length];
        if(this.start(kind,seat,nav,interactions))return;
      }
    }
  }
}
