import type { HolidayId } from './holiday-calendar.ts';

export type HolidayTheme = {
  id: HolidayId;
  primary: string;
  secondary: string;
  accent: string;
  light: string;
  dark: string;
  hat: 'santa' | 'cap' | 'flower' | 'crown' | 'bow' | 'leaf' | 'moon' | 'witch' | 'party';
  motif: string;
};

// Original 11 x 11 stamps. P = coat, S = trim, A = highlight, L = light, D = ink.
// Keep shapes readable against the daytime wall as well as the midnight office.
const stamps = {
  gift: [
    '..DDD.DDD..',
    '.DAALDLAAD.',
    '.DDAALAADD.',
    'DDDDDDDDDDD',
    'DLPPPAAPPAD',
    'DPPPPAAPPPD',
    'DDDDDAADDDD',
    '.DLSSAASSD.',
    '.DLSSAASSD.',
    '.DSSSAASSD.',
    '.DDDDDDDDD.',
  ],
  fireworks: [
    '.P...A...S.',
    '..P..L..S..',
    '...L...L...',
    '....A.A....',
    '...AALAA...',
    'SL.LLLLL.LP',
    '...AALAA...',
    '..S.A.A.P..',
    '.S...L...P.',
    'P....A....S',
    '.....A.....',
  ],
  lantern: [
    '.....D.....',
    '...DAAAD...',
    '..DDDDDDD..',
    '.DPLPAPPPD.',
    '.DPLPAPPPD.',
    '.DPPPPPPSD.',
    '.DSPPPPPPD.',
    '..DDDDDDD..',
    '...DAAAD...',
    '.....D.....',
    '....AAA....',
  ],
  luckyPouch: [
    '..DD...DD..',
    '..DSDDDSD..',
    '...DPPPD...',
    '..AADADAA..',
    '..DDDADDD..',
    '.DLPPAPPPD.',
    'DLPPAALAPPD',
    'DPPPAAASSSD',
    'DSPPPAPSSD.',
    '.DSSSSSSD..',
    '..DDDDDD...',
  ],
  riceBallBowl: [
    '...A...S...',
    '..L...L....',
    '....DDD....',
    '.DDDALLDDD.',
    'DLLLDDDLLLD',
    'DLLAALLALLD',
    'DDDDDDDDDDD',
    '.DSSPPPPPD.',
    '..DPPPPPD..',
    '...DDDDD...',
    '...DSSSD...',
  ],
  heart: [
    '...........',
    '.DDD...DDD.',
    'DPLPDDDPAPD',
    'DLPPLPPPPPD',
    'DLPPPPPPPSD',
    'DPPPPPPPSSD',
    '.DPPPPPSSD.',
    '..DPPPSSD..',
    '...DPSSD...',
    '....DSD....',
    '.....D.....',
  ],
  tulip: [
    '.DD..D..DD.',
    '.DADDPDPPD.',
    '.DALPPPPPD.',
    '.DAPPPPSSD.',
    '..DAPPPPD..',
    '...DDDDD...',
    '.....S..SSS',
    'SSS..S.SSD.',
    '.DSS.SSSD..',
    '..DSSS.....',
    '.....D.....',
  ],
  globe: [
    '...DDDDD...',
    '..DLLSSSD..',
    '.DPLPSSAAD.',
    'DPPPPASSASD',
    'DSSAAPPPPSD',
    'DSSSAPPPPDD',
    'DPSSPPPALSD',
    'DPPSSPPSSSD',
    '.DPPSPPPDD.',
    '..DPPPPPD..',
    '...DDDDD...',
  ],
  hammer: [
    '....DDDD...',
    '...DLLLSD..',
    '..DDDSSSSDD',
    '....DDSSSLD',
    '....DADDSLD',
    '...DAPD.DD.',
    '..DAPD.....',
    '.DAPD......',
    'DPPD.......',
    'DPD........',
    '.D.........',
  ],
  pinwheel: [
    '.....DDDDD.',
    '.....DAAAD.',
    '.D...DAAD..',
    '.DD..DAD...',
    '.DPDDDD....',
    '.DPPDLDDDDD',
    '.DDDDDDSSSD',
    '...DSD.DSSD',
    '..DSSD..DSD',
    '.DSSDD...DD',
    '.DDDDD.....',
  ],
  kite: [
    '.....D.....',
    '....DAD....',
    '...DPALD...',
    '..DPPALSD..',
    '.DAAAAAAAD.',
    '..DSSAPPD..',
    '...DSAPD...',
    '....DAD....',
    '.....D..A.A',
    '......DDDA.',
    '........A.A',
  ],
  riceDumpling: [
    '.....D.....',
    '....DLD....',
    '...DLLLD...',
    '..DSLLLAD..',
    '..DSSAADPD.',
    '.DASSDPPPD.',
    '.DPAAPPPSPD',
    'DPPPADSSSSD',
    'DPPPAASSSSD',
    '.DDDAADDDD.',
    '....A.A....',
  ],
  magpie: [
    '.......DDD.',
    '......DSPD.',
    '.....DSDLPA',
    '....DDSSPD.',
    '...DSLLLSD.',
    '..DSLLLALD.',
    '.DSPPPALD..',
    'DSPPDLLD...',
    'DPPD.DD....',
    'DPD.AAA....',
    'DD.........',
  ],
  mooncake: [
    '...DDDDD...',
    '.DDALALADD.',
    '.DLPPPPPAD.',
    'DAPAADAAPAD',
    'DLPADADAPLD',
    'DAPAADAAPAD',
    '.DLPAPPPLD.',
    '.SDDALADDS.',
    '.DSSDDDSSD.',
    '..DSSSSSD..',
    '...DDDDD...',
  ],
  persimmon: [
    '.....DD....',
    '..SSSD.SS..',
    '.DASSSSSAD.',
    'DALLSPSPPPD',
    'DALLPPPPPPD',
    'DAPPPPPPPPD',
    'DAPPPPPPPPD',
    'DPPPPPPPPPD',
    '.DPPPPPPPD.',
    '..DDPPPDD..',
    '....DDD....',
  ],
  peony: [
    '...DD.DD...',
    '.DDLPDLPDD.',
    'DLPPLLPPLPD',
    'DPPDDPDDPPD',
    '.DPLAAALPD.',
    'DLPAAALAPLD',
    'DPPDAAADPPD',
    '.DPLDPDLDD.',
    '..DDPPPDD..',
    'SSSSDDDSSSS',
    '.SSS...SSS.',
  ],
  hibiscus: [
    '....DDD....',
    '...DLPPD...',
    '...DLPPD...',
    'DLLPPSPPPLD',
    'DPPPSAAAPLD',
    '.DPSSASPPD.',
    '..DPPSSPD..',
    '.DLPPSPPPD.',
    '.DPPPDPPPD.',
    '..DDD.DDD..',
    '...........',
  ],
  openBook: [
    '...........',
    '.DDD...DDD.',
    'DLLLDDDALLD',
    'DLLLLDLLLLD',
    'DLAALDLAALD',
    'DLLLLDLLLLD',
    'DLAALDLAALD',
    'DLLLLDLLLLD',
    'DPPPDLDSSSD',
    '.DDDPPPDDD.',
    '....DDD....',
  ],
  sparkler: [
    '..A..P..S..',
    '...A.P.S...',
    '.S..ALA..P.',
    '..PAALLAP..',
    'SAALLLLLAAS',
    '..PAALLAP..',
    '.S..ALA..P.',
    '...A.D.S...',
    '..P..D..S..',
    '.....D.....',
    '.....D.....',
  ],
  pumpkin: [
    '.....DD....',
    '.....DSDSS.',
    '.DDDDDSSDD.',
    'DALPPDPPPAD',
    'DAPPAPPPPPD',
    'DPDDPPPDDPD',
    'DPPPPDPPPPD',
    'DPDPPPPPDPD',
    '.DPDDDDDAD.',
    '.DPPADPPPD.',
    '..DDD.DDD..',
  ],
  mapleLeaf: [
    '.....D.....',
    '....DAD....',
    '..D.DAD.D..',
    '..DPDADPD..',
    'D.DPPAPPP.D',
    'DAPPPAAPPAD',
    '.DPPAAPPAD.',
    '..DSPAPSD..',
    '.DDSSADDDD.',
    '.....D.....',
    '.....D.....',
  ],
  clock: [
    '.DDD...DDD.',
    'DPPADDDAPPD',
    'DPDALDLADPD',
    '.DALLDLLAD.',
    'DALLLDLLLAD',
    'DADLLDDLDAD',
    'DALLLLLDLAD',
    '.DALLLLLAD.',
    '..DAADAAD..',
    '..DPDDDPD..',
    '.DD.....DD.',
  ],
  toolbox: [
    '...DDDDD...',
    '..DSLLLSD..',
    '..DD...DD..',
    '.DDDDDDDDD.',
    'DAPPPPPPPPD',
    'DPPPLLLPPPD',
    'DDDDALADDDD',
    'DPPPDADPPPD',
    'DPPPPPPPPSD',
    'DSSSSSSSSSD',
    '.DDDDDDDDD.',
  ],
} as const;

