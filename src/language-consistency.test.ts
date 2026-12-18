import { assert, describe, test } from 'orca/testing';
import {
  getCharacterSpecs,
  getThemeConfig,
  resolveCharacterText,
  resolveLandmarkLabel,
  resolveThemeName,
} from '../shared/assets-catalog.ts';
import { createDemoOfficeSession } from '../shared/demo-office.ts';
import { createDemoGitTheaterReel } from '../shared/git-theater.ts';
import {
  effectiveLocale,
  localizeBotErrorMessage,
  nextLanguageSetting,
  pickLocale,
  tStrings,
  UI_STRINGS,
  type LandmarkKind,
} from '../shared/i18n.ts';
import {
  buildOfficeReport,
  formatReportMarkdown,
  formatStandupMarkdown,
} from '../shared/office-report.ts';
import {
  actorDisplayName,
  extractWorkerSeq,
  formatEventSummaries,
  localizeWorkerLabel,
} from './events.ts';
import {
  ALL_UI_LOCALES,
  LANGUAGE_SWITCH_CYCLE,
  foreignScripts,
} from './language-scripts.ts';
import {
  VALID_CHARACTER_IDS,
  VALID_THEME_IDS,
  type ActorRef,
  type BotActivityStatus,
  type BotWorldStatePayload,
  type BotState,
  type UiLocale,
  type WorldEvent,
  type WorldSnapshot,
  botStatusLabel,
  createEmptySnapshot,
} from './types.ts';
import {
  buildStatusBarText,
  formatStatusBarParams,
  prepareSnapshotForUi,
} from './worker.ts';

// ---------------------------------------------------------------------------------------------
// One language per page: helpers
// ---------------------------------------------------------------------------------------------

/** Spellings that are the same in every language: the product name, units and format tokens. */
const LANGUAGE_NEUTRAL_TOKENS: readonly string[] = [
  'Bot World',
  'LIVE',
  'REPLAY',
  'Lv.',
  'XP',
  'CRIT',
  'main',
];

const DEMO_START_MS = Date.UTC(2026, 11, 17, 10, 0, 0);
const DEMO_TICK_MS = 2600;
const DEMO_TICKS = 40;

function assertSingleLanguage(locale: UiLocale, text: string, where: string): void {
  const scripts = foreignScripts(locale, text);
  assert.equal(scripts.length, 0, `${where} shows ${scripts.join(' + ')} on the ${locale} page: "${text}"`);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const LANGUAGE_NEUTRAL_PATTERN = new RegExp(
  LANGUAGE_NEUTRAL_TOKENS.map(escapeRegExp).join('|'),
  'g'
);

function leftoverEnglish(text: string): boolean {
  return /[A-Za-z]{2,}/.test(text.replace(LANGUAGE_NEUTRAL_PATTERN, ' '));
}

function walkStrings(
  value: unknown,
  visit: (text: string, key: string, path: string) => void,
  path = ''
): void {
  if (typeof value === 'string') {
    const key = path.split('.').pop() ?? path;
    visit(value, key, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, visit, `${path}[${index}]`));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      walkStrings(child, visit, path ? `${path}.${key}` : key);
    }
  }
}

function assertAllSingleLanguage(locale: UiLocale, value: unknown, where: string): void {
  walkStrings(value, (text, key, path) =>
    assertSingleLanguage(locale, text, `${where} ${path} (${key})`)
  );
}

// ---------------------------------------------------------------------------------------------
// Dictionary leaves
// ---------------------------------------------------------------------------------------------

