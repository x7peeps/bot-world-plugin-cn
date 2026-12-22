import { lstat, readFile, realpath } from 'node:fs/promises';
import { resolve, sep, posix } from 'node:path';
import * as nodeModule from 'node:module';
import { VALID_CHARACTER_IDS, VALID_THEME_IDS } from './types.ts';

import {CAPTURE_VISUALS} from '../shared/live-visual-contract.ts';

type FileSource={body:Uint8Array;mime:string};
export type CaptureAssets={static:ReadonlyMap<string,FileSource>;images:ReadonlySet<string>;resolveImage:(path:string)=>Promise<FileSource|null>};
const PATH_CAPTURE='/capture/';
const CAPTURE_CODE='/live-output/capture-entry.ts';
const modulePath=/^\/(?:live-output|shared|src)\/[a-z0-9_./-]+\.ts$/;
const staticImports=/^(?:import\s+(?:[^;'"]*?\s+from\s+)?|export\s+[^;]*?\s+from\s+)["']([^"']+)["']/gm;
const encode=new TextEncoder();

type NativeTypeStrip=(source:string,mode:{mode:'transform'})=>string;
type BuiltinBun={Transpiler:new(options:{loader:'ts'})=>{transformSync(source:string):string}};
/** The host may embed either Node or Bun. Resolve the optional compiler only
 * when opening capture; the rest of the worker can boot without either. */
export function captureModuleCompiler(node:unknown,bun:BuiltinBun|undefined):(source:string)=>string{
  if(typeof node==='function')return source=>(node as NativeTypeStrip)(source,{mode:'transform'});
  if(typeof bun?.Transpiler==='function'){
    const native=new bun.Transpiler({loader:'ts'});
    return source=>native.transformSync(source);
  }
  throw Error('The local capture compiler is unavailable');
}

function publicImagePaths(){
  const o:string[]=[];
  for(const name of VALID_THEME_IDS)o.push('/assets/themes/'+name+'/bg.jpg');
  for(const filename of ['bg-night.jpg','bg-sunset.jpg','screen-atlas.png','weather-glass.png'])o.push('/assets/themes/startup_office/'+filename);
  for(const name of VALID_CHARACTER_IDS)for(const file of ['idle.png','sit.png','sit-back.png'])o.push('/assets/characters/'+name+'/'+file);
  for(const art of Object.values(CAPTURE_VISUALS))if(art.file)o.push(art.file);
  return new Set(o);
}
async function readPublic(root:string,path:string,max:number):Promise<Uint8Array>{
  const file=resolve(root,'.'+path);
  if(!file.startsWith(root+sep))throw Error('Outside bundle');
  const st=await lstat(file);
  if(!st.isFile()||st.isSymbolicLink()||st.size>max||st.size<1||await realpath(file)!==file)throw Error('Invalid bundle resource');
  const bytes=await readFile(file);
  if(bytes.length!==st.size)throw Error('Bundle changed');
  return new Uint8Array(bytes);
}
/** The only code routes are reachable static imports from the pinned capture entry.
 * HTTP paths never participate in scanning, compilation, discovery or a directory listing. */
export async function prepareCaptureAssets(folder:string):Promise<CaptureAssets>{
  const root=await realpath(folder);
  const render=new Map<string,FileSource>();
  const userPaths=publicImagePaths();
  const cachedImages=new Map<string,FileSource>();
  const readImage=async(path:string)=>{
    if(!userPaths.has(path))return null;
    const found=cachedImages.get(path);if(found)return found;
    try{
      const body=await readPublic(root,path,4_000_000);
      const mime=path.endsWith('.png')?'image/png':'image/jpeg';
      const img={body,mime};
      cachedImages.set(path,img);return img;
    }catch{return null;}
  };
  render.set(PATH_CAPTURE,{body:await readPublic(root,'/live-output/index.html',12_000),mime:'text/html; charset=utf-8'});
  render.set('/live-output/capture.css',{body:await readPublic(root,'/live-output/capture.css',22_000),mime:'text/css; charset=utf-8'});
  const compile=captureModuleCompiler(Reflect.get(nodeModule,'stripTypeScriptTypes'),
    (globalThis as typeof globalThis&{Bun?:BuiltinBun}).Bun);
  const paths=[CAPTURE_CODE],seen=new Set<string>();
  let total=0;
  for(const path of paths){
    if(seen.has(path))continue;
    if(seen.size>=160||!modulePath.test(path)||path.includes('..'))throw Error('Invalid capture dependency');
    seen.add(path);
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await readPublic(root,path,600_000));
    const js=compile(text);
    const body=encode.encode(js);
    total+=body.byteLength;if(total>2_800_000)throw Error('Capture bundle too large');
    render.set(path,{body,mime:'text/javascript; charset=utf-8'});
    for(const k of js.matchAll(staticImports)){
      const rel=k[1];
      if(!/^\.\.?\//.test(rel))throw Error('Non-local capture dependency');
      const dep=posix.join(posix.dirname(path),rel);
      if(!modulePath.test(dep)||dep.includes('..'))throw Error('Invalid capture dependency path');
      if(!seen.has(dep))paths.push(dep);
    }
  }
  return {static:render,images:userPaths,resolveImage:readImage};
}
