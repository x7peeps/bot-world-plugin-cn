import fs from 'node:fs';
import { assert, test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { resolveAtmospherePhase } from '../shared/stage-renderer.ts';
import { resolveWeatherKind } from '../shared/weather.ts';
import { petalGlassTreatment,PetalWindowWeather, petalBackground, petalWeatherFrame, paintPetalScreenSpill, petalLocalWarmth,
  petalScreenSpillStrength, showsPetalWindows, PETAL_GLASS_W, PETAL_GLASS_H } from '../shared/petal-atmosphere.ts';
import { inflateSync } from 'node:zlib';

test('the registered window mask has no opaque floor, keeps frame bars, and covers the intended front/side glass', () => {
  const raw=fs.readFileSync(new URL('../assets/themes/startup_office/weather-glass.png',import.meta.url));
  assert.equal(raw.readUInt32BE(16),PETAL_GLASS_W);
  assert.equal(raw.readUInt32BE(20),PETAL_GLASS_H);
  assert.equal(raw[24],8);
  assert.equal(raw[25],6);
  const bytes:Buffer[]=[];
  for(let i=8;i<raw.length;){
    const w=raw.readUInt32BE(i), kind=raw.toString('ascii',i+4,i+8);
    if(kind==='IDAT') bytes.push(raw.subarray(i+8,i+8+w));
    i+=w+12;
  }
  const data=inflateSync(Buffer.concat(bytes)),stride=PETAL_GLASS_W*4;
  const alpha=new Uint8Array(PETAL_GLASS_W*PETAL_GLASS_H);
  let prev=new Uint8Array(stride);
  const paeth=(a:number,b:number,c:number)=>{
    const p=a+b-c, aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);
    return aa<=bb&&aa<=cc?a:bb<=cc?b:c;
  };
  for(let y=0;y<PETAL_GLASS_H;y++){
    const row=new Uint8Array(stride), k=y*(stride+1),type=data[k];
    for(let x=0;x<stride;x++){
      const l=x>=4?row[x-4]:0, up=prev[x], corner=x>=4?prev[x-4]:0;
      row[x]=(data[k+x+1]+(type===0?0:type===1?l:type===2?up:type===3?Math.floor((l+up)/2):paeth(l,up,corner)))%256;
      if(x%4===3)alpha[y*PETAL_GLASS_W+Math.floor(x/4)]=row[x];
    }
    prev=row;
  }
  const at=(x:number,y:number)=>alpha[y*PETAL_GLASS_W+x]??0;
  for(const [x,y] of [[113,47],[379,49],[495,43],[662,45],[980,42],[1114,43],[1267,129],[1304,199],[1350,290],[1343,488]]){
    const patch=Array.from({length:49},(_,i)=>at(x+i%7-3,y+Math.floor(i/7)-3));
    assert.ok(Math.max(...patch)>150,`expected glass near ${x},${y}`);
  }
  for(const [x,y] of [[72,58],[283,119],[440,100],[690,276],[735,236],[1120,294],[902,390],[1152,605]]){
    assert.equal(at(x,y),0,`must not touch furniture or floor at ${x},${y}`);
  }
  assert.ok(at(125,43)>at(125,59),'the real front mullion takes less glass weather than a pane');
});

test('Auto/A and weather selections resolve with existing enum behavior and phase-specific registered plates', () => {
  const t=(h:number)=>new Date(2026,11,21,h,0).getTime();
  assert.equal(resolveAtmospherePhase('auto',t(12)),'day');
  assert.equal(resolveAtmospherePhase('auto',t(18)),'sunset');
  assert.equal(resolveAtmospherePhase('auto',t(22)),'night');
  for(const phase of ['day','sunset','night'] as const){
    assert.equal(resolveAtmospherePhase(phase,t(12)),phase);
    assert.ok(petalBackground(phase).endsWith(phase==='day'?'bg.jpg':`bg-${phase}.jpg`));
    for (const kind of ['rain','snow','starlight'] as const) assert.equal(resolveWeatherKind(kind,phase,'startup_office'),kind);
  }
  assert.equal(resolveWeatherKind('auto','night','startup_office'),'starlight');
  assert.equal(resolveWeatherKind('auto','sunset','cozy_cafe'),'rain');
  assert.ok(petalLocalWarmth(1121,690)>petalLocalWarmth(860,400),'lounge pool is local, not a full canvas tint');
});

