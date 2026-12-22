import { assert, test } from 'orca/testing';
import { bikeCrank, bikeGrips, bikeSaddle, cadence, fitnessPose, pedalAt } from '../shared/fitness-motion.ts';
import { getThemeConfig, type OfficePoint } from '../shared/assets-catalog.ts';
import type { OfficeBreakVisual } from '../shared/office-breaks.ts';

const gym=getThemeConfig('startup_office').officeInteractions!;
function visit(kind:'cycle'|'stretch'|'yoga'|'dumbbell',time:number):OfficeBreakVisual {
  return {kind,botId:'employee',position:gym.spots[kind].foot,time,phase:'action',progress:.5,heading:'Right'};
}
const diff=([x,y]:OfficePoint,[a,b]:OfficePoint)=>[x-a,y-b];

test('spin bike pins both hands and saddle while shoes follow opposite rotating pedals on every frame',()=>{
  const base=gym.spots.cycle.prop;
  const lean=new Set<number>();
  for(let frame=0;frame<32;frame++){
    const t=frame*Math.PI/16/cadence;
    const pose=fitnessPose(visit('cycle',t),gym,false)!;
    lean.add(Math.round(pose.neck[0]*10));
    assert.deepEqual(diff(pose.hip,base),bikeSaddle);
    const [x0,y0]=pedalAt(t,0), [x1,y1]=pedalAt(t,1);
    assert.ok(Math.hypot(x0+x1-2*bikeCrank[0],y0+y1-2*bikeCrank[1])<1e-6);
    for(const i of [0,1]){
      assert.deepEqual(diff(pose.arms[i][2],base),bikeGrips[i]);
      const [x,y]=diff(pose.legs[i][2],base);
      const [u,v]=pedalAt(t,i);
      assert.ok(Math.hypot(x+1-u,y+3-v)<1e-6);
      const [dx,dy]=diff([u,v],bikeCrank);
      assert.ok(Math.abs(Math.hypot(dx,dy)-4.5)<1e-6);
      assert.ok(Math.hypot(...diff(pose.legs[i][1],pose.hip))<11);
    }
  }
  assert.ok(lean.size>2);
});

test('both mat poses keep feet planted inside the mat and alternate raised arms and lateral bends',()=>{
  for(const kind of ['yoga','stretch'] as const){
    const [left,right]=[1,3].map(t=>fitnessPose(visit(kind,t),gym,false)!);
    assert.ok(Math.abs(left.neck[0]-right.neck[0])>14);
    for(const i of [0,1]){
      assert.deepEqual(left.legs[i][2],right.legs[i][2]);
      assert.ok(Math.abs(left.legs[i][2][0]-gym.spots[kind].prop[0])<36);
      assert.ok(Math.abs(left.arms[i][2][1]-right.arms[i][2][1])>27);
    }
  }
});

test('alternating dumbbell curls reverse hands and the owner uses the same rig after cargo lands',()=>{
  const start=visit('dumbbell',Math.PI/8.4);
  const pose=fitnessPose(start,gym,false)!;
  assert.equal(pose.equipment,'weights');
  assert.ok(pose.arms[0][2][1]+14<pose.arms[1][2][1]);
  const end=fitnessPose(visit('dumbbell',3*Math.PI/8.4),gym,false)!;
  assert.ok(end.arms[1][2][1]+14<end.arms[0][2][1]);
  for(const kind of ['dumbbell','yoga','stretch','cycle'] as const){
    const a=visit(kind,2);
    assert.equal(fitnessPose({...a,phase:'inbound'},gym,false),undefined);
    assert.equal(fitnessPose({...a,manual:true,cargoProgress:.98},gym,false),undefined);
    assert.deepEqual(fitnessPose({...a,manual:true,cargoProgress:1},gym,false),fitnessPose({...a,botId:'owner'},gym,false));
    assert.deepEqual(fitnessPose(a,gym,true),fitnessPose({...a,time:30},gym,true));
  }
});

test('compact exercise poses use the original torso scale with short paws and folded legs',()=>{
  for(const kind of ['cycle','yoga','stretch','dumbbell'] as const) {
    for(let i=0;i<120;i++){
      const p=fitnessPose(visit(kind,i/30),gym,false)!;
      assert.ok(Math.abs(Math.hypot(...diff(p.neck,p.hip))-24)<1e-6);
      for(const [start,bend,end] of [...p.arms,...p.legs]){
        const length=Math.hypot(...diff(start,bend))+Math.hypot(...diff(bend,end));
        assert.ok(length<=22,kind+' '+length);
        assert.ok(Math.hypot(...diff(start,end))<=17);
      }
    }
  }
});
