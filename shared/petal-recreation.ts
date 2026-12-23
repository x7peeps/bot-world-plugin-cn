import {fixtureAt,fixtureDelta,isOfficeFixtureId} from './office-fixture-placement.ts';
import {facilitySeats,isSharedFitness} from './facility-seats.ts';
import { OFFICE_ACTIVITIES } from './i18n-office-activities.ts';
import type { OfficeInteractions, OfficePoint, OfficeScreen, OfficeZoneInteraction } from './assets-catalog.ts';
import type { UiLocale } from '../src/types.ts';

export const PETAL_FACILITIES = ['tea','books','sofa','stretch','cycle','arcade','dumbbell','yoga'] as const;
export type PetalFacility = OfficeZoneInteraction;
export const PETAL_OWNER_TIME: Record<PetalFacility,number> = {
  tea:6.3, books:7.0, sofa:7.6, stretch:6.7, yoga:6.7, dumbbell:7.5, cycle:8.2, arcade:10.2,
};
export const PETAL_FACILITY_HITS: Record<PetalFacility,OfficeScreen> = {
  tea:[936,367,260,104], books:[664,253,170,129], sofa:[1048,635,137,74],
  yoga:[955,198,89,115], stretch:[1052,198,93,115], dumbbell:[1032,112,206,80],
  cycle:[1153,198,133,111], arcade:[1150,517,69,76],
};
export function petalFacilityLabel(k:PetalFacility, locale:UiLocale):string {return OFFICE_ACTIVITIES[locale].facilities[k];}

export function petalFacilityAt(x:number,y:number,geometry?:OfficeInteractions):PetalFacility|undefined {
  return PETAL_FACILITIES.find(k=>{
    const [px,py,w,h]=PETAL_FACILITY_HITS[k];
    const [dx,dy]=geometry?.fixtures&&isOfficeFixtureId(k)?fixtureDelta(k,fixtureAt(geometry.fixtures,k)):[0,0];
    return x>=px+dx&&y>=py+dy&&x<=px+dx+w&&y<=py+dy+h;
  });
}

export function petalOwnerFoot(o:OfficeInteractions, k:PetalFacility):OfficePoint {
  return o.spots[k].hostFoot ?? o.spots[k].foot;
}

export function petalFacilityBusy(owner:PetalFacility|undefined, visiting:string|readonly string[]|undefined,k:PetalFacility):boolean {
  if(k==='arcade'||isSharedFitness(k))return Array.isArray(visiting)
    ? visiting.filter(id=>id===k).length>=2 : false;
  return (owner===k || (typeof visiting==="string"?visiting===k:!!visiting?.includes(k)));
}

export type PetalSocial = {
  kind:'coffee'|'high_five'; from:OfficePoint; to:OfficePoint; botId:string; age:number;
};

export function requestOfficeFacility(
  owner:import('./owner-avatar.ts').OwnerAvatarController,motion:import('./motion.ts').MotionDirector,
  snapshot:import('../src/types.ts').WorldSnapshot,g:OfficeInteractions,kind:PetalFacility,explicitInterrupt=false,
):'started'|'occupied'|'current'|'unavailable'{
  if(!PETAL_FACILITIES.includes(kind))return 'unavailable';
  if(owner.facility===kind)return 'current';
  if(isSharedFitness(kind)){
    const used=new Set(motion.officeVisits.filter(v=>v.kind===kind&&(v.phase!=='inbound'||v.time<.35)).map(v=>v.slot??0));
    const slots=facilitySeats(kind,g),slot=slots.findIndex((_,i)=>!used.has(i));
    if(slot<0)return 'occupied';
    if(!owner.visitFacility(kind,slots[slot],slot,()=>motion.reserveStudioFacility(),explicitInterrupt))return 'unavailable';
    motion.reserveStudioFacility(kind,slot);
    return 'started';
  }
  if(kind==='sofa'&&motion.officeVisits.some(v=>v.kind==='sofa'&&v.longSleep)){
    const slots=facilitySeats(kind,g);
    const busy=new Set(motion.officeVisits.filter(v=>v.kind===kind&&!v.waking&&(v.phase!=='inbound'||v.time<.35)).map(v=>v.slot??0));
    const slot=[1,0,2].find(i=>slots[i]&&!busy.has(i));
    if(slot===undefined)return 'occupied';
    if(!owner.visitFacility(kind,slots[slot],slot,()=>motion.reserveStudioFacility(),explicitInterrupt))return 'unavailable';
    motion.reserveStudioFacility(kind,slot);return 'started';
  }
  if(petalFacilityBusy(owner.facility,motion.officeVisits.map(v=>v.kind),kind))return 'occupied';
  if(kind==='arcade' && motion.officeVisits.some(v=>v.kind==='arcade' && v.slot===1 && v.phase!=='inbound'))return 'occupied';
  if(!owner.visitFacility(kind,petalOwnerFoot(g,kind),0,undefined,explicitInterrupt))return 'unavailable';
  if(kind==='arcade')motion.invitePetalArcade(snapshot);
  return 'started';
}

/** Shared by editor, panel, and the Canvas verification host. Return true when the tap hit a facility. */
export function handlePetalFacilityTap(
  owner:import('./owner-avatar.ts').OwnerAvatarController,motion:import('./motion.ts').MotionDirector,
  snapshot:import('../src/types.ts').WorldSnapshot, g:OfficeInteractions, x:number, y:number,
):boolean {
  const kind=petalFacilityAt(x,y,g);
  if(!kind)return false;
  requestOfficeFacility(owner,motion,snapshot,g,kind);
  return true;
}
