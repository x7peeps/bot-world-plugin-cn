import {fixtureAt,fixtureDelta,fixtureShift,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import type {OfficePoint} from './assets-catalog.ts';
export const RECORD_VISIT_POSITION=[943,686] as const;
export const RECORD_POSITION={x:990,y:692,width:62,height:50} as const;
export const recordPoint=(layout?:OfficeFixturePlacements):OfficePoint=>layout?fixtureAt(layout,'records'):[RECORD_POSITION.x,RECORD_POSITION.y];
export const recordVisit=(layout?:OfficeFixturePlacements):OfficePoint=>layout?fixtureShift(RECORD_VISIT_POSITION,fixtureDelta('records',fixtureAt(layout,'records'))):RECORD_VISIT_POSITION;
export function isRecordPlayerPoint(x:number,y:number,layout?:OfficeFixturePlacements){
  const [px,py]=recordPoint(layout);return Math.abs(x-px)<=35&&y>=py-47&&y<=py+29;
}
export type LyricCue=Readonly<{ms:number;text:string}>;
export type RecordLyricBubble=LyricCue&{progress:number;opacity:number;rise?:number};
export type RecordPresentation=Readonly<{title:string;brand:string;artist?:string;notice:string|null;rehearsal:boolean;spinning:boolean;cue:RecordLyricBubble|null;priorCue?:RecordLyricBubble|null;lyricStrip?:Readonly<{current:string;next?:string;age:number;progress:number}>}>;
const textUnsafe=/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]|(?:[a-z]+:\/\/)|(?:^|\s)\/(?:Users|home|tmp)\/|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/iu;
export function recordText(value:unknown,max:number){
  if(typeof value!=='string'||value.length>max*2||textUnsafe.test(value))return '';
  const s=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return Array.from(s).length<=max?s:'';
}
export function recordGesture(visit:{phase:string;kind:string;progress:number;time:number}|undefined,reduced:boolean){
  if(visit?.kind!=='records'||visit.phase!=='action')return null;
  if(reduced)return {press:.4,turn:0};
  const p=visit.progress;
  const press=Math.max(0,1-Math.abs(p-.31)/.15)+.65*Math.max(0,1-Math.abs(p-.77)/.10);
  return {press,turn:p>.32&&p<.84?visit.time*3:0};
}
