import {assert,test} from 'orca/testing';
import {guestLines,guestName,guestLabelFontSize,guestSpeechPosition,guestSpeechTail,namePosition,paintGuestLabels,paintGuests} from '../shared/guest-paint.ts';
import {speechTail} from '../shared/speech-layout.ts';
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
    rect:noop,roundRect:noop,moveTo:noop,lineTo:noop,closePath:noop,stroke:noop,arc:noop,fill:noop,globalAlpha:1,fillStyle:'',
    fillRect(){colors.push(this.fillStyle);},strokeText:noop,fillText(s:string){text.push(s);},
    measureText:(s:string)=>({width:Array.from(s).length*8})};
  return {ctx:c as unknown as CanvasRenderingContext2D,text,colors};
}

test('guest tags preserve a validated grapheme sequence, otherwise use a localized room ordinal, not a legacy hash',()=>{
  const nickname='虾米👨‍👩‍👦';
  assert.equal(guestName({...guest,nickname},'zh-CN'),nickname);
  assert.equal(guestName(guest,'zh-CN'),'访客 1');
  assert.equal(guestName(guest,'en'),'Guest 1');
  assert.equal(guestName(guest,'ko'),'손님 1');
  assert.equal(guestName({...guest,code:'not-public'},'en'),'Guest 1');
  assert.equal(guestName({...guest,ordinal:42},'en'),'Guest 42');
  assert.equal(guestLabelFontSize(1),13);assert.ok(guestLabelFontSize(.3)>=13);
  assert.equal(guestLabelFontSize(3),17);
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


test('a temporary current-event caption paints its full text and distinguishes itself from an observed person',()=>{
 const {ctx,text}=fixture(),walk=new GuestWalk();
 const input:LiveGuest={...guest,expiresAt:14500,speechOnly:true,nickname:'事件来客',speech:'办公室真好看！😊',speechAt:10000};
 const [sprite]=paintGuests(ctx,walk,[input],plan,vt,1376,768,10100,false);assert.ok(sprite);assert.equal(sprite.pose.moving,false);assert.equal(sprite.lift,0);
 paintGuestLabels(ctx,[{...sprite,x:500,y:400}],1,[0,0,1376,768],[],[],'zh-CN',false);
 assert.ok(text.includes('办公室真好看！😊'));assert.ok(text.includes('事件来客 · 弹幕'));
 assert.equal(guestName(input,'en'),'事件来客 · Chat');assert.equal(guestName(input,'ko'),'事件来客 · 채팅');
});

test('a current guest caption beside the tree shifts nearby rather than disappearing or covering a different actor',()=>{
  const {ctx,text}=fixture(),walk=new GuestWalk();
  const input:LiveGuest={...guest,expiresAt:14500,speechOnly:true,nickname:'事件来客',speech:'真实公开验收😊',speechAt:10000};
  const [sprite]=paintGuests(ctx,walk,[input],plan,vt,1376,768,10100,true);
  const at={...sprite,x:500,y:400};
  // Tree edge obstructs each of the centered above-head slots, while
  // immediate space to the guest's left and the connecting tail is clear.
  paintGuestLabels(ctx,[at],1,[0,0,1376,768],[[510,310,110,62]],[],'zh-CN',true);
  assert.ok(text.includes('真实公开验收😊'));
  assert.ok(text.includes('事件来客 · 弹幕'));
});

test('adjacent speech slots stay attached to their own visible head and never cross protected bodies',()=>{
  const body:[number,number,number,number]=[88,100,24,38],view:[number,number,number,number]=[0,0,240,210];
  const tree:[number,number,number,number]=[110,38,90,56];
  const near=guestSpeechPosition(body,74,24,view,[tree,body]);
  assert.ok(near);assert.ok(near![0]+near![2]<tree[0]);
  const tail=speechTail(body,near!);
  assert.equal(tail[2],100);assert.equal(tail[3],100);
  assert.ok(Math.abs(tail[0]-tail[2])<=46&&tail[3]-tail[1]<=32);
  assert.equal(guestSpeechPosition(body,74,24,view,[[0,0,240,99],body]),null);
  assert.equal(guestSpeechPosition(body,74,24,[115,0,125,210],[]),null);
});

test('actual two-person moved-tree geometry on a reduced-motion 390px capture has a safe side slot for the named speaker',()=>{
 const body:[number,number,number,number]=[1422.4186,870.9209,24,36.0558];
 const tree:[number,number,number,number]=[1412.093,706.0465,146.5116,159.0698];
 const neighbor:[number,number,number,number]=[1355.5535,810.9209,26.5674,36.0558];
 const own:[number,number,number,number]=[1421.1349,870.9209,26.5674,36.0558];
 const view:[number,number,number,number]=[0,4.1860,1920,1071.6279];
 const area=guestSpeechPosition(body,123,26,view,[tree,neighbor,own]);
 assert.ok(area,'speaker remains readable in the actual adjacent two-guest geometry');
 const tail=guestSpeechTail(body,area!);
 assert.equal(tail.edge,'right');
 assert.equal(tail.hx,body[0]+body[2]/2);assert.equal(tail.hy,body[1]-1);
 assert.ok(area![0]+area![2]<tree[0]&&area![1]>neighbor[1]+neighbor[3]);
 assert.ok(Math.abs(tail.hx-tail.tx)<=46&&Math.abs(tail.hy-tail.ty)<=32);
 assert.equal(guestSpeechPosition(body,123,26,view,[[0,0,1920,1080],own]),null);
});

test('compact caption lines preserve each entire original grapheme rather than shortening the speaker',()=>{
 const source='大家一起看办公室👨‍👩‍👦✨今天真开心';
 const lines=guestLines(source,8);
 assert.equal(lines.join(''),source);
 assert.ok(lines.some(l=>l.includes('👨‍👩‍👦')));
 assert.ok(lines.length<=3);
 assert.deepEqual(guestLines('字'.repeat(50),8),[]);
});
