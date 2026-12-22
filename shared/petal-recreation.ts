import type { OfficeInteractions, OfficePoint, OfficeScreen, OfficeZoneInteraction } from './assets-catalog.ts';
import type { UiLocale } from '../src/types.ts';

export const PETAL_FACILITIES = ['tea','books','sofa','stretch','cycle','arcade','dumbbell','yoga'] as const;
export type PetalFacility = OfficeZoneInteraction;
export const PETAL_OWNER_TIME: Record<PetalFacility,number> = {
  tea:6.3, books:7.0, sofa:7.6, stretch:6.7, yoga:6.7, dumbbell:7.5, cycle:8.2, arcade:10.2,
};
export const PETAL_FACILITY_HITS: Record<PetalFacility,OfficeScreen> = {
  tea:[936,367,260,104], books:[664,253,170,129], sofa:[1048,635,137,74],
  yoga:[955,198,89,115], stretch:[1052,198,93,115], dumbbell:[1110,124,128,67],
  cycle:[1153,198,84,111], arcade:[1150,517,69,76],
};
const labels:Record<UiLocale,Readonly<Record<PetalFacility,string>>> = {
  'zh-CN':{tea:'咖啡机',books:'书架',sofa:'沙发',stretch:'瑜伽垫（右）',yoga:'瑜伽垫（左）',dumbbell:'哑铃架',cycle:'动感单车',arcade:'双人游戏机'},
  en:{tea:'Coffee bar',books:'Bookshelf',sofa:'Sofa',stretch:'Yoga mat (right)',yoga:'Yoga mat (left)',dumbbell:'Dumbbell rack',cycle:'Spin bike',arcade:'Two-player arcade'},
  ko:{tea:'커피 머신',books:'책장',sofa:'소파',stretch:'요가 매트 (오른쪽)',yoga:'요가 매트 (왼쪽)',dumbbell:'덤벨 랙',cycle:'실내 자전거',arcade:'2인용 게임기'},
};

export function petalFacilityLabel(k:PetalFacility, locale:UiLocale):string {return labels[locale][k];}

export function petalFacilityAt(x:number,y:number):PetalFacility|undefined {
  return PETAL_FACILITIES.find(k=>{
    const [px,py,w,h]=PETAL_FACILITY_HITS[k];
    return x>=px&&y>=py&&x<=px+w&&y<=py+h;
  });
}

export function petalOwnerFoot(o:OfficeInteractions, k:PetalFacility):OfficePoint {
  return o.spots[k].hostFoot ?? o.spots[k].foot;
}

export function petalFacilityBusy(owner:PetalFacility|undefined, visiting:string|readonly string[]|undefined,k:PetalFacility):boolean {
  if(k==='arcade')return Array.isArray(visiting) && visiting.filter(id=>id==='arcade').length>=2;
  return (owner===k || (typeof visiting==="string"?visiting===k:!!visiting?.includes(k)));
}

export type PetalSocial = {
  kind:'coffee'|'high_five'; from:OfficePoint; to:OfficePoint; botId:string; age:number;
};

export function requestOfficeFacility(
  owner:import('./owner-avatar.ts').OwnerAvatarController,motion:import('./motion.ts').MotionDirector,
  snapshot:import('../src/types.ts').WorldSnapshot,g:OfficeInteractions,kind:PetalFacility,
):'started'|'occupied'|'current'|'unavailable'{
  if(!PETAL_FACILITIES.includes(kind))return 'unavailable';
  if(owner.facility===kind)return 'current';
  if(petalFacilityBusy(owner.facility,motion.officeVisits.map(v=>v.kind),kind))return 'occupied';
  if(kind==='arcade' && motion.officeVisits.some(v=>v.kind==='arcade' && v.slot===1 && v.phase!=='inbound'))return 'occupied';
  if(!owner.visitFacility(kind,petalOwnerFoot(g,kind)))return 'unavailable';
  if(kind==='arcade')motion.invitePetalArcade(snapshot);
  return 'started';
}

/** Shared by editor, panel, and the Canvas verification host. Return true when the tap hit a facility. */
export function handlePetalFacilityTap(
  owner:import('./owner-avatar.ts').OwnerAvatarController,motion:import('./motion.ts').MotionDirector,
  snapshot:import('../src/types.ts').WorldSnapshot, g:OfficeInteractions, x:number, y:number,
):boolean {
  const kind=petalFacilityAt(x,y);
  if(!kind)return false;
  requestOfficeFacility(owner,motion,snapshot,g,kind);
  return true;
}
