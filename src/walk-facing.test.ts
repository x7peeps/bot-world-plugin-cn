import {assert,test} from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {DeskMoveDirector} from '../shared/desk-moves.ts';
import {createParty} from '../shared/office-party.ts';
import {OfficeBreaks} from '../shared/office-breaks.ts';
import type {WalkFacing} from '../shared/walk-facing.ts';
import type {BotState} from './types.ts';

const theme=getThemeConfig('startup_office');
const home=[173,313] as const;
const bot={id:'a',status:{kind:'Idle'}} as BotState;

type Sample={x:number;y:number;facing:WalkFacing};
function check(a:Sample,b:Sample) {
  const dx=b.x-a.x,dy=b.y-a.y;
  // Skip samples straddling a corner. A single leg's tangent must match its sprite.
  if (Math.abs(dx)>1e-6 && Math.abs(dy)>1e-6 || Math.hypot(dx,dy)<1e-6)return;
  const expected=Math.abs(dx)>Math.abs(dy)?dx<0?'Left':'Right':dy<0?'Up':'Down';
  assert.equal(a.facing,expected);
}

test('a desk move and its reverse turn at each aisle and stop facing along the path once placed',()=>{
  const moves=new DeskMoveDirector();
  const sync=(x:number,y:number)=>moves.reconcile(new Map([['a',{x,y}]]),{a:{x,y}},{a:{}},true,undefined,true);
  sync(...home);
  for(const [x,y] of [[1173,496],home]){
    sync(x,y);
    const directions=new Set<WalkFacing>();
    while(moves.hasActive){
      const a=moves.frame('a')!;
      moves.step(.01);
      const b=moves.frame('a');
      if(a.phase==='place')assert.deepEqual(a.position,{x,y});
      if(!b||a.phase!=='carry')continue;
      directions.add(a.facing);
      check({...a.position,facing:a.facing},{...b.position,facing:b.facing});
    }
    assert.ok(directions.size>=2);
  }
});

test('manual and automatic visitors turn on every approach and return leg',()=>{
  for(const manual of [true,false]){
    const breaks=new OfficeBreaks();
    const seat={id:'a',foot:home};
    breaks.reconcile(true,()=>true);
    if(manual)assert.ok(breaks.dropAt('tea',seat,theme.officeInteractions!,bot));
    else breaks.step(1.2,theme.officeNavigation!,theme.officeInteractions!,()=>[seat]);
    const directions=new Set<WalkFacing>();
    for(let frame=0;frame<3400 && breaks.visual;frame++){
      const a=breaks.visual;
      breaks.step(.01,theme.officeNavigation!,theme.officeInteractions!,()=>[]);
      const b=breaks.visual;
      if(a.phase==='action'||!b||a.phase!==b.phase)continue;
      if(a.phase==='inbound')directions.add(a.heading);
      check({x:a.position[0],y:a.position[1],facing:a.heading},{x:b.position[0],y:b.position[1],facing:b.heading});
    }
    assert.ok(directions.has('Left')&&directions.has('Up'));
    assert.equal(breaks.visual,null);
  }
});

test('security and dispatch face the route tangent on the way out and on dismissal',()=>{
  for(const kind of ['security','dispatch'] as const){
    const bots=[bot,{...bot,id:'b'}];
    const party=createParty({kind,bots,owner:[692,108],leaderId:'a',nowMs:0,
      origins:new Map([['a',[173,313]],['b',[525,571]]])})!;
    party.finish(party.holdAtMs+100);
    const directions=new Set<WalkFacing>();
    for(let t=0;t<16000;t+=10){
      const frame=party.sample(t);
      if(!frame)break;
      const next=party.sample(t+1);
      for(const [id,a] of frame.bots){
        const b=next?.bots.get(id);
        if(!a.moving||!b?.moving)continue;
        directions.add(a.facing);
        check({x:a.footX,y:a.footY,facing:a.facing},{x:b.footX,y:b.footY,facing:b.facing});
      }
    }
    assert.equal(directions.size,4);
  }
});
