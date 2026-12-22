import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, mockHost, mountWorker, test } from 'orca/testing';
import { renderBotDetail, renderBotQuickPills } from '../shared/bot-detail-view.ts';
import { tStrings } from '../shared/i18n.ts';
import { QuickSendBar, resolveQuickSendResponseOutcome } from '../shared/quick-send.ts';
import { OrcaCliError, type OrcaClient } from './orca-cli.ts';
import { DEFAULT_ALLOW_QUICK_SEND, type WorldSnapshot, createEmptySnapshot } from './types.ts';
import { BotWorldWorkerController, QUICK_SEND_COOLDOWN_MS } from './worker.ts';

// ---------------------------------------------------------------------------------------------
// Fixtures: the owner's bot and one bot waiting on a decision
// ---------------------------------------------------------------------------------------------

const NOW_MS = 1_700_100_000_000;
const ASSISTANT = { id: 'bot-assist', name: '小助理', homeChatId: 'chat-assist' } as const;
const GUARD = { id: 'bot-sec', name: 'Security', homeChatId: 'chat-sec' } as const;
const TYPED = '你好测试';

type Manifest = {
  contributes: { settings: Array<{ key: string; default: unknown; description?: string }> };
};

function readManifest(): Manifest {
  return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'orca-plugin.json'), 'utf8'));
}

/** What the Orca host answers a plugin that declares these settings and whose owner changed none. */
function manifestSettings(): Record<string, string | number | boolean> {
  return Object.fromEntries(readManifest().contributes.settings.map((s) => [s.key, s.default])) as Record<
    string,
    string | number | boolean
  >;
}

function makeSnapshot(): WorldSnapshot {
  const snap = createEmptySnapshot();
  snap.capturedAt = NOW_MS;
  snap.initialSyncComplete = true;
  snap.runtime.connected = true;
  snap.runtime.reachable = true;
  snap.bots[ASSISTANT.id] = {
    id: ASSISTANT.id,
    name: ASSISTANT.name,
    agent: 'claude',
    paused: false,
    specialty: '日常事务',
    status: { kind: 'Working', tool: 'read_file' },
    currentTaskTitle: '整理日程',
    currentTool: 'read_file',
    lastActivityAt: NOW_MS - 2_000,
    homeChatId: ASSISTANT.homeChatId,
    needsYouCount: 0,
    activeWorkerCount: 0,
  };
  snap.bots[GUARD.id] = {
    id: GUARD.id,
    name: GUARD.name,
    agent: 'claude',
    paused: false,
    specialty: 'Auth',
    status: { kind: 'NeedsOwner', count: 1, prompt: '限制前缀？', optionsCount: 2 },
    currentTaskTitle: '#14 IAM Check',
    currentTool: null,
    lastActivityAt: NOW_MS - 5_000,
    homeChatId: GUARD.homeChatId,
    needsYouCount: 1,
    activeWorkerCount: 0,
  };
  snap.botOrder = [ASSISTANT.id, GUARD.id];
  return snap;
}

/** The CLI as the plugin reads it: two bots, each with a home chat, and one open question. */
function createClient(): OrcaClient {
  const homeChat = (id: string) => [{ id, title: 'Home', home: true, lastActivityAt: NOW_MS }];
  return {
    isStopped: () => false,
    status: async () => ({
      ok: true,
      result: { runtime: { state: 'ready', reachable: true, runtimeId: 'rt-quicksend' } },
    }),
    botList: async () => ({
      ok: true,
      result: {
        bots: [ASSISTANT, GUARD].map((bot) => ({
          id: bot.id,
          name: bot.name,
          agent: 'claude',
          paused: false,
          specialty: '日常事务',
        })),
      },
    }),
    botChats: async (botName) => ({
      ok: true,
      result: {
        bot: botName,
        chats: botName === ASSISTANT.name ? homeChat(ASSISTANT.homeChatId) : homeChat(GUARD.homeChatId),
      },
    }),
    botItemList: async (botName) => ({
      ok: true,
      result: {
        botId: botName === ASSISTANT.name ? ASSISTANT.id : GUARD.id,
        botName,
        items:
          botName === GUARD.name
            ? [
                {
                  uid: 'item-14',
                  number: 14,
                  title: 'IAM Check',
                  status: 'needs_you',
                  version: 1,
                  chat: { id: 'chat-item-14' },
                  question: {
                    ask: {
                      questions: [
                        {
                          prompt: '限制前缀？',
                          options: [{ label: 'Restrict prefix', recommended: true }, { label: 'Keep access' }],
                        },
                      ],
                    },
                  },
                },
              ]
            : [],
      },
    }),
    worktreePs: async () => ({ ok: true, result: { worktrees: [] } }),
    orchestrationInbox: async () => ({ ok: true, result: { messages: [] } }),
    orchestrationWorkerList: async () => ({ ok: true, result: { workers: [] } }),
    orchestrationRunList: async () => ({ ok: true, result: { runs: [] } }),
    automationsList: async () => ({ ok: true, result: { automations: [] } }),
    automationsRuns: async () => ({ ok: true, result: { runs: [] } }),
  };
}

