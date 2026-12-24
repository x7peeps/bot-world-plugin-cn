import type {LayoutPoint} from './office-layout.ts';
// Use CSS pixels rather than design pixels. At different zoom levels and on
// phones, the same short tap remains a tap, not an accidental furniture move.
export const LAYOUT_DRAG_PX=6;
export const crossedLayoutDragThreshold=(a:LayoutPoint,b:LayoutPoint)=>Math.hypot(b[0]-a[0],b[1]-a[1])>=LAYOUT_DRAG_PX;
