import {MOVIE_POSTER_H,MOVIE_POSTER_W,MOVIE_POSTER_PACKED_LENGTH} from '../shared/movie-poster-store.ts';
import {assert,test} from 'orca/testing';
import {movieBillboardBody,movieBillboardPositions} from '../shared/movie-billboards.ts';
import {boardBody,TOKEN_BOARD_BAYS,TOKEN_BOARD_DEFAULT} from '../shared/token-board.ts';
import {versionBoardBody,versionBoardPoint} from '../shared/version-board.ts';
import {PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';

const packed=(word:string)=>btoa(String.fromCharCode(...Array.from({length:MOVIE_POSTER_W*MOVIE_POSTER_H},()=>[parseInt(word.slice(0,2),16),parseInt(word.slice(2),16)]).flat()));
const overlap=(a:readonly number[],b:readonly number[])=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];

test('the original portrait pair sits at the left bottom without intersecting furniture, each other, Token or the version board',()=>{
  const [left,right]=movieBillboardPositions(TOKEN_BOARD_DEFAULT,versionBoardPoint(TOKEN_BOARD_DEFAULT));
  assert.ok(left&&right&&left[0]<right[0]&&right[0]<200,'the default is a compact side-by-side pair');
  for(const token of [undefined,...TOKEN_BOARD_BAYS]){
    for(const version of [undefined,versionBoardPoint(token)]){
      const points=movieBillboardPositions(token,version);
      assert.equal(points.length,2,String(token)+' vs '+String(version));
      const [a,b]=points.map(movieBillboardBody);
      assert.ok(!overlap(a,b));
      for(const [i,r] of [a,b].entries()){
        assert.ok(r[0]>=40&&r[1]>645&&r[2]<360&&r[3]<=744);
        assert.ok(!PETAL_FLOOR_OBSTACLES.some(x=>overlap(x,r)));
        assert.ok(!token||!overlap(boardBody(token),r));
        assert.ok(!version||!overlap(versionBoardBody(version),r));
        assert.ok(petalFloorSegmentClear([r[0],points[i][1]],[r[2],points[i][1]]));
      }
    }
  }
});

test('public office projection may only hide the static movie props, never carry poster text, raw data, paths or controls',()=>{
  const now=3_000;
  const clean=safeOfficeScene({theme:'startup_office',showMovieBillboards:false,movieBillboards:[{url:'/tmp/do-not-project.jpg',text:'PRIVATE_UNAPPROVED',enabled:true}]});
  assert.equal(clean.showMovieBillboards,false);
  assert.ok(!Object.hasOwn(clean,'movieBillboards'));
  const capture=safeCaptureState({feed:'offline',scene:{...clean,posterData:'PRIVATE_UNAPPROVED'}},now);
  assert.equal(capture.scene.showMovieBillboards,false);
  assert.ok(!JSON.stringify(capture).includes('PRIVATE_UNAPPROVED'));
  for(const val of [true,null,'false',0,undefined]){
    assert.ok(!Object.hasOwn(safeOfficeScene({theme:'startup_office',showMovieBillboards:val}),'showMovieBillboards'));
  }
});

test('only an explicitly approved bounded metadata-free local poster is carried across the anonymous scene and capture',()=>{
  const image={approved:true,title:'Poster One',pixels:packed('f81f'),sourcePath:'/tmp/private.jpg',rawImage:'PRIVATE_RAW'};
  const clean=safeOfficeScene({theme:'startup_office',approvedMoviePosters:{owner:image,cinema:{...image,approved:false}}});
  assert.deepEqual(clean.approvedMoviePosters,{owner:{approved:true,pixels:image.pixels}});
  assert.ok(!JSON.stringify(clean).includes('Poster One'));
  assert.ok(!JSON.stringify(clean).includes('private.jpg'));
  assert.ok(!JSON.stringify(clean).includes('PRIVATE_RAW'));
  const captured=safeCaptureState({feed:'connected',scene:clean},3000);
  assert.deepEqual((captured.scene as any).approvedMoviePosters,(clean as any).approvedMoviePosters);
  for(const bad of [{...image,title:'https://example.com'},{...image,pixels:'a'.repeat(7000)},{...image,pixels:'z'.repeat(MOVIE_POSTER_PACKED_LENGTH)}]){
    assert.ok(!Object.hasOwn(safeOfficeScene({theme:'startup_office',approvedMoviePosters:{owner:bad}}),'approvedMoviePosters'));
  }
  assert.ok(!Object.hasOwn(safeOfficeScene({theme:'cozy_cafe',approvedMoviePosters:{owner:image}}),'approvedMoviePosters'));
});

