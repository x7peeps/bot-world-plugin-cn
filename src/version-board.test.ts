import {assert,test} from 'orca/testing';
import {createEmptySnapshot} from './types.ts';
import {loadVersionBoardPackage} from './version-board-package.ts';
import {readVersionBoardDisplay,versionBoardBody,versionBoardFromPackage,versionBoardPoint} from '../shared/version-board.ts';
import {boardBody,TOKEN_BOARD_BAYS,TOKEN_BOARD_DEFAULT} from '../shared/token-board.ts';
import {PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {projectOfficeForLive,safeOfficeScene} from '../shared/live-office-model.ts';
import {idleOfflineScene,safeCaptureState} from '../shared/live-output-state.ts';

const running={version:'1.7.4'};
const bundled={packagedFor:'1.7.4',changes:['versionBoard']};
const receipt={source:'catalog-confirmed',releaseId:'release-17',version:'1.7.4'};
const exact={runningVersion:'1.7.4',changes:['versionBoard']};

test('the actual plugin manifest and packaged notes load without inventing a release receipt',async()=>{
  assert.deepEqual(await loadVersionBoardPackage(),{runningVersion:'1.7.36',changes:['advisorGestures','versionBoard','ownerIdleRoam','movieBillboards','deliveryPreview','toolbarHints','broadcastReports','coworkerRoleNames','movieLightboxControls','ownerVoiceDefault','captureResolution','stableCaptureLink','movieImageOnly','rhythmPractice','photoCorner','officeLayout','ledStudio','mapLivePolish','liveConfiguration','cleanBotLabels','displayStock','directStockroom','freeFloorPlacement','studioRugRepair','studioOcclusion','compactLiveConfig','captureLayoutSync','captureLayoutRestore','captureOfficeSelection','preciseFloorPlacement','liveAutoEntry','roomPlay','helperTransfers','approvedLongReports','publicOriginals','twoLineLyrics','visitorPoll','localCatalog','voiceThanksV3','guestProgression','ownerAvatarReplies','deliveryCardBatches','nasStudioAlbum','streamGeneration','ownerStateQuestions','remainingDecor','movingTree','privateAlbumRecovery','spriteRecovery','guestGathering','guestReadableNames','guestSelfWalk','eventCountCompat','guestChatMoments','noIdleGuides','protectedLiveLayout','layoutSaveRecovery','sharedDeskOrnaments','ornamentStockroom','treeStockroom','albumCover','guestDoorRecency','deliveryMediaV3','originalZoneStyle'],currentChanges:['originalZoneStyle']});
  assert.deepEqual(versionBoardFromPackage(running,undefined),{runningVersion:'1.7.4',changes:[]});
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,packagedFor:'1.7.3',receipt}),{runningVersion:'1.7.4',changes:[]});
  assert.equal(versionBoardFromPackage(undefined,bundled),null);
});

test('only the verified explicit packaged receipt supplies published state, never version parity on its own',()=>{
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt}),{...exact,publishedVersion:'1.7.4'});
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt:{...receipt,version:'1.6.10'}}),{...exact,publishedVersion:'1.6.10'});
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt:{...receipt,version:'1.7.5'}}),{...exact,publishedVersion:'1.7.5'});
  for(const forged of [
    {...receipt,source:'git-tag'}, {...receipt,releaseId:'../private/file'},
    {version:'1.7.4'}, {source:'catalog-confirmed',releaseId:'release-17',version:'1.07.4'}
  ])assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt:forged}),exact);
  for(const bad of ['1.7.4\nprivate','1.7.4\n','01.7.4','1.7.4-alpha','https://example.invalid/1.7.4','123456789.1.1',null]){
    assert.equal(readVersionBoardDisplay({runningVersion:bad,changes:['versionBoard']}),null);
  }
});

test('room and capture accept only bounded known summaries and approved version fields, retaining the board on transport loss',()=>{
  const snapshot=createEmptySnapshot(),now=55_000,base={theme:'startup_office' as const,atmosphere:'auto' as const,weather:'auto' as const,appearances:{}};
  const injection={runningVersion:'1.7.4',publishedVersion:'1.7.3',changes:['versionBoard','[example] /private/cue','advisorGestures','versionBoard','ownerIdleRoam'],
    position:[1,1],controls:true,receipt,secret:'MUST_NOT_LEAK'};
  const expected={runningVersion:'1.7.4',publishedVersion:'1.7.3',changes:['versionBoard','advisorGestures','ownerIdleRoam']};
  const scene=projectOfficeForLive(snapshot,{...base,versionBoard:readVersionBoardDisplay(injection)},undefined,now);
  assert.deepEqual(scene.versionBoard,expected);
  const capture=safeCaptureState({feed:'retrying',scene:{...scene,versionBoard:injection}},now,false,true);
  assert.deepEqual(capture.scene.versionBoard,expected);
  assert.deepEqual(idleOfflineScene(capture.scene).versionBoard,expected);
  assert.ok(!JSON.stringify(capture).match(/controls|MUST_NOT_LEAK|position|\/private\/cue|releaseId/));
  assert.equal(safeOfficeScene({...scene,theme:'cozy_cafe'}).versionBoard,undefined);
  assert.equal(projectOfficeForLive(snapshot,{...base,versionBoard:null},undefined,now).versionBoard,undefined);
});

