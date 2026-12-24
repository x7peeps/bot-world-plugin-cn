type Foot=readonly [number,number];
export type SantaTarget=Readonly<{key:string;foot:Foot;mayReact:boolean;visit:boolean}>;
type Point={x:number;y:number;zone:'tree'|'shelf'};
export const CHRISTMAS_GIFT_SPOTS:readonly Point[]=[
  {x:745,y:705,zone:'tree'}, {x:773,y:711,zone:'tree'}, {x:802,y:706,zone:'tree'},
  {x:718,y:358,zone:'shelf'}, {x:745,y:359,zone:'shelf'}, {x:781,y:358,zone:'shelf'},
  {x:758,y:151,zone:'shelf'}, {x:660,y:151,zone:'shelf'},
];
export const CHRISTMAS_HOPS=[90,245,428,579,825,975,1190] as const;
export const CHRISTMAS_TREE={x:774,y:696};
const MIN_MS=15*60_000, MAX_MS=45*60_000, CYCLE_MS=10_000,
  FALL_BEGINS=4100,FALL_END=7950,GIFT_TTL=25*60_000,MAX_PARCELS=3;
const distance=(p:Point,f:Foot)=>Math.hypot(p.x-f[0],p.y-f[1]);
const base:Readonly<DeliveryFrame>={flight:null,drop:null,cheer:null,gifts:[],recipient:null};
type Delivery={point:Point;born:number;recipient:string|null;colour:number;giftAt:number;deposited:boolean};
type Gift=Readonly<{point:Point;at:number;colour:number}>;
export type DeliveryFrame={
  flight:number|null;
  drop:Readonly<{point:Point;progress:number;colour:number}>|null;
  cheer:Readonly<{point:Point;progress:number}>|null;
  gifts:readonly Gift[];
  recipient:string|null;
};
const giftBody=(opt:Delivery)=>({point:opt.point,at:opt.giftAt,colour:opt.colour});
type Options=Readonly<{enabled:boolean;preview:boolean;reduced:boolean;treeAnchor?:Foot|null;shelfDelta?:Foot}>;
function giftSpots(opt:Options):readonly Point[]{
 const at=opt.treeAnchor===undefined?[CHRISTMAS_TREE.x,CHRISTMAS_TREE.y]:opt.treeAnchor;
 const [dx,dy]=opt.shelfDelta??[0,0];
 return CHRISTMAS_GIFT_SPOTS.flatMap((point,i)=>point.zone==='tree'?(at?[{...point,x:point.x+at[0]-CHRISTMAS_TREE.x,y:point.y+at[1]-CHRISTMAS_TREE.y}]:[]):[i<6?{...point,x:point.x+dx,y:point.y+dy}:point]);
}