function theme(id: HolidayId, motif: keyof typeof stamps, hat: HolidayTheme['hat'],
  primary: string, secondary: string, accent: string, light: string, dark: string): HolidayTheme {
  return {id, motif, hat, primary, secondary, accent, light, dark};
}

export const HOLIDAY_ART: Record<HolidayId,HolidayTheme> = {
  christmas: theme('christmas','gift','santa','#d6384c','#168569','#ffc653','#fff4de','#432639'),
  newYear: theme('newYear','fireworks','party','#6965ed','#00bbcb','#ffb731','#fff6cd','#292451'),
  lunarNewYear: theme('lunarNewYear','lantern','cap','#e73c32','#ab1d38','#ffbc38','#fff2c7','#531e33'),
  seollal: theme('seollal','luckyPouch','bow','#e35685','#258fa3','#ffce56','#fff1d3','#40224e'),
  lantern: theme('lantern','riceBallBowl','moon','#b62d53','#ef6651','#ffcb65','#fff6e3','#562132'),
  valentine: theme('valentine','heart','bow','#fc4c77','#bd235e','#ffac97','#fff8ed','#63203e'),
  women: theme('women','tulip','flower','#ac58cf','#238575','#ff97b7','#ffefd8','#432153'),
  earth: theme('earth','globe','leaf','#2988eb','#51ba70','#bcdd63','#e5fffd','#163850'),
  labor: theme('labor','hammer','cap','#ec563b','#6f90ac','#ffb349','#fff0d8','#29293e'),
  children: theme('children','pinwheel','crown','#fd586f','#21bba3','#ffd247','#fffad2','#273552'),
  childrenKR: theme('childrenKR','kite','party','#e74d79','#35b3c9','#ffce41','#fff7dc','#382d58'),
  dragonBoat: theme('dragonBoat','riceDumpling','leaf','#41a561','#146b50','#ffc65e','#fff5d4','#153e39'),
  qixi: theme('qixi','magpie','moon','#5966d2','#39418e','#ffb746','#ffecf4','#26194a'),
  midAutumn: theme('midAutumn','mooncake','moon','#d88232','#a94a31','#ffce64','#fff2b1','#502342'),
  chuseok: theme('chuseok','persimmon','leaf','#f47b33','#448255','#ffba51','#ffefd5','#4f2b2a'),
  national: theme('national','peony','flower','#e23450','#23856b','#ffbd43','#ffd7be','#661e41'),
  liberation: theme('liberation','hibiscus','flower','#f899c2','#b52868','#ffce47','#fff4e4','#602443'),
  hangul: theme('hangul','openBook','cap','#3885ac','#dd5348','#c59658','#fff0cb','#2a3348'),
  independence: theme('independence','sparkler','party','#3772df','#e25352','#ffbc4b','#fff5de','#182a60'),
  halloween: theme('halloween','pumpkin','witch','#ff8434','#5eb368','#ffce52','#fff6be','#381e50'),
  thanksgiving: theme('thanksgiving','mapleLeaf','leaf','#dd5734','#a73926','#ffbd41','#fff0c4','#542536'),
  eve: theme('eve','clock','crown','#5052b8','#9548c5','#eeb94b','#fff7dc','#1b2346'),
  usLabor: theme('usLabor','toolbox','cap','#da5443','#437993','#fbb544','#fff8d4','#273043'),
};