type SendHarness = Awaited<ReturnType<typeof mountSendWorker>>;

/**
 * The real worker over a stand-in host. `quickSend` and `replyNeedsOwnerItem` only record: nothing
 * reaches a real bot, and `directSendBreaks` makes them answer as an Orca without `agent send`.
 */
async function mountSendWorker(options: { settings?: Record<string, string | number | boolean>; directSendBreaks?: boolean }) {
  const host = mockHost({ settings: options.settings });
  const sends: Array<{ sessionId: string; message: string }> = [];
  const replies: Array<{ sessionId: string; itemNumber: number; answerText: string }> = [];
  const openedChats: Array<{ chatId: string; botName: string }> = [];
  const refuse = () => {
    throw new OrcaCliError('non_zero_exit', 'agent_send_unsupported', 'agent_send_unsupported');
  };
  let clockMs = NOW_MS;

  let controller!: BotWorldWorkerController;
  let workerOrca!: Parameters<NonNullable<typeof import('./worker.ts').default>>[0];
  const worker = await mountWorker(
    {
      default: async (orca) => {
        workerOrca = orca;
        controller = new BotWorldWorkerController(orca, createClient(), {
          nowMs: () => clockMs,
          quickSend: async (sessionId, message) => {
            sends.push({ sessionId, message });
            if (options.directSendBreaks) refuse();
            return { ok: true, result: { sent: true } };
          },
          replyNeedsOwnerItem: async (sessionId, itemNumber, answerText) => {
            replies.push({ sessionId, itemNumber, answerText });
            if (options.directSendBreaks) refuse();
            return { ok: true, result: { sent: true } };
          },
          openBotChat: async (chatId, botName) => {
            openedChats.push({ chatId, botName });
            throw new OrcaCliError('non_zero_exit', 'chat_open_failed', 'chat_open_failed');
          },
        });
        await controller.init({ disableAutoLoop: true });
        await controller.runPollTick(true);
      },
      deactivate: async () => controller.dispose(),
    },
    { host }
  );
  return {
    worker,
    orca: workerOrca,
    host,
    sends,
    replies,
    openedChats,
    advanceClock: (ms: number) => {
      clockMs += ms;
    },
  };
}

type SendReply =
  | { ok: true; botId: string; botName: string; deliveryMode?: string }
  | { ok: false; code: string; error: string };

async function sendTo(h: SendHarness, botId: string, message: string): Promise<SendReply> {
  return (await h.worker.request('botWorld.sendQuickMessage', { botId, message })) as SendReply;
}

/** Changes a setting the way the Settings page does, and waits for the worker to re-read it. */
async function changeSetting(h: SendHarness, key: string, value: boolean): Promise<void> {
  await h.orca.settings.set(key, value);
  await new Promise((resolve) => setTimeout(resolve, 40));
}

// ---------------------------------------------------------------------------------------------
// A small DOM for the send bar and the detail card: elements, text, attributes, classes, listeners
// ---------------------------------------------------------------------------------------------

type FakeNode = {
  childNodes: FakeNode[];
  textContent: string;
  appendChild(child: FakeNode): FakeNode;
  removeChild(child: FakeNode): FakeNode;
};

type FakeElement = FakeNode & {
  tagName: string;
  className: string;
  value: string;
  disabled: boolean;
  placeholder: string;
  classList: { contains(name: string): boolean };
  getAttribute(name: string): string | null;
  addEventListener(type: string, listener: (event: unknown) => void): void;
  dispatch(type: string, event?: unknown): void;
};