/** Argument shapes the dictionary's formatter functions are tried with. */
const SAMPLE_ARGUMENTS: readonly (readonly unknown[])[] = [
  [],
  [0],
  [1],
  [3],
  [3, 5],
  [3, 5, 2],
  [12, 60, 25, 120, 4, 6],
  // Digit strings stand for free text, so an echoed argument is never mistaken for a word.
  ['7'],
  ['7', '9'],
  [3, '7'],
  ['7', 3],
  ['01:02:03'],
  ['pet'],
  [true],
  [false],
  // Values of the enumerations some formatters switch on.
  ...[
    'all',
    'working',
    'needs_you',
    'error',
    'workers',
    'off',
    'replay',
    'theater',
    'broadcast',
    'auto',
    'night',
    'office',
    'startup_office',
    'ddochi',
    'Bash',
  ].map((value) => [value] as readonly unknown[]),
];

/** A result like this only shows that the sample arguments had the wrong shape. */
const MALFORMED_SAMPLE = /undefined|NaN|\[object /;

/** Every leaf as "sample index → text"; a plain string is sample 0. */
type SampledDictionary = Map<string, Map<number, string>>;

function sampleDictionary(source: unknown, prefix = '', out: SampledDictionary = new Map()): SampledDictionary {
  if (typeof source === 'string') {
    out.set(prefix, new Map([[0, source]]));
    return out;
  }
  if (typeof source === 'function') {
    const samples = new Map<number, string>();
    SAMPLE_ARGUMENTS.forEach((args, index) => {
      let result: unknown;
      try {
        result = source(...args);
      } catch {
        // The shape does not fit this formatter (it wants an object, a level, …): skip it.
        return;
      }
      if (typeof result === 'string' && !MALFORMED_SAMPLE.test(result)) samples.set(index, result);
    });
    out.set(prefix, samples);
    return out;
  }
  if (source !== null && typeof source === 'object') {
    for (const [key, child] of Object.entries(source)) {
      sampleDictionary(child, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

/**
 * Blanks a primitive sample argument wherever it stands as a whole word
 * ("REPLAY · pet" keeps "REPLAY", "Lv.3 · 5" keeps neither number).
 */
function stripWholeWord(text: string, argument: unknown): string {
  if (typeof argument !== 'number' || !Number.isFinite(argument)) return text;
  return text.replace(
    new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(String(argument))}(?=[^A-Za-z0-9]|$)`, 'g'),
    '$1 '
  );
}

function assertNothingLeftInEnglish(
  locale: UiLocale,
  other: SampledDictionary,
  english: SampledDictionary
): void {
  assert.deepEqual([...other.keys()].sort(), [...english.keys()].sort(), `${locale} leaf keys`);
  for (const [key, englishSamples] of english) {
    const samples = other.get(key);
    assert.ok(samples, `${locale} has leaf ${key}`);
    const sameAsEnglish =
      samples.size === englishSamples.size &&
      [...englishSamples].every(([index, text]) => samples.get(index) === text);
    // A leaf that reads like English for every argument was never translated; one that
    // differs anywhere is translated, whatever a single odd argument echoes.
    if (!sameAsEnglish) continue;
    for (const [index, text] of englishSamples) {
      // Only numeric arguments are judged: words and booleans are tried for formatters that
      // switch on them, and wherever one is merely echoed it is not interface text.
      const numericOnly = SAMPLE_ARGUMENTS[index].every((argument) => typeof argument === 'number');
      if (!numericOnly) continue;
      const ownText = SAMPLE_ARGUMENTS[index].reduce(stripWholeWord, text);
      assert.equal(
        leftoverEnglish(ownText),
        false,
        `UI string ${key} is still in English in ${locale}: "${text}"`
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Fixtures (raw data is script-neutral: B1, T1, claude)
// ---------------------------------------------------------------------------------------------

const BOT: ActorRef = { kind: 'Bot', botId: 'b1', botName: 'B1' };
const OTHER_BOT: ActorRef = { kind: 'Bot', botId: 'b2', botName: 'B2' };

const automationRun = (success: boolean, noReply: boolean): WorldEvent => ({
  kind: 'AutomationRun',
  automationId: 'a1',
  automationName: 'A1',
  botId: 'b1',
  botName: 'B1',
  success,
  noReply,
  error: null,
});

function createEventFixtures(): WorldEvent[] {
  const message = (kind: 'Handoff' | 'Question' | 'StatusReport' | 'Reply', from: ActorRef, subject: string): WorldEvent => ({
    kind,
    messageId: 'm1',
    from,
    to: OTHER_BOT,
    subject,
  });
  const start = (dispatchId: string, provider: string, taskTitle: string | null): WorldEvent => ({
    kind: 'WorkerStart',
    dispatchId,
    parentBotId: 'b1',
    parentBotName: 'B1',
    provider,
    taskTitle,
  });
  const finished = (kind: 'WorkerDone' | 'WorkerFailed', subject: string): WorldEvent => ({
    kind,
    dispatchId: 'd1',
    parentBotId: 'b1',
    parentBotName: 'B1',
    subject,
  });
  const item = (kind: 'ItemNeedsYou' | 'ItemDone' | 'ItemCanceled', title: string): WorldEvent =>
    kind === 'ItemNeedsYou'
      ? { kind, itemUid: 'i1', number: 3, botId: 'b1', botName: 'B1', title, optionsCount: 2 }
      : { kind, itemUid: 'i1', number: 3, botId: 'b1', botName: 'B1', title };
  const simple = (kind: 'BotIdle' | 'WaitingAnswer' | 'BotPaused'): WorldEvent => ({
    kind,
    botId: 'b1',
    botName: 'B1',
  });
  const withTool = (kind: 'BotWorking' | 'ToolChanged', tool: string | null): WorldEvent => ({
    kind,
    botId: 'b1',
    botName: 'B1',
    tool,
  });
  const exited = (kind: 'WorkerExited' | 'WorkerReleased'): WorldEvent => ({
    kind,
    dispatchId: 'd1',
    parentBotId: 'b1',
    parentBotName: 'B1',
    provider: 'claude',
  });

  return [
    message('Handoff', BOT, ''),
    message('Handoff', BOT, 'T1'),
    message('Question', BOT, ''),
    message('StatusReport', BOT, 'T1'),
    message('Reply', BOT, ''),
    // Worker actors as each language wrote them, and as the raw provider name.
    ...[
      'Worker',
      '도우미',
      '子工作者',
      'Worker(claude)',
      '도우미(claude)',
      '子工作者(claude)',
      'Worker #2',
      '도우미 #2',
      '子工作者 #2',
      'claude',
      '',
    ].map((label): WorldEvent => message('Handoff', { kind: 'Worker', dispatchId: 'd1', parentBotId: 'b1', label }, '')),
    ...['Private', '비공개', '私密', ''].map(
      (raw): WorldEvent => message('Handoff', { kind: 'Unknown', raw }, '')
    ),
    message('Handoff', { kind: 'BossDesk' }, ''),
    message('Handoff', { kind: 'AutomationBoard' }, ''),
    message('Handoff', { kind: 'OfficeDoor' }, ''),
    start('d1', 'claude', null),
    start('d2', 'codex', 'T1'),
    start('d3', '도우미 #3 (claude)', null),
    start('d4', '子工作者 #4 (codex)', null),
    ...['', '완료 보고', 'Completed', '完成汇报', 'T1'].map((subject) => finished('WorkerDone', subject)),
    ...['', '작업 실패', 'Task failed', '任务失败', 'T1'].map((subject) => finished('WorkerFailed', subject)),
    ...['', '승인/개입 필요', '승인/차단', 'Needs approval', '需要审批', 'T1'].map(
      (reason): WorldEvent => ({ kind: 'Escalation', actor: BOT, targetBotId: 'b2', reason })
    ),
    { kind: 'ApprovalClosed', actor: BOT, parentBotId: 'b1' },
    item('ItemNeedsYou', ''),
    item('ItemNeedsYou', 'T1'),
    { kind: 'BossReplied', botId: 'b1', botName: 'B1', itemNumber: 5, subject: '' },
    { kind: 'BossReplied', botId: 'b1', botName: 'B1', itemNumber: null, subject: '' },
    { kind: 'BossReplied', botId: 'b1', botName: 'B1', itemNumber: null, subject: 'T1' },
    item('ItemDone', ''),
    item('ItemDone', 'T1'),
    item('ItemCanceled', ''),
    item('ItemCanceled', 'T1'),
    withTool('BotWorking', null),
    withTool('BotWorking', 'Bash'),
    withTool('ToolChanged', null),
    withTool('ToolChanged', 'Bash'),
    simple('BotIdle'),
    simple('WaitingAnswer'),
    ...[
      null,
      'Interrupted',
      '중단됨',
      '已中断',
      'Automation failed',
      'Automation dispatch failed',
      '자동화 실행 전달 실패',
      '自动化失败',
      'Error details hidden',
      '오류 상세 가려짐',
      '错误详情已隐藏',
      'E1',
    ].map((text): WorldEvent => ({ kind: 'BotFailed', botId: 'b1', botName: 'B1', message: text })),
    ...[true, false].flatMap((success): WorldEvent[] => [
      automationRun(success, false),
      automationRun(success, true),
    ]),
    simple('BotPaused'),
    exited('WorkerExited'),
    exited('WorkerReleased'),
    { kind: 'BotJoined', botId: 'b3', botName: 'B3', specialty: '' },
  ];
}

const STATUSES: readonly BotActivityStatus[] = [
  { kind: 'Working', tool: null },
  { kind: 'NeedsOwner', count: 2, prompt: null, optionsCount: 0 },
  { kind: 'Idle' },
  { kind: 'Error', message: 'Interrupted' },
];

/** A connected snapshot with one bot per status, named B1, B2, … */
function createSnapshot(statuses: readonly BotActivityStatus[]): WorldSnapshot {
  const snapshot = createEmptySnapshot();
  snapshot.runtime = { ...snapshot.runtime, connected: true, reachable: true, state: 'ready' };
  statuses.forEach((status, index) => {
    const id = `b${index + 1}`;
    const bot: BotState = {
      id,
      name: `B${index + 1}`,
      agent: 'a',
      paused: false,
      specialty: '',
      status,
      currentTaskTitle: null,
      currentTool: null,
      lastActivityAt: null,
      homeChatId: null,
      needsYouCount: 0,
      activeWorkerCount: 0,
    };
    snapshot.bots[id] = bot;
  });
  snapshot.botOrder = Object.keys(snapshot.bots);
  return snapshot;
}

function runDemoSession(locale: UiLocale, redactMode: boolean): BotWorldStatePayload {
  const session = createDemoOfficeSession(DEMO_START_MS);
  for (let tick = 1; tick <= DEMO_TICKS; tick += 1) {
    session.tick(DEMO_START_MS + tick * DEMO_TICK_MS);
  }
  return session.getPayload({
    themeId: 'startup_office',
    redactMode,
    locale,
    languageSetting: locale,
    botAppearances: {},
  });
}

/** Keys the demo office translates; names and ids are data and keep their spelling. */
const DEMO_TRANSLATED_KEYS: ReadonlySet<string> = new Set([
  'specialty',
  'currentTaskTitle',
  'prompt',
  'reason',
  'message',
  'taskTitle',
  'lastError',
  'subject',
  'body',
  'title',
  'questionPrompt',
  'label',
  'detail',
  'automationName',
  'summary',
  'redactedSummary',
]);

function assertDemoTranslated(locale: UiLocale, localized: unknown, english: unknown): void {
  const englishLeaves = new Map<string, string>();
  walkStrings(english, (text, _key, path) => englishLeaves.set(path, text));
  walkStrings(localized, (text, key, path) => {
    if (!DEMO_TRANSLATED_KEYS.has(key) || text !== englishLeaves.get(path)) return;
    assert.equal(
      leftoverEnglish(text),
      false,
      `demo office text is still in English on the ${locale} page (${path}): "${text}"`
    );
  });
}

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('one language per page: dictionaries, tables and recorded text', () => {
  test('UI dictionary leaves of every language contain no other language\'s script', () => {
    for (const locale of ALL_UI_LOCALES) {
      const sampled = sampleDictionary(UI_STRINGS[locale]);
      assert.ok(sampled.size > 500, `the ${locale} dictionary is sampled (${sampled.size} leaves)`);
      for (const [key, samples] of sampled) {
        assert.ok(samples.size > 0, `UI string ${key} returns no text for any sample argument`);
        for (const text of samples.values()) assertSingleLanguage(locale, text, `UI string ${key}`);
      }
    }
  });

  test('UI dictionary exposes the same leaves in all three languages and leaves none of them in English', () => {
    const english = sampleDictionary(UI_STRINGS.en);
    for (const locale of ['ko', 'zh-CN'] as const) {
      assertNothingLeftInEnglish(locale, sampleDictionary(UI_STRINGS[locale]), english);
    }
  });

  test('language button setting cycles zh-CN → en → ko → zh-CN', () => {
    assert.equal(nextLanguageSetting('zh-CN'), 'en');
    assert.equal(nextLanguageSetting('en'), 'ko');
    assert.equal(nextLanguageSetting('ko'), 'zh-CN');
    // The cycle the pages walk: each step is the setting the previous one leads to.
    LANGUAGE_SWITCH_CYCLE.slice(1).forEach((locale, index) => {
      assert.equal(nextLanguageSetting(LANGUAGE_SWITCH_CYCLE[index]), locale);
    });
    // "auto" follows an Orca UI in any of the three languages; an explicit setting wins.
    assert.equal(effectiveLocale('auto', 'en-US'), 'en');
    assert.equal(effectiveLocale('auto', 'ko-KR'), 'ko');
    assert.equal(effectiveLocale('auto', 'zh-CN'), 'zh-CN');
    assert.equal(effectiveLocale('auto', 'zh-Hant-TW'), 'zh-CN');
    assert.equal(effectiveLocale('ko', 'en-US'), 'ko');
    assert.equal(effectiveLocale('zh-CN', 'ko-KR'), 'zh-CN');
  });

  test('pickLocale falls back to English for a missing language and never reads an inherited key', () => {
    const incomplete = { en: 'EN', ko: 'KO' } as unknown as Record<UiLocale, string>;
    assert.equal(pickLocale(incomplete, 'zh-CN'), 'EN');
    const complete = { en: 'EN', ko: 'KO', 'zh-CN': 'ZH' };
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      assert.equal(pickLocale(complete, key as unknown as UiLocale), 'EN', `key ${key}`);
    }
    assert.equal(pickLocale(complete, 'zh-CN'), 'ZH');
    assert.equal(pickLocale(complete), 'EN');
  });

  test('character, landmark and theme tables resolve in all three languages', () => {
    const landmarks: readonly LandmarkKind[] = ['bossDesk', 'officeDoor', 'automationBoard'];
    for (const locale of ALL_UI_LOCALES) {
      const specs = getCharacterSpecs(locale);
      for (const id of VALID_CHARACTER_IDS) {
        for (const field of ['displayName', 'shortName', 'roleHint'] as const) {
          const text = resolveCharacterText(id, locale)[field];
          assert.ok(text.trim().length > 0, `${locale} character ${id} has a ${field}`);
          assertSingleLanguage(locale, text, `character ${id} ${field}`);
        }
        assert.equal(specs[id].displayName, resolveCharacterText(id, locale).displayName);
      }
      for (const kind of landmarks) {
        assertSingleLanguage(locale, resolveLandmarkLabel(kind, locale), `landmark ${kind}`);
      }
      for (const themeId of VALID_THEME_IDS) {
        const name = getThemeConfig(themeId, locale).name;
        assert.ok(name.trim().length > 0, `${locale} theme ${themeId} has a name`);
        assertSingleLanguage(locale, name, `theme ${themeId} name`);
        assertSingleLanguage(locale, resolveThemeName(themeId, locale), `theme ${themeId} label`);
      }
      // A table for another language is never reached through a wrong key.
      assert.equal(getThemeConfig('startup_office', locale).name, getThemeConfig('no-such-theme', locale).name);
    }
  });
});

describe('one language per page: text produced by the worker and the shared views', () => {
  test('worker labels, private labels and error messages recorded in another language are shown in the page language', () => {
    for (const locale of ALL_UI_LOCALES) {
      const s = tStrings(locale);
      for (const raw of ['Worker', '도우미', '子工作者', '']) {
        assert.equal(localizeWorkerLabel(raw, locale), s.workerGeneric, `"${raw}" in ${locale}`);
      }
      for (const raw of ['Worker #3', '도우미 #3', '子工作者 #3']) {
        assert.equal(localizeWorkerLabel(raw, locale), s.workerNumbered(3), `"${raw}" in ${locale}`);
      }
      for (const raw of ['Worker(claude)', '도우미(claude)', '子工作者(claude)']) {
        assert.equal(localizeWorkerLabel(raw, locale), s.workerWithProvider('claude'), `"${raw}" in ${locale}`);
      }
      for (const raw of ['Private', '비공개', '私密']) {
        assert.equal(actorDisplayName({ kind: 'Unknown', raw }, locale), s.privateLabel, `"${raw}" in ${locale}`);
      }
      for (const raw of ['Interrupted', '중단됨', '已中断']) {
        assert.equal(localizeBotErrorMessage(raw, locale), s.interruptedLabel, `"${raw}" in ${locale}`);
      }
      for (const raw of ['Automation failed', 'Automation dispatch failed', '자동화 실행 전달 실패', '自动化失败']) {
        assert.equal(localizeBotErrorMessage(raw, locale), s.automationDispatchFailedLabel, `"${raw}" in ${locale}`);
      }
      for (const raw of ['Error details hidden', '오류 상세 가려짐', '错误详情已隐藏']) {
        assert.equal(localizeBotErrorMessage(raw, locale), s.errorHiddenLabel, `"${raw}" in ${locale}`);
      }
      assert.equal(localizeBotErrorMessage('E1', locale), 'E1', 'unknown error messages pass through');
    }

    for (const provider of ['Worker #4 (codex)', '도우미 #4 (codex)', '子工作者 #4 (codex)']) {
      const event: WorldEvent = {
        kind: 'WorkerStart',
        dispatchId: 'd1',
        parentBotId: 'b1',
        parentBotName: 'B1',
        provider,
        taskTitle: null,
      };
      assert.equal(extractWorkerSeq({ event, redactedSummary: '' }), 4, `worker number in "${provider}"`);
    }
  });

  test('event summaries, bot status labels and error messages are written in the page language only', () => {
    const fixtures = createEventFixtures();
    assert.ok(fixtures.length > 50, 'the fixtures cover every event kind');
    for (const locale of ALL_UI_LOCALES) {
      for (const event of fixtures) {
        const [summary, redactedSummary] = formatEventSummaries(event, 2, locale);
        assertSingleLanguage(locale, summary, `"${event.kind}" summary`);
        assertSingleLanguage(locale, redactedSummary, `"${event.kind}" redacted summary`);
      }
      for (const status of STATUSES) {
        assertSingleLanguage(locale, botStatusLabel(status, locale), `status ${status.kind}`);
      }
    }
    // A worker number is kept whichever language wrote the label it was recorded with.
    for (const locale of ALL_UI_LOCALES) {
      const numbered = formatEventSummaries(
        {
          kind: 'WorkerStart',
          dispatchId: 'd1',
          parentBotId: 'b1',
          parentBotName: 'B1',
          provider: 'claude',
          taskTitle: null,
        },
        4,
        locale
      );
      assert.ok(
        numbered[1].includes('4'),
        `${locale} keeps the worker number in the redacted summary: ${numbered.join(' / ')}`
      );
    }
  });

  test('bot error messages follow the page language whichever language recorded them', () => {
    const recorded = ['Interrupted', '중단됨', '已中断'];
    const snapshot = createSnapshot(recorded.map((message): BotActivityStatus => ({ kind: 'Error', message })));
    for (const locale of ALL_UI_LOCALES) {
      const expected = tStrings(locale).interruptedLabel;
      const prepared = prepareSnapshotForUi(snapshot, false, locale);
      const messages = Object.values(prepared.bots).map((bot) =>
        bot.status.kind === 'Error' ? bot.status.message : null
      );
      assert.deepEqual(messages, recorded.map(() => expected), `error messages on the ${locale} page`);
      assertAllSingleLanguage(locale, messages, 'bot error message');
    }
  });

  test('status bar text and tooltip follow the language across the zh-CN → en → ko → zh-CN round trip', () => {
    const online = createSnapshot(STATUSES);
    const offline = createEmptySnapshot();
    for (const redactMode of [false, true]) {
      const texts = new Map<UiLocale, string>();
      for (const locale of LANGUAGE_SWITCH_CYCLE) {
        const params = formatStatusBarParams(online, redactMode, locale);
        assertSingleLanguage(locale, params.text, 'status bar text');
        assertSingleLanguage(locale, params.tooltip, 'status bar tooltip');
        assert.equal(params.text, buildStatusBarText(online, redactMode, locale));
        texts.set(locale, params.text);
        const offlineParams = formatStatusBarParams(offline, redactMode, locale);
        assertSingleLanguage(locale, offlineParams.text, 'offline status bar text');
        assertSingleLanguage(locale, offlineParams.tooltip, 'offline status bar tooltip');
      }
      for (const a of ALL_UI_LOCALES) {
        for (const b of ALL_UI_LOCALES) {
          if (a === b) continue;
          assert.notEqual(texts.get(a), texts.get(b), `status bar text differs between ${a} and ${b}`);
        }
      }
    }
  });

  test('office report, standup preview and git theater demo reel are written in the page language only', () => {
    for (const locale of ALL_UI_LOCALES) {
      const payload = runDemoSession(locale, false);
      const report = buildOfficeReport(payload.events, payload.snapshot, {
        nowMs: DEMO_START_MS + DEMO_TICKS * DEMO_TICK_MS,
        redactMode: false,
        locale,
      });
      assertAllSingleLanguage(locale, report, 'office report');
      const markdown = formatReportMarkdown(report, { redactMode: false, locale });
      const standup = formatStandupMarkdown(report, { redactMode: false, locale });
      assertSingleLanguage(locale, markdown, 'office report Markdown');
      assertSingleLanguage(locale, standup, 'standup Markdown');
      assert.ok(markdown.trim().length > 0 && standup.trim().length > 0);
      assertAllSingleLanguage(locale, createDemoGitTheaterReel(locale), 'git theater reel');
    }
  });

  test('demo office: nothing stays in English or in another language after switching', () => {
    for (const redactMode of [false, true]) {
      const english = runDemoSession('en', redactMode);
      assert.ok(english.events.length > 10 && Object.keys(english.snapshot.bots).length > 4, 'the demo office ran');
      for (const locale of ['ko', 'zh-CN'] as const) {
        const localized = runDemoSession(locale, redactMode);
        assert.equal(localized.locale, locale);
        assert.equal(
          JSON.stringify(localized.events.map((record) => record.timestampMs)),
          JSON.stringify(english.events.map((record) => record.timestampMs)),
          `${locale} demo session ran in lock-step with the English one`
        );
        assertAllSingleLanguage(locale, localized.snapshot, `${locale} demo snapshot`);
        assertAllSingleLanguage(locale, localized.events, `${locale} demo events`);
        assertAllSingleLanguage(locale, localized.keyframes, `${locale} demo keyframes`);
        assertDemoTranslated(locale, localized, english);
      }
    }
  });
});
