import {test,assert} from 'orca/testing';
import {GuestRoster,GUEST_PORT} from './guest-roster.ts';
import {LocalReactionChannel} from './local-reaction-channel.ts';
import {GuestWalk} from '../shared/guest-walk.ts';
import {safeLiveGuests,guestEndAt,guestNextWake,guestAnimationNeeded,type LiveGuest} from '../shared/live-guests.ts';
import {photoOfficeFloorPlan,withInventoryFloor} from '../shared/office-floor-plan.ts';
import {DEFAULT_PHOTO_LAYOUT} from '../shared/photo-layout-contract.ts';
import {DEFAULT_DISPLAY_INVENTORY,storeDisplay,placeDisplay} from '../shared/display-inventory.ts';
import {petalFloorSegmentClear} from '../shared/map-navigation.ts';

const base=1800000000000,at=base+1,home=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT)!;
const key=(n:number)=>n.toString(16).padStart(12,'0');
const offer=(r:GuestRoster,n:number,kind:'enter'|'like'|'gift',t:number)=>r.accept({key:key(n),kind},t,t);
test('event-only guest is a recent interaction: 90s entry, 120s active from newest event, and 180s retirement cap without a new event',()=>{
 const r=new GuestRoster();r.open(base,20);offer(r,1,'enter',at);
 let g=r.read(at)![0];assert.equal(g.expiresAt,at+90_000);
 assert.equal(guestNextWake(g,at+12_000),at+90_000);
 assert.equal(guestAnimationNeeded(g,at+90_000),true);
 offer(r,1,'like',at+20_000);g=r.read(at+20_000)![0];assert.equal(g.expiresAt,at+140_000);
 offer(r,1,'gift',at+100_000);g=r.read(at+100_000)![0];assert.equal(g.expiresAt,at+180_000);
 offer(r,1,'like',at+179_000);g=r.read(at+179_000)![0];assert.equal(g.expiresAt,at+180_000);
 assert.equal(r.read(at+180_000)?.length,1,'the guest is still visibly exiting');
 // Interaction at retirement never teleports the departing visual back to its seat or extends its lifetime.
 offer(r,1,'like',at+181_000);assert.equal(r.read(at+181_000)?.[0].expiresAt,at+180_000);
 assert.equal(r.read(at+195_000),undefined);
 // First entry only, no poll of a new event needed.
 offer(r,2,'enter',at+200_000);g=r.read(at+200_000)![0];
 assert.equal(g.expiresAt,at+290_000);assert.equal(r.read(at+304_999)?.length,1);assert.equal(r.read(at+305_000),undefined);
});
test('at capacity the victim walks out first, admission waits and uses a freed slot (never an instantaneous delete)',()=>{
 const r=new GuestRoster();r.open(base,20);
 for(let i=0;i<20;i++){const t=at+i*600;offer(r,i,'enter',t);r.read(t);}
 const t=at+24_000,previous=r.read(t)!;offer(r,21,'enter',t);
 const leaving=r.read(t)!;
 assert.equal(leaving.length,20);assert.equal(leaving.some(g=>!previous.some(o=>o.ordinal===g.ordinal)),false);
 const victim=leaving.find(g=>g.expiresAt===t)!;assert.ok(victim);
 assert.ok(safeLiveGuests([victim],t)?.length);
 assert.equal(r.read(t+14_999)?.some(g=>g.ordinal===victim.ordinal),true);
 const after=r.read(t+15_000)!;assert.equal(after.length,20);
 assert.equal(after.some(g=>g.ordinal===victim.ordinal),false);assert.ok(after.some(g=>g.ordinal===21));
 assert.equal(new Set(after.map(g=>g.slot)).size,20);
 r.close();assert.equal(r.read(t+15_001),undefined);
});
test('every normal arrival starts at the actual physical door and every timed exit reaches it, including moved or stowed tree',()=>{
 const moved=withInventoryFloor(home,placeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree',[1063,591],[])!)!;
 const stored=withInventoryFloor(home,storeDisplay(DEFAULT_DISPLAY_INVENTORY,'decor.tree'))!;
 for(const plan of [home,moved,stored]){
  const w=new GuestWalk();
  for(let slot=1;slot<=30;slot++){
   const first=w.pose(slot,at,at,plan,false)!;assert.ok(first,'legal doorway available');
   assert.ok(first.point[0]>=1258&&first.point[0]<=1335&&first.point[1]>=598&&first.point[1]<=676,'must start in physical entry rectangle');
   const leave=at+90_000;
   const last=w.pose(slot,at,leave+14_999,plan,false,leave)!;
   assert.ok(last.point[0]>=1258&&last.point[0]<=1335&&last.point[1]>=598&&last.point[1]<=676,'must reach physical exit threshold');
   for(let t=0;t<15_000;t+=180){const p=w.pose(slot,at,leave+t,plan,false,leave)!;assert.ok(petalFloorSegmentClear(p.point,p.point,plan.floor));}
   assert.equal(w.pose(slot,at,leave+15_000,plan,false,leave),null);
  }
 }
 const blocked=new GuestWalk();blocked.setKeepouts([[1254,575,1335,744]]);
 assert.equal(blocked.pose(1,at,at,home,false),null,'blocked physical door cannot fabricate another entrance');
});
test('retiring mid-facility starts at actual pose, not an instant jump back to the tree',()=>{
 const w=new GuestWalk(),issued=at+50_000,leaving=issued+6300;
 const g:LiveGuest={slot:1,enteredAt:at,expiresAt:leaving,code:'001',style:62,facilityIntent:{action:'yoga',issuedAt:issued,expiresAt:issued+30000}};
 w.prepareFacilities([g],home,leaving-1);
 const actual=w.pose(1,at,leaving-1,home,false)!;assert.equal(actual.facility,'yoga');
 w.prepareFacilities([g],home,leaving);
 const depart=w.pose(1,at,leaving,home,false,leaving)!;
 assert.ok(Math.hypot(actual.point[0]-depart.point[0],actual.point[1]-depart.point[1])<2);
 assert.equal(depart.exploring,false);
 assert.ok(petalFloorSegmentClear(depart.point,depart.point,home.floor));
 for(let t=0;t<15000;t+=125){const p=w.pose(1,at,leaving+t,home,false,leaving)!;assert.ok(petalFloorSegmentClear(p.point,p.point,home.floor));}
});
test('paced thirty normal arrivals never cross occupied stationary meeting feet, nor each other in the actual doorway',()=>{
 const w=new GuestWalk();
 const guests=Array.from({length:30},(_,i)=>({slot:i+1,enteredAt:at+i*550}));
 for(let t=at;t<at+30_000;t+=125){
  const poses=guests.flatMap(g=>{const p=w.pose(g.slot,g.enteredAt,t,home,false);return p?[p]:[];});
  for(let i=0;i<poses.length;i++)for(let j=i+1;j<poses.length;j++){
   const a=poses[i].point,b=poses[j].point;
   assert.ok(Math.abs(a[0]-b[0])>=22||Math.abs(a[1]-b[1])>=22,'visitor bodies must have real floor clearance');
  }
 }
});
test('paced expiry cohort uses the shared egress lane without crossing stationary or exiting visitor bodies',()=>{
 const w=new GuestWalk(),guests=Array.from({length:30},(_,i)=>({slot:i+1,enteredAt:at+i*550,leaving:at+i*550+90000}));
 for(let t=at+90000;t<at+125000;t+=125){
  const poses=guests.flatMap(g=>{const p=w.pose(g.slot,g.enteredAt,t,home,false,t>=g.leaving?g.leaving:undefined);return p?[p]:[];});
  for(let i=0;i<poses.length;i++)for(let j=i+1;j<poses.length;j++){
   const a=poses[i].point,b=poses[j].point;
   assert.ok(Math.abs(a[0]-b[0])>=22||Math.abs(a[1]-b[1])>=22,'separated walkers and occupants');
  }
 }
});
test('new arrivals wait off-map during scheduled exits rather than meeting opposite-direction traffic in a narrow aisle',()=>{
 const r=new GuestRoster();r.open(base,30);
 for(let i=0;i<15;i++){const t=at+i*550;offer(r,i,'enter',t);r.read(t);}
 const startExit=at+90_000;
 for(let i=0;i<15;i++){const t=startExit+i*550;offer(r,100+i,'enter',t);assert.equal(r.read(t)?.some(g=>g.ordinal!>15),false);}
 const last=at+14*550+90_000+15_000;
 assert.equal(r.read(last-1)?.some(g=>g.ordinal!>15),false);
 assert.equal(r.read(last)?.length,1);
 assert.equal(r.read(last)?.[0].ordinal,16);
 assert.equal(r.read(last+550)?.length,2);
});

test('still-live empty bridge polls advance expiry and remove the departed guest without another enter event; stop clears immediately',async()=>{
 let now=base,items:unknown[]=[];
 const ch=new LocalReactionChannel(async()=>new Response(JSON.stringify({ok:true,updatedAt:new Date(now).toISOString(),roomStatus:'live',reason:null,items}),{headers:{'content-type':'application/json'}}),()=>now);
 const tick=async()=>{assert.ok(ch.lease('owner',true));ch.read();await new Promise<void>(resolve=>setImmediate(resolve));return ch.guestView().liveGuests;};
 try{
  ch.configure({localRoomReactionsEnabled:true,localRoomReactionsUrl:'http://127.0.0.1:'+GUEST_PORT+'/danmu'});
  assert.ok(ch.arm('owner',true));await tick();assert.ok(ch.setGuests('owner',true));
  now+=2100;items=[{source:'webcast_mate_ax',eventId:'ax-enter-00001',type:'enter',seq:1,tsMs:now,aliasHash:key(1)}];
  const first=await tick();assert.equal(first?.length,1);const deadline=first![0].expiresAt;
  items=[];
  while(now<deadline+15000){now=Math.min(now+2100,deadline+15000);const scene=await tick();
   if(now<deadline+15000)assert.equal(scene?.length,1,'retirement animation remains until its own deadline');
   else assert.equal(scene,undefined);
  }
  now+=2100;items=[{source:'webcast_mate_ax',eventId:'ax-enter-00002',type:'enter',seq:2,tsMs:now,aliasHash:key(2)}];assert.equal((await tick())?.length,1);
  ch.pause('owner');assert.equal(ch.guestView().liveGuests,undefined);
 }finally{ch.dispose();}
});
