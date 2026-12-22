import { paintHolidayIcon, type HolidayTheme } from './holiday-art.ts';
import type { OfficeScreen } from './assets-catalog.ts';
import type { ViewportTransform } from './camera.ts';
import type { StageLayout } from './motion.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';
import type { StudioAssistantActor } from './studio-assistants.ts';
import { studioAssistantIntent } from './studio-assistants.ts';
import type { ThemeId, WorldSnapshot } from '../src/types.ts';

export const STUDIO_SCREEN_ATLAS = '../assets/themes/startup_office/screen-atlas.png';
export const STUDIO_SCREEN_FILMS = ['code','research','writing','media','design','ops','general','dashboard','game','lock'] as const;
export const STUDIO_SCREEN_W = 64, STUDIO_SCREEN_H = 28, STUDIO_SCREEN_FRAMES = 12;
export const STUDIO_SCREEN_TICK_MS = 240;
export const STUDIO_IDLE_LOCK_MS = 60_000;
type Film = typeof STUDIO_SCREEN_FILMS[number];
type WorkFilm = Exclude<Film,'game'|'lock'|'dashboard'>;
export type StudioScreenPlayback = { seat: string | null; screen: OfficeScreen; film: Film; frame: number; opacity: number };
// Authoritative color tokens read by the offline atlas builder. Each large work icon
// uses a different shape as well as color. Nothing here can contain a task string.
const WORK_INK:Readonly<Record<Film,readonly [string,string]>>={
  code:['#17382d','#a3e9ba'],
  research:['#143845','#aeeaf5'],
  writing:['#40312a','#ffe2ae'],
  media:['#401f33','#f6a6c2'],
  design:['#342448','#d8bcff'],
  ops:['#203252','#8ecbfd'],
  general:['#383622','#e6dd9f'],
  dashboard:['#1c3641','#a6dbe0'],
  game:['#312449','#f9d993'],
  lock:['#152438','#a8c6e7'],
};
export function studioFilmInk(kind:Film):readonly [string,string] {return WORK_INK[kind];}
type WorkingDisplay = { film: WorkFilm; offset: number };

const bands: ReadonlyArray<readonly [WorkFilm, RegExp]> = [
  ['media', /视频|剪辑|摄影|分镜|音频|作曲|混音|配音|音乐|播客|영상|편집|음악|오디오|\b(video|film|media|camera|ffmpeg|audio|sound|music|podcast|transcri[a-z]*)\b/i],
  ['design', /设计|视觉|配色|插画|美术|原型|디자인|시각|\b(figma|design|sketch|palette|illustrat[a-z]*|imagegen|mockup|image[ _-]gen)\b/i],
  ['ops', /运维|部署|网络|监控|基础设施|云平台|인프라|운영|배포|\b(ops|sre|devops|infra|deploy[a-z]*|terraform|kubernetes|cloud|monitor[a-z]*|incident)\b/i],
  ['code', /代码|开发|编程|程序|调试|脚本|构建|개발|코드|\b(code|coding|program[a-z]*|typescript|javascript|python|compile|debug[a-z]*|refactor[a-z]*|apply[ _-]patch)\b/i],
  ['writing', /撰写|写作|文案|起草|笔记|润色|编辑稿|排版|文档|稿件|문서|작성|\b(write|writing|draft[a-z]*|edit[a-z]*[ _-]doc|document[a-z]*|proofread[a-z]*|copywriting|article|text)\b/i],
  ['research', /研究|检索|搜索|资料|调研|调查|查找|审阅|情报|审计|정보|검색|분석|\b(search[a-z]*|query|look[ _-]?up|research[a-z]*|browse[a-z]*|review[a-z]*|intel|audit[a-z]*|inspect[a-z]*)\b/i],
];

export function classifyStudioWork(tool?: string | null, title?: string | null, role?: string | null): WorkFilm {
  for (const signal of [tool,title,role]) {
    if (!signal) continue;
    // Classification is local; the renderer receives only the returned enum.
    const kind = bands.find(([,pattern]) => pattern.test(signal.slice(0,180).replace(/[_./-]/g,' ')));
    if (kind) return kind[0];
  }
  if (tool && /(?:^|[_ -])(read|find|list|grep)(?:[_ -]|$)/i.test(tool)) return 'research';
  return 'general';
}