test('one cached bounded weather layer masks particles and reduced motion fixes its frame', () => {
  const calls:string[]=[];
  const transforms:number[][]=[];
  const c={
    save(){},restore(){},clearRect(){calls.push('clear');},
    createLinearGradient(){return {addColorStop(){}};},
    beginPath(){},rect(){},clip(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},arc(){},fill(){},stroke(){},fillRect(){},
    scale(...args:number[]){transforms.push(args);},translate(...args:number[]){transforms.push(args);},
    drawImage(){calls.push('image');},
    set globalCompositeOperation(v:string){calls.push(v);},
  } as unknown as CanvasRenderingContext2D;
  const d=globalThis.document;
  const g=globalThis as unknown as {document:{createElement:()=>unknown}|undefined};
  g.document={createElement:()=>({getContext:()=>c})};
  try {
    const w=new PetalWindowWeather(),mask={} as CanvasImageSource;
    const view={originX:10,originY:12,scale:.75,designW:1376,designH:768};
    w.paint(c,mask,'rain','night',0,true,view);
    w.paint(c,mask,'rain','night',4,true,view);
    assert.deepEqual(calls,['clear','destination-in','image','image','image']);
    assert.deepEqual(transforms,[[10,12],[.75,.75],[10,12],[.75,.75]]);
    assert.equal(petalWeatherFrame('snow',52,true),0);
    assert.ok(petalWeatherFrame('snow',1.4,false)>0);
    assert.equal(showsPetalWindows({...view,originY:-620},660,400),false);
    assert.equal(showsPetalWindows(view,1024,360),true);
    w.paint(c,mask,'snow','day',0,true,view);
    assert.equal(calls.filter(s=>s==='clear').length,2);
  } finally { g.document=d; }
});

test('night screen spill follows the real monitor animation, dark standby dims, filtered pets get no extra spill', () => {
  const theme=getThemeConfig('startup_office');
  const screen=theme.officeInteractions!.screens[0];
  const game={seat:'x',screen,film:'game' as const,frame:6,opacity:.9};
  const locked={...game,film:'lock' as const,frame:4};
  const sleeping={...locked,frame:8};
  assert.ok(petalScreenSpillStrength(game)>petalScreenSpillStrength(locked));
  assert.ok(petalScreenSpillStrength(sleeping)<.02);
  const gradients:string[]=[];
  const c={
    save(){},restore(){},beginPath(){},ellipse(){},fill(){},
    createRadialGradient(){return {addColorStop(_:number,s:string){gradients.push(s);}};},
  } as unknown as CanvasRenderingContext2D;
  const view={originX:0,originY:0,scale:1,designW:1376,designH:768};
  paintPetalScreenSpill(c,[game],view,new Set(['y']));
  assert.deepEqual(gradients,[]);
  paintPetalScreenSpill(c,[game,locked,sleeping],view,new Set(['x']));
  assert.equal(gradients.length,9);
});

test('weather glazes do not bleach the blue night or overwhelm local lighting',()=>{
 const rain=petalGlassTreatment('rain','night'), snow=petalGlassTreatment('snow','day');
 const dusk=petalGlassTreatment('rain','sunset');
 assert.ok(rain.opacity[0]<dusk.opacity[0]&&dusk.opacity[0]<.35);
 assert.ok(snow.opacity[0]>.35&&rain.palette[0][2]>rain.palette[0][0]);
 assert.equal(petalGlassTreatment('starlight','night').opacity[0],.06);
 assert.ok(petalLocalWarmth(1117,685)>petalLocalWarmth(893,620));
});
