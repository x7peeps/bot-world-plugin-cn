import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, mockHost, mountWorker, test } from 'orca/testing';
import {
  UI_STRINGS,
  effectiveLocale,
  nextLanguageSetting,
  tStrings,
} from '../shared/i18n.ts';
import {
  createDemoGitTheaterReel,
  resolveTheaterAuthorName,
  resolveTheaterBranchLabel,
  resolveTheaterRepoLabel,
} from '../shared/git-theater.ts';
import { buildOfficeReport, formatReportMarkdown, formatStandupMarkdown } from '../shared/office-report.ts';
import { createDemoOfficeSession } from '../shared/demo-office.ts';
import { botStatusLabel, createEmptySnapshot, type WorldEventRecord } from './types.ts';
import { eventTitle, formatEventSummaries } from './events.ts';
import { redactGitRepoSummaries } from './git-history.ts';
import { buildStatusBarText, BotWorldWorkerController } from './worker.ts';

const CJK = /[一-鿿]/;
// Product names, file formats, protocol prefixes, and conventional-commit prefixes are intentionally kept in Latin script.
const ALLOWED_LATIN = [
  'Bot World',
  'Orca',
  'botworld',
  'Markdown',
  'JSON',
  'IAM',
  'Terraform',
  'OAuth',
  'Helm',
  'VPC',
  'SLO',
  'S3',
  'CLI',
  'CI/CD',
  'PR',
  'XP',
  'Lv.',
  'Zzz',
  'Lo-fi',
  'main',
  'XP',
  'CRIT',
  'Boss',
  'Leaderboard',
  'Git',
  'PNG',
  'JPEG',
  'WebP',
  'SVG',
  'OBS',
  'HUD',
  'EN',
  '한국어',
  'WASD',
  'Esc',
  'Space',
  'REDACTED',
  // The setting's title as Orca shows it in Settings; the opt-out hints quote it so it can be found.
  'Allow Quick Send to Bots',
];

function stripAllowedLatin(text: string): string {
  let out = text;
  for (const token of ALLOWED_LATIN) out = out.split(token).join('');
  return out;
}

function hasUntranslatedEnglish(text: string): boolean {
  const stripped = stripAllowedLatin(text);
  // Long runs of ordinary English words (4+ letters) indicate untranslated UI text.
  return /\b(?:[A-Za-z]{4,}\s+){2,}[A-Za-z]{4,}\b/.test(stripped);
}

function minimalClient() {
  return {
    isStopped: () => false,
    status: async () => ({ ok: true, result: { runtime: { state: 'ready', reachable: true, runtimeId: 'rt-zhtest' } } }),
    events: async () => ({ ok: true, result: { events: [] } }),
    botList: async () => ({ ok: true, result: { bots: [] } }),
    botChats: async () => ({ ok: true, result: { chats: [] } }),
    automationsList: async () => ({ ok: true, result: { automations: [] } }),
  } as unknown as ConstructorParameters<typeof BotWorldWorkerController>[1];
}

