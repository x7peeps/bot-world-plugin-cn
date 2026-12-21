import { DESK_KEEPSAKE_IDS,isValidDeskKeepsake,type DeskKeepsake } from '../src/desk-keepsakes.ts';
import { isSafeKey,type BotRpgProfile,type DeskPropId,type UiLocale } from '../src/types.ts';
import type { OfficePoint,ThemeConfig } from './assets-catalog.ts';
import type { StageLayout } from './motion.ts';
import { petalFloorSegmentClear } from './map-navigation.ts';

export type DeskOrnament=DeskKeepsake|'side_monitor'|'cat_plush'|'gold_trophy';
export const RPG_DESK_ORNAMENT: Readonly<Record<Exclude<DeskPropId,'none'>,DeskOrnament>>={
  rubber_duck:'duck',mini_plant:'sprout',mech_keyboard:'keyboard',dual_monitor:'side_monitor',
  cat_plush:'cat_plush',gold_trophy:'gold_trophy',
};
type Bounds=readonly [number,number,number,number];
export type DeskOrnamentSpot={id:DeskOrnament;x:number;y:number;size:number};
export type DeskDisplay={items:readonly DeskOrnamentSpot[];shelf?:{x:number;y:number;width:number}};
type Selection={rpg?:DeskOrnament;role?:DeskKeepsake};

const names:Record<UiLocale,readonly string[]>={
 'zh-CN':['小黄鸭','键盘','相机','胶片','耳机','黑胶','工具箱','路由器','放大镜','剪报笔记','调色板','色卡','咖啡杯','小盆栽'],
 en:['Rubber duck','Keyboard','Camera','Film','Headphones','Record','Toolbox','Router','Magnifier','Scrapbook','Palette','Swatches','Coffee cup','Sprout'],
 ko:['고무 오리','키보드','카메라','필름','헤드폰','레코드','공구함','라우터','돋보기','스크랩북','팔레트','색상표','커피잔','새싹'],
};
export function deskKeepsakeName(id:DeskKeepsake,locale:UiLocale):string {
 return names[locale][DESK_KEEPSAKE_IDS.indexOf(id)]??id;
}

const pair=(x:number,y:number,a?:number,b?:number):readonly OfficePoint[]=>
  a===undefined||b===undefined?[[x,y]]:[[x,y],[a,b]];

// Measured open tabletop patches, not the old foot + role badge offset.
// A missing patch means that the authored seat is actually in open space.
const CLASSIC_SURFACES:Partial<Record<ThemeConfig['id'],ReadonlyArray<readonly OfficePoint[]>>> = {
  cozy_cafe:[
    pair(352,368,397,413),pair(456,254,570,280),pair(163,463,237,495),pair(705,320,684,341),
    pair(745,444,815,448),pair(386,577,411,612),pair(521,503,641,524),pair(761,643,844,643),
    pair(641,708,710,698),[],pair(390,397,418,409),[],pair(465,613,518,594),pair(612,552,651,538),
  ],
  corporate_office:[
    pair(478,243,556,267),pair(858,414,914,442),pair(343,463,374,491),pair(668,327,586,297),
    pair(110,382,155,400),pair(615,393,552,433),pair(408,495,455,508),pair(1027,471,953,443),
    pair(777,622,840,640),pair(595,585,664,610),pair(497,457,547,434),[],
    pair(738,574,778,601),[],
  ],
  cyber_ops:[
    pair(472,237,550,268),pair(645,321,603,294),pair(108,375,123,394),pair(364,490,429,496),
    pair(610,395,548,439),pair(863,409,949,451),pair(1047,472,1000,452),pair(601,583,682,617),
    pair(759,623,847,640),[],pair(738,574,774,602),[],[],[],
  ],
};

const overlaps=(a:Bounds,b:Bounds)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export const deskOrnamentInk=(o:DeskOrnamentSpot):Bounds=>[o.x-13*o.size,o.y-16*o.size,26*o.size,21*o.size];

export function deskSelection(role:DeskKeepsake|undefined,equipped:DeskPropId|undefined):Selection{
  const rpg=equipped&&equipped!=='none'&&Object.hasOwn(RPG_DESK_ORNAMENT,equipped)?RPG_DESK_ORNAMENT[equipped]:undefined;
  // XP equipment can repeat the same object in a bot's role collection. Display it once.
  return {rpg,role:role!==rpg&&isValidDeskKeepsake(role)?role:undefined};
}

export type ExhibitPlacement='table'|'shelf'|'stored'|'unknown';
export type DeskExhibit={role?:ExhibitPlacement;xp?:ExhibitPlacement;shared:boolean};

/** Undefined means live but unplaced; null means the underlying placement is deliberately not shown. */
export function deskExhibit(role:DeskKeepsake|undefined, equipped:DeskPropId|undefined,
    display:DeskDisplay|undefined|null):DeskExhibit {
  const chosen=deskSelection(role,equipped), gift=isValidDeskKeepsake(role)?role:undefined;
  const state=(id:DeskOrnament|undefined):ExhibitPlacement|undefined=>{
    if(!id)return;
    if(display===null)return 'unknown';
    return display?.items.some(item=>item.id===id)?display.shelf?'shelf':'table':'stored';
  };
  return {role:state(gift),xp:state(chosen.rpg),shared:gift!==undefined&&gift===chosen.rpg};
}

