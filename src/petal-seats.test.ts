import { assert,test } from 'orca/testing';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { StageLayout } from '../shared/motion.ts';
import { DeskMoveDirector } from '../shared/desk-moves.ts';
import { PETAL_FLOOR_OBSTACLES,petalFloorSegmentClear } from '../shared/map-navigation.ts';
import { PETAL_FACILITIES } from '../shared/petal-recreation.ts';
import { deskPreferencesAfterDrop,petalFacilityDrop,resolvePetalDrop } from '../shared/petal-seats.ts';
import { createEmptySnapshot,DEFAULT_BOTWORLD_DOCUMENT,type DeskCoordinate,type BotState } from './types.ts';
import { decodeBotWorldContent,encodeBotWorldContent } from '../editor/doc-sync.ts';

const theme=getThemeConfig('startup_office');
function fixture(count:number){
 const s=createEmptySnapshot();s.runtime.connected=true;
 for(let i=0;i<count;i++){
  const id='b'+i;s.botOrder.push(id);
  s.bots[id]={id,name:id,agent:'claude',paused:false,specialty:'dev',status:{kind:'Working',tool:null},currentTool:null,
    currentTaskTitle:null,lastActivityAt:0,homeChatId:null,needsYouCount:0,activeWorkerCount:0} as BotState;
 }
 return s;
}

test('fuzzy return and alternate overflow seats survive .botworld encoding',()=>{
 const s=fixture(15), id='b0';
 let prefs:Record<string,DeskCoordinate>={};
 const drop=(raw:DeskCoordinate)=>{
  const d=resolvePetalDrop(theme,StageLayout.fromSnapshot(s,theme,prefs).botDesks,id,raw)!;
  prefs=deskPreferencesAfterDrop(prefs,id,d.at,d.clearOverride);
  prefs=decodeBotWorldContent(encodeBotWorldContent({...DEFAULT_BOTWORLD_DOCUMENT,customDeskPositions:prefs})).customDeskPositions!;
  return StageLayout.fromSnapshot(s,theme,prefs).botDesks.get(id)!;
 };
 assert.equal(drop({x:330,y:321}).screen,undefined);
 const overflow=drop({x:432,y:651});
 assert.equal(overflow.slot,18);
 assert.equal(overflow.homeSlot,0);
 assert.deepEqual(overflow.screen,theme.officeInteractions!.screens[18]);
 assert.deepEqual(overflow.keepsakePoint,theme.officeInteractions!.keepsakePoints![18]);
 assert.deepEqual(prefs.b0,{x:423,y:658});
 const home=drop({x:182,y:305});
 assert.ok(!Object.hasOwn(prefs,id));
 assert.equal(home.slot,0);
 assert.deepEqual(home.screen,theme.officeInteractions!.screens[0]);
});

test('14 regular + 6 overflow tolerate old offsets; occupied targets refuse duplicates',()=>{
 const s=fixture(20),layout=StageLayout.fromSnapshot(s,theme,{b0:{x:170,y:320},b19:{x:521,y:666},b12:{x:290,y:314}});
 const k=[...layout.botDesks.values()];
 assert.equal(k.filter(d=>d.screen).length,20);
 assert.equal(new Set(k.map(d=>d.slot)).size,20);
 assert.deepEqual(layout.botDesks.get('b0')?.screen,theme.officeInteractions!.screens[0]);
 assert.deepEqual(layout.botDesks.get('b19')?.screen,theme.officeInteractions!.screens[19]);
 assert.equal(resolvePetalDrop(theme,layout.botDesks,'b0',{x:281,y:318}),null);
 assert.equal(layout.botDesks.get('b12')?.slot,12);
});

test('physical destination controls facing/helper side; other themes freely place desks',()=>{
 const s=fixture(1);
 const authored={...theme,botDesks:theme.botDesks.map(d=>d.slot===1?{...d,facing:'left' as const,workerOffset:[51,-1] as [number,number]}:d)};
 const end=StageLayout.fromSnapshot(s,authored,{b0:{x:275,y:319}}).botDesks.get('b0')!;
 assert.equal(end.slot,1);assert.equal(end.facing,'left');assert.deepEqual(end.workerOffset,[51,-1]);
 const other=getThemeConfig('cozy_cafe'),old=other.botDesks[0],floor={x:old.x+3,y:old.y+2};
 const legacy=StageLayout.fromSnapshot(s,other,{b0:floor}).botDesks.get('b0')!;
 assert.deepEqual([legacy.x,legacy.y,legacy.facing],[floor.x,floor.y,old.facing]);
});

test('the collectible placement phase starts at the newly snapped chair',()=>{
 const s=fixture(1),id='b0',custom={b0:{x:355,y:340}};
 const start=StageLayout.fromSnapshot(s,theme,custom), drop=resolvePetalDrop(theme,start.botDesks,id,{x:176,y:317})!;
 const prefs=deskPreferencesAfterDrop(custom,id,drop.at,drop.clearOverride),finish=StageLayout.fromSnapshot(s,theme,prefs);
 const move=new DeskMoveDirector();
 move.reconcile(start.botDesks,custom,{b0:'duck'},true);
 move.reconcile(finish.botDesks,prefs,{b0:'duck'},true,{id,at:drop.at});
 assert.equal(move.frame(id)?.phase,'place');
 assert.deepEqual(move.frame(id)?.position,{x:173,y:313});
});

test('facility drops distinguish all painted props and feet from custom seats',()=>{
  for (const kind of PETAL_FACILITIES) {
    const {foot,prop}=theme.officeInteractions!.spots[kind];
    for (const [x,y] of [foot,prop]) assert.equal(petalFacilityDrop(theme,{x,y}),kind);
  }
  assert.equal(petalFacilityDrop(theme,{x:173,y:313}),null);
  assert.equal(petalFacilityDrop(getThemeConfig('cozy_cafe'),{x:740,y:341}),null);
});

test('saved coordinates and pointer drops stay off the painted furniture even after clamping',()=>{
  const s=fixture(1);
  const desks=StageLayout.fromSnapshot(s,theme).botDesks;
  for (const [l,t,r,b] of PETAL_FLOOR_OBSTACLES) {
    for (const raw of [{x:l,y:t},{x:r,y:b},{x:(l+r)/2,y:(t+b)/2}]) {
      const dropped=resolvePetalDrop(theme,desks,'b0',raw)!;
      const legacy=StageLayout.fromSnapshot(s,theme,{b0:raw}).botDesks.get('b0')!;
      const restored=StageLayout.fromSnapshot(s,theme,{b0:dropped.at}).botDesks.get('b0')!;
      for (const {x,y} of [dropped.at,legacy,restored]) assert.ok(petalFloorSegmentClear([x,y],[x,y]));
      assert.deepEqual([restored.x,restored.y],[dropped.at.x,dropped.at.y]);
    }
  }
});

test('carrying a keepsake across work rows follows an aisle for the whole transition',()=>{
  const d=new DeskMoveDirector();
  const start=new Map([['b0',{x:173,y:313}]]);
  const end=new Map([['b0',{x:421,y:483}]]);
  d.reconcile(start,{}, {b0:'duck'},true,undefined,true);
  d.reconcile(end,{b0:end.get('b0')!},{b0:'duck'},true,undefined,true);
  let aisle=false;
  for(let i=0;i<500&&d.hasActive;i++){
    const {x,y}=d.frame('b0')!.position;
    assert.ok(petalFloorSegmentClear([x,y],[x,y]));
    aisle ||= x<71||x>609;
    d.step(.01);
  }
  assert.ok(aisle);
  assert.equal(d.hasActive,false);
});
