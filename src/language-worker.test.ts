import { assert, describe, mockHost, mountWorker, test } from 'orca/testing';
import { LANGUAGE_SWITCH_CYCLE, foreignScripts } from './language-scripts.ts';
import type { TimelineBuffer } from './timeline.ts';
import { type UiLocale, type WorldEvent } from './types.ts';
import { BotWorldWorkerController } from './worker.ts';

function assertSingleLanguage(locale: UiLocale, text: string, where: string): void {
  const scripts = foreignScripts(locale, text);
  assert.equal(scripts.length, 0, `${where} shows ${scripts.join(' + ')} on the ${locale} page: "${text}"`);
}

function assertAllSingleLanguage(locale: UiLocale, value: unknown, where: string): void {
  const visit = (node: unknown, path: string): void => {
    if (typeof node === 'string') {
      assertSingleLanguage(locale, node, `${where} ${path}`);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }
    if (node !== null && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) visit(child, path ? `${path}.${key}` : key);
    }
  };
  visit(value, '');
}

/** Timeline entries recorded earlier, each while another language was active. */
const RECORDED_EVENTS: ReadonlyArray<readonly [WorldEvent, number, UiLocale]> = [
  [
    {
      kind: 'WorkerStart',
      dispatchId: 'd-one',
      parentBotId: 'b1',
      parentBotName: 'Security',
      provider: 'claude',
      taskTitle: 'T-1',
    },
    5000,
    'ko',
  ],
  [
    {
      kind: 'WorkerStart',
      dispatchId: 'd-two',
      parentBotId: 'b1',
      parentBotName: 'Security',
      provider: 'codex',
      taskTitle: 'T-2',
    },
    4000,
    'zh-CN',
  ],
  [{ kind: 'BotFailed', botId: 'b1', botName: 'Security', message: 'Interrupted' }, 3500, 'en'],
  [
    {
      kind: 'WorkerDone',
      dispatchId: 'd-one',
      parentBotId: 'b1',
      parentBotName: 'Security',
      subject: '완료 보고',
    },
    3000,
    'ko',
  ],
  [
    {
      kind: 'Escalation',
      actor: { kind: 'Bot', botId: 'b1', botName: 'Security' },
      targetBotId: 'b2',
      reason: '需要审批',
    },
    2500,
    'zh-CN',
  ],
  [
    {
      kind: 'Handoff',
      messageId: 'm1',
      from: { kind: 'Worker', dispatchId: 'd-two', parentBotId: 'b1', label: '子工作者(codex)' },
      to: { kind: 'Bot', botId: 'b2', botName: 'Ops Lead' },
      subject: 'T-3',
    },
    2000,
    'zh-CN',
  ],
];

function createWorkerClient(): ConstructorParameters<typeof BotWorldWorkerController>[1] {
  return {
    isStopped: () => false,
    status: async () => ({
      ok: true,
      result: { runtime: { state: 'ready', reachable: true, runtimeId: 'rt-lang' } },
    }),
    botList: async () => ({
      ok: true,
      result: {
        bots: [
          { id: 'b1', name: 'Security', agent: 'claude', paused: false, specialty: '' },
          { id: 'b2', name: 'Ops Lead', agent: 'claude', paused: false, specialty: '' },
        ],
      },
    }),
    botChats: async () => ({ ok: true, result: { chats: [] } }),
    botItemList: async () => ({ ok: true, result: { items: [] } }),
    worktreePs: async () => ({ ok: true, result: { worktrees: [] } }),
    orchestrationInbox: async () => ({ ok: true, result: { messages: [] } }),
    orchestrationWorkerList: async () => ({ ok: true, result: { workers: [] } }),
    orchestrationRunList: async () => ({ ok: true, result: { runs: [] } }),
    automationsList: async () => ({ ok: true, result: { automations: [] } }),
    automationsRuns: async () => ({ ok: true, result: { runs: [] } }),
  } as unknown as ConstructorParameters<typeof BotWorldWorkerController>[1];
}

describe('one language per page: worker setLanguage round trip', () => {
  for (const redactMode of [false, true]) {
    test(`worker state holds no text of the previous language after each switch (redact ${redactMode ? 'on' : 'off'})`, async () => {
      const host = mockHost({ settings: { language: 'zh-CN', redactMode } });
      let controller!: BotWorldWorkerController;
      const worker = await mountWorker(
        {
          default: async (orca) => {
            controller = new BotWorldWorkerController(orca, createWorkerClient());
            await controller.init({ disableAutoLoop: true });
            await controller.runPollTick(true);
            const timeline = (controller as unknown as { timeline: TimelineBuffer }).timeline;
            for (const [event, ageMs, locale] of RECORDED_EVENTS) {
              timeline.pushEvent(event, Date.now() - ageMs, 1, locale);
            }
          },
          deactivate: async () => {
            controller.dispose();
          },
        },
        { host }
      );

      try {
        const summariesByLocale = new Map<UiLocale, Set<string>>();
        for (const [step, locale] of LANGUAGE_SWITCH_CYCLE.entries()) {
          const switched = await worker.request('botWorld.setLanguage', {
            language: locale,
            hostLocale: 'en-US',
          });
          assert.equal(switched.locale, locale, `setLanguage reports ${locale}`);
          const state = await worker.request('botWorld.getState', { locale: 'en-US' });
          assert.equal(state.locale, locale, `state locale after switching to ${locale}`);
          assert.equal(state.languageSetting, locale);
          assert.equal(state.redactMode, redactMode);
          assert.ok(state.events.length >= RECORDED_EVENTS.length, 'the recorded events are still there');

          for (const record of state.events) {
            const kind = `"${record.event.kind}" timeline entry`;
            assertSingleLanguage(locale, record.summary, `${kind} summary`);
            assertSingleLanguage(locale, record.redactedSummary, `${kind} redacted summary`);
            // Outside redact mode the stored event is the raw record (task titles, subjects);
            // with redact on every field is a label the worker writes per language.
            if (redactMode) assertAllSingleLanguage(locale, record.event, kind);
          }
          for (const bot of Object.values(state.snapshot.bots)) {
            if (bot.status.kind === 'Error' && bot.status.message !== null) {
              assertSingleLanguage(locale, bot.status.message, `error message of bot ${bot.id}`);
            }
          }

          // Nothing the previous language wrote survives into this page.
          const summaries = new Set(state.events.map((record) => record.summary));
          if (step > 0) {
            const previous: UiLocale = LANGUAGE_SWITCH_CYCLE[step - 1];
            const carriedOver = [...summaries].filter((summary) =>
              summariesByLocale.get(previous)?.has(summary)
            );
            assert.deepEqual(
              carriedOver,
              [],
              `no summary of the ${previous} page survives on the ${locale} page`
            );
          }
          summariesByLocale.set(locale, summaries);
        }
      } finally {
        await worker.deactivate();
      }
    });
  }
});
