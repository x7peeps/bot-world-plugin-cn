import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {DEFAULT_OWNER_SOFA_SETTING,nextOwnerSofaSetting,OWNER_SOFA_SLOT,ownerSofaFoot,OwnerSofaPreference,readOwnerSofaSetting} from '../shared/owner-sofa-rest.ts';
import {facilitySeats} from '../shared/facility-seats.ts';
import {safeOfficeScene,projectOfficeForLive} from '../shared/live-office-model.ts';
import {MotionDirector} from '../shared/motion.ts';
import {LONG_OFFICE_IDLE_MS} from '../shared/long-office-sleep.ts';
import {createEmptySnapshot,type BotState} from './types.ts';

const theme=getThemeConfig('startup_office');
const geometry=theme.officeInteractions!;
const foot=ownerSofaFoot(geometry);
const boss=[theme.bossDesk.x/theme.designSize[0],theme.bossDesk.y/theme.designSize[1]] as const;
function awake(){
 const owner=new OwnerAvatarController();owner.configurePetalFloor(theme.designSize);return owner;
}
function advance(o:OwnerAvatarController,seconds:number){for(let i=0;i<seconds*4;i++)o.step(.25);}

test('sofa long rest starts only after an owner action and does not expire at 30 minutes, 6 hours or 24 hours',()=>{
 const o=awake();
 advance(o,24*3600);assert.equal(o.longSofa,false);assert.equal(o.roaming,false);
 assert.ok(o.startLongSofa(foot,boss));
 assert.equal(o.longSofa,true);assert.equal(o.sofaResting,false);
 advance(o,26);assert.equal(o.sofaResting,true);assert.equal(o.facilitySlot,OWNER_SOFA_SLOT);
 const here=[o.x,o.y];
 assert.deepEqual(o.recreation?.position,foot);
 for(const seconds of [30*60,6*3600,24*3600]){
  advance(o,seconds);
  o.clearKeys();
  o.setMoveKey('ArrowRight',true);o.setMoveKey('ArrowRight',false);
  o.configurePetalFloor(theme.designSize);
  o.setRoaming(false);o.cancelFacility();o.anchorToBossDesk(boss);
  assert.equal(o.sofaResting,true);assert.deepEqual([o.x,o.y],here);
 }
 assert.equal(o.walkToNormalized(.90,.80),false);
 assert.equal(o.leaveLongSofa(boss),true);assert.equal(o.longSofa,false);
 advance(o,26);assert.notDeepEqual([o.x,o.y],here);assert.equal(o.facility,undefined);
});

test('restored long rest lands on the same central host cushion without taking either bot slot',()=>{
 const fresh=awake();fresh.restoreLongSofa(foot,boss);
 assert.equal(fresh.sofaResting,true);
 const seats=facilitySeats('sofa',geometry);
 assert.deepEqual(fresh.recreation?.position,seats[1]);assert.notDeepEqual(seats[1],seats[0]);assert.notDeepEqual(seats[1],seats[2]);
 const priv=projectOfficeForLive(createEmptySnapshot(),{theme:'startup_office',atmosphere:'night',weather:'rain',appearances:{},ownerSofaRest:true});
 assert.equal(priv.ownerSofaRest,true);
 assert.equal(safeOfficeScene({theme:'cozy_cafe',ownerSofaRest:true}).ownerSofaRest,undefined);
 assert.equal(safeOfficeScene({theme:'startup_office',ownerSofaRest:'sofa',ownerName:'private'}).ownerSofaRest,undefined);
 assert.ok(!JSON.stringify(priv).includes('revision'));
});

