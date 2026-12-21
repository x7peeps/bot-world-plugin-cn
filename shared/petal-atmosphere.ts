import type { AtmospherePhase, WeatherKind } from '../src/types.ts';
import {studioFilmInk,type StudioScreenPlayback} from './studio-screens.ts';
import type { ViewportTransform } from './camera.ts';

const ROOT = '../assets/themes/startup_office/';
export const PETAL_GLASS_PATH = ROOT+'weather-glass.png';
export const PETAL_GLASS_W = 1376, PETAL_GLASS_H = 588;
export const PETAL_WEATHER_MS = 85;

export function petalBackground(phase:AtmospherePhase):string {
  return ROOT+(phase==='night'?'bg-night.jpg':phase==='sunset'?'bg-sunset.jpg':'bg.jpg');
}

const ARCHES = [
  [104,15,122,74],[267,11,156,76],[460,15,95,74],[602,11,232,80],
  [929,11,121,93],[1052,13,119,91],[1253,44,26,128],
  [1293,112,26,137],[1323,173,42,165],[1321,402,46,171],
] as const;
// Exposed front sills only: the intervals skip foreground leaves and ornaments.
const SILLS = [[105,227,89],[331,422,87],[460,508,89],[602,739,88],[930,1049,102],[1054,1167,102]] as const;
const FOUNTAINS = [
  [165,256,104,64],[515,268,103,66],[170,488,111,71],[529,585,100,68],
  [738,267,91,68],[689,150,118,74],[1094,415,186,68],[1124,681,135,64],
  [1028,260,132,89],[1280,465,101,96],[1288,630,90,55],
] as const;

type RGB=readonly [number,number,number];
type GlassTreatment={opacity:readonly [number,number];palette:readonly [RGB,RGB]};
export function petalGlassTreatment(kind:Exclude<WeatherKind,'clear'>,phase:AtmospherePhase):GlassTreatment{
  const night=phase==='night', dusk=phase==='sunset';
  if(kind==='rain')return night
    ?{opacity:[.16,.19],palette:[[34,71,123],[72,127,175]]}
    :{opacity:dusk?[.26,.22]:[.32,.23],palette:[[42,80,124],[157,192,209]]};
  if(kind==='snow')return night
    ?{opacity:[.20,.22],palette:[[70,113,173],[161,195,223]]}
    :{opacity:dusk?[.37,.32]:[.43,.36],palette:[[119,153,190],[223,239,245]]};
  return night
    ?{opacity:[.06,.08],palette:[[54,91,154],[125,169,233]]}
    :{opacity:dusk?[.24,.16]:[.31,.15],palette:[[52,78,148],[139,146,196]]};
}

function seeds(n:number,count:number):number[]{
  const out=[];
  for(let i=0;i<count;i++) {
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    out.push(n/4294967296);
  }
  return out;
}
const WEATHER_SEEDS = ARCHES.map((_,i)=>seeds(1215+i*139,65));
const modulo = (n:number,m:number) => ((n%m)+m)%m;

export function showsPetalWindows(view:ViewportTransform,width:number,height:number):boolean {
  return view.scale>0 && ARCHES.some(([x,y,w,h])=>{
    const left=view.originX+x*view.scale,top=view.originY+y*view.scale;
    return left<width && top<height && left+w*view.scale>0 && top+h*view.scale>0;
  });
}

export function petalWeatherFrame(kind:WeatherKind,elapsed:number,reduced:boolean):number {
  return kind==='clear' || reduced ? 0 : Math.floor(Math.max(0,elapsed)*1000/PETAL_WEATHER_MS);
}

/** Canvas paint only covers glass through the registered alpha clip. No route, actor or UI lives on this layer. */
export class PetalWindowWeather {
  private layer:HTMLCanvasElement|null=null;
  private cachedKey='';
  private mask:CanvasImageSource | null = null;

  dispose():void {
    this.layer=null;
    this.mask=null;
    this.cachedKey='';
  }

