import { assert,test } from 'orca/testing';
import { awardDeskKeepsakes, chooseDeskKeepsake, sanitizeDeskKeepsakes, visibleDeskKeepsakes } from './desk-keepsakes.ts';
import { type BotState } from './types.ts';
import { DeskMoveDirector } from '../shared/desk-moves.ts';

function bot(id: string, specialty: string): BotState {
  return { id, name: id, agent:'claude', specialty, status:{kind:'Idle'},currentTool:null,currentTaskTitle:null,
    paused:false, lastActivityAt: 0, homeChatId: '', needsYouCount:0, activeWorkerCount:0 } as BotState;
}

test('six work pools, deterministic draw, persistence roundtrip and safe-key validation', () => {
  const teams=[['代码','duck','keyboard'],['视频','camera','film'],['音乐','headphones','record'],
    ['运维','toolbox','router'],['情报','lens','notes'],['设计','palette','swatch']];
  const bots:Record<string,BotState>={};
  for (const [role,...items] of teams) {
    for(let i=0;i<12;i++) {
      const id=role+i;
      const b=bot(id,role); bots[id]=b;
      assert.ok(items.includes(chooseDeskKeepsake(b)),role);
    }
  }
  const saved=awardDeskKeepsakes({},bots);
  assert.equal(Object.keys(saved).length,72);
  const roundtrip=sanitizeDeskKeepsakes(JSON.parse(JSON.stringify(saved)));
  for(const b of Object.values(bots)){ b.specialty='音乐'; b.currentTaskTitle='剪辑'; }
  assert.equal(awardDeskKeepsakes(roundtrip,bots),roundtrip);
  assert.deepEqual(saved,roundtrip);
  assert.deepEqual(Object.keys(visibleDeskKeepsakes(roundtrip,{'代码0':bots['代码0']})),['代码0']);
  assert.deepEqual(Object.keys(sanitizeDeskKeepsakes(JSON.parse('{"__proto__":"film","constructor":"camera","x":"not-a-prop","b":"camera"}'))),['b']);
});

test('settings move, pointer drop, reset, disappearing bots and replay keep the same object', () => {
  const d=new DeskMoveDirector();
  const props={ pet:'duck' } as const;
  const points=(x:number,y:number)=>new Map([['pet',{x,y}]]);
  d.reconcile(points(160,304),{},props,true);
  assert.equal(d.frame('pet'),null);
  d.reconcile(points(435,610),{pet:{x:435,y:610}},props,true);
  assert.equal(d.frame('pet')?.phase,'lift');
  d.step(.48);
  assert.equal(d.frame('pet')?.phase,'carry');
  assert.ok((d.frame('pet')?.position.x ?? 0)>160);
  d.step(2);
  assert.equal(d.frame('pet'),null);
  d.reconcile(points(490,610),{pet:{x:490,y:610}},props,true,{id:'pet',at:{x:490,y:610}});
  assert.equal(d.frame('pet')?.phase,'place');
  assert.deepEqual(d.frame('pet')?.position,{x:490,y:610});
  d.step(.14);
  assert.ok((d.frame('pet')?.carry ?? 1)<1);
  d.step(.4);
  d.reconcile(points(160,304),{},props,true);
  assert.equal(d.frame('pet')?.phase,'lift');
  d.step(.2);
  d.reconcile(points(160,304),{},props,false);
  assert.equal(d.hasActive,false);
  d.reconcile(points(160,304),{},props,true);
  assert.equal(d.hasActive,false,'returning live must not animate a replay move');
  assert.deepEqual(props,{pet:'duck'});
  d.reconcile(new Map(),{},props,true);
  assert.equal(d.hasActive,false);
});
