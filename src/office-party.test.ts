import {assert, test} from 'orca/testing';
import {createParty, type PartyKind} from '../shared/office-party.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {petalAuthoredSeats} from '../shared/petal-seats.ts';
import type {BotState} from './types.ts';

function fixture(kind:PartyKind){
  const seats=petalAuthoredSeats(getThemeConfig('startup_office'));
  const origins=new Map<string,[number,number]>();
  const bots=seats.map(({x,y,workerOffset},i)=>{
    const id='bot-'+i;
    origins.set(id,[x+workerOffset[0],y+workerOffset[1]]);
    return {id,status:{kind:'Idle'}} as BotState;
  });
  bots[0].status={kind:'Working',tool:null};
  bots[1].status={kind:'Error',message:null};
  bots[2].activeWorkerCount=1;
  return {kind,origins,bots,owner:[700,108] as const,nowMs:500};
}

test('social activities only invite available colleagues, and a conversation needs an explicit contact',()=>{
  const req=fixture('game');
  const game=createParty(req)!;
  assert.equal(game.ids.length,1);
  assert.ok(req.bots.slice(3).some(b=>b.id===game.ids[0]));
  const at=game.sample(game.holdAtMs)!;
  assert.equal(at.owner?.facing,'Left');
  assert.equal(at.bots.get(game.ids[0])?.footX,1163);
  assert.equal(createParty({...req,targetId:'bot-0'}),null);
  assert.equal(createParty({...req,kind:'talk'}),null);
  const talk=createParty({...req,kind:'talk',targetId:'bot-5'})!;
  const pair=talk.sample(talk.holdAtMs)!;
  assert.equal(pair.owner?.facing,'Right');
  assert.equal(pair.bots.get('bot-5')?.facing,'Left');
  assert.deepEqual(createParty({...req,kind:'meeting'})?.ids,req.bots.slice(3).map(b=>b.id));
  assert.equal(createParty({...req,bots:req.bots.slice(0,3)}),null);
});

test('both all-hands modes route every attendee around desks, keep the selected speaker central and go home',()=>{
  for(const kind of ['security','dispatch'] as const){
    const req=fixture(kind);
    for(const bot of req.bots){bot.status={kind:'Idle'};bot.activeWorkerCount=0;}
    const before=JSON.stringify(req.bots);
    assert.equal(createParty(req),null);
    const leaderId='bot-9';
    const party=createParty({...req,leaderId})!;
    const hold=party.sample(party.holdAtMs+50)!;
    assert.equal(hold.phase,'hold');
    assert.equal(hold.owner,undefined);
    assert.equal(hold.bots.size,20);
    assert.equal(hold.bots.get(leaderId)?.footX,290);
    assert.equal(hold.bots.get(leaderId)?.footY,174);
    const last=new Map(req.origins);
    for(let t=req.nowMs;t<30000;t+=40){
      const frame=party.sample(t);
      if(!frame)break;
      for(const [id,{footX:x,footY:y}] of frame.bots){
        assertBoardFloor(x,y);
        const [px,py]=last.get(id)!;
        assert.ok(Math.hypot(x-px,y-py)<10);
        last.set(id,[x,y]);
      }
    }
    assert.equal(party.sample(30000),null);
    for(const [id,[x,y]] of last){
      const [hx,hy]=req.origins.get(id)!;
      assert.ok(Math.hypot(hx-x,hy-y)<10);
    }
    assert.equal(JSON.stringify(req.bots),before);
  }
});

test('interrupting a walk returns from the actual current position without teleporting',()=>{
  const req=fixture('meeting');
  const party=createParty(req)!;
  const before=party.sample(1200)!;
  party.finish(1200);
  const after=party.sample(1200)!;
  assert.equal(after.phase,'return');
  for(const [id,p] of before.bots){
    assert.equal(after.bots.get(id)?.footX,p.footX);
    assert.equal(after.bots.get(id)?.footY,p.footY);
  }
  assert.equal(party.sample(3500),null);
});

