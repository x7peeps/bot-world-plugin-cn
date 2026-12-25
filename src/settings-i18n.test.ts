import fs from 'node:fs';
import { assert, describe, test } from 'orca/testing';
import { foreignScripts } from './language-scripts.ts';

// The Orca manifest schema only accepts static strings. Language names are
// autonyms. The panel, status bar and plugin name use the registered brand.
const manifest = JSON.parse(fs.readFileSync(decodeURIComponent(new URL('../orca-plugin.json', import.meta.url).pathname), 'utf8'));
type Setting = {
  key:string; title:string; description:string; enum?:string[]; enumLabels?:string[]; default?:unknown;
};
const settings:Setting[] = manifest.contributes.settings;
function trilingual(label:string) {
  const parts=label.split(' / ');
  assert.equal(parts.length,3,label);
  assert.match(parts[0],/\p{Script=Han}/u);
  assert.match(parts[1],/[a-z]/i);
  assert.match(parts[2],/\p{Script=Hangul}/u);
  (['zh-CN','en','ko'] as const).forEach((locale,index)=>{
    assert.deepEqual(foreignScripts(locale,parts[index]),[],label);
    assert.ok(!/\b(TODO|TBD|placeholder)\b/i.test(parts[index]),label);
  });
}

describe('static Orca surfaces carry Chinese, English and Korean together',()=>{
  test('every setting ships with three titles and descriptions',()=>{
    assert.deepEqual(settings.map(s=>s.key),['localRoomReactionsEnabled','localRoomReactionsUrl','publicRoomFixedActionsEnabled','publicRoomWelcomeEnabled','publicRoomThanksV3Enabled','publicRoomThanksNamesEnabled','publicRoomGuestDisplayEnabled','publicRoomOwnerAvatarActionsEnabled','publicRoomAnswerReviewEnabled','ownerRoomVoiceEnabled','ownerRoomVoiceUrl','ownerRoomAutoVoiceEnabled','ownerRoomAutoVoiceUrl','ownerRoomAutoVoiceGainDb','ownerRoomAutoVoiceVolumePercent','showBotLevels','showVersionBoard','showMovieBillboards','showDeliveryPreviews','showBroadcastReports','showDeliveryShowcase','deliveryShowcaseCount','deliveryPreviewBridgeEnabled','deliveryPreviewBridgeUrl','photoAlbumEnabled','photoAlbumManifest','showTokenUsageBoard','tokenUsageBridgeEnabled','tokenUsageBridgeUrl','localCompanionEnabled','localCompanionUrl','qqMusicBridgeEnabled','qqMusicBridgeUrl','defaultTheme','redactMode','pollIntervalSec','language',
      'atmosphereMode','weatherMode','viewMode','allowQuickSend','desktopNotifications','stuckThresholdMin','bossRaidMode']);
    assert.equal(settings.find(s=>s.key==='publicRoomAnswerReviewEnabled')?.default,false);
    assert.equal(settings.find(s=>s.key==='publicRoomThanksV3Enabled')?.default,true);
    assert.equal(settings.find(s=>s.key==='publicRoomThanksNamesEnabled')?.default,false);
    assert.equal(settings.find(s=>s.key==='publicRoomGuestDisplayEnabled')?.default,false);
    assert.equal(settings.find(s=>s.key==='publicRoomOwnerAvatarActionsEnabled')?.default,true);
    assert.equal(settings.find(s=>s.key==='ownerRoomAutoVoiceGainDb')?.default,8);
    assert.equal(settings.find(s=>s.key==='ownerRoomAutoVoiceVolumePercent')?.default,100);
    assert.equal(settings.find(s=>s.key==='showBotLevels')?.default,true);
    assert.ok(!settings.some(s=>s.key==='showOfficeRegionLabels'),'retired region toggle is not advertised');
    assert.equal(settings.find(s=>s.key==='showVersionBoard')?.default,true);
    assert.equal(settings.find(s=>s.key==='showMovieBillboards')?.default,true);
    assert.equal(settings.find(s=>s.key==='showDeliveryPreviews')?.default,true);
    assert.equal(settings.find(s=>s.key==='showBroadcastReports')?.default,true);
    assert.equal(settings.find(s=>s.key==='showDeliveryShowcase')?.default,true);
    assert.equal(settings.find(s=>s.key==='deliveryShowcaseCount')?.default,3);
    assert.equal(settings.find(s=>s.key==='deliveryPreviewBridgeEnabled')?.default,false);
    assert.equal(settings.find(s=>s.key==='deliveryPreviewBridgeUrl')?.default,'');
    assert.equal(settings.find(s=>s.key==='photoAlbumEnabled')?.default,false);
    assert.equal(settings.find(s=>s.key==='photoAlbumManifest')?.default,'');
    for(const key of ['publicRoomFixedActionsEnabled','publicRoomWelcomeEnabled'])assert.equal(settings.find(s=>s.key===key)?.default,true);
    for(const setting of settings){
      trilingual(setting.title);
      trilingual(setting.description);
    }
  });
  test('each picker has one translated label per value',()=>{
    for(const setting of settings){
      if(!setting.enum)continue;
      assert.equal(setting.enumLabels?.length,setting.enum.length,setting.key);
      if(setting.key!=='language')setting.enumLabels!.forEach(trilingual);
    }
  });
  test('language keeps the default, order and native language names',()=>{
    const language=settings.find(s=>s.key==='language')!;
    assert.deepEqual(language.enum,['auto','en','ko','zh-CN']);
    assert.deepEqual(language.enumLabels,['自动（跟随 Orca） / Follow Orca / Orca 설정 따르기','English','한국어','简体中文']);
    assert.equal(language.default,'zh-CN');
  });
  test('catalog, screenshots, editor and commands use the three languages',()=>{
    trilingual(manifest.description);
    assert.ok(manifest.description.includes(manifest.version));
    trilingual(manifest.cover.alt);
    for(const shot of manifest.screenshots){
      trilingual(shot.alt);
      trilingual(shot.caption);
    }
    for(const group of ['customEditors','newFiles','commands']){
      for(const item of manifest.contributes[group])trilingual(item.title);
    }
  });
});
