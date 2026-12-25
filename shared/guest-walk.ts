import type {OfficePoint} from './assets-catalog.ts';
import {petalFloorSegmentClear,type PetalFloorObstacles} from './map-navigation.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {officeObjectGeometry,startupRoomObjects as room} from './office-layout.ts';
import {fixtureAt} from './office-fixture-placement.ts';
import {GUEST_ARRIVAL_MS,GUEST_FACILITY_VISIT_MS,type LiveGuest} from './live-guests.ts';
import {GUEST_WANDER_TTL,type GuestFacilityAction,type GuestFacilityIntent} from './guest-engagement.ts';

// Authored public aisles only. The desk rows, parcel/tree area, caption strip,
// owner seat and actual door threshold are outside the visitor grid.
// A low tree can use two extra legal floor rows for a visible front ring;
// the same measured bodies/boards still block every path.
const XS=[55,100,154,210,266,322,378,434,490,546,602,635,698,763,823,874,895,935,981,1028,1070,1111,1157,1195,1237,1284,1316];
const YS=[201,239,283,296,326,355,379,405,449,469,492,529,557,565,604,621,647,668];
const LIMIT=30, WELCOME=900, EXIT=14_500,FACILITY_VISIT=GUEST_FACILITY_VISIT_MS,FACILITY_TRAVEL=6000, WANDER_TRAVEL=7000;
type Stop={point:OfficePoint;edges:Stop[]};
type Network={gate:Stop;starts:Stop[];stops:Stop[];collection:Stop[];floor:PetalFloorObstacles};
type Pose={point:OfficePoint;moving:boolean;exploring:boolean;facility?:GuestFacilityAction};
type Path={nodes:Stop[];length:number};
type Trip={start:number;route:Path;departure?:{at:number;route:Path}};
const taxi=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const door:OfficePoint=[1240,621];
const apart=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])>=30||Math.abs(a[1]-b[1])>=40;

