import {OFFICE_REGION_COPY} from './i18n-office-regions.ts';
export {OFFICE_REGION_COPY} from './i18n-office-regions.ts';
import type {UiLocale} from '../src/types.ts';
import type {ViewportTransform} from './camera.ts';
import type {Rect} from './motion.ts';
import type {OfficePoint} from './assets-catalog.ts';
import {officeObjectGeometry,startupRoomObjects as room,type LayoutRect} from './office-layout.ts';
import {fixtureAt,type OfficeFixtureId} from './office-fixture-placement.ts';
import {decorationBodies,type PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {photoVisibleSolidRects} from './photo-studio-depth.ts';

// Closed actual landmarks only. TeamZone labels, bot names and private
// document titles are deliberately not inputs to this public layer.
export type OfficeRegionId=keyof typeof OFFICE_REGION_COPY['zh-CN'];
type Region={id:OfficeRegionId;point:OfficePoint;alternates:readonly OfficePoint[]};
const cache=new WeakMap<PhotoOfficeFloorPlan,readonly Region[]>();
function beside(id:OfficeRegionId,[l,t,r,b]:LayoutRect):Region{
 const cx=(l+r)/2,cy=(t+b)/2;
 return {id,point:[cx,t-9],alternates:[[cx,b+9],[l-35,cy],[r+35,cy],[l+12,t-9],[r-12,t-9],[cx,t-24],[cx,b+22]]};
}
export function officeRegions(plan:PhotoOfficeFloorPlan):readonly Region[]{
 const prior=cache.get(plan);if(prior)return prior;
 const fixture=(id:OfficeFixtureId)=>beside(id,officeObjectGeometry(room[id],fixtureAt(plan.fixtures,id)).depth);
 const [px,py]=plan.placement.positions['photo-corner'];
 const photo:Region={id:'photo',point:[px+105,py+9],alternates:[[px+105,py-8],[px+105,py-22],[px+60,py+9],[px+152,py+9],[px+105,py+171]]};
 const out:Region[]=[
 photo,{id:'owner',point:[692,89],alternates:[[692,184],[765,90],[610,90],[692,195]]},
 {id:'entry',point:[1290,564],alternates:[[1280,551],[1230,610],[1290,580],[1230,636]]},
 {id:'automation',point:[156,99],alternates:[[156,113],[156,185],[234,108],[156,195]]},
 {id:'work',point:[350,184],alternates:[[350,193],[290,181],[415,181],[350,161]]},
 fixture('books'),fixture('yoga'),fixture('stretch'),fixture('cycle'),fixture('dumbbell'),
 beside('coffee',officeObjectGeometry(room['architecture.coffee'],room['architecture.coffee'].anchor).depth),
 fixture('sofa'),fixture('records'),fixture('arcade'),
 ];
 if(plan.treeAnchor)out.push(beside('tree',officeObjectGeometry(room['decor.tree'],plan.treeAnchor).depth));
 cache.set(plan,out);return out;
}
const maskCache=new WeakMap<PhotoOfficeFloorPlan,readonly LayoutRect[]>();
export function officeRegionSolids(plan:PhotoOfficeFloorPlan):readonly LayoutRect[]{
 const old=maskCache.get(plan);if(old)return old;
 // The LED's actual separated solids leave its top label slot transparent.
 // Fixed/movable furnishings' actual visual contact bounds are used here.
 const masks:LayoutRect[]=[
  ...plan.masks.filter(m=>m.length===4).map(([l,t,r,b])=>[l,t,r,b] as const),
  ...photoVisibleSolidRects(plan.placement.positions['photo-corner']),
  ...(['arcade','records','cycle','sofa','books','dumbbell','yoga','stretch'] as const).map(id=>officeObjectGeometry(room[id],fixtureAt(plan.fixtures,id)).depth),
  ...plan.floor,
  ...decorationBodies(plan),
 ];
 if(plan.treeAnchor)masks.push(officeObjectGeometry(room['decor.tree'],plan.treeAnchor).depth);
 maskCache.set(plan,masks);return masks;
}
type PlacementCache={plan:PhotoOfficeFloorPlan;key:string;staticRects:Rect[];widths:Map<OfficeRegionId,number>;positions:Map<OfficeRegionId,Rect>};
const placementCache=new WeakMap<CanvasRenderingContext2D,PlacementCache>();
const overlaps=([x,y,w,h]:Rect,[a,b,c,d]:Rect)=>x<a+c+1&&x+w>a-1&&y<b+d+1&&y+h>b-1;
export function officeRegionFont(scale:number){return Math.max(8,Math.min(19,Math.round(9*scale)));}
/** The last, lowest-priority office labels. Only a nearby free screen slot
 * may be painted; never sweep to a different region when a real caption,
 * actor, artwork or another label is in the way. */
export function paintOfficeRegionLabels(c:CanvasRenderingContext2D,plan:PhotoOfficeFloorPlan,vt:ViewportTransform,view:Rect,
 blocked:readonly Rect[],locale:UiLocale,pending?:OfficeRegionId):readonly Rect[]{
 if(!Number.isFinite(vt.scale)||vt.scale<=0)return [];
 const [vx,vy,vw,vh]=view,key=[locale,vt.originX,vt.originY,vt.scale,...view].join(':');
 let memo=placementCache.get(c);
 if(!memo||memo.plan!==plan||memo.key!==key){
   memo={plan,key,staticRects:officeRegionSolids(plan).map(([l,t,r,b])=>[vt.originX+l*vt.scale,vt.originY+t*vt.scale,(r-l)*vt.scale,(b-t)*vt.scale] as Rect),widths:new Map(),positions:new Map()};
   placementCache.set(c,memo);
 }
 const occupied=[...blocked,...memo.staticRects],boxes:Rect[]=[],f=officeRegionFont(vt.scale),h=Math.max(f+4,Math.round(13*vt.scale)),copy=OFFICE_REGION_COPY[locale];
 const free=(r:Rect)=>r[0]>=vx+2&&r[1]>=vy+2&&r[0]+r[2]<=vx+vw-2&&r[1]+r[3]<=vy+vh-2&&!occupied.some(o=>overlaps(o,r));
 c.save();c.font='600 '+f+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
 for(const item of officeRegions(plan)){
  const text=copy[item.id],width=memo.widths.get(item.id)??Math.max(Math.round(44*vt.scale),Math.ceil(c.measureText(text).width)+8);
  memo.widths.set(item.id,width);
  // 8–9 design-pixel copy at ordinary scales; at narrow viewport use a
  // legible screen-space minimum, but do not cover a protected actor.
  const step=Math.max(7,Math.round(9*vt.scale));
  const points=[item.point,...item.alternates];
  const prior=memo.positions.get(item.id);let box:Rect|undefined=prior&&free(prior)?prior:undefined;
  for(const [px,py] of box?[]:points){
   const x=vt.originX+px*vt.scale,y=vt.originY+py*vt.scale;
   for(const [dx,dy] of [[0,0],[0,-step],[0,step],[-step,0],[step,0],[-step*2,0],[step*2,0]]){
    const r:Rect=[Math.round(x+dx-width/2),Math.round(y+dy-h/2),width,h];
    if(!free(r))continue;
    box=r;break;
   }
   if(box)break;
  }
  if(!box)continue;
  memo.positions.set(item.id,box);occupied.push(box);boxes.push(box);const [x,y,w]=box;
  c.fillStyle='#302822e8';c.fillRect(x,y,w,h);
  c.strokeStyle='#9b8061';c.lineWidth=Math.max(.65,Math.min(1.2,vt.scale*.75));c.strokeRect(x+.5,y+.5,w-1,h-1);
  c.fillStyle=pending===item.id?'#ffe3ac':'#f5e9ce';c.fillText(text,x+w/2,y+h*.5);
 }
 c.restore();return boxes;
}
