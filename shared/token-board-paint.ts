import {TOKEN_BOARD_COPY} from './i18n-token-board.ts';
import {compactTokens,tokenUsd,USAGE_STALE_MS,freshUsageRank,safeUsageRankNumber,type TokenBoardDisplay} from './token-board.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

type Phase='day'|'sunset'|'night';
const area=(c:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
const ellipse=(c:CanvasRenderingContext2D,color:string,x:number,y:number,rx:number,ry:number)=>{
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
};
const four=(c:CanvasRenderingContext2D,color:string,points:readonly (readonly[number,number])[])=>{
 c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();
};
function usageTime(time:number,locale:UiLocale,timeZone?:string){
  return new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone}).format(time);
}
const formatCache=new Map<UiLocale,{asOf:number;label:string;zone?:string}>();
function timeLabel(time:number,l:UiLocale,zone?:string){
 const hit=formatCache.get(l);
 if(hit?.asOf===time&&hit.zone===zone)return hit.label;
 const label=usageTime(time,l,zone);formatCache.set(l,{asOf:time,label,zone});return label;
}
const titleFont='700 6.6px system-ui,sans-serif',rankFont='700 5.2px ui-monospace,monospace';
export function paintBoardTitle(c:CanvasRenderingContext2D,title:string,rank:number|undefined,privateControls:boolean,stale:boolean){
 const titleColor=stale?'#ddd3ad':'#e2f4bf';
 c.textAlign='center';c.textBaseline='middle';c.font=titleFont;c.fillStyle=titleColor;
 if(!safeUsageRankNumber(rank)){c.fillText(title,0,-46);return;}
 const left=-35,right=privateControls?26:35,gap=2.5,label='#'+String(rank);
 const titleW=c.measureText(title).width;
 c.font=rankFont;
 const rankW=Math.min(27,c.measureText(label).width),fit=Math.min(titleW,right-left-gap-rankW);
 const x=(left+right-fit-gap-rankW)*.5;
 c.textAlign='left';c.font=titleFont;c.fillText(title,x,-46,fit);
 c.font=rankFont;c.fillStyle='#f3d895';c.fillText(label,x+fit+gap,-46,rankW);c.textAlign='center';
}
/** In-scene, readable at 1x, without the bright billboard halo of a monitor. */
export function paintTokenBoard(c:CanvasRenderingContext2D,b:TokenBoardDisplay,phase:Phase,locale:UiLocale,
    ts:number,elapsed:number,reduced:boolean,privateControls:boolean,ghost?:'valid'|'invalid'){
 const [x,y]=b.point,words=TOKEN_BOARD_COPY[locale],night=phase==='night',stats=b.readout,
   stale=!!stats&&(ts-stats.asOf>=USAGE_STALE_MS||stats.through!==undefined&&stats.through!==stats.date);
 c.save();c.translate(x,y);if(ghost)c.globalAlpha*=.7;
 ellipse(c,night?'#170e148a':'#3020166a',1,1,34,5);
 four(c,'#6f4433',[[-31,-3],[-26,-7],[27,-7],[33,-3],[28,2],[-28,2]]);
 area(c,'#af794b',-28,-4,55,1);
 area(c,'#583626',-20,-14,5,11);area(c,'#80582c',14,-14,5,11);
 four(c,night?'#6e4f37':'#a87143',[[-44,-56],[38,-56],[44,-52],[44,-17],[39,-12],[-44,-12]]);
 four(c,night?'#815b3a':'#bc8a56',[[-44,-55],[38,-55],[43,-51],[-40,-51]]);
 area(c,'#b18251',-43,-52,1,35);
 area(c,ghost==='invalid'?'#41242a':'#182923',-40,-51,79,35);
 area(c,night?'#1b382c':'#284535',-39,-50,77,7);
 for(const d of [-36,35]){
  area(c,night?'#93804a':'#be955f',d,-50,2,2);
  area(c,night?'#8f784b':'#c29160',d,-19,2,2);
 }
 c.beginPath();
 for(let py=-40;py<-16;py+=2){
  for(let px=-39;px<39;px+=2)c.rect(px,py,.65,.65);
 }
 c.fillStyle=night?'#8fb18516':'#8c9e7f13';c.fill();
 if(!reduced&&stats&&!stale){
  const scan=Math.floor(elapsed*5)%22;
  area(c,night?'#b3d69e19':'#d0e3ac13',-33,-40+scan,65,1);
 }
 const rank=stats&&ts-stats.asOf<USAGE_STALE_MS?(b.rank??freshUsageRank(stats.rank,stats.rankPeriod,stats.rankAsOf,stats.rankFetchedAt,stats.rankStale,ts)?.rank):undefined;
 paintBoardTitle(c,words.title,rank,privateControls,stale);
 c.font='600 7.35px system-ui,sans-serif';
 if(stats){
  c.textAlign='left';c.fillStyle=stale?'#bab8a6':'#bad1ab';
  c.fillText(words.today,-34,-36);c.fillText(words.total,-34,-26);
  c.font='700 8.45px ui-monospace,monospace';c.textAlign='right';c.fillStyle=stale?'#d4d0b9':'#e6f6ba';
  c.fillText(compactTokens(stats.today,locale),32,-36);
  c.fillText(compactTokens(stats.total,locale),32,-26);
  if(stats.costUsd!==undefined){
   c.font='600 5.7px system-ui,sans-serif';
   c.textAlign='right';c.fillStyle=stale?'#bbb7a2':'#d9eac5';
   c.fillText(tokenUsd(stats.costUsd,locale),33,-19);
  }
 }else{
  c.fillStyle='#c8d7c4';c.fillText(words.empty,0,-30);
 }
 // A small printed source label is visible even while disconnected; the timestamp is informational.
 c.font='600 5.55px system-ui,sans-serif';c.textAlign='center';c.fillStyle=night?'#ffd7a3':'#ffebd2';
 c.fillText('TokenTracker'+(stats?' · '+(stale?words.stale:timeLabel(stats.asOf,locale,stats.timezone)):''),-1,-9);
 if(privateControls){
  // Brass grip and curved reset marker live only on the operator surface.
  for(let j=0;j<3;j++)area(c,'#d1aa74',-36+j*3,-54,1.6,2);
  c.strokeStyle='#dbbd7c';c.lineWidth=1;c.beginPath();c.arc(35,-48.4,2.7,-.85,3.8);c.stroke();
  four(c,'#d8bd7c',[[37.9,-47.9],[37,-51.7],[39.5,-50.6]]);
 }
 if(ghost){
  c.setLineDash([3,2]);c.strokeStyle=ghost==='valid'?'#dcf69a':'#ff927f';
  c.lineWidth=1.5;c.strokeRect(-44,-56,87,56);
 }
 c.restore();
}
export function tokenBoardPart([x,y]:OfficePoint,[px,py]:OfficePoint){
 const dx=px-x,dy=py-y;
 if(dx>24&&dx<=50&&dy>=-60&&dy<=-38)return 'reset';
 return dx>=-48&&dx<=48&&dy>=-61&&dy<=5?'grab':null;
}
