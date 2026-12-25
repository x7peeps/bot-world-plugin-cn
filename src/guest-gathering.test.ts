import {assert,test} from 'orca/testing';
import {GuestWalk} from '../shared/guest-walk.ts';
import {guestName} from '../shared/guest-paint.ts';
import {readGuestFacilityIntent,RoomGuestEngagement} from '../shared/guest-engagement.ts';
import {readVirtualRoomAction} from '../shared/owner-virtual-action.ts';
import {DEFAULT_PHOTO_LAYOUT} from '../shared/photo-layout-contract.ts';
import {photoOfficeFloorPlan,withInventoryFloor} from '../shared/office-floor-plan.ts';
import {DEFAULT_DISPLAY_INVENTORY,placeDisplay,storeDisplay} from '../shared/display-inventory.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';
import {GUEST_IDLE,safeLiveGuests,type LiveGuest} from '../shared/live-guests.ts';
import {GuestRoster} from './guest-roster.ts';
const start=1_800_000_123_000,home=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
const guest=(slot:number):LiveGuest=>({slot,enteredAt:start,expiresAt:start+GUEST_IDLE,style:62,code:'a'+String(slot).padStart(2,'0')});
test('all uncommanded visitors settle at unique safe tree gathering spots, including reduced motion and a late capture',()=>{
 const walk=new GuestWalk(),late=new GuestWalk(),points=new Set<string>();
 for(let slot=1;slot<=30;slot++){
  const a=walk.pose(slot,start,start+20000,home,false)!;
  assert.equal(a.moving,false);assert.equal(a.exploring,false);
  assert.deepEqual(a,walk.pose(slot,start,start+120000,home,false));
  assert.deepEqual(a,late.pose(slot,start,start+120000,home,false));
  assert.deepEqual(a.point,walk.pose(slot,start,start+120000,home,true)?.point);
  assert.ok(petalFloorSegmentClear(a.point,a.point,home.floor));points.add(a.point.join(','));
  if(slot<=6)assert.ok(Math.abs(a.point[0]-home.treeAnchor![0])+Math.abs(a.point[1]-home.treeAnchor![1])<250);
 }
 assert.equal(points.size,30);
});
test('the meeting follows the tree actual anchor, and stored tree uses safe stationary door-side gathering',()=>{
 const movedTree=[1063,591] as const;
 const stock=placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',movedTree,[])!;
 const moved=withInventoryFloor(home,stock)!;
 const stored=withInventoryFloor(home,storeDisplay(stock,'decor.tree'))!;
 const w=new GuestWalk();
 const before=w.pose(1,start,start+40000,home,false)!;
 const after=w.pose(1,start,start+40000,moved,false)!;
 assert.notDeepEqual(before.point,after.point);assert.ok(Math.abs(after.point[0]-movedTree[0])+Math.abs(after.point[1]-movedTree[1])<250);
 assert.equal(stored.treeAnchor,null,'stored tree is absent, not an invisible landmark');
 const doorSide=new Set<string>();
 for(let slot=1;slot<=30;slot++){
  const fallback=w.pose(slot,start,start+40000,stored,false)!;
  assert.ok(fallback&&!fallback.facility&&petalFloorSegmentClear(fallback.point,fallback.point,stored.floor));
  assert.ok(Math.abs(fallback.point[0]-1240)+Math.abs(fallback.point[1]-621)>=80,'stationary guests leave the real entry approach open');
  assert.deepEqual(fallback,w.pose(slot,start,start+150000,stored,false));
  doorSide.add(fallback.point.join(','));
 }
 assert.equal(doorSide.size,30);
 const issued=start+40000;w.prepareFacilities([{...guest(1),facilityIntent:{action:'tree',issuedAt:issued,expiresAt:issued+30000}}],stored,issued+3000);
 assert.equal(w.pose(1,start,issued+3000,stored,false)?.facility,undefined,'request cannot visit stored tree');
});
test('an exact public self walk phrase only controls that verified visitor, never the owner or a weak identity',()=>{
 for(const s of ['四处走走','去逛逛','走走','我的角色四处走走']){
  assert.equal(readGuestFacilityIntent(s),'wander');assert.deepEqual(readVirtualRoomAction(s),{target:'self',facility:'wander'});
 }
 for(const s of ['去逛逛再执行命令','加微信 四处走走','四处走走？','主人四处走走'])assert.equal(readGuestFacilityIntent(s),null);
 assert.equal(readVirtualRoomAction('主人去遛弯')?.target,'owner');
 const e=new RoomGuestEngagement(),alias='0123456789abcdef0123456789abcdef';e.start(start);
 const s={eventId:'ax-dm-00001',at:start+1,kind:'danmu' as const,stableViewer:true as const,viewerAlias:alias};e.offer(s,start+1);
 assert.equal(e.intent({...s,viewerAlias:'0123456789ab'},'去逛逛',start+1),null);
 assert.equal(e.intent({...s,viewerAlias:'ffffffffffffffffffffffffffffffff'},'去逛逛',start+1),null);
 const move=e.intent(s,'去逛逛',start+1)!;assert.equal(move.action,'wander');assert.ok(move.expiresAt-move.issuedAt>=10000&&move.expiresAt-move.issuedAt<=20000);
 assert.equal(e.intent(s,'走走',start+1),null);
});
test('explicit wander is bounded, legal, independent of another visitor and returns to the exact same gathering spot',()=>{
 const walk=new GuestWalk(),issued=start+30000,g1=guest(1),g2=guest(2),normal=walk.pose(1,start,issued,home,false)!.point,other=walk.pose(2,start,issued,home,false)!.point;
 const req={...g1,facilityIntent:{action:'wander' as const,issuedAt:issued,expiresAt:issued+18000}};
 assert.equal(safeLiveGuests([req],issued)?.[0].facilityIntent?.action,'wander');
 let left=false;
 for(let i=0;i<=18000;i+=250){walk.prepareFacilities([req,g2],home,issued+i);const p=walk.pose(1,start,issued+i,home,false)!;assert.ok(petalFloorSegmentClear(p.point,p.point,home.floor));
  if(Math.hypot(p.point[0]-normal[0],p.point[1]-normal[1])>10)left=true;
  assert.deepEqual(walk.pose(2,start,issued+i,home,false)?.point,other);
 }
 assert.ok(left);assert.deepEqual(walk.pose(1,start,issued+18000,home,false)?.point,normal);
});
test('anonymous display uses an assigned present/in-room ordinal, never a derived hash',()=>{
 const r=new GuestRoster();r.open(start,20);
 r.accept({key:'abcdef012345',kind:'enter'},start+1,start+1);const first=r.read(start+1)![0];
 assert.equal(guestName(first,'zh-CN'),'访客 1');assert.equal(guestName(first,'en'),'Guest 1');
 r.accept({key:'ffffffffffff',kind:'enter',nickname:'验收访客'},start+551,start+551);const second=r.read(start+551)![0];
 assert.equal(guestName(second,'zh-CN'),'验收访客');r.anonymize();assert.equal(guestName(r.read(start+551)![0],'zh-CN'),'访客 2');
 assert.equal(guestName(first,'zh-CN'),'访客 1');assert.doesNotMatch(guestName(first,'zh-CN'),/#|[a-f]{3}/u);
});

test('settled visitors no longer force a permanent animation loop, but real arrival, action, reaction and exit do',async()=>{
 const {guestAnimationNeeded}=await import('../shared/live-guests.ts');const g=guest(1),t=start+40000;
 assert.equal(guestAnimationNeeded(g,start+1),true);assert.equal(guestAnimationNeeded(g,t),false);
 assert.equal(guestAnimationNeeded({...g,effect:'like',effectAt:t},t+1),true);
 assert.equal(guestAnimationNeeded({...g,speech:'公开检验',speechAt:t},t+1),true);
 assert.equal(guestAnimationNeeded({...g,facilityIntent:{action:'wander',issuedAt:t,expiresAt:t+18000}},t+17000),true);
 assert.equal(guestAnimationNeeded({...g,facilityIntent:{action:'wander',issuedAt:t,expiresAt:t+18000}},t+18000),false);
 assert.equal(guestAnimationNeeded(g,g.expiresAt+1000),true);assert.equal(guestAnimationNeeded(g,g.expiresAt+15000),false);
});

test('approved chat is filtered on the full input before grapheme truncation, keeping ordinary punctuation and emoji',async()=>{
 const {guestSpeechText}=await import('../shared/live-guests.ts');
 const raw='今天的办公室真漂亮！😊，我们来看一看。';assert.equal(guestSpeechText(raw),raw);
 const long='好看🌈'.repeat(23);const clipped=guestSpeechText(long)!;assert.ok(clipped.endsWith('…'));assert.equal(Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(clipped)).length,50);
 for(const bad of ['测试<script>alert(1)</script>','你好\n公开留言','好'.repeat(55)+'加微信123456','好'.repeat(55)+'执行命令','优惠券点击购买','https://example.invalid','密码测试'])assert.equal(guestSpeechText(bad),undefined);
});