test('poster store first import becomes restorable default, replacement and visibility are independent, reset clears private stored image',async()=>{
  const mod=await import('../shared/movie-poster-store.ts');
  const poster=(title:string,pixel:string)=>({approved:true,title,pixels:packed(pixel)});
  const original=poster('Original Poster','f800'),newer=poster('Second Poster','07e0');
  const start=mod.readMoviePosterStore(null);
  const cmd=mod.readMoviePosterCommand({op:'import',slot:'owner',poster:original,makeDefault:false})!;
  const imported=mod.applyMoviePosterCommand(start,cmd);
  assert.equal(imported.owner.default?.title,'Original Poster');
  const replaced=mod.applyMoviePosterCommand(imported,mod.readMoviePosterCommand({op:'import',slot:'owner',poster:newer,makeDefault:false})!);
  assert.equal(replaced.owner.current?.title,'Second Poster');
  assert.equal(replaced.owner.default?.title,'Original Poster');
  const hidden=mod.applyMoviePosterCommand(replaced,{op:'visibility',slot:'owner',enabled:false});
  assert.deepEqual(mod.moviePosterDisplay(hidden),{owner:false});
  const restored=mod.applyMoviePosterCommand(hidden,{op:'restore',slot:'owner'});
  assert.equal(restored.owner.current?.title,'Original Poster');
  assert.equal(restored.owner.enabled,true);
  assert.equal(mod.applyMoviePosterCommand(restored,{op:'clear',slot:'owner'}).owner.default,null);
  assert.equal(mod.readMoviePosterCommand({op:'import',slot:'owner',poster:{...original,approved:false},makeDefault:true}),null);
  assert.equal(mod.readMoviePosterCommand({op:'import',slot:'owner',poster:original,path:'/raw.jpg',makeDefault:true}),null);
  assert.equal(mod.readMoviePosterCommand({op:'visibility',slot:'__proto__',enabled:false}),null);
  assert.equal(mod.readMoviePosterStore({...restored,version:0}).owner.current,null);
});

test('portrait contain preserves proportions, rejects huge or invalid source dimensions and encodes display RGB pixels only',async()=>{
 const m=await import('../shared/movie-poster-store.ts');
 const rect=m.moviePosterContain(941,1671)!;assert.deepEqual(rect,[16,0,56,100]);
 assert.equal(m.moviePosterContain(8_000,8000),null);
 assert.equal(m.moviePosterContain(0,46),null);
 const rgba=new Uint8ClampedArray(MOVIE_POSTER_W*MOVIE_POSTER_H*4);rgba[0]=255;rgba[3]=255;
 const packed=m.encodeMoviePosterPixels(rgba)!;
 assert.equal(atob(packed).charCodeAt(0),0xf8);assert.equal(atob(packed).charCodeAt(1),0);assert.equal(packed.length,MOVIE_POSTER_PACKED_LENGTH);
 assert.equal(m.decodeMoviePosterPixels(packed)[0],255);
 assert.equal(m.encodeMoviePosterPixels(new Uint8ClampedArray(7)),null);
});

test('local image header recognises bounded JPEG/PNG/WebP stills only, rejects malformed, huge and animated inputs',async()=>{
 const {movieRasterDimensions}=await import('../shared/movie-poster-import.ts');
 const png=new Uint8Array(33);png.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);const p=new DataView(png.buffer);p.setUint32(16,941);p.setUint32(20,1671);
 assert.deepEqual(movieRasterDimensions(png,'image/png'),[941,1671]);
 assert.equal(movieRasterDimensions(png,'image/jpeg'),null);
 p.setUint32(16,60000);assert.equal(movieRasterDimensions(png,'image/png'),null);
 const jpg=new Uint8Array(32);jpg.set([0xff,0xd8,0xff,0xc0,0,17,8,0x06,0x87,0x03,0xad]);
 assert.deepEqual(movieRasterDimensions(jpg,'image/jpeg'),[941,1671]);
 const webp=new Uint8Array(30);webp.set(Buffer.from('RIFF'));webp.set(Buffer.from('WEBPVP8X'),8);webp[24]=43;webp[27]=45;
 assert.deepEqual(movieRasterDimensions(webp,'image/webp'),[44,46]);
 webp[20]=2;assert.equal(movieRasterDimensions(webp,'image/webp'),null);
 assert.equal(movieRasterDimensions(webp,'image/svg+xml'),null);
});

