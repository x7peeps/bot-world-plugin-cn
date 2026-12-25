import type {OfficePoint} from './assets-catalog.ts';
import {LOCAL_REACTION_LINES,LOCAL_REACTION_MENU_COPY,OWNER_GESTURE_COPY,PREVIEW_LOCAL_ANSWER} from './i18n-local-reactions.ts';
import {OWNER_VOICE_COPY} from './i18n-owner-voice.ts';
import type {OperatorReaction,OwnerReactionPulse} from './local-reaction-policy.ts';
import type {UiLocale} from '../src/types.ts';

const pixels:Readonly<Record<OperatorReaction['kind'],readonly string[]>>={
 wave:['0010000','1010010','1010110','1010111','1111111','0111110','0011100'],
 enter:['0010000','1010010','1010110','1010111','1111111','0111110','0011100'],
 heart:['0110110','1111111','1111111','0111110','0011100','0001000'],
 office:['0001000','0011100','0111110','1111111','0110110','0110110','0111110'],
 idea:['0011100','0111110','0111110','0011100','0011100','0000000','0001000'],
 music:['0011110','0010010','0010010','0010010','1110111','1100110'],
 thanks:['0001000','0011100','1111111','0111110','0011100','0110110','0100010'],
 like:['0110110','1111111','1111111','0111110','0011100','0001000'],
 gift:['0100010','0010100','1111111','1111111','0111110','0111110','0111110'],
 answer:['0111110','1111111','1010101','1111111','1111111','0111110','0001000'],
 nod:['0111110','1111111','1101011','1111111','0011100','0001000'],
 question:['0111110','1111111','1010101','1111111','1111111','0111110','0001000'],
 namedWave:['0010000','1010010','1010110','1010111','1111111','0111110','0011100'],
 likeBurst:['0110110','1111111','1111111','0111110','0011100','0001000'],
 voiceTest:['0111110','1111111','1010101','1111111','1111111','0111110','0001000'],
};
const tint:Readonly<Record<OperatorReaction['kind'],string>>={
 wave:'#ffce7a',heart:'#ffa4b2',office:'#9fe3d4',idea:'#ffe58e',music:'#cdbcff',thanks:'#ffe0a8',like:'#ff92ad',gift:'#ffc685',answer:'#a9e3dc',nod:'#acdcca',voiceTest:'#cdbcff',enter:'#ffce7a',question:'#a9e3dc',namedWave:'#ffce7a',likeBurst:'#ff89a0',
};
export function reactionPlacement(foot:OfficePoint,age:number,reduced:boolean):OfficePoint{
 // The owner desk is near the upper wall (design y=108). Clamp to
 // the upper safe strip, not y=109, which painted straight over its face.
 return [Math.max(172,Math.min(1204,foot[0])),
   Math.max(22,Math.min(598,foot[1]-112)-(reduced?0:Math.min(11,Math.max(0,age)/125)))];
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
   locale:UiLocale,now:number,reduced:boolean,secondary=false):readonly [number,number,number,number]|undefined{
 const age=Math.max(0,now-reaction.startsAt),remaining=reaction.endsAt-now;
 if(remaining<=0||!Object.hasOwn(pixels,reaction.kind))return;
 const [anchorX,anchorY]=reactionPlacement(foot,age,reduced),color=tint[reaction.kind];
 const text=reaction.kind==='answer'?(reaction.scope==='preview'?PREVIEW_LOCAL_ANSWER[locale]:reaction.answer):
   reaction.kind==='nod'?OWNER_GESTURE_COPY[locale].nodLine:reaction.kind==='voiceTest'?OWNER_VOICE_COPY[locale].line:LOCAL_REACTION_LINES[locale][reaction.kind];
 ctx.save();ctx.font='650 16px ui-sans-serif, system-ui, sans-serif';
 const lines=roomReactionLines(text,line=>ctx.measureText(line).width);
 const w=Math.min(298,Math.max(85,Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width)))+32));
 const lineStep=19,h=26+lineStep*(lines.length-1);
 // At the top desk, many-line/secondary bubbles go beside the head instead
 // of falling down over the character. One-line welcome stays above it.
 const side=foot[1]<165&&(secondary||lines.length>1);
 const shift=secondary?1:-1;
 const x=side?Math.max(172,Math.min(1204,anchorX+(anchorX<330?1:anchorX>1046?-1:shift)*(w/2+85))):anchorX;
 const y=side||!secondary?anchorY:anchorY+(anchorY>=208?-88:88);
 ctx.translate(Math.round(x),Math.round(y));ctx.textAlign='center';
 // Pixel motion belongs to the ornament, not the real actor, floor or task.
 ctx.globalAlpha*=reduced?1:Math.min(1,.23+age/180,remaining/650);
 ctx.fillStyle='#273b34';ctx.fillRect(-w/2,13,w,h);
 ctx.fillStyle='#182b23';ctx.fillRect(-w/2+2,11+h,w-4,2);
 ctx.fillStyle=color;ctx.fillRect(-w/2+3,14,13,1);ctx.fillRect(w/2-16,10+h,13,1);
 ctx.fillStyle='#fcf9e9';ctx.strokeStyle='#172a22';ctx.lineWidth=1.2;lines.forEach((line,j)=>{ctx.strokeText(line,0,31+lineStep*j);ctx.fillText(line,0,31+lineStep*j);});
 ctx.save();
 const dir=reduced?0:Math.round(Math.sin(age/150)*2);
 ctx.translate(dir,-7);
 ctx.fillStyle='#273b34';ctx.fillRect(-13,-5,26,23);
 ctx.fillStyle=color;
 pixels[reaction.kind].forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(-7+i*2,j*2,2,2);}));
 if(!reduced){
  ctx.globalAlpha*=.8;ctx.fillRect(-26-dir,3,2,2);ctx.fillRect(23+dir,-1,2,2);
  if(reaction.kind==='like'||reaction.kind==='gift'||reaction.kind==='likeBurst'){
   const spark=Math.floor(age/120)%9;
   for(let i=0;i<(reaction.kind==='likeBurst'?7:3);i++){const d=i%2?-1:1;ctx.fillRect(d*(17+i*7+spark*.55),-8-i*5-spark,2,2);}
   if(reaction.kind==='likeBurst')for(let i=0;i<4;i++){
    ctx.fillStyle=i%2?'#ffe9ad':'#ff89a0';const sx=(i-1.5)*24,sy=-27-(Math.floor(age/160)+i*3)%17;
    pixels.heart.forEach((row,j)=>[...row].forEach((bit,k)=>{if(bit==='1')ctx.fillRect(sx+k,sy+j,1,1);}));
   }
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
 return [x-w/2-8,y-49,w+16,h+66+(reaction.scope==='preview'?18:0)];
}

export function ownerGestureNod(cue:OperatorReaction|null,now:number,reduced:boolean):number{
 if(reduced||!cue||!['nod','answer','voiceTest','gift','thanks'].includes(cue.kind)||cue.endsAt<=now)return 0;
 const age=now-cue.startsAt;
 if(age<0||age>760)return 0;
 return 3.6*Math.abs(Math.sin(age/100))*Math.sin(Math.PI*age/760);
}

/** Small local pixel gestures, composited inside the owner's actor depth.
 * Changes neither locomotion, triggers nor the selected office tool. */
export function paintOwnerReactionBeat(ctx:CanvasRenderingContext2D,footX:number,footY:number,scale:number,
 cue:OperatorReaction|null,pulse:OwnerReactionPulse|null,now:number,reduced:boolean,resting:boolean):void{
 if(!cue&&!pulse)return;
 const age=cue?now-cue.startsAt:0;
 ctx.save();ctx.translate(footX,footY);ctx.scale(scale,scale);
 if(pulse&&pulse.endsAt>now){
  const t=reduced?0:(now-pulse.startsAt)/155;
  ctx.fillStyle='#b2edd0';ctx.globalAlpha*=reduced?.92:Math.min(.96,(pulse.endsAt-now)/440);
  for(const sign of [-1,1] as const){
   const x=sign*(21+t),y=resting?-18-t:-42-t;
   ctx.fillRect(Math.round(x)-1,Math.round(y)-4,3,9);ctx.fillRect(Math.round(x)-4,Math.round(y)-1,9,3);
  }
 }
 if(cue&&age>=0&&cue.endsAt>now){
  const hand=reduced?0:Math.round(Math.sin(age/125)*3);
  ctx.fillStyle=tint[cue.kind];ctx.globalAlpha=reduced?1:Math.min(1,(cue.endsAt-now)/420);
  if(cue.kind==='heart'||cue.kind==='like'||cue.kind==='likeBurst'){
   pixels.heart.forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(18+i*2,(resting?-28:-59)+j*2-hand,2,2);}));
  }else if(cue.kind==='enter'||(cue.kind==='wave'||cue.kind==='namedWave')&&!resting){
   pixels.wave.forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(15+i*2+hand,(resting?-25:-38)+j*2,2,2);}));
  }else if(cue.kind==='gift'||cue.kind==='thanks'){
   for(const sign of [-1,1] as const){const x=sign*(resting?15:9)+hand;
    ctx.fillRect(x-2,resting?-24:-38,4,9);ctx.fillRect(x-4,resting?-22:-36,8,3);
   }
  }else if(cue.kind==='answer'||cue.kind==='nod'||cue.kind==='voiceTest'){
   for(const [i,size] of [4,3,2].entries())ctx.fillRect(20+i*5,(resting?-22:-45)-hand+i*2,size,size);
  }
 }
 ctx.restore();
}