function offsetFor(id: string): number {
  let n=2166136261;
  for (let i=0;i<id.length;i++) n=Math.imul(n ^ id.charCodeAt(i),16777619);
  return ((n ^ (n >>> 16)) >>> 0) % STUDIO_SCREEN_FRAMES;
}

export function canUseStudioScreens(themeId: ThemeId, connected: boolean, presentation: boolean): boolean {
  return themeId==='startup_office' && connected && presentation;
}

// Input stores only film names and stable offsets, never a prompt, task title, tool invocation, or file path.
export class StudioScreens {
  private enabled = false;
  private bots = new Map<string,WorkingDisplay>();
  private reserved = new Set<string>();
  private idle = new Map<string,{since:number; activity:number|null; slot:number}>();
  nextLockAt = Infinity;
  private workers = new Map<string,WorkingDisplay>();

  sync(snapshot: WorldSnapshot, enabled: boolean): void {
    this.bots.clear();
    this.workers.clear();
    this.reserved.clear();
    this.enabled = enabled;
    if (!enabled) { this.idle.clear(); this.nextLockAt = Infinity; return; }
    for (const bot of Object.values(snapshot.bots)) {
      const state = monitorStateForBot(bot);
      if (state === 'off' || state === 'needsOwner' || state === 'error') this.reserved.add(bot.id);
      if (state !== 'working' || bot.status.kind !== 'Working') continue;
      const film = classifyStudioWork(bot.status.tool ?? bot.currentTool,null,bot.specialty);
      this.bots.set(bot.id,{film,offset:offsetFor(bot.id)});
    }
    for (const w of Object.values(snapshot.workers)) {
      if (studioAssistantIntent(w) !== 'working') continue;
      const film = classifyStudioWork(w.toolName);
      this.workers.set(w.dispatchId,{film,offset:offsetFor(w.dispatchId)});
    }
  }

  // Use monotonic local time, not the age of a task or the host clock. An
  // arrival or a real activity change starts a fresh minute of standby.
  lockedSeats(layout:StageLayout, snapshot:WorldSnapshot, away:ReadonlySet<string>,
      films:readonly StudioScreenPlayback[], now:number): ReadonlySet<string> {
    const locked = new Set(away);
    const active = new Set(films.map(f=>f.seat));
    this.nextLockAt = Infinity;
    for (const id of this.idle.keys()) if (!layout.botDesks.has(id)) this.idle.delete(id);
    for (const [id,desk] of layout.botDesks) {
      const bot = snapshot.bots[id];
      if (!desk.screen || away.has(id) || active.has(id) || bot?.status.kind!=='Idle') {
        this.idle.delete(id);
        continue;
      }
      let timer = this.idle.get(id);
      if (!timer || timer.activity!==bot.lastActivityAt || timer.slot!==desk.slot || timer.since>now) {
        timer = {since:now,activity:bot.lastActivityAt,slot:desk.slot};
        this.idle.set(id,timer);
      }
      const deadline = timer.since+STUDIO_IDLE_LOCK_MS;
      if (now>=deadline) locked.add(id);
      else this.nextLockAt = Math.min(this.nextLockAt,deadline);
    }
    return locked;
  }

