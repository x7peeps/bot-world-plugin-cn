import type {WorldEvent} from '../src/types.ts';
import type {FlyingCourier} from './motion.ts';

// A slot is a zero-based index in this projection, never a bot identifier.
// Both live consumers can sample the same flight after a two-second poll.
export type LiveTransfer=Readonly<{from:number;to:number;kind:'paper_plane'|'envelope';at:number}>;
const MAX_FLIGHTS=6;
export const TRANSFER_MS=9000;

export function safeLiveTransfers(raw:unknown,botCount:number,now:number):readonly LiveTransfer[]|undefined {
  if(!Array.isArray(raw)||raw.length>MAX_FLIGHTS||!Number.isSafeInteger(now)||
    !Number.isSafeInteger(botCount)||botCount<2||botCount>20)return;
  const valid:LiveTransfer[]=[];
  for(const value of raw){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==4||
       !['at','from','kind','to'].every(k=>Object.hasOwn(value,k)))continue;
    const {from,to,kind,at}=value;
    if(!Number.isSafeInteger(from)||from<0||from>=botCount||
       !Number.isSafeInteger(to)||to<0||to>=botCount||from===to||
       (kind!=='paper_plane'&&kind!=='envelope')||!Number.isSafeInteger(at)||at<0||at>now||now-at>=TRANSFER_MS)continue;
    valid.push({from,to,kind,at});
  }
  return valid.length?valid:undefined;
}

/** Worker only. Consume the existing change stream, not chat or timeline history.
 * Roster changes invalidate every old endpoint, including a slot reused by a new bot. */
export class LiveTransferWindow {
  private roster:readonly string[]=[];
  private flights:LiveTransfer[]=[];
  clear(){this.roster=[];this.flights=[];}
  private prune(ids:readonly string[],now:number){
    if(ids.length!==this.roster.length||ids.some((id,i)=>id!==this.roster[i]))this.clear();
    this.flights=this.flights.filter(f=>f.at<=now&&now-f.at<TRANSFER_MS);
  }
  observe(events:readonly WorldEvent[],ids:readonly string[],now:number){
    this.prune(ids,now);
    if(ids.length<2||ids.length>20||!Number.isSafeInteger(now)||now<0)return;
    for(const e of events){
      if(e.kind!=='Handoff'&&e.kind!=='Reply'&&e.kind!=='Question'&&e.kind!=='StatusReport')continue;
      const botId=(a:typeof e.from)=>a.kind==='Bot'?a.botId:a.kind==='Worker'?a.parentBotId:null;
      const a=botId(e.from),b=botId(e.to);
      if(!a||!b)continue;
      const from=ids.indexOf(a),to=ids.indexOf(b);
      if(from<0||to<0||from===to)continue;
      const kind=e.kind==='Handoff'||e.kind==='Reply'?'paper_plane':'envelope';
      // Coalesce identical paths in one poll; overlapping icons carry no extra information.
      if(this.flights.some(f=>f.at===now&&f.from===from&&f.to===to&&f.kind===kind))continue;
      if(!this.roster.length)this.roster=ids.slice();
      if(this.flights.length===MAX_FLIGHTS)this.flights.shift();
      this.flights.push({from,to,kind,at:now});
    }
  }
  read(ids:readonly string[],now:number):readonly LiveTransfer[]|undefined {
    this.prune(ids,now);
    return safeLiveTransfers(this.flights,ids.length,now);
  }
}

type PositionedActor={botId:string|null;footX:number;footY:number;isWorker:boolean};
export function sampleTransfer(f:LiveTransfer,order:readonly string[],actors:readonly PositionedActor[],now:number,reduced:boolean):FlyingCourier|null{
  const age=now-f.at;
  if(age<0||age>=TRANSFER_MS)return null;
  const a=actors.find(p=>!p.isWorker&&p.botId===order[f.from]);
  const b=actors.find(p=>!p.isWorker&&p.botId===order[f.to]);
  if(!a||!b)return null;
  const from:[number,number]=[a.footX,Math.max(36,a.footY-44)];
  const to:[number,number]=[b.footX,Math.max(36,b.footY-44)];
  const dx=to[0]-from[0],dy=to[1]-from[1];
  const lift=Math.max(54,Math.min(130,Math.hypot(dx,dy)*.28+38));
  const side=Math.abs(dx)<40?(dy>=0?46:-46):0;
  const control:[number,number]=[(from[0]+to[0])*.5+side,Math.max(40,(from[1]+to[1])*.5-lift)];
  return {id:0,kind:f.kind,from,to,control,elapsed:reduced ? .55 : age/TRANSFER_MS,duration:1};
}
