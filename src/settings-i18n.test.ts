import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';

/**
 * The Orca settings page shows `contributes.settings` strings verbatim: the host schema
 * (SettingContribution) is a strict object of plain strings with no locale key, and the settings
 * row renders `setting.title`, `setting.description` and `enumLabels` as-is. This plugin's display
 * language therefore cannot change them, so the manifest itself carries the Chinese copy, with the
 * original English term kept in parentheses.
 */

const ROOT = path.join(import.meta.dirname, '..');
const CJK = /[一-鿿]/;
const ENGLISH_IN_PARENS = /[（(][^）)]*[A-Za-z][^）)]*[）)]/;

type Setting = {
  key: string;
  title: string;
  description?: string;
  type: string;
  enum?: string[];
  enumLabels?: string[];
  default?: unknown;
};

function readSettings(): Setting[] {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'orca-plugin.json'), 'utf8')) as {
    contributes: { settings: Setting[] };
  };
  return manifest.contributes.settings;
}

/** The ten settings that were English before item 257, in manifest order. */
const EXPECTED: Record<string, { title: string; description: string; enumLabels?: string[] }> = {
  defaultTheme: {
    title: '默认办公室主题（Default Office Theme）',
    description: '默认的办公室画布主题（startup_office、corporate_office、cozy_cafe 或 cyber_ops）',
    enumLabels: [
      '初创办公室（Startup Office）',
      '企业办公室（Corporate Office）',
      '温馨咖啡馆（Cozy Cafe）',
      '赛博运维（Cyber Ops）',
    ],
  },
  redactMode: {
    title: '隐藏模式（Redact Mode）',
    description: '隐藏敏感的任务标题、工具名称、消息正文和事件摘要',
  },
  pollIntervalSec: {
    title: '轮询间隔（秒）（Poll Interval (seconds)）',
    description: '默认状态轮询间隔，单位为秒（2–60）',
  },
  atmosphereMode: {
    title: '办公室氛围（Office Atmosphere）',
    description: '办公室一天中时段的光照氛围（auto 跟随实时或回放时间；day、sunset 或 night 固定光照）',
    enumLabels: ['自动（按一天中的时段）', '白天（Day）', '日落（Sunset）', '夜间（Night）'],
  },
  weatherMode: {
    title: '办公室天气（Office Weather）',
    description: '办公室环境天气效果（auto 跟随主题与一天中的时段；clear、rain、snow 或 starlight 固定天气）',
    enumLabels: ['自动（主题与时段）', '晴朗（Clear）', '下雨（Rain）', '下雪（Snow）', '星光（Starlight）'],
  },
  viewMode: {
    title: '默认视图模式（Default View Mode）',
    description: '默认的可视化模式（办公室画布、紧凑的口袋宠物箱，或用于抠像的直播条）',
    enumLabels: ['等距办公室（Isometric Office）', '口袋宠物箱（Pocket Pet Terrarium）', '直播抠像条（Broadcast Chroma Bar）'],
  },
  allowQuickSend: {
    title: '允许给机器人快速发送（Allow Quick Send to Bots）',
    description:
      '允许通过直接发送，或打开会话并复制到剪贴板的兜底方式，向 Orca 机器人发送消息和一键回复“需要你”的决策（默认开启；关闭后 Bot World 保持只读）',
  },
  desktopNotifications: {
    title: '系统桌面通知（OS Desktop Notifications）',
    description: '可选的系统通知：机器人进入“需要你”、出错或卡住看门狗状态时提醒（默认关闭；开启隐藏模式时同样脱敏）',
  },
  stuckThresholdMin: {
    title: '卡住判定阈值（分钟）（Stuck Bot Threshold (minutes)）',
    description: '工作中的机器人或活跃子工作者多久没有状态、任务或工具变化就判定为卡住，单位为分钟（0 关闭看门狗）',
  },
  bossRaidMode: {
    title: 'Boss 讨伐与番茄钟协作（Boss Raid & Pomodoro Co-op）',
    description: '开启自动的办公室 Boss 讨伐遭遇与画布渲染（设为 off 则不生成、不渲染 Boss 讨伐）',
    enumLabels: ['自动（威胁与番茄钟）', '关闭（Off）'],
  },
};

/** The language item shipped already localized; item 257 must not touch it. */
const LANGUAGE_COPY = {
  title: '显示语言',
  description: 'Bot World 的显示语言（auto 跟随 Orca UI 语言设置，zh-CN 为简体中文）',
  enum: ['auto', 'en', 'ko', 'zh-CN'],
  enumLabels: ['自动（跟随 Orca）', 'English', '한국어', '简体中文'],
  default: 'zh-CN',
};

describe('settings page copy is Chinese in the manifest (item 257)', () => {
  test('the ten English settings carry Chinese titles, descriptions and option labels', () => {
    const byKey = new Map(readSettings().map((setting) => [setting.key, setting]));
    assert.deepEqual(
      [...byKey.keys()].filter((key) => key !== 'language'),
      Object.keys(EXPECTED),
      'the ten settings stay present, in order, with no extras'
    );

    for (const [key, expected] of Object.entries(EXPECTED)) {
      const setting = byKey.get(key);
      assert.ok(setting, `${key} exists`);
      assert.equal(setting?.title, expected.title, `${key} title`);
      assert.equal(setting?.description, expected.description, `${key} description`);
      assert.ok(CJK.test(setting?.title ?? ''), `${key} title contains Chinese`);
      assert.ok(CJK.test(setting?.description ?? ''), `${key} description contains Chinese`);
      assert.ok(ENGLISH_IN_PARENS.test(setting?.title ?? ''), `${key} title keeps the English term`);
      if (expected.enumLabels) {
        assert.deepEqual(setting?.enumLabels, expected.enumLabels, `${key} option labels`);
      }
    }
  });

  test('every picker has exactly one label per value', () => {
    for (const setting of readSettings()) {
      if (!setting.enum) continue;
      assert.equal(
        setting.enumLabels?.length,
        setting.enum.length,
        `${setting.key} has one enumLabel per enum value`
      );
    }
  });

  test('the language setting keeps the copy it already shipped with', () => {
    const language = readSettings().find((setting) => setting.key === 'language');
    assert.ok(language, 'language setting exists');
    assert.equal(language?.title, LANGUAGE_COPY.title);
    assert.equal(language?.description, LANGUAGE_COPY.description);
    assert.deepEqual(language?.enum, LANGUAGE_COPY.enum);
    assert.deepEqual(language?.enumLabels, LANGUAGE_COPY.enumLabels);
    assert.equal(language?.default, LANGUAGE_COPY.default);
  });
});