  playback(layout: StageLayout, assistants: readonly StudioAssistantActor[], activity: OfficeBreakVisual | readonly OfficeBreakVisual[] | null,
    clockMs: number, reduced: boolean, away?: ReadonlySet<string>): StudioScreenPlayback[] {
    if (!this.enabled || !layout.officeInteractions) return [];
    const results: StudioScreenPlayback[] = [];
    const active = new Map(this.bots);
    away?.forEach(id=>active.delete(id));
    const tick = Math.floor(Math.max(0,clockMs)/STUDIO_SCREEN_TICK_MS);
    // At most one participant per real parent screen. Stable priority: the pet then the first seated assistant by ID.
    const seated = assistants.filter(a => a.phase==='working').sort((a,b)=>a.id.localeCompare(b.id));
    for (const a of seated) {
      if (away?.has(a.parentBotId) || this.reserved.has(a.parentBotId) || active.has(a.parentBotId) || !layout.botDesks.get(a.parentBotId)?.screen) continue;
      const w = this.workers.get(a.id);
      if (!w) continue;
      active.set(a.parentBotId,w);
    }
    for (const [seat,display] of active) {
      const screen=layout.botDesks.get(seat)?.screen;
      if (!screen) continue;
      results.push({seat,screen,film:display.film,frame:reduced ? 4 : (tick+display.offset)%STUDIO_SCREEN_FRAMES,opacity:.92});
    }
    // The owner desk is a generic studio dashboard when there is actual activity. It is not a fictitious worker.
    if (active.size>0) {
      results.push({seat:null,screen:layout.officeInteractions.bossScreen,film:'dashboard',
        frame:reduced ? 4 : (Math.floor(tick/2)+2)%STUDIO_SCREEN_FRAMES,opacity:.92});
    }
    const visits=(Array.isArray(activity)?activity:(activity?[activity]:[])) as readonly OfficeBreakVisual[];
    for(const v of visits){
      if(v.phase!=='action'||away?.has(v.botId)||this.reserved.has(v.botId)||active.has(v.botId)||
        (v.kind!=='slack'&&v.kind!=='nap'))continue;
      const screen=layout.botDesks.get(v.botId)?.screen;
      if(!screen||!screen.every((value,i)=>value===v.screen?.[i]))continue;
      const p=v.progress, t=v.time, isGame=v.kind==='slack';
      const frame=reduced ? 5 : isGame ? Math.floor(t*7)%STUDIO_SCREEN_FRAMES
        : p<.31 ? Math.min(6,Math.floor(p*21)) : p<.82 ? 8 : Math.min(11,10+Math.floor((p-.82)*12));
      results.push({seat:v.botId,screen,film:isGame?'game':'lock',frame,
        opacity:reduced?.94:Math.min(.96,.78+p*3,Math.max(0,(1-p)*7))});
    }
    return results;
  }
}

export function paintStudioScreens(ctx: CanvasRenderingContext2D, atlas: CanvasImageSource,
  playback: readonly StudioScreenPlayback[], view: ViewportTransform, width: number, height: number,
  filter?: ReadonlySet<string> | null): void {
  if (!playback.length || view.scale <= 0) return;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for (const p of playback) {
    const [dx,dy,dw,dh]=p.screen;
    const x=view.originX+dx*view.scale, y=view.originY+dy*view.scale, w=dw*view.scale, h=dh*view.scale;
    if (x>=width || y>=height || x+w<=0 || y+h<=0 || w<3 || h<2 || p.opacity<=0) continue;
    ctx.save();
    if (filter && p.seat!==null && !filter.has(p.seat)) ctx.globalAlpha *= .24;
    ctx.globalAlpha *= p.opacity;
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.drawImage(atlas,p.frame*STUDIO_SCREEN_W,STUDIO_SCREEN_FILMS.indexOf(p.film)*STUDIO_SCREEN_H,
      STUDIO_SCREEN_W,STUDIO_SCREEN_H,x,y,w,h);
    ctx.restore();
  }
  ctx.restore();
}

// Off takes priority over the lock. A lock takes priority over all powered states.
export type WorkMonitorState = 'off' | 'locked' | 'working' | 'idle' | 'needsOwner' | 'error';

export interface PetalMonitorState {
  seat: string | null;
  screen: OfficeScreen;
  state: WorkMonitorState;
  frame: number;
}

export function monitorStateForStatus(kind: string | null | undefined): WorkMonitorState {
  if (kind === 'Paused' || kind == null) return 'off';
  if (kind === 'Working') return 'working';
  if (kind === 'Error') return 'error';
  if (kind === 'NeedsOwner') return 'needsOwner';
  return 'idle';
}

export function monitorStateForBot(
  bot: { status?: { kind?: string | null } | null } | null | undefined,
): WorkMonitorState {
  return monitorStateForStatus(bot?.status?.kind);
}