// Coalesce solid blocks once. Compute aligned shared edges at paint time to
// avoid seams when the camera scale is fractional. No per-frame asset decode.
type Rect = readonly [number, number, number, number];
type Layer = { ink: keyof Pick<HolidayTheme,'primary'|'secondary'|'accent'|'light'|'dark'>; rects: Rect[] };
const keys = {P:'primary',S:'secondary',A:'accent',L:'light',D:'dark'} as const;
const layers = new Map<string,Layer[]>();
for(const [name,rows] of Object.entries(stamps)){
  const byInk:Layer[]=[];
  for(const token of Object.keys(keys) as (keyof typeof keys)[]){
    const rects: Rect[]=[];
    for(let y=0;y<rows.length;y++){
      const row=rows[y];
      for(let x=0;x<row.length;){
        if(row[x]!==token){x++;continue;}
        const left=x;
        while(row[x]===token)x++;
        const above=rects.findIndex(r=>r[0]===left && r[2]===x && r[3]===y);
        if(above<0)rects.push([left,y,x,y+1]);
        else rects[above]=[left,rects[above][1],x,y+1];
      }
    }
    if(rects.length)byInk.push({ink:keys[token],rects});
  }
  layers.set(name,byInk);
}

export function paintHolidayIcon(ctx:CanvasRenderingContext2D,theme:HolidayTheme,x:number,y:number,size:number):void{
  const art=layers.get(theme.motif);
  if(!art || !Number.isFinite(size) || size<1)return;
  const side=Math.round(size), scale=side/11;
  const ox=Math.round(x-side/2), oy=Math.round(y-side/2);
  const old=ctx.fillStyle;
  for(const layer of art){
    ctx.fillStyle=theme[layer.ink];
    for(const rect of layer.rects){
      const left=Math.round(rect[0]*scale),top=Math.round(rect[1]*scale);
      const width=Math.round(rect[2]*scale)-left,height=Math.round(rect[3]*scale)-top;
      if(width && height)ctx.fillRect(ox+left,oy+top,width,height);
    }
  }
  ctx.fillStyle=old;
}
