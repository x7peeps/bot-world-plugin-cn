import { assert, test } from 'orca/testing';
import { HOLIDAY_STRINGS } from '../shared/i18n-holiday.ts';
import { HOLIDAYS, defaultHolidaySettings } from '../shared/holiday-calendar.ts';
import { HolidayMenu, currentHoliday, readHolidaySettings } from '../shared/holiday-menu.ts';

test('holiday preferences ignore corrupt data, unknown regions and stored preview IDs', () => {
  for (const input of [null, 'x', 'null', '{}', '{"enabled":1,"regions":"US","preview":"christmas","timeZone":"fake"}']) {
    assert.deepEqual(readHolidaySettings(input), defaultHolidaySettings());
  }
  assert.deepEqual(readHolidaySettings('{"enabled":false,"regions":["KR","KR","XX"],"timeZone":"Asia/Seoul"}'),
    {enabled:false,regions:['KR'],timeZone:'Asia/Seoul',preview:null});
  assert.deepEqual(readHolidaySettings('{"regions":[]}').regions, []);
});

class Control {
  tag: string;
  open = false;
  hidden = false;
  disabled = false;
  value = '';
  textContent = '';
  title = '';
  children: Control[] = [];
  attrs: Record<string,string> = {};
  constructor(tag: string) { this.tag = tag; }
  append(...nodes: Control[]) { this.children.push(...nodes); }
  replaceChildren(...nodes: Control[]) { this.children = nodes; }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  focus() {}
  remove() {}
  all(tag: string): Control[] {
    return [...(this.tag === tag ? [this] : []), ...this.children.flatMap(child => child.all(tag))];
  }
  onclick!: () => void;
  onchange!: () => void;
}

test('holiday menu updates open controls, clears preview, respects storage events and works offline', () => {
  const g = globalThis as Record<string,unknown>;
  const saved = {window:g.window, document:g.document, Option:g.Option};
  let writes = 0, reads = 0, raw = '', redraws = 0, blocked = false, cleaned = false;
  const host = Object.assign(new EventTarget(), {
    localStorage: {
      getItem() { reads++; return raw; },
      setItem(_key: string, data: string) {
        if (blocked) throw Error('denied');
        writes++; raw = data;
      },
    },
    setTimeout() { return 1; },
    clearTimeout() { cleaned = true; },
  });
  const doc = Object.assign(new EventTarget(), {createElement: (tag: string) => new Control(tag)});
  const OptionMock = class extends Control {
    constructor(text:string,value:string){super('option');this.textContent=text;this.value=value;}
  };
  Object.assign(g, {window:host, document:doc, Option:OptionMock});
  let menu: HolidayMenu | undefined;
  try {
    menu = new HolidayMenu(() => redraws++);
    menu.refresh('zh-CN');
    const root = menu.root as unknown as Control;
    const [open, , enabled, china, , , , stop] = root.all('button');
    open.onclick();
    assert.ok(menu.open);
    const [zone, preview] = root.all('select');
    zone.value = 'UTC';
    zone.onchange();
    china.onclick();
    assert.equal(writes,2);
    assert.ok(!readHolidaySettings(raw).regions.includes('CN'));
    const at = new Date('2026-12-21T23:59:59Z');
    const windowStart = new Date('2026-12-22T00:00:00Z');
    assert.equal(currentHoliday(at),null);
    const before = reads;
    for (let frame=0;frame<1000;frame++) assert.equal(currentHoliday(windowStart),'christmas');
    assert.equal(reads,before);
    assert.equal(currentHoliday(new Date('2026-12-26T00:00:00Z')),null);
    preview.value = 'seollal';
    preview.onchange();
    assert.equal(writes,2);
    assert.equal(currentHoliday(at),'seollal');
    for (const locale of ['en','ko','zh-CN'] as const) {
      menu.refresh(locale);
      const t = HOLIDAY_STRINGS[locale];
      assert.equal(root.all('dialog')[0].attrs['aria-label'],t.title);
      assert.ok(open.title.includes(t.names.seollal));
      assert.equal(preview.value,'seollal');
      assert.equal(zone.value,'UTC');
      assert.deepEqual(preview.children.map(o=>o.textContent),[t.automatic,...HOLIDAYS.map(h=>t.names[h.id])]);
      assert.equal(stop.hidden,false);
    }
    stop.onclick();
    assert.equal(currentHoliday(at),null);
    assert.ok(stop.hidden);
    preview.value = 'christmas';
    preview.onchange();
    enabled.onclick();
    assert.equal(currentHoliday(windowStart),null);
    assert.ok(preview.disabled);
    assert.ok(!raw.includes('christmas'));
    host.dispatchEvent(Object.assign(new Event('storage'), {key:null,newValue:null}));
    assert.ok(!preview.disabled);
    blocked = true;
    enabled.onclick();
    assert.equal(currentHoliday(windowStart),null);
    assert.ok(root.all('p').some(p=>p.textContent===HOLIDAY_STRINGS['zh-CN'].temporary));
    assert.ok(redraws>0);
    menu.refresh('ko',false);
    assert.ok(!menu.open);
    assert.ok(root.hidden);
  } finally {
    host.dispatchEvent(Object.assign(new Event('storage'), {key:null,newValue:null}));
    menu?.destroy();
    Object.assign(g,saved);
  }
  assert.ok(cleaned);
});
