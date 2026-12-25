import {assert,test} from 'orca/testing';
import {LocalReactionChannel} from './local-reaction-channel.ts';
import {GuestRoster,GUEST_PORT} from './guest-roster.ts';
import {guestText,guestGraphemes,GUEST_IDLE,GUEST_EXIT,safeLiveGuests} from '../shared/live-guests.ts';
import {safeCaptureState,idleOfflineScene} from '../shared/live-output-state.ts';
import {OwnerVisits,safeOwnerVisit} from '../shared/owner-visit.ts';

const base=1780000000000,key='aaaa01234567';
const id=(n:number)=>n.toString(16).padStart(12,'0');
test('public text is grapheme-bounded and rejects contact, active markup, control and unsafe copies',()=>{
  for(const s of [null,'','  ','<img src=x>','\u202e名字','微信 abc','QQ:123456','＋８６ １３８ １２３４ ５６７８','a.example.org','https://example.org','/private/demo','去死']){
    assert.equal(guestText(s,16),undefined);
  }
  assert.equal(guestText('小雨 🌈',16),'小雨 🌈');
  assert.equal(guestText('👩‍💻'.repeat(20),16),undefined);
  assert.equal(guestGraphemes(guestText('👩‍💻'.repeat(16),16)!).length,16);
  assert.equal(guestText('春'.repeat(60),48),undefined);
});
test('pacing, duplicate enter, LRU, timeout, walkout, reentry, clear and 30 cap',()=>{
  for(const cap of [20,30] as const){
    const r=new GuestRoster();r.open(base,cap);
    let t=base+1;
    const enter=(n:number)=>r.accept({key:id(n),kind:'enter',nickname:'星'+n},t,t);
    for(let i=0;i<cap;i++)enter(i);
    assert.equal(r.read(t)?.length,1);assert.equal(r.read(t+549)?.length,1);
    for(let i=1;i<cap;i++){t+=550;assert.equal(r.read(t)?.length,i+1);}
    const list=r.read(t)!;assert.equal(new Set(list.map(g=>g.code)).size,cap);
    const first=list.at(-1)!;
    t+=10_000;enter(0);enter(cap);
    const now=r.read(t)!;
    assert.equal(now.length,cap);assert.equal(now.some(g=>g.nickname==='星1'),true,'visible victim must walk out');
    assert.equal(now.find(g=>g.nickname==='星1')?.expiresAt,t);
    assert.equal(now.some(g=>g.nickname==='星'+cap),false);
    assert.equal(now.find(g=>g.nickname==='星0')?.slot,first.slot);
    assert.equal(r.read(t+GUEST_EXIT-1)?.length,cap);
    const replaced=r.read(t+GUEST_EXIT)!;assert.equal(replaced.length,cap);
    assert.equal(replaced.some(g=>g.nickname==='星1'),false);assert.ok(replaced.some(g=>g.nickname==='星'+cap));
    assert.equal(r.read(t+GUEST_IDLE+GUEST_EXIT*2),undefined);
    t+=GUEST_IDLE+GUEST_EXIT*2;enter(0);
    assert.equal(r.read(t)?.[0].style,first.style);
    r.close();assert.equal(r.read(t),undefined);
  }
});
test('only the latest accepted text per visible visitor, 2s throttle, six simultaneous, four second expiry',()=>{
  const r=new GuestRoster();r.open(base,20);
  for(let i=0;i<8;i++){
    const t=base+1+i*600;
    r.accept({key:id(i),kind:'enter'},t,t);r.read(t);
  }
  const n=base+5000;
  for(let i=0;i<10;i++)r.accept({key:id(i),kind:'danmu',speech:'你好'},n,n);
  assert.equal(r.read(n)?.length,8);
  assert.equal(r.read(n)?.filter(g=>g.speech).length,6);
  r.accept({key:id(7),kind:'danmu',speech:'早'},n+1999,n+1999);
  assert.equal(r.read(n+1999)?.[0].speech,'你好');
  r.accept({key:id(7),kind:'danmu',speech:'最新'},n+2000,n+2000);
  assert.equal(r.read(n+2000)?.[0].speech,'最新');
  assert.equal(r.read(n+6000)?.filter(g=>g.speech).length,0);
});
test('only consenting live owner on configured bridge, no initial replay or leaking private fields',async()=>{
  let now=base,status='live',items:unknown[]=[];
  const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),
    roomStatus:status,reason:null,items}),{headers:{'content-type':'application/json'}}),()=>now);
  const event=(seq:number,type:string)=>({source:'webcast_mate_ax',eventId:'ax-'+(type==='danmu'?'dm':type)+'-'+String(seq).padStart(5,'0'),
    type,seq,tsMs:now,aliasHash:key,nickname:'小雨 🌈',text:'大家好',uid:'SENSITIVE',avatarUrl:'SENSITIVE'});
  const pump=async()=>{c.read();await new Promise<void>(resolve=>setImmediate(resolve));};
  const setup=(port:number)=>c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:'+port+'/danmu'});
  setup(29847);c.arm('holder',true);await pump();assert.equal(c.setGuests('holder',true),false);
  setup(GUEST_PORT);assert.equal(c.setGuests('holder',true),false);c.arm('holder',true);
  items=[event(1,'enter')];await pump();
  assert.equal(c.setGuests('someone',true),false);assert.equal(c.setGuests('holder',true),true);
  assert.equal(c.guestView().liveGuests,undefined);
  now+=2100;items=[event(2,'enter'),event(3,'danmu'),event(4,'gift'),{...event(5,'enter'),aliasHash:id(4),riskTags:['blocked']}];await pump();
  const liveGuests=c.guestView().liveGuests!;
  assert.equal(liveGuests.length,2);
  const visitor=liveGuests.find(g=>!g.speechOnly)!,speaker=liveGuests.find(g=>g.speechOnly)!;
  assert.equal(visitor.nickname,'小雨 🌈');assert.equal(visitor.effect,'gift');assert.equal(visitor.speech,undefined);
  assert.equal(speaker.nickname,'小雨 🌈');assert.equal(speaker.speech,'大家好');assert.equal(speaker.effect,undefined);
  const scene={theme:'startup_office',connected:true,liveGuests};
  const projected=safeCaptureState({scene,feed:'offline'},now).scene;
  assert.deepEqual(projected.liveGuests,liveGuests);
  assert.doesNotMatch(JSON.stringify(projected),/SENSITIVE|aaaa01234567|aliasHash|avatarUrl|uid|eventId/);
  assert.equal(idleOfflineScene(projected).liveGuests,undefined);
  assert.equal(safeCaptureState({scene,rehearsal:true},now,true).scene.liveGuests,undefined);
  assert.equal(safeCaptureState({scene,feed:'retrying'},now).scene.liveGuests,undefined);
  assert.equal(safeLiveGuests([...liveGuests,...liveGuests],now),undefined);
  now+=2100;items=[{...event(6,'like'),nickname:null}];await pump();
  assert.equal(c.guestView().liveGuests?.find(g=>!g.speechOnly)?.nickname,undefined);
  now+=2100;status='idle';items=[];await pump();
  assert.equal(c.guestView().showLiveGuests,false);assert.equal(c.guestView().liveGuests,undefined);
  c.dispose();
});
test('owner visual follows the target, merges consecutive receipts, expires and contains no body',()=>{
  const v=new OwnerVisits();
  v.record('private-bot',base);v.record('private-bot',base+5000);
  const visual=v.read(['x','private-bot'],base+5000);
  assert.deepEqual(visual,{slot:1,start:base,at:base+5000});
  assert.equal(safeOwnerVisit({...visual,text:'secret'},2,base+5000),undefined);
  assert.equal(v.read(['x'],base+5000),undefined);
  assert.equal(v.read(['private-bot'],base+17000),undefined);
  v.enabled=false;v.record('x',base+18000);assert.equal(v.read(['x'],base+18000),undefined);
});

