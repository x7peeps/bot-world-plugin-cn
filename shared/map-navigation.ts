import type { OfficeNavigation, OfficeInteractionSpot, OfficePoint } from './assets-catalog.ts';

type Point = [number, number];

/** Route in floor/foot coordinates; art uses the same lane and spine coordinates. */
export function officeWalkRoute(nav: OfficeNavigation, from: OfficePoint, to: OfficePoint): Point[] {
  if (nav.storageDivider) {
    // Visit offsets, stacked workers and stored custom desks can land *inside* a table.
    // Keep the authored aisle when safe, otherwise route on the measured floor graph.
    const floor = nav.floorObstacles;
    const start = petalClosestFloor(from,floor), end = petalClosestFloor(to,floor);
    const route = dividedOfficeRoute(nav, nav.storageDivider, start, end);
    if (route.every((p, i) => i === 0 || petalFloorSegmentClear(route[i - 1], p,floor))) return route;
    // A planter or a cabinet can block just one segment. Keep the intended
    // main aisle and route around that object instead of discarding the whole route.
    const detour:Point[]=[start];
    let connected=true;
    for(const p of route.slice(1)){
      const previous=detour[detour.length-1];
      if(petalFloorSegmentClear(previous,p,floor)){detour.push(p);continue;}
      const leg=petalWalkRoute(previous,p,floor);
      if(!leg){connected=false;break;}
      detour.push(...leg.slice(1));
    }
    return connected ? detour : petalWalkRoute(start, end,floor) ?? [start];
  }
  const approach = ([x, y]: OfficePoint): Point => {
    if (x >= nav.spineX) return [x, y];
    if (y <= nav.upperLaneY + 23) return [x, nav.upperLaneY];
    // Standard seats join the floor lane immediately below their desk row.
    const goal = y + 22;
    const lane = nav.workLanes.reduce((a, b) => Math.abs(b - goal) < Math.abs(a - goal) ? b : a);
    return [x, lane];
  };
  const a = approach(from);
  const b = approach(to);
  const points: Point[] = [[...from], a];
  if (a[1] !== b[1]) points.push([nav.spineX, a[1]], [nav.spineX, b[1]]);
  points.push(b, [...to]);
  return points.filter(([x, y], i) => i === 0 || x !== points[i - 1][0] || y !== points[i - 1][1]);
}

/**
 * The compact office has a bookcase between its inner and outer spines.
 * Connect them only on the common carpet strips above and below the cabinet.
 */
function dividedOfficeRoute(
  nav: OfficeNavigation, divider: NonNullable<OfficeNavigation['storageDivider']>, from: OfficePoint, to: OfficePoint,
): Point[] {
  const north = nav.upperLaneY, south = divider.lowerLaneY, inner = divider.innerSpineX, outer = nav.spineX;
  const side = (x: number) => x <= inner ? 'inner' : x >= outer ? 'outer' : 'middle';
  const approach = ([x,y]: OfficePoint): Point => {
    if (x >= outer) return [x,y];
    if (y <= north+23) return [x,north];
    if (y >= south-1) return [x,south];
    if (x <= inner) {
      const goal = y+13;
      const lane = nav.workLanes.reduce((a,b) => Math.abs(b-goal)<Math.abs(a-goal)?b:a);
      return [x,lane];
    }
    // Custom positions may be anywhere by design. Enter a normal path via the nearer bypass.
    return [x, y-north < south-y ? north : south];
  };
  const a=approach(from), b=approach(to), sa=side(a[0]), sb=side(b[0]);
  const sharedBand = a[1]===b[1] && (a[1]===north || a[1]===south || sa===sb);
  const points: Point[]=[[...from],a];
  if (!sharedBand) {
    if (sa===sb && sa!=='middle') {
      const x=sa==='inner'?inner:outer;
      points.push([x,a[1]],[x,b[1]]);
    } else {
      const xs=sa==='inner'?inner:sa==='outer'?outer:a[0];
      const xe=sb==='inner'?inner:sb==='outer'?outer:b[0];
      const topDist=Math.abs(a[1]-north)+Math.abs(b[1]-north);
      const botDist=Math.abs(a[1]-south)+Math.abs(b[1]-south);
      const exit=topDist<=botDist?north:south;
      points.push([xs,a[1]],[xs,exit],[xe,exit],[xe,b[1]]);
    }
  }
  points.push(b,[...to]);
  return points.filter(([x,y],i) => i===0 || x!==points[i-1][0] || y!==points[i-1][1]);
}