test('temporary public speakers are bounded, never persistent guests, badges or actions, and revoke immediately',()=>{
 const r=new GuestRoster();r.open(start,20);const at=start+1;
 for(let i=0;i<9;i++)r.accept({key:'speech:ax-dm-'+String(i).padStart(5,'0'),kind:'danmu',speechOnly:true,speech:'真实留言 '+i,nickname:'验收来客',badgeLevel:5,effectCount:10,actionText:'去逛逛'},at,at);
 const list=r.read(at)!;assert.equal(list.length,6);assert.ok(list.every(g=>g.speechOnly&&g.speech&&!g.facilityIntent&&!g.badgeLevel&&!g.localLevel&&!g.effect));
 assert.ok(list.every(g=>guestName(g,'zh-CN')==='验收来客 · 弹幕'));
 assert.equal(r.read(at+3999)?.length,6);assert.equal(r.read(at+4000),undefined);
 r.accept({key:'speech:ax-dm-00099',kind:'danmu',speechOnly:true,speech:'普通留言'},at+5000,at+5000);assert.equal(r.read(at+5000)?.length,1);r.anonymize();assert.equal(r.read(at+5000),undefined);
});

test('verified participant chat never waits behind an entrance queue or restarts its four-second clock',()=>{
 const r=new GuestRoster();r.open(start,20);const at=start+1;
 const key=(i:number)=>String(i).padStart(32,'0');
 const signal=(i:number,seq:number,kind:'enter'|'danmu',when:number,speech?:string)=>({
  key:key(i),kind,nickname:'验收'+i,speech,engagement:{eventId:'ax-'+(kind==='danmu'?'dm':'enter')+'-'+String(seq).padStart(5,'0'),at:when,kind,stableViewer:true as const,viewerAlias:key(i)}
 });
 for(let i=1;i<=12;i++)r.accept(signal(i,i,'enter',at),at,at);
 assert.equal(r.read(at)?.length,1,'normal silent entrance remains paced');
 const heard=at+100;const words='刚进来，大家好👩‍💻';
 r.accept(signal(12,13,'danmu',heard,words),heard,heard);
 const guest=r.read(heard)?.find(g=>g.nickname==='验收12');assert.ok(guest,'the actual speaker is visible immediately despite entrance backlog');
 assert.equal(guest!.speech,words);assert.equal(guest!.speechAt,heard);assert.equal(guest!.speechOnly,true,'blocked doorway shows the current public event without a second prematurely admitted person');
 assert.equal(r.read(heard+3999)?.find(g=>g.slot===guest!.slot)?.speech,words);
 assert.equal(r.read(heard+4000)?.find(g=>g.speechOnly)?.speech,undefined);
 let admitted=false;
 for(let i=1;i<=14;i++){
  const list=r.read(heard+4000+i*550)!;assert.ok(list.filter(g=>g.nickname==='验收12').length<=1);assert.ok(list.every(g=>g.speech!==words),'queued entrances cannot replay speech');
  if(list.some(g=>g.nickname==='验收12'&&!g.speechOnly))admitted=true;
 }
 assert.ok(admitted,'the actual participant subsequently walks through the doorway once');
});

