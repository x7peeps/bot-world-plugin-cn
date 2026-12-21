import {assert,test} from 'orca/testing';
import {createStudioCrewFrame,studioCrewEffects} from '../shared/studio-assistant-gestures.ts';
import type {StudioAssistantActor} from '../shared/studio-assistants.ts';
test('the frame gate and painter share one ordered crew-effect snapshot with current ages',()=>{
 const actors=Array.from({length:40},(_,i)=>({id:'h'+i,parentBotId:'b'+i%20,phase:i===0?'leaving':i===1?'working':'waiting',activity:'done',facing:'Right',age:3+i*.27,phaseAge:.7})) as StudioAssistantActor[];
 const f=createStudioCrewFrame(actors,'zh-CN',false), effects=f.effects;
 assert.equal(f.actors,actors);
 assert.equal(f.effects,effects);
 assert.ok(effects.length>0);
 assert.deepEqual(effects,studioCrewEffects(actors,'zh-CN',false));
 assert.equal(createStudioCrewFrame(actors,'zh-CN',true).effects.length,0);
 const later=actors.map(a=>({...a,age:(a.age??0)+.37,phaseAge:2}));
 assert.notEqual(createStudioCrewFrame(later,'zh-CN',false).effects,effects);
});
