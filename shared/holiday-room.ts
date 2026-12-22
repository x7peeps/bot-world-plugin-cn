import type { ThemeId } from '../src/types.ts';
import type { ViewportTransform } from './camera.ts';
import { type HolidayTheme, paintHolidayIcon } from './holiday-art.ts';

type Point = readonly [number,number];
type Layout = {
  // Each span is anchored to two sections of the window frame or trim.
  strings: readonly (readonly [number,number,number,number])[];
  panes: readonly Point[];
  wreath: Point;
  objects: readonly Point[];
};
const glassOffice = {
  strings:[[12,232,156,157],[389,40,468,3],[1046,59,1210,144]],
  panes:[[36,267],[111,253],[460,90],[525,49],[593,30]],
  objects:[[1140,182],[1151,228]],
} as const;
const rooms:Record<ThemeId,Layout> = {
  startup_office:{
    strings:[[108,12,224,12],[265,11,423,11],[461,12,557,12],[601,9,711,9],
      [711,9,820,9],[932,10,1048,10],[1048,10,1171,10],[931,362,1083,362],[1083,362,1235,362]],
    panes:[[141,48],[191,69],[337,49],[390,69],[497,45],[642,47],[756,48],[959,47],
      [1024,73],[1086,47],[1138,74]],
    wreath:[879,56], objects:[[763,272],[1086,411],[1110,411]],
  },
  corporate_office:{...glassOffice,wreath:[346,125]},
  cyber_ops:{...glassOffice,wreath:[1002,110]},
  cozy_cafe:{
    strings:[[46,198,156,141],[156,141,284,70],[284,70,383,22],
      [997,13,1156,90],[1203,133,1360,211]],
    panes:[[459,181],[497,122],[879,130],[918,165],[1066,229],[1108,176]],
    wreath:[1151,205], objects:[[804,443],[1221,384]],
  },
};

function box(c:CanvasRenderingContext2D, color:string, x:number,y:number,w:number,h:number){
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}

// Each bulb has a small coloured rim and a warm core. Only the glints over
// this baked layer change with time, using the scene's existing clock.
function strand(c:CanvasRenderingContext2D,t:HolidayTheme,lights:Point[],
                x1:number,y1:number,x2:number,y2:number){
  const palette=[t.accent,t.primary,t.light,t.secondary];
  const height=Math.min(19, Math.round((x2-x1)/7));
  const at=(n:number)=>Math.round(y1+(y2-y1)*n+height*4*n*(1-n));
  for(let x=x1;x<x2;x+=2){
    const y=at((x-x1)/(x2-x1));
    box(c,t.dark,x,y,2,3);
    if(t.id==='christmas' && x%4<2){
      box(c,'#144438',x-1,y-1,5,5);
      box(c,'#379064',x,y-2,3,3);
    }
  }
  const count=Math.round((x2-x1)/19);
  for(let i=0;i<count;i++){
    const n=(i+.5)/count, x=Math.round(x1+n*(x2-x1)), y=at(n)+7;
    box(c,'#ffdd742b',x-7,y-7,14,15);
    box(c,'#ffe78542',x-5,y-5,10,11);
    box(c,t.dark,x-2,y-5,4,6);
    box(c,t.dark,x-4,y-2,8,6);
    box(c,palette[i%4],x-3,y-2,6,6);
    box(c,'#fff3bd',x-2,y-2,3,3);
    lights.push([x,y]);
  }
}

function snowflake(c:CanvasRenderingContext2D,x:number,y:number){
  // Cut-paper crystal, with a cool shadow to remain visible on sunlit glass.
  for(const d of [1,0]){
    const color=d?'#35728dc9':'#f3ffff';
    box(c,color,x-9,y-1+d,18,2);
    box(c,color,x-1,y-9+d,2,18);
    for(const sign of [-1,1]){
      box(c,color,x-3,y+6*sign-1+d,6,2);
      box(c,color,x+6*sign-1,y-3+d,2,6);
      for(let i=-6;i<=6;i+=2)box(c,color,x+i-1,y+sign*i-1+d,2,2);
    }
  }
}