describe('zh-CN localization completeness and three-language toggle', () => {
  test('zh-CN dictionary keys match en exactly; strings and function outputs are localized', () => {
    const en = UI_STRINGS.en as unknown as Record<string, unknown>;
    const zh = UI_STRINGS['zh-CN'] as unknown as Record<string, unknown>;
    assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());

    let sameStrings = 0;
    let cjkStrings = 0;
    for (const key of Object.keys(en)) {
      const enValue = en[key];
      const zhValue = zh[key];
      if (typeof enValue === 'string' && typeof zhValue === 'string') {
        if (enValue === zhValue) {
          sameStrings += 1;
          assert.ok(
            key === 'statusBarBrand' || key === 'theaterMainBranchHub',
            `Unexpected identical string value for key ${key}: ${enValue}`
          );
        }
        if (CJK.test(zhValue)) cjkStrings += 1;
        assert.equal(hasUntranslatedEnglish(zhValue), false, `Untranslated English in zh-CN key ${key}: ${zhValue}`);
      }
    }
    assert.ok(cjkStrings >= 380, `Expected 380+ Chinese strings, got ${cjkStrings}`);
    assert.ok(sameStrings <= 2, `Expected <=2 identical strings, got ${sameStrings}`);

    // Function values must produce Chinese output and keep interpolation values.
    const s = tStrings('zh-CN');
    assert.ok(s.connectedBots(2).includes('2') && CJK.test(s.connectedBots(2)));
    assert.ok(s.badgeNeedsYou(1).includes('1') && CJK.test(s.badgeNeedsYou(1)));
    assert.ok(s.workerNumbered(3).includes('3') && CJK.test(s.workerNumbered(3)));
    assert.ok(s.themeShort.startup_office.length > 0 && CJK.test(s.themeShort.startup_office));
    assert.ok(s.themeFull.cyber_ops.length > 0 && CJK.test(s.themeFull.cyber_ops));
    assert.ok(CJK.test(s.offlineRetry(5)) && s.offlineRetry(5).includes('5'));
    assert.ok(CJK.test(s.reportSubtitle(24, '12:00:00')) && s.reportSubtitle(24, '12:00:00').includes('12:00:00'));
    assert.ok(CJK.test(s.theaterRangeOption(7)) && s.theaterRangeOption(7).includes('7'));
    assert.ok(CJK.test(s.notifyNeedsYouBodyRedacted(4)) && s.notifyNeedsYouBodyRedacted(4).includes('4'));
  });

  test('nextLanguageSetting cycles zh-CN -> en -> ko -> zh-CN and accepts effective auto locale', () => {
    assert.equal(nextLanguageSetting('zh-CN'), 'en');
    assert.equal(nextLanguageSetting('en'), 'ko');
    assert.equal(nextLanguageSetting('ko'), 'zh-CN');
    assert.equal(effectiveLocale('auto', 'zh-CN'), 'zh-CN');
    assert.equal(nextLanguageSetting(effectiveLocale('auto', 'zh-CN')), 'en');
    assert.equal(nextLanguageSetting(effectiveLocale('auto', 'ko-KR')), 'zh-CN');
  });

  test('botStatusLabel and worker status bar/tooltip return Chinese in zh-CN', () => {
    const labels = ['Paused', 'NeedsOwner', 'Blocked', 'WaitingAnswer', 'Working', 'Error', 'Idle'] as const;
    for (const kind of labels) {
      const status = kind === 'NeedsOwner'
        ? { kind, count: 1, prompt: null, optionsCount: 0 }
        : kind === 'Blocked' || kind === 'Working' || kind === 'Error'
          ? { kind, reason: null }
          : { kind };
      // @ts-expect-error status union is intentionally broad for this table test
      const zh = botStatusLabel(status, 'zh-CN');
      assert.ok(CJK.test(zh), `botStatusLabel(${kind}) not Chinese: ${zh}`);
    }

    const snap = createEmptySnapshot(1_700_000_000_000);
    Object.defineProperty(snap.bots, 'b1', {
      value: { ...snap.bots, id: 'b1', name: 'Test', status: { kind: 'Working', tool: null }, currentTaskTitle: null, currentTool: null, agent: 'test', specialty: 'test' },
      enumerable: true, writable: true, configurable: true,
    });
    const text = buildStatusBarText(snap, false, 'zh-CN');
    assert.ok(CJK.test(text), `status bar not Chinese: ${text}`);
  });

  test('event titles and summaries return Chinese in zh-CN while en/ko stay distinct', () => {
    const eventCases: Array<{ event: Parameters<typeof eventTitle>[0]; pattern: RegExp }> = [
      { event: { kind: 'Handoff', messageId: 'm1', from: { kind: 'Bot', botId: 'a', botName: 'A' }, to: { kind: 'Bot', botId: 'b', botName: 'B' }, subject: 'Review' }, pattern: /交接/ },
      { event: { kind: 'Question', messageId: 'm2', from: { kind: 'Bot', botId: 'a', botName: 'A' }, to: { kind: 'BossDesk' }, subject: '' }, pattern: /提问/ },
      { event: { kind: 'StatusReport', messageId: 'm3', from: { kind: 'Bot', botId: 'a', botName: 'A' }, to: { kind: 'BossDesk' }, subject: 'Progress' }, pattern: /汇报/ },
      { event: { kind: 'ItemNeedsYou', itemNumber: 3, title: 'Approval' }, pattern: /需要你/ },
      { event: { kind: 'BotJoined', botId: 'a', botName: 'A', specialty: 'test' }, pattern: /加入/ },
    ];
    for (const { event, pattern } of eventCases) {
      const zh = eventTitle(event, 'zh-CN');
      assert.ok(pattern.test(zh), `eventTitle not Chinese for ${event.kind}: ${zh}`);
      assert.notEqual(zh, eventTitle(event, 'en'));
      assert.notEqual(zh, eventTitle(event, 'ko'));
      const [normal, redacted] = formatEventSummaries(event, 1, 'zh-CN');
      assert.ok(CJK.test(normal) && CJK.test(redacted));
    }
  });

  test('git theater, git history, and demo office return Chinese aliases/content in zh-CN', () => {
    const reel = createDemoGitTheaterReel('zh-CN');
    assert.ok(reel.commits.length > 0 && CJK.test(reel.commits[0].subject), `theater subject not Chinese: ${reel.commits[0].subject}`);
    assert.ok(CJK.test(reel.cast[0].redactedName));
    assert.ok(CJK.test(resolveTheaterRepoLabel({ repoId: 'r1', repoLabel: 'x' }, 'zh-CN', true)));
    assert.equal(resolveTheaterBranchLabel('main', 'zh-CN', true), '分支');
    assert.ok(CJK.test(resolveTheaterAuthorName(null, 0, 'zh-CN', true)));

    const repos = redactGitRepoSummaries([{ repoId: 'r1', repoLabel: 'actual-repo', branch: 'main' }], 'zh-CN');
    assert.ok(CJK.test(repos[0].repoLabel) && CJK.test(repos[0].branch));

    const session = createDemoOfficeSession(1_700_000_000_000);
    const payload = session.getPayload({ themeId: 'startup_office', redactMode: false, locale: 'zh-CN', languageSetting: 'zh-CN', botAppearances: {} });
    assert.equal(payload.locale, 'zh-CN');
    const bot = Object.values(payload.snapshot.bots).find((b) => b.specialty.includes('协调'));
    assert.ok(bot, 'expected Chinese demo specialty');
    assert.ok(CJK.test(bot!.specialty));
  });

  test('office report Markdown uses Chinese headings/labels in zh-CN', () => {
    const snapshot = createEmptySnapshot(1_700_000_000_000);
    const events: WorldEventRecord[] = [];
    const report = buildOfficeReport(events, snapshot, { nowMs: 1_700_000_000_000, redactMode: false, locale: 'zh-CN' });
    const md = formatReportMarkdown(report, { redactMode: false, locale: 'zh-CN' });
    assert.ok(md.includes('24 小时办公室摘要'));
    assert.ok(md.includes('活跃机器人 / 需要你'));
    assert.ok(!md.includes('Active Bots / Needs You'));
    const standup = formatStandupMarkdown(report, { redactMode: false, locale: 'zh-CN' });
    assert.ok(standup.includes('摘要：活跃机器人'));
    assert.ok(!standup.includes('Summary: Active'));
  });


  test('panel and editor language buttons use the shared three-language cycle', () => {
    for (const file of ['panel/main.ts', 'editor/main.ts']) {
      const src = fs.readFileSync(path.join(import.meta.dirname, '..', file), 'utf8');
      assert.ok(src.includes('nextLanguageSetting(currentLocale())'), `${file} must use nextLanguageSetting for the L toggle`);
      assert.ok(!src.includes("currentLocale() === 'ko' ? 'en' : 'ko'"), `${file} still has the old ko-only toggle`);
    }
    const chromeSrc = fs.readFileSync(path.join(import.meta.dirname, '..', 'shared/toolbar-chrome.ts'), 'utf8');
    // The button names the language the page is in. 1.1.1 labelled it with the next language
    // ("한" on an English page), which read as the page being one step behind.
    assert.ok(
      chromeSrc.includes("setButtonContent(chrome.langBtn, 'globe', isPanel ? undefined : s.langToggleText)"),
      'langBtn label must name the current language'
    );
    assert.ok(!chromeSrc.includes('languageTargetLabel('), 'langBtn must not show the next language');
    const expectedLabels: Record<'en' | 'ko' | 'zh-CN', string> = { en: 'EN', ko: '한글', 'zh-CN': '中文' };
    for (const locale of ['en', 'ko', 'zh-CN'] as const) {
      assert.equal(UI_STRINGS[locale].langToggleText, expectedLabels[locale], 'language button label');
      assert.equal(
        UI_STRINGS[locale].tipLanguage,
        UI_STRINGS[locale].shortcutSwitchLanguage,
        'tooltip and shortcuts list name the same action'
      );
    }
  });

  test('worker setLanguage RPC accepts zh-CN and persists it', async () => {
    const host = mockHost({ settings: { language: 'auto' } });
    let controller!: BotWorldWorkerController;
    const worker = await mountWorker(
      {
        default: async (orca) => {
          controller = new BotWorldWorkerController(orca, minimalClient());
          await controller.init({ disableAutoLoop: true });
        },
        deactivate: async () => controller.dispose(),
      },
      { host }
    );
    try {
      const result = await worker.request('botWorld.setLanguage', { language: 'zh-CN', hostLocale: 'en-US' });
      assert.equal(result.languageSetting, 'zh-CN');
      assert.equal(result.locale, 'zh-CN');
      const state = await worker.request('botWorld.getState', { locale: 'en-US' });
      assert.equal(state.locale, 'zh-CN');
      assert.equal(state.languageSetting, 'zh-CN');
    } finally {
      // worker deactivate handles disposal
    }
  });
});
