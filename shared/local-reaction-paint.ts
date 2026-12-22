import type {OfficePoint} from './assets-catalog.ts';
import {LOCAL_REACTION_LINES,LOCAL_REACTION_MENU_COPY,PREVIEW_LOCAL_ANSWER} from './i18n-local-reactions.ts';
import type {OperatorReaction} from './local-reaction-policy.ts';
import type {UiLocale} from '../src/types.ts';

const pixels:Readonly<Record<OperatorReaction['kind'],readonly string[]>>={
 wave:['0010000','1010010','1010110','1010111','1111111','0111110','0011100'],
 heart:['0110110','1111111','1111111','0111110','0011100','0001000'],
 office:['0001000','0011100','0111110','1111111','0110110','0110110','0111110'],
 idea:['0011100','0111110','0111110','0011100','0011100','0000000','0001000'],
 music:['0011110','0010010','0010010','0010010','1110111','1100110'],
 thanks:['0001000','0011100','1111111','0111110','0011100','0110110','0100010'],
 like:['0110110','1111111','1111111','0111110','0011100','0001000'],
 gift:['0100010','0010100','1111111','1111111','0111110','0111110','0111110'],
 answer:['0111110','1111111','1010101','1111111','1111111','0111110','0001000'],
};
const tint:Readonly<Record<OperatorReaction['kind'],string>>={
 wave:'#ffce7a',heart:'#ffa4b2',office:'#9fe3d4',idea:'#ffe58e',music:'#cdbcff',thanks:'#ffe0a8',like:'#ff92ad',gift:'#ffc685',answer:'#a9e3dc',
};
export function reactionPlacement(foot:OfficePoint,age:number,reduced:boolean):OfficePoint{
 // Above the owner when practical. Stay clear of the caption strip, title,
 // doorway and outside edges even if the avatar is near an office boundary.
 return [Math.max(172,Math.min(1204,foot[0])),
   Math.max(109,Math.min(598,foot[1]-112))-(reduced?0:Math.min(11,Math.max(0,age)/125))];
}
export function roomReactionLines(text:string,measure:(line:string)=>number):string[]{
 const words:string[]=[];let line='';
 for(const part of text.match(/\S+|\s+/gu)??[]){
  if(measure(line+part)<=266){line+=part;continue;}
  if(line.trim()){words.push(line.trim());line='';}
  for(const char of part.trim()){
   if(line&&measure(line+char)>266){words.push(line);line='';}
   line+=char;
  }
 }
 if(line.trim())words.push(line.trim());
 return words;
}
export function paintLocalReaction(ctx:CanvasRenderingContext2D,reaction:OperatorReaction,foot:OfficePoint,
   locale:UiLocale,now:number,reduced:boolean,secondary=false):void{
 const age=Math.max(0,now-reaction.startsAt),remaining=reaction.endsAt-now;
 if(remaining<=0)return;
 const [x,anchorY]=reactionPlacement(foot,age,reduced),color=tint[reaction.kind];
 // A reviewed answer and a fixed gift can momentarily overlap in time. Keep
 // both visually anchored to the same anonymous owner, with a separate lane.
 const y=!secondary?anchorY:anchorY+(anchorY>=208?-88:88);
 const text=reaction.kind==='answer'?(reaction.scope==='preview'?PREVIEW_LOCAL_ANSWER[locale]:reaction.answer):LOCAL_REACTION_LINES[locale][reaction.kind];
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.textAlign='center';
 // Pixel motion belongs to the ornament, not the real actor, floor or task.
 ctx.globalAlpha*=reduced?1:Math.min(1,.23+age/180,remaining/650);
 ctx.font='600 14px ui-sans-serif, system-ui, sans-serif';
 const lines=roomReactionLines(text,line=>ctx.measureText(line).width);
 const w=Math.min(298,Math.max(85,Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width)))+32));
 const h=24+17*(lines.length-1);
 ctx.fillStyle='#273b34';ctx.fillRect(-w/2,13,w,h);
 ctx.fillStyle='#182b23';ctx.fillRect(-w/2+2,11+h,w-4,2);
 ctx.fillStyle=color;ctx.fillRect(-w/2+3,14,13,1);ctx.fillRect(w/2-16,10+h,13,1);
 ctx.fillStyle='#fcf9e9';lines.forEach((line,j)=>ctx.fillText(line,0,30+17*j));
 ctx.save();
 const dir=reduced?0:Math.round(Math.sin(age/150)*2);
 ctx.translate(dir,-7);
 ctx.fillStyle='#273b34';ctx.fillRect(-13,-5,26,23);
 ctx.fillStyle=color;
 pixels[reaction.kind].forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(-7+i*2,j*2,2,2);}));
 if(!reduced){
  ctx.globalAlpha*=.8;ctx.fillRect(-26-dir,3,2,2);ctx.fillRect(23+dir,-1,2,2);
  if(reaction.kind==='like'||reaction.kind==='gift'){
   const spark=Math.floor(age/120)%9;
   for(let i=0;i<3;i++){const d=i%2?-1:1;ctx.fillRect(d*(17+i*7+spark*.55),-8-i*5-spark,2,2);}
  }
 }
 ctx.restore();
 if(reaction.scope==='preview'){
  ctx.font='500 10px ui-sans-serif, system-ui, sans-serif';
  const safeLabel=LOCAL_REACTION_MENU_COPY[locale].small;
  const pill=Math.ceil(ctx.measureText(safeLabel).width)+18;
  ctx.fillStyle='#3d4839';ctx.fillRect(-pill/2,h+19,pill,16);
  ctx.fillStyle='#ffe7ad';ctx.fillText(safeLabel,0,h+30);
 }
 ctx.restore();
}
