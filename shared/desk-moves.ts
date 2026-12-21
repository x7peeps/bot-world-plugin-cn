import type { DeskCoordinate } from '../src/types.ts';

type Point = Readonly<DeskCoordinate>;
type Transition = { from: Point; to: Point; time: number; duration: number; placedOnly: boolean };
export type DeskDrop = { id: string; at: Point };
export type DeskMoveFrame = { position: Point; lift: number; carry: number; progress: number; phase: 'lift' | 'carry' | 'place' };
const same = (a?: Point,b?: Point) => a?.x === b?.x && a?.y === b?.y;
const clamp = (n: number) => Math.max(0,Math.min(1,n));
const ease = (n: number) => { const p=clamp(n); return p*p*(3-2*p); };

export class DeskMoveDirector {
  private prior = new Map<string, { pos: Point; custom: boolean }>();
  private active = new Map<string, Transition>();

  reset(): void { this.active.clear(); this.prior.clear(); }
  get hasActive(): boolean { return this.active.size > 0; }

  reconcile(
    positions: ReadonlyMap<string, Point>, custom: Readonly<Record<string, Point>> | undefined,
    items: Readonly<Record<string,unknown>> | ReadonlyMap<string,unknown> | undefined, enabled: boolean, drop?: DeskDrop,
  ): void {
    if (!enabled || !items) { this.reset(); return; }
    const next = new Map<string, { pos: Point; custom: boolean }>();
    for (const [id, pos] of positions) {
      if (!(items instanceof Map ? items.has(id) : Object.hasOwn(items,id))) continue;
      const previous=this.prior.get(id);
      const customized=Boolean(custom && Object.hasOwn(custom,id));
      next.set(id,{pos:{ x:pos.x,y:pos.y },custom:customized});
      if (!previous || same(previous.pos,pos) || (!customized && !previous.custom)) continue;
      const dropped = drop?.id === id && same(drop.at,pos);
      const from = dropped ? pos : this.frame(id)?.position ?? previous.pos;
      this.active.set(id,{
        from,to:{x:pos.x,y:pos.y},time:0,placedOnly:dropped,
        duration:dropped ? .42 : Math.min(1.4,.68+Math.hypot(pos.x-from.x,pos.y-from.y)/640),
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
    return { position:{ x:move.from.x+(move.to.x-move.from.x)*travel, y:move.from.y+(move.to.y-move.from.y)*travel },
      phase,lift:carry*(8+.9*Math.sin(p*22)), carry,progress:p };
  }
}
