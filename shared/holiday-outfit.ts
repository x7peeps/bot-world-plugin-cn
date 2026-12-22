import type { HolidayTheme } from './holiday-art.ts';
import type { CharacterId } from '../src/types.ts';

// Native 192px sprites measured at 144px. The crown line sits above the
// eyes, the scarf on the coat. Preserve ears, spectacles and held props.
type Fit = readonly [cx:number, brim:number, width:number, neckX:number, neckY:number, collarWidth:number];
type Wardrobe = Record<CharacterId, readonly [idle:Fit, seated:Fit, rear:Fit]>;
const fits: Wardrobe = {
  bot_world: [[71,29,50,59,77,24],[69,29,48,57,76,23],[74,26,47,74,71,37]],
  cloud_ops: [[60,32,46,55,83,24],[60,31,47,55,77,24],[72,25,46,72,72,40]],
  cost: [[70,21,39,60,70,34],[70,20,38,57,69,28],[72,21,45,71,64,38]],
  cve: [[71,31,52,66,76,30],[71,29,49,64,69,23],[72,26,48,72,60,41]],
  ddochi: [[76,31,51,73,72,25],[74,30,50,73,69,25],[72,27,47,72,70,41]],
  doc_review: [[71,31,44,71,75,26],[73,30,44,70,71,28],[68,24,42,68,60,35]],
  iac: [[62,34,49,50,73,19],[81,33,47,76,68,22],[64,29,45,64,61,36]],
  internal_tools: [[70,24,39,76,76,34],[71,22,40,80,73,31],[79,24,43,79,63,37]],
  personal_assist: [[76,31,52,65,72,30],[75,30,48,76,69,32],[72,28,48,72,65,40]],
  security: [[68,34,49,53,81,28],[78,34,47,84,75,24],[72,30,44,72,64,36]],
  worker_helper: [[73,47,45,72,89,31],[72,46,45,71,86,30],[75,45,43,82,53,26]],
};