test('verified room viewer identity drives its own bounded progression, exact public gift and facility intent without leaking source IDs',async()=>{
 let now=base,items:unknown[]=[];
 const stable='0123456789abcdef0123456789abcdef';
 const c=new LocalReactionChannel(async()=>new Response(JSON.stringify({
  ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,
  viewerIdentity:'stable-room-person-v1',guestIdentity:'public-viewer-v1',items,
 }),{headers:{'content-type':'application/json'}}),()=>now);
 const event=(seq:number,type:string,extra={})=>({source:'webcast_mate_ax',eventId:'ax-'+(type==='danmu'?'dm':type)+'-'+String(seq).padStart(5,'0'),
  type,seq,tsMs:now,aliasHash:key,viewerAliasStable:true,viewerAlias:stable,nickname:'小雨',...extra});
 const pump=async()=>{c.read();await new Promise<void>(r=>setImmediate(r));};
 try{
  c.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:'+GUEST_PORT+'/danmu'});
  c.arm('holder',true);await pump();assert.equal(c.setGuests('holder',true),true);
  now+=2100;items=[event(1,'enter',{badgeLevel:12})];await pump();
  let g=c.guestView().liveGuests?.[0];assert.ok(g);assert.equal(g!.localLevel,2);assert.equal(g!.badgeLevel,12);
  now+=2100;items=[event(2,'gift',{giftName:'小心心',giftCount:3,giftAmount:99999})];await pump();
  g=c.guestView().liveGuests?.[0];assert.ok(g);assert.equal(g!.localLevel,2,'gift never multiplies level');assert.equal(g!.effectCount,3);assert.equal(g!.giftLabel,'小心心');
  now+=2100;items=[event(3,'danmu',{text:'我去瑜伽'})];await pump();
  g=c.guestView().liveGuests?.[0];assert.ok(g);assert.equal(g!.facilityIntent?.action,'yoga');
  assert.doesNotMatch(JSON.stringify(g),new RegExp(stable+'|aliasHash|giftAmount|viewerAlias|eventId'));
  const projected=safeCaptureState({scene:{theme:'startup_office',connected:true,liveGuests:[g]},feed:'offline'},now).scene;
  assert.equal(projected.liveGuests?.[0].localLevel,2);
  assert.equal(projected.liveGuests?.[0].facilityIntent?.action,'yoga');
  c.clearGuests();assert.equal(c.guestView().liveGuests,undefined);
 }finally{c.dispose();}
});