function withFakeDom<T>(fn: () => T): T {
  const g = globalThis as unknown as Record<string, unknown>;
  const saved = {
    document: g.document,
    Node: g.Node,
    HTMLInputElement: g.HTMLInputElement,
    HTMLImageElement: g.HTMLImageElement,
    HTMLOptionElement: g.HTMLOptionElement,
  };

  class Node {
    parentNode: Node | null = null;
    childNodes: Node[] = [];
    get firstChild(): Node | null {
      return this.childNodes[0] ?? null;
    }
    get textContent(): string {
      return this.childNodes.map((child) => child.textContent).join('');
    }
    set textContent(value: string) {
      while (this.firstChild) this.removeChild(this.firstChild);
      if (value !== '') this.appendChild(new Text(value));
    }
    appendChild(child: Node): Node {
      child.parentNode?.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    removeChild(child: Node): Node {
      const index = this.childNodes.indexOf(child);
      if (index >= 0) {
        this.childNodes.splice(index, 1);
        child.parentNode = null;
      }
      return child;
    }
  }
  class Text extends Node {
    constructor(public data: string) {
      super();
    }
    get textContent(): string {
      return this.data;
    }
    set textContent(value: string) {
      this.data = value;
    }
  }
  class Element extends Node {
    readonly attributes = new Map<string, string>();
    className = '';
    value = '';
    disabled = false;
    readonly listeners = new Map<string, Array<(event: unknown) => void>>();
    constructor(public readonly tagName: string) {
      super();
    }
    classList = {
      contains: (name: string): boolean => this.classes().includes(name),
      add: (...names: string[]): void => this.setClasses([...this.classes(), ...names]),
      remove: (...names: string[]): void => this.setClasses(this.classes().filter((c) => !names.includes(c))),
    };
    private classes(): string[] {
      return this.className.split(/\s+/).filter(Boolean);
    }
    private setClasses(names: string[]): void {
      this.className = [...new Set(names)].join(' ');
    }
    setAttribute(name: string, value: string): void {
      this.attributes.set(name, String(value));
    }
    getAttribute(name: string): string | null {
      return this.attributes.get(name) ?? null;
    }
    removeAttribute(name: string): void {
      this.attributes.delete(name);
    }
    addEventListener(type: string, listener: (event: unknown) => void): void {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    }
    dispatch(type: string, event: unknown = {}): void {
      for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event);
    }
  }
  class Input extends Element {}
  class Image extends Element {}
  class Option extends Element {
    selected = false;
  }

  g.Node = Node;
  g.HTMLInputElement = Input;
  g.HTMLImageElement = Image;
  g.HTMLOptionElement = Option;
  g.document = {
    createElement: (tag: string): Element =>
      tag === 'input' ? new Input(tag) : tag === 'img' ? new Image(tag) : tag === 'option' ? new Option(tag) : new Element(tag),
    createTextNode: (text: string) => new Text(text),
  };
  try {
    return fn();
  } finally {
    Object.assign(g, saved);
  }
}

/** Every element under `root` that carries `className`, in document order. */
function elementsWithClass(root: FakeNode, className: string): FakeElement[] {
  const out: FakeElement[] = [];
  const visit = (node: FakeNode): void => {
    const element = node as FakeElement;
    if (element.classList?.contains(className)) out.push(element);
    for (const child of node.childNodes ?? []) visit(child);
  };
  visit(root);
  return out;
}

function textOf(node: FakeNode): string {
  const ownText = (node as unknown as { data?: string }).data;
  if (node.childNodes.length === 0) return ownText ?? node.textContent;
  return node.childNodes.map(textOf).join(' ');
}

