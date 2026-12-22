import {assert,test} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {liveOwnerControls} from '../shared/live-owner-controls.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {MotionDirector} from '../shared/motion.ts';
import {createEmptySnapshot} from './types.ts';
import {ownerSofaFoot} from '../shared/owner-sofa-rest.ts';
test('live input uses the real owner, shared facility slots, and the manual long-sofa rule',()=>{
 const t=getThemeConfig('startup_office','en'),s=createEmptySnapshot(),owner=new OwnerAvatarController(),motion=new MotionDirector();
 s.runtime.connected=true;let updates=0,enabled=true,opened=0,ended=0;
 const ctrl=liveOwnerControls({allowed:()=>enabled,theme:()=>t,snapshot:()=>s,owner,motion,update:()=>updates++,
  openSofa:()=>opened++,sofaBusy:()=>false,endSofa:()=>ended++});
 assert.equal(ctrl.key('q',true),false);
 assert.equal(ctrl.key('ArrowRight',true),true);
 assert.ok(owner.roaming);for(let i=0;i<8;i++)owner.step(.04);
 assert.ok(owner.isMoving);ctrl.releaseKeys();owner.step(.05);assert.ok(!owner.isMoving);
 const [w,h]=t.designSize;
 ctrl.floor(1100/w,675/h);assert.equal(opened,1);
 ctrl.floor(992/w,240/h);assert.equal(owner.facility,'yoga');
 for(let i=0;i<90;i++)owner.step(.15);
 assert.ok(owner.startLongSofa(ownerSofaFoot(t.officeInteractions!),[t.bossDesk.x/w,t.bossDesk.y/h]));
 assert.equal(ctrl.key('w',true),true);assert.ok(owner.longSofa);
 ctrl.floor(450/w,700/h);assert.ok(owner.longSofa);
 ctrl.floor(1075/w,248/h);assert.equal(ended,1);assert.equal(owner.facility,'stretch');
 enabled=false;assert.equal(ctrl.key('s',true),false);assert.ok(updates>=3);
});
test('only the private native surfaces can capture layout input or dispatch a placement change',()=>{
 const f=(s:string)=>readFileSync(new URL('../'+s,import.meta.url),'utf8');
 assert.match(f('shared/stage-renderer.ts'),/if\(!options.readOnlyDisplay&&!options.captureOutput\)\{[^]+?addEventListener\('pointerdown'/);
 assert.doesNotMatch(f('live-output/capture-entry.ts'),/captureOwnerPose|moveTokenBoard|pointerdown|keydown|triggerOwner|openSofa/);
 assert.match(f('src/worker.ts'),/moveTokenBoard',[^]+?canControlCapture\(ctx\?\.panel\)[^]+?exactTokenBoard/);
});