test('both authored bays clear furniture and never overlap any committed Token bay or door/HUD region',()=>{
  const overlap=(a:readonly number[],b:readonly number[])=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const main=versionBoardPoint(),second=versionBoardPoint(main);
  assert.notDeepEqual(main,second);
  for(const q of [main,second]){
    const b=versionBoardBody(q);
    assert.ok(!PETAL_FLOOR_OBSTACLES.some(r=>overlap(b,r)),String(q));
    assert.ok(petalFloorSegmentClear([q[0]-32,q[1]],[q[0]+32,q[1]]));
    assert.ok(b[0]>=30&&b[2]<=940&&b[1]>=645&&b[3]<=744);
  }
  assert.deepEqual(versionBoardPoint(TOKEN_BOARD_DEFAULT),main);
  for(const token of TOKEN_BOARD_BAYS){
    assert.ok(!overlap(versionBoardBody(versionBoardPoint(token)),boardBody(token)),String(token));
  }
});

test('the packaged board keeps the cumulative history and includes the stable link, image-only lightboxes and rhythm game',async()=>{
 const listed=(await loadVersionBoardPackage())?.changes;
 assert.equal(listed?.length,64);
 assert.ok(listed?.includes('guestDoorRecency')&&listed.includes('originalZoneStyle')&&!listed.includes('regionNames')&&listed.includes('deliveryMediaV3'));
 assert.ok(listed?.includes('guestGathering')&&listed.includes('guestReadableNames')&&listed.includes('guestSelfWalk')&&listed.includes('eventCountCompat'));
 assert.ok(listed?.includes('remainingDecor')&&listed.includes('movingTree'));
 assert.ok(listed?.includes('ledStudio'));
 assert.ok(listed?.includes('officeLayout'));
 assert.ok(listed?.includes('rhythmPractice'));
 assert.ok(listed?.includes('photoCorner'));
 assert.ok(listed?.includes('movieImageOnly'));
 assert.ok(listed?.includes('stableCaptureLink'));
 assert.ok(listed?.includes('captureResolution'));
 assert.ok(listed?.includes('ownerVoiceDefault'));
 assert.ok(listed?.includes('movieLightboxControls'));
 assert.ok(listed?.includes('coworkerRoleNames'));
 assert.ok(listed?.includes('toolbarHints')&&listed.includes('broadcastReports')&&listed.includes('advisorGestures'));
});

test('the movable board snaps to open ground rather than a fixed bay, and cannot overlap other fixtures',async()=>{
 const {exactVersionBoard,snapVersionBoard,releaseBoardPart}=await import('../shared/office-prop-placement.ts');
 const free=[344,728] as const;
 assert.deepEqual(snapVersionBoard([346,729]),free);
 assert.equal(exactVersionBoard([346,729]),null);
 assert.equal(snapVersionBoard([514,288]),null,'assigned desks remain fixed');
 assert.equal(snapVersionBoard([1280,696]),null,'door remains clear');
 assert.equal(snapVersionBoard([8,736]),null,'wall remains fixed');
 assert.equal(snapVersionBoard([644,728],[649,730]),null,'Token board is not displaced');
 assert.equal(snapVersionBoard([344,728],undefined,[[320,650,368,732]]),null,'existing movie frame is not displaced by the gesture');
 assert.equal(releaseBoardPart(free,[344-44,728-52]),'grab');
 assert.equal(releaseBoardPart(free,[344+45,728]),'reset');
 assert.equal(releaseBoardPart(free,[344,728-40]),null);
});

