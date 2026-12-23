import {decodeMoviePosterPixels,MOVIE_POSTER_H,MOVIE_POSTER_W,MOVIE_POSTER_VIEW_H,MOVIE_POSTER_VIEW_W,readMoviePosterDisplay,type MoviePosterDisplay,type MoviePosterSlot} from './movie-poster-store.ts';
import {MOVIE_BILLBOARDS_COPY} from './i18n-movie-billboards.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';
type Phase='day'|'sunset'|'night';

function waitingArt(ctx:CanvasRenderingContext2D){
  ctx.fillStyle='#322b40';ctx.fillRect(-22,-64,44,50);
  ctx.strokeStyle='#94879b';ctx.lineWidth=1;
  ctx.strokeRect(-14,-57,28,34);
  ctx.strokeRect(-10,-53,20,26);
  ctx.beginPath();ctx.moveTo(-9,-32);ctx.lineTo(-2,-39);ctx.lineTo(4,-35);ctx.lineTo(9,-41);ctx.stroke();
}
// Only the approved fixed-size pixel record is rendered. Cache no more than four tiny surfaces.
const posterCache=new Map<string,HTMLCanvasElement>();
function posterSurface(pixels:string):HTMLCanvasElement|null{
  const old=posterCache.get(pixels);if(old)return old;
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=MOVIE_POSTER_W;c.height=MOVIE_POSTER_H;
  const brush=c.getContext('2d');if(!brush)return null;
  const colors=decodeMoviePosterPixels(pixels);
  for(let i=0,p=0;i<colors.length;i+=4,p++){
    brush.fillStyle='rgb('+colors[i]+','+colors[i+1]+','+colors[i+2]+')';
    brush.fillRect(p%MOVIE_POSTER_W,Math.floor(p/MOVIE_POSTER_W),1,1);
  }
  if(posterCache.size>=4){const first=posterCache.keys().next().value;if(first!==undefined)posterCache.delete(first);}
  posterCache.set(pixels,c);return c;
}
/** Static Canvas art or approved local pixel art; no external image URLs, requests or animation. */
export function paintMovieBillboards(ctx:CanvasRenderingContext2D,points:readonly OfficePoint[],locale:UiLocale,phase:Phase,posters?:MoviePosterDisplay|null){
  const copy=MOVIE_BILLBOARDS_COPY[locale],night=phase==='night',display=readMoviePosterDisplay(posters);
  const area=(color:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  for(const [ix,position] of points.entries()){
    const slot:MoviePosterSlot=ix===0?'owner':'cinema';
    const words=copy[slot],poster=display?.[slot];if(poster===false)continue;
    ctx.save();ctx.translate(...position);
    ctx.fillStyle=night?'#170f2090':'#351f294c';ctx.beginPath();ctx.ellipse(0,1,24,3.6,0,0,Math.PI*2);ctx.fill();
    area('#704b3e',-6,-13,12,14);area('#866546',-15,-3,30,3);
    area(night?'#785941':'#a06d52',-27,-78,54,68);area('#e5ba81',-26,-77,52,2);
    area(night?'#35263c':'#4f3a50',-24,-74,48,62);
    ctx.save();ctx.beginPath();ctx.rect(-22,-64,MOVIE_POSTER_VIEW_W,MOVIE_POSTER_VIEW_H);ctx.clip();
    const image=poster?posterSurface(poster.pixels):null;
    if(image){ctx.imageSmoothingEnabled=true;ctx.drawImage(image,-22,-64,MOVIE_POSTER_VIEW_W,MOVIE_POSTER_VIEW_H);}
    else waitingArt(ctx);
    ctx.restore();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffedd8';ctx.font='700 7.2px system-ui,sans-serif';
    ctx.fillText(poster?poster.title:words.title,0,-70,46);
    ctx.fillStyle='#efe0c8';ctx.font='600 5.7px system-ui,sans-serif';
    ctx.fillText(image?copy.localPoster:words.caption,0,-11,47);ctx.restore();
  }
}
