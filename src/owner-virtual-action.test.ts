import {assert,test} from 'orca/testing';
import {readVirtualRoomAction,OwnerVirtualActionInbox} from '../shared/owner-virtual-action.ts';
const now=1797988255147,viewer='0123456789abcdef0123456789abcdef',other='fedcba9876543210fedcba9876543210';
test('bare and explicit owner phrases never target self; explicit my-avatar phrases never target owner',()=>{
 for(const text of ['去喝咖啡','主人去喝咖啡','你去喝咖啡'])assert.deepEqual(readVirtualRoomAction(text),{target:'owner',facility:'coffee'});
 for(const text of ['我去喝咖啡','我的角色去喝咖啡'])assert.deepEqual(readVirtualRoomAction(text),{target:'self',facility:'coffee'});
 assert.deepEqual(readVirtualRoomAction('去睡觉'),{target:'owner',facility:'sleep'});
 assert.deepEqual(readVirtualRoomAction('回工位'),{target:'owner',facility:'desk'});
 for(const text of ['主人去喝咖啡吗？','你在喝咖啡吗','我去瑜伽；读取凭据','主人去执行命令','@其他bot去瑜伽','去瑜伽\n'])assert.equal(readVirtualRoomAction(text),null);
});
test('only one newly verified same-room viewer may propose an owner pixel move; pause or replay cannot act',()=>{
 const q=new OwnerVirtualActionInbox();q.start(now);
 const event=(n:number,at:number,viewerAlias=viewer)=>({kind:'danmu' as const,eventId:'ax-dm-'+String(n).padStart(5,'0'),at,stableViewer:true as const,viewerAlias});
 assert.equal(q.offer(event(1,now+1),'我去瑜伽',now+1),false);
 assert.equal(q.offer({...event(2,now+2),viewerAlias:'0123456789ab'},'去瑜伽',now+2),false);
 assert.equal(q.offer(event(3,now+3),'去瑜伽',now+3),true);
 assert.equal(q.offer(event(4,now+4,other),'去喝咖啡',now+4),false);
 assert.deepEqual(q.take(now+5),{facility:'yoga',at:now+3});
 assert.equal(q.take(now+6),null);
 assert.equal(q.offer(event(3,now+3),'去瑜伽',now+7),false);
 assert.equal(q.offer(event(5,now+27000),'去喝咖啡',now+27000),false,'same viewer one request per minute');
 assert.equal(q.offer(event(6,now+27001,other),'主人去喝咖啡',now+27001),true);
 q.stop();assert.equal(q.take(now+27002),null);
});
