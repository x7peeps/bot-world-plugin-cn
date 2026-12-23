/** Closed, purely cosmetic backdrops. Nothing here refers to a device,
 * external image, account, live message, or camera feed. */
export const PHOTO_STUDIO_SCENES=['sunset','garden','city','snow'] as const;
export type PhotoStudioScene=typeof PHOTO_STUDIO_SCENES[number];
export type PhotoStudioSetting=Readonly<{mode:'auto'}|{mode:'fixed'|'paused';scene:PhotoStudioScene}>;
export const DEFAULT_PHOTO_STUDIO:PhotoStudioSetting=Object.freeze({mode:'auto'});
export const PHOTO_STUDIO_ROTATE_MS=45_000;
export const PHOTO_STUDIO_FADE_MS=1400;

export const PHOTO_STUDIO_GEOMETRY=Object.freeze({
  backdrop:[12,22,125,142] as const,
  gallery:[137,18,196,61] as const,
  camera:[141,124,189,164] as const,
});
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function isPhotoStudioScene(v:unknown):v is PhotoStudioScene{
  return typeof v==='string'&&(PHOTO_STUDIO_SCENES as readonly string[]).includes(v);
}
export function readPhotoStudioSetting(v:unknown):PhotoStudioSetting|null{
  const r=record(v);
  if(!r)return null;
  if(r.mode==='auto'&&Object.keys(r).length===1)return DEFAULT_PHOTO_STUDIO;
  return (r.mode==='fixed'||r.mode==='paused')&&Object.keys(r).length===2&&isPhotoStudioScene(r.scene)?
    {mode:r.mode,scene:r.scene}:null;
}

export type PhotoStudioFrame=Readonly<{
  scene:PhotoStudioScene;next?:PhotoStudioScene;mix:number;animating:boolean;nextWakeAt:number;
}>;
/** Absolute local-system time means every visible surface uses the same
 * background, even after unload or reconnect. No independent random timers. */
export function photoStudioFrame(raw:unknown,now:number,reduced:boolean):PhotoStudioFrame{
  const setting=readPhotoStudioSetting(raw)??DEFAULT_PHOTO_STUDIO;
  if(setting.mode!=='auto')return {scene:setting.scene,mix:0,animating:false,nextWakeAt:Infinity};
  const clock=Number.isFinite(now)&&now>=0&&now<=Number.MAX_SAFE_INTEGER?now:0;
  const slot=Math.floor(clock/PHOTO_STUDIO_ROTATE_MS),display=slot%PHOTO_STUDIO_SCENES.length;
  const end=(slot+1)*PHOTO_STUDIO_ROTATE_MS;
  const scene=PHOTO_STUDIO_SCENES[display],start=end-PHOTO_STUDIO_FADE_MS;
  if(reduced||clock<start)return {scene,mix:0,animating:false,nextWakeAt:reduced?end:start};
  const amount=Math.min(1,Math.max(0,(clock-start)/PHOTO_STUDIO_FADE_MS));
  return {scene,next:PHOTO_STUDIO_SCENES[(display+1)%PHOTO_STUDIO_SCENES.length],
    mix:amount*amount*(3-2*amount),animating:true,nextWakeAt:end};
}
export function freezePhotoStudio(raw:unknown,now:number):PhotoStudioSetting{
  const f=photoStudioFrame(raw,now,false);
  return {mode:'paused',scene:f.next&&f.mix>=.5?f.next:f.scene};
}
