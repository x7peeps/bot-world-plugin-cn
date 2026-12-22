import {RECORD_POSITION,RECORD_VISIT_POSITION,type RecordPresentation} from './record-player.ts';
const path=(c:CanvasRenderingContext2D,p:readonly (readonly [number,number])[],fill:string,line?:string)=>{
  c.beginPath();for(let i=0;i<p.length;i++){const xy=p[i];if(i===0)c.moveTo(...xy);else c.lineTo(...xy);}
  c.closePath();c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.stroke();}
};
const ellipse=(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string)=>{
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
};
function downsize(c:CanvasRenderingContext2D,s:string,max:number){
  if(c.measureText(s).width<=max)return s;
  for(let n=s.length-1;n>3;n--){const t=s.slice(0,n)+'…';if(c.measureText(t).width<=max)return t;}
  return '…';
}
function capsule(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string,stroke?:string){
  c.beginPath();c.roundRect(x,y,w,h,Math.min(h/2,6));c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.stroke();}
}
/** Walnut 60 × 50 player with a brass dial and petrol cloth; sized to sit on the left sofa rug. */
export function paintRecordPlayer(c:CanvasRenderingContext2D,phase:'day'|'sunset'|'night',v:RecordPresentation,time:number,layer:'below'|'above',reduce:boolean,gesture?:{press:number;turn:number}|null){
  const {x,y}=RECORD_POSITION;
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
    const left=RECORD_VISIT_POSITION[0]-x+17;
    const y0=RECORD_VISIT_POSITION[1]-y-24;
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
  const title=downsize(c,v.artist?v.title+' · '+v.artist:v.title,98),width=Math.min(96,c.measureText(title).width+14);
  capsule(c,-width/2,14,width,13,night?'#201d17e8':'#4b3528e8');
  c.fillStyle=night?'#fff1cc':'#fff6db';c.fillText(title,0,21);
  if(v.cue&&(reduce||v.cue.opacity>.045)){
    c.font='600 8.5px system-ui,sans-serif';
    const phrase=downsize(c,v.cue.text,107),width=Math.max(43,c.measureText(phrase).width+19);
    const yy=-51-(reduce?0:7*v.cue.progress);
    c.globalAlpha*=reduce?1:v.cue.opacity;
    capsule(c,-width/2,yy-15,width,15,night?'#2e2920f7':'#fff2d8f5',night?'#8b724c':'#ba8f53');
    path(c,[[-4,yy-1],[5,yy-1],[0,yy+3]],night?'#2e2920':'#fff2d8');
    c.fillStyle=night?'#ffebc1':'#4a2d21';c.fillText('♪ '+phrase,0,yy-7.5);
    if(v.notice){c.font='600 6.5px system-ui,sans-serif';c.fillStyle=night?'#f4c28d':'#4a2d21';c.fillText(downsize(c,v.notice,130),0,yy-20);}
  }else if(v.notice){
    c.font='600 6.5px system-ui,sans-serif';c.fillStyle=night?'#f4c28d':'#4a2d21';c.fillText(downsize(c,v.notice,130),0,-51);
  }
  c.restore();
}