test('only an explicit separate facility can interrupt a long sofa rest, and short sofa visits stay short',()=>{
 const o=awake();o.setRoaming(true,boss);
 assert.ok(o.visitFacility('sofa',foot,OWNER_SOFA_SLOT));
 advance(o,30);assert.equal(o.facility,undefined);assert.equal(o.longSofa,false);
 o.restoreLongSofa(foot,boss);
 assert.equal(o.visitFacility('books',geometry.spots.books.foot),false);
 assert.equal(o.longSofa,true);
 assert.equal(o.visitFacility('books',geometry.spots.books.foot,0,undefined,true),true);
 assert.equal(o.longSofa,false);assert.equal(o.facility,'books');
});

test('owner rest preference survives process reload and rejects stale, invalid and failed updates',async()=>{
 let disk=DEFAULT_OWNER_SOFA_SETTING,calls=0;
 const write=async(next:boolean)=>{calls++;disk=nextOwnerSofaSetting(disk,next);return disk;};
 const first=new OwnerSofaPreference(write);
 assert.equal(first.active,false);
 assert.equal(await first.set(true),true);assert.equal(calls,1);
 const transformed=readOwnerSofaSetting(JSON.parse(JSON.stringify(disk)));
 assert.deepEqual(transformed,{version:1,resting:true,revision:1});
 const restored=new OwnerSofaPreference(write);
 restored.ingest(transformed);restored.ingest(DEFAULT_OWNER_SOFA_SETTING);
 assert.equal(restored.active,true);
 assert.equal(await restored.set(false),true);
 assert.deepEqual(disk,{version:1,resting:false,revision:2});
 restored.ingest(transformed);assert.equal(restored.active,false);
 const failed=new OwnerSofaPreference(async()=>{throw Error('isolated disk failure');});
 assert.equal(await failed.set(true),false);assert.equal(failed.active,false);
 assert.equal(readOwnerSofaSetting({version:1,revision:0,resting:true}).resting,false);
});

test('long-rest reservation preserves both bot nap slots and worker wake-up while owner stays',()=>{
 const host=awake();host.restoreLongSofa(foot,boss);
 let now=1797959900000;const snapshot=createEmptySnapshot(),motion=new MotionDirector({now:()=>now});
 snapshot.runtime.connected=true;
 for(let i=0;i<20;i++){
   const id='bot-'+i;
   snapshot.botOrder.push(id);
   snapshot.bots[id]={id,name:id,agent:'local',specialty:'',paused:false,status:{kind:'Idle'},
     currentTool:null,currentTaskTitle:null,lastActivityAt:now,homeChatId:'',
     needsYouCount:0,activeWorkerCount:0} as BotState;
 }
 motion.step(.1,snapshot,theme,undefined,true);
 motion.reserveStudioFacility('sofa',OWNER_SOFA_SLOT,true);
 now+=LONG_OFFICE_IDLE_MS;motion.syncOfficeBreak(snapshot,true);
 for(let i=0;i<650;i++)motion.step(.1,snapshot,theme,undefined,true);
 const visits=motion.officeVisits.filter(x=>x.kind==='sofa');
 assert.deepEqual(visits.map(v=>v.slot).sort(),[0,2]);
 const waking=visits[0].botId;
 snapshot.bots[waking].status={kind:'Working',tool:'test-fiction'};
 motion.syncOfficeBreak(snapshot,true);
 assert.equal(motion.longSleepingBots.has(waking),false);
 assert.equal(motion.officeVisits.find(v=>v.botId===waking)?.waking,true);
 assert.equal(host.sofaResting,true);
});

test('only the local private panel can write the owner posture; office capture never exposes storage or mutates it',()=>{
 const file=(n:string)=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
 const worker=file('src/worker.ts');
 assert.match(worker,/setOwnerSofaRest',[^]*?canControlCapture\(ctx\?\.panel\)/);
 assert.match(worker,/storage.set\(OWNER_SOFA_STORAGE_KEY/);
 assert.doesNotMatch(file('live-output/capture-entry.ts'),/setOwnerSofaRest|OWNER_SOFA_STORAGE_KEY|Date\.now\(\).*\.resting/);
});
