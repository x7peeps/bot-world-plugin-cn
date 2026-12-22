import { assert,test } from 'orca/testing';
import {getThemeConfig} from '../shared/assets-catalog.ts';
import {StageLayout,MotionDirector} from '../shared/motion.ts';
import {OwnerAvatarController} from '../shared/owner-avatar.ts';
import {requestOfficeSeat,officeSeatChoices,takeOfficeHint,officeFacilityChoices,requestOfficeFacility} from '../shared/office-access.ts';
import {OFFICE_ACTIVITIES} from '../shared/i18n-office-activities.ts';
import {deskPreferencesAfterDrop} from '../shared/petal-seats.ts';
import {buildDeskDisplays} from '../shared/desk-display.ts';
import {petalMonitorStates} from '../shared/studio-screens.ts';
import {decodeBotWorldContent,encodeBotWorldContent} from '../editor/doc-sync.ts';
import {createEmptySnapshot,DEFAULT_BOTWORLD_DOCUMENT,type BotState} from './types.ts';
const theme=getThemeConfig('startup_office');
function fixture(){
 const s=createEmptySnapshot();
 for(const id of ['a','b']){s.botOrder.push(id);s.bots[id]={id,name:id,status:{kind:'Working',tool:'read_file'}} as BotState;}
 return s;
}
test('keyboard choices distinguish current, original, occupied, and overflow with stale guards',()=>{
 const theme=getThemeConfig('startup_office'), s=fixture();
 const desks=StageLayout.fromSnapshot(s,theme,{a:{x:423,y:658}}).botDesks;
 const seats=officeSeatChoices(theme,desks,'a');
 assert.equal(seats.length,20);
 assert.deepEqual(seats.slice(0,3).map(p=>[p.home,p.state]),[[true,'available'],[false,'occupied'],[false,'available']]);
 assert.equal(seats[18].state,'current');
 assert.equal(seats[18].overflow,true);
 assert.equal(requestOfficeSeat(theme,desks,'a',1,true),null);
 assert.equal(requestOfficeSeat(theme,desks,'a',0,false),null);
 assert.equal(requestOfficeSeat(theme,desks,'a',18,true),null);
 assert.equal(requestOfficeSeat(theme,desks,'unknown',0,true),null);
 assert.equal(requestOfficeSeat(theme,desks,'a',0,true)?.clearOverride,true);
 assert.equal(requestOfficeSeat(theme,desks,'a',16,true)?.clearOverride,false);
 assert.equal(officeSeatChoices(getThemeConfig('cozy_cafe'),desks,'a').length,0);
});
test('the first map hint is consumed once even when persistent storage fails',()=>{
 const saved=new Map<string,string>(), io={getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>{saved.set(k,v)}};
 const a={seen:false}, otherFrame={seen:false}, off={seen:false};
 assert.equal(takeOfficeHint(a,io,false),false);
 assert.equal(takeOfficeHint(a,io,true),true);
 assert.equal(takeOfficeHint(a,io,true),false);
 assert.equal(takeOfficeHint(otherFrame,io,true),false);
 assert.equal(takeOfficeHint(off,{getItem(){throw Error()},setItem(){throw Error()}},true),true);
 assert.equal(takeOfficeHint(off,undefined,true),false);
});
test('keyboard facilities respect an occupied station and never change active bot work',()=>{
 const s=fixture(), owner=new OwnerAvatarController(), motion=new MotionDirector();
 owner.configurePetalFloor(theme.designSize);owner.setRoaming(true,[.6,.18]);
 const g=theme.officeInteractions!;
 assert.deepEqual(officeFacilityChoices(undefined,'tea').map(f=>f.state),['occupied','available','available','available','available','available','available','available']);
 assert.equal(requestOfficeFacility(owner,motion,s,g,'cycle'),'started');
 assert.equal(requestOfficeFacility(owner,motion,s,g,'cycle'),'current');
 assert.equal(owner.facility,'cycle');
 owner.cancelFacility();
 assert.equal(owner.facility,undefined);
 assert.equal(owner.roaming,true);
 assert.equal(s.bots.a.status.kind,'Working');
});

test('the picker allows an away exchange, rejects stale, occupied and meeting requests in every locale',()=>{
  const s=fixture(),desks=StageLayout.fromSnapshot(s,theme).botDesks;
  const visits=[{botId:'a',kind:'tea',phase:'action',time:2,progress:.2,position:theme.officeInteractions!.spots.tea.foot,heading:'Left'}] as const;
  assert.equal(officeSeatChoices(theme,desks,'b',visits)[0].state,'exchange');
  assert.equal(officeSeatChoices(theme,desks,'b',[{...visits[0],kind:'nap'}])[0].state,'occupied');
  assert.equal(requestOfficeSeat(theme,desks,'b',0,false,visits),null);
  assert.equal(requestOfficeSeat(theme,desks,'b',0,true,visits,['b']),null);
  assert.equal(requestOfficeSeat(theme,desks,'b',0,true,visits,['a']),null);
  assert.equal(requestOfficeSeat(theme,desks,'b',0,true,[]),null);
  for (const locale of ['en','zh-CN','ko'] as const) {
    const t=OFFICE_ACTIVITIES[locale].access;
    assert.ok(t.exchange && t.swap && String(t.exchange)!==String(t.occupied));
  }
});

test('saving one exchange keeps both desktop owners, keepsakes and monitors through a document reload',()=>{
  const s=fixture();
  s.runtime.connected=true;
  const before=StageLayout.fromSnapshot(s,theme);
  const placement=requestOfficeSeat(theme,before.botDesks,'b',0,true,[
    {botId:'a',kind:'tea',phase:'action',time:2,progress:.2,position:theme.officeInteractions!.spots.tea.foot,heading:'Left'},
  ])!;
  assert.equal(placement.swap?.id,'a');
  const prefs=deskPreferencesAfterDrop({},'b',placement.at,placement.clearOverride,placement.swap);
  const saved=encodeBotWorldContent({...DEFAULT_BOTWORLD_DOCUMENT,customDeskPositions:prefs});
  const after=StageLayout.fromSnapshot(s,theme,decodeBotWorldContent(saved).customDeskPositions);
  const keeps={a:'duck',b:'camera'} as const;
  const oldItems=buildDeskDisplays(theme,before,keeps,undefined);
  const newItems=buildDeskDisplays(theme,after,keeps,undefined);
  for (const [id,other] of [['a','b'],['b','a']] as const) {
    const item=newItems.get(id)!.items[0];
    const dest=oldItems.get(other)!.items[0];
    assert.equal(item.id,keeps[id]);
    assert.deepEqual([item.x,item.y],[dest.x,dest.y]);
  }
  assert.deepEqual(petalMonitorStates(after,s,0,true,[],new Set(['a'])).slice(0,2).map(m=>[m.seat,m.state]),
    [['b','working'],['a','locked']]);
  assert.deepEqual(petalMonitorStates(after,s,0,true).slice(0,2).map(m=>[m.seat,m.state]),
    [['b','working'],['a','working']]);
});
