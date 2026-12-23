/** Clock-driven, local-only scoring. No sensor, force, network or DOM input here. */
export type RhythmCue=Readonly<{start:number;end:number;flow:boolean}>;
export type RhythmLevel=Readonly<{id:number;duration:number;pressWindow:number;releaseWindow:number;style:'breathe'|'quick'|'wood'|'quiet'|'edge';cues:readonly RhythmCue[]}>;
export const RHYTHM_MAX_SCORE=20_000;
function chart(id:number,duration:number,style:RhythmLevel['style'],first:number,pattern:readonly (readonly [gap:number,hold:number])[],pressWindow:number,releaseWindow:number):RhythmLevel{
  const cues:RhythmCue[]=[];
  for(let start=first,i=0;start<duration;i++){
    const [gap,hold]=pattern[i%pattern.length];
    if(start+hold+releaseWindow>=duration)break;
    cues.push(Object.freeze({start,end:start+hold,flow:hold>=1750&&(style!=='breathe'||i===3)}));start+=gap;
  }
  return Object.freeze({id,duration,pressWindow,releaseWindow,style,cues:Object.freeze(cues)});
}
export const RHYTHM_LEVELS:readonly RhythmLevel[]=Object.freeze([
  chart(0,36_000,'breathe',2400,[[4900,1800],[4900,2100],[4900,2300],[4900,3200],[4900,2000],[4900,2400],[4900,2500]],570,630),
  chart(1,60_000,'quick',2000,[[2300,850],[2200,1000],[2550,1180],[3600,2350],[2240,950]],360,420),
  chart(2,75_000,'wood',2100,[[2050,650],[2050,700],[2950,1800],[2200,820],[2480,1100]],320,380),
  chart(3,144_000,'quiet',2900,[[4200,1800],[4700,2600],[6000,5000],[4300,2500],[3900,2100]],460,500),
  chart(4,90_000,'edge',1850,[[1550,550],[1550,680],[2200,1060],[3300,2700],[1450,630],[1950,900]],195,245),
]);
export type RhythmStars=0|1|2|3;
export function starsFor(hits:number,total:number):RhythmStars{
  const rate=total>0?hits/total:0;
  return rate>=.92?3:rate>=.75?2:rate>=.48?1:0;
}
type Phase='running'|'paused'|'complete';
type Judge='hit'|'miss'|'early';
export type RhythmResult=Readonly<{level:number;score:number;hits:number;total:number;longestCombo:number;longestHoldMs:number;flows:number;
  stars:RhythmStars;crown:boolean;effectiveMs:number;automated:boolean}>;
