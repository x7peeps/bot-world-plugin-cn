import { LIVE_CAPTURE_MENU_COPY } from '../shared/i18n-live-capture-menu.ts';
import { OFFICE_DETAIL_STRINGS } from '../shared/i18n-office-detail.ts';
import { renderBotDetail } from '../shared/bot-detail-view.ts';
import { computeBotRpgProfile } from '../shared/bot-rpg.ts';
import { renderShortcutsModal } from '../shared/shortcuts.ts';
import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, mockHost, mountWorker, test } from 'orca/testing';
import { BroadcastBarController } from '../shared/broadcast-bar.ts';
import { el } from '../shared/dom.ts';
import { tStrings } from '../shared/i18n.ts';
import { QuickSendBar } from '../shared/quick-send.ts';
import {
  createToolbarChrome,
  syncToolbarChrome,
  type ToolbarChromeHandlers,
  type ToolbarMode,
  type ToolbarSyncState,
} from '../shared/toolbar-chrome.ts';
import { TOOLTIP_HOVER_DELAY_MS, attachTooltips } from '../shared/tooltip.ts';
import { reportUiError } from '../shared/ui-error.ts';
import { LANGUAGE_SWITCH_CYCLE, foreignScripts } from './language-scripts.ts';
import { type BotState, type UiLocale, createEmptySnapshot } from './types.ts';
import { BotWorldWorkerController } from './worker.ts';

// ---------------------------------------------------------------------------------------------
// Assertions
// ---------------------------------------------------------------------------------------------

function assertSingleLanguage(locale: UiLocale, text: string, where: string): void {
  const scripts = foreignScripts(locale, text);
  assert.equal(scripts.length, 0, `${where} shows ${scripts.join(' + ')} on the ${locale} page: "${text}"`);
}

// ---------------------------------------------------------------------------------------------
// A small DOM: elements, text nodes, attributes, class lists and listeners
// ---------------------------------------------------------------------------------------------

class FakeNode {
  parentNode: FakeNode | null = null;
  childNodes: FakeNode[] = [];
  private readonly listeners = new Map<string, Array<(event: unknown) => void>>();

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }

  get textContent(): string {
    return this.childNodes.map((child) => child.textContent).join('');
  }

  set textContent(value: string) {
    while (this.firstChild) this.removeChild(this.firstChild);
    if (value !== '') this.appendChild(new FakeText(value));
  }

  get isConnected(): boolean {
    let node: FakeNode | null = this;
    while (node !== null) {
      if (node === fakeDocument.body || node === fakeDocument.documentElement) return true;
      node = node.parentNode;
    }
    return false;
  }

  appendChild(child: FakeNode): FakeNode {
    child.parentNode?.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }

  removeChild(child: FakeNode): FakeNode {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) {
      this.childNodes.splice(index, 1);
      child.parentNode = null;
    }
    return child;
  }

  contains(node: FakeNode): boolean {
    let current: FakeNode | null = node;
    while (current !== null) {
      if (current === this) return true;
      current = current.parentNode;
    }
    return false;
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((registered) => registered !== listener)
    );
  }

  dispatch(type: string, event: unknown): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event);
  }
}

class FakeText extends FakeNode {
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

class FakeElement extends FakeNode {
  readonly attributes = new Map<string, string>();
  className = '';
  id = '';
  readonly style: Record<string, string> = {};
  value = '';
  disabled = false;

  constructor(public readonly tagName: string) {
    super();
  }

  classList = {
    add: (...names: string[]): void => {
      for (const name of names) this.setClasses([...this.classes(), name]);
    },
    remove: (...names: string[]): void => {
      this.setClasses(this.classes().filter((name) => !names.includes(name)));
    },
    toggle: (name: string, force?: boolean): void => {
      const present = this.classes().includes(name);
      const next = force === undefined ? !present : force;
      this.setClasses(next ? [...this.classes(), name] : this.classes().filter((entry) => entry !== name));
    },
    contains: (name: string): boolean => this.classes().includes(name),
  };

  private classes(): string[] {
    return this.className.split(/\s+/).filter(Boolean);
  }

  private setClasses(names: string[]): void {
    this.className = [...new Set(names)].join(' ');
  }

  get title(): string {
    return this.attributes.get('title') ?? '';
  }

  set title(value: string) {
    this.setAttribute('title', value);
  }

