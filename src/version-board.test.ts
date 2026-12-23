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
  assert.deepEqual(await loadVersionBoardPackage(),{runningVersion:'1.7.7',changes:['broadcastReports']});
  assert.deepEqual(versionBoardFromPackage(running,undefined),{runningVersion:'1.7.4',changes:[]});
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,packagedFor:'1.7.3',receipt}),{runningVersion:'1.7.4',changes:[]});
  assert.equal(versionBoardFromPackage(undefined,bundled),null);
});

test('only the verified explicit packaged receipt supplies published state, never version parity on its own',()=>{
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt}),{...exact,publishedVersion:'1.7.4'});
  assert.deepEqual(versionBoardFromPackage(running,{...bundled,receipt:{...receipt,version:'1.6.10'}}),{...exact,publishedVersion:'1.6.10'});
  for(const forged of [
    {...receipt,source:'git-tag'}, {...receipt,version:'1.7.5'}, {...receipt,releaseId:'../private/file'},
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
