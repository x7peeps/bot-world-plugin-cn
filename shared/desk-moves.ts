import { walkFacing, type WalkFacing } from './walk-facing.ts';
import type { DeskCoordinate } from '../src/types.ts';

import { petalWalkRoute,type PetalFloorObstacles } from './map-navigation.ts';

type Point = Readonly<DeskCoordinate>;
type Transition = { from: Point; to: Point; time: number; duration: number; placedOnly: boolean; route?:[number,number][]; length:number };
export type DeskDrop = { id: string; at: Point };
export type DeskMoveFrame = { facing:WalkFacing; position: Point; lift: number; carry: number; progress: number; phase: 'lift' | 'carry' | 'place' };
const same = (a?: Point,b?: Point) => a?.x === b?.x && a?.y === b?.y;
const clamp = (n: number) => Math.max(0,Math.min(1,n));
const ease = (n: number) => { const p=clamp(n); return p*p*(3-2*p); };

export class DeskMoveDirector {
  private prior = new Map<string, { pos: Point; custom: boolean }>();
  private active = new Map<string, Transition>();
  private floor:PetalFloorObstacles|undefined;

  reset(): void { this.active.clear(); this.prior.clear(); }
  cancelFor(id: string): void { this.active.delete(id); }
  /** Already away from the desk: never spawn a second carrying animation at the old chair. */
  rebindVisitor(id: string, pos: Point, custom: boolean): void {
    this.cancelFor(id);
    this.prior.set(id,{pos:{x:pos.x,y:pos.y},custom});
  }
  get hasActive(): boolean { return this.active.size > 0; }

  reconcile(
    positions: ReadonlyMap<string, Point>, custom: Readonly<Record<string, Point>> | undefined,
    items: Readonly<Record<string,unknown>> | ReadonlyMap<string,unknown> | undefined, enabled: boolean, drop?: DeskDrop, petal = false,floor?:PetalFloorObstacles,
  ): void {
    if (!enabled || !items) { this.reset(); return; }
    if(this.floor!==floor){
      for(const [id,move] of this.active){
        const at=this.frame(id)?.position??move.from;
        const path=petalWalkRoute([at.x,at.y],[move.to.x,move.to.y],floor);
        if(!path){this.active.delete(id);continue;}
        const length=path.reduce((sum,p,i)=>i?sum+Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1]):sum,0);
        this.active.set(id,{...move,from:at,route:path,length,time:0});
      }
      this.floor=floor;
    }
    const next = new Map<string, { pos: Point; custom: boolean }>();
    for (const [id, pos] of positions) {
      if (!(items instanceof Map ? items.has(id) : Object.hasOwn(items,id))) continue;
      const previous=this.prior.get(id);
      const customized=Boolean(custom && Object.hasOwn(custom,id));
      next.set(id,{pos:{ x:pos.x,y:pos.y },custom:customized});
      if (!previous || same(previous.pos,pos) || (!customized && !previous.custom)) continue;
      const dropped = drop?.id === id && same(drop.at,pos);
      const from = dropped ? pos : this.frame(id)?.position ?? previous.pos;
      const route = petal && !dropped ? petalWalkRoute([from.x,from.y],[pos.x,pos.y],floor) : undefined;
      if (route === null) { this.active.delete(id); continue; }
      const length = route ? route.reduce((sum,[x,y],i) => i ? sum + Math.hypot(x-route[i-1][0],y-route[i-1][1]) : 0, 0)
        : Math.hypot(pos.x-from.x,pos.y-from.y);
      this.active.set(id,{route,length,
        from,to:{x:pos.x,y:pos.y},time:0,placedOnly:dropped,
        duration:dropped ? .42 : Math.min(petal ? 4.5 : 1.4,.68+length/(petal ? 420 : 640)),
      });
    }
    this.prior=next;
    for (const id of this.active.keys()) if (!next.has(id)) this.active.delete(id);
  }

  step(dt: number): void {
    for (const [id,move] of this.active) {
      move.time+=dt;
      if (move.time>=move.duration) this.active.delete(id);
    }
  }

  frame(id: string): DeskMoveFrame | null {
    const move=this.active.get(id);
    if (!move) return null;
    const p=clamp(move.time/move.duration);
    const phase=move.placedOnly || p >= .74 ? 'place' : p < .23 ? 'lift' : 'carry';
    const travel=ease((p-.18)/.56);
    const carry=phase==='place'? 1-ease((p-(move.placedOnly?0:.74))/(move.placedOnly?1:.26)) : phase==='lift'?ease(p/.23):1;
    let facing = walkFacing(move.to.x-move.from.x,move.to.y-move.from.y);
    let position = { x:move.from.x+(move.to.x-move.from.x)*travel, y:move.from.y+(move.to.y-move.from.y)*travel };
    if (move.route) {
      let remaining = move.length * travel;
      position = move.to;
      for (let i=1; i<move.route.length; i++) {
        const [x,y] = move.route[i-1], [u,v] = move.route[i];
        const leg = Math.hypot(u-x,v-y);
        if (remaining < leg) {
          facing = walkFacing(u-x,v-y);
          position = {x:x+(u-x)*remaining/leg,y:y+(v-y)*remaining/leg};
          break;
        }
        remaining -= leg;
      }
    }
    return { facing, position,
      phase,lift:carry*(8+.9*Math.sin(p*22)), carry,progress:p };
  }
}
