import type { OfficeInteractions, OfficePoint } from './assets-catalog.ts';
import type { PetalFacility } from './petal-recreation.ts';

/** Stable indices let arrivals reserve their own seat and keep it when a neighbour leaves. */
export function facilitySeats(kind: PetalFacility, g: OfficeInteractions): readonly OfficePoint[] {
  const { foot, hostFoot } = g.spots[kind];
  switch (kind) {
    case 'tea': return [foot, [1100,505], [1173,496]];
    case 'sofa': return [foot, hostFoot ?? [1164,718], [1077,720]];
    case 'books': return [foot, hostFoot ?? [785,399], [687,403]];
    case 'arcade': return hostFoot ? [foot, hostFoot] : [foot];
    case 'dumbbell': return [foot, [1053,173]];
    // Each mat and the bike has its own physical contact points.
    default: return [foot];
  }
}
