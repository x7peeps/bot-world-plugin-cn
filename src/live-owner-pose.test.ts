import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {createEmptySnapshot} from './types.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {OfficeLife} from '../shared/office-life.ts';
import {ownerSofaFoot} from '../shared/owner-sofa-rest.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {safeOfficeScene,projectOfficeForLive} from '../shared/live-office-model.ts';
import {safeCaptureState} from '../shared/live-output-state.ts';
import {captureOwnerPresentation,LiveOwnerChannel,LiveOwnerPublisher,projectLiveOwner,safeLiveOwnerPose,sampleLiveOwnerWalk} from '../shared/live-owner-pose.ts';

const theme='startup_office',cfg=getThemeConfig(theme,'en'),[w,h]=cfg.designSize,g=cfg.officeInteractions!;
const normal={theme,atmosphere:'night',weather:'rain',appearances:{}} as const;
const desk:[number,number]=[cfg.bossDesk.x/w,cfg.bossDesk.y/h];
const tick=()=>new Promise<void>(r=>setImmediate(r));

test('in live the same owner is visible by default; existing studio desk paint and the generic other-theme actor are reused',()=>{
 const owner=new OwnerAvatarController(),life=new OfficeLife();
 assert.equal(captureOwnerPresentation(theme,'zh-CN',null).desk,'sit');
 assert.deepEqual(projectLiveOwner(owner,life,theme,true),{kind:'desk',action:'sit'});
 life.action='phone';
 assert.equal(captureOwnerPresentation(theme,'en',projectLiveOwner(owner,life,theme,true)).desk,'phone');
 const old=captureOwnerPresentation('cozy_cafe','ko',null);
 assert.ok(old.avatar?.roaming);assert.equal(old.avatar?.ownerTag,'');assert.ok(old.avatar?.x!>0);assert.ok(old.avatar?.y!>0);
 assert.equal(projectLiveOwner(owner,life,theme,false),null);
});

test('trusted live moving and sofa poses are on the actual office geometry and survive the capture projection',()=>{
 const owner=new OwnerAvatarController(),life=new OfficeLife();owner.configurePetalFloor([w,h]);
 assert.ok(owner.startLongSofa(ownerSofaFoot(g),desk));
 for(let i=0;i<8;i++)owner.step(.09);
 const walk=projectLiveOwner(owner,life,theme,true);
 assert.equal(walk?.kind,'roam');if(walk?.kind!=='roam')throw Error();
 assert.equal(walk.sofa,'walking');assert.equal(walk.moving,true);
 assert.ok(petalFloorSegmentClear([walk.x,walk.y],[walk.x,walk.y]));
 const subject=projectOfficeForLive(createEmptySnapshot(),{...normal,owner:walk,ownerSofaRest:true});
 const safe=safeCaptureState({scene:subject},1).scene;
 assert.deepEqual(safe.owner,walk);
 const projected=captureOwnerPresentation(theme,'en',safe.owner,true,6);
 assert.ok(projected.avatar?.isMoving);assert.ok(projected.avatar?.ownerLongSofa);assert.ok(!projected.avatar?.ownerSofaResting);
 for(let i=0;i<200;i++)owner.step(.15);
 const rest=projectLiveOwner(owner,life,theme,true);
 assert.equal(rest?.kind==='roam'?rest.sofa:null,'resting');
 const avatars=[captureOwnerPresentation(theme,'zh-CN',rest,true),captureOwnerPresentation(theme,'en',null,true)];
 for(const a of avatars){
   assert.ok(a.avatar?.ownerSofaResting);assert.ok(!a.avatar?.isMoving);
   assert.deepEqual([Math.round(a.avatar!.x*w),Math.round(a.avatar!.y*h)],ownerSofaFoot(g));
 }
 assert.ok(owner.leaveLongSofa(desk));assert.notEqual(projectLiveOwner(owner,life,theme,true)?.kind==='roam'&&owner.sofaResting,true);
});

test('anonymous live input never carries names, account, asset paths, task text, party data, unsafe coordinates or invalid facility slots',()=>{
 const planted={kind:'roam',x:500,y:430,facing:'Down',moving:false,ownerTag:'PRIVATE_NAME',account:'PRIVATE_USER',
   event:'/Users/private',task:'PRIVATE_TASK',assetPath:'/tmp/private',visit:{facility:'cycle',slot:1,elapsed:3,task:'INTERNAL'}};
 const result=safeOfficeScene({...normal,owner:planted,coworkers:[{status:'Idle',name:'PRIVATE_COWORKER'}]});
 const published=JSON.stringify(result);
 assert.ok(!/PRIVATE|INTERNAL|\/Users|\/tmp/u.test(published));
 const pose=result.owner;if(pose?.kind!=='roam')throw Error();
 assert.equal(pose.visit?.facility,'cycle');assert.equal(pose.visit?.slot,1);
 assert.notDeepEqual([pose.x,pose.y],[500,430]);
 assert.equal(captureOwnerPresentation(theme,'en',pose).avatar?.recreation?.kind,'cycle');
 for(const weird of [NaN,Infinity,-100,10000])assert.equal(safeLiveOwnerPose({...planted,x:weird},theme),null);
 assert.equal((safeLiveOwnerPose({...planted,visit:{facility:'cycle',slot:80,elapsed:1}},theme) as typeof pose).visit,undefined);
 assert.equal((safeLiveOwnerPose(planted,'cyber_ops') as typeof pose).visit,undefined);
 const allowedRoom=safeOfficeScene({...normal,theme:'cozy_cafe',ownerSofaRest:true,owner:{...planted,sofa:'resting'}});
 assert.equal(allowedRoom.ownerSofaRest,undefined);
 assert.equal((allowedRoom.owner as typeof pose).sofa,undefined);
});

