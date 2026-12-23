import {assert,test} from 'orca/testing';
import {CHRISTMAS_GIFT_SPOTS,CHRISTMAS_TREE} from '../shared/studio-christmas.ts';
import {PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {TOKEN_BOARD_BAYS,TOKEN_BOARD_DEFAULT,boardBody,boardFoot,compactTokens,tokenUsd,
 snapTokenBoard,tokenBoardClear,exactTokenBoard,tokenBoardPoint,tokenBoardDisplay,safeUsageReadout} from '../shared/token-board.ts';
import {tokenBoardPart} from '../shared/token-board-paint.ts';

test('the LED default and every snapped bay is on walkable floor outside routes, furniture, the tree, parcels and the HUD',()=>{
 assert.ok(TOKEN_BOARD_BAYS.length>=7);
 assert.ok(TOKEN_BOARD_DEFAULT[0]<CHRISTMAS_TREE.x&&TOKEN_BOARD_DEFAULT[1]>CHRISTMAS_TREE.y);
 for(const bay of TOKEN_BOARD_BAYS){
  assert.ok(tokenBoardClear(bay));
  assert.deepEqual(snapTokenBoard([bay[0]+6,bay[1]+5]),bay);
  assert.equal(exactTokenBoard(bay),bay);
  const [l,t,r,b]=boardBody(bay),[fl,ft,fr,fb]=boardFoot(bay);
  assert.ok(petalFloorSegmentClear([fl,ft],[fr,ft]));assert.ok(petalFloorSegmentClear([fl,fb],[fr,fb]));
  for(const [x,y,a,d] of PETAL_FLOOR_OBSTACLES)assert.ok(r<=x||l>=a||b<=y||t>=d);
  for(const point of CHRISTMAS_GIFT_SPOTS)assert.ok(point.x<l||point.x>r||point.y<t||point.y>b);
 }
 for(const p of [[35,55],[1000,645],[1290,630],[CHRISTMAS_TREE.x,CHRISTMAS_TREE.y],[651,672],[743,708],[906,437],[1050,760],[Infinity,120],[690,544]] as const){
  assert.equal(exactTokenBoard(p),null);assert.equal(snapTokenBoard(p),null);
 }
 assert.deepEqual(tokenBoardPoint({path:'/not-a-location'}),TOKEN_BOARD_DEFAULT);
 assert.equal(tokenBoardPart(TOKEN_BOARD_DEFAULT,[684,682]),'reset');
 assert.equal(tokenBoardPart(TOKEN_BOARD_DEFAULT,[625,687]),'grab');
 assert.equal(tokenBoardPart(TOKEN_BOARD_DEFAULT,[588,726]),null);
});
test('readout accepts a genuine zero but never treats an absent sample as zero; money is optional and not converted',()=>{
 const t=1_800_000_000_000;
 assert.deepEqual(safeUsageReadout({today:0,total:136_900_000_000,asOf:t},t),{today:0,total:136_900_000_000,asOf:t});
 assert.equal(compactTokens(0,'zh-CN'),'0');assert.equal(compactTokens(136_900_000_000,'en'),'137B');
 assert.equal(compactTokens(4_312_123,'zh-CN'),'431万');assert.equal(compactTokens(12300,'ko'),'12.3K');
 assert.equal(compactTokens(999_900,'en'),'1M');
 assert.equal(compactTokens(99_999_999,'zh-CN'),'1亿');
 assert.equal(compactTokens(9_999,'zh-CN'),'1万');
 assert.equal(tokenUsd(21.45,'en'),'US$21.45');
 assert.equal(safeUsageReadout({total:55,asOf:t},t),null);
 assert.equal(safeUsageReadout({today:2,total:1,asOf:t},t),null);
 assert.equal(safeUsageReadout({today:-2,total:100,asOf:t},t),null);
 assert.equal(safeUsageReadout({today:0,total:100,asOf:t+6000},t),null);
 assert.deepEqual(tokenBoardDisplay({point:TOKEN_BOARD_DEFAULT,rawProject:'PRIVATE_X',readout:{today:0,total:7,costUsd:0,asOf:t,model:'PRIVATE_Y'}},t),
  {point:TOKEN_BOARD_DEFAULT,readout:{today:0,total:7,costUsd:0,asOf:t}});
 assert.deepEqual(tokenBoardDisplay({point:TOKEN_BOARD_DEFAULT,readout:{today:0,total:5,asOf:t-9*24*60*60_000}},t),
  {point:TOKEN_BOARD_DEFAULT});
});

test('three title lines fit an exact seven-digit rank inside the scoreboard, including the private reset handle',async()=>{
 const {paintBoardTitle}=await import('../shared/token-board-paint.ts');
 const {TOKEN_BOARD_COPY}=await import('../shared/i18n-token-board.ts');
 for(const l of ['zh-CN','en','ko'] as const)for(const privateControls of [true,false]){
  const painted:Array<{text:string;x:number;y:number;width?:number;font:string}>=[];
  const ctx={
   font:'',fillStyle:'',textAlign:'',textBaseline:'',
   measureText(s:string){return {width:s.length*5.2};},
   fillText(text:string,x:number,y:number,width?:number){painted.push({text,x,y,width,font:this.font});},
  } as unknown as CanvasRenderingContext2D;
  paintBoardTitle(ctx,TOKEN_BOARD_COPY[l].title,9_999_999,privateControls,false);
  assert.deepEqual(painted.map(p=>p.text),[TOKEN_BOARD_COPY[l].title,'#9999999']);
  assert.ok(painted.every(p=>p.x>=-35&&p.x+(p.width??0)<=(privateControls?26:35)+.001&&p.y===-46));
  assert.match(painted[1].font,/5\.2px/);
  painted.length=0;paintBoardTitle(ctx,TOKEN_BOARD_COPY[l].title,undefined,privateControls,false);
  assert.deepEqual(painted.map(p=>[p.text,p.x]),[[TOKEN_BOARD_COPY[l].title,0]]);
 }
});
