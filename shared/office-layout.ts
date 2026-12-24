/** Geometry, not DOM. Used at edit/save boundaries; never calls a service or
 * decides per animation frame. Coordinates are office design pixels. */
export type LayoutPoint=readonly [number,number];
export type LayoutRect=readonly [number,number,number,number];
type FixedReason='architecture'|'threshold'|'assigned-desk'|'baked-background';
export type OfficeObject=Readonly<{
  id:string;type:string;anchor:LayoutPoint;
  footprint:LayoutRect;depth:LayoutRect;render?:LayoutPoint;
  seats?:readonly LayoutPoint[];access?:readonly LayoutPoint[];card?:LayoutPoint;
  /** New registrations are draggable unless an explicit fixed reason is provided. */
  fixedReason?:FixedReason;
}>;
export type OfficeLayoutRegistry=Readonly<{
  theme:string;grid:number;placementGrid?:number;clearance:number;floor:LayoutRect;
  fixedFloor:readonly LayoutRect[];placementKeepouts?:readonly LayoutRect[];routeRoot:LayoutPoint;mustReach:readonly LayoutPoint[];
  objects:Readonly<Record<string,OfficeObject>>;
}>;
export type OfficeLayout=Readonly<{
  version:1;theme:string;revision:number;positions:Readonly<Record<string,LayoutPoint>>;
}>;
type Reason='stale'|'invalid'|'fixed'|'bounds'|'overlap'|'route';
type Result={ok:true;layout:OfficeLayout;reason?:undefined}|{ok:false;reason:Reason;layout?:undefined};
type Geometry={footprint:LayoutRect;depth:LayoutRect;render:LayoutPoint;seats:LayoutPoint[];access:LayoutPoint[];card?:LayoutPoint};
const record=(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const point=(v:unknown):v is LayoutPoint=>Array.isArray(v)&&v.length===2&&v.every(n=>typeof n==='number'&&Number.isFinite(n));
const add=([x,y]:LayoutPoint,[a,b]:LayoutPoint):LayoutPoint=>[x+a,y+b];
const box=([x,y]:LayoutPoint,[l,t,r,b]:LayoutRect):LayoutRect=>[l+x,t+y,r+x,b+y];
const clampMin=(p:LayoutPoint,q:LayoutPoint):LayoutPoint=>[Math.min(p[0],q[0]),Math.min(p[1],q[1])];
const clampMax=(p:LayoutPoint,q:LayoutPoint):LayoutPoint=>[Math.max(p[0],q[0]),Math.max(p[1],q[1])];
const overlaps=(a:LayoutRect,b:LayoutRect)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const inBox=(r:LayoutRect,[x,y]:LayoutPoint)=>x>=r[0]&&y>=r[1]&&x<=r[2]&&y<=r[3];
const contains=(a:LayoutRect,b:LayoutRect)=>inBox(a,[b[0],b[1]])&&inBox(a,[b[2],b[3]]);
const same=([x,y]:LayoutPoint,[a,b]:LayoutPoint)=>x===a&&y===b;
const gridValue=(x:number,g:number)=>Math.round(x/g)*g;
const revision=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const widen=([l,t,r,b]:LayoutRect,n:number):LayoutRect=>[l-n,t-n,r+n,b+n];
const MAX_POSITIONS=80,MAX_CELLS=72_000;

export function isOfficeObjectMovable(o:OfficeObject){return !o.fixedReason;}
export function officeObjectGeometry(def:OfficeObject,anchor:LayoutPoint):Geometry{
  return {footprint:box(anchor,def.footprint),depth:box(anchor,def.depth),
    render:add(anchor,def.render??[0,0]),seats:(def.seats??[]).map(p=>add(anchor,p)),access:(def.access??[]).map(p=>add(anchor,p)),
    ...(def.card?{card:add(anchor,def.card)}:{})};
}

export function defaultOfficeLayout(registry:OfficeLayoutRegistry):OfficeLayout{
  const positions=Object.fromEntries(Object.entries(registry.objects).map(([id,{anchor}])=>[id,[...anchor] as const]));
  return {version:1,theme:registry.theme,revision:0,positions};
}

function connectedRoutes(registry:OfficeLayoutRegistry,occupied:readonly LayoutRect[],ends:readonly LayoutPoint[]):boolean{
  const g=registry.grid,margin=registry.clearance;
  if(!Number.isInteger(g)||g<4||g>32||!Number.isFinite(margin)||margin<3||margin>48)return false;
  const inner=widen(registry.floor,-margin),obstacles=occupied.map(x=>widen(x,margin));
  const clear=(p:LayoutPoint)=>inBox(inner,p)&&!obstacles.some(r=>inBox(r,p));
  const orthogonal=(p:LayoutPoint,q:LayoutPoint)=>{
    if((p[0]!==q[0]&&p[1]!==q[1])||!inBox(inner,p)||!inBox(inner,q))return false;
    const [l,t]=clampMin(p,q),[r,b]=clampMax(p,q);
    return !obstacles.some(o=>l<=o[2]&&r>=o[0]&&t<=o[3]&&b>=o[1]);
  };
  const x0=Math.ceil(inner[0]/g)*g,y0=Math.ceil(inner[1]/g)*g;
  const cols=Math.floor((inner[2]-x0)/g)+1,rows=Math.floor((inner[3]-y0)/g)+1;
  if(cols<1||rows<1||!Number.isFinite(cols*rows)||cols*rows>MAX_CELLS)return false;
  const p=(n:number):LayoutPoint=>[x0+n%cols*g,y0+Math.floor(n/cols)*g];
  const floorIndex=([x,y]:LayoutPoint)=>{
    const cx=(x-x0)/g,cy=(y-y0)/g;
    return cx>=0&&cy>=0&&cx<cols&&cy<rows?cy*cols+cx:-1;
  };
  const adjacent=(target:LayoutPoint):number[]=>{
    if(!clear(target))return [];
    const xs=[Math.floor(target[0]/g)*g,Math.ceil(target[0]/g)*g];
    const ys=[Math.floor(target[1]/g)*g,Math.ceil(target[1]/g)*g];
    const valid=new Set<number>();
    for(const x of xs)for(const y of ys){
      const q:LayoutPoint=[x,y],i=floorIndex(q),a:LayoutPoint=[x,target[1]],b:LayoutPoint=[target[0],y];
      if(i>=0&&(orthogonal(target,a)&&orthogonal(a,q)||orthogonal(target,b)&&orthogonal(b,q)))valid.add(i);
    }
    return [...valid];
  };
  const visited=new Uint8Array(cols*rows),queue=new Int32Array(cols*rows);
  let head=0,tail=0;
  const addCell=(i:number)=>{if(i>=0&&!visited[i]){visited[i]=1;queue[tail++]=i;}};
  adjacent(registry.routeRoot).forEach(addCell);
  if(!tail)return false;
  while(head<tail){
    const i=queue[head++],c=i%cols,r=Math.floor(i/cols),q=p(i);
    for(const n of [c>0?i-1:-1,c+1<cols?i+1:-1,r>0?i-cols:-1,r+1<rows?i+cols:-1])
      if(n>=0&&!visited[n]&&orthogonal(q,p(n)))addCell(n);
  }
  return ends.every(end=>adjacent(end).some(i=>visited[i]===1));
}

function invalidPosition(registry:OfficeLayoutRegistry,positions:OfficeLayout['positions']):Reason|null{
  const objects=Object.entries(registry.objects);
  if(objects.length>MAX_POSITIONS||registry.fixedFloor.length>MAX_POSITIONS)return 'invalid';
  const boxes=[...registry.fixedFloor],seats:LayoutPoint[]=[],ends=[...registry.mustReach];
  for(const [id,def] of objects){
    const at=positions[id];
    if(!point(at)||def.id!==id)return 'invalid';
    if(!isOfficeObjectMovable(def)&&!same(at,def.anchor))return 'fixed';
    const geo=officeObjectGeometry(def,at);
    if(!contains(registry.floor,geo.footprint))return 'bounds';
    if(boxes.some(r=>overlaps(r,geo.footprint))||registry.placementKeepouts?.some(r=>overlaps(r,geo.footprint)))return 'overlap';
    if(geo.seats.some(p=>!inBox(registry.floor,p))||geo.access.some(p=>!inBox(registry.floor,p)))return 'bounds';
    boxes.push(geo.footprint);seats.push(...geo.seats);ends.push(...geo.access);
  }
  if(seats.some(p=>boxes.some(r=>inBox(r,p))))return 'overlap';
  return connectedRoutes(registry,boxes,ends)?null:'route';
}

export function readOfficeLayout(registry:OfficeLayoutRegistry,raw:unknown):OfficeLayout|null{
  const row=record(raw),positions=record(row?.positions);
  if(row?.version!==1||row.theme!==registry.theme||!revision(row.revision)||!positions||
    Object.keys(positions).length!==Object.keys(registry.objects).length)return null;
  const placementGrid=registry.placementGrid??registry.grid;
  if(!Number.isInteger(placementGrid)||placementGrid<1||placementGrid>32)return null;
  const parsed:Record<string,LayoutPoint>=Object.create(null);
  for(const [id,def] of Object.entries(registry.objects)){
    const p=positions[id];
    if(!Object.hasOwn(positions,id)||!point(p))return null;
    if((p[0]-def.anchor[0])%placementGrid!==0||(p[1]-def.anchor[1])%placementGrid!==0)return null;
    parsed[id]=[p[0],p[1]];
  }
  return invalidPosition(registry,parsed)?null:{version:1,theme:registry.theme,revision:row.revision,positions:parsed};
}

const fail=(reason:Reason):Result=>({ok:false,reason});
export function applyOfficeMove(registry:OfficeLayoutRegistry,current:OfficeLayout,
    expectedRevision:number,ids:readonly string[],delta:LayoutPoint):Result{
  if(expectedRevision!==current.revision)return fail('stale');
  if(!revision(current.revision+1)||current.version!==1||current.theme!==registry.theme||
    !point(delta)||!Array.isArray(ids)||!ids.length||ids.length>MAX_POSITIONS||new Set(ids).size!==ids.length||
    !Number.isInteger(registry.grid)||registry.grid<4||registry.grid>32)return fail('invalid');
  const positions:Record<string,LayoutPoint>={...current.positions};
  const placementGrid=registry.placementGrid??registry.grid;
  if(!Number.isInteger(placementGrid)||placementGrid<1||placementGrid>32)return fail('invalid');
  const moved:LayoutPoint=[gridValue(delta[0],placementGrid),gridValue(delta[1],placementGrid)];
  for(const id of ids){
    if(!Object.hasOwn(registry.objects,id)||!Object.hasOwn(positions,id)||!point(positions[id]))return fail('invalid');
    const def=registry.objects[id];
    if(!isOfficeObjectMovable(def))return fail('fixed');
    positions[id]=add(positions[id],moved);
  }
  const error=invalidPosition(registry,positions);
  return error?fail(error):{ok:true,layout:{version:1,theme:registry.theme,revision:current.revision+1,positions}};
}

export function undoOfficeLayout(registry:OfficeLayoutRegistry,current:OfficeLayout,expectedRevision:number,prior:unknown):Result{
  if(expectedRevision!==current.revision)return fail('stale');
  const safe=readOfficeLayout(registry,prior);
  if(!safe||!revision(current.revision+1)||current.theme!==registry.theme||safe.revision>=current.revision)return fail('invalid');
  return {ok:true,layout:{...safe,revision:current.revision+1}};
}

export function resetOfficeLayout(registry:OfficeLayoutRegistry,current:OfficeLayout,expectedRevision:number):Result{
  if(expectedRevision!==current.revision)return fail('stale');
  if(!revision(current.revision+1)||current.theme!==registry.theme)return fail('invalid');
  const layout=defaultOfficeLayout(registry),error=invalidPosition(registry,layout.positions);
  return error?fail(error):{ok:true,layout:{...layout,revision:current.revision+1}};
}

/** Viewer gets validated anonymous object anchors only. No registry
 * heuristics, editor state, original file name or workspace identifiers. */
export function officeLayoutProjection(registry:OfficeLayoutRegistry,raw:unknown):OfficeLayout|null{
  return readOfficeLayout(registry,raw);
}

/** Runtime startup-office object registry, in the original design coordinate space.
 * Geometry lives here; document and capture payloads never carry definitions. */
export const startupRoomObjects={
  'token-board':{id:'token-board',type:'display',anchor:[649,730],footprint:[-27,-8,27,5],depth:[-43.5,-56,43.5,5]},
  'version-board':{id:'version-board',type:'display',anchor:[514,730],footprint:[-33,-8,33,5],depth:[-57,-63,57,5]},
  'movie.owner':{id:'movie.owner',type:'display',anchor:[77,732],footprint:[-15,-6,15,4],depth:[-28,-78,28,4]},
  'movie.cinema':{id:'movie.cinema',type:'display',anchor:[156,732],footprint:[-15,-6,15,4],depth:[-28,-78,28,4]},
  'showcase-board':{id:'showcase-board',type:'display',anchor:[312,732],footprint:[-61,-8,61,5],depth:[-73,-84,73,5]},
  'display-rack':{id:'display-rack',type:'display',anchor:[400,732],footprint:[-25,-8,25,5],depth:[-31,-65,31,5]},
  whiteboard:{id:'whiteboard',type:'display',anchor:[232,732],footprint:[-36,-8,36,5],depth:[-43,-70,43,5]},
  'photo-corner':{id:'photo-corner',type:'exhibit',anchor:[655,470],footprint:[9,37,187,165],depth:[10,10,198,165],
    seats:[[58,173],[93,173],[128,173]],access:[[210,173]],card:[150,137]},
  arcade:{id:'arcade',type:'facility',anchor:[1185,571],footprint:[-30,-22,26,16],depth:[-34,-42,34,24],
    seats:[[-22,48],[21,48]],access:[[-22,60],[21,60]]},
  records:{id:'records',type:'facility',anchor:[990,692],footprint:[-26,-11,28,2],depth:[-37,-52,38,38],
    seats:[[-47,-6]],access:[[-47,12]]},
  cycle:{id:'cycle',type:'facility',anchor:[1194,271],footprint:[-31,-45,88,34],depth:[-32,-88,88,39],
    seats:[[0,15],[56,-22]],access:[[0,47],[56,-8]]},
  sofa:{id:'sofa',type:'facility',anchor:[1123,675],footprint:[-76,-40,60,37],depth:[-81,-45,69,49],
    seats:[[1,43],[41,43],[-46,45]],access:[[1,54],[-46,55]]},
  books:{id:'books',type:'facility',anchor:[740,341],footprint:[-81,-85,92,43],depth:[-90,-135,96,47],
    seats:[[0,58],[45,58],[-53,62]],access:[[0,68],[-53,72]]},
  yoga:{id:'yoga',type:'facility',anchor:[1000,253],footprint:[-41,-48,40,54],depth:[-43,-49,43,58],
    seats:[[0,16],[-26,-31]],access:[[0,62],[-36,-58]]},
  stretch:{id:'stretch',type:'facility',anchor:[1098,253],footprint:[-42,-48,42,54],depth:[-45,-49,45,58],
    seats:[[0,16],[-21,-31]],access:[[0,62],[-26,-58]]},
  dumbbell:{id:'dumbbell',type:'facility',anchor:[1200,157],footprint:[-33,-31,33,30],depth:[-88,-33,36,33],
    seats:[[-65,23],[-147,16]],access:[[-65,45],[-147,38]]},
  // Authored freestanding props: no new drag, persistence or inventory
  // branch is needed when another registered decoration is added.
  'decor.cafe-west':{id:'decor.cafe-west',type:'decor',anchor:[978,520],footprint:[-29,-44,29,26],depth:[-32,-64,32,32]},
  'decor.cafe-east':{id:'decor.cafe-east',type:'decor',anchor:[1252,520],footprint:[-31,-44,31,26],depth:[-33,-64,32,32]},
  'decor.roll-holder':{id:'decor.roll-holder',type:'decor',anchor:[956,170],footprint:[-23,-19,24,24],depth:[-27,-47,28,27]},
  'decor.tree':{id:'decor.tree',type:'decor',anchor:[774,696],footprint:[-41,-21,43,26],depth:[-51,-88,54,26],
    access:[[-76,-51],[78,-51]],},
  'architecture.coffee':{id:'architecture.coffee',type:'architecture',anchor:[1103,410],
    footprint:[-193,-37,192,61],depth:[-180,-59,194,63],fixedReason:'architecture'},
  'architecture.entry':{id:'architecture.entry',type:'architecture',anchor:[1290,630],footprint:[-35,-37,45,98],depth:[-35,-75,45,98],fixedReason:'threshold'},
  'architecture.owner-desk':{id:'architecture.owner-desk',type:'architecture',anchor:[658,160],footprint:[-48,-48,125,13],depth:[-48,-65,125,13],fixedReason:'assigned-desk'},
} as const satisfies Readonly<Record<string,OfficeObject>>;
export type StartupRoomObjectId=keyof typeof startupRoomObjects;

/** Shared registry determines stock capability; future display or decoration
 * registrations get it without an independent allowlist or invented bay. */
type Registry=typeof startupRoomObjects;
export type StockableRoomObjectId={[K in keyof Registry]:Registry[K]['type'] extends 'display'|'decor'?K:never}[keyof Registry];
export type RoomDecorationId={[K in keyof Registry]:Registry[K]['type'] extends 'decor'?K:never}[keyof Registry];
export const STOCKABLE_ROOM_IDS=Object.freeze(Object.keys(startupRoomObjects).filter((id):id is StockableRoomObjectId=>{
 const o:OfficeObject=startupRoomObjects[id as StartupRoomObjectId];return (o.type==='display'||o.type==='decor')&&isOfficeObjectMovable(o);
}));
export const ROOM_DECORATION_IDS=Object.freeze(STOCKABLE_ROOM_IDS.filter((id):id is RoomDecorationId=>startupRoomObjects[id].type==='decor'));
export const isRoomDecorationId=(id:unknown):id is RoomDecorationId=>typeof id==='string'&&(ROOM_DECORATION_IDS as readonly string[]).includes(id);