  paint(ctx:CanvasRenderingContext2D, mask:CanvasImageSource, kind:WeatherKind,
    phase:AtmospherePhase, elapsed:number, reduceMotion:boolean, view:ViewportTransform):boolean {
    if(kind==='clear'||typeof document==='undefined'||typeof document.createElement!=='function') return false;
    if(!this.layer) {
      this.layer=document.createElement('canvas');
      this.layer.width=PETAL_GLASS_W;
      this.layer.height=PETAL_GLASS_H;
    }
    const frame=petalWeatherFrame(kind,elapsed,reduceMotion);
    const key=`${kind}|${phase}|${frame}`;
    if(key!==this.cachedKey||mask!==this.mask){
      const c=this.layer.getContext('2d');
      if(!c) return false;
      this.cachedKey=key;this.mask=mask;
      c.save();
      c.clearRect(0,0,PETAL_GLASS_W,PETAL_GLASS_H);
      this.renderGlass(c,kind,phase,frame*PETAL_WEATHER_MS/1000);
      c.globalCompositeOperation='destination-in';
      c.drawImage(mask,0,0,PETAL_GLASS_W,PETAL_GLASS_H);
      c.restore();
    }
    ctx.save();
    ctx.translate(view.originX,view.originY);
    ctx.scale(view.scale,view.scale);
    ctx.drawImage(this.layer,0,0);
    this.paintSills(ctx,kind,phase,frame*PETAL_WEATHER_MS/1000);
    ctx.restore();
    return true;
  }

  private renderGlass(c:CanvasRenderingContext2D,kind:Exclude<WeatherKind,'clear'>,phase:AtmospherePhase,time:number):void {
    const night=phase==='night',glass=petalGlassTreatment(kind,phase);
    const colors=([0,1] as const).map(i=>`rgba(${glass.palette[i].join(',')},${glass.opacity[i]})`);
    for (const [i,[x,y,w,h]] of ARCHES.entries()) {
      const fade=c.createLinearGradient(x,y,x,y+h);
      fade.addColorStop(0,colors[0]);fade.addColorStop(1,colors[1]);
      c.fillStyle=fade;c.fillRect(x,y,w,h);
      const rand=WEATHER_SEEDS[i];
      if (kind==='rain') {
        for(let j=0;j<(i<6?15:9);j++) {
          const r=rand[j*4],u=rand[j*4+1],v=rand[j*4+2],z=rand[j*4+3];
          const yy=modulo(u*(h+14)+time*(50+r*44),h+14)-7;
          const xx=modulo(r*w-time*(3+z*4),w);
          const len=3+7*v;
          c.strokeStyle=`rgba(219,239,253,${.32+u*.28+(night?.12:0)})`;
          c.lineWidth=z>.7?1.28:.74;
          c.beginPath();c.moveTo(x+xx+1.7,y+yy-len);c.quadraticCurveTo(x+xx+.7,y+yy-3,x+xx,y+yy);c.stroke();
          if(z>.60) {c.fillStyle='rgba(213,238,255,.52)';c.fillRect(x+xx-.4,y+yy,1.28,1.8);}
        }
      } else if (kind==='snow') {
        for(let j=0;j<(i<6?13:8);j++) {
          const r=rand[j*4],u=rand[j*4+1],v=rand[j*4+2],z=rand[j*4+3];
          const xx=x+modulo(r*w+Math.sin(time*.85+z*6)*4+time*(1+v*2),w);
          const yy=y+modulo(u*h+time*(7+v*13),h);
          const radius=.75+v*1.55;
          c.fillStyle=`rgba(238,248,255,${.56+z*.31})`;
          c.beginPath();c.arc(xx,yy,radius,0,Math.PI*2);c.fill();
          if(j%7===0){
            c.strokeStyle='rgba(228,244,255,.48)';c.lineWidth=.6;
            c.beginPath();c.moveTo(xx-2.6,yy);c.lineTo(xx+2.6,yy);c.moveTo(xx,yy-2.6);c.lineTo(xx,yy+2.6);c.stroke();
          }
        }
      } else {
        for(let j=0;j<(i<6?9:5);j++){
          const r=rand[j*4],u=rand[j*4+1],v=rand[j*4+2],z=rand[j*4+3];
          const xx=x+2+r*(w-4), yy=y+8+u*(h-20);
          const pulse=.60+.28*Math.cos(time*(1+z*.6)+v*6);
          c.fillStyle=`rgba(${j%3===0?'255,227,176':'214,233,255'},${pulse})`;
          const radius=.65+v*.9;c.beginPath();c.arc(xx,yy,radius,0,Math.PI*2);c.fill();
          if(j===2 || (j===5&&i<6)){
            const k=2.6+v*2.3;
            c.strokeStyle=`rgba(206,230,255,${pulse*.58})`;c.lineWidth=.68;
            c.beginPath();c.moveTo(xx-k,yy);c.lineTo(xx+k,yy);
            c.moveTo(xx,yy-k);c.lineTo(xx,yy+k);c.stroke();
          }
        }
      }
    }
  }