  get placeholder(): string {
    return this.attributes.get('placeholder') ?? '';
  }

  set placeholder(value: string) {
    this.setAttribute('placeholder', value);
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

  /** Supports the two selectors the chrome uses: `[data-bw-tip]` and `.class`. */
  closest(selector: string): FakeElement | null {
    let node: FakeNode | null = this;
    while (node !== null) {
      if (node instanceof FakeElement && node.matches(selector)) return node;
      node = node.parentNode;
    }
    return null;
  }

  matches(selector: string): boolean {
    if (selector === '[data-bw-tip]') return this.attributes.has('data-bw-tip');
    return selector.startsWith('.') && this.classes().includes(selector.slice(1));
  }

  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    return { left: 0, top: 0, right: 24, bottom: 24, width: 24, height: 24 };
  }
}

type FakeDocument = {
  body: FakeElement;
  documentElement: FakeElement & { lang: string };
  title: string;
  hidden: boolean;
  createElement: (tag: string) => FakeElement;
  createElementNS: (_namespace: string, tag: string) => FakeElement;
  createTextNode: (text: string) => FakeText;
  addEventListener: FakeNode['addEventListener'];
  removeEventListener: FakeNode['removeEventListener'];
};

let fakeDocument: FakeDocument;

/** Installs the DOM for `run` and takes it out again, whatever `run` does or awaits. */
async function withFakeDom<T>(run: () => T | Promise<T>): Promise<T> {
  const globals = globalThis as unknown as Record<string, unknown>;
  const saved = new Map<string, unknown>();
  const set = (name: string, value: unknown): void => {
    saved.set(name, globals[name]);
    globals[name] = value;
  };
  const events = new FakeNode();
  const body = new FakeElement('body');
  const documentElement = Object.assign(new FakeElement('html'), { lang: '' }) as FakeElement & {
    lang: string;
  };
  fakeDocument = {
    body,
    documentElement,
    title: '',
    hidden: false,
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_namespace, tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeText(text),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  set('document', fakeDocument);
  set('Node', FakeNode);
  set('Element', FakeElement);
  set('HTMLElement', FakeElement);
  set('HTMLInputElement', FakeElement);
  set('HTMLSelectElement', FakeElement);
  set('HTMLImageElement', FakeElement);
  set('HTMLOptionElement', FakeElement);
  set('window', { innerWidth: 1280, innerHeight: 720, addEventListener: () => {}, removeEventListener: () => {} });
  try {
    return await run();
  } finally {
    for (const [name, value] of saved) globals[name] = value;
  }
}

type ShownText = { where: string; attribute: string; value: string };

/** Every text node and every attribute a reader or a hover can show below `node`. */
function shownText(node: FakeNode, where = ''): ShownText[] {
  if (node instanceof FakeText) {
    return node.data.trim() === '' ? [] : [{ where, attribute: 'text', value: node.data }];
  }
  const element = node as FakeElement;
  const classes = element.className.split(/\s+/).filter(Boolean);
  const label = `${element.tagName.toLowerCase()}${classes.map((name) => `.${name}`).join('')}`;
  const own: ShownText[] = ['text', 'data-bw-tip', 'aria-label', 'title', 'placeholder', 'alt']
    .map((attribute) => {
      const value = attribute === 'text' ? element.textContent : element.getAttribute(attribute);
      return value === null || value === '' ? null : { where: label, attribute, value };
    })
    .filter((entry): entry is ShownText => entry !== null);
  return own.concat(node.childNodes.flatMap((child) => shownText(child, label)));
}

function assertShownInOneLanguage(locale: UiLocale, node: FakeNode, where: string): void {
  for (const entry of shownText(node)) {
    assertSingleLanguage(locale, entry.value, `${where} ${entry.where} (${entry.attribute})`);
  }
}

function descendants(node: FakeNode, predicate: (element: FakeElement) => boolean): FakeElement[] {
  const own = node instanceof FakeElement && predicate(node) ? [node] : [];
  return own.concat(...node.childNodes.map((child) => descendants(child, predicate)));
}

function hasClass(name: string): (element: FakeElement) => boolean {
  return (element) => element.classList.contains(name);
}

function buttonLabel(button: FakeElement): string {
  const label = descendants(button, hasClass('bw-btn-label'))[0];
  return label === undefined ? '' : label.textContent;
}

function addBot(snapshot: ReturnType<typeof createEmptySnapshot>, id: string, name: string): void {
  const bot: BotState = {
    id,
    name,
    agent: 'a',
    paused: false,
    specialty: '',
    status: { kind: 'Idle' },
    currentTaskTitle: null,
    currentTool: null,
    lastActivityAt: null,
    homeChatId: null,
    needsYouCount: 0,
    activeWorkerCount: 0,
  };
  snapshot.bots[id] = bot;
  snapshot.botOrder = [...snapshot.botOrder, id];
}

// ---------------------------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------------------------

const NOOP_HANDLERS: ToolbarChromeHandlers = {
  onSelectTheme: () => {},
  onToggleViewMode: () => {},
  onToggleRoam: () => {},
  onToggleBroadcast: () => {},
  onCycleAtmosphere: () => {},
  onCycleWeather: () => {},
  onCycleSound: () => {},
  onFocusSpotlight: () => {},
  onToggleCollab: () => {},
  onToggleZones: () => {},
  onToggleCreatorStudio: () => {},
  onTakePhoto: () => {},
  onToggleReport: () => {},
  onToggleRaid: () => {},
  onToggleTheater: () => {},
  onToggleRedact: () => {},
  onToggleLanguage: () => {},
  onToggleDemo: () => {},
  onToggleHelp: () => {},
  onRefresh: () => {},
};

const BASE_TOOLBAR_STATE: Omit<ToolbarSyncState, 'mode' | 'locale'> = {
  themeId: 'startup_office',
  atmosphereMode: 'auto',
  weatherMode: 'auto',
  soundMode: 'off',
  viewMode: 'office',
  redactMode: false,
  demoMode: false,
  roaming: false,
  showCollabNetwork: false,
  zonesActive: false,
  creatorOpen: false,
  reportOpen: false,
  raidOpen: false,
  raidActive: false,
  theaterOpen: false,
  theaterActive: false,
  shortcutsOpen: false,
  connected: true,
  retryAfterSecs: null,
  botCount: 4,
  docReadOnly: false,
};

/** Every state whose text differs, so each formatter branch is seen in each language. */
const TOOLBAR_VARIANTS: readonly Partial<ToolbarSyncState>[] = [
  {},
  { demoMode: true, botCount: 6 },
  { viewMode: 'pet' },
  { viewMode: 'broadcast' },
  { redactMode: true },
  { connected: false, retryAfterSecs: null },
  { connected: false, retryAfterSecs: 12 },
  { atmosphereMode: 'night', weatherMode: 'rain', soundMode: 'ambient' },
  {
    themeId: 'cyber_ops',
    roaming: true,
    showCollabNetwork: true,
    zonesActive: true,
    creatorOpen: true,
    reportOpen: true,
    raidOpen: true,
    raidActive: true,
    theaterOpen: true,
    theaterActive: true,
    shortcutsOpen: true,
    docReadOnly: true,
  },
];

const TOOLBAR_MODES: readonly ToolbarMode[] = ['panel', 'editor'];

/**
 * What the language button reads in each step of the round trip: the editor names the
 * language shown, the panel keeps the globe icon and has no label.
 */
const EXPECTED_LANGUAGE_LABELS: Readonly<Record<ToolbarMode, readonly string[]>> = {
  panel: ['', '', '', ''],
  editor: ['中文', 'EN', '한글', '中文'],
};

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('one language per page: toolbar and bars', () => {
  for (const mode of TOOLBAR_MODES) {
    test(`${mode} toolbar names the current language and shows no other language in any step of the round trip`, async () => {
      await withFakeDom(() => {
        const chrome = createToolbarChrome(mode, 'zh-CN', NOOP_HANDLERS);
        const languageLabel = (): string => buttonLabel(chrome.langBtn as unknown as FakeElement);
        const seen: string[] = [];
        for (const locale of LANGUAGE_SWITCH_CYCLE) {
          const s = tStrings(locale);
          for (const variant of TOOLBAR_VARIANTS) {
            syncToolbarChrome(chrome, { ...BASE_TOOLBAR_STATE, ...variant, mode, locale });
            assert.equal(
              languageLabel(),
              mode === 'editor' ? s.langToggleText : '',
              `language button label in ${locale}`
            );
            assert.equal(
              chrome.langBtn.getAttribute('data-bw-tip'),
              s.tipLanguage,
              `language button tooltip in ${locale}`
            );
            assert.equal(chrome.langBtn.getAttribute('data-bw-kbd'), 'L');
            assert.equal(chrome.langBtn.getAttribute('aria-label'), s.langToggleTitle);
            assert.equal(fakeDocument.documentElement.lang, locale, '<html lang> follows the switch');
            assert.equal(
              fakeDocument.title,
              mode === 'panel' ? s.appTitlePanel : s.appTitleEditor,
              'document title follows the switch'
            );
            assert.equal(chrome.titleEl.textContent, fakeDocument.title);
            assert.equal(chrome.liveConsoleBtn.textContent,LIVE_CAPTURE_MENU_COPY[locale].title,'standalone live toolbar fallback follows the language');
            assert.equal(chrome.liveConsoleBtn.getAttribute('aria-label'),LIVE_CAPTURE_MENU_COPY[locale].title);
            assertShownInOneLanguage(locale, chrome.root as unknown as FakeNode, `${mode} toolbar`);
          }
          seen.push(languageLabel());
        }
        assert.deepEqual(seen, [...EXPECTED_LANGUAGE_LABELS[mode]], 'the button names the language shown');
      });
    });
  }

  test('broadcast bar copy follows the language while the bar is hidden', async () => {
    await withFakeDom(() => {
      const bar = new BroadcastBarController({
        onSelectChroma: () => {},
        onToggleRedact: () => {},
        onDropToy: () => {},
        onExit: () => {},
      });
      const root = bar.root as unknown as FakeElement;
      const redactButton = descendants(root, hasClass('bw-broadcast-mini-btn'))[0];
      const exitButton = descendants(root, hasClass('bw-broadcast-exit-btn'))[0];

      const assertBarLanguage = (locale: UiLocale, redactMode: boolean): void => {
        const s = tStrings(locale);
        assert.equal(
          redactButton.textContent,
          redactMode ? s.broadcastRedactOn : s.broadcastRedactOff,
          `redact button in ${locale}`
        );
        assert.equal(exitButton.textContent, s.broadcastExitButton, `exit button in ${locale}`);
        for (const key of ['green', 'blue', 'black', 'charcoal'] as const) {
          const swatch = descendants(root, hasClass(`bw-chroma-swatch-${key}`))[0];
          assert.equal(swatch.getAttribute('aria-label'), s.broadcastChromaLabels[key]);
        }
        assertShownInOneLanguage(locale, root, 'broadcast bar');
      };

      bar.update({ active: true, chromaKey: 'green', redactMode: false, locale: 'zh-CN' });
      // Every switch below happens while the bar is hidden, as on a page in office view.
      for (const locale of LANGUAGE_SWITCH_CYCLE.slice(1)) {
        bar.update({ active: false, chromaKey: 'blue', redactMode: true, locale });
        assertBarLanguage(locale, true);
      }
      // Opened afterwards, the bar is in the language switched to while it was hidden.
      bar.update({ active: true, chromaKey: 'blue', redactMode: true, locale: 'zh-CN' });
      assertBarLanguage('zh-CN', true);
      bar.update({ active: true, chromaKey: 'charcoal', redactMode: false, locale: 'en' });
      assertBarLanguage('en', false);
    });
  });

  test('desk gifts, monitor labels and keyboard help refresh with the active language', async () => {
    await withFakeDom(() => {
      const snapshot = createEmptySnapshot();
      addBot(snapshot, 'b1', 'B1');
      const detail = new FakeElement('div');
      const shortcuts = new FakeElement('div');
      for (const locale of LANGUAGE_SWITCH_CYCLE) {
        const labels = OFFICE_DETAIL_STRINGS[locale];
        renderBotDetail(detail as unknown as HTMLElement, {
          snapshot, locale, bot: snapshot.bots.b1, redactMode: false,
          botAppearances: {}, onSelectCharacter: () => {}, deskKeepsake: 'camera',
          rpgProfile: { ...computeBotRpgProfile('b1'), equippedProp: 'dual_monitor' },
        });
        for (const item of [labels.xp, labels.gift, labels.display, labels.stored]) {
          assert.ok(detail.textContent.includes(item), item);
        }
        assertShownInOneLanguage(locale, detail, 'desk display');
        for (const isEditor of [false,true]) {
          renderShortcutsModal(shortcuts as unknown as HTMLElement, {
            open: true, locale, isEditor, onClose: () => {},
          });
          const s = tStrings(locale);
          const dialog = descendants(shortcuts, hasClass('bw-modal-dialog'))[0];
          assert.equal(dialog.getAttribute('aria-label'), s.shortcutsTitle);
          assert.ok(dialog.textContent.includes(s.shortcutSwitchLanguage));
          assert.ok(dialog.textContent.includes(s.shortcutHandCoffee));
          assertShownInOneLanguage(locale, shortcuts, 'keyboard help');
        }
      }
    });
  });

  test('quick send bar labels, placeholder and chips follow the language', async () => {
    await withFakeDom(() => {
      const snapshot = createEmptySnapshot();
      addBot(snapshot, 'b1', 'B1');
      addBot(snapshot, 'b2', 'B2');
      const bar = new QuickSendBar({ locale: 'ko', compact: true, onSelectBot: () => {}, onSend: () => {} });
      assert.equal(bar.input.getAttribute('aria-label'), tStrings('ko').quickSendTitle);
      assert.equal(bar.input.getAttribute('placeholder'), tStrings('ko').quickSendPlaceholder);
      bar.input.value = 'draft';
      const root = bar.root as unknown as FakeElement;
      for (const locale of LANGUAGE_SWITCH_CYCLE) {
        const s = tStrings(locale);
        bar.update({
          snapshot,
          selectedBotId: 'b1',
          redactMode: false,
          allowQuickSend: false,
          demoMode: false,
          locale,
          sending: false,
        });
        assert.equal(bar.input.value, 'draft');
        const picker = descendants(root, hasClass('bw-quicksend-select'))[0];
        assert.equal(picker.getAttribute('aria-label'), s.quickSendTargetAria);
        assert.equal(picker.getAttribute('data-bw-tip'), s.tipQuickSendTarget);
        assert.equal(bar.input.getAttribute('aria-label'), s.quickSendTitle);
        assert.equal(bar.input.getAttribute('placeholder'), s.quickSendPlaceholder);
        assert.equal(
          descendants(root, hasClass('bw-quicksend-chip'))[0].textContent,
          s.quickSendChips[0].label
        );
        assertShownInOneLanguage(locale, root, 'quick send bar');
      }
    });
  });

  test('a hidden tooltip drops its text, so no tip in the previous language lingers after a switch', async () => {
    await withFakeDom(async () => {
      const root = new FakeElement('div');
      fakeDocument.body.appendChild(root);
      const target = el('button', { type: 'button', tooltip: 'Old language tip' }) as unknown as FakeElement;
      root.appendChild(target);
      const controller = attachTooltips(root as unknown as HTMLElement);
      const tooltipText = (): string =>
        (controller as unknown as { textEl: FakeElement }).textEl.textContent;
      try {
        root.dispatch('mouseover', { target, relatedTarget: null });
        await new Promise((resolve) => setTimeout(resolve, TOOLTIP_HOVER_DELAY_MS + 30));
        assert.equal(tooltipText(), 'Old language tip', 'the tooltip opened with the old text');
        // The page now switches language: it rewrites the target and hides the open tooltip.
        target.setAttribute('data-bw-tip', 'New language tip');
        controller.hide(false);
        assert.equal(tooltipText(), '', 'a hidden tooltip carries no text');
      } finally {
        controller.dispose();
      }
    });
  });
});

describe('one language per page: pages report instead of swallowing render failures', () => {
  test('reportUiError logs a failure once, forwards it to the plugin logs and never throws without a bridge', async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    const forwarded: Array<{ method: string; input: unknown }> = [];
    globals.orca = {
      plugin: {
        request: async (method: string, input: unknown) => {
          forwarded.push({ method, input });
          return { logged: true };
        },
      },
    };
    const original = { error: console.error, warn: console.warn };
    const errors: unknown[][] = [];
    const warnings: unknown[][] = [];
    console.error = (...args: unknown[]): void => {
      errors.push(args);
    };
    console.warn = (...args: unknown[]): void => {
      warnings.push(args);
    };
    /** The lines this module wrote; the runner may use the console too. */
    const logged = (): string[] =>
      errors.map((args) => String(args[0])).filter((line) => line.startsWith('[bot-world:'));
    try {
      const failure = new TypeError('boom');
      reportUiError('panel', 'boot', failure);
      reportUiError('panel', 'boot', failure);
      assert.equal(logged().length, 1, 'the same failure is reported once');
      assert.ok(
        logged()[0].startsWith('[bot-world:panel] boot failed: TypeError: boom'),
        logged()[0]
      );
      assert.equal(forwarded.length, 1);
      assert.equal(forwarded[0].method, 'botWorld.reportUiError');
      const message = (forwarded[0].input as { surface: string; message: string });
      assert.equal(message.surface, 'panel');
      assert.ok(message.message.startsWith('boot failed: TypeError: boom'), message.message);

      reportUiError('editor', 'applyIncomingPayload', 'plain text');
      assert.deepEqual(logged().slice(1), ['[bot-world:editor] applyIncomingPayload failed: plain text']);
      assert.deepEqual(forwarded[1].input, {
        surface: 'editor',
        message: 'applyIncomingPayload failed: plain text',
      });

      // A worker that cannot be reached: the console line stays the whole report.
      globals.orca = {
        plugin: {
          request: async () => {
            throw new Error('no worker');
          },
        },
      };
      reportUiError('panel', 'boot', 'worker gone');
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(warnings.length, 1, 'a failed forward is warned about once');
      assert.ok(String(warnings[0][0]).includes('could not forward'));

      delete globals.orca;
      reportUiError('panel', 'boot', 'outside the Orca frame');
      assert.equal(
        logged()[logged().length - 1],
        '[bot-world:panel] boot failed: outside the Orca frame',
        'still logged without a bridge'
      );
      assert.equal(forwarded.length, 2);
    } finally {
      console.error = original.error;
      console.warn = original.warn;
      delete globals.orca;
    }
  });

  test('worker writes a reported frame error to the plugin logs and rejects malformed reports', async () => {
    const host = mockHost({ settings: { language: 'auto' } });
    let controller!: BotWorldWorkerController;
    const worker = await mountWorker(
      {
        default: async (orca) => {
          controller = new BotWorldWorkerController(orca, createSilentClient());
          await controller.init({ disableAutoLoop: true });
        },
        deactivate: async () => {
          controller.dispose();
        },
      },
      { host }
    );
    try {
      const logsBefore = worker.logs.length;
      const result = await worker.request('botWorld.reportUiError', {
        surface: 'editor',
        message: 'boot failed: TypeError: boom\n    at render (/editor/main.ts:12:5)',
      });
      assert.deepEqual(result, { logged: true });
      assert.deepEqual(worker.logs.slice(logsBefore), [
        'bot-world editor error: boot failed: TypeError: boom at render (/editor/main.ts:12:5)',
      ]);

      const long = await worker.request('botWorld.reportUiError', {
        surface: 'panel',
        message: `x`.repeat(2000),
      });
      assert.deepEqual(long, { logged: true });
      assert.equal(worker.logs[worker.logs.length - 1].length, 'bot-world panel error: '.length + 600);

      const invalid: ReadonlyArray<readonly [string, unknown]> = [
        ['input is not an object', null],
        ['input is an array', ['panel', 'x']],
        ['unknown surface', { surface: 'sidebar', message: 'x' }],
        ['missing surface', { message: 'x' }],
        ['empty message', { surface: 'panel', message: '' }],
        ['non-string message', { surface: 'panel', message: 42 }],
      ];
      for (const [why, input] of invalid) {
        const outcome = await worker
          .request('botWorld.reportUiError', input as { surface: 'panel'; message: string })
          .then(
            () => 'resolved',
            (err: unknown) => (err as { code?: string }).code ?? String(err)
          );
        assert.equal(outcome, 'invalid_params', why);
      }
    } finally {
      await worker.deactivate();
    }
  });

  test('panel and editor switch language in one paint, sync their static labels and report failures', () => {
    for (const page of ['panel/main.ts', 'editor/main.ts']) {
      const source = fs.readFileSync(path.join(import.meta.dirname, '..', page), 'utf8');
      const body = (name: string): string => {
        const start = source.indexOf(`function ${name}(`);
        assert.ok(start >= 0, `${page} has ${name}()`);
        const end = source.indexOf('\n}\n', start);
        return source.slice(start, end);
      };

      // One paint: the fresh state is applied before anything is repainted in the new language.
      const toggle = body('toggleLanguage');
      const setLanguage = toggle.indexOf("'botWorld.setLanguage'");
      const getState = toggle.indexOf("'botWorld.getState'");
      const applied = toggle.indexOf('applyIncomingPayload(fresh)');
      assert.ok(setLanguage >= 0 && getState > setLanguage && applied > getState, `${page} toggleLanguage order`);
      assert.equal(
        /renderUi\(/.test(toggle.slice(setLanguage, applied)),
        false,
        `${page} does not repaint the old snapshot with new labels`
      );

      // The first paint waits for the saved language; a failure to get there is reported.
      const boot = body('boot');
      assert.ok(
        boot.includes('const cancelFallbackPaint = scheduleFallbackPaint();'),
        `${page} boot defers the first paint`
      );
      assert.ok(
        boot.includes('applyIncomingPayload(initial);') && boot.includes('stateApplied = true;'),
        `${page} boot marks the first state as the one painted`
      );
      assert.ok(
        boot.includes('cancelFallbackPaint();') && boot.includes('if (!stateApplied) renderUi('),
        `${page} boot always paints`
      );
      assert.ok(boot.includes("reportUiError("), `${page} boot reports its failure`);
      assert.ok(
        source.includes("void boot().catch((err) => reportUiError("),
        `${page} reports a rejected boot`
      );

      // Nothing is swallowed on the language path: every catch reports.
      const languagePath = [toggle, boot, body('syncChromeLocale'), body('scheduleFallbackPaint')].join('\n');
      assert.equal(/catch\s*\{\s*\}/.test(languagePath), false, `${page} language path has no empty catch`);
      assert.equal(
        /\/\/\s*Ignore\b/.test(languagePath),
        false,
        `${page} language path has no "ignore" comment in a catch`
      );
      assert.ok(
        source.includes(
          `onToggleLanguage: () => void toggleLanguage().catch((err) => reportUiError(`
        ),
        `${page} language button reports a failed switch`
      );

      // Static labels and transient text follow the language.
      const chrome = body('syncChromeLocale');
      const paint = body('renderUi');
      for (const refresh of ['officeMenu.refresh();', 'officeMap.refresh();', 'renderShortcutsHelp();']) {
        assert.ok(paint.includes(refresh), page+' refreshes '+refresh);
      }
      assert.ok(chrome.includes("canvasEl.setAttribute('aria-label', s.viewModeOfficeButton)"));
      assert.ok(chrome.includes("petCanvasEl.setAttribute('aria-label', s.viewModePetButton)"));
      const camera = body('updateCameraHud');
      assert.ok(camera.includes("zoomResetBtn.setAttribute('aria-label', s.zoomResetTitle(pct))"));
      assert.ok(camera.includes("followHudBtn.setAttribute('aria-label', s.followButtonTitle)"));
      assert.ok(chrome.includes('roamHighFiveBtn.textContent = s.roamHudHighFive;'), `${page} roam high-five label`);
      assert.ok(chrome.includes('roamCoffeeBtn.textContent = s.roamHudCoffee;'), `${page} roam coffee label`);
      assert.ok(chrome.includes('tooltipController.hide(false);'), `${page} hides an open tooltip on a switch`);
      assert.ok(chrome.includes('hideStageToast();'), `${page} hides a toast on a switch`);

      // The raid HUD follows the language while it is hidden, not the one it was built in.
      const raidHud = body('updateRaidHudBadge');
      const hidden = raidHud.indexOf("raidHudBtn.classList.add('bw-hidden');");
      const visible = raidHud.indexOf("raidHudBtn.classList.remove('bw-hidden');");
      assert.ok(hidden >= 0 && visible > hidden, `${page} updateRaidHudBadge hides before it shows`);
      const hiddenBranch = raidHud.slice(0, hidden);
      assert.ok(
        hiddenBranch.includes('raidHudBtn.textContent = s.raidHudCalm;') &&
          hiddenBranch.includes("setTooltip(raidHudBtn, s.raidHudClickTip, 'X');") &&
          hiddenBranch.includes("raidHudBtn.setAttribute('aria-label', s.raidHudClickTip);"),
        `${page} hidden raid HUD keeps the current language`
      );
    }
  });
});

function createSilentClient(): ConstructorParameters<typeof BotWorldWorkerController>[1] {
  return {
    isStopped: () => false,
    status: async () => ({ ok: false, error: 'offline' }),
    botList: async () => ({ ok: true, result: { bots: [] } }),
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