/** Use one stage view of both stores. No migration or write-back of XP or identity awards. */
export function buildDeskDisplays(
  theme:ThemeConfig,layout:StageLayout,roles:Readonly<Record<string,DeskKeepsake>>|undefined,
  profiles:Readonly<Record<string,BotRpgProfile>>|undefined,useArtwork=true,
):Map<string,DeskDisplay>{
  const result=new Map<string,DeskDisplay>();
  if(!roles&&!profiles)return result;
  const petal=theme.id==='startup_office',visibleScreens=useArtwork&&theme.officeInteractions
    ? [...theme.officeInteractions.screens,theme.officeInteractions.bossScreen] : [];
  const bodies:Bounds[]=[];
  for(const d of layout.botDesks.values()){
    const r=petal?23:26;
    bodies.push([d.x-r,d.y-(petal?55:67),r*2,petal?63:76]);
    if(petal)bodies.push([d.x-23,d.y-13,46,14]);
  }
  for(const d of layout.workerSeats.values())bodies.push([d.x-10,d.y-(petal?29:40),20,petal?34:46]);
  const occupied:Bounds[]=[...visibleScreens,...bodies];
  const safe=(mask:Bounds)=>mask[0]>28&&mask[1]>82&&mask[0]+mask[2]<theme.designSize[0]-26&&
    mask[1]+mask[3]<theme.designSize[1]-14&&!occupied.some(b=>overlaps(mask,b));
  for(const [bot,d] of layout.botDesks){
    if(!isSafeKey(bot))continue;
    const pick=deskSelection(roles&&Object.hasOwn(roles,bot)?roles[bot]:undefined,
      profiles&&Object.hasOwn(profiles,bot)?profiles[bot].equippedProp:undefined);
    if(!pick.role&&!pick.rpg)continue;
    let anchors:readonly OfficePoint[]=[];
    if(useArtwork&&petal&&d.keepsakePoint&&d.screen){
      const [x,y]=d.keepsakePoint;
      // Two mirrored positions on each actual Petal desktop. Both stay outside screen and chair ink.
      anchors=[[x,y],[d.x-(x-d.x)-4,y-3]];
    } else if(useArtwork&&!petal) {
      const s=theme.botDesks[d.slot];
      if(s?.x===d.x&&s.y===d.y)anchors=CLASSIC_SURFACES[theme.id]?.[d.slot]??[];
    }
    const front=pick.rpg??pick.role!;
    const ordered=pick.role&&pick.rpg&&petal?[pick.role,pick.rpg]:
      pick.role&&pick.rpg?[pick.rpg,pick.role]:[front];
    const size=petal?.73:.71;
    const proposed=anchors.map(([x,y])=>({id:front,x,y,size})).filter(o=>safe(deskOrnamentInk(o)));
    const surface:DeskOrnamentSpot[]=[];
    for(const id of proposed.length===1?[front]:ordered){
      const anchor=proposed.find(o=>safe(deskOrnamentInk(o)));
      if(!anchor)break;
      surface.push({...anchor,id});
      occupied.push(deskOrnamentInk(anchor));
    }
    if(surface.length){result.set(bot,{items:surface});continue;}

    // A free placement or an overflow with no painted desktop receives a grounded compact shelf.
    const preferred=d.workerOffset[0]<0?1:-1;
    const items=ordered.length===2?[front,ordered.find(id=>id!==front)!]:[front];
    let display:DeskDisplay|undefined;
    for(const count of items.length===2?[2,1]:[1]){
      const w=count===2?45:28;
      for(const side of [preferred,-preferred])for(const shift of [43,52,62,73,85,33,21]) {
        if(display)break;
        for(const dy of [-27,-22,-16,5,17,24]){
          const x=d.x+side*shift,y=d.y+dy;
          if(!safe([x-w/2-1,y-14,w+2,27]))continue;
          if(petal&&useArtwork&&(!petalFloorSegmentClear([x-w/2,y+12],[x+w/2,y+12])||
              theme.officeNavigation?.workLanes.some(ly=>Math.abs(y+12-ly)<4)||
              Math.abs(x-(theme.officeNavigation?.spineX??-600))<w/2+7))continue;
          const spots=items.slice(0,count).map((id,i)=>({id,x:x+(i-(count-1)/2)*21,y,size:.72}));
          if(spots.some(o=>!safe(deskOrnamentInk(o))))continue;
          display={items:spots,shelf:{x,y,width:w}};
          occupied.push([x-w/2-1,y-14,w+2,27]);
          break;
        }
      }
      if(display)break;
    }
    if(display)result.set(bot,display);
    // A custom point explicitly parked among other actors can have no safe platform.
    // Its props stay in both collections, rather than drawing over a person or screen.
  }
  return result;
}