  private paintSills(c:CanvasRenderingContext2D,kind:WeatherKind,phase:AtmospherePhase,t:number):void {
    if(kind==='starlight') return;
    for (const [i,[x,x2,y]] of SILLS.entries()) {
      c.save();
      if(kind==='snow'){
        c.fillStyle=phase==='night'?'rgba(175,207,229,.88)':'rgba(232,245,251,.91)';
        c.strokeStyle='rgba(81,129,177,.31)';c.lineWidth=.8;
        c.beginPath();c.moveTo(x,y);
        for(let j=x;j<x2;j+=8){
          const end=Math.min(j+8,x2);
          c.quadraticCurveTo((j+end)/2,y-(j%3+2.8),end,y-.65);
        }
        c.lineTo(x2-1,y+2.1);c.quadraticCurveTo((x+x2)/2,y+3.5,x+1,y+2.1);
        c.closePath();c.fill();c.stroke();
      } else {
        const gradient=c.createLinearGradient(x,y,x2,y);
        gradient.addColorStop(0,'rgba(206,221,225,0)');gradient.addColorStop(.48,'rgba(177,230,248,.44)');gradient.addColorStop(1,'rgba(206,221,225,0)');
        c.strokeStyle=gradient;c.lineWidth=1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y);c.stroke();
        const pin=x+(x2-x)*(.14+.64*modulo(t*.16+i*.21,1));
        c.fillStyle='rgba(209,236,243,.48)';c.fillRect(pin,y-.4,7,1.3);
      }
      c.restore();
    }
  }
}

export function petalLocalWarmth(x:number,y:number):number {
  let value=0;
  for (const [cx,cy,rx,ry] of FOUNTAINS) {
    const k=((x-cx)/rx)**2+((y-cy)/ry)**2;
    if(k<1) value=Math.max(value,(1-k)**2);
  }
  return value;
}

const glowRgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',');
const TINT=Object.fromEntries((['code','research','writing','media','design','ops','general','dashboard','game','lock'] as const)
  .map(film=>[film,glowRgb(studioFilmInk(film)[1])]));
export function petalScreenSpillStrength(p:StudioScreenPlayback):number {
  return (p.film==='lock' ? p.frame>=7 && p.frame<=9 ? .012 : .11 : p.film==='game' ? .24 : .19) * p.opacity;
}
export function paintPetalScreenSpill(ctx:CanvasRenderingContext2D,frames:readonly StudioScreenPlayback[],
  view:ViewportTransform,filter?:ReadonlySet<string>|null):void {
  if(view.scale<.3) return;
  ctx.save();
  for(const p of frames){
    if(filter&&p.seat!==null&&!filter.has(p.seat)) continue;
    const [x,y,w,h]=p.screen;
    const vx=view.originX+(x+w/2)*view.scale,vy=view.originY+(y+h+4)*view.scale;
    const spread=Math.max(12,w*.75)*view.scale;
    const strength=petalScreenSpillStrength(p);
    const g=ctx.createRadialGradient(vx,vy,0,vx,vy,spread);
    g.addColorStop(0,`rgba(${TINT[p.film]},${strength})`);
    g.addColorStop(.62,`rgba(${TINT[p.film]},${strength*.43})`);
    g.addColorStop(1,`rgba(${TINT[p.film]},0)`);
    ctx.fillStyle=g;
    ctx.beginPath();ctx.ellipse(vx,vy,spread,spread*.60,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