const enterKey = { key: 'Enter', shiftKey: false, isComposing: false, keyCode: 13, preventDefault: () => {} };

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('Quick Send works without opening Settings', () => {
  test('the switch ships on, and the manifest, the worker and both pages agree on that default', () => {
    const setting = readManifest().contributes.settings.find((s) => s.key === 'allowQuickSend');
    assert.equal(DEFAULT_ALLOW_QUICK_SEND, true);
    assert.equal(setting?.default, DEFAULT_ALLOW_QUICK_SEND, 'the manifest default is the shared default');
    assert.ok(!/opt-?in|disabled by default/i.test(setting?.description ?? ''), setting?.description);

    // Pages hold a placeholder state until the worker answers; it must not flash "read-only".
    for (const file of ['panel/main.ts', 'editor/main.ts']) {
      const source = fs.readFileSync(path.join(import.meta.dirname, '..', file), 'utf8');
      assert.ok(
        source.includes('allowQuickSend: DEFAULT_ALLOW_QUICK_SEND'),
        `${file} starts from the shared default`
      );
      assert.ok(!source.includes('allowQuickSend: false'), `${file} has no hard-coded read-only start`);
    }
    const detailView = fs.readFileSync(
      path.join(import.meta.dirname, '..', 'shared/bot-detail-view.ts'),
      'utf8'
    );
    assert.ok(
      detailView.includes('allowQuickSend = DEFAULT_ALLOW_QUICK_SEND'),
      'the detail card allows quick replies unless told otherwise'
    );
  });

  test('an owner who never changed Settings sends to the selected bot from the first message', async () => {
    const h = await mountSendWorker({ settings: manifestSettings() });
    try {
      const state = (await h.worker.request('botWorld.getState')) as { allowQuickSend?: boolean; snapshot: WorldSnapshot };
      assert.equal(state.allowQuickSend, true);
      assert.deepEqual(
        Object.keys(state.snapshot.bots),
        [ASSISTANT.id, GUARD.id],
        'both bots are in the snapshot the page offers as targets'
      );

      const sent = await sendTo(h, ASSISTANT.id, TYPED);
      assert.deepEqual(sent, { ok: true, botId: ASSISTANT.id, botName: ASSISTANT.name, deliveryMode: 'direct' });
      assert.deepEqual(h.sends, [{ sessionId: `orca_session_id:${ASSISTANT.homeChatId}`, message: TYPED }]);

      assert.deepEqual((await h.worker.request('botWorld.getState')).ownerContacts,
        [{botId:ASSISTANT.id,count:1,pluginCount:1,historyCount:0}]);

      // Choosing the other bot in the send box reaches that bot's own chat.
      await sendTo(h, GUARD.id, 'Status check');
      assert.equal(h.sends[1]?.sessionId, `orca_session_id:${GUARD.homeChatId}`);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('a host that answers without the key still gets the default', async () => {
    const h = await mountSendWorker({ settings: { language: 'zh-CN' } });
    try {
      assert.equal(Object.hasOwn(h.host.data().settings, 'allowQuickSend'), false);
      const state = (await h.worker.request('botWorld.getState')) as { allowQuickSend?: boolean; snapshot: WorldSnapshot };
      assert.equal(state.allowQuickSend, DEFAULT_ALLOW_QUICK_SEND);
      assert.equal((await sendTo(h, ASSISTANT.id, TYPED)).ok, true);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('Needs You quick replies share the switch and work from the start too', async () => {
    const h = await mountSendWorker({ settings: manifestSettings() });
    try {
      const reply = await h.worker.request('botWorld.replyNeedsOwnerItem', {
        botId: GUARD.id,
        itemNumber: 14,
        answerText: 'Restrict prefix',
      });
      assert.equal(reply.ok, true);
      assert.deepEqual(h.replies, [
        { sessionId: 'orca_session_id:chat-item-14', itemNumber: 14, answerText: 'Restrict prefix' },
      ]);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('turning the switch off stops both sends at once, and turning it back on restores them', async () => {
    const h = await mountSendWorker({ settings: { ...manifestSettings(), language: 'zh-CN' } });
    const zh = tStrings('zh-CN');
    try {
      await changeSetting(h, 'allowQuickSend', false);
      const offState = (await h.worker.request('botWorld.getState')) as { allowQuickSend?: boolean };
      assert.equal(offState.allowQuickSend, false);

      assert.deepEqual(await sendTo(h, ASSISTANT.id, TYPED), {
        ok: false,
        code: 'disabled',
        error: zh.quickSendDisabledError,
      });
      assert.deepEqual(
        await h.worker.request('botWorld.replyNeedsOwnerItem', {
          botId: GUARD.id,
          itemNumber: 14,
          answerText: 'Restrict prefix',
        }),
        { ok: false, code: 'disabled', error: zh.needsYouReplyDisabledError }
      );
      assert.equal(h.sends.length + h.replies.length, 0, 'nothing was delivered while off');

      await changeSetting(h, 'allowQuickSend', true);
      assert.equal((await sendTo(h, ASSISTANT.id, TYPED)).ok, true);
      assert.equal(h.sends.length, 1);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('the guards stay on by default: cooldown, unknown bot and bad message never reach a bot', async () => {
    const h = await mountSendWorker({ settings: { ...manifestSettings(), language: 'zh-CN' } });
    try {
      assert.equal((await sendTo(h, 'no-such-bot', TYPED)).ok, false);
      assert.equal((await sendTo(h, ASSISTANT.id, 'x'.repeat(501))).ok, false);
      assert.equal(h.sends.length, 0, 'a refused message is not sent');

      assert.equal((await sendTo(h, ASSISTANT.id, TYPED)).ok, true);
      assert.deepEqual(await sendTo(h, ASSISTANT.id, TYPED), {
        ok: false,
        code: 'rate_limited',
        error: tStrings('zh-CN').quickSendRateLimitedError,
      });
      assert.equal(h.sends.length, 1, 'the message inside the cooldown was not sent');

      h.advanceClock(QUICK_SEND_COOLDOWN_MS);
      assert.equal((await sendTo(h, ASSISTANT.id, TYPED)).ok, true);
      assert.equal(h.sends.length, 2);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('when direct send is unavailable the owner is switched to the chat with the text copied', async () => {
    const h = await mountSendWorker({ settings: manifestSettings(), directSendBreaks: true });
    try {
      assert.deepEqual(
        await h.worker.request('botWorld.sendQuickMessage', { botId: ASSISTANT.id, message: TYPED }),
        {
          ok: true,
          botId: ASSISTANT.id,
          botName: ASSISTANT.name,
          deliveryMode: 'fallback_chat_copy',
          chatFocused: false,
          clipboardText: TYPED,
          fallbackReason: 'agent_send_unsupported',
        }
      );
      assert.deepEqual((await h.worker.request('botWorld.getState')).ownerContacts, []);
      assert.deepEqual(h.openedChats, [{ chatId: ASSISTANT.homeChatId, botName: ASSISTANT.name }]);
    } finally {
      await h.worker.deactivate();
    }
  });

  test('every outcome becomes a message in the page language that names the bot or the reason', async () => {
    const s = tStrings('zh-CN');
    const outcome = (
      response: Parameters<typeof resolveQuickSendResponseOutcome>[0]['response'],
      copyText: (text: string) => Promise<boolean> = async () => false
    ) =>
      resolveQuickSendResponseOutcome({
        response,
        botId: ASSISTANT.id,
        snapshot: makeSnapshot(),
        locale: 'zh-CN',
        redactMode: false,
        message: TYPED,
        copyText,
      });

    const sent = await outcome({ ok: true, botId: ASSISTANT.id, botName: ASSISTANT.name, deliveryMode: 'direct' });
    assert.equal(sent.toastMessage, `已发送给 ${ASSISTANT.name}`);
    assert.equal(sent.clearInput, true, 'a sent message leaves the box');

    const cooled = await outcome({ ok: false, code: 'rate_limited', error: 'raw' });
    assert.equal(cooled.toastMessage, `快捷发送失败：${s.quickSendRateLimitedError}`);
    assert.equal(cooled.clearInput, false, 'a refused message stays in the box');

    const off = await outcome({ ok: false, code: 'disabled', error: 'raw' });
    assert.equal(off.toastMessage, `快捷发送失败：${s.quickSendDisabledError}`);
    assert.ok(s.quickSendDisabledError.includes('Allow Quick Send to Bots'), 'it names the switch as Settings shows it');
    assert.ok(!s.quickSendDisabledError.includes('默认只读'), 'read-only is no longer the default');

    const copied = await outcome(
      {
        ok: true,
        botId: ASSISTANT.id,
        botName: ASSISTANT.name,
        deliveryMode: 'fallback_chat_copy',
        chatFocused: false,
        clipboardText: TYPED,
      },
      async () => true
    );
    assert.equal(copied.toastMessage, s.quickSendFallbackCopyOnlyToast(ASSISTANT.name));
    assert.equal(copied.launchCourier, false, 'no paper plane for a message that was only copied');
  });

  test('long names survive details, pills, tooltip and selected recipient, then change with privacy mode', () => {
    withFakeDom(() => {
      const snapshot = makeSnapshot();
      const bot = snapshot.bots[ASSISTANT.id];
      const full = '云端与基础设施维护小组-CloudOperationsAutomationAssistant-夜班🧑‍💻';
      bot.name = full;
      const el = document.createElement('div');
      const root = el as unknown as FakeNode;
      renderBotDetail(el, { snapshot, bot, redactMode: false, botAppearances: {}, onSelectCharacter: () => {} });
      assert.equal(elementsWithClass(root, 'bw-detail-name')[0]?.textContent, full);
      renderBotQuickPills(el, { snapshot, selectedBotId: bot.id, onSelectBot: () => {} });
      const [pill] = elementsWithClass(root, 'bw-bot-pill-active');
      assert.equal(pill.textContent, full);
      assert.ok(pill.getAttribute('data-bw-tip')?.startsWith(full + ' · '));

      const bar = new QuickSendBar({ onSend: () => {} });
      const [caption] = elementsWithClass(bar.root as unknown as FakeNode, 'bw-picker-name');
      const state = { snapshot, selectedBotId: bot.id, redactMode: false, allowQuickSend: true,
        demoMode: false, locale: 'zh-CN' as const, sending: false };
      bar.update(state);
      assert.equal(caption.textContent, full);
      bar.update({ ...state, redactMode: true });
      assert.ok(caption.textContent && !caption.textContent.includes(full));
      bar.update({ ...state, selectedBotId: GUARD.id });
      assert.equal(caption.textContent, GUARD.name);
    });
  });

  test('name surfaces wrap instead of clipping and tooltips stay compact', () => {
    const css = fs.readFileSync(decodeURIComponent(new URL('../shared/styles.css', import.meta.url).pathname), 'utf8');
    for (const cls of ['bw-event-text', 'bw-stage-overlay-note-pet', 'bw-char-label', 'bw-tooltip-text',
      'bw-detail-name', 'bw-report-bot-name', 'bw-picker-name', 'bw-bot-pill']) {
      const rules = css.split('}').filter(r => r.split('{')[0].split(',').some(c => c.trim().endsWith('.' + cls)));
      assert.ok(rules.some(r => r.includes('overflow-wrap: anywhere')), cls);
      assert.ok(!rules.some(r => /ellipsis|white-space: nowrap/.test(r)), cls);
    }
    assert.match(css, /\.bw-tooltip\s*\{[^}]*padding: 3px 6px;[^}]*font-size: 10.5px;/);
  });

  test('the send box is ready in the default state: Enter and Send deliver to the bot it shows', () => {
    withFakeDom(() => {
      const delivered: Array<{ botId: string; message: string }> = [];
      const bar = new QuickSendBar({ onSend: (botId, message) => delivered.push({ botId, message }) });
      const shown = { snapshot: makeSnapshot(), redactMode: false, demoMode: false, locale: 'zh-CN' as const, sending: false };
      const root = bar.root as unknown as FakeNode;
      const [sendButton] = elementsWithClass(root, 'bw-quicksend-btn');
      const [badge] = elementsWithClass(root, 'bw-quicksend-ro-badge');
      const [target] = elementsWithClass(root, 'bw-quicksend-select');

      bar.update({ ...shown, selectedBotId: ASSISTANT.id, allowQuickSend: DEFAULT_ALLOW_QUICK_SEND });
      assert.equal(sendButton?.disabled, false);
      assert.equal(badge?.classList.contains('bw-hidden'), true, 'no read-only badge');
      assert.equal(target?.value, ASSISTANT.id, 'the box points at the selected bot');
      assert.equal(bar.input.placeholder, tStrings('zh-CN').quickSendPlaceholder);

      bar.input.value = `  ${TYPED}  `;
      (bar.input as unknown as FakeElement).dispatch('keydown', enterKey);
      assert.deepEqual(delivered, [{ botId: ASSISTANT.id, message: TYPED }]);

      // The bot chosen in the office is the one that gets the next message.
      bar.update({ ...shown, selectedBotId: GUARD.id, allowQuickSend: DEFAULT_ALLOW_QUICK_SEND });
      assert.equal(target?.value, GUARD.id);
      bar.input.value = 'Status check';
      sendButton?.dispatch('click');
      assert.deepEqual(delivered[1], { botId: GUARD.id, message: 'Status check' });

      // Whitespace alone sends nothing.
      bar.input.value = '   ';
      (bar.input as unknown as FakeElement).dispatch('keydown', enterKey);
      assert.equal(delivered.length, 2);

      bar.update({ ...shown, selectedBotId: GUARD.id, allowQuickSend: DEFAULT_ALLOW_QUICK_SEND, sending: true });
      assert.equal(sendButton?.disabled, true, 'no double send while one is in flight');
    });
  });

  test('opting out locks the send box and says why; Demo ignores the switch; no bots means nothing to send', () => {
    withFakeDom(() => {
      const delivered: string[] = [];
      const bar = new QuickSendBar({ onSend: (_botId, message) => delivered.push(message) });
      const shown = {
        snapshot: makeSnapshot(),
        selectedBotId: ASSISTANT.id,
        redactMode: false,
        locale: 'zh-CN' as const,
        sending: false,
      };
      const root = bar.root as unknown as FakeNode;
      const [sendButton] = elementsWithClass(root, 'bw-quicksend-btn');
      const [badge] = elementsWithClass(root, 'bw-quicksend-ro-badge');
      const zh = tStrings('zh-CN');

      bar.update({ ...shown, demoMode: false, allowQuickSend: false });
      assert.equal(sendButton?.disabled, true);
      assert.equal(badge?.classList.contains('bw-hidden'), false);
      assert.equal(badge?.textContent, zh.quickSendReadOnlyBadge);
      assert.equal(sendButton?.getAttribute('data-bw-tip'), zh.quickSendDisabledTooltip);

      bar.update({ ...shown, demoMode: true, allowQuickSend: false });
      assert.equal(sendButton?.disabled, false, 'Demo always lets the owner try sending');
      assert.equal(badge?.classList.contains('bw-hidden'), true);

      bar.update({ ...shown, snapshot: createEmptySnapshot(), demoMode: false, allowQuickSend: DEFAULT_ALLOW_QUICK_SEND });
      assert.equal(bar.input.disabled, true);
      assert.equal(sendButton?.disabled, true);
      assert.equal(delivered.length, 0);
    });
  });

  test('the Needs You card offers quick replies by default and falls back to copy when opted out', () => {
    withFakeDom(() => {
      const snapshot = makeSnapshot();
      snapshot.items['item-14'] = {
        uid: 'item-14',
        number: 14,
        ownerBotId: GUARD.id,
        ownerBotName: GUARD.name,
        chatId: 'chat-item-14',
        title: 'IAM Check',
        status: 'needs_you',
        version: 1,
        lastEventId: null,
        questionPrompt: '限制前缀？',
        questionOptions: [{ label: 'Restrict prefix', recommended: true }, { label: 'Keep access' }],
        optionsCount: 2,
        updatedAt: null,
      };
      const replied: string[] = [];
      const copied: string[] = [];
      const card = {
        snapshot,
        bot: snapshot.bots[GUARD.id],
        redactMode: false,
        botAppearances: {},
        locale: 'zh-CN' as const,
        onSelectCharacter: () => {},
      };
      const zh = tStrings('zh-CN');

      const root = document.createElement('div');
      renderBotDetail(root, {
        ...card,
        onReplyNeedsOwnerItem: (_botId, _itemNumber, answerText) => {
          replied.push(answerText);
        },
      });
      assert.ok(!textOf(root as unknown as FakeNode).includes(zh.needsYouReadOnlyHint));
      const [firstOption] = elementsWithClass(root as unknown as FakeNode, 'bw-needs-option-btn');
      assert.ok(firstOption?.textContent.startsWith('Restrict prefix'), firstOption?.textContent);
      firstOption?.dispatch('click');
      assert.deepEqual(replied, ['Restrict prefix']);

      renderBotDetail(root, { ...card, allowQuickSend: false, onCopyReplyText: (text) => {
        copied.push(text);
      } });
      assert.ok(textOf(root as unknown as FakeNode).includes(zh.needsYouReadOnlyHint));
      const [copyOption] = elementsWithClass(root as unknown as FakeNode, 'bw-needs-option-btn');
      copyOption?.dispatch('click');
      assert.deepEqual(copied, ['Restrict prefix']);
      assert.deepEqual(replied, ['Restrict prefix'], 'read-only never sends');
    });
  });
});