test('one coalesced, bounded, ephemeral owner publisher and no observer can make a control call or force walking after losing its source',async()=>{
 let t=1000,calls=0;const channel=new LiveOwnerChannel();
 const pub=new LiveOwnerPublisher(async pose=>{calls++;return channel.publish(pose,theme,t);},()=>t);
 const moving={kind:'roam',x:901,y:478,facing:'Down',moving:true} as const;
 assert.equal(pub.sample(moving),false);
 pub.setActive(true);assert.equal(pub.sample(moving),true);assert.equal(pub.sample(moving),false);await tick();
 assert.equal(calls,1);assert.deepEqual(channel.get(theme,t),moving);assert.equal(channel.get('cyber_ops',t),null);
 t+=300;assert.equal(pub.sample(moving),false);assert.equal(pub.sample({...moving,y:483}),true);await tick();
 assert.equal(calls,2);
 t+=2400;assert.equal((channel.get(theme,t) as typeof moving).moving,false);
 pub.setActive(false);channel.clear();assert.equal(channel.get(theme,t),null);assert.equal(pub.sample(moving),false);
 const source=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 assert.match(source('src/worker.ts'),/captureOwnerPose',[^]*?ctx\.panel\.id!==this\.capturePanelId/);
 assert.doesNotMatch(source('live-output/capture-entry.ts'),/captureOwnerPose|capture-output-stop|ownerTag/);
 assert.match(source('shared/styles.css'),/bw-live-toolbar-hotzone\{[^}]+height:24px/);
 assert.match(source('shared/quiet-live-toolbar.ts'),/pointerenter/);
});

test('capture interpolation uses walkable axis segments and will not tween straight through the desk',()=>{
 const from=[618,398] as const,to=[636,430] as const;
 for(let i=0;i<=30;i++){
   const p=sampleLiveOwnerWalk(from,to,i/30,true);
   assert.ok(petalFloorSegmentClear(p,p));
 }
 assert.deepEqual(sampleLiveOwnerWalk([64,430],[632,430],.5,true),[632,430]);
 assert.deepEqual(sampleLiveOwnerWalk([651,240],[651,280],.5,true),[651,260]);
});

test('the main Live Mode toggle and Escape leave normally; only the separate capture source has stop/revocation',()=>{
 const file=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
 const main=file('shared/live-office-scene.ts'),entry=file('live-output/capture-entry.ts');
 assert.doesNotMatch(main,/documentPictureInPicture|bw-live-corner|bw-live-protected|independentWindow|mask\s*\(/);
 assert.match(main,/if\(this\.dialog\.open\)\{this\.close\(\);return;\}/);
 assert.match(main,/ev\.key==='Escape'[^]*?this\.close\(\)/);
 assert.match(main,/this\.cleanup\(\);\s*if\(this\.dialog\.open\)this\.dialog\.close\(\)/);
 assert.doesNotMatch(main,/captureOutputStop/);
 for(const surface of ['panel/main.ts','editor/main.ts'])assert.match(file(surface),/liveScene\.toggle\(currentLocale\(\)/);
 assert.match(entry,/if\(outcome==='access'\)\{finishAccess\(\);return;\}/);
 assert.match(entry,/if\(outcome==='stopped'\)\{waitForExplicitStart\(\);delay=STOPPED_PROBE_MS;return;\}/);
 assert.match(entry,/function finishAccess\(\)\{[^]*?blackout\(\)/);
 assert.match(entry,/function waitForExplicitStart\(\)\{[^]*?blackout\(\)/);
});

test('virtual owner movement uses a reachable physical route, actual arrival state, and manual/long-sofa priority',()=>{
 const channel=new LiveOwnerChannel(),t=1800000000000;
 const geometry=getThemeConfig('startup_office','zh-CN').officeInteractions!;
 channel.publish({kind:'desk',action:'sit'},'startup_office',t,undefined,geometry);
 assert.equal(channel.requestVirtualMove('coffee','startup_office',t+1000,undefined,geometry,false),'protected');
 assert.equal(channel.requestVirtualMove('coffee','startup_office',t+31000,undefined,geometry,true),'protected','manual long sleep stays in control');
 const start=t+31000;
 assert.equal(channel.requestVirtualMove('coffee','startup_office',start,undefined,geometry,false),'walking');
 assert.equal(channel.virtualStatus('startup_office',start,false).state,'walking');
 assert.equal(channel.virtualStatus('startup_office',start,false).target,'coffee');
 for(let dt=0;dt<12000;dt+=250){
  const pose=channel.get('startup_office',start+dt);
  if(pose?.kind==='roam'&&pose.moving)assert.ok(petalFloorSegmentClear([pose.x,pose.y],[pose.x,pose.y]));
 }
 const arrived=channel.get('startup_office',start+30000);
 assert.equal(arrived?.kind,'roam');
 assert.equal(channel.virtualStatus('startup_office',start+30000,false).state,'coffee');
 assert.equal(channel.requestVirtualMove('coffee','startup_office',start+30001,undefined,geometry,false),'already');
 channel.publish({kind:'desk',action:'sit'},'startup_office',start+30002,undefined,geometry);
 assert.equal(channel.virtualStatus('startup_office',start+30003,false).state,'desk');
 assert.equal(channel.requestVirtualMove('yoga','startup_office',start+30004,undefined,geometry,false),'protected');
 assert.equal(channel.virtualStatus('startup_office',start+30005,true).state,'sleep');
 channel.clear();
 assert.equal(channel.requestVirtualMove('tree','startup_office',start+90000,[[0,0,1376,768]],geometry,false),'unreachable');
});
