import { assert, test } from 'orca/testing';
import { OFFICE_CANVAS } from '../shared/i18n-office-canvas.ts';
import { studioCrewEffects } from '../shared/studio-assistant-gestures.ts';
import type { StudioAssistantActor } from '../shared/studio-assistants.ts';
import { statusBadgeStyle } from '../shared/stage-renderer.ts';

test('canvas labels use matching language keys and translated tool badges without translating custom IDs',()=>{
  for (const locale of ['zh-CN','en','ko'] as const) {
    const copy=OFFICE_CANVAS[locale];
    assert.deepEqual(Object.keys(copy),Object.keys(OFFICE_CANVAS.en));
    assert.deepEqual(Object.keys(copy.tools),Object.keys(OFFICE_CANVAS.en.tools));
    for(const [tool,text] of Object.entries(copy.tools)){
      assert.equal(statusBadgeStyle({kind:'Working',tool},false,locale).text,'▶ '+text);
      assert.ok(text.trim());
      if(locale==='ko' && text!=='MCP')assert.ok(/\p{Script=Hangul}/u.test(text));
    }
    assert.equal(statusBadgeStyle({kind:'Working',tool:'__custom__'},false,locale).text,'▶ __custom__');
    if(locale!=='zh-CN')assert.ok(!/\p{Script=Han}/u.test(JSON.stringify(copy)));
  }
});

test('switching language changes crew chatter at the same animation instant',()=>{
  for(const phase of ['working','waiting'] as const){
    const actor={id:'assistant',parentBotId:'agent',phase,age:0} as StudioAssistantActor;
    const seen=new Set<string>();
    for(let tick=0;tick<1800 && seen.size<3;tick++){
      actor.age=tick/10;
      const en=studioCrewEffects([actor],'en',false)[0]?.chatter;
      if(!en || seen.has(en))continue;
      const slot=OFFICE_CANVAS.en[phase].findIndex(text=>text===en);
      assert.ok(slot>=0);
      for(const locale of ['zh-CN','ko','en'] as const){
        const line=studioCrewEffects([actor],locale,false)[0]?.chatter;
        assert.equal(line,OFFICE_CANVAS[locale][phase][slot]);
        assert.ok(line?.trim());
      }
      seen.add(en);
    }
    assert.equal(seen.size,3);
  }
});
