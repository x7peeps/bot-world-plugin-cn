import {assert,test} from 'orca/testing';
import {OfficeEncounters,type Visitor} from '../shared/office-encounters.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {MotionDirector} from '../shared/motion.ts';
import {createEmptySnapshot} from './types.ts';

const pair=(activity:Visitor['activity'],distance=70):Visitor[]=>[
  {id:'SECRET_A',at:[100,200],activity},
  {id:'SECRET_B',at:[100+distance,200],activity},
];

test('proximity rolls once per encounter and enforces global and participant cooldowns',()=>{
  let attempts=0;
  const missed=new OfficeEncounters(()=>{attempts++;return .99;});
  const friends=pair('tea');
  for(let t=0;t<60;t++)assert.equal(missed.step(t,friends,'zh-CN'),undefined);
  assert.equal(attempts,1);
  const chat=new OfficeEncounters(()=>0);
  assert.equal(chat.step(0,pair('walk',180),'zh-CN'),undefined);
  const first=chat.step(1,friends,'zh-CN')!;
  assert.equal(first.line,'咖啡好香！');
  assert.equal(chat.step(2,friends,'zh-CN'),undefined);
  const reply=chat.step(2.8,friends,'zh-CN')!;
  assert.equal(reply.speaker.id,'SECRET_B');
  assert.ok(reply.line.includes('奶'));
  chat.step(3,[],'zh-CN');
  assert.equal(chat.step(4,friends.map(v=>({...v,id:v.id+'2'})),'zh-CN'),undefined);
  assert.equal(chat.step(15,friends,'zh-CN'),undefined);
  assert.equal(chat.step(30,friends,'zh-CN'),undefined);
  chat.step(31,[],'zh-CN');
  assert.notEqual(chat.step(32,friends,'zh-CN')?.line,first.line);
});

test('walking greetings are short and single, gym neighbours can chat, separated friends do not reply',()=>{
  const chat=new OfficeEncounters(()=>0);
  assert.ok(chat.step(0,pair('walk'),'zh-CN')!.ttl<1.5);
  assert.equal(chat.step(2,pair('walk'),'zh-CN'),undefined);
  const group=pair('stretch',98);
  group[1].activity='cycle';
  assert.ok(chat.step(9,group,'zh-CN')!.line.includes('节奏'));
  assert.equal(chat.step(11,group.slice(0,1),'zh-CN'),undefined);
  for (const locale of ['zh-CN','en','ko'] as const) {
    for (const scene of ['tea','books','stretch','dumbbell','arcade','sofa'] as const) {
      const line=new OfficeEncounters(()=>0).step(0,pair(scene),locale)!.line;
      assert.ok(line.length<=16 && !line.includes('SECRET'));
    }
  }
});

const theme=getThemeConfig('startup_office');
function ready(){
  const motion=new MotionDirector(), snapshot=createEmptySnapshot();
  motion.encounters=new OfficeEncounters(()=>0);
  motion.setLocale('zh-CN');
  snapshot.runtime.connected=true;
  for (const id of ['a','b']) {
    snapshot.botOrder.push(id);
    snapshot.bots[id]={id,name:'SECRET',agent:'claude',specialty:'SECRET',paused:false,status:{kind:'Idle'},
      currentTaskTitle:'SECRET',homeChatId:'old',lastActivityAt:0,needsYouCount:0,currentTool:null,activeWorkerCount:0};
  }
  const step=(n:number)=>{for(let i=0;i<n;i++)motion.step(.1,snapshot,theme,undefined,true);};
  step(1);
  for(const id of snapshot.botOrder)assert.ok(motion.dropOfficeBot(snapshot,id,'tea'));
  return {motion,snapshot,step};
}

test('two real coffee visitors speak in turns after set-down without altering status or exposing text',()=>{
  const {motion,snapshot,step}=ready();
  const before=JSON.stringify(snapshot);
  step(8);
  assert.equal(motion.bubbles.length,0);
  step(6);
  assert.equal(motion.bubbles.length,1);
  const first=motion.bubbles[0];
  assert.ok(first.encounter && first.anchorActorKey==='bot:a');
  assert.equal(first.normalText,first.redactedText);
  assert.ok(!first.normalText.includes('SECRET'));
  step(18);
  assert.equal(motion.bubbles.length,1);
  assert.equal(motion.bubbles[0].anchorActorKey,'bot:b');
  step(25);
  assert.equal(motion.bubbles.length,0);
  assert.equal(JSON.stringify(snapshot),before);
});

test('real alerts, dragging, briefing, work and the banter switch preempt encounters and queued replies',()=>{
  for(const mode of ['drag','briefing','work','off','alert']){
    const {motion,snapshot,step}=ready();
    step(14);
    assert.ok(motion.bubbles[0].encounter);
    if(mode==='drag')motion.step(.1,snapshot,theme,undefined,true,{id:'a',position:{x:710,y:430}});
    if(mode==='briefing')motion.excludeOfficeBreaks(['b']);
    if(mode==='work'){
      snapshot.bots.a.status={kind:'NeedsOwner',count:1,prompt:'SECRET',optionsCount:0};
      motion.syncOfficeBreak(snapshot,true);
    }
    if(mode==='off'){motion.banterEnabled=false;step(1);}
    if(mode==='alert'){
      assert.ok(motion.launchQuickMessageCourier('b',snapshot,theme,'Important'));
      assert.ok(!motion.bubbles.some(b=>b.encounter));
      motion.setOfficeConversationPaused(true);
      assert.equal(motion.bubbles[0].kind,'Boss');
    }
    assert.ok(!motion.bubbles.some(b=>b.encounter),mode);
    step(20);
    assert.ok(!motion.bubbles.some(b=>b.encounter),mode);
  }
});

test('switching languages translates an active exchange and its queued reply without restarting the clock',()=>{
  const {motion,step}=ready();
  step(14);
  const first=motion.bubbles[0];
  const ttl=first.ttl;
  assert.equal(first.normalText,'咖啡好香！');
  motion.setLocale('en');
  assert.equal(motion.bubbles[0].normalText,'Smells good!');
  assert.equal(motion.bubbles[0].ttl,ttl);
  motion.setLocale('ko');
  assert.equal(motion.bubbles[0].redactedText,'향이 좋다!');
  step(18);
  assert.equal(motion.bubbles[0].anchorActorKey,'bot:b');
  assert.equal(motion.bubbles[0].normalText,'우유 넣을까?');
  motion.setLocale('en');
  assert.equal(motion.bubbles[0].normalText,'Milk?');
  motion.setLocale('zh-CN');
  assert.equal(motion.bubbles[0].redactedText,'要加奶吗？');
});