// Resolve every physical screen once, including desks left behind after a move.
export function petalMonitorStates(
  layout: StageLayout,
  snapshot: WorldSnapshot,
  clockMs: number,
  reduced: boolean,
  playback: readonly StudioScreenPlayback[] = [],
  locked?: ReadonlySet<string>,
  sleepOff?: ReadonlySet<string>,
): PetalMonitorState[] {
  if (!layout.officeInteractions) return [];
  const tick = Math.floor(Math.max(0, Number.isFinite(clockMs) ? clockMs : 0) / STUDIO_SCREEN_TICK_MS);
  const seats = new Map<OfficeScreen, string>();
  for (const [seat, desk] of layout.botDesks) {
    if (desk.screen) seats.set(desk.screen, seat);
  }
  return layout.officeInteractions.screens.map(screen => {
    const seat = seats.get(screen) ?? null;
    let state: WorkMonitorState = seat && snapshot.runtime.connected ? monitorStateForBot(snapshot.bots[seat]) : 'off';
    if(seat&&sleepOff?.has(seat))state='off';
    else if (seat && state!=='off' && locked?.has(seat)) state='locked';
    if (state === 'idle' && playback.some(p => p.seat === seat && p.film !== 'game' && p.film !== 'lock')) {
      state = 'working';
    }
    return {
      seat, screen, state,
      frame: reduced || !seat || state === 'off' ? 0 : (tick + offsetFor(seat)) % STUDIO_SCREEN_FRAMES,
    };
  });
}

function paintWorkingFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: number,
): void {
  ctx.fillStyle = '#123b34';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2c5a4f';
  ctx.fillRect(x, y, w, Math.max(1, h * 0.16));
  ctx.fillStyle = '#a3e9ba';
  const lineH = Math.max(1, h * 0.1);
  for (let row = 0; row < 4; row++) {
    const cursor = (frame + row) % 4;
    const lineW = w * (0.32 + ((row + frame) % 3) * 0.14);
    ctx.fillRect(x + w * 0.12, y + h * (0.28 + row * 0.15), lineW, lineH);
    if (row === cursor) {
      ctx.fillStyle = '#f4f8ff';
      ctx.fillRect(x + w * 0.12 + lineW + Math.max(1, w * 0.03), y + h * (0.28 + row * 0.15), Math.max(1.5, w * 0.04), lineH);
      ctx.fillStyle = '#a3e9ba';
    }
  }
}

