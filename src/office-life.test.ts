import {assert,test} from 'orca/testing';
import {OfficeLife} from '../shared/office-life.ts';
import {MotionDirector} from '../shared/motion.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {createEmptySnapshot,type BotState,type WorldEvent} from './types.ts';

function setup(){
  const snapshot=createEmptySnapshot(), motion=new MotionDirector(), life=new OfficeLife();
  snapshot.runtime.connected=true;
  snapshot.botOrder=['a','b','c','d'];
  for(const id of snapshot.botOrder) snapshot.bots[id]={id,name:id==='a'?'小助理':id==='b'?'安全员':id,status:{kind:'Idle'}} as BotState;
  motion.syncLayout(snapshot,getThemeConfig('startup_office'));
  motion.syncOfficeBreak(snapshot,true);
  const signal=(from:string,to:string,subject:string):WorldEvent=>({
    kind:'Handoff',messageId:from+to,subject,
    from:{kind:'Bot',botId:from,botName:from},to:{kind:'Bot',botId:to,botName:to}
  });
  return {life,motion,snapshot,signal};
}

test('batch animation requires matching subjects, distinct recipients and a known host in a short window',()=>{
  const {life,motion,snapshot,signal}=setup();
  for(const [i,e] of [signal('a','b','x'),signal('a','c','y'),signal('a','b','x'),signal('d','c','全员通知')].entries())
    life.observe([e],snapshot,motion,i);
  assert.equal(life.party,null);
  life.observe([signal('a','d','x')],snapshot,motion,14000);
  assert.equal(life.party,null);
  life.observe([signal('a','c','x')],snapshot,motion,14001);
  assert.equal(life.frame?.leaderId,'a');
  assert.equal(life.frame?.bots.size,4);
  life.step(45,snapshot,motion);
  assert.equal(Boolean(life.frame),false);
  life.observe([signal('b','a','全员需协助')],snapshot,motion,65000);
  assert.equal(life.frame?.kind,'security');
  assert.equal(life.frame?.leaderId,'b');
});

test('a new assignment interrupts a recreational invitation and participants return',()=>{
  const {life,motion,snapshot}=setup();
  assert.ok(life.start('game',snapshot,motion));
  const id=life.party!.ids[0];
  life.step(2,snapshot,motion);
  snapshot.bots[id].status={kind:'Working',tool:null};
  life.step(.1,snapshot,motion);
  assert.equal(life.frame?.phase,'return');
  life.step(30,snapshot,motion);
  assert.equal(life.party,null);
  assert.equal(snapshot.bots[id].status.kind,'Working');
});

test('the owner cannot occupy a third arcade place, and can join after one controller is released',()=>{
  const {life,motion,snapshot}=setup();
  assert.ok(motion.dropOfficeBot(snapshot,'b','arcade'));
  assert.ok(motion.dropOfficeBot(snapshot,'d','arcade'));
  assert.equal(life.start('game',snapshot,motion),false);
  assert.equal(motion.officeVisits.length,2);
  motion.cancelOfficeBreakFor('d');
  assert.ok(life.start('game',snapshot,motion));
  assert.deepEqual(life.party!.ids,['b']);
});
