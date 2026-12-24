import type {OfficePoint} from './assets-catalog.ts';
import {petalFloorSegmentClear,type PetalFloorObstacles} from './map-navigation.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {SEASONAL_TREE_FOOT} from './room-physical.ts';
import {officeObjectGeometry,startupRoomObjects as room} from './office-layout.ts';
import {fixtureAt} from './office-fixture-placement.ts';
import type {LiveGuest} from './live-guests.ts';
import type {GuestFacilityAction,GuestFacilityIntent} from './guest-engagement.ts';

// Authored public aisles only. The desk rows, parcel/tree area, caption strip,
// owner seat and actual door threshold are outside the visitor grid.
const XS=[55,100,154,210,266,322,378,434,490,546,602,635,698,763,823,874,895,935,981,1028,1070,1111,1157,1195,1237,1284,1316];
const YS=[201,239,283,296,326,355,379,405,449,469,492,529,557,565,604,621,647,668];
const LIMIT=30, WELCOME=900, EXIT=14_500,FACILITY_VISIT=14_000,FACILITY_TRAVEL=6000;
type Stop={point:OfficePoint;edges:Stop[]};
type Network={gate:Stop;starts:Stop[];stops:Stop[];collection:Stop[];floor:PetalFloorObstacles};
type Pose={point:OfficePoint;moving:boolean;exploring:boolean;facility?:GuestFacilityAction};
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
  const tree:OfficePoint=[(SEASONAL_TREE_FOOT[0]+SEASONAL_TREE_FOOT[2])/2,SEASONAL_TREE_FOOT[1]];
  const collection=[...stops].sort((a,b)=>taxi(a.point,tree)-taxi(b.point,tree));
  return stops.length>=2?{gate,starts,stops,collection,floor}:null;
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

type Target={intent:GuestFacilityIntent;point:Stop;enteredAt:number;inbound?:Path;outbound?:Path};
function facilityGeometry(action:GuestFacilityAction,plan:PhotoOfficeFloorPlan):{access:readonly OfficePoint[];capacity:number}{
 if(action==='tree')return {access:[[(SEASONAL_TREE_FOOT[0]+SEASONAL_TREE_FOOT[2])/2,SEASONAL_TREE_FOOT[1]]],capacity:6};
 if(action==='coffee')return {access:[[1028,499],[1066,503]],capacity:2};
 const geometry=officeObjectGeometry(room[action],fixtureAt(plan.fixtures,action));
 return {access:geometry.access,capacity:Math.min(6,geometry.seats.length)};
}
function joinPath(from:OfficePoint,to:OfficePoint,map:Network):Path|null{
 const nearest=(p:OfficePoint)=>[...map.starts].sort((a,b)=>taxi(p,a.point)-taxi(p,b.point))
   .find(stop=>petalFloorSegmentClear(p,stop.point,map.floor));
 const a=nearest(from),b=nearest(to);if(!a||!b)return null;
 const route=path(a,b);const i=taxi(from,a.point),o=taxi(to,b.point);
 if(i){route.nodes.unshift({point:from,edges:[]});route.length+=i;}
 if(o){route.nodes.push({point:to,edges:[]});route.length+=o;}
 return route;
}
/** Local choreography only. A late capture can sample the current segment
 * directly from the public slot and timestamps, with no audience identifier. */
