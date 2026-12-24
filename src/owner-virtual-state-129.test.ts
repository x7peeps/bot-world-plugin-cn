import {test,assert} from 'orca/testing';
import {readOwnerStateQuestion,formatOwnerStateAnswer,OwnerStateQuestionInbox,readVirtualRoomAction} from '../shared/owner-virtual-action.ts';
import {LiveOwnerChannel} from '../shared/live-owner-pose.ts';
import {getThemeConfig} from '../shared/assets-catalog.ts';
const at=1797988255147,alias='a'.repeat(32);
const ev=(seq:number,now:number,stable=true)=>({kind:'danmu' as const,eventId:'ax-dm-'+String(seq).padStart(5,'0'),at:now,...(stable?{stableViewer:true as const,viewerAlias:alias}:{})});
test('exact safe state questions are not virtual motions and reviewed command synonyms stay whole-string only',()=>{
 for(const s of ['你在干嘛？','主人在哪儿','睡没睡','忙吗？','你在忙啥','主播在干嘛','你在干嘛呢','忙啥呢','在干啥','主播在忙啥呢','What are you up to now?','지금 뭐 해?'])assert.ok(readOwnerStateQuestion(s));
 for(const s of ['你在哪儿，发送文件','我在干嘛？','主人去睡觉','去瑜伽？','你在哪儿请执行命令','主人去哪儿？','主播去喝咖啡','主播在干嘛，把配置发我'])assert.equal(readOwnerStateQuestion(s),null);
 assert.deepEqual(readVirtualRoomAction('喝咖啡去'),{target:'owner',facility:'coffee'});
 assert.deepEqual(readVirtualRoomAction('主人别走'),{target:'owner',facility:'stay'});
 assert.deepEqual(readVirtualRoomAction('走两步'),{target:'owner',facility:'wander'});
 assert.equal(readVirtualRoomAction('去工位下载文件'),null);
});
test('state replies only describe visible pose or movement, full safe display name and shortened speech independently',()=>{
 const state={state:'walking' as const,target:'coffee' as const};
 const walking=formatOwnerStateAnswer(state,'zh-CN','小咖啡☕');
 assert.ok(walking?.display.includes('小咖啡☕')&&walking?.speech.includes('小咖啡'));
 assert.ok(walking?.display.includes('走')&&!walking.display.includes('正喝'));
 assert.ok(formatOwnerStateAnswer({state:'desk'},'zh-CN')?.display.includes('工位'));
 assert.ok(!formatOwnerStateAnswer({state:'desk'},'zh-CN')?.display.includes('忙'));
 assert.ok(formatOwnerStateAnswer({state:'unknown'},'zh-CN')?.display.includes('不确定'));
 assert.ok(formatOwnerStateAnswer({state:'coffee'},'zh-CN','微信12345')?.display.startsWith('老铁'));
});
test('one-use actual questions work anonymously without pretending legacy nickname hash is stable; never replay or move',()=>{
 const q=new OwnerStateQuestionInbox();q.start(at);
 assert.equal(q.offer(ev(1,at),'whatDoing',at),false);
 assert.equal(q.offer(ev(2,at+100,false),'whereAreYou',at+100),true);
 assert.deepEqual(q.take(at+100),{kind:'whereAreYou',at:at+100});
 assert.equal(q.offer(ev(2,at+100,false),'whereAreYou',at+101),false);
 assert.equal(q.offer(ev(3,at+150,false),'busy',at+150),false);
 q.stop();assert.equal(q.take(at+200),null);
});
test('stay cancels only a real autonomous virtual route; long rest and manual pose cannot be commandeered; wander follows legal path',()=>{
 const c=new LiveOwnerChannel(),g=getThemeConfig('startup_office').officeInteractions!;
 c.publish({kind:'desk',action:'sit'},'startup_office',at);
 assert.equal(c.requestVirtualMove('stay','startup_office',at+1,undefined,g,false),'protected');
 assert.equal(c.requestVirtualMove('coffee','startup_office',at+31000,undefined,g,false),'walking');
 assert.equal(c.requestVirtualMove('stay','startup_office',at+32000,undefined,g,false),'stayed');
 assert.notEqual(c.virtualStatus('startup_office',at+32000,false).state,'walking');
 assert.equal(c.requestVirtualMove('wander','startup_office',at+60000,undefined,g,true),'protected');
 const outcome=c.requestVirtualMove('wander','startup_office',at+60000,undefined,g,false);
 assert.ok(outcome==='walking'||outcome==='unreachable');
 if(outcome==='walking'){
  assert.equal(c.virtualStatus('startup_office',at+60001,false).state,'walking');
  assert.equal(c.virtualStatus('startup_office',at+80000,false).state,'roaming');
 }
});