export type RhythmView=Readonly<{phase:Phase;elapsed:number;remaining:number;cueIndex:number;hits:number;misses:number;score:number;combo:number;
  longestCombo:number;holding:boolean;flow:number;judge:Judge|null;judgement:number}>;
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
export class RhythmRound{
  readonly level:RhythmLevel;
  readonly automated:boolean;
  private segmentAt:number;
  private stamp:number;
  private elapsed=0;
  private base=0;
  private phase:Phase='running';
  private cursor=0;
  private contact:{source:string;slot:number|null;down:number}|null=null;
  private hits=0;
  private misses=0;
  private score=0;
  private combo=0;
  private bestCombo=0;
  private bestHold=0;
  private flows=0;
  private judge:Judge|null=null;
  private judgement=0;
  private botEvents:{at:number;down:boolean}[]=[];
  private botCursor=0;
  private completed:RhythmResult|null=null;
  constructor(level:RhythmLevel,start:number,automated=false){
    this.level=level;this.automated=automated;this.stamp=this.segmentAt=Number.isFinite(start)?start:0;
    if(automated)this.botEvents=level.cues.flatMap((cue,index)=>{
      if(index%9===7)return []; // deterministic demonstration, not a human benchmark
      const offset=(index%5-2)*Math.floor(level.pressWindow/8);
      return [{at:cue.start+offset,down:true},{at:cue.end-offset,down:false}];
    });
  }
  get result(){return this.completed;}
  private judgeOnce(judge:Judge){this.judge=judge;this.judgement++;}
  private miss(){this.misses++;this.combo=0;this.cursor++;this.judgeOnce('miss');}
  private expire(at:number){
    for(let c=this.level.cues[this.cursor];c;c=this.level.cues[this.cursor]){
      if(this.contact?.slot===this.cursor){if(at<=c.end+this.level.releaseWindow)return;this.contact.slot=null;}
      else if(at<=c.start+this.level.pressWindow)return;
      this.miss();
    }
  }
  private actDown(at:number,source:string){
    this.expire(at);
    if(this.contact)return false;
    const c=this.level.cues[this.cursor];
    const hit=!!c&&Math.abs(c.start-at)<=this.level.pressWindow;
    this.contact={source,slot:hit?this.cursor:null,down:at};
    if(!hit){this.combo=0;this.judgeOnce('early');}
    return hit;
  }
  private actUp(at:number,source:string){
    this.expire(at);
    if(!this.contact||this.contact.source!==source)return false;
    const {slot,down}=this.contact;
    this.contact=null;
    if(slot===null||slot!==this.cursor)return false;
    const c=this.level.cues[slot],held=Math.max(0,at-down);
    const arrival=Math.abs(c.start-down);
    const release=Math.abs(c.end-at);
    if(release>this.level.releaseWindow||held<(c.end-c.start)*.54){this.miss();return false;}
    this.cursor++;this.hits++;this.combo++;
    this.bestCombo=Math.max(this.bestCombo,this.combo);this.bestHold=Math.max(this.bestHold,held);
    if(c.flow)this.flows++;
    const precision=1-arrival/this.level.pressWindow;
    const holdQuality=1-release/this.level.releaseWindow;
    this.score=Math.min(RHYTHM_MAX_SCORE,this.score+Math.round(42+34*precision+24*holdQuality)+Math.min(this.combo-1,10)*2);
    this.judgeOnce('hit');return true;
  }
  advance(now:number){
    if(this.phase!=='running')return;
    if(Number.isFinite(now))this.stamp=Math.max(this.stamp,now);
    const elapsed=clamp(this.base+this.stamp-this.segmentAt,0,this.level.duration);
    while(this.automated&&this.botCursor<this.botEvents.length&&this.botEvents[this.botCursor].at<=elapsed){
      const action=this.botEvents[this.botCursor++];
      if(action.down)this.actDown(action.at,'demo');
      else this.actUp(action.at,'demo');
    }
    this.elapsed=elapsed;this.expire(elapsed);
    if(elapsed>=this.level.duration){
      this.contact=null;
      while(this.cursor<this.level.cues.length)this.miss();
      this.phase='complete';
      const stars=starsFor(this.hits,this.level.cues.length);
      this.completed=Object.freeze({level:this.level.id,score:this.score,hits:this.hits,total:this.level.cues.length,
        longestCombo:this.bestCombo,longestHoldMs:Math.round(this.bestHold),flows:this.flows,stars,crown:stars===3,
        effectiveMs:this.hits>0?this.level.duration:0,automated:this.automated});
    }
  }
  press(now:number,source:string){
    if(this.automated||this.phase!=='running')return false;
    this.advance(now);return this.phase==='running'&&this.actDown(this.elapsed,source);
  }
  release(now:number,source:string){
    if(this.automated||this.phase!=='running')return false;
    this.advance(now);return this.phase==='running'&&this.actUp(this.elapsed,source);
  }
  /** Cancel does not reward a lost grip, browser touch cancellation or key release without a player. */
  cancel(source:string){
    if(this.contact?.source!==source)return;
    const hit=this.contact.slot===this.cursor;this.contact=null;
    if(hit)this.miss();
  }
  pause(now:number){
    if(this.phase!=='running')return false;
    this.advance(now);
    if(this.completed)return false;
    if(this.contact)this.cancel(this.contact.source);
    this.base=this.elapsed;this.phase='paused';return true;
  }
  resume(now:number){
    if(this.phase!=='paused'||!Number.isFinite(now))return false;
    this.segmentAt=this.stamp=Math.max(this.stamp,now);
    this.phase='running';return true;
  }
  view(now:number):RhythmView{
    this.advance(now);
    const c=this.level.cues[this.cursor];
    const flow=c?.flow&&this.contact?.slot===this.cursor?clamp((this.elapsed-this.contact.down)/Math.max(1,c.end-this.contact.down),0,1):0;
    return {phase:this.phase,elapsed:this.elapsed,remaining:this.level.duration-this.elapsed,cueIndex:this.cursor,hits:this.hits,
      misses:this.misses,score:this.score,combo:this.combo,longestCombo:this.bestCombo,holding:this.contact?.slot===this.cursor,flow,
      judge:this.judge,judgement:this.judgement};
  }
}
