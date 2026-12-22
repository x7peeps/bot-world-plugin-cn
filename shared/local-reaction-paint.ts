import type {OfficePoint} from './assets-catalog.ts';
import {LOCAL_REACTION_LINES,LOCAL_REACTION_MENU_COPY} from './i18n-local-reactions.ts';
import type {LocalReaction,LocalReactionKind} from './local-reaction-policy.ts';
import type {UiLocale} from '../src/types.ts';

const pixels:Readonly<Record<LocalReactionKind,readonly string[]>>={
 wave:['0010000','1010010','1010110','1010111','1111111','0111110','0011100'],
 heart:['0110110','1111111','1111111','0111110','0011100','0001000'],
 office:['0001000','0011100','0111110','1111111','0110110','0110110','0111110'],
 idea:['0011100','0111110','0111110','0011100','0011100','0000000','0001000'],
 music:['0011110','0010010','0010010','0010010','1110111','1100110'],
 thanks:['0001000','0011100','1111111','0111110','0011100','0110110','0100010'],
};
const tint:Readonly<Record<LocalReactionKind,string>>={
 wave:'#ffce7a',heart:'#ffa4b2',office:'#9fe3d4',idea:'#ffe58e',music:'#cdbcff',thanks:'#ffe0a8',
};
export function reactionPlacement(foot:OfficePoint,age:number,reduced:boolean):OfficePoint{
 // Above the owner when practical. Stay clear of the caption strip, title,
 // doorway and outside edges even if the avatar is near an office boundary.
 return [Math.max(150,Math.min(1226,foot[0])),
   Math.max(109,Math.min(598,foot[1]-112))-(reduced?0:Math.min(11,Math.max(0,age)/125))];
}
export function paintLocalReaction(ctx:CanvasRenderingContext2D,reaction:LocalReaction,foot:OfficePoint,
   locale:UiLocale,now:number,reduced:boolean):void{
 const age=Math.max(0,now-reaction.startsAt),remaining=reaction.endsAt-now;
 if(remaining<=0)return;
 const [x,y]=reactionPlacement(foot,age,reduced),text=LOCAL_REACTION_LINES[locale][reaction.kind],color=tint[reaction.kind];
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.textAlign='center';
 // Pixel motion belongs to the ornament, not the real actor, floor or task.
 ctx.globalAlpha*=reduced?1:Math.min(1,.23+age/180,remaining/650);
 ctx.font='600 14px ui-sans-serif, system-ui, sans-serif';
 const w=Math.min(281,Math.max(85,Math.ceil(ctx.measureText(text).width)+32));
 ctx.fillStyle='#273b34';ctx.fillRect(-w/2,13,w,24);
 ctx.fillStyle='#182b23';ctx.fillRect(-w/2+2,35,w-4,2);
 ctx.fillStyle=color;ctx.fillRect(-w/2+3,14,13,1);ctx.fillRect(w/2-16,34,13,1);
 ctx.fillStyle='#fcf9e9';ctx.fillText(text,0,30);
 ctx.save();
 const dir=reduced?0:Math.round(Math.sin(age/150)*2);
 ctx.translate(dir,-7);
 ctx.fillStyle='#273b34';ctx.fillRect(-13,-5,26,23);
 ctx.fillStyle=color;
 pixels[reaction.kind].forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(-7+i*2,j*2,2,2);}));
 if(!reduced){ctx.globalAlpha*=.8;ctx.fillRect(-26-dir,3,2,2);ctx.fillRect(23+dir,-1,2,2);}
 ctx.restore();
 if(reaction.scope==='preview'){
  ctx.font='500 10px ui-sans-serif, system-ui, sans-serif';
  const safeLabel=LOCAL_REACTION_MENU_COPY[locale].small;
  const pill=Math.ceil(ctx.measureText(safeLabel).width)+18;
  ctx.fillStyle='#3d4839';ctx.fillRect(-pill/2,43,pill,16);
  ctx.fillStyle='#ffe7ad';ctx.fillText(safeLabel,0,54);
 }
 ctx.restore();
}