test('two approved metadata-free posters fit the bounded capture wire budget without exposing stored defaults or source paths',async()=>{
 const {CAPTURE_STATE_MAX_BYTES}=await import('../shared/live-output-state.ts');
 const image={approved:true,title:'Authorized Image',pixels:packed('ffff'),filename:'private.jpeg',path:'/hidden'};
 const raw={theme:'startup_office',coworkers:Array.from({length:20},()=>({status:'Working',character:null,level:1000})),approvedMoviePosters:{owner:image,cinema:{...image,default:'secret default'}}};
 const capture=safeCaptureState({feed:'connected',scene:raw},3000);
 const encoded=JSON.stringify(capture);
 assert.ok(Buffer.byteLength(encoded)<CAPTURE_STATE_MAX_BYTES);
 assert.ok(encoded.includes(image.pixels));assert.ok(!encoded.includes('private.jpeg')&&!encoded.includes('/hidden')&&!encoded.includes('secret default'));
 assert.equal((safeOfficeScene({...raw,showMovieBillboards:false}) as any).approvedMoviePosters,undefined);
});

test('two editable movie boards keep their artwork identity and reject mutual or shared board overlap',async()=>{
 const {movieBillboardPositions,snapMovieBoard,safeMovieBoardPlacements}=await import('../shared/movie-billboards.ts');
 const version=versionBoardPoint(TOKEN_BOARD_DEFAULT),base=movieBillboardPositions(TOKEN_BOARD_DEFAULT,version);
 const owner=snapMovieBoard('movie.owner',[282,729],TOKEN_BOARD_DEFAULT,version,base);
 assert.deepEqual(owner,[280,728]);
 const first={'movie.owner':owner!};
 const resized=movieBillboardPositions(TOKEN_BOARD_DEFAULT,version,first);
 assert.deepEqual(resized,[[280,728],base[1]]);
 const cinema=snapMovieBoard('movie.cinema',[361,729],TOKEN_BOARD_DEFAULT,version,resized);
 assert.deepEqual(cinema,[360,728]);
 const both={'movie.owner':owner!,'movie.cinema':cinema!};
 assert.deepEqual(movieBillboardPositions(TOKEN_BOARD_DEFAULT,version,both),[[280,728],[360,728]]);
 assert.equal(snapMovieBoard('movie.owner',[363,728],TOKEN_BOARD_DEFAULT,version,[[280,728],[360,728]]),null);
 assert.equal(snapMovieBoard('movie.owner',[524,732],TOKEN_BOARD_DEFAULT,version,base),null);
 assert.equal(snapMovieBoard('movie.cinema',[646,727],TOKEN_BOARD_DEFAULT,version,base),null);
 assert.equal(snapMovieBoard('movie.cinema',[1280,690],TOKEN_BOARD_DEFAULT,version,base),null);
 assert.deepEqual(movieBillboardPositions(TOKEN_BOARD_DEFAULT,version,{'movie.cinema':cinema!}),[base[0],[360,728]]);
 assert.deepEqual(safeMovieBoardPlacements({'movie.owner':owner,'movie.cinema':owner,path:'/private'}),first);
});

