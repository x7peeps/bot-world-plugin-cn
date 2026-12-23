import {assert,test} from 'orca/testing';
import {createEmptySnapshot,type BotState} from './types.ts';
import {defaultOfficeLayout} from '../shared/office-layout.ts';
import {photoOfficeFloorPlan,PHOTO_LAYOUT_REGISTRY} from '../shared/office-floor-plan.ts';
import {OfficePhotoVisitDirector,PHOTO_FIRST_VISIT_MS,photoVisitPose,safeOfficePhotoFrame} from '../shared/office-photo-visits.ts';

const plan=photoOfficeFloorPlan(defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY))!;
function fixture(){
 const snap=createEmptySnapshot();
 snap.runtime.connected=true;snap.initialSyncComplete=true;
 const actors=[{id:'alpha',slot:1,foot:[632,435] as const},{id:'bravo',slot:2,foot:[870,620] as const},{id:'charlie',slot:3,foot:[923,550] as const}];
 for(const {id} of actors){
  snap.botOrder.push(id);
  snap.bots[id]={id,status:{kind:'Idle'},paused:false,currentTool:null,activeWorkerCount:0,needsYouCount:0} as BotState;
 }
 return {snap,actors};
}
const assign=(f:ReturnType<typeof fixture>,now:number,plan_=plan,arrived:readonly number[]=[])=>({snapshot:f.snap,actors:f.actors,now,plan:plan_,arrived,enabled:true});

test('real idle visits reserve up to three separate seats; no card before a rendered arrival',()=>{
 const f=fixture(),d=new OfficePhotoVisitDirector();
 assert.equal(d.tick(assign(f,1000)),null);
 const first=1000+PHOTO_FIRST_VISIT_MS;
 const going=d.tick(assign(f,first))!;
 assert.equal(going.traces.length,3);
 assert.equal(new Set(going.traces.map(t=>t.seat)).size,3);
 assert.equal(going.cardSlot,undefined);
 const later=first+12_000;
 assert.equal(d.tick(assign(f,later))?.cardSlot,undefined);
 const at=d.tick(assign(f,later+100,plan,[1,2]))!;
 assert.equal(at.cardSlot,1);
 const pose=photoVisitPose(at.traces[0],later+100);
 assert.deepEqual(pose.point,plan.photo.seats[0]);
 assert.equal(pose.moving,false);
 assert.equal(pose.facing,'Down','arrived photography visitors pose toward the camera');
 assert.equal(safeOfficePhotoFrame({...at,privateChat:'do-not-copy'},plan,later+100)?.cardSlot,1);
 assert.equal(safeOfficePhotoFrame(at,plan,later+10_000),null);
});

test('long sleep and work do not qualify; work arriving at the exhibit stops the card',()=>{
 const f=fixture(),d=new OfficePhotoVisitDirector();
 f.snap.bots.bravo.status={kind:'Working',tool:null};
 const actors=f.actors.map(a=>a.id==='charlie'?{...a,sleeping:true}:a);
 d.tick({...assign(f,1),actors});
 const start=1+PHOTO_FIRST_VISIT_MS;
 const outbound=d.tick({...assign(f,start),actors})!;
 assert.deepEqual(outbound.traces.map(t=>t.slot),[1]);
 const arrived=d.tick({...assign(f,start+9000,plan,[1]),actors})!;
 assert.equal(arrived.cardSlot,1);
 f.snap.bots.alpha.status={kind:'Working',tool:null};
 const interrupted=d.tick({...assign(f,start+9150,plan,[1]),actors})!;
 assert.equal(interrupted.cardSlot,undefined);
 assert.equal(interrupted.traces[0].phase,'return');
 assert.deepEqual(interrupted.traces[0].path.at(-1),actors[0].foot);
});

