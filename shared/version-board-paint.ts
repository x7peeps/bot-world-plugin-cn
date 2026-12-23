import {VERSION_BOARD_COPY} from './i18n-version-board.ts';
import type {VersionBoardDisplay} from './version-board.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';

type Phase='day'|'sunset'|'night';
/** One stationary prop; no frame timers, animation, layout mutations or interaction markers. */
export function paintVersionBoard(ctx:CanvasRenderingContext2D,point:OfficePoint,board:VersionBoardDisplay,phase:Phase,locale:UiLocale){
  const copy=VERSION_BOARD_COPY[locale],night=phase==='night';
  const area=(fill:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);};
  const line=(label:string,y:number,color:string,size:number,weight=600)=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.fillText(label,0,y,102);
  };
  ctx.save();ctx.translate(...point);
  ctx.fillStyle=night?'#15102094':'#30192645';
  ctx.beginPath();ctx.ellipse(0,1,39,4,0,0,Math.PI*2);ctx.fill();
  area('#594738',-29,-7,58,9); area('#907255',-33,-3,66,3);
  area(night?'#735844':'#9d6545',-12,-25,24,22);
  area(night?'#745941':'#a67b57',-56,-63,112,55);
  area(night?'#967755':'#cda171',-56,-63,112,2);
  area(night?'#231d2e':'#392c3b',-53,-60,106,49);
  area(night?'#43314c':'#55425a',-52,-59,104,18);
  area('#c09868',-52,-41,104,1);
  for(const x of [-49,47])area('#c7a67d',x,-57,2,2);
  ctx.textAlign='center';ctx.textBaseline='middle';
  line(copy.header,-55,'#ead2a8',5.8,700);
  line(copy.title,-47,'#fff6e5',8.5,800);
  line(copy.running.replace('{version}',board.runningVersion),-36,'#fff4d3',7.5,700);
  const receipt=board.publishedVersion;
  const catalog=receipt?(receipt===board.runningVersion?copy.confirmed:copy.last).replace('{version}',receipt):copy.unknown;
  line(catalog,-28,receipt?'#cfdbad':'#e4c49b',6.5);
  board.changes.forEach((change,i)=>line(copy.changes[change],-22+i*4.5,'#d9c7e0',5.3));
  ctx.restore();
}