// 18 x 10 tiles. D outline, P fabric, S shade, L plush edge, A stitching.
// The icons are indexed once and drawn as runs, with no canvas readback.
const tiles:Record<HolidayTheme['hat'],string[]>={
  santa:[
    '......DDDDDDD.....',
    '....DDPPPPPPPD....',
    '...DPPPALLPPPPD...',
    '..DPPPPPPPPDDPPD..',
    '..DPPPPPPPPSDPPD..',
    '.DPPPPPPPPPSDDLLD.',
    '.DDDDDDDDDDDDLLLD.',
    'DLLLLLLLLLLLLDLLD.',
    'DLLALLLLLLLALDDD..',
    '.DDDDDDDDDDDD.....',
  ],
  cap:[
    '......DDDDDD......',
    '....DDPPPPPPDD....',
    '...DPPPLAPPPPSD...',
    '..DPPPPPLPPPPSSD..',
    '..DPPPPPAAPPPSSD..',
    '..DPPSAALLAASPSD..',
    '.DDDDSSSAASSSDDDD.',
    '.DSSSSSSSSSSSSSSD.',
    'DLLLLLLAAAALLLLLLD',
    '.DDDDDDDDDDDDDDD..',
  ],
  flower:[
    '.......DDDD.......',
    '......DPLLPD......',
    '...DDDPLLLLPDDD...',
    '..DPLLPAAAAPLLPD..',
    '..DPLLPAAAAPLLPD..',
    '...DDPLLLLLLPDD...',
    '.SSSDPLLPPLLPDSSS.',
    '..SSSDPPDDPPDSSS..',
    '....SSDDSSDDSS....',
    '......SSSSSS......',
  ],
  crown:[
    '........DD........',
    '.DD....DAAD....DD.',
    '.DAD...DAAD...DAD.',
    '.DAAD.DAAAAD.DAAD.',
    '.DAAADAALLAADAAAD.',
    '..DAAAAALLAAAAAD..',
    '..DAAAAAAAAAAAAD..',
    '..DPPPPPAAPPPPPD..',
    '..DSSSSSSSSSSSSD..',
    '...DDDDDDDDDDDD...',
  ],
  bow:[
    '..DDD........DDD..',
    '.DLLPDD....DDPLLD.',
    '.DLPPPPDDDDPPPPLD.',
    '.DPPPPDAAAADPPPPD.',
    '.DPSSPDAALLDPSSPD.',
    '.DPPPPDAAAADPPPPD.',
    '.DPPPDDDDDDDPPPPD.',
    '..DDDSPPDDPPSDDD..',
    '....DPPD..DPPD....',
    '...DDDD....DDDD...',
  ],
  leaf:[
    '............DDDD..',
    '..DDD.....DDPLPD..',
    '..DPPDD..DPPLPPD..',
    '..DLPPPD.DPLPPD...',
    '..DPLPPD.DLPPD....',
    '...DPLPPDLDDD.....',
    '....DDDLSSD..AAA..',
    '..DDSSSSSSSSSAAD..',
    '.DSSSSSSSSSSSSSSD.',
    '..DDDDDDDDDDDDDD..',
  ],
  moon:[
    '......DDDDDD......',
    '....DDAAALDD......',
    '...DAAALD.........',
    '...DAALD.....A....',
    '...DAALD....ALA...',
    '...DAAALD....A....',
    '....DAAAALDDD.....',
    '..DDDDDDAAAADDDD..',
    '.DPPPPPPPPPPPPPPD.',
    '..DDDDDDDDDDDDDD..',
  ],
  witch:[
    '......DDDDDD......',
    '.....DPPPPPD......',
    '....DPDDPPPPD.....',
    '....DD.DPPPPSD....',
    '......DPPPPPSD....',
    '.....DPPPPPPSSD...',
    '....DSSSAASSSSD...',
    '..DDDDDDAADDDDDD..',
    'DDPPPPPPPPPPSSSSDD',
    '..DDDDDDDDDDDDDD..',
  ],
  party:[
    '........AA........',
    '.......ALLA.......',
    '.......DAAD.......',
    '......DPPPPD......',
    '.....DPPSSSSD.....',
    '.....DSSSPPPD.....',
    '....DPPPPPAAPD....',
    '...DPPAASSSSSPD...',
    '..DSSSSSPPPPPPPD..',
    '..DDDDDDDDDDDDDD..',
  ],
};
type Run=readonly [x:number,y:number,width:number,ink:keyof Pick<HolidayTheme,'dark'|'light'|'primary'|'secondary'|'accent'>];
const inks={D:'dark',P:'primary',L:'light',S:'secondary',A:'accent'} as const;
const patterns=new Map<HolidayTheme['hat'],Run[]>();
for(const key of Object.keys(tiles) as HolidayTheme['hat'][]){
  const runs:Run[]=[];
  tiles[key].forEach((row,y)=>{
    for(const match of row.matchAll(/([DPLSA])\1*/g))
      runs.push([match.index!,y,match[0].length,inks[match[1] as keyof typeof inks]]);
  });
  patterns.set(key,runs);
}

// Avoid applying the actor's night filter to dozens of individual rectangles.
// Each view keeps a bounded set of transparent patches for its current theme.
type OutfitCache={theme:HolidayTheme; patches:Map<string,HTMLCanvasElement>};
const wardrobe=new WeakMap<CanvasRenderingContext2D,OutfitCache>();
function hat(ctx:CanvasRenderingContext2D,t:HolidayTheme,x:number,y:number,width:number,height:number,outline?:string){
  const left=x-width*.5, top=y-height;
  const dx=width/18,dy=height/10;
  for(const [u,v,n,ink] of patterns.get(t.hat)!){
    ctx.fillStyle=outline && ink==='dark' ? outline : t[ink];
    // Very slight overdraw keeps adjacent runs stitched at fractional zoom.
    ctx.fillRect(left+u*dx,top+v*dy,n*dx+.14,dy+.14);
  }
}
function scarf(ctx:CanvasRenderingContext2D,t:HolidayTheme,x:number,y:number,w:number,back=false){
  const u=w/12;
  if(back) {
    // A short knitted yoke stops above the chair and inside the shoulders.
    ctx.fillStyle=t.dark;
    ctx.fillRect(x-5*u,y+u,10*u,4*u);
    ctx.fillStyle=t.primary;
    ctx.fillRect(x-4.5*u,y+u,9*u,3.5*u);
    ctx.fillStyle=t.light;
    for(const dx of [-3,-.5,2])ctx.fillRect(x+dx*u,y+3*u,u,u);
  }
  ctx.fillStyle=t.dark;
  ctx.fillRect(x-6*u,y,w,3*u);
  if(!back)ctx.fillRect(x-4*u,y+2*u,3.5*u,4*u);
  ctx.fillStyle=t.primary;
  ctx.fillRect(x-5.5*u,y+.4*u,11*u,2*u);
  if(!back)ctx.fillRect(x-3.5*u,y+2*u,2.5*u,3.6*u);
  ctx.fillStyle=t.hat==='santa'?t.light:t.accent;
  if(!back)ctx.fillRect(x-3.5*u,y+4*u,2.5*u,.8*u);
  ctx.fillRect(x+2*u,y+.4*u,u,2*u);
  ctx.fillStyle=t.secondary;
  ctx.fillRect(x-4*u,y+.4*u,3*u,2*u);
}

