/** Immutable, compiled allowlist. The wire carries IDs and package digests,
 * never a path, host, style string, code or user-controlled destination. */
export const CAPTURE_VISUALS={
  base:{digest:'0'.repeat(64),file:null,bytes:0,box:null},
  'apricot-windows':{digest:'5076c3fe8779e0d4d613aefe432e1c6a6107832df5e1460aa1f303311aa53a6a',file:'/assets/capture-visuals/apricot-windows.png',bytes:21263,box:[95,9,1090,88]},
  'turntable-lagoon':{digest:'94026b40d186d9aeece1aca4a370b6e89f383045476fbaa63bfe11f25d6a2793',file:'/assets/capture-visuals/turntable-lagoon.png',bytes:9253,box:[927,658,112,66]},
} as const;
export type CaptureVisualId=keyof typeof CAPTURE_VISUALS;
export type CaptureVisualRevision=Readonly<{id:CaptureVisualId;digest:string;revision:number}>;
export type CaptureVisualState=Readonly<{source:string;active:CaptureVisualRevision;candidate:CaptureVisualRevision|null}>;
export type CaptureVisualAck=CaptureVisualRevision&{source:string;stage:'ready'|'applied'|'failed'};
export const VISUAL_SOURCE_ID=/^[0-9a-f]{24}$/u;
export const VISUAL_ACK_URL='/capture-visual-ack';
export const VISUAL_PAYLOAD_MAX=460;
const row=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function captureVisualId(v:unknown):v is CaptureVisualId{return typeof v==='string'&&Object.hasOwn(CAPTURE_VISUALS,v);}
export function makeVisualRevision(id:CaptureVisualId,revision:number):CaptureVisualRevision{
  return {id,revision,digest:CAPTURE_VISUALS[id].digest};
}
export function safeVisualRevision(v:unknown):CaptureVisualRevision|null{
  const x=row(v);
  if(!captureVisualId(x?.id)||x.digest!==CAPTURE_VISUALS[x.id].digest||typeof x.revision!=='number'||!Number.isSafeInteger(x.revision)||
    x.revision<0||x.revision>65535||x.revision===0&&x.id!=='base')return null;
  return makeVisualRevision(x.id,x.revision);
}
export function safeVisualState(v:unknown):CaptureVisualState|null{
  const x=row(v), active=safeVisualRevision(x?.active),candidate=safeVisualRevision(x?.candidate);
  if(!x||typeof x.source!=='string'||!VISUAL_SOURCE_ID.test(x.source)||!active)return null;
  return {source:x.source,active,candidate:candidate&&candidate.revision>active.revision?candidate:null};
}
export function safeVisualAck(v:unknown):CaptureVisualAck|null{
  const x=row(v),revision=safeVisualRevision(x);
  if(!x||!revision||Object.keys(x).length!==5||typeof x.source!=='string'||!VISUAL_SOURCE_ID.test(x.source)||
    x.stage!=='ready'&&x.stage!=='applied'&&x.stage!=='failed')return null;
  return {...revision,source:x.source,stage:x.stage};
}
