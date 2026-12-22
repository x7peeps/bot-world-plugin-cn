import { HOLIDAY_ART, paintHolidayIcon } from './holiday-art.ts';
import type { UiLocale } from '../src/types.ts';
import {
  HOLIDAYS, HOLIDAY_REGIONS, defaultHolidaySettings, resolveHoliday,
  type HolidayId, type HolidaySettings,
} from './holiday-calendar.ts';
import { HOLIDAY_STRINGS } from './i18n-holiday.ts';

const storageKey = 'bot-world-cn.holiday.v1';
const changeEvent = 'bot-world-cn:holiday-change';
const zones = [
  ['', 'local'], ['Asia/Shanghai', 'shanghai'], ['Asia/Seoul', 'seoul'],
  ['America/New_York', 'newYork'], ['America/Los_Angeles', 'losAngeles'], ['UTC', 'utc'],
] as const;

// Preview belongs to this view, never to the saved calendar.
export function readHolidaySettings(raw: string | null): HolidaySettings {
  const defaults = defaultHolidaySettings();
  if (!raw) return defaults;
  try {
    const data = JSON.parse(raw);
    return {
      enabled: typeof data.enabled === 'boolean' ? data.enabled : defaults.enabled,
      regions: Array.isArray(data.regions)
        ? HOLIDAY_REGIONS.filter(region => data.regions.includes(region)) : defaults.regions,
      timeZone: zones.some(([zone]) => zone === data.timeZone) ? data.timeZone : defaults.timeZone,
      preview: null,
    };
  } catch {
    return defaults;
  }
}

let preferences: HolidaySettings | undefined;
let temporary = false;
function settings(): HolidaySettings {
  if (!preferences) {
    try { preferences = readHolidaySettings(window.localStorage.getItem(storageKey)); }
    catch { temporary = true; preferences = defaultHolidaySettings(); }
  }
  return preferences;
}

let cachedSettings: HolidaySettings | undefined;
let minute = NaN;
let offset = NaN;
let active: HolidayId | null = null;

// Render frames in the same civil minute reuse the last decision. A change
// of device offset, settings, day or clock invalidates it immediately.
export function currentHoliday(now: Date): HolidayId | null {
  const config = settings();
  const tick = Math.floor(now.getTime() / 60_000);
  const zoneOffset = config.timeZone ? 0 : now.getTimezoneOffset();
  if (config !== cachedSettings || minute !== tick || offset !== zoneOffset) {
    active = resolveHoliday(now, config);
    cachedSettings = config;
    minute = tick;
    offset = zoneOffset;
  }
  return active;
}

export function christmasPreviewSelected():boolean {return settings().enabled&&settings().preview==='christmas';}

function update(patch: Partial<HolidaySettings>) {
  preferences = { ...settings(), ...patch };
  if (!preferences.enabled) preferences.preview = null;
  if (!('preview' in patch)) {
    const { enabled, regions, timeZone } = preferences;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ enabled, regions, timeZone }));
      temporary = false;
    } catch { temporary = true; }
  }
  window.dispatchEvent(new Event(changeEvent));
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function button(label: string, action: () => void) {
  const element = node('button', label);
  element.type = 'button';
  element.onclick = action;
  return element;
}

export class HolidayMenu {
  readonly root = node('div');
  private dialog = node('dialog');
  private entry = button('', () => {
    this.sync();
    this.dialog.showModal();
  });
  private heading = node('h2');
  private close = button('', () => this.dialog.close());
  private status = node('p');
  private icon = node('canvas');
  private enabled = button('', () => update({ enabled: !settings().enabled }));
  private region = node('p');
  private buttons = HOLIDAY_REGIONS.map(key => button('', () => {
    const regions = settings().regions;
    update({ regions: regions.includes(key) ? regions.filter(r => r !== key) : [...regions, key] });
  }));
  private zone = node('select');
  private preview = node('select');
  private zoneName = node('span');
  private previewName = node('span');
  private timing = node('p');
  private hint = node('p');
  private notice = node('p');
  private stop = button('', () => {
    update({ preview: null });
    this.preview.focus();
  });
  private language?: UiLocale;
  private shown?: HolidayId | null;
  private timer: number;
  private redraw: () => void;

