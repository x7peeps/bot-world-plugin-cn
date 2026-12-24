import {RECORD_POSITION,RECORD_VISIT_POSITION,type RecordPresentation,type RecordLyricBubble} from './record-player.ts';
const path=(c:CanvasRenderingContext2D,p:readonly (readonly [number,number])[],fill:string,line?:string)=>{
  c.beginPath();for(let i=0;i<p.length;i++){const xy=p[i];if(i===0)c.moveTo(...xy);else c.lineTo(...xy);}
  c.closePath();c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.stroke();}
};
const ellipse=(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string)=>{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
};
function downsize(c:CanvasRenderingContext2D,s:string,max:number){
  if(c.measureText(s).width<=max)return s;
  const whole=Array.from(s);
  for(let n=whole.length-1;n>3;n--){const t=whole.slice(0,n).join('')+'…';if(c.measureText(t).width<=max)return t;}
  return '…';
}
function capsule(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string,stroke?:string){
  c.beginPath();c.roundRect(x,y,w,h,Math.min(h/2,6));c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.stroke();}
}
/** Walnut 60 × 50 player with a brass dial and petrol cloth; sized to sit on the left sofa rug. */
export function paintRecordPlayer(c:CanvasRenderingContext2D,phase:'day'|'sunset'|'night',v:RecordPresentation,time:number,layer:'below'|'above',reduce:boolean,gesture?:{press:number;turn:number}|null,point?:readonly [number,number]){
  const [x,y]=point??[RECORD_POSITION.x,RECORD_POSITION.y];
  c.save();c.translate(x,y);c.lineWidth=1;
  const night=phase==='night';
  if(layer==='below'){
    ellipse(c,5,2,34,6,night?'#1b1513a2':'#281b1194');
    path(c,[[-27,-11],[-22,-10],[-21,1],[-26,1]],'#32251a');
    path(c,[[24,-10],[29,-11],[27,1],[23,1]],'#32251a');
    path(c,[[27,-36],[36,-43],[35,-17],[27,-9]],'#33291d','#31241b');
    path(c,[[-31,-36],[-19,-45],[34,-45],[28,-36]],'#b27c46','#68492a');
    path(c,[[-30,-36],[28,-36],[28,-11],[-30,-11]],'#795735','#3c2a1a');
    path(c,[[-26,-31],[24,-31],[24,-15],[-26,-15]],'#26403b','#c89559');
    for(let n=0;n<8;n++){
      c.fillStyle=n%2?'#355047':'#4b6052';c.fillRect(-22+n*3.1,-28,1,-14+28);
    }
    ellipse(c,-4,-40.1,16,3.5,'#283532');
    ellipse(c,-4,-40.1,12.4,2.8,'#435851');
    ellipse(c,-4,-40.1,4.9,1.8,'#ad6048');
    ellipse(c,-4,-40.1,1.3,1,'#eab883');
    c.strokeStyle='#e5c18a';c.lineWidth=1.4;c.beginPath();c.moveTo(16,-43);c.lineTo(12,-40);c.lineTo(6,-39);c.stroke();
    ellipse(c,17,-26,4.2,4.2,'#b98652');
    ellipse(c,17,-26,2.7,2.7,night?'#ffe29a':'#f3d095');
    ellipse(c,16,-26,1.1,1.2,'#97714d');
    if((v.spinning||gesture?.turn)&&!reduce){
      const progress=gesture?.turn||time*4;
      ellipse(c,-4+8*Math.cos(progress),-40.1+2*Math.sin(progress),1.1,.7,'#e0b689');
      ellipse(c,17,-26,3.8,3.8,night?'#ffe4a830':'#f9db9435');
    }
    c.fillStyle='#bd8e55';c.fillRect(-28,-12,55,1);
    c.restore();return;
  }
  if(gesture&&gesture.press>.1){
    const g=gesture.press;
    c.save();c.globalAlpha*=g;
    const left=RECORD_VISIT_POSITION[0]-RECORD_POSITION.x+17;
    const y0=RECORD_VISIT_POSITION[1]-RECORD_POSITION.y-24;
    c.strokeStyle='#655540';c.lineWidth=4;
    c.beginPath();c.moveTo(left,y0);c.quadraticCurveTo(left+7,y0+1,-23,-29);c.stroke();
    ellipse(c,-22,-29,2.9,2.4,'#e5c98b');
    c.strokeStyle='#ffdda4';c.lineWidth=1;
    for(const dx of [-3,1,5]){c.beginPath();c.moveTo(-22+dx,-32);c.lineTo(-22+dx*1.7,-36);c.stroke();}
    c.restore();
  }
  c.textAlign='center';c.textBaseline='middle';
  c.font='600 7.5px system-ui,sans-serif';
  capsule(c,-35,2,70,11,night?'#1b2b28e8':'#314339ed','#b28c58');
  c.fillStyle='#f5d691';c.fillText('♪ '+v.brand,0,8);
  c.font='600 8px system-ui,sans-serif';c.fillStyle=night?'#fff1cc':'#fff6db';
  const title=downsize(c,v.title,100),artist=v.artist?downsize(c,v.artist,85):'';
  const width=Math.min(110,Math.max(c.measureText(title).width,c.measureText(artist).width)+14);
  capsule(c,-width/2,14,width,artist?23:13,night?'#201d17e8':'#4b3528e8');
  c.fillStyle=night?'#fff1cc':'#fff6db';c.fillText(title,0,21);
  if(artist){c.font='500 6.8px system-ui,sans-serif';c.fillStyle=night?'#e5d2a3':'#f1d6ab';c.fillText(artist,0,31);}
  const offset=(v:RecordLyricBubble)=>reduce?0:(v.rise??7*v.progress);
  const mainY=v.cue?offset(v.cue):0;
  const previousY=v.priorCue?Math.min(45,Math.max(offset(v.priorCue),mainY+16)):0;
  const bubble=(item:RecordLyricBubble,rise:number,older:boolean)=>{
    if(item.opacity<=.045)return;
    c.save();c.globalAlpha*=item.opacity;
    c.font=older?'500 7.3px system-ui,sans-serif':'600 8.8px system-ui,sans-serif';
    const phrase=downsize(c,item.text,108),w=Math.min(124,Math.max(43,c.measureText(phrase).width+20));
    const yy=-51-rise;
    capsule(c,-w/2,yy-15,w,15,night?'#28362ff4':'#fff2d9f7',night?'#799380':'#b38d57');
    path(c,[[-4,yy-1],[5,yy-1],[0,yy+3]],night?'#28362f':'#fff2d9');
    c.fillStyle=night?'#fff1c9':'#413027';c.fillText('♪ '+phrase,0,yy-7.5);
    c.restore();
  };
  if(v.lyricStrip){
    const {current,next,progress,age}=v.lyricStrip;
    const offset=reduce?0:Math.round(4*(1-progress));
    const rows=['♪ '+current,...(next?[next]:[])],max=146;
    c.font='700 10.6px system-ui,sans-serif';
    const w=Math.min(max,Math.max(80,...rows.map(s=>c.measureText(s).width+15)));
    const top=(next?-94:-76)+offset,h=next?42:22;
    capsule(c,-w/2,top,w,h,night?'#26352ff8':'#473b32f4','#c7a67b');
    c.save();c.beginPath();c.rect(-w/2+5,top+2,w-10,h-4);c.clip();
    // Never squeeze long lyrics into unreadably tiny type. Each real line is
    // clipped and gently scrolls through its full width, with stationary dwell.
    const draw=(text:string,y:number,size:number,color:string,bold:boolean)=>{
      c.font=(bold?'700 ':'550 ')+size+'px system-ui,sans-serif';c.fillStyle=color;
      const width=c.measureText(text).width,space=w-12,over=Math.max(0,width-space);
      if(!over){c.textAlign='center';c.fillText(text,0,y);return;}
      c.textAlign='left';const traverse=over*52,cycle=traverse*2+2900;
      const p=reduce?0:Math.max(0,age%cycle-1500);
      const scroll=p<=traverse?Math.min(over,p/52):p<traverse+600?over:Math.max(0,over-(p-traverse-600)/52);
      if(reduce)c.fillText(downsize(c,text,space),-w/2+6,y);else c.fillText(text,-w/2+6-scroll,y);
    };
    draw(rows[0],top+11,10.6,'#fff2bd',true);
    if(next)draw(next,top+29,9,'#d8d2be',false);
    c.restore();
  }else{
    if(v.priorCue&&!reduce)bubble(v.priorCue,previousY,true);
    if(v.cue)bubble(v.cue,mainY,false);
  }
  if(v.notice){
    c.font='600 6.5px system-ui,sans-serif';c.fillStyle=night?'#f4c28d':'#4a2d21';
    c.fillText(downsize(c,v.notice,120),0,-51-(v.cue||v.priorCue?Math.max(mainY,previousY)+21:0));
  }
  c.restore();
}