function network(plan:PhotoOfficeFloorPlan,boards:PetalFloorObstacles):Network|null{
  const floor:PetalFloorObstacles=[
    ...plan.floor.map(([l,t,r,b])=>[l-7,t-5,r+7,b+5] as const),
    ...boards.map(([l,t,r,b])=>[l-16,t-2,r+16,b+42] as const),
    [1254,575,1335,744],
  ];
  const ys=plan.treeAnchor&&plan.treeAnchor[1]>=620?[...YS,692,714,731]:YS;
  const grid:(Stop|null)[]=[];
  let gate:Stop|null=null;
  for(const y of ys)for(const x of XS){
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
  const tree:OfficePoint=plan.treeAnchor??gate.point;
  // One deterministic non-overlapping standing position per occupied slot.
  // Fill the nearest legal tree-side rows first, expanding to more aisle
  // space only as capacity requires. A late viewer samples the same plan.
  const treeBody=plan.treeAnchor?officeObjectGeometry(room['decor.tree'],plan.treeAnchor).depth:null;
  const visible=(n:Stop)=>!treeBody||n.point[1]>=treeBody[3]||n.point[1]<=treeBody[1]||n.point[0]+16<=treeBody[0]||n.point[0]-16>=treeBody[2];
  // Without the decoration, use a quiet nearby aisle, not the doorway
  // itself. Reserve both the physical threshold and actual route gate.
  // These points remain usable for arrivals/exits, never stationary seats.
  const clearStoredEntry=(n:Stop)=>!!plan.treeAnchor||taxi(n.point,door)>=80&&taxi(n.point,gate.point)>=70;
  const candidates=stops.filter(n=>visible(n)&&clearStoredEntry(n)).sort((a,b)=>taxi(a.point,tree)-taxi(b.point,tree)||a.point[1]-b.point[1]||a.point[0]-b.point[0]);
  const collection:Stop[]=[];
  for(const stop of candidates){if(collection.every(other=>apart(other.point,stop.point)))collection.push(stop);if(collection.length>=LIMIT)break;}
  return stops.length>=2&&collection.length?{gate,starts,stops,collection,floor}:null;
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
function facilityGeometry(action:Exclude<GuestFacilityAction,'wander'>,plan:PhotoOfficeFloorPlan):{access:readonly OfficePoint[];capacity:number}{
 if(action==='tree')return plan.treeAnchor?{access:officeObjectGeometry(room['decor.tree'],plan.treeAnchor).access,capacity:6}:{access:[],capacity:0};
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
  private duration(intent:GuestFacilityIntent){return intent.action==='wander'?GUEST_WANDER_TTL:FACILITY_VISIT;}
  /** Only verified, current avatar intents may leave the allocated meeting
   * point. Use the same real corridor component and reserve distinct targets. */
  prepareFacilities(guests:readonly Pick<LiveGuest,'slot'|'enteredAt'|'expiresAt'|'facilityIntent'>[],plan:PhotoOfficeFloorPlan,now:number,
    occupied:readonly OfficePoint[]=[]){
    const map=this.ensure(plan);if(!map)return;
    const active=guests.filter(g=>g.facilityIntent&&g.facilityIntent.issuedAt<=now&&now<g.facilityIntent.issuedAt+this.duration(g.facilityIntent)&&
      now<g.expiresAt&&g.facilityIntent.issuedAt>=g.enteredAt)
      .sort((a,b)=>a.facilityIntent!.issuedAt-b.facilityIntent!.issuedAt||a.slot-b.slot);
    const next=new Map<number,Target>(),used=new Set<Stop>(),slots=new Map<GuestFacilityAction,number>();
    const meeting=guests.flatMap(g=>{const p=map.collection[g.slot-1];return p?[[g.slot,p] as const]:[];});
    for(const g of active){
      const intent=g.facilityIntent!,count=slots.get(intent.action)??0,previous=this.targets.get(g.slot);
      const origin=map.collection[g.slot-1];if(!origin)continue;
      const free=(s:Stop)=>!used.has(s)&&occupied.every(p=>taxi(p,s.point)>=36)&&
        [...used].every(p=>apart(p.point,s.point))&&meeting.every(([slot,p])=>slot===g.slot||apart(p.point,s.point));
      const old=previous&&previous.enteredAt===g.enteredAt&&previous.intent.issuedAt===intent.issuedAt&&previous.intent.action===intent.action&&!used.has(previous.point)?previous:undefined;
      let point:Stop|undefined=old?.point;
      if(intent.action==='wander'){
        // A brief walk away from the tree then home. No random perpetual
        // leg and no action assigned to any other visitor. Cap concurrent
        // departures to reduce path congestion; when full stay assembled.
        if(count>=6)continue;
        if(!point){const seed=mix(intent.issuedAt^Math.imul(g.slot,0x9e3779b1));
          const choices=map.stops.filter(s=>s!==origin&&free(s)&&taxi(s.point,origin.point)>=110&&taxi(s.point,origin.point)<=380)
            .sort((a,b)=>mix(seed+map.stops.indexOf(a))-mix(seed+map.stops.indexOf(b)));
          point=choices.find(s=>path(origin,s).length<=450);
        }
      }else{
        const geo=facilityGeometry(intent.action,plan);if(count>=geo.capacity)continue;
        const distance=(n:Stop)=>Math.min(...geo.access.map(a=>taxi(a,n.point)));
        if(!point)point=[...map.starts].filter(s=>free(s)&&distance(s)<=155)
          .sort((a,b)=>distance(a)-distance(b)||a.point[0]-b.point[0]||a.point[1]-b.point[1])[0];
      }
      if(!point)continue;
      next.set(g.slot,old&&old.point===point?old:{intent,point,enteredAt:g.enteredAt});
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
    if(command&&command.enteredAt===enteredAt&&now>=command.intent.issuedAt&&now<command.intent.issuedAt+this.duration(command.intent)){
      const elapsed=now-command.intent.issuedAt,duration=this.duration(command.intent),travel=command.intent.action==='wander'?WANDER_TRAVEL:FACILITY_TRAVEL;
      if(reduced)return {point:command.point.point,moving:false,exploring:command.intent.action==='wander',facility:command.intent.action};
      if(!command.inbound||!command.outbound){
        const a=this.pose(slot,enteredAt,command.intent.issuedAt,plan,false,undefined,true);
        const b=this.pose(slot,enteredAt,command.intent.issuedAt+duration,plan,false,undefined,true);
        if(a&&b){command.inbound=joinPath(a.point,command.point.point,map)??undefined;
          command.outbound=joinPath(command.point.point,b.point,map)??undefined;}
      }
      if(command.inbound&&command.outbound){
        if(elapsed<travel){const v=sample(command.inbound,elapsed/travel*command.inbound.length);return {point:v.point,moving:v.moving,exploring:false};}
        if(elapsed<duration-travel)return {point:command.point.point,moving:false,exploring:command.intent.action==='wander',facility:command.intent.action};
        const v=sample(command.outbound,(elapsed-(duration-travel))/travel*command.outbound.length);
        return {point:v.point,moving:v.moving,exploring:false};
      }
    }
    const {starts,gate,collection}=map;
    const gathering=collection[slot-1];
    // If an unusually crowded relocated office has fewer accessible floor
    // positions, never stack a guest on another. Keep them pending/off-map
    // until a position becomes available.
    if(!gathering)return null;
    if(reduced)return {point:gathering.point,moving:false,exploring:false};
    const elapsed=(leaving?leavingAt:now)-enteredAt-WELCOME;
    let trip=this.trips.get(slot);
    if(!trip||trip.start!==enteredAt){
      let from=starts[(slot-1)%starts.length];if(from===gathering)from=starts[(slot)%starts.length]??from;
      trip={start:enteredAt,route:path(from,gathering)};this.trips.set(slot,trip);
    }
    const speed=Math.max(.105,trip.route.length/(GUEST_ARRIVAL_MS-WELCOME)),pose=sample(trip.route,Math.max(0,elapsed)*speed);
    if(!leaving)return {point:pose.point,moving:elapsed>=0&&pose.moving,exploring:false};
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
