import {OFFICE_REGION_COPY} from '../shared/i18n-office-regions.ts';
import {OWNER_VIRTUAL_ACTION_PHRASES,OWNER_DESK_ACTION_ALIASES,OWNER_COMMAND_ALIASES,OWNER_PREFIX_COPY,OWNER_STATE_QUESTION_PREFIX,OWNER_STATE_QUESTIONS,OWNER_STATE_COPY} from '../shared/i18n-owner-virtual-action.ts';
import {GUEST_ACTION_PHRASES,GUEST_ROLE_ACTION_PHRASES,GUEST_WANDER_ALIASES} from '../shared/i18n-guest-actions.ts';
import {THANKS_GENERIC_COPY} from '../shared/i18n-room-thanks.ts';
import {LIVE_CONTENT_COPY} from '../shared/i18n-live-content.ts';
import {prefix,OWNER_VISIT_LABEL,stacked,GUEST_LEVEL_COPY} from '../shared/i18n-guest-scene.ts';
import {PUBLIC_WORK_COPY} from '../shared/i18n-public-work.ts';
import {SHOWCASE_CONTROL_COPY} from '../shared/i18n-showcase-control.ts';
import {LIVE_INTERACTION_COPY} from '../shared/i18n-live-interaction.ts';
import {LAYOUT_COPY} from '../shared/i18n-office-layout.ts';
import {RHYTHM_COPY} from '../shared/i18n-rhythm-practice.ts';
import {PHOTO_EXHIBIT_COPY,PHOTO_PLACEMENT_COPY,PHOTO_LOCAL_CARD,PHOTO_MEDIA_COPY,PHOTO_STUDIO_COPY,PHOTO_ALBUM_COPY} from '../shared/i18n-photo-scene.ts';
import {PUBLIC_BOT_ROLE_COPY} from '../shared/i18n-public-bot-roles.ts';
import {OWNER_VOICE_COPY,AUTO_OWNER_VOICE_COPY} from '../shared/i18n-owner-voice.ts';
import {ADVISOR_ROOM_COPY,ADVISOR_REMINDERS,LOCAL_REACTION_LINES,OWNER_GESTURE_COPY,LOCAL_REACTION_ARM_COPY,LOCAL_REACTION_MENU_COPY,PREVIEW_LOCAL_ANSWER,LOCAL_ANSWER_REVIEW_COPY,AUTO_ROOM_COPY,PUBLIC_FIXED_COPY,LIVE_HELPER_COPY,LIVE_FEEDBACK_COPY,QUICK_VOICE_COPY,OFFICE_QUESTION_ALIASES,OFFICE_QUESTION_COPY} from '../shared/i18n-local-reactions.ts';
import {BROADCAST_REPORT_COPY} from '../shared/i18n-broadcast-report.ts';
import {TOOLBAR_HINT_STATE} from '../shared/i18n-toolbar-hint.ts';
import {DELIVERY_PREVIEW_COPY} from '../shared/i18n-delivery-preview.ts';
import {MOVIE_BILLBOARDS_COPY,MOVIE_PLACEMENT_COPY} from '../shared/i18n-movie-billboards.ts';
import {VERSION_BOARD_COPY} from '../shared/i18n-version-board.ts';
import {TOKEN_BOARD_COPY} from '../shared/i18n-token-board.ts';
import {COMPANION_CREDENTIALS_COPY} from '../shared/i18n-companion-credentials.ts';
import {OWNER_SOFA_COPY} from '../shared/i18n-owner-sofa.ts';
import {CAPTURE_RESOLUTION_COPY,LIVE_CAPTURE_MENU_COPY,PRIVATE_BOT_CONVERSATION_COPY} from '../shared/i18n-live-capture-menu.ts';
import {CAPTURE_NOTICE,OFFICE_RECOVERY_COPY} from '../shared/i18n-office-recovery.ts';
import {QQ_MUSIC_COPY} from '../shared/i18n-qq-music.ts';
import {CAPTURE_VISUAL_COPY} from '../shared/i18n-capture-visual.ts';
import {COMPANION_MANUAL_COPY} from '../shared/i18n-companion-manual.ts';
import {COMPANION_DETAILS_COPY,COMPANION_PREVIEW_COPY,CAPTURE_CONTROL_COPY,LIVE_COPY,LIVE_CONFIG_COPY,LIVE_REVIEW_COPY,LIVE_REPLY_COPY,REPLY_LINES} from '../shared/i18n-live-office.ts';
import { DELIVERABLES_STRINGS } from '../shared/i18n-deliverables.ts';
import { CHRISTMAS_DELIVERY_COPY, HOLIDAY_STRINGS } from '../shared/i18n-holiday.ts';
import fs from 'node:fs';
import path from 'node:path';
import { assert, test } from 'orca/testing';
import { ALL_UI_LOCALES, foreignScripts } from './language-scripts.ts';
import { BOT_STATUS_STRINGS } from './i18n-bot-status.ts';
import { KEEPSAKE_STRINGS } from '../shared/i18n-desk.ts';
import { OFFICE_CANVAS } from '../shared/i18n-office-canvas.ts';
import { OFFICE_MENU_STRINGS } from '../shared/i18n-office-menu.ts';
import { OFFICE_ACTIVITIES } from '../shared/i18n-office-activities.ts';
import { OFFICE_DETAIL_STRINGS } from '../shared/i18n-office-detail.ts';
import type { UiLocale } from './types.ts';