  constructor(redraw: () => void = () => {}) {
    this.redraw = redraw;
    this.root.className = 'bw-office-access bw-holiday';
    this.root.hidden = true;
    this.entry.className = 'bw-office-entry';
    this.entry.setAttribute('aria-haspopup', 'dialog');
    this.dialog.className = 'bw-office-dialog bw-life-dialog';
    this.dialog.onkeydown = event => event.stopPropagation();
    this.status.setAttribute('role', 'status');
    const header = node('header');
    header.append(this.heading, this.close);
    const schedule = node('section');
    const group = node('div');
    group.className = 'bw-life-grid';
    group.append(...this.buttons);
    schedule.append(this.enabled, this.timing, this.region, group);
    const options = node('section');
    for (const [name, select] of [[this.zoneName, this.zone], [this.previewName, this.preview]] as const) {
      const field = node('label');
      field.className = 'bw-office-field';
      field.append(name, select);
      options.append(field);
    }
    this.zone.onchange = () => update({ timeZone: this.zone.value });
    this.preview.onchange = () => update({ preview: HOLIDAYS.find(h => h.id === this.preview.value)?.id ?? null });
    this.stop.className = 'bw-office-primary';
    options.append(this.hint, this.stop, this.notice);
    const sample = node('div');
    sample.className = 'bw-holiday-sample';
    this.icon.width = this.icon.height = 33;
    this.icon.setAttribute('aria-hidden','true');
    sample.append(this.icon, this.status);
    this.dialog.append(header, sample, schedule, options);
    this.root.append(this.entry, this.dialog);
    window.addEventListener(changeEvent, this.changed);
    window.addEventListener('storage', this.received);
    document.addEventListener('visibilitychange', this.tick);
    // Reach the next minute boundary even when the canvas is sleeping.
    this.timer = window.setTimeout(this.schedule, 60_000 - Date.now() % 60_000);
  }

  get open() { return this.dialog.open; }

  private received = (event: StorageEvent) => {
    if (event.key !== storageKey && event.key !== null) return;
    const saved = readHolidaySettings(event.newValue);
    preferences = { ...saved, preview: saved.enabled ? settings().preview : null };
    this.changed();
  };

  private changed = () => {
    this.sync();
    this.redraw();
  };

  private tick = () => {
    if (this.shown !== currentHoliday(new Date())) this.changed();
  };

  private schedule = () => {
    this.timer = window.setTimeout(this.schedule, 60_000 - Date.now() % 60_000);
    this.tick();
  };

  private sync() {
    if (!this.language) return;
    const t = HOLIDAY_STRINGS[this.language];
    const config = settings();
    this.shown = currentHoliday(new Date());
    const mode = config.preview ? t.preview : t.today;
    const label = this.shown ? t.names[this.shown] : config.enabled ? t.none : t.off;
    this.entry.textContent = config.preview ? '✦ ' + t.preview : t.title;
    this.entry.title = t.title + ' · ' + mode + ' · ' + label;
    this.entry.setAttribute('aria-label', this.entry.title);
    this.icon.hidden = !this.shown;
    if (this.shown) {
      const ctx = this.icon.getContext?.('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 33, 33);
        paintHolidayIcon(ctx, HOLIDAY_ART[this.shown], 16.5, 16.5, 33);
      }
    }
    this.status.textContent = mode + ' · ' + label;
    this.enabled.setAttribute('aria-pressed', String(config.enabled));
    this.enabled.textContent = (config.enabled ? '✓ ' : '') + t.enabled;
    HOLIDAY_REGIONS.forEach((key, index) => {
      const pressed = config.regions.includes(key);
      this.buttons[index].setAttribute('aria-pressed', String(pressed));
      this.buttons[index].textContent = (pressed ? '✓ ' : '') + t.regions[key];
    });
    this.zone.value = config.timeZone;
    this.preview.value = config.preview ?? '';
    this.preview.disabled = !config.enabled;
    this.stop.hidden = !config.preview;
    this.notice.textContent = temporary ? t.temporary : '';
  }

  refresh(locale: UiLocale, visible = true) {
    this.root.hidden = !visible;
    if (!visible && this.open) this.dialog.close();
    if (this.language === locale) {
      this.tick();
      return;
    }
    this.language = this.root.lang = locale;
    const t = HOLIDAY_STRINGS[locale];
    this.heading.textContent = t.title;
    this.dialog.setAttribute('aria-label', t.title);
    this.close.textContent = t.close;
    this.region.textContent = t.region;
    this.timing.textContent = t.timing;
    this.zoneName.textContent = t.zone;
    this.previewName.textContent = t.preview;
    this.zone.setAttribute('aria-label', t.zone);
    this.preview.setAttribute('aria-label', t.preview);
    this.preview.title = t.previewHint;
    this.zone.replaceChildren(...zones.map(([value, key]) => new Option(t.zones[key], value)));
    this.preview.replaceChildren(new Option(t.automatic, ''), ...HOLIDAYS.map(h => new Option(t.names[h.id], h.id)));
    this.hint.textContent = t.previewHint;
    this.stop.textContent = t.stop;
    this.sync();
  }

  destroy() {
    window.clearTimeout(this.timer);
    window.removeEventListener(changeEvent, this.changed);
    window.removeEventListener('storage', this.received);
    document.removeEventListener('visibilitychange', this.tick);
    if (this.open) this.dialog.close();
    this.root.remove();
  }
}