/** Interactables may need a side approach, e.g. the coffee counter behind a round table. */
export function officeInteractionRoute(
  nav: OfficeNavigation,
  from: OfficePoint,
  spot: OfficeInteractionSpot
): Point[] {
  if (spot.laneY === undefined) return officeWalkRoute(nav, from, spot.foot);
  const route = officeWalkRoute(nav, from, [spot.foot[0], spot.laneY]);
  if (nav.storageDivider && !petalFloorSegmentClear(route[route.length - 1], spot.foot,nav.floorObstacles)) {
    return officeWalkRoute(nav, from, spot.foot);
  }
  return [...route, [...spot.foot]];
}

/** Measured floor-contact bounds, not the tall pixel silhouettes of furniture. [left,top,right,bottom]. */
export const PETAL_FLOOR_OBSTACLES = [
  [76,236,601,294], [71,323,609,379], [72,415,608,465], [72,503,611,554], [72,591,615,645],
  [659,256,832,384], [664,507,842,635], [610,112,783,173],
  // Leave shoulder room on the approach from the shelves to the coffee counter.
  [910,373,1295,471], [949,476,1007,546], [1221,476,1283,546], [1047,635,1183,708],
  [1200,666,1244,711], [964,681,1018,694], [1167,126,1233,187], [1232,265,1282,305],
  [933,151,980,194], // Northwest planter in the window alcove.
  [1163,226,1215,260], [1227,230,1278,238], [1155,549,1211,587],
] as const;
export type PetalExitLane = 'north' | 'middle' | 'south';

export type PetalFloorObstacles = readonly (readonly [number,number,number,number])[];

export function petalFloorSegmentClear(a: OfficePoint,b: OfficePoint,obstacles:PetalFloorObstacles=PETAL_FLOOR_OBSTACLES): boolean {
  if (a[0]!==b[0] && a[1]!==b[1]) return false;
  if ([a,b].some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||x<35||x>1335||y<108||y>744)) return false;
  return obstacles.every(([l,t,r,d]) => a[0]===b[0]
    ? !(a[0]>=l && a[0]<=r && Math.max(a[1],b[1])>=t && Math.min(a[1],b[1])<=d)
    : !(a[1]>=t && a[1]<=d && Math.max(a[0],b[0])>=l && Math.min(a[0],b[0])<=r));
}

const PETAL_EXITS = [
  {lane:'north', y:187, inner:622, outer:894},
  {lane:'middle', y:430, inner:634, outer:908},
  {lane:'south', y:672, inner:653, outer:922},
] as const;

/** Choose a stable, seeded corridor through the artwork. All candidates are validated before selection. */
export function petalExitRoute(nav: OfficeNavigation, from: OfficePoint, door: OfficePoint, seed: number):
  {lane: PetalExitLane | 'local'; points: Point[]} | null {
  const [x,y]=from;
  const [doorX,doorY]=door;
  const finishY=doorY-2;
  const candidates: Array<{lane:PetalExitLane | 'local';points:Point[]}>=[];
  const push=(lane:PetalExitLane | 'local', raw:Point[])=>{
    const points=raw.filter((p,i)=>!i||p[0]!==raw[i-1][0]||p[1]!==raw[i-1][1]);
    if(points.every((p,i)=>!i || petalFloorSegmentClear(points[i-1],p,nav.floorObstacles))) candidates.push({lane,points});
  };
  for (const rail of PETAL_EXITS) {
    const outer=rail.outer;
    const inner=rail.lane==='middle' && from[1]>rail.y ? 644 : rail.inner;
    // Get off the furniture side before turning north/south; the narrow work lanes are not vertical.
    const joinYs = x<=615 ? [...nav.workLanes].sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))
      : [...nav.workLanes, rail.y, y].sort((a,b)=>Math.abs(a-y)-Math.abs(b-y));
    const joinXs = [...new Set(x<=inner ? [inner] : [x,inner,outer])];
    for (const joinX of joinXs) {
      for (const joinY of joinYs) {
        if (x>outer && joinX===inner) continue;
        const enter:Point[] = [[x,y],[x,joinY],[joinX,joinY],[joinX,rail.y]];
        const before=candidates.length;
        push(rail.lane,[...enter,[outer,rail.y],[outer,finishY],[doorX,finishY],[doorX,doorY]]);
        if(candidates.length!==before) break;
      }
      if(candidates.some(c=>c.lane===rail.lane)) break;
    }
  }
  if (candidates.length===0) {
    // Custom ground points in the lounge/coffee area have their own short egress to the outer rail.
    for(const y2 of [finishY, 553, 720, 732, y]) {
      for(const x2 of [909,922,1268,x]) {
        push('local',[[x,y],[x,y2],[x2,y2],[x2,finishY],[doorX,finishY],[doorX,doorY]]);
        push('local',[[x,y],[x2,y],[x2,y2],[x2,finishY],[doorX,finishY],[doorX,doorY]]);
      }
    }
  }
  if (candidates.length) return candidates[(seed>>>0)%candidates.length];
  // A moveable object can invalidate authored exit lanes. Keep a safe egress
  // through the same floor geometry rather than reusing a now-blocked lane.
  const detour=nav.floorObstacles?petalWalkRoute(from,door,nav.floorObstacles):null;
  return detour?{lane:'local',points:detour}:null;
}


