import {prefix,GUEST_LEVEL_COPY} from './i18n-guest-scene.ts';
import {guestScaleForLevel} from './guest-engagement.ts';
import type {UiLocale} from '../src/types.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {ViewportTransform} from './camera.ts';
import type {Rect} from './motion.ts';
import type {PhotoOfficeFloorPlan} from './office-floor-plan.ts';
import {guestGraphemes,GUEST_EXIT,GUEST_FX,SPEECH_MS,type LiveGuest} from './live-guests.ts';
import {placeSpeechBubble,speechTail} from './speech-layout.ts';
import type {GuestWalk} from './guest-walk.ts';
import {clipPetalFurniture} from './petal-depth.ts';

type Ctx=CanvasRenderingContext2D;
type GuestPose=NonNullable<ReturnType<GuestWalk['pose']>>;
type Sprite={guest:LiveGuest;pose:GuestPose;x:number;y:number;alpha:number;age:number;beat:number;lift:number;speechAge:number;bodyScale:number};
const palettes=[
 ['#89efe3','#238785','#ffcf82'],['#ffc28a','#bd6350','#b4ffec'],
 ['#ffc1d6','#bc5681','#ffed99'],['#b8c3ff','#5d61af','#9affef'],
 ['#bedf87','#578559','#ffbd99'],['#9adaff','#3679aa','#ffd672'],
 ['#ffc866','#af7146','#d0edff'],['#e5baff','#8858af','#fff299'],
] as const;
const ink='#352821',cream='#fff1d5';

