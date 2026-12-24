/** Local browser-source resolutions. This is a bounded pixel allocation allowlist, not an arbitrary viewport request. */
export const CAPTURE_PRESETS=['720p','900p','1080p','1440p'] as const;
export type CaptureResolution=typeof CAPTURE_PRESETS[number];
export const DEFAULT_CAPTURE_RESOLUTION:CaptureResolution='1080p';
export const CAPTURE_RESOLUTION_STORE='bot-world:capture-resolution:v1';
const dimensions={
 '720p':{width:1280,height:720},
 '900p':{width:1600,height:900},
 '1080p':{width:1920,height:1080},
 '1440p':{width:2560,height:1440},
} as const;
export const CAPTURE_TOKEN_PATTERN=/^[a-f0-9]{48}$/;
export function readCaptureResolution(v:unknown):CaptureResolution|null{
 return typeof v==='string'&&(CAPTURE_PRESETS as readonly string[]).includes(v)?v as CaptureResolution:null;
}
export function captureDimensions(id:unknown){return dimensions[readCaptureResolution(id)??DEFAULT_CAPTURE_RESOLUTION];}
export function captureSearch(id:CaptureResolution):string{
 const {width,height}=captureDimensions(id);return '?w='+width+'&h='+height;
}
/** No decoding, duplicate parameters, arbitrary dimensions, or extra query parameters. */
export function parseCaptureSearch(search:unknown):CaptureResolution|null{
 if(search==='')return DEFAULT_CAPTURE_RESOLUTION;
 if(typeof search!=='string'||search.length>24)return null;
 return CAPTURE_PRESETS.find(p=>captureSearch(p)===search)??null;
}
export function captureFit(viewWidth:number,viewHeight:number,id:CaptureResolution):number{
 const {width,height}=captureDimensions(id);
 if(!Number.isFinite(viewWidth)||!Number.isFinite(viewHeight)||viewWidth<=0||viewHeight<=0)return 1;
 return Math.min(1,viewWidth/width,viewHeight/height);
}
// A fixed-size transformed canvas can inflate innerWidth on small mobile
// viewports. The root layout viewport is the actual containing block for the
// centered capture plate; retain the old dimensions only as a startup fallback.
export function captureViewportFit(layoutWidth:number,layoutHeight:number,innerWidth:number,innerHeight:number,id:CaptureResolution):number{
 const usable=(value:number,fallback:number)=>Number.isFinite(value)&&value>0?value:fallback;
 return captureFit(usable(layoutWidth,innerWidth),usable(layoutHeight,innerHeight),id);
}
/** The private operator controls validate the existing private capability; query is never a credential. */
export function checkedCaptureLink(input:unknown):string|null{
 if(typeof input!=='string'||input.length>200)return null;
 try{
  const u=new URL(input),keys=new URLSearchParams(u.hash.slice(1));let count=0;keys.forEach(()=>{count++;});
  if(u.protocol==='http:'&&u.hostname==='127.0.0.1'&&u.port==='18767'&&u.pathname==='/capture/'&&
     parseCaptureSearch(u.search)&&!u.username&&!u.password&&count===1&&CAPTURE_TOKEN_PATTERN.test(keys.get('key')??''))return u.href;
 }catch{}
 return null;
}
export function captureResolutionLink(input:unknown,id:unknown):string|null{
 const link=checkedCaptureLink(input),resolution=readCaptureResolution(id);if(!link||!resolution)return null;
 const u=new URL(link);u.search=captureSearch(resolution);return u.href;
}
