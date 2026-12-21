import { assert,test } from 'orca/testing';
import { DESK_KEEPSAKE_IDS,awardDeskKeepsakes,sanitizeDeskKeepsakes,type DeskKeepsake } from './desk-keepsakes.ts';
import { deskExhibit,buildDeskDisplays,deskOrnamentInk,deskSelection,RPG_DESK_ORNAMENT } from '../shared/desk-display.ts';
import { computeBotRpgProfile,createEmptyBotRpgStore,equipDeskPropInStore,sanitizeBotRpgStore } from '../shared/bot-rpg.ts';
import { getThemeConfig } from '../shared/assets-catalog.ts';
import { StageLayout } from '../shared/motion.ts';
import { DeskMoveDirector } from '../shared/desk-moves.ts';
import { createEmptySnapshot,type BotRpgProfile,type BotState,type DeskPropId,type WorldSnapshot } from './types.ts';

const startup=getThemeConfig('startup_office');
const hit=(a:readonly number[],b:readonly number[])=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function crew(n:number):WorldSnapshot {
 const s=createEmptySnapshot();s.runtime.connected=true;
 for(let i=0;i<n;i++){
   const id='desk-'+i;s.botOrder.push(id);
   s.bots[id]={id,name:id,agent:'claude',paused:false,specialty:'开发布局',status:{kind:'Idle'},currentTool:null,
     currentTaskTitle:null,lastActivityAt:0,homeChatId:null,needsYouCount:0,activeWorkerCount:0} as BotState;
 }
 return s;
}

test('all original RPG ids have a single ornament; overlapping identities never draw twice',()=>{
 assert.deepEqual(Object.keys(RPG_DESK_ORNAMENT),['rubber_duck','mini_plant','mech_keyboard','dual_monitor','cat_plush','gold_trophy']);
 for(const [legacy,role] of [['rubber_duck','duck'],['mini_plant','sprout'],['mech_keyboard','keyboard']] as const){
   assert.deepEqual(deskSelection(role,legacy),{role:undefined,rpg:role});
 }
 assert.deepEqual(deskSelection('camera','none'),{role:'camera',rpg:undefined});
 assert.deepEqual(deskSelection('camera','dual_monitor'),{role:'camera',rpg:'side_monitor'});
});

test('real legacy RPG XP/equip and role ledger survive a JSON reload without writes or migration',()=>{
 const snap=crew(1),id=snap.botOrder[0];
 const old=createEmptyBotRpgStore(1);
 old.profiles[id]={xp:320,completions:7,delegations:3,headpats:5,highFives:2,coffees:1,equippedProp:'mech_keyboard'};
 const savedRole=awardDeskKeepsakes({},snap.bots);
 const cleanRole=sanitizeDeskKeepsakes(JSON.parse(JSON.stringify(savedRole)));
 const rpg=sanitizeBotRpgStore(JSON.parse(JSON.stringify(old)));
 assert.equal(computeBotRpgProfile(id,rpg.profiles[id]).equippedProp,'mech_keyboard');
 assert.equal(equipDeskPropInStore(rpg,id,'gold_trophy',9).ok,false);
 const profile=equipDeskPropInStore(rpg,id,'cat_plush',19).profile;
 assert.equal(profile.equippedProp,'cat_plush');
 const before=JSON.stringify([cleanRole,rpg]);
 const placements=buildDeskDisplays(startup,StageLayout.fromSnapshot(snap,startup),cleanRole,{[id]:profile});
 assert.ok(placements.get(id)?.items.some(o=>o.id==='cat_plush'));
 assert.equal(JSON.stringify([cleanRole,rpg]),before);
 assert.equal(cleanRole[id],savedRole[id]);
 assert.equal(rpg.profiles[id].xp,320);
});

test('all 20 Petal desktops support two independent ornaments without covering monitors, names or ink',()=>{
 const snap=crew(20);
 const roles=Object.fromEntries(snap.botOrder.map((id,i)=>[id,DESK_KEEPSAKE_IDS[i%14]]));
 const levels=Object.fromEntries(snap.botOrder.map(id=>[id,computeBotRpgProfile(id,{xp:500,equippedProp:'gold_trophy'})]));
 const layout=StageLayout.fromSnapshot(snap,startup);
 const plan=buildDeskDisplays(startup,layout,roles,levels);
 assert.equal(plan.size,20);
 for(const [id,display] of plan){
   assert.ok(!display.shelf,id);assert.equal(display.items.length,2,id+JSON.stringify(display));
   for(const o of display.items){
     const ink=deskOrnamentInk(o);
     assert.ok(!startup.officeInteractions!.screens.some(s=>hit(s,ink)),id);
     assert.ok([...layout.botDesks.values()].every(d=>!hit(ink,[d.x-23,d.y-55,46,63])&&!hit(ink,[d.x-23,d.y-13,46,14])),id);
   }
 }
});

test('on other desk shapes, free floor and unscripted overflow use a grounded support or an unobstructed tabletop',()=>{
 const snap=crew(26), roles=Object.fromEntries(snap.botOrder.map(id=>[id,'camera' as DeskKeepsake]));
 for(const kind of ['startup_office','cozy_cafe','corporate_office','cyber_ops'] as const) {
   const t=getThemeConfig(kind),l=StageLayout.fromSnapshot(snap,t,{ 'desk-0':{x:839,y:447} });
   const plan=buildDeskDisplays(t,l,roles,undefined);
   assert.ok(plan.size>=23,kind+' visibility '+plan.size);
   assert.ok(plan.get('desk-0')?.shelf,kind);
   assert.ok([...plan.entries()].some(([id,d])=>Number(id.slice(5))>=20&&Boolean(d.shelf)),kind);
 }
});

test('an XP-only decoration gets the same carry transition after a real change of desk position',()=>{
 const snap=crew(1),id=snap.botOrder[0],profile=computeBotRpgProfile(id,{xp:500,equippedProp:'gold_trophy'});
 const begin=StageLayout.fromSnapshot(snap,startup),end=StageLayout.fromSnapshot(snap,startup,{[id]:{x:840,y:449}});
 const move=new DeskMoveDirector();
 move.reconcile(begin.botDesks,{},buildDeskDisplays(startup,begin,undefined,{[id]:profile}),true);
 move.reconcile(end.botDesks,{[id]:{x:840,y:449}},buildDeskDisplays(startup,end,undefined,{[id]:profile}),true);
 move.step(.54);
 assert.ok(move.frame(id)?.carry===1);
 move.step(1.4);
 assert.equal(move.frame(id),null);
});

test('the exhibit distinguishes tabletop, shelf, shared identical item, and kept-offstage without altering equipment',()=>{
 const item=(id:import('../shared/desk-display.ts').DeskOrnament)=>({id,x:220,y:260,size:.73});
 assert.deepEqual(deskExhibit('camera','gold_trophy',{items:[item('gold_trophy')]}),
   {role:'stored',xp:'table',shared:false});
 assert.deepEqual(deskExhibit('duck','rubber_duck',{items:[item('duck')],shelf:{x:220,y:260,width:28}}),
   {role:'shelf',xp:'shelf',shared:true});
 assert.deepEqual(deskExhibit('duck','rubber_duck',undefined),
   {role:'stored',xp:'stored',shared:true});
 assert.deepEqual(deskExhibit('camera','none',null),{role:'unknown',xp:undefined,shared:false});
});
