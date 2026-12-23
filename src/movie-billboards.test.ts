import {assert,test} from 'orca/testing';
import {movieBillboardBody,movieBillboardPositions} from '../shared/movie-billboards.ts';
import {boardBody,TOKEN_BOARD_BAYS,TOKEN_BOARD_DEFAULT} from '../shared/token-board.ts';
import {versionBoardBody,versionBoardPoint} from '../shared/version-board.ts';
import {PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {safeOfficeScene} from '../shared/live-office-model.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';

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