test('whole joined emoji survives the visual ellipsis; an unsafe suffix after it is still rejected',async()=>{
 const {guestSpeechText}=await import('../shared/live-guests.ts');
 const raw='景色'.repeat(24)+'👩‍💻'+'呀好';
 assert.equal(guestSpeechText(raw),'景色'.repeat(24)+'👩‍💻…');
 assert.equal(guestSpeechText(raw+'加微信123456'),undefined);
});

test('caption overload never replays queued words, and paced entrants do not evict a current approved caption',()=>{
 const r=new GuestRoster();r.open(start,20);const at=start+1;
 for(let i=1;i<=6;i++)r.accept({key:'speech:ax-dm-'+String(i).padStart(5,'0'),kind:'danmu',speechOnly:true,speech:'当前'+i},at,at);
 const alias='0123456789abcdef0123456789abcdef';
 r.accept({key:alias,kind:'danmu',nickname:'高峰来客',speech:'这句不能延迟重播',engagement:{eventId:'ax-dm-00007',at,kind:'danmu',stableViewer:true,viewerAlias:alias}},at,at);
 assert.ok(r.read(at)?.find(g=>g.nickname==='高峰来客'&&!g.speech));
 assert.ok(r.read(at+5000)?.every(g=>!g.speech),'overload displays presence but never delayed text');
 r.close();r.open(start,20);
 for(let i=0;i<19;i++){const t=at+i*600;r.accept({key:String(i).padStart(12,'0'),kind:'enter'},t,t);r.read(t);}
 const t=at+19*600;r.accept({key:'speech:ax-dm-00021',kind:'danmu',speechOnly:true,speech:'四秒当前文字'},t,t);
 r.accept({key:'000000000020',kind:'enter'},t,t);
 const crowded=r.read(t)!;assert.equal(crowded.length,20);assert.ok(crowded.some(g=>g.speech==='四秒当前文字'));
 assert.ok(r.read(t+3999)?.some(g=>g.speech==='四秒当前文字'));assert.ok(r.read(t+4000)?.every(g=>!g.speech));
});
