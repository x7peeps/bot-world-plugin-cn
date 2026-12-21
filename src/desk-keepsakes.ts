import { isSafeKey, toPlainSafeRecord, type BotState } from './types.ts';

export const DESK_KEEPSAKE_STORAGE_KEY = 'bot-world:desk-keepsakes:v1';
export const DESK_KEEPSAKE_IDS = [
  'duck', 'keyboard', 'camera', 'film', 'headphones', 'record', 'toolbox',
  'router', 'lens', 'notes', 'palette', 'swatch', 'cup', 'sprout',
] as const;
export type DeskKeepsake = typeof DESK_KEEPSAKE_IDS[number];
export const MAX_DESK_KEEPSAKES = 512;

const allowed = new Set<string>(DESK_KEEPSAKE_IDS);
export function isValidDeskKeepsake(value:unknown):value is DeskKeepsake {
  return typeof value==='string'&&allowed.has(value);
}
const pools: ReadonlyArray<readonly [RegExp, readonly DeskKeepsake[]]> = [
  [/视频|剪辑|摄像|摄影|分镜|素材|영상|편집|ffmpeg|video|film|camera|motion|render/i, ['camera','film']],
  [/音乐|音频|播客|配音|作曲|声效|混音|음악|오디오|music|audio|suno|podcast|sound/i, ['headphones','record']],
  [/运维|部署|网络|监控|云平台|운영|배포|sre|devops|infra|router|deploy|on.call|cloud|network/i, ['toolbox','router']],
  [/情报|检索|调查|审计|搜索|分析|漏洞|安全|보안|분석|security|research|intel|review|audit|cve/i, ['lens','notes']],
  [/设计|审美|画图|美术|插画|平面|视觉|配色|디자인|시각|figma|design|sketch|brand|illustrat/i, ['palette','swatch']],
  [/代码|研发|编程|程序|构建|开发|修复|개발|코드|typescript|javascript|python|program|cod(e|ing)|engineer|compile/i, ['duck','keyboard']],
];
const neutral: readonly DeskKeepsake[] = ['cup','sprout','duck','notes'];
const validKey = (key: string): boolean => isSafeKey(key) && key.length <= 128 && !/[\x00-\x1f\x7f]/.test(key);

export function sanitizeDeskKeepsakes(raw: unknown): Record<string, DeskKeepsake> {
  const clean = new Map<string, DeskKeepsake>();
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, item] of Object.entries(raw)) {
      if (clean.size >= MAX_DESK_KEEPSAKES) break;
      if (validKey(key) && isValidDeskKeepsake(item)) clean.set(key, item);
    }
  }
  return toPlainSafeRecord(clean);
}

export function chooseDeskKeepsake(bot: Pick<BotState,'id'|'name'|'specialty'|'currentTool'|'currentTaskTitle'>): DeskKeepsake {
  // Specific recent work wins over the broader role label; never store the source text.
  const source = [bot.currentTaskTitle, bot.currentTool, bot.specialty, bot.name];
  let pool = neutral;
  for (const part of source) {
    const match = part && pools.find(([pattern]) => pattern.test(part));
    if (match) { pool = match[1]; break; }
  }
  // Seeded luck per stable identity: reproducible even if a first storage write must retry.
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(`desk:v1:${bot.id}`)) hash = Math.imul(hash ^ byte, 16777619);
  hash ^= hash >>> 16;
  return pool[(hash >>> 0) % pool.length];
}

/** An initial award is immutable. Pausing, doing a different job or moving desks cannot re-roll it. */
export function awardDeskKeepsakes(
  saved: Readonly<Record<string, DeskKeepsake>>, bots: Readonly<Record<string, BotState>>,
): Readonly<Record<string, DeskKeepsake>> {
  let result: Map<string, DeskKeepsake> | undefined;
  let count = Object.keys(saved).length;
  for (const [key, bot] of Object.entries(bots)) {
    if (!validKey(key) || bot.id !== key || Object.hasOwn(saved,key)) continue;
    if (count >= MAX_DESK_KEEPSAKES) break;
    result ??= new Map(Object.entries(saved));
    result.set(key, chooseDeskKeepsake(bot));
    count++;
  }
  return result ? toPlainSafeRecord(result) : saved;
}

export function visibleDeskKeepsakes(
  saved: Readonly<Record<string, DeskKeepsake>>, bots: Readonly<Record<string, BotState>>,
): Record<string, DeskKeepsake> {
  return toPlainSafeRecord(new Map(Object.keys(bots)
    .filter((key) => Object.hasOwn(saved,key))
    .map((key) => [key, saved[key]] as const)));
}