function wreath(c:CanvasRenderingContext2D,t:HolidayTheme,x:number,y:number){
  const christmas=t.id==='christmas';
  const leaf=christmas?'#17654b':t.secondary;
  const rim=christmas?'#48925d':t.accent;
  box(c,t.dark,x-1,y-26,2,15);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12, u=x+Math.round(Math.cos(a)*14), v=y+Math.round(Math.sin(a)*14);
    box(c,t.dark,u-5,v-4,10,11);
    box(c,leaf,u-4,v-4,8,9);
    box(c,rim,u-3,v-3,4,3);
    if(i%3===1)box(c,t.accent,u,v,4,4);
  }
  // Folded ribbon and centre knot.
  for(const d of [-1,1]){
    box(c,t.dark,x+d*6-5,y-19,10,10);
    box(c,t.primary,x+d*6-4,y-18,8,8);
    box(c,t.light,x+d*7-2,y-17,4,2);
  }
  box(c,t.accent,x-3,y-16,6,5);
  paintHolidayIcon(c,t,x,y+1,16);
}

function pennant(c:CanvasRenderingContext2D,t:HolidayTheme,x:number,y:number){
  box(c,t.dark,x-11,y,22,12);
  box(c,t.primary,x-10,y,20,10);
  box(c,t.accent,x-10,y,20,2);
  box(c,t.secondary,x-8,y+2,2,8);
  box(c,t.secondary,x+6,y+2,2,8);
  box(c,t.light,x-3,y+5,6,2);
  box(c,t.light,x-1,y+3,2,2);
  box(c,t.light,x-1,y+7,2,2);
  box(c,t.accent,x-1,y+5,2,2);
  box(c,t.accent,x-6,y+10,12,2);
  box(c,t.accent,x-3,y+12,6,2);
}

function buildRoom(c:CanvasRenderingContext2D,room:ThemeId,t:HolidayTheme):Point[]{
  const art=rooms[room],lights:Point[]=[];
  for(const span of art.strings)strand(c,t,lights,...span);
  for(const [x,y] of art.panes){
    if(t.id==='christmas')snowflake(c,x,y);
    else paintHolidayIcon(c,t,x,y,18);
  }
  wreath(c,t,...art.wreath);
  for(const [x,y] of art.objects){
    box(c,'#22142655',x-12,y-2,24,4);
    paintHolidayIcon(c,t,x,y-11,22);
  }
  if(room==='startup_office'){
    // Centre seams between pairs of workstations. No desktop, keepsake,
    // monitor, keyboard or chair shares these front apron pixels.
    for(const y of [280,364,452,538,628]){
      pennant(c,t,230,y);
      pennant(c,t,473,y);
    }
  }
  return lights;
}

type Layer = {room:ThemeId;theme:HolidayTheme;surface:HTMLCanvasElement;lights:Point[]};
// Keep at most one transparent layer per live viewport, even while previewing
// the whole calendar. Zoom, pan, locale and time changes reuse its pixels.
const cache = new WeakMap<CanvasRenderingContext2D,Layer>();
function layerFor(c:CanvasRenderingContext2D,room:ThemeId,theme:HolidayTheme){
  const old=cache.get(c);
  if(old && old.room===room && old.theme===theme)return old;
  const surface=c.canvas?.ownerDocument?.createElement('canvas');
  if(!surface)return;
  surface.width=1376;
  surface.height=room==='startup_office'?644:room==='cozy_cafe'?450:300;
  const painter=surface.getContext('2d');
  if(!painter)return;
  const layer={surface,room,theme,lights:buildRoom(painter,room,theme)};
  cache.set(c,layer);
  return layer;
}

/** Always below actors, speech, monitors and controls. Pass zero to freeze. */
export function paintHolidayRoom(c:CanvasRenderingContext2D,view:ViewportTransform,
  room:ThemeId,theme:HolidayTheme,elapsedSecs:number):void{
  if(view.scale<=0)return;
  const layer=layerFor(c,room,theme);
  c.save();
  c.translate(view.originX,view.originY);
  c.scale(view.scale,view.scale);
  c.imageSmoothingEnabled=false;
  if(layer)c.drawImage(layer.surface,0,0);
  const lights=layer?.lights??buildRoom(c,room,theme);
  if(elapsedSecs>0){
    const tick=Math.floor(elapsedSecs*4);
    const alpha=c.globalAlpha;
    for(let i=0;i<lights.length;i++){
      const phase=(tick+i*7)%16;
      if(phase>6)continue;
      const [x,y]=lights[i];
      c.globalAlpha=alpha*(4-Math.abs(phase-3))*.15;
      box(c,'#fff6c8',x-5,y,10,2);
      box(c,'#fff6c8',x-1,y-4,2,10);
    }
  }
  c.restore();
}
