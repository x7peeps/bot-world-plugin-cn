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
  private workers = new Map<string,WorkingDisplay>();

  sync(snapshot: WorldSnapshot, enabled: boolean): void {
    this.bots.clear();
    this.workers.clear();
    this.enabled = enabled;
    if (!enabled) return;
    for (const bot of Object.values(snapshot.bots)) {
      if (bot.status.kind !== 'Working' || bot.paused) continue;
      const film = classifyStudioWork(bot.status.tool ?? bot.currentTool,bot.currentTaskTitle,bot.specialty);
      this.bots.set(bot.id,{film,offset:offsetFor(bot.id)});
    }
    for (const w of Object.values(snapshot.workers)) {
      if (studioAssistantIntent(w) !== 'working') continue;
      const film = classifyStudioWork(w.toolName,w.taskTitle);
      this.workers.set(w.dispatchId,{film,offset:offsetFor(w.dispatchId)});
    }
  }

  playback(layout: StageLayout, assistants: readonly StudioAssistantActor[], activity: OfficeBreakVisual | null,
    clockMs: number, reduced: boolean): StudioScreenPlayback[] {
    if (!this.enabled || !layout.officeInteractions) return [];
    const results: StudioScreenPlayback[] = [];
    const active = new Map(this.bots);
    const tick = Math.floor(Math.max(0,clockMs)/STUDIO_SCREEN_TICK_MS);
    // At most one participant per real parent screen. Stable priority: the pet then the first seated assistant by ID.
    const seated = assistants.filter(a => a.phase==='working').sort((a,b)=>a.id.localeCompare(b.id));
    for (const a of seated) {
      if (active.has(a.parentBotId) || !layout.botDesks.get(a.parentBotId)?.screen) continue;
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
    if (activity?.phase==='action' && !active.has(activity.botId) && (activity.kind==='slack' || activity.kind==='nap')) {
      const screen=layout.botDesks.get(activity.botId)?.screen;
      if (screen && screen.every((v,i)=>v===activity.screen?.[i])) {
        const p=activity.progress, t=activity.time;
        const isGame=activity.kind==='slack';
        const frame=reduced ? 5 : isGame ? Math.floor(t*7)%STUDIO_SCREEN_FRAMES
          : p<.31 ? Math.min(6,Math.floor(p*21)) : p<.82 ? 8 : Math.min(11,10+Math.floor((p-.82)*12));
        results.push({seat:activity.botId,screen,film:isGame ? 'game' : 'lock',
          frame,opacity:reduced ? .94 : Math.min(.96,.78+p*3,Math.max(0,(1-p)*7))});
      }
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
