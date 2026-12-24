import type {OfficePoint} from './assets-catalog.ts';
import type {LayoutRect} from './office-layout.ts';
import {fixtureAt,fixtureDelta,fixtureMoved,shiftRect,type OfficeFixtureId,type OfficeFixturePlacements} from './office-fixture-placement.ts';

type Artwork = Readonly<{
  outline:readonly OfficePoint[];
  background:readonly {clip:readonly OfficePoint[];sample:LayoutRect}[];
}>;
const rect=([l,t,r,b]:LayoutRect):readonly OfficePoint[]=>[[l,t],[r,t],[r,b],[l,b]];
const area=(clip:readonly OfficePoint[],sample:LayoutRect)=>({clip,sample});
/** Authored extraction polygons in the bundled art, shared by day, dusk and
 * night. Repairs sample only the corresponding carpet/wood from that same
 * backdrop, use no file/network access, and are confined to vacated pixels.
 * The unchanged default map keeps its original pixels. */
const SOFA=[ [1042,662],[1046,643],[1058,638],[1070,637],[1088,635],[1151,634],[1170,636],
  [1182,641],[1194,657],[1198,668],[1199,686],[1197,701],[1190,716],[1054,716],[1044,705] ] as const;
const BOOKCASE=[ [654,204],[704,199],[724,214],[725,209],[757,204],[775,198],[783,199],[792,241],[813,234],
 [831,238],[840,246],[841,294],[835,329],[831,376],[822,390],[653,390],[650,378],[649,279],[654,250] ] as const;
const YOGA=[ [966,202],[1030,201],[1038,211],[1039,273],[1039,296],[1033,307],[977,309],[965,305],[960,291],[959,212] ] as const;
const STRETCH=[ [1061,202],[1127,202],[1136,210],[1140,286],[1137,303],[1128,309],[1068,308],[1058,302],[1056,218] ] as const;
const WEIGHT=[ [1171,129],[1181,124],[1200,123],[1224,123],[1234,130],[1236,177],[1231,189],[1167,189],[1164,176],[1165,145] ] as const;

const ART:Readonly<Partial<Record<OfficeFixtureId,Artwork>>>={
  sofa:{outline:SOFA,background:[
    area([[1039,660],[1044,634],[1172,632],[1190,634],[1200,648],[1039,648]],[1000,604,1042,646]),
    area([[1039,648],[1201,648],[1201,718],[1039,718]], [990,650,1037,719]),
  ]},
  books:{outline:BOOKCASE,background:[area(BOOKCASE,[608,199,652,257])]},
  yoga:{outline:YOGA,background:[area(YOGA,[1000,309,1049,340])]},
  stretch:{outline:STRETCH,background:[area(STRETCH,[1050,309,1099,340])]},
  dumbbell:{outline:WEIGHT,background:[area(WEIGHT,[1091,129,1141,186])]},
};
function contour(c:CanvasRenderingContext2D,poly:readonly OfficePoint[]){
  c.beginPath();for(let i=0;i<poly.length;i++)i?c.lineTo(...poly[i]):c.moveTo(...poly[i]);c.closePath();
}
function restore(c:CanvasRenderingContext2D,img:CanvasImageSource,poly:readonly OfficePoint[],sample:LayoutRect){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
  const [sx,sy,ex,ey]=sample,w=ex-sx,h=ey-sy;
  c.save();contour(c,poly);c.clip();
  for(let y=t;y<b;y+=h)for(let x=l;x<r;x+=w)c.drawImage(img,sx,sy,w,h,x,y,w,h);
  c.restore();
}
export function paintMovedFixtures(c:CanvasRenderingContext2D,img:CanvasImageSource,placement?:OfficeFixturePlacements,phase:'restore'|'draw'|'both'='both'){
  if(!placement)return;
  const active=Object.entries(ART).filter(([key])=>fixtureMoved(placement,key as OfficeFixtureId)) as [OfficeFixtureId,Artwork][];
  if(phase!=='draw')for(const [,art] of active){
    // Both the shape and repairs clip to the vacated silhouette.
    c.save();contour(c,art.outline);c.clip();
    for(const {clip,sample} of art.background)restore(c,img,clip,sample);
    c.restore();
  }
  if(phase!=='restore')for(const [id,art] of active){
    const offset=fixtureDelta(id,fixtureAt(placement,id));
    const xx=art.outline.map(p=>p[0]),yy=art.outline.map(p=>p[1]);
    const src:LayoutRect=[Math.min(...xx),Math.min(...yy),Math.max(...xx),Math.max(...yy)];
    const dst=shiftRect(src,offset),w=src[2]-src[0],h=src[3]-src[1];
    c.save();contour(c,art.outline.map(([x,y])=>[x+offset[0],y+offset[1]]));c.clip();
    c.drawImage(img,src[0],src[1],w,h,dst[0],dst[1],w,h);c.restore();
  }
}
