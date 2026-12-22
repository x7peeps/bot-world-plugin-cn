import {assert,test} from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {facilitySeats} from '../shared/facility-seats.ts';
import {fitnessPose} from '../shared/fitness-motion.ts';
import {activityProgress,officeBreakActorMotion,paintOfficeBreakProps} from '../shared/office-break-effects.ts';
import type {OfficeBreakVisual} from '../shared/office-breaks.ts';
import {cargoText,paintPetalCargo} from '../shared/petal-cargo.ts';
import type {PetalFacility} from '../shared/petal-recreation.ts';
import {paintPetalFacilityAction} from '../shared/petal-recreation-paint.ts';

const g=getThemeConfig('startup_office').officeInteractions!;
function visits(kind:PetalFacility):OfficeBreakVisual[] {
  return facilitySeats(kind,g).map((position,slot)=>({
    botId:String(slot),kind,slot,phase:'action',time:2,progress:.1,position,heading:'Left',
  }));
}

test('sharing leaves every visitor their own cup, book, or joystick even at the start of an action',()=>{
  for(const kind of ['tea','books','arcade'] as const) {
    const xs=visits(kind).map(a=>{
      const marks:number[]=[];
      const c={save(){},restore(){},beginPath(){},fill(){},stroke(){},closePath(){},moveTo(){},lineTo(){},
        quadraticCurveTo(){},bezierCurveTo(){},roundRect(){},ellipse(x:number){marks.push(x)},
        globalAlpha:1} as unknown as CanvasRenderingContext2D;
      paintOfficeBreakProps(c,a,g,'above');
      paintPetalFacilityAction(c,a,g,'above',false);
      return marks.at(-1)!;
    }).sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i++) assert.ok(xs[i]-xs[i-1]>=18,kind);
  }
});

test('side-by-side visitors have distinct motions and the same start and end times',()=>{
  const turns=visits('sofa').map(a=>{
    assert.equal(activityProgress({...a,progress:0}),0);
    assert.equal(activityProgress({...a,progress:1}),1);
    const motion=officeBreakActorMotion({...a,progress:.5},true);
    assert.ok(motion.rise>20 && Math.abs(motion.turn)<.3);
    return motion.turn;
  });
  assert.equal(new Set(turns).size,3);
  const curls=visits('dumbbell').map(a=>{
    const pose=fitnessPose(a,g,false)!;
    return pose.arms[0][2][1]-pose.arms[0][1][1];
  });
  assert.ok(Math.abs(curls[0]-curls[1])>8);
});

test('close seats separate bags on the floor and fan out their activity bubbles',()=>{
  for(const kind of ['sofa','books','arcade','tea','dumbbell'] as const){
    const locations=visits(kind).map(a=>{
      const marks:number[]=[];
      const c={save(){},restore(){},translate(x:number){marks.push(a.position[0]+x)},beginPath(){},ellipse(){},
        fill(){},fillRect(){},measureText(){return {width:40}},fillText(){}} as unknown as CanvasRenderingContext2D;
      paintPetalCargo(c,{kind:'folder',facility:kind,slot:a.slot,sharing:true,mood:'happy',time:2,placed:1},false,'zh-CN');
      return marks;
    });
    for(const i of [0,1]){
      const xs=locations.map(m=>m[i]).sort((a,b)=>a-b);
      for(let n=1;n<xs.length;n++)assert.ok(xs[n]-xs[n-1]>=(i?67:30),kind);
    }
  }
});

test('neighbours answer in distinct preset phrases in all three languages',()=>{
  for(const locale of ['zh-CN','en','ko'] as const){
    for(const kind of ['sofa','books','tea','arcade','dumbbell'] as const){
      const lines=visits(kind).map(a=>cargoText({kind:'folder',facility:kind,slot:a.slot,
        sharing:true,mood:'happy',time:2,placed:1},locale));
      assert.equal(new Set(lines).size,lines.length);
    }
  }
});