// The authored screens are about 41 x 18 design pixels. Use a fixed grid so
// even the smallest windows scale with their own glass and never leak text.
function paintPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  state: WorkMonitorState, frame: number, holiday?: HolidayTheme): void {
  function box(ink: string, left: number, top: number, width: number, height: number) {
    ctx.fillStyle = ink;
    ctx.fillRect(x + w * left/40, y + h * top/18, w * width/40, h * height/18);
  }
  if (state === 'off') {
    box('#020306', 0,0,40,18);
    return;
  }
  if (state === 'locked') {
    // Draw an opaque sleeping panel even before the film atlas is ready.
    box('#10182e',0,0,40,18);
    const pulse = 1-Math.abs(6-frame)/6;
    const lockLeft = 14+Math.round(2*pulse);
    const ink = `rgba(190,216,255,${.65+.3*pulse})`;
    box(ink,lockLeft+3,2,5,2);
    box(ink,lockLeft+1,4,2,4);
    box(ink,lockLeft+8,4,2,4);
    box(ink,lockLeft,8,11,7);
    box('#273350',lockLeft+4,9,3,3);
    box('#273350',lockLeft+5,12,1,2);
    // Keep the padlock intact. The two side bays each have 11 x 12 pixels.
    if (holiday) {
      if (holiday.id === 'christmas') {
        for (const [cx,cy] of [[6,9],[33,7]]) {
          box(holiday.light,cx-4,cy-1,9,2);
          box(holiday.light,cx-1,cy-4,2,9);
          for (const dx of [-3,2]) for (const dy of [-3,2]) box('#92e1ff',cx+dx,cy+dy,2,2);
        }
      } else {
        paintHolidayIcon(ctx, holiday, x+w*.17, y+h*.5, Math.min(w*.27,h*.72));
        box(holiday.accent,32,4,2,7);
        box(holiday.accent,30,6,6,2);
        box(holiday.secondary,28,12,2,2);
      }
    } else {
      box('#6478ae',6,8,2,2);
      box('#6478ae',31,5,2,2);
    }
    box(ink,36,15,3,2);
    return;
  }
  if (state === 'working') {
    // Brighten the film without replacing the work-specific icon. Moving
    // segments and a steady green power light also survive a missing atlas.
    box('rgba(81,255,202,0.18)', 0,0,40,18);
    box('#0a6554', 0,16,40,2);
    box('#89ffbc', 1 + 2*frame,16,10,2);
    box('#d6fff2', 36,15,3,3);
    return;
  }
  if (state === 'idle') {
    // Blue desktop, shortcuts, pale stepped clouds and a quiet dock.
    box('#4788ca', 0,0,40,18);
    box('#76c8ee', 0,8,40,7);
    box('#afe8fc', 0,12,40,3);
    const drift=Math.floor(frame/3);
    box('#eaffff', 21+drift,5,11,2);
    box('#eaffff', 24+drift,3,5,2);
    box('#bceeff', 13,9,7,2);
    box('#fff1ae', 2,2,4,3);
    box('#eaffff', 2,7,4,3);
    box('#20467f', 0,15,40,3);
    for (let i=0; i<4; i++) box('#acdfff', 12+i*4,16,2,1);
    box(frame < 6 ? '#f0ffff' : '#63e8ff', 36,15,3,3);
    return;
  }
  // Two different system dialogs. A warning triangle + waiting progress
  // versus a broken red window with a cross, diagnostic bars and scan tears.
  const fatal = state === 'error';
  const bright = fatal ? '#ffedf2' : '#fff4bc';
  const accent = fatal ? '#ff4561' : '#ffc138';
  const ink = fatal ? '#570d2c' : '#613407';
  box(fatal ? '#b51136' : '#c16a0a', 0,0,40,18);
  box(ink, 4,2,33,15);
  box(accent, 3,1,33,3);
  box(bright, 32,2,2,1);
  if (fatal) {
    for (let i=0; i<7; i++) {
      box(bright, 7+i,6+i,2,2);
      box(bright, 13-i,6+i,2,2);
    }
    box(bright, 18,6,13,2);
    for (const left of [18,21,25,27,31]) box(accent, left,10,1,3);
    box('#ff8293', 0,4 + frame%5,6,1);
    box('#ff8293', 29,14 - frame%4,11,1);
    box('#ff4561', 1,15,13,2);
  } else {
    for (let i=0; i<5; i++) box(accent, 10-i,5+i*2,2+i*2,2);
    box(ink, 10,8,2,3);
    box(ink, 10,12,2,2);
    box(bright, 18,6,14,2);
    box('#ac6d18', 18,10,15,3);
    box(accent, 18,10,8,3);
    box(frame%6 < 3 ? bright : '#dc8d19', 26,10,2,3);
  }
}

export interface PaintPetalMonitorOptions {
  holiday?: HolidayTheme;
  /** True when the working film atlas has already been painted on these glass rects. */
  workingFilmsPainted?: boolean;
}

export function paintPetalMonitors(
  ctx: CanvasRenderingContext2D,
  monitors: readonly PetalMonitorState[],
  view: ViewportTransform,
  width: number,
  height: number,
  filter?: ReadonlySet<string> | null,
  options?: PaintPetalMonitorOptions,
): void {
  if (!monitors.length || view.scale <= 0) return;
  ctx.save();
  for (const monitor of monitors) {
    const [dx, dy, dw, dh] = monitor.screen;
    const x = view.originX + dx * view.scale;
    const y = view.originY + dy * view.scale;
    const w = dw * view.scale;
    const h = dh * view.scale;
    if (x >= width || y >= height || x + w <= 0 || y + h <= 0 || w < 3 || h < 2) continue;
    ctx.save();
    if (filter && monitor.state !== 'off' && monitor.state !== 'locked' && monitor.seat !== null && !filter.has(monitor.seat)) ctx.globalAlpha *= 0.24;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (monitor.state === 'working' && !options?.workingFilmsPainted) {
      paintWorkingFallback(ctx, x, y, w, h, monitor.frame);
    }
    paintPanel(ctx, x, y, w, h, monitor.state, monitor.frame, options?.holiday);
    ctx.restore();
  }
  ctx.restore();
}