const root = decodeURIComponent(new URL('../',import.meta.url).pathname);
const tables: Record<string,Record<UiLocale,unknown>> = {
  OFFICE_REGION_COPY, OWNER_VIRTUAL_ACTION_PHRASES, OWNER_DESK_ACTION_ALIASES, OWNER_COMMAND_ALIASES, OWNER_PREFIX_COPY, OWNER_STATE_QUESTION_PREFIX, OWNER_STATE_QUESTIONS, OWNER_STATE_COPY, GUEST_ACTION_PHRASES, GUEST_ROLE_ACTION_PHRASES, GUEST_WANDER_ALIASES, THANKS_GENERIC_COPY, LIVE_CONTENT_COPY, GUEST_LEVEL_COPY, prefix, OWNER_VISIT_LABEL, stacked, PUBLIC_WORK_COPY, SHOWCASE_CONTROL_COPY, LIVE_INTERACTION_COPY, LAYOUT_COPY, PHOTO_EXHIBIT_COPY, PHOTO_PLACEMENT_COPY, PHOTO_LOCAL_CARD, PHOTO_MEDIA_COPY, PHOTO_STUDIO_COPY, PHOTO_ALBUM_COPY, RHYTHM_COPY, CAPTURE_NOTICE, CAPTURE_RESOLUTION_COPY, PUBLIC_BOT_ROLE_COPY, BROADCAST_REPORT_COPY, TOOLBAR_HINT_STATE, DELIVERY_PREVIEW_COPY, MOVIE_BILLBOARDS_COPY, MOVIE_PLACEMENT_COPY, VERSION_BOARD_COPY, ADVISOR_ROOM_COPY, ADVISOR_REMINDERS, OWNER_VOICE_COPY, AUTO_OWNER_VOICE_COPY, AUTO_ROOM_COPY, PUBLIC_FIXED_COPY, LIVE_HELPER_COPY, LIVE_FEEDBACK_COPY, QUICK_VOICE_COPY, OFFICE_QUESTION_ALIASES, OFFICE_QUESTION_COPY, LOCAL_REACTION_LINES, OWNER_GESTURE_COPY, LOCAL_REACTION_ARM_COPY, LOCAL_REACTION_MENU_COPY, PREVIEW_LOCAL_ANSWER, LOCAL_ANSWER_REVIEW_COPY, TOKEN_BOARD_COPY, COMPANION_CREDENTIALS_COPY, OWNER_SOFA_COPY, LIVE_CAPTURE_MENU_COPY, PRIVATE_BOT_CONVERSATION_COPY, OFFICE_RECOVERY_COPY, QQ_MUSIC_COPY, CAPTURE_VISUAL_COPY, COMPANION_MANUAL_COPY, COMPANION_DETAILS_COPY, COMPANION_PREVIEW_COPY, CAPTURE_CONTROL_COPY, LIVE_COPY, LIVE_CONFIG_COPY, LIVE_REVIEW_COPY, LIVE_REPLY_COPY, REPLY_LINES, DELIVERABLES_STRINGS, HOLIDAY_STRINGS, CHRISTMAS_DELIVERY_COPY, BOT_STATUS_STRINGS, KEEPSAKE_STRINGS, OFFICE_CANVAS, OFFICE_MENU_STRINGS, OFFICE_ACTIVITIES, OFFICE_DETAIL_STRINGS,
};

// Compare leaf paths, including array indices. A missing answer or a missing
// activity must fail even if all three dictionaries still have the same size.
function flatten(node:unknown, prefix:string, out = new Map<string,string>()) {
  if (typeof node==='string') {
    out.set(prefix,node);
  } else {
    if (!node || typeof node!=='object' || Object.keys(node).length===0) throw Error('Invalid translation: '+prefix);
    for (const [key,value] of Object.entries(node)) flatten(value,prefix+'.'+key,out);
  }
  return out;
}

