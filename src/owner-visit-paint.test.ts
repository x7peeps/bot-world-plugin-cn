import {assert,test} from 'orca/testing';
import {photoOfficeFloorPlan,PHOTO_LAYOUT_REGISTRY} from '../shared/office-floor-plan.ts';
import {defaultOfficeLayout} from '../shared/office-layout.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {OwnerVisitor,OWNER_VISIT_LABEL,visitLabelArea,paintOwnerVisitor,paintVisitLabel} from '../shared/owner-visit-paint.ts';

const plan=photoOfficeFloorPlan(defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY))!;
const event=Object.freeze({slot:0,start:1000,at:1000});
const target=Object.freeze({botId:'bot-a',isWorker:false,footX:175,footY:304});
const vt={originX:0,originY:0,scale:1,designW:1376,designH:768};
function fixture(){
  const visitor=new OwnerVisitor();
  return (now:number,reduced=false,at=1000)=>visitor.pose({...event,at},['bot-a'],[target],plan,[],now,reduced);
}

test('owner walks on the legal floor, talks beside the actual bot, returns and expires',()=>{
  const pose=fixture();
  assert.equal(pose(999),null);
  assert.equal(pose(1000)!.phase,'out');
  const talking=pose(5000)!;
  assert.equal(talking.phase,'talk');
  assert.ok(Math.abs(talking.point[0]-target.footX)>=32);
  assert.ok(Math.hypot(talking.point[0]-target.footX,talking.point[1]-target.footY)<115);
  for(let t=1000;t<13000;t+=100){
    const p=pose(t)!.point;
    assert.ok(petalFloorSegmentClear(p,p,plan.floor));
  }
  assert.equal(pose(11000)!.phase,'back');
  assert.equal(pose(12650)!.alpha,.5);
  assert.equal(pose(13000),null);
});

test('follow-up messages extend a single visit without restarting its entrance',()=>{
  const pose=fixture();
  assert.deepEqual(pose(5000)!.point,pose(11000,false,10500)!.point);
  assert.equal(pose(14000,false,10500)!.phase,'talk');
  assert.equal(pose(22500,false,10500),null);
  assert.deepEqual(pose(1000,true),pose(12999,true));
});

test('the visual does not target absent bots or workers, or render over a blocked label',()=>{
  const v=new OwnerVisitor();
  assert.equal(v.pose(event,['other'],[target],plan,[],4000,false),null);
  assert.equal(v.pose(event,['bot-a'],[{...target,isWorker:true}],plan,[],4000,false),null);
  assert.equal(v.pose({...event,slot:-1},['bot-a'],[target],plan,[],4000,false),null);
  assert.equal(visitLabelArea(200,300,1,80,20,[0,0,400,500],[[0,0,400,500]]),null);
});

test('crown and fixed localized labels paint without exposing any conversation content',()=>{
  const noop=()=>{},labels:string[]=[],colors:string[]=[];
  const c={save:noop,restore:noop,translate:noop,scale:noop,clip:noop,rect:noop,beginPath:noop,
    roundRect:noop,stroke:noop,fill:noop,globalAlpha:1,fillStyle:'',fillRect(this:{fillStyle:string}){colors.push(this.fillStyle);},
    measureText:()=>({width:80}),fillText:(s:string)=>labels.push(s)} as unknown as CanvasRenderingContext2D;
  const pose=fixture()(5000)!;
  paintOwnerVisitor(c,vt,pose,plan,1376,768);
  assert.ok(colors.includes('#ffca50'));
  for(const locale of ['zh-CN','en','ko'] as const)paintVisitLabel(c,vt,pose,locale,[0,0,1376,768],[]);
  assert.deepEqual(labels,['主人交谈中',OWNER_VISIT_LABEL.en,OWNER_VISIT_LABEL.ko]);
});