/** Actual floor graph for recreational access and owner click-to-walk; no paths across furniture. */
export function petalWalkRoute(from: OfficePoint, to: OfficePoint,obstacles:PetalFloorObstacles=PETAL_FLOOR_OBSTACLES): Point[] | null {
  if (!petalFloorSegmentClear(from,from,obstacles) || !petalFloorSegmentClear(to,to,obstacles)) return null;
  // Frequent short trips (including following the owner) rarely require a graph search.
  if (from[0] === to[0] && from[1] === to[1]) return [[...from]];
  if (petalFloorSegmentClear(from, to,obstacles)) return [[...from], [...to]];
  for (const elbow of [[to[0],from[1]], [from[0],to[1]]] as Point[]) {
    if (petalFloorSegmentClear(from, elbow,obstacles) && petalFloorSegmentClear(elbow, to,obstacles)) {
      return [[...from], elbow, [...to]];
    }
  }
  const xs=[...new Set([from[0],to[0],...obstacles.flatMap(([l,,r])=>[l-3,r+3])])].sort((a,b)=>a-b);
  const ys=[...new Set([from[1],to[1],...obstacles.flatMap(([,t,,d])=>[t-3,d+3])])].sort((a,b)=>a-b);
  const w=xs.length;
  const origin=ys.indexOf(from[1])*w+xs.indexOf(from[0]), finish=ys.indexOf(to[1])*w+xs.indexOf(to[0]);
  const coords=(n:number):Point=>[xs[n%w],ys[Math.floor(n/w)]];
  const score=new Float64Array(w*ys.length).fill(Infinity);
  const back=new Int32Array(score.length).fill(-1);
  const closed=new Uint8Array(score.length);
  const open=new Set([origin]);
  const taxi=(a:OfficePoint,b:OfficePoint)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
  score[origin]=0;
  while(open.size) {
    let next=-1, f=Infinity;
    for(const n of open) {
      const value=score[n]+taxi(coords(n),to);
      if(value<f){f=value;next=n;}
    }
    if(next===finish) {
      const chain:Point[]=[];
      for(let n=finish;n!==-1;n=back[n])chain.push(coords(n));
      chain.reverse();
      return chain.filter((p,i)=>!i||i===chain.length-1 ||
        (chain[i-1][0]===p[0])!==(chain[i+1][0]===p[0]));
    }
    open.delete(next);
    closed[next]=1;
    const row=Math.floor(next/w),col=next%w, p=coords(next);
    for(const n of [col>0?next-1:-1,col+1<w?next+1:-1,row>0?next-w:-1,row+1<ys.length?next+w:-1]) {
      if(n<0||closed[n]) continue;
      const q=coords(n), d=score[next]+taxi(p,q);
      if(d>=score[n]||!petalFloorSegmentClear(p,q,obstacles))continue;
      score[n]=d;back[n]=next;open.add(n);
    }
  }
  return null;
}

export function petalClosestFloor(raw: OfficePoint,obstacles:PetalFloorObstacles=PETAL_FLOOR_OBSTACLES): Point {
  if (!raw.every(Number.isFinite)) raw=[909,320];
  const p:Point=[Math.max(35,Math.min(1335,raw[0])),Math.max(108,Math.min(744,raw[1]))];
  if(petalFloorSegmentClear(p,p,obstacles))return p;
  const candidates:Point[]=obstacles.flatMap(([l,t,r,b])=>
    [[l-3,p[1]],[r+3,p[1]],[p[0],t-3],[p[0],b+3]] as Point[]);
  const nearest=candidates.filter(q=>petalFloorSegmentClear(q,q,obstacles)).sort((a,b)=>
    Math.hypot(a[0]-p[0],a[1]-p[1])-Math.hypot(b[0]-p[0],b[1]-p[1]))[0];
  const exits:Point[]=[[909,320],[35,108],[1335,744]];
  return nearest??exits.find(q=>petalFloorSegmentClear(q,q,obstacles))??p;
}