export function paintOwnerOutfit(ctx:CanvasRenderingContext2D,t:HolidayTheme,fx:number,fy:number,scale:number,seated:boolean){
  ctx.save();
  ctx.translate(fx,fy);
  ctx.scale(scale,scale);
  hat(ctx,t,0,seated?-31:-48,28,17);
  scarf(ctx,t,0,seated?-14:-32,19);
  ctx.restore();
}

// Called inside the existing actor transform, before hands, props, name and
// occluders. The native silhouette, walk, anchor and hit area are unchanged.
export function paintBotOutfit(ctx:CanvasRenderingContext2D,t:HolidayTheme,key:string,x:number,y:number,size:number,outline?:string){
  if(size<12)return;
  if(key==='custom'){
    // Imported portraits have unknown face bounds. Decorate only the frame.
    ctx.save();
    hat(ctx,t,x+size*.81,y+size*.16,size*.29,size*.16);
    ctx.restore();
    return;
  }
  const slash=key.lastIndexOf('/');
  const id=key.slice(key.lastIndexOf('/',slash-1)+1,slash) as CharacterId;
  if(!Object.hasOwn(fits,id))return;
  const rear=key.includes('#Up')||key.endsWith('/sit-back.png');
  const down=key.includes('#Down');
  const [cx,brim,w,nx,ny,nw]=fits[id][rear?2:key.endsWith('/sit.png')?1:0];
  const shift=down&&id!=='worker_helper'?(id==='cve'||id==='internal_tools'||id==='personal_assist'?-6:6):0;
  const collar=size>=24;
  const paint=(target:CanvasRenderingContext2D)=>{
    // Rear-facing sprites have no eyes under the brim. Bring the wool edge
    // down the back of the head while keeping the crown below the monitor.
    const foot=brim+(rear?5:down?2:0);
    const width=rear?w*1.2:w;
    hat(target,t,cx+shift,foot,width,Math.min(width*.6,foot-1),outline);
    if(collar)scarf(target,t,nx+shift,ny+(down?1:0),nw,rear);
  };
  const doc=ctx.canvas?.ownerDocument;
  if(doc){
    let cache=wardrobe.get(ctx);
    if(cache?.theme!==t){
      cache={theme:t,patches:new Map()};
      wardrobe.set(ctx,cache);
    }
    const slot=key.replace(/(#Up|#Down)[01]$/, '$1')+'|'+(outline??'')+'|'+Number(collar);
    let patch=cache.patches.get(slot);
    if(!patch){
      patch=doc.createElement('canvas');
      patch.width=144;
      patch.height=120;
      const target=patch.getContext('2d');
      if(target){
        paint(target);
        if(cache.patches.size>=64)cache.patches.clear();
        cache.patches.set(slot,patch);
      }else patch=undefined;
    }
    if(patch){
      ctx.drawImage(patch,x,y,size,size*120/144);
      return;
    }
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/144,size/144);
  paint(ctx);
  ctx.restore();
}
