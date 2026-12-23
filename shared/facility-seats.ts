import {fixtureAt,fixtureShift,fixtureDelta,isOfficeFixtureId} from './office-fixture-placement.ts';
import type { OfficeInteractions, OfficePoint } from './assets-catalog.ts';
import type { PetalFacility } from './petal-recreation.ts';

export const FITNESS_FACILITIES=['cycle','yoga','stretch','dumbbell'] as const;
type FitnessFacility=typeof FITNESS_FACILITIES[number];
export function isSharedFitness(k:PetalFacility):k is FitnessFacility{
  return (FITNESS_FACILITIES as readonly PetalFacility[]).includes(k);
}
export function fitnessEquipment(k:FitnessFacility,g:OfficeInteractions,slot=0):OfficePoint|undefined{
  if(k==='cycle')return [g.spots.cycle.prop,shiftSeat(g,'cycle',[1250,224])][slot];
  return facilitySeats(k,g)[slot];
}
const shiftSeat=(g:OfficeInteractions,id:PetalFacility,p:OfficePoint)=>g.fixtures&&isOfficeFixtureId(id)?fixtureShift(p,fixtureDelta(id,fixtureAt(g.fixtures,id))):p;
/** Stable indices let arrivals reserve their own seat and keep it when a neighbour leaves. */
export function facilitySeats(kind: PetalFacility, g: OfficeInteractions): readonly OfficePoint[] {
  const { foot, hostFoot } = g.spots[kind];
  switch (kind) {
    case 'tea': return [foot, [1100,505], [1173,496]];
    case 'sofa': return [foot, hostFoot ?? shiftSeat(g,kind,[1164,718]), shiftSeat(g,kind,[1077,720])];
    case 'books': return [foot, hostFoot ?? shiftSeat(g,kind,[785,399]), shiftSeat(g,kind,[687,403])];
    case 'arcade': return hostFoot ? [foot, hostFoot] : [foot];
    case 'dumbbell': return [foot,shiftSeat(g,kind,[1053,173])];
    case 'cycle': return [foot,shiftSeat(g,kind,[1250,249])];
    case 'yoga': return [foot,shiftSeat(g,kind,[974,222])];
    case 'stretch': return [foot,shiftSeat(g,kind,[1077,222])];
    // Each mat and the bike has its own physical contact points.
    default: return [foot];
  }
}