export class GuestWalk{
  private plan:PhotoOfficeFloorPlan|null=null;
  private map:Network|null=null;
  private boards:PetalFloorObstacles=[];
  private trips=new Map<number,Trip>();
  private targets=new Map<number,Target>();
  clear(){this.plan=null;this.map=null;this.trips.clear();this.targets.clear();}
  private ensure(plan:PhotoOfficeFloorPlan){if(this.plan!==plan){this.clear();this.plan=plan;this.map=network(plan,this.boards);}return this.map;}
  /** Allocate real accessible nearby aisle stops, not the actual furniture
   * seat or a reserved bot workspace. Keep an admitted assignment stable
   * for the short visit. Lack of capacity leaves the guest on normal roam. */
  prepareFacilities(guests:readonly Pick<LiveGuest,'slot'|'enteredAt'|'expiresAt'|'facilityIntent'>[],plan:PhotoOfficeFloorPlan,now:number,
    occupied:readonly OfficePoint[]=[]){
    const map=this.ensure(plan);if(!map)return;
    const active=guests.filter(g=>g.facilityIntent&&g.facilityIntent.issuedAt<=now&&now<g.facilityIntent.issuedAt+FACILITY_VISIT&&
      now<g.expiresAt&&g.facilityIntent.issuedAt>=g.enteredAt)
      .sort((a,b)=>a.facilityIntent!.issuedAt-b.facilityIntent!.issuedAt||a.slot-b.slot);
    const next=new Map<number,Target>(),used=new Set<Stop>(),slots=new Map<GuestFacilityAction,number>();
    for(const g of active){
      const intent=g.facilityIntent!,geo=facilityGeometry(intent.action,plan),count=slots.get(intent.action)??0;
      if(count>=geo.capacity)continue;
      const previous=this.targets.get(g.slot);
      const distance=(n:Stop)=>Math.min(...geo.access.map(a=>taxi(a,n.point)));
      const point=previous&&previous.enteredAt===g.enteredAt&&previous.intent.issuedAt===intent.issuedAt&&previous.intent.action===intent.action&&!used.has(previous.point)?
        previous.point:[...map.starts].filter(s=>!used.has(s)&&distance(s)<=155&&occupied.every(p=>taxi(p,s.point)>=36))
        .sort((a,b)=>distance(a)-distance(b)||a.point[0]-b.point[0]||a.point[1]-b.point[1])[0];
      if(!point)continue;
      next.set(g.slot,previous&&previous.point===point&&previous.intent.issuedAt===intent.issuedAt?previous:{intent,point,enteredAt:g.enteredAt});
      used.add(point);slots.set(intent.action,count+1);
    }
    this.targets=next;
  }
  facilityPoint(slot:number):OfficePoint|undefined{return this.targets.get(slot)?.point.point;}

  setKeepouts(rects:PetalFloorObstacles){
    if(rects.length===this.boards.length&&rects.every((r,i)=>r.every((v,j)=>v===this.boards[i][j])))return;
    this.clear();
    this.boards=rects.map(r=>[...r] as const);
  }
  pose(slot:number,enteredAt:number,now:number,plan:PhotoOfficeFloorPlan,reduced:boolean,leavingAt?:number,naturalOnly=false):Pose|null{
    if(!Number.isInteger(slot)||slot<1||slot>LIMIT||!Number.isSafeInteger(enteredAt)||!Number.isFinite(now)||now<enteredAt)return null;
    const map=this.ensure(plan);
    if(!map)return null;
    const leaving=leavingAt!==undefined&&Number.isFinite(leavingAt)&&leavingAt>=enteredAt&&leavingAt<=now;
    if(leaving&&now-leavingAt>=15_000){this.trips.delete(slot);return null;}
    const command=!naturalOnly&&!leaving?this.targets.get(slot):undefined;
    if(command&&command.enteredAt===enteredAt&&now>=command.intent.issuedAt&&now<command.intent.issuedAt+FACILITY_VISIT){
      const elapsed=now-command.intent.issuedAt;
      if(reduced)return {point:command.point.point,moving:false,exploring:true,facility:command.intent.action};
      if(!command.inbound||!command.outbound){
        const a=this.pose(slot,enteredAt,command.intent.issuedAt,plan,false,undefined,true);
        const b=this.pose(slot,enteredAt,command.intent.issuedAt+FACILITY_VISIT,plan,false,undefined,true);
        if(a&&b){command.inbound=joinPath(a.point,command.point.point,map)??undefined;
          command.outbound=joinPath(command.point.point,b.point,map)??undefined;}
      }
      if(command.inbound&&command.outbound){
        if(elapsed<FACILITY_TRAVEL){const v=sample(command.inbound,elapsed/FACILITY_TRAVEL*command.inbound.length);return {point:v.point,moving:v.moving,exploring:false};}
        if(elapsed<FACILITY_VISIT-FACILITY_TRAVEL)return {point:command.point.point,moving:false,exploring:true,facility:command.intent.action};
        const v=sample(command.outbound,(elapsed-(FACILITY_VISIT-FACILITY_TRAVEL))/FACILITY_TRAVEL*command.outbound.length);
        return {point:v.point,moving:v.moving,exploring:false};
      }
    }
    const {starts,stops,gate,collection}=map;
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
      const near=collection[(slot-1)%collection.length];
      const gathering=near===start?collection[slot%collection.length]:near;
      const parity=stops.indexOf(gathering)%2;
      const at=(index:number)=>{
        if(index<0)return start;
        if(index===0)return gathering;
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
