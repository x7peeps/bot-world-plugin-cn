import {assert,test} from 'orca/testing';
import {captureViewportFit,captureFit,parseCaptureSearch,captureSearch,captureResolutionLink,captureDimensions,CAPTURE_PRESETS,DEFAULT_CAPTURE_RESOLUTION} from '../shared/capture-resolution.ts';

test('strict capture output presets and matching dimensions preserve the legacy default',()=>{
 assert.equal(DEFAULT_CAPTURE_RESOLUTION,'1080p');
 assert.deepEqual(CAPTURE_PRESETS,['720p','900p','1080p','1440p']);
 assert.equal(parseCaptureSearch(''),'1080p');
 for(const id of CAPTURE_PRESETS){
  const size=captureDimensions(id);
  assert.equal(size.width*9,size.height*16);
  assert.equal(parseCaptureSearch(captureSearch(id)),id);
 }
 for(const bad of ['?w=1920','?w=1920&h=720','?w=01920&h=1080','?w=3840&h=2160','?w=99999999999999999999&h=1080','?w=1920&h=1080&h=1080','?w=1920&h=1080&x=1','?w=1920&h=%31%30%38%30','?w=1920.0&h=1080','?h=1080&w=1920'])assert.equal(parseCaptureSearch(bad),null,bad);
});

test('copy link changes only a validated size query, preserving temporary loopback capability in the fragment',()=>{
 const key='a'.repeat(48),base='http://127.0.0.1:18767/capture/';
 const legacy=base+'#key='+key;
 assert.equal(captureResolutionLink(legacy,'1440p'),base+'?w=2560&h=1440#key='+key);
 assert.equal(captureResolutionLink(legacy,'1080p'),base+'?w=1920&h=1080#key='+key);
 assert.equal(captureResolutionLink(base+'?w=1280&h=720#key='+key,'900p'),base+'?w=1600&h=900#key='+key);
 for(const bad of ['https://example.invalid/capture/#key='+key,base+'?key='+key+'#key='+key,base+'#key='+key+'&key='+key,base+'#key=bad','http://user@127.0.0.1:18767/capture/#key='+key,base+'?w=9999&h=9999#key='+key]){
  assert.equal(captureResolutionLink(bad,'1440p'),null);
 }
});

test('projection fit is native 1:1 or shrinks equally, never stretches or zooms a smaller buffer',()=>{
 assert.equal(captureFit(2560,1440,'1440p'),1);
 assert.equal(captureFit(3840,2160,'1080p'),1);
 assert.equal(captureFit(1280,720,'1080p'),2/3);
 assert.equal(captureFit(2560,1080,'1440p'),.75);
 assert.equal(captureFit(1280,1280,'1440p'),.5);
 assert.ok(captureFit(80,20,'1440p')<.1);
});

test('dedicated painter uses the requested pixel buffer instead of viewport dimensions or device pixel ratio',async()=>{
 const {LiveScenePainter}=await import('../shared/live-office-scene.ts');
 const {safeOfficeScene}=await import('../shared/live-office-model.ts');
 const changes:Array<()=>void>=[];
 function swap(key:string,value:unknown){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  changes.push(()=>{if(original)Object.defineProperty(globalThis,key,original);else Reflect.deleteProperty(globalThis,key);});
 }
 const noop=()=>{};let frame=0;
 swap('window',{devicePixelRatio:3,addEventListener:noop,removeEventListener:noop,matchMedia:()=>({matches:false})});
 swap('requestAnimationFrame',()=>++frame);swap('cancelAnimationFrame',noop);
 swap('Image',class {complete=true;naturalWidth=1376;naturalHeight=768;});
 try{
  for(const preset of CAPTURE_PRESETS){
   const clear:Array<number[]>=[];
   const ctx=new Proxy({isContextLost:()=>false,globalAlpha:1,
    clearRect(...args:number[]){clear.push(args);},measureText:()=>({width:24}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
   },{get:(target,key)=>Reflect.get(target,key)??noop});
   const canvas={width:1376,height:768,style:{},dataset:{},addEventListener:noop,removeEventListener:noop,
    getBoundingClientRect:()=>({top:0,left:0,width:800,height:450}),getContext:()=>ctx} as unknown as HTMLCanvasElement;
   const painter=new LiveScenePainter(canvas,true,false,undefined,preset);
   try{
    painter.render(safeOfficeScene({theme:'startup_office',atmosphere:'day',weather:'clear',connected:true}), 'en');
    const {width,height}=captureDimensions(preset);
    assert.equal(canvas.width,width,preset);
    assert.equal(canvas.height,height,preset);
    assert.ok(clear.some(args=>args[2]===width&&args[3]===height),preset+' draws the output-sized frame');
   }finally{painter.dispose();}
  }
 }finally{for(const restore of changes.reverse())restore();}
});


test('phone viewport fits the layout box, even when a transformed bitmap inflates innerWidth',()=>{
 assert.equal(captureViewportFit(390,844,915,1981,'1080p'),390/1920);
 assert.equal(captureViewportFit(0,0,1280,720,'1080p'),2/3);
 assert.equal(captureViewportFit(2560,1440,2560,1440,'1440p'),1);
});
