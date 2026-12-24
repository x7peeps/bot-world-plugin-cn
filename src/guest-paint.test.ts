import {assert,test} from 'orca/testing';
import {guestLines,guestName,namePosition,paintGuestLabels,paintGuests} from '../shared/guest-paint.ts';
import {GuestWalk} from '../shared/guest-walk.ts';
import {defaultOfficeLayout} from '../shared/office-layout.ts';
import {photoOfficeFloorPlan,PHOTO_LAYOUT_REGISTRY} from '../shared/office-floor-plan.ts';
import type {LiveGuest} from '../shared/live-guests.ts';

const plan=photoOfficeFloorPlan(defaultOfficeLayout(PHOTO_LAYOUT_REGISTRY))!;
const vt={originX:0,originY:0,scale:1,designW:1376,designH:768};
const guest:LiveGuest={slot:1,enteredAt:10000,expiresAt:370000,style:62,code:'a3f'};
function fixture(){
  const text:string[]=[],colors:string[]=[];
  const noop=()=>{};
  const c={save:noop,restore:noop,translate:noop,scale:noop,rotate:noop,beginPath:noop,clip:noop,
    rect:noop,roundRect:noop,moveTo:noop,lineTo:noop,stroke:noop,arc:noop,fill:noop,globalAlpha:1,fillStyle:'',
    fillRect(){colors.push(this.fillStyle);},strokeText:noop,fillText(s:string){text.push(s);},
    measureText:(s:string)=>({width:Array.from(s).length*8})};
  return {ctx:c as unknown as CanvasRenderingContext2D,text,colors};
}

test('guest tags preserve a validated grapheme sequence, otherwise use only a localized short code',()=>{
  const nickname='虾米👨‍👩‍👦';
  assert.equal(guestName({...guest,nickname},'zh-CN'),nickname);
  assert.equal(guestName(guest,'zh-CN'),'访客 #a3f');
  assert.equal(guestName(guest,'en'),'Guest #a3f');
  assert.equal(guestName(guest,'ko'),'손님 #a3f');
  assert.equal(guestName({...guest,code:'not-public'},'en'),'Guest #???');
});

test('crowded guest labels yield to speech, desk and screen bounds',()=>{
  assert.equal(namePosition(100,106,66,65,16,[0,0,200,200],[[0,0,200,200]]),null);
  assert.equal(namePosition(100,106,66,240,16,[0,0,200,200],[]),null);
  const area=namePosition(100,106,66,65,16,[0,0,200,200],[[0,106,200,44]]);
  assert.ok(area&&area[1]+area[3]<66);
});

test('guests wave, jump on likes, fade when leaving, and vanish after their departure',()=>{
  const {ctx,colors}=fixture(),walk=new GuestWalk();
  const sample=(now:number,reduced=false)=>paintGuests(ctx,walk,[{...guest,effect:'like',effectAt:10000}],plan,vt,1376,768,now,reduced);
  assert.equal(sample(9999).length,0);
  assert.ok(sample(10225)[0].lift>0);
  assert.ok(colors.includes('#ff5880'));
  assert.equal(sample(10225,true)[0].lift,0);
  assert.equal(sample(384250)[0].alpha,.5);
  assert.equal(sample(385000).length,0);
});

test('gift responses are paint only and empty chat never paints a message',()=>{
  const {ctx,text,colors}=fixture(),walk=new GuestWalk();
  const input=Object.freeze({...guest,nickname:'星河',effect:'gift' as const,effectAt:10100});
  const [sprite]=paintGuests(ctx,walk,[input],plan,vt,1376,768,10300,false);
  assert.ok(colors.includes('#f66b89'));
  paintGuestLabels(ctx,[{...sprite,x:500,y:400}],1,[0,0,1376,768],[],[[200,200,60,70]],'zh-CN',false);
  assert.ok(colors.includes('#ffd599'));
  assert.deepEqual(text,['星河']);
  paintGuests(ctx,walk,[{...guest,effect:'danmu',effectAt:10100}],plan,vt,1376,768,10300,false);
  assert.deepEqual(text,['星河']);
});

test('public captions wrap only at whole graphemes and remain bounded to three lines',()=>{
  const line='夜'.repeat(15)+'👨‍👩‍👧';
  assert.deepEqual(guestLines(line.repeat(3)),[line,line,line]);
  assert.equal(guestLines(line.repeat(3)+'x').join(''),line.repeat(3)+'x');
  assert.deepEqual(guestLines(line.repeat(3)+'xyz'),[]);
});

test('only six public captions can be painted, with strict expiry and no speech on blocked heads',()=>{
  const walk=new GuestWalk();
  function labels(now:number,blocked=false){
    const {ctx,text}=fixture();
    const [sprite]=paintGuests(ctx,walk,[{...guest,speech:'星光',speechAt:10100}],plan,vt,1376,768,now,true);
    const row=Array.from({length:7},(_,i)=>({...sprite,x:120+140*i,y:420}));
    paintGuestLabels(ctx,row,1,[0,0,1376,768],blocked?[[0,0,1376,768]]:[],[],'zh-CN',true);
    return text.filter(t=>t==='星光').length;
  }
  assert.equal(labels(10099),0);
  assert.equal(labels(10100),6);
  assert.equal(labels(14099),6);
  assert.equal(labels(14100),0);
  assert.equal(labels(11000,true),0);
});

test('verified local level and actual public badge stay distinct; genuine gift count appears as bounded paint only',()=>{
 const {ctx,text}=fixture(),walk=new GuestWalk();
 const input={...guest,nickname:'星河',localLevel:2,badgeLevel:12,effect:'gift' as const,effectAt:10100,effectCount:3,giftLabel:'小心心'};
 const [sprite]=paintGuests(ctx,walk,[input],plan,vt,1376,768,10300,false);
 assert.equal(sprite.bodyScale,.68);
 paintGuestLabels(ctx,[{...sprite,x:500,y:400}],1,[0,0,1376,768],[],[],'zh-CN',false);
 assert.ok(text.some(s=>s.includes('星河')&&s.includes('本场 Lv.2')&&s.includes('灯牌 Lv.12')));
 assert.ok(text.includes('小心心 ×3'));
});
