import type {HolidayTheme} from './holiday-art.ts';

/** A compact pose drawn directly onto the authored cushion. Uses the
 * office's navy and warm gold owner cues, but no name or personal asset. */
export function paintOwnerSofaRest(ctx:CanvasRenderingContext2D,x:number,y:number,scale:number,time:number,night:boolean,
    reduced:boolean,holiday?:HolidayTheme){
  const breathing=reduced?0:Math.sin(time*1.45)*.64;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.translate(0,-22);
  const fill=(left:number,top:number,width:number,height:number,r:number,color:string,stroke?:string)=>{
    ctx.beginPath();ctx.roundRect(left,top,width,height,r);ctx.fillStyle=color;ctx.fill();
    if(stroke){ctx.lineWidth=1;ctx.strokeStyle=stroke;ctx.stroke();}
  };
  ctx.globalAlpha*=night?.92:1;
  ctx.fillStyle=night?'#231c1c9c':'#472e2582';
  ctx.beginPath();ctx.ellipse(2,6,32,8,-.07,0,Math.PI*2);ctx.fill();
  fill(9,-12,24,19,6,night?'#b7b5a3':'#dbd2b1','#705744');
  fill(-29,-5,14,12,4,night?'#26364a':'#34475e');
  fill(-22,-12-breathing,34,23,7,night?'#56665b':'#829487','#47554a');
  fill(-16,-10-breathing,4,19,2,night?'#87917e':'#acb8a1');
  fill(0,-10-breathing,5,19,2,night?'#87917e':'#acb8a1');
  fill(9,-13,19,18,6,night?'#ddb886':'#f0c89b','#935f48');
  fill(11,-14,16,6,3,'#344354');
  ctx.strokeStyle='#513d36';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(17,-5);ctx.lineTo(20,-4);ctx.lineTo(23,-5);ctx.stroke();
  fill(22,-1,5,2,1,'#c98268');
  if(holiday?.id==='christmas'){
    fill(12,-18,14,5,2,'#a93c38');fill(11,-15,16,3,1,'#f1e1be');fill(24,-18,4,4,2,'#f1e1be');
  }else fill(12,-16,8,3,1,night?'#af8b42':'#d3ad63');
  ctx.font='600 8px system-ui,sans-serif';ctx.textAlign='center';ctx.fillStyle=night?'#ddcf9f':'#7d704d';
  ctx.fillText('z z',32,-19+(reduced?0:breathing));ctx.restore();
}