test('public photo traces cannot move a Working role outbound or expose any raw source ID or product text',async()=>{
 const {projectOfficeForLive,safeOfficeScene}=await import('../shared/live-office-model.ts');
 const {PHOTO_LOCAL_CARD}=await import('../shared/photo-local-card.ts');
 const {isSafeLiveReply}=await import('../shared/live-reply-policy.ts');
 const f=fixture(),now=1_000_000,path=plan.visitorRoute([632,435],0)!;
 const frame={at:now,anchor:[655,470] as const,traces:[{slot:1,seat:0 as const,start:now-9000,path,phase:'out' as const,
   id:'private-source'}],cardSlot:1,description:'untrusted product content'};
 const prefs={theme:'startup_office',atmosphere:'auto',weather:'auto',appearances:{},photoVisitors:frame} as const;
 const empty=projectOfficeForLive(f.snap,prefs,undefined,now);
 assert.equal(empty.photoVisitors?.cardSlot,1);
 assert.doesNotMatch(JSON.stringify(empty.photoVisitors),/private-source|untrusted product/);
 f.snap.bots.alpha.status={kind:'Working',tool:null};
 assert.equal(projectOfficeForLive(f.snap,prefs,undefined,now).photoVisitors,undefined);
 assert.equal(safeOfficeScene({...empty,photoVisitors:{...frame,traces:[{...frame.traces[0],path:[[700,500],[700,643]]}]}},now).photoVisitors,undefined);
 for(const x of Object.values(PHOTO_LOCAL_CARD)){assert.ok([...x.intro].length<=49);assert.ok(isSafeLiveReply(x.intro));}
});

test('real approved movie rasters and multiple anonymous visits coexist inside the dedicated capture budget',async()=>{
 const {projectOfficeForLive}=await import('../shared/live-office-model.ts');
 const {CAPTURE_STATE_MAX_BYTES,safeCaptureState,idleOfflineScene}=await import('../shared/live-output-state.ts');
 const {MOVIE_POSTER_W,MOVIE_POSTER_H,encodeMoviePosterPixels}=await import('../shared/movie-poster-store.ts');
 const f=fixture(),now=1_500_000;
 for(let i=4;i<=20;i++){
  const id='spare-private-'+i;
  f.snap.botOrder.push(id);
  f.snap.bots[id]={...f.snap.bots.alpha,id,name:'hidden actor '+i} as BotState;
 }
 const director=new OfficePhotoVisitDirector();
 director.tick(assign(f,now-PHOTO_FIRST_VISIT_MS));
 const frame=director.tick(assign(f,now))!;
 assert.equal(frame.traces.length,3);
 const raw=new Uint8ClampedArray(MOVIE_POSTER_W*MOVIE_POSTER_H*4).fill(177);
 const p={approved:true as const,title:'Sample poster',pixels:encodeMoviePosterPixels(raw)!};
 const prefs={theme:'startup_office',atmosphere:'auto',weather:'auto',appearances:{},
  movieBoardPlacements:{'movie.owner':[280,728],'movie.cinema':[360,728]},
  approvedMoviePosters:{owner:p,cinema:p},photoVisitors:frame} as const;
 const projected=projectOfficeForLive(f.snap,prefs,undefined,now);
 const safe=safeCaptureState({feed:'connected',scene:projected},now,false,true);
 assert.equal(safe.scene.approvedMoviePosters?.owner&&safe.scene.approvedMoviePosters.owner.pixels,p.pixels);
 assert.equal(safe.scene.photoVisitors?.traces.length,3);
 assert.deepEqual(safe.scene.movieBoardPlacements,prefs.movieBoardPlacements);
 const wire=JSON.stringify(safe);
 assert.ok(Buffer.byteLength(wire)<CAPTURE_STATE_MAX_BYTES, 'all three visit traces and both rasters fit');
 assert.doesNotMatch(wire,/hidden actor|spare-private-/);
 const offline=idleOfflineScene(safe.scene);
 assert.equal(offline.photoVisitors,undefined);
 assert.equal(offline.approvedMoviePosters,undefined);
});

test('active visitor projection refreshes before its TTL on both dedicated capture response paths',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../live-output/capture-entry.ts',import.meta.url),'utf8');
 for(const context of ['previous?','state']){
  const root=context==='state'?'state':'previous?';
  const music=source.indexOf('if('+root+'.qqMusic)delay=QQ_MUSIC_INTERVAL');
  const visits=source.indexOf('if('+root+'.scene.photoVisitors)delay=Math.min(delay,900)');
  assert.ok(music>=0 && visits>music, 'visitor refresh overrides slower music sampling: '+context);
 }
});