const palette=(g:LiveGuest)=>palettes[g.style&7];
export function guestName(g:LiveGuest,locale:UiLocale){
  const name=g.nickname??prefix[locale]+' #'+(typeof g.code==='string'&&/^[0-9a-f]{3}$/.test(g.code)?g.code:'???');
  const level=Number.isInteger(g.localLevel)&&g.localLevel!>=1&&g.localLevel!<=7?' · '+GUEST_LEVEL_COPY[locale].local+g.localLevel:'';
  const badge=Number.isInteger(g.badgeLevel)&&g.badgeLevel!>=1&&g.badgeLevel!<=999?' · '+GUEST_LEVEL_COPY[locale].badge+g.badgeLevel:'';
  return name+level+badge; // prevalidated whole names and actual separate levels only
}
function block(c:Ctx,col:string,x:number,y:number,w:number,h:number){
  c.fillStyle=col;c.fillRect(x,y,w,h);
}
function orb(c:Ctx,color:string,x:number,y:number,r:number){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function glint(c:Ctx,x:number,y:number,color:string){
  block(c,color,x-1,y-4,2,8);block(c,color,x-4,y-1,8,2);block(c,cream,x-1,y-1,2,2);
}
function heart(c:Ctx,x:number,y:number){
  block(c,'#ff5880',x-5,y-2,10,4);
  for(const dx of [-4,1])block(c,'#ff5880',x+dx,y-4,3,2);
  block(c,'#ff91a4',x-3,y+2,6,2);block(c,'#ff91a4',x-1,y+4,2,2);block(c,cream,x-3,y-2,2,2);
}
function celebration(c:Ctx,{guest,age,beat,pose}:Sprite,reduced:boolean){
  if(beat>=0&&beat<GUEST_FX){
    const t=reduced ? .35:beat/GUEST_FX;
    if(guest.effect==='like'){
      heart(c,0,-40-12*t);
      if(!reduced)for(let i=0;i<3;i++){
        const p=(t*2+i/3)%1;
        c.save();c.globalAlpha*=1-p;c.translate((i%2?1:-1)*(8+10*p),-32-20*p);c.scale(.6,.6);heart(c,0,0);c.restore();
      }
    }else if(guest.effect==='gift'){
      block(c,ink,-7,-46,14,12);block(c,'#f66b89',-6,-45,12,10);
      block(c,'#ffe582',-1,-47,3,12);block(c,'#ffe582',-6,-43,12,2);
      for(const x of [-4,1])block(c,'#ffe582',x,-48,3,3);
      if(!reduced)for(let i=0;i<12;i++){
        const p=(t*2+i%3*.22)%1,angle=i*Math.PI/6;
        const x=Math.round(Math.sin(angle)*(10+p*19)),y=-41+Math.round(Math.cos(angle)*(10+p*9)+p*p*20);
        block(c,palettes[i%8][0],x,y,2,4);
      }
    }
  }else if(pose.exploring||age<900)glint(c,14,-30,'#ffdc78');
}

// A round face, scarf and interchangeable headpiece at the helper's ~35px scale.
// No image requests, DOM nodes, interactive hit targets, or chat access.
const avatarCaches=new WeakMap<GuestWalk,Map<string,OffscreenCanvas>>();
export function clearGuestAvatars(walk:GuestWalk){avatarCaches.delete(walk);}
function publicAvatar(c:Ctx,pixels:string,avatarCache:Map<string,OffscreenCanvas>){
  // Cache one tiny raster per guest identity picture, not remote data or raw image files.
  if(typeof OffscreenCanvas==='function'){
    try{
      let art=avatarCache.get(pixels);
      if(!art){
        art=new OffscreenCanvas(12,12);const ac=art.getContext('2d');
        if(ac){const image=ac.createImageData(12,12),bytes=atob(pixels);
          for(let n=0;n<144;n++){const b=bytes.charCodeAt(n);image.data[n*4]=Math.round((b>>5)*255/7);image.data[n*4+1]=Math.round(((b>>2)&7)*255/7);image.data[n*4+2]=(b&3)*85;image.data[n*4+3]=255;}
          ac.putImageData(image,0,0);if(avatarCache.size>=32)avatarCache.delete(avatarCache.keys().next().value!);avatarCache.set(pixels,art);
        }
      }
      c.save();c.imageSmoothingEnabled=false;c.drawImage(art,-6,-28);c.restore();return;
    }catch{/* Compatibility with a minimal canvas implementation. */}
  }
  const bytes=atob(pixels);
  for(let y=0;y<12;y++)for(let x=0;x<12;x++){
    const b=bytes.charCodeAt(y*12+x);
    block(c,'rgb('+Math.round((b>>5)*255/7)+','+Math.round(((b>>2)&7)*255/7)+','+((b&3)*85)+')',x-6,y-28,1,1);
  }
}
function traveller(c:Ctx,s:Sprite,reduced:boolean,avatarCache:Map<string,OffscreenCanvas>){
  const {guest,age,pose,lift}=s;
  const [light,shade,accent]=palette(guest);
  const hat=(guest.style>>3)&3,step=pose.moving&&!reduced?Math.floor(age/140)%2:0;
  const wave=age<900,blink=!reduced&&(age+guest.style)%3300<120;
  block(c,'rgba(34,20,32,.35)',-11,-3,22,5);
  c.translate(0,-lift);
  for(const side of [-1,1]){
    const x=side===-1?-8:2,y=-5-(pose.moving&&!reduced&&step===(side===1?1:0)?2:0);
    block(c,ink,x,y,6,5);block(c,shade,x+1,y+1,4,2);
  }
  block(c,ink,-8,-15,16,12);block(c,shade,-6,-14,12,10);
  block(c,light,-4,-13,8,8);block(c,cream,-1,-8,2,2);
  block(c,accent,-8,-13,16,3);block(c,accent,-10,-11,5,4);
  for(const side of [-1,1]){
    const y=side===1&&wave?-19+(reduced?0:Math.round(3*Math.sin(age/65))):-8;
    orb(c,ink,side*10,y,4);orb(c,cream,side*10,y,2.5);
  }
  if(hat<2){
    for(const x of [-9,4]){
      const y=hat?-37:-32;
      block(c,ink,x,y,6,11);block(c,light,x+1,y+2,4,9);block(c,accent,x+2,y+3,2,5);
    }
  }else if(hat===2){
    block(c,ink,-1,-35,2,6);block(c,'#a0e891',-7,-37,6,3);block(c,'#bdf797',1,-35,6,3);
  }else{
    block(c,ink,-8,-34,16,9);block(c,accent,-6,-33,12,8);block(c,shade,-10,-30,20,4);
  }
  orb(c,ink,0,-21,12);orb(c,light,0,-21,10.5);
  orb(c,shade,0,-20,9);orb(c,cream,0,-20,8);
  for(const x of [-4,2]){
    block(c,ink,x,-22,2,blink?1:4);
    block(c,'#fa9f99',x*1.5,-18,3,1.5);
  }
  block(c,ink,-1,-17,2,1);block(c,'#fffef0',-6,-29,4,2);
  if(guest.style&32){block(c,shade,-6,-22,12,1);block(c,ink,-6,-23,5,4);block(c,ink,1,-23,5,4);}
  if(guest.avatar){
    // Only publisher-approved tiny raster; use it as the character's badge.
    block(c,ink,-7,-29,14,14);publicAvatar(c,guest.avatar,avatarCache);
  }
  celebration(c,s,reduced);
}

export function paintGuests(c:Ctx,walk:GuestWalk,guests:readonly LiveGuest[],plan:PhotoOfficeFloorPlan,
  vt:ViewportTransform,width:number,height:number,now:number,reduced:boolean,occupied:readonly OfficePoint[]=[]):Sprite[]{
  let avatarCache=avatarCaches.get(walk);if(!avatarCache){avatarCache=new Map();avatarCaches.set(walk,avatarCache);}
  const activeArt=new Set(guests.flatMap(g=>g.avatar?[g.avatar]:[]));
  for(const key of avatarCache.keys())if(!activeArt.has(key))avatarCache.delete(key);
  const sprites:Sprite[]=[];
  walk.prepareFacilities(guests,plan,now,occupied);
  for(const guest of guests.slice(0,30)){
    const age=now-guest.enteredAt,left=guest.expiresAt+GUEST_EXIT-now;
    if(age<0||left<=0)continue;
    const pose=walk.pose(guest.slot,guest.enteredAt,now,plan,reduced,now>=guest.expiresAt?guest.expiresAt:undefined);
    if(!pose)continue;
    const x=vt.originX+pose.point[0]*vt.scale,y=vt.originY+pose.point[1]*vt.scale;
    const beat=guest.effectAt===undefined||guest.effect!=='like'&&guest.effect!=='gift'?-1:now-guest.effectAt;
    const speechAge=guest.speechAt===undefined?-1:now-guest.speechAt;
    const jump=guest.effect==='like'&&beat>=0&&beat<900?8*Math.abs(Math.sin(beat*Math.PI/450)):0;
    const lift=reduced?0:Math.round(jump+(pose.moving?2*Math.abs(Math.sin(age/86)):0));
    sprites.push({guest,pose,x,y,age,beat,lift,speechAge,bodyScale:guestScaleForLevel(guest.localLevel),alpha:reduced?1:Math.min(1,left/1500)});
  }
  sprites.sort((a,b)=>a.y-b.y);
  c.save();c.beginPath();c.rect(0,0,width,height);c.clip();
  for(const s of sprites){
    c.save();clipPetalFurniture(c,vt,...s.pose.point,width,height,plan.masks);
    c.translate(Math.round(s.x),Math.round(s.y));c.scale(vt.scale*s.bodyScale,vt.scale*s.bodyScale);c.globalAlpha*=s.alpha;
    traveller(c,s,reduced,avatarCache);
    c.restore();
  }
  c.restore();
  return sprites;
}

function free([left,top,w,h]:Rect,[vx,vy,vw,vh]:Rect,obstacles:readonly Rect[]){
  return left>=vx+2&&top>=vy+2&&left+w<=vx+vw-2&&top+h<=vy+vh-2&&
    !obstacles.some(([x,y,bw,bh])=>x<left+w+1&&y<top+h+1&&x+bw>left-1&&y+bh>top-1);
}
export function namePosition(x:number,y:number,top:number,w:number,h:number,view:Rect,obstacles:readonly Rect[]){
  for(const left of [x-w/2,x-w*.25,x-w*.75]){
    for(const ty of [y+4,top-h-2]){
      const area:Rect=[Math.round(left),Math.round(ty),w,h];
      if(free(area,view,obstacles))return area;
    }
  }
  return null;
}

function applause(c:Ctx,x:number,y:number,beat:number,reduced:boolean){
  c.save();c.translate(x,y);
  const gap=reduced?2:Math.round(2*(1+Math.sin(beat/65)));
  for(const dir of [-1,1]){
    c.save();c.scale(dir,1);c.translate(gap,0);c.rotate(-.38);
    block(c,ink,-2,-5,7,10);block(c,'#ffd599',-1,-4,5,7);block(c,'#fff7c9',0,-6,3,4);
    block(c,'#8ce8d5',-2,3,6,2);c.restore();
  }
  block(c,'#fadc79',-1,-10,2,3);
  c.restore();
}

// Only already approved public captions. No raw messages or content lookups.
export function guestLines(text:string){
  const chars=guestGraphemes(text);
  if(!chars.length||chars.length>50)return [];
  const lines:string[]=[],per=chars.length>48?17:16;
  for(let i=0;i<chars.length;i+=per)lines.push(chars.slice(i,i+per).join(''));
  return lines;
}
function guestSpeech(c:Ctx,sprites:readonly Sprite[],size:number,view:Rect,occupied:Rect[],
    top:(s:Sprite)=>number,reduced:boolean){
  const active=sprites.filter(s=>s.guest.speech&&s.speechAge>=0&&s.speechAge<SPEECH_MS)
    .sort((a,b)=>a.speechAge-b.speechAge).slice(0,6);
  if(!active.length)return;
  c.save();c.font='600 '+(size+2)+'px system-ui,sans-serif';
  for(const s of active){
    const lines=guestLines(s.guest.speech!);
    if(!lines.length)continue;
    const lineH=size+5,width=Math.ceil(Math.max(...lines.map(l=>c.measureText(l).width)))+14;
    const height=lines.length*lineH+8,body:Rect=[s.x-12,top(s),24,s.y-top(s)];
    const area=placeSpeechBubble(body,width,height,view,occupied);
    if(!area)continue;
    const [x,y]=area,[tx,ty,hx,hy]=speechTail(body,area);
    occupied.push([x,y,width,hy-y]);
    c.save();c.globalAlpha*=s.alpha*(reduced?1:Math.min(1,(SPEECH_MS-s.speechAge)/600));
    c.fillStyle='#fff8e7';c.strokeStyle='#483549';c.lineWidth=1.5;
    c.beginPath();c.roundRect(x,y,width,height,6);c.fill();c.stroke();
    c.beginPath();c.moveTo(tx-4,ty-1);c.lineTo(hx,Math.min(hy,ty+7));c.lineTo(tx+4,ty-1);c.stroke();c.fill();
    block(c,palette(s.guest)[1],x+3,y+5,2,height-10);
    c.fillStyle='#312330';
    lines.forEach((line,i)=>c.fillText(line,x+width/2+1,y+4+lineH*(i+.5)));
    c.restore();
  }
  c.restore();
}

/** Draw tags after speech placement. No audience feature may displace a bot,
 * register a hitbox, or feed a gesture back into the bot's work state. */
export function paintGuestLabels(c:Ctx,sprites:readonly Sprite[],scale:number,view:Rect,blocked:readonly Rect[],
  bots:readonly Rect[],locale:UiLocale,reduced:boolean){
  if(!sprites.length)return;
  const occupied=blocked.slice();
  const size=Math.max(10,Math.min(13,Math.round(10*scale)));
  c.save();c.font='650 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  const top=(s:Sprite)=>s.y-((s.beat>=0&&s.beat<GUEST_FX?54:38)+s.lift)*scale*s.bodyScale;
  for(const s of sprites)occupied.push([s.x-14*scale*s.bodyScale,top(s),28*scale*s.bodyScale,s.y-top(s)]);
  guestSpeech(c,sprites,size,view,occupied,top,reduced);
  // Actual current event count/name only. No invented amounts, gift values,
  // or viewer metadata; anonymous effects remain generic without source fields.
  let shownEffects=0;
  for(const s of sprites){
    const g=s.guest;if(s.beat<0||s.beat>=GUEST_FX||g.effect!=='gift'&&g.effect!=='like'||!g.effectCount&&!g.giftLabel)continue;
    if(shownEffects>=6)break;
    const label=g.effect==='gift'?g.giftLabel??GUEST_LEVEL_COPY[locale].gift:GUEST_LEVEL_COPY[locale].like;
    const text=label+(g.effectCount?' ×'+g.effectCount:'');
    const width=Math.ceil(c.measureText(text).width)+10,height=size+5;
    const area=placeSpeechBubble([s.x-12,top(s),24,s.y-top(s)],width,height,view,occupied);
    if(!area)continue;
    const [x,y]=area;occupied.push(area);shownEffects++;
    c.save();c.globalAlpha*=s.alpha;c.fillStyle='#493329';c.beginPath();c.roundRect(x,y,width,height,4);c.fill();
    c.fillStyle='#fff3dc';c.fillText(text,x+width/2,y+height/2);c.restore();
  }
  // A burst of gifts still creates only one small round of applause per frame.
  const gift=sprites.find(s=>s.guest.effect==='gift'&&s.beat>=0&&s.beat<GUEST_FX);
  if(gift){
    const distance=([x,y,w,h]:Rect)=>Math.hypot(gift.x-x-w/2,gift.y-y-h/2);
    let count=0;
    for(const [x,y,w,h] of [...bots].sort((a,b)=>distance(a)-distance(b))){
      const mark=([x+w+2,x-24].map(left=>[left,y+h*.42-10,22,20] as Rect)).find(r=>free(r,view,occupied));
      if(!mark)continue;
      occupied.push(mark);applause(c,mark[0]+11,mark[1]+11,gift.beat,reduced);
      if(++count===3)break;
    }
  }
  for(const s of sprites){
    const text=guestName(s.guest,locale),natural=Math.ceil(c.measureText(text).width);
    // Keep the approved original name whole. Prefer omitting the caption
    // over squeezing, shortening, or covering a coworker.
    const h=size+5;
    const area=namePosition(s.x,s.y,top(s),natural+10,h,view,occupied);
    if(!area)continue;
    occupied.push(area);
    const [px,py,w]=area;
    c.save();c.globalAlpha*=s.alpha;
    c.strokeStyle='#39291e';c.lineWidth=2;c.lineJoin='round';
    c.strokeText(text,px+w/2,py+h/2+.4);
    c.fillStyle='#fff3dc';c.fillText(text,px+w/2,py+h/2+.4);c.restore();
  }
  c.restore();
}