test('movie placements survive document save, independent merge and anonymous public projection',async()=>{
 const m=await import('../editor/doc-sync.ts');
 const {projectOfficeForLive}=await import('../shared/live-office-model.ts');
 const {DEFAULT_BOTWORLD_DOCUMENT,createEmptySnapshot}=await import('./types.ts');
 const base={...DEFAULT_BOTWORLD_DOCUMENT},owner={'movie.owner':[280,728] as const},cinema={'movie.cinema':[360,728] as const};
 const left={...base,movieBoardPlacements:owner},right={...base,movieBoardPlacements:cinema};
 const both=m.mergeBotWorldDocuments(base,left,right);
 assert.deepEqual(both.movieBoardPlacements,{...owner,...cinema});
 assert.deepEqual(m.decodeBotWorldContent(m.encodeBotWorldContent(both)).movieBoardPlacements,{...owner,...cinema});
 assert.deepEqual(m.mergeBotWorldDocuments(both,both,right).movieBoardPlacements,cinema);
 const args={theme:'startup_office',atmosphere:'auto',weather:'auto',appearances:{},movieBoardPlacements:both.movieBoardPlacements} as const;
 const scene=projectOfficeForLive(createEmptySnapshot(),args);
 assert.deepEqual(scene.movieBoardPlacements,{...owner,...cinema});
 assert.equal(safeOfficeScene({...scene,showMovieBillboards:false}).movieBoardPlacements,undefined);
 assert.equal(safeOfficeScene({...scene,theme:'cozy_cafe'}).movieBoardPlacements,undefined);
 assert.equal(safeOfficeScene({...scene,movieBoardPlacements:{...owner,path:'/private'}}).movieBoardPlacements?.['movie.owner']?.[0],280);
});

test('shared board relocation never makes both unedited movie roles vanish',async()=>{
 const {exactVersionBoard}=await import('../shared/office-prop-placement.ts');
 const {TOKEN_BOARD_BAYS}=await import('../shared/token-board.ts');
 for(const token of TOKEN_BOARD_BAYS)for(const x of [112,176,240,320,400,520,560]){
   const version=exactVersionBoard([x,728],token);
   if(version)assert.equal(movieBillboardPositions(token,version).length,2,JSON.stringify({token,version}));
 }
});

test('poster import and rename accept an empty internal label while still requiring approval and safe pixels',async()=>{
 const store=await import('../shared/movie-poster-store.ts');
 const pixels=packed('fe00');
 const cmd=store.readMoviePosterCommand({op:'import',slot:'owner',poster:{approved:true,title:'',pixels},makeDefault:false});
 assert.ok(cmd);
 const imported=store.applyMoviePosterCommand(store.readMoviePosterStore(null),cmd!);
 assert.equal(imported.owner.current?.title,'');
 assert.equal(store.readApprovedMoviePoster({approved:false,title:'',pixels}),null);
 assert.equal(store.readApprovedMoviePoster({approved:true,title:'../../private.png',pixels}),null);
 assert.equal(store.readMoviePosterCommand({op:'rename',slot:'owner',title:''})?.op,'rename');
 const capture=safeCaptureState({scene:{theme:'startup_office',approvedMoviePosters:store.moviePosterDisplay(imported)}},3000);
 assert.deepEqual(capture.scene.approvedMoviePosters,{owner:{approved:true,pixels}});
});

test('the shared day/night painter shows approved pixels only; either empty lightbox uses art without any title',async()=>{
 const {paintMovieBillboards}=await import('../shared/movie-billboards-paint.ts');
 const words:string[]=[], draw:unknown[][]=[];
 const legacy={owner:{approved:true as const,title:'Old internal label',pixels:packed('0001')}};
 const fakeContext=new Proxy({}, {get:(_obj,key)=>key==='fillText'||key==='strokeText'?(value:string)=>{words.push(value);}:
   key==='drawImage'?(...args:unknown[])=>{draw.push(args);} : ()=>{}});
 const existing=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>({fillRect(){}})})}});
 try{
   for(const phase of ['day','sunset','night'] as const){
     paintMovieBillboards(fakeContext as CanvasRenderingContext2D,[[77,732],[156,732]],phase,legacy);
   }
   assert.equal(draw.length,3);
   for(const args of draw){
     const [x,y,w,h]=args.slice(1) as number[];
     assert.equal(w,50);assert.equal(x+w/2,0);
     assert.ok(Math.abs(w/h-44/50)<1e-9&&w*h>44*50*1.28,'the image is proportionally enlarged by about 29%');
     assert.ok(y>=-74&&y+h<=-12,'poster fills the former title/caption space without expanding its board');
   }
   assert.deepEqual(words,[]);
 }finally{if(existing)Object.defineProperty(globalThis,'document',existing);else Reflect.deleteProperty(globalThis,'document');}
});