test('all office resource keys, dialog turns, and list items ship together in three languages',()=>{
  for (const [name,table] of Object.entries(tables)) {
    assert.deepEqual(Object.keys(table).sort(),[...ALL_UI_LOCALES].sort(),name);
    const english=flatten(table.en,name);
    for (const lang of ALL_UI_LOCALES) {
      const messages=flatten(table[lang],name);
      assert.deepEqual([...messages.keys()].sort(),[...english.keys()].sort(),name+' '+lang);
      for (const [key,value] of messages) {
        const where=lang+' '+key;
        assert.ok(value.trim() && !/^(?:TODO|FIXME|TBD|placeholder|undefined|null|\?+|…|\.{3})$/i.test(value.trim()),where);
        assert.deepEqual(foreignScripts(lang,value),[],where);
        if(lang!=='zh-CN')assert.ok(!/\p{Script=Han}/u.test(value),where);
        if(lang!=='en' && /[A-Za-z]{2}/.test(value) && value!=='MCP') {
          assert.notEqual(value,english.get(key),where+' still uses the English fallback');
        }
        const variables=(s:string)=>s.match(/\{[\w.]+\}/g)?.sort()??[];
        assert.deepEqual(variables(value),variables(english.get(key)!),where);
      }
    }
  }
});

test('new office translation modules must register their language tables in the parity suite',()=>{
  for(const dir of ['shared','src']){
    const folder=path.join(root,dir);
    for(const file of fs.readdirSync(folder,{withFileTypes:true})) {
      if(!file.isFile() || !/^i18n-.*\.ts$/.test(file.name) || file.name.endsWith('.test.ts'))continue;
      const source=fs.readFileSync(path.join(folder,file.name),'utf8');
      const names=[...source.matchAll(/export const (\w+)\b/g)].map(m=>m[1]);
      assert.ok(names.length>0,file.name);
      for (const name of names)assert.ok(Object.hasOwn(tables,name),file.name+' '+name);
    }
  }
});

// Pre-1.3 translators already covered by language-consistency.test.ts. Record
// the maximum number of localized lines, not a wildcard exemption for new UI.
const legacy: Record<string,number> = {
  'src/git-history.ts':7, 'src/events.ts':55, 'src/worker.ts':26,
  'shared/demo-office.ts':114, 'shared/git-theater.ts':31, 'shared/office-report.ts':7,
  'src/bot-deliverables.ts':1, // fixed delivery-folder names, never UI text
  'shared/assets-catalog.ts':17, // language-specific role matching, never a UI label
};
test('new runtime files keep translated text in tested resources, including accessibility labels',()=>{
  const check=(dir:string)=>{
    for(const file of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
      const name=dir+'/'+file.name;
      if(file.isDirectory()){check(name);continue;}
      if(!file.isFile() || !/\.(?:ts|tsx|html)$/.test(name) || /\.test\.tsx?$/.test(name) ||
         file.name==='i18n.ts' || file.name.startsWith('i18n-'))continue;
      const lines=fs.readFileSync(path.join(root,name),'utf8').split(/\r?\n/);
      const localized=lines.filter(line=>!/^\s*(?:\/\/|\*|\/\*)/.test(line) &&
        /(['"`])(?:(?!\1).)*?[\p{Script=Han}\p{Script=Hangul}](?:(?!\1).)*?\1/u.test(line));
      assert.ok(localized.length<=(legacy[name]??0), name+': move UI literals to a registered i18n resource: '+localized.at(-1));
    }
  };
  for(const dir of ['shared','src','panel','editor','live-scene'])check(dir);
});

test('monitor art stays text-free and issue badges follow the current language',async()=>{
  const {statusBadgeStyle}=await import('../shared/stage-renderer.ts');
  const {tStrings}=await import('../shared/i18n.ts');
  const screens=fs.readFileSync(path.join(root,'shared/studio-screens.ts'),'utf8');
  assert.ok(!/\.(?:fillText|strokeText)\s*\(/.test(screens),'use only preset graphics for alerts and locks');
  for(const language of [...ALL_UI_LOCALES,'en'] as const){
    const copy=tStrings(language);
    assert.equal(statusBadgeStyle({kind:'Error',message:'secret'},false,language).text,copy.badgeError);
    assert.equal(statusBadgeStyle({kind:'NeedsOwner',count:1,optionsCount:3,prompt:'secret'},false,language).text,copy.badgeNeedsYou(3));
    assert.equal(statusBadgeStyle({kind:'Idle'},false,language).text,copy.badgeIdle);
  }
});
