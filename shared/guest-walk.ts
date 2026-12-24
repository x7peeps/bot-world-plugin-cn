import type {OfficePoint} from './assets-catalog.ts';
import {petalFloorSegmentClear,type PetalFloorObstacles} from './map-navigation.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';

// Authored public aisles only. The desk rows, parcel/tree area, caption strip,
// owner seat and actual door threshold are outside the visitor grid.
const XS=[55,100,154,210,266,322,378,434,490,546,602,635,698,763,823,874,895,935,981,1028,1070,1111,1157,1195,1237,1284,1316];
const YS=[201,239,283,296,326,355,379,405,449,469,492,529,557,565,604,621,647,668];
const LIMIT=30, WELCOME=900, EXIT=14_500;
type Stop={point:OfficePoint;edges:Stop[]};
type Network={gate:Stop;starts:Stop[];stops:Stop[]};
type Pose={point:OfficePoint;moving:boolean;exploring:boolean};
type Path={nodes:Stop[];length:number};
type Trip={start:number;leg:number;route:Path;departure?:{at:number;route:Path}};
const taxi=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const door:OfficePoint=[1240,621];

function network(plan:PhotoOfficeFloorPlan,boards:PetalFloorObstacles):Network|null{
  const floor:PetalFloorObstacles=[
    ...plan.floor.map(([l,t,r,b])=>[l-7,t-5,r+7,b+5] as const),
    ...boards.map(([l,t,r,b])=>[l-16,t-2,r+16,b+42] as const),
    [1254,575,1335,744], [704,605,839,722],
  ];
  const grid:(Stop|null)[]=[];
  let gate:Stop|null=null;
  for(const y of YS)for(const x of XS){
    const point:OfficePoint=[x,y];
    if(!petalFloorSegmentClear(point,point,floor)){grid.push(null);continue;}
    const node:Stop={point,edges:[]};
    for(const near of [x===XS[0]?null:grid.at(-1),grid[grid.length-XS.length]]){
      if(near&&petalFloorSegmentClear(near.point,point,floor)){
        node.edges.push(near);near.edges.push(node);
      }
    }
    if(!gate||taxi(door,point)<taxi(door,gate.point))gate=node;
    grid.push(node);
  }
  if(!gate||taxi(door,gate.point)>120)return null;
  // Retain only the door's connected component, even with relocated scenery.
  const reachable=new Set([gate]);
  for(const n of reachable)for(const to of n.edges)reachable.add(to);
  const starts=[...reachable].sort((a,b)=>taxi(door,a.point)-taxi(door,b.point));
  const stops=starts.filter(({point:[x,y]})=>x!==895&&y!==621&&y!==355).sort((a,b)=>a.point[0]-b.point[0]||a.point[1]-b.point[1]);
  return stops.length>=2?{gate,starts,stops}:null;
}

// Only invoked once per new leg, never pathfind on each animation frame.
function path(from:Stop,to:Stop):Path{
  const prev=new Map<Stop,Stop|null>([[from,null]]);
  for(const node of prev.keys()){
    if(node===to)break;
    for(const link of node.edges)if(!prev.has(link))prev.set(link,node);
  }
  const nodes:Stop[]=[];
  let length=0;
  for(let n:Stop|null=to;n;n=prev.get(n)??null){
    if(nodes.length)length+=taxi(n.point,nodes[nodes.length-1].point);
    nodes.push(n);
  }
  return {nodes:nodes.reverse(),length};
}
function sample(route:Path,distance:number){
  const nodes=route.nodes;
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1].point,b=nodes[i].point,d=taxi(a,b);
    if(distance<d){
      const point:OfficePoint=[a[0]+(b[0]-a[0])*distance/d,a[1]+(b[1]-a[1])*distance/d];
      return {point,next:nodes[i],moving:true};
    }
    distance-=d;
  }
  const next=nodes[nodes.length-1];
  return {point:next.point,next,moving:false};
}
function mix(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}

/** Local choreography only. A late capture can sample the current segment
 * directly from the public slot and timestamps, with no audience identifier. */
export class GuestWalk{
  private plan:PhotoOfficeFloorPlan|null=null;
  private map:Network|null=null;
  private boards:PetalFloorObstacles=[];
  private trips=new Map<number,Trip>();
  clear(){this.plan=null;this.map=null;this.trips.clear();}
  setKeepouts(rects:PetalFloorObstacles){
    if(rects.length===this.boards.length&&rects.every((r,i)=>r.every((v,j)=>v===this.boards[i][j])))return;
    this.clear();
    this.boards=rects.map(r=>[...r] as const);
  }
  pose(slot:number,enteredAt:number,now:number,plan:PhotoOfficeFloorPlan,reduced:boolean,leavingAt?:number):Pose|null{
    if(!Number.isInteger(slot)||slot<1||slot>LIMIT||!Number.isSafeInteger(enteredAt)||!Number.isFinite(now)||now<enteredAt)return null;
    if(this.plan!==plan){this.clear();this.plan=plan;this.map=network(plan,this.boards);}
    const map=this.map;
    if(!map)return null;
    const leaving=leavingAt!==undefined&&Number.isFinite(leavingAt)&&leavingAt>=enteredAt&&leavingAt<=now;
    if(leaving&&now-leavingAt>=15_000){this.trips.delete(slot);return null;}
    const {starts,stops,gate}=map;
    // Even a simultaneous crowd has distinct calm-mode positions.
    if(reduced)return {point:stops[Math.floor((slot-1)*stops.length/LIMIT)].point,moving:false,exploring:false};
    const seed=mix(enteredAt^Math.imul(slot,0x9e3779b1));
    const duration=7900+seed%3700;
    const elapsed=(leaving?leavingAt:now)-enteredAt-WELCOME;
    const leg=Math.max(0,Math.floor(elapsed/duration));
    let trip=this.trips.get(slot);
    if(!trip||trip.start!==enteredAt||trip.leg!==leg){
      // Alternate disjoint sets of destinations. Never choose the current
      // stop again, even if the guest's first landing doubles as a rest spot.
      const start=starts[(slot-1)%starts.length];
      const parity=stops.indexOf(start)%2===0?1:0;
      const at=(index:number)=>{
        if(index<0)return start;
        const side=(index+parity)%2;
        return stops[side+2*(mix(seed+index)%Math.ceil((stops.length-side)/2))];
      };
      trip={start:enteredAt,leg,route:path(at(leg-1),at(leg))};
      this.trips.set(slot,trip);
    }
    const t=Math.max(0,elapsed-leg*duration);
    const speed=Math.max(leg===0 ? .105 : .055,trip.route.length/(duration*.79));
    const pose=sample(trip.route,t*speed);
    if(!leaving)return {point:pose.point,moving:elapsed>=0&&pose.moving,exploring:elapsed>=0&&!pose.moving};
    if(trip.departure?.at!==leavingAt){
      // Join the next point on the already-validated segment before turning.
      const route=path(pose.next,gate);
      const gap=taxi(pose.point,pose.next.point);
      if(gap){route.nodes.unshift({point:pose.point,edges:[]});route.length+=gap;}
      trip.departure={at:leavingAt,route};
    }
    const route=trip.departure.route;
    const exit=sample(route,(now-leavingAt)*route.length/EXIT);
    return {point:exit.point,moving:exit.moving,exploring:false};
  }
}
