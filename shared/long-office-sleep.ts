/** Wall-clock backstop for genuine idle time, independent of animation rate or replay. */
export const LONG_OFFICE_IDLE_MS=60*60*1000;
const MIN_PLAUSIBLE_ORCA_WALL_TIME=1_577_836_800_000; // Reject monotonic/seconds values mistaken for epoch ms.
type Life={id:string;eligible:boolean;lastActivityAt:number|null};
type Anchor={since:number;observed:number;eligible:boolean};
export class LongOfficeSleepClock{
  private readonly anchors=new Map<string,Anchor>();
  constructor(private readonly now=Date.now,private readonly threshold=LONG_OFFICE_IDLE_MS){}
  reset(){this.anchors.clear();}
  reconcile(bots:readonly Life[]):ReadonlySet<string>{
    const t=this.now();
    const seen=new Set<string>();const drowsy=new Set<string>();
    for(const {id,eligible,lastActivityAt} of bots){
      seen.add(id);
      const before=this.anchors.get(id);
      const logged=typeof lastActivityAt==='number'&&Number.isSafeInteger(lastActivityAt)&&lastActivityAt>=MIN_PLAUSIBLE_ORCA_WALL_TIME&&lastActivityAt<=t?lastActivityAt:0;
      let since=t;
      if(eligible){
        if(!before)since=logged||t;
        else if(before.eligible&&t>=before.observed)since=Math.max(before.since,logged);
        // Once actual work is observed, an unchanged/stale host timestamp must not instantly re-sleep.
      }
      this.anchors.set(id,{since,observed:t,eligible});
      if(eligible&&t-since>=this.threshold)drowsy.add(id);
    }
    for(const id of this.anchors.keys())if(!seen.has(id))this.anchors.delete(id);
    return drowsy;
  }
}