/** A per-stage, visual-only clock; no task, navigation, notification or audio authority. */
export class StudioChristmas {
  wakeAt=Infinity;
  private mode:'off'|'auto'|'preview'='off';
  private lastAt=-Infinity;
  private active:Delivery|null=null;
  private gifts:Gift[]=[];
  private seen=new Set<string>();
  private lastRecipient:string|null=null;
  private serial=0;
  private spotKey="";
  private spots=CHRISTMAS_GIFT_SPOTS;
  constructor(private readonly random=Math.random){}
  private next(now:number){
    const random=this.random();
    return now+MIN_MS+(MAX_MS-MIN_MS)*Math.max(0,Math.min(1,Number.isFinite(random)?random:.5));
  }
  reset(){
    this.mode='off';this.wakeAt=Infinity;this.active=null;this.gifts=[];this.seen.clear();this.lastRecipient=null;this.lastAt=-Infinity;
  }
  inFlight(now:number){return this.active!==null&&now<this.active.born+CYCLE_MS;}
  get nextPaintAt(){
    // A static stage should also redraw once when the oldest prop expires.
    return Math.min(this.wakeAt,this.gifts[0]?this.gifts[0].at+GIFT_TTL:Infinity);
  }
  private prepare(now:number,people:readonly SantaTarget[]):Delivery{
    const available=people.filter(p=>p.mayReact&&Number.isFinite(p.foot[0])&&Number.isFinite(p.foot[1])).slice(0,25);
    if(this.seen.size>=25||available.every(p=>this.seen.has(p.key)))this.seen.clear();
    const roster=available.filter(p=>p.key!==this.lastRecipient||available.length===1);
    const picked=(roster.filter(p=>!this.seen.has(p.key)).concat(roster))
      .sort((a,b)=>Number(this.seen.has(a.key))-Number(this.seen.has(b.key))||Number(b.visit)-Number(a.visit))[0];
    const unused=this.spots.filter(p=>!this.gifts.some(g=>g.point===p));
    const tree=unused.filter(p=>p.zone==='tree');
    // Animated drops land only on decorative existing furniture or in the tree recess.
    // They never add a clickable sprite, blocking collider or route.
    const near=picked?unused.filter(v=>distance(v,picked.foot)<225)
      .sort((a,b)=>distance(a,picked.foot)-distance(b,picked.foot))[0]:undefined;
    const point=near??tree[this.serial%Math.max(1,tree.length)]??unused[this.serial%Math.max(1,unused.length)]??this.spots[this.serial%this.spots.length];
    this.serial++;
    if(picked){this.seen.add(picked.key);this.lastRecipient=picked.key;}
    return {point,born:now,recipient:picked?.key??null,colour:this.serial%4,giftAt:now+FALL_END,deposited:false};
  }
  step(now:number,opt:Options,targets:()=>readonly SantaTarget[]):DeliveryFrame{
    if(!opt.enabled||opt.reduced||!Number.isFinite(now)){if(this.mode!=='off')this.reset();return base;}
    const mode=opt.preview?'preview':'auto';
    const key=JSON.stringify([opt.treeAnchor===undefined?[CHRISTMAS_TREE.x,CHRISTMAS_TREE.y]:opt.treeAnchor,opt.shelfDelta??[0,0]]);
    if(this.spotKey!==key){const prior=this.mode;this.reset();this.spotKey=key;this.spots=giftSpots(opt);if(prior==='preview'&&mode==='preview'){this.mode=mode;this.wakeAt=Infinity;}}
    if(this.mode!==mode||now<this.lastAt-1000){
      this.reset();this.mode=mode;this.wakeAt=opt.preview?now:this.next(now);
    }else if(now-this.lastAt>10*60_000&&now>this.wakeAt+15_000&&this.mode==='auto'){
      // When suspended or the wall clock moves, do not replay missed visits in a burst.
      this.active=null;this.wakeAt=this.next(now);
    }
    this.lastAt=now;
    if(this.gifts[0]&&this.gifts[0].at+GIFT_TTL<=now)this.gifts=this.gifts.filter(g=>g.at+GIFT_TTL>now);
    if(now>=this.wakeAt){
      this.active=this.prepare(now,targets());this.wakeAt=opt.preview?Infinity:this.next(now);
    }
    const a=this.active;
    if(!a)return {...base,gifts:this.gifts};
    const age=now-a.born;
    if(age>=FALL_END&&!a.deposited){
      if(age<=CYCLE_MS+500)this.gifts=[...this.gifts.filter(g=>g.point!==a.point).slice(-MAX_PARCELS+1),giftBody(a)];
      a.deposited=true;
    }
    if(age>=CYCLE_MS){this.active=null;return {...base,gifts:this.gifts};}
    const mayCheer=age>=FALL_END&&a.recipient!==null&&targets().some(v=>v.key===a.recipient&&v.mayReact&&distance(a.point,v.foot)<240);
    return {
      flight:Math.max(0,age/CYCLE_MS),recipient:a.recipient,gifts:this.gifts,
      drop:age>=FALL_BEGINS&&age<FALL_END?{point:a.point,progress:(age-FALL_BEGINS)/(FALL_END-FALL_BEGINS),colour:a.colour}:null,
      cheer:mayCheer?{point:a.point,progress:(age-FALL_END)/(CYCLE_MS-FALL_END)}:null,
    };
  }
}
/** Path remains in the window band; no office actor or UI follows it. */
export function churchGlassY(x:number){return 49-16*Math.sin(Math.PI*Math.min(1,Math.max(0,x/1376)))+9*Math.cos(x/145);}
