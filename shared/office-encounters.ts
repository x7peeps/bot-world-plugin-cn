import type { UiLocale } from '../src/types.ts';
import type { OfficePoint } from './assets-catalog.ts';
import type { PetalFacility } from './petal-recreation.ts';

export type Visitor = { id:string; at:OfficePoint; activity:PetalFacility|'walk' };
type Topic = Exclude<Visitor['activity'],'stretch'>;
// These are the only possible words. No task, name, prompt or chat data enters the script.
type Pair = readonly [string,string];
const lines: Record<Topic, Record<UiLocale, Pair[]>> = {
  tea:{
    'zh-CN':[['咖啡好香！','要加奶吗？'],['来一杯？','少糖，谢谢！'],['续杯吗？','好呀！']],
    en:[['Smells good!','Milk?'],['Coffee?','Less sugar!'],['Refill?','Yes please!']],
    ko:[['향이 좋다!','우유 넣을까?'],['커피 한 잔?','덜 달게!'],['리필할까?','좋아!']]},
  sofa:{
    'zh-CN':[['歇会儿？','挪个位置～'],['摸鱼五分钟？','就五分钟！']],
    en:[['Take five?','Scoot over!'],['Quick break?','Five minutes!']],
    ko:[['좀 쉴까?','자리 좀 줘!'],['잠깐 쉴까?','딱 5분!']]},
  books:{
    'zh-CN':[['这本好看吗？','结尾超棒！'],['有推荐吗？','试试这本！']],
    en:[['Good read?','Great ending!'],['Any picks?','Try this!']],
    ko:[['재밌어?','결말이 좋아!'],['추천해 줄래?','이거 봐!']]},
  yoga:{
    'zh-CN':[['慢慢吸气～','肩膀放松～'],['换一边？','一起伸展！']],
    en:[['Breathe in…','Relax…'],['Other side?','Stretch!']],
    ko:[['숨을 들이쉬고','힘 빼고~'],['반대쪽도?','쭉 펴자!']]},
  cycle:{
    'zh-CN':[['节奏不错！','一起加油！'],['还骑吗？','最后一圈！']],
    en:[['Nice pace!','Keep going!'],['Still riding?','Last lap!']],
    ko:[['리듬 좋다!','힘내자!'],['더 탈 거야?','마지막 바퀴!']]},
  dumbbell:{
    'zh-CN':[['再来一组？','帮我数数！'],['加油！','稳住啦！']],
    en:[['One more set?','Count for me!'],['Go for it!','Steady!']],
    ko:[['한 세트 더?','세어 줘!'],['힘내!','천천히!']]},
  arcade:{
    'zh-CN':[['来一局？','我选二号！'],['快接招！','看我的！']],
    en:[['Play a round?','Player two!'],['Your turn!','Watch this!']],
    ko:[['한 판?','난 2번!'],['네 차례야!','잘 봐!']]},
  walk:{
    'zh-CN':[['嗨，你好！','嗨！'],['加油呀！','你也是！'],['一起走？','走吧！'],['借过啦～','请！'],['开会去吗？','一起走！']],
    en:[['Hey there!','Hi!'],['You got this!','You too!'],['Walk with me?','Sure!'],['Coming by!','Go ahead!'],['Meeting?','Let’s go!']],
    ko:[['안녕!','반가워!'],['힘내!','너도!'],['같이 갈까?','그래!'],['지나갈게~','먼저 가!'],['회의 가요?','같이 가요!']]},
};

function topic(a:Visitor,b:Visitor):Topic|undefined {
  const dx=a.at[0]-b.at[0], dy=a.at[1]-b.at[1];
  const d=Math.hypot(dx,dy);
  if (a.activity==='walk' || b.activity==='walk')
    return a.activity===b.activity && d<=84 ? 'walk' : undefined;
  if (d>121) return;
  const x=a.activity==='stretch'?'yoga':a.activity, y=b.activity==='stretch'?'yoga':b.activity;
  if (x===y) return x;
  if ([x,y].every(k=>k==='yoga'||k==='cycle'||k==='dumbbell')) {
    return x==='cycle'||y==='cycle'?'cycle':'dumbbell';
  }
}

export class OfficeEncounters {
  private near = new Set<string>();
  private nextAt = 0;
  private cooldown = new Map<string,number>();
  private indices = new Map<Topic,number>();
  private reply?:{a:string;b:string;at:number;topic:Topic;line:string};

  constructor(private readonly random:()=>number = Math.random) {}

  cancel() { this.reply=undefined; }
  reset() {
    this.cancel();
    this.near.clear();
    this.cooldown.clear();
    this.indices.clear();
    this.nextAt=0;
  }

  step(now:number, actors:Visitor[], locale:UiLocale) {
    for (const [id,t] of this.cooldown) if (now>=t) this.cooldown.delete(id);
    const reply=this.reply;
    if (reply) {
      const a=actors.find(v=>v.id===reply.a), b=actors.find(v=>v.id===reply.b);
      if (!a || !b || topic(a,b)!==reply.topic) this.cancel();
      else if (now>=reply.at) {
        this.cancel();
        return {speaker:b,line:reply.line,ttl:1.6};
      }
    }
    const near=new Set<string>();
    let result;
    for (let i=0;i<actors.length;i++) for(let j=i+1;j<actors.length;j++) {
      const a=actors[i],b=actors[j];
      const kind=topic(a,b);
      if (!kind) continue;
      const key=JSON.stringify([kind,...[a.id,b.id].sort()]);
      near.add(key);
      if (now<this.nextAt || this.near.has(key) || this.cooldown.has(a.id) || this.cooldown.has(b.id)) continue;
      // Roll once on contact. Remaining close must not turn a miss into a certainty.
      if (this.random() >= (kind==='walk'?.30:.68)) continue;
      const pool=lines[kind][locale];
      const idx=this.indices.get(kind)??Math.floor(this.random()*pool.length);
      this.indices.set(kind,(idx+1)%pool.length);
      const [line,answer]=pool[idx];
      const passing=kind==='walk';
      result={speaker:a,line,ttl:passing?1.15:1.55};
      if (!passing) this.reply={a:a.id,b:b.id,topic:kind,at:now+1.7,line:answer};
      this.nextAt=now+(passing?5:10);
      for(const id of [a.id,b.id])this.cooldown.set(id,now+(passing?7:24));
    }
    this.near=near;
    return result;
  }
}
