import {assert,test} from 'orca/testing';
import {CHRISTMAS_GIFT_SPOTS,CHRISTMAS_HOPS,StudioChristmas,churchGlassY,type SantaTarget} from '../shared/studio-christmas.ts';
import {PETAL_FLOOR_OBSTACLES} from '../shared/map-navigation.ts';
const minute=60_000;
const starts=7_000_000;
const start={enabled:true,preview:false,reduced:false};
const pool:SantaTarget[]=[
  {key:'idle-desk',foot:[520,650],mayReact:true,visit:false},
  {key:'sleeping',foot:[766,707],mayReact:false,visit:true},
  {key:'working',foot:[750,399],mayReact:false,visit:true},
  {key:'idle-sofa',foot:[1040,710],mayReact:true,visit:true},
  {key:'owner',foot:[707,115],mayReact:true,visit:true},
];
test('holiday snow flight schedules 15–45 minutes, preview starts once, and flight stays in the clerestory',()=>{
  for(const n of [0,.7,1]){
    const c=new StudioChristmas(()=>n);
    assert.equal(c.step(starts,start,()=>pool).flight,null);
    assert.ok(c.wakeAt>=starts+15*minute&&c.wakeAt<=starts+45*minute);
    assert.equal(c.step(c.wakeAt-1,start,()=>pool).flight,null);
    assert.equal(c.step(c.wakeAt,start,()=>pool).flight,0);
  }
  const p=new StudioChristmas(()=>.4);
  assert.equal(p.step(starts,{...start,preview:true},()=>pool).flight,0);
  assert.equal(p.step(starts+8000,{...start,preview:true},()=>pool).flight,.8);
  assert.equal(p.step(starts+15000,{...start,preview:true},()=>pool).flight,null);
  assert.ok(CHRISTMAS_HOPS.every(x=>x>62&&x<1280&&churchGlassY(x)>=24&&churchGlassY(x)<=68));
});
test('rare deliveries rotate candidates, prefer free visitors, never require waking/retasking, and keep only a bounded gift pile',()=>{
  const c=new StudioChristmas(()=>0);
  c.step(starts,start,()=>pool);
  let prior='';
  for(let i=0;i<20;i++){
    const at=c.wakeAt;
    const f=c.step(at,start,()=>pool);
    assert.notEqual(f.recipient,prior);
    assert.ok(f.recipient!==null&&pool.some(x=>x.key===f.recipient&&x.mayReact));
    prior=f.recipient!;
    const touch=c.step(at+9600,start,()=>pool.map(x=>x.key===f.recipient?{...x,mayReact:false}:x));
    assert.equal(touch.cheer,null);
    assert.ok(touch.gifts.length<=3);
    c.step(at+11_200,start,()=>pool);
  }
  assert.ok(CHRISTMAS_GIFT_SPOTS.filter(x=>x.zone==='tree').length>=3);
  // Gift art is reserved for the tree recess / existing furniture surfaces, never a desk monitor, floor lane or facility tap.
  for(const p of CHRISTMAS_GIFT_SPOTS){
    if(p.zone!=='tree')assert.ok(PETAL_FLOOR_OBSTACLES.some(([l,t,r,b])=>p.x>l&&p.x<r&&p.y>t&&p.y<b));
    else assert.ok(p.x<825&&p.y>=685);
  }
});
test('hidden/disabled, reduced motion or takeover clears active gifts and never queues a catch-up flight',()=>{
  const c=new StudioChristmas(()=>0);
  c.step(starts,{...start,preview:true},()=>pool);
  const clear=c.step(starts+500,{...start,preview:true,enabled:false},()=>pool);
  assert.deepEqual(clear,{flight:null,drop:null,cheer:null,gifts:[],recipient:null});
  assert.equal(c.step(starts+10_000,{...start,reduced:true},()=>pool).flight,null);
  assert.equal(c.step(starts+10_000+4*60*minute,start,()=>pool).flight,null);
});

test('24 simulated hours keep at most three parcels; a long suspension has no accumulated flights',()=>{
  let s=0;
  const c=new StudioChristmas(()=>((++s*73939)%100)/100);
  let before=0,max=0,passes=0;
  for(let offset=0;offset<86_400_000;offset+=500){
    const frame=c.step(starts+offset,start,()=>pool);
    max=Math.max(max,frame.gifts.length);
    if(frame.flight!==null){
      if(before===0)passes++;
      before=1;
    }else before=0;
  }
  assert.ok(passes>=30&&passes<=96);
  assert.ok(max<=3);
  assert.equal(c.step(starts+172_800_000,start,()=>pool).flight,null);
});
