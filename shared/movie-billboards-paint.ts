import {MOVIE_BILLBOARDS_COPY} from './i18n-movie-billboards.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';
type Phase='day'|'sunset'|'night';

function polygon(ctx:CanvasRenderingContext2D,fill:string,points:readonly (readonly [number,number])[]){
  ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  ctx.closePath();ctx.fill();
}
function dot(ctx:CanvasRenderingContext2D,fill:string,x:number,y:number,r:number){
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}

function landscape(ctx:CanvasRenderingContext2D){
  ctx.fillStyle='#68698b';ctx.fillRect(-22,-61,44,42);
  ctx.fillStyle='#dab28e';ctx.fillRect(-22,-42,44,10);
  dot(ctx,'#f5d5a6',8,-49,7);
  polygon(ctx,'#37446a',[[-22,-35],[-12,-47],[0,-32],[9,-42],[22,-32],[22,-16],[-22,-16]]);
  polygon(ctx,'#253a54',[[-22,-30],[-5,-34],[4,-28],[12,-35],[22,-26],[22,-16],[-22,-16]]);
  polygon(ctx,'#426977',[[-15,-18],[-4,-24],[4,-27],[11,-28],[7,-23],[0,-19],[7,-16],[-19,-16]]);
  for(const [x,y] of [[-18,-56],[-9,-50],[15,-56],[19,-51]])dot(ctx,'#f8dcad',x,y,.75);
}

function orbit(ctx:CanvasRenderingContext2D){
  ctx.fillStyle='#322341';ctx.fillRect(-22,-61,44,46);
  dot(ctx,'#292944',-9,-36,12);
  dot(ctx,'#df885d',7,-39,9);
  ctx.strokeStyle='#fee1a5';ctx.lineWidth=1.1;ctx.beginPath();ctx.ellipse(6,-39,17,4.7,-.38,0,Math.PI*2);ctx.stroke();
  polygon(ctx,'#e5bc9e',[[-13,-49],[-2,-41],[-13,-40],[-17,-44]]);
  polygon(ctx,'#fff2c1',[[-17,-43],[-20,-42],[-16,-46]]);
  for(const [x,y] of [[-16,-56],[-7,-54],[16,-51],[19,-29],[-11,-25],[-3,-20],[8,-23],[17,-57]])dot(ctx,'#f3d697',x,y,.6);
  ctx.fillStyle='#62415e';ctx.fillRect(-22,-19,44,4);
}

/** Static Canvas art, no raster decoding, requests, media or animation. */
export function paintMovieBillboards(ctx:CanvasRenderingContext2D,points:readonly OfficePoint[],locale:UiLocale,phase:Phase){
  const copy=MOVIE_BILLBOARDS_COPY[locale],night=phase==='night';
  const area=(color:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  for(const [ix,position] of points.entries()){
    const words=ix===0?copy.owner:copy.cinema;
    ctx.save();ctx.translate(...position);
    ctx.fillStyle=night?'#170f2090':'#351f294c';ctx.beginPath();ctx.ellipse(0,1,24,3.6,0,0,Math.PI*2);ctx.fill();
    area('#704b3e',-6,-13,12,14);area('#866546',-15,-3,30,3);
    area(night?'#785941':'#a06d52',-27,-78,54,68);area('#e5ba81',-26,-77,52,2);
    area(night?'#35263c':'#4f3a50',-24,-74,48,62);
    ctx.save();ctx.beginPath();ctx.rect(-22,-62,44,46);ctx.clip();
    if(ix===0)landscape(ctx);else orbit(ctx);
    ctx.restore();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffedd8';ctx.font='700 7.2px system-ui,sans-serif';
    ctx.fillText(words.title,0,-68,46);
    ctx.fillStyle='#efe0c8';ctx.font='600 5.7px system-ui,sans-serif';
    ctx.fillText(words.caption,0,-13,47);ctx.restore();
  }
}