function assertBoardFloor(x:number,y:number){
  assert.ok(petalFloorSegmentClear([x,y],[x,y]),'foot must be on walkable floor');
  // The painted north wall, noticeboard and shelving extend into the generic floor grid.
  assert.ok(x>560 || y>=168,'keep clear of the back wall even during transit');
}

test('briefing fans face inward and fit the same floor strip at small and overflow headcounts',()=>{
  for(const kind of ['security','dispatch'] as const){
    for(const count of [2,3,4,14,20,48]){
      const req=fixture(kind);
      req.bots=req.bots.slice(0,count);
      for(const bot of req.bots){bot.status={kind:'Idle'};bot.activeWorkerCount=0;}
      while(req.bots.length<count){
        const id='extra-'+req.bots.length;
        req.bots.push({...req.bots[0],id});
        req.origins.set(id,[900,400]);
      }
      const leaderId=req.bots[count-1].id;
      const party=createParty({...req,leaderId})!;
      const frame=party.sample(party.holdAtMs)!;
      const host=frame.bots.get(leaderId)!;
      assert.equal(frame.bots.size,count);
      assert.deepEqual([host.footX,host.footY],[290,174]);
      const audience=[...frame.bots.values()].filter(p=>p!==host).sort((a,b)=>a.footX-b.footX);
      for(const p of audience){
        assertBoardFloor(p.footX,p.footY);
        assert.ok(p.footX>=112 && p.footX<=468);
        assert.ok(p.footY>=host.footY && p.footY<=200,'stay between the host and first-row planters');
        assert.equal(p.moving,false);
        if(p.footX!==host.footX)assert.equal(p.facing,p.footX<host.footX?'Right':'Left');
      }
      if(count===2)continue;
      const left=audience.filter(p=>p.footX<host.footX);
      const right=audience.filter(p=>p.footX>host.footX).reverse();
      assert.equal(left.length+right.length,count-1);
      assert.ok(Math.abs(left.length-right.length)<=1);
      assert.ok(Math.abs(left[0].footX+right[0].footX-2*host.footX)<.01);
      assert.ok(Math.abs(left[0].footY-right[0].footY)<.01);
      // Crowding can overlap sprites. Only the direction of curvature matters.
      for(const wing of [left,right]){
        if(wing.length>1)assert.ok(wing[wing.length-1].footY>wing[0].footY);
        for(let i=1;i<wing.length;i++)assert.ok(wing[i].footY>=wing[i-1].footY-.01);
      }
    }
  }
});

test('briefings recall resting bots and return to desks on completion or early dismissal',()=>{
  for(const kind of ['security','dispatch'] as const)for(const interrupt of [false,true]){
    const req=fixture(kind);
    req.bots=req.bots.slice(0,3);
    for(const bot of req.bots){bot.status={kind:'Idle'};bot.activeWorkerCount=0;}
    req.origins.set('bot-2',[800,110]); // legal custom ground behind the owner's desk
    const homes=new Map(req.origins);
    req.origins.set('bot-0',[1124,718]); // sofa
    req.origins.set('bot-1',[740,399]);  // bookshelf
    const party=createParty({...req,homes,leaderId:'bot-0'})!;
    const stop=req.nowMs+800;
    assert.ok(stop<party.holdAtMs);
    const last=new Map(req.origins);
    for(let t=req.nowMs;t<30000;t+=40){
      if(interrupt&&t===stop)party.finish(t);
      const frame=party.sample(t);
      if(!frame)break;
      if(interrupt&&t>=stop)assert.equal(frame.phase,'return');
      for(const [id,{footX:x,footY:y}] of frame.bots){
        assertBoardFloor(x,y);
        const [px,py]=last.get(id)!;
        assert.ok(Math.hypot(x-px,y-py)<10,'no jump when changing direction');
        last.set(id,[x,y]);
      }
    }
    assert.equal(party.sample(30000),null);
    for(const {id} of req.bots){
      const [hx,hy]=homes.get(id)!,[x,y]=last.get(id)!;
      assert.ok(Math.hypot(x-hx,y-hy)<10,'return to assigned seat, not break origin');
    }
  }
});