test('a validated document placement round-trips and projects only its shared coordinates',async()=>{
 const {decodeBotWorldContent,encodeBotWorldContent,mergeBotWorldDocuments}=await import('../editor/doc-sync.ts');
 const {DEFAULT_BOTWORLD_DOCUMENT}=await import('./types.ts');
 const initial={...DEFAULT_BOTWORLD_DOCUMENT};
 const moved={...initial,versionBoardPlacement:[344,728] as const};
 const wire=encodeBotWorldContent(moved);
 assert.deepEqual(decodeBotWorldContent(wire).versionBoardPlacement,[344,728]);
 assert.equal(decodeBotWorldContent({kind:'text',text:JSON.stringify({...moved,versionBoardPlacement:[650,550]})}).versionBoardPlacement,undefined);
 assert.deepEqual(mergeBotWorldDocuments(initial,initial,moved).versionBoardPlacement,[344,728]);
 assert.equal(mergeBotWorldDocuments(moved,moved,{...moved,versionBoardPlacement:null}).versionBoardPlacement,undefined);
 const snapshot=createEmptySnapshot(),now=Date.now();
 const projection=projectOfficeForLive(snapshot,{theme:'startup_office',atmosphere:'auto',weather:'auto',appearances:{},versionBoard:bundledAsDisplay(),versionBoardPlacement:moved.versionBoardPlacement},undefined,now);
 function bundledAsDisplay(){return {runningVersion:'1.7.7',changes:['versionBoard'] as const};}
 assert.deepEqual(projection.versionBoardPlacement,[344,728]);
 assert.equal(safeOfficeScene({...projection,versionBoardPlacement:{x:344,y:728,path:'/private/test'}}).versionBoardPlacement,undefined);
 assert.equal(safeOfficeScene({...projection,theme:'cozy_cafe'}).versionBoardPlacement,undefined);
 assert.equal(safeOfficeScene({...projection,versionBoard:undefined}).versionBoardPlacement,undefined);
});

test('capture version-board updates require the owning editor and public capture cannot write them',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const worker=source('src/worker.ts').split("handle('botWorld.captureVersionBoard'")[1].split("handle('botWorld.captureOwnerPose'")[0];
 assert.match(worker,/ctx\.panel\.surface!=='editor'/);
 assert.match(worker,/ctx\.panel\.id!==this\.capturePanelId/);
 assert.match(worker,/status\(\)\.phase!=='ready'/);
 assert.match(worker,/key!=='point'&&key!=='movieBoardPlacements'/);
 assert.doesNotMatch(source('live-output/capture-entry.ts'),/captureVersionBoard|onMoveVersionBoard/);
});


test('the real board painter lays out the current left-aligned numbered rows and no catalog footer in every language',async()=>{
 const {paintVersionBoard}=await import('../shared/version-board-paint.ts');
 const {VERSION_BOARD_COPY}=await import('../shared/i18n-version-board.ts');
 const actual=await loadVersionBoardPackage();assert.ok(actual);
 const cases=[
   ['zh-CN',['原版标识']],
   ['en',['Original labels']],
   ['ko',['기존 표식']],
 ] as const;
 for(const [locale,expected] of cases)for(const publishedVersion of [undefined,actual.runningVersion,'8.2.0']){
   type Draw={text:string;x:number;y:number;w:number;align:CanvasTextAlign};
   const rendered:Draw[]=[];
   const ctx:Pick<CanvasRenderingContext2D,'textAlign'|'fillText'|'save'|'restore'|'translate'|'beginPath'|'ellipse'|'fill'|'fillRect'>={
     textAlign:'center',save(){},restore(){},translate(){},beginPath(){},ellipse(){},fill(){},fillRect(){},
     fillText(text,x,y,w){rendered.push({text,x,y,w:w??Infinity,align:this.textAlign});},
   };
   paintVersionBoard(ctx as CanvasRenderingContext2D,[514,730],{...actual,publishedVersion},'day',locale);
   const [header,title,...rows]=rendered;
   assert.equal(header.text,VERSION_BOARD_COPY[locale].header+(publishedVersion?' · '+VERSION_BOARD_COPY[locale].published.replace('{version}',publishedVersion):''));
   assert.ok(!header.text.includes('待确认'),'no fabricated catalog status');
   assert.equal(title.text,VERSION_BOARD_COPY[locale].title.replace('{version}',actual.runningVersion));
   assert.deepEqual(rows.map(v=>v.text),expected.flatMap((text,i)=>[(i+1)+'.',text]));
   assert.ok(rows.every(v=>v.align==='left'&&v.x>=-52&&v.x+v.w<=52&&v.y>-41&&v.y<-11));
   assert.equal(new Set(rows.filter((_,i)=>i%2===0).map(v=>v.x)).size,1);
   assert.equal(new Set(rows.filter((_,i)=>i%2===1).map(v=>v.x)).size,1);
 }
});

test('a partially populated package lists only features it actually contains, with consecutive numbers',async()=>{
 const {versionBoardSummary}=await import('../shared/version-board-paint.ts');
 assert.deepEqual(versionBoardSummary({runningVersion:'1.7.23',changes:[]},'zh-CN'),[]);
 assert.deepEqual(versionBoardSummary({runningVersion:'1.7.23',changes:['broadcastReports','captureResolution']},'zh-CN'),['报告简报','分辨率']);
 assert.deepEqual(versionBoardSummary({runningVersion:'1.7.23',changes:['movieBillboards']},'zh-CN'),['电影灯箱']);
});
