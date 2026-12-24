import {
  CHARACTER_SIT_SPRITE_PATHS,
  CHARACTER_SPRITE_PATHS,
  type CharacterId,
  POOL_CHARACTER_IDS,
  THEME_BG_PATHS,
  type ThemeId,
  type UiLocale,
  isPoolCharacterId,
  isValidCharacterId,
  isValidThemeId,
} from '../src/types.ts';
import {
  CHARACTER_TEXTS,
  type CharacterTextSpec,
  type LandmarkKind,
  pickLocale,
  tStrings,
} from './i18n.ts';

export type CharacterSpec = {
  id: CharacterId;
  displayName: string;
  shortName: string;
  roleHint: string;
  spritePath: string;
  scale: number;
  anchor: [number, number];
};

export type Landmark = {
  x: number;
  y: number;
  label: string;
};

export type BotDeskSlot = {
  slot: number;
  x: number;
  y: number;
  facing: 'left' | 'right';
  workerOffset: [number, number];
};

export type OverflowGrid = {
  originX: number;
  originY: number;
  stepX: number;
  stepY: number;
  cols: number;
};

export type OfficePoint = readonly [number, number];

export type OfficeScreen = readonly [x: number, y: number, width: number, height: number];
export type OfficeZoneInteraction = 'tea' | 'sofa' | 'stretch' | 'books' | 'cycle' | 'arcade' | 'dumbbell' | 'yoga';
export type OfficeInteractionSpot = { foot: OfficePoint; prop: OfficePoint; detail: OfficePoint; laneY?: number; hostFoot?: OfficePoint };
export type OfficeInteractions = {
  /** Display surface coordinates in seat order, including overflow, excluding bezels. */
  screens: readonly OfficeScreen[];
  bossScreen: OfficeScreen;
  keepsakePoints?: readonly OfficePoint[];
  fixtures?: import('./office-fixture-placement.ts').OfficeFixturePlacements;
  treeAnchor?: OfficePoint|null;
  spots: Readonly<Record<OfficeZoneInteraction, OfficeInteractionSpot>>;
};

export type OfficeNavigation = {
  spineX: number;
  upperLaneY: number;
  storageDivider?: { innerSpineX: number; lowerLaneY: number };
  floorObstacles?: readonly (readonly [number,number,number,number])[];
  workLanes: readonly number[];
  activity: readonly OfficePoint[];
  living: readonly OfficePoint[];
};

export type ThemeConfig = {
  id: ThemeId;
  name: string;
  bgPath: string;
  designSize: [number, number];
  bossDesk: Landmark;
  officeDoor: Landmark;
  automationBoard: Landmark;
  botDesks: readonly BotDeskSlot[];
  overflowGrid: OverflowGrid;
  designedOverflow?: readonly OfficePoint[];
  officeNavigation?: OfficeNavigation;
  officeInteractions?: OfficeInteractions;
};

const CHARACTER_BASE_GEOMETRY: Readonly<
  Record<CharacterId, { scale: number; anchor: [number, number] }>
> = Object.freeze({
  ddochi: { scale: 1.0, anchor: [0.5, 0.9] },
  security: { scale: 1.0, anchor: [0.5, 0.9] },
  iac: { scale: 1.0, anchor: [0.5, 0.9] },
  cloud_ops: { scale: 1.0, anchor: [0.5, 0.9] },
  cost: { scale: 1.0, anchor: [0.5, 0.9] },
  internal_tools: { scale: 1.0, anchor: [0.5, 0.9] },
  personal_assist: { scale: 1.0, anchor: [0.5, 0.9] },
  cve: { scale: 1.0, anchor: [0.5, 0.9] },
  doc_review: { scale: 1.0, anchor: [0.5, 0.9] },
  bot_world: { scale: 1.0, anchor: [0.5, 0.9] },
  worker_helper: { scale: 0.72, anchor: [0.5, 0.9] },
});

function buildCharacterSpecs(locale: UiLocale): Readonly<Record<CharacterId, CharacterSpec>> {
  const texts = pickLocale(CHARACTER_TEXTS, locale);
  const entries = (Object.keys(CHARACTER_BASE_GEOMETRY) as CharacterId[]).map((id) => {
    const geom = CHARACTER_BASE_GEOMETRY[id];
    const txt = texts[id];
    const spec: CharacterSpec = {
      id,
      displayName: txt.displayName,
      shortName: txt.shortName,
      roleHint: txt.roleHint,
      spritePath: CHARACTER_SPRITE_PATHS[id],
      scale: geom.scale,
      anchor: geom.anchor,
    };
    return [id, spec] as const;
  });
  return Object.freeze(Object.fromEntries(entries) as Record<CharacterId, CharacterSpec>);
}

const CHARACTER_SPECS_BY_LOCALE: Readonly<
  Record<UiLocale, Readonly<Record<CharacterId, CharacterSpec>>>
> = Object.freeze({
  en: buildCharacterSpecs('en'),
  ko: buildCharacterSpecs('ko'),
  'zh-CN': buildCharacterSpecs('zh-CN'),
});

export const CHARACTER_SPECS: Readonly<Record<CharacterId, CharacterSpec>> =
  CHARACTER_SPECS_BY_LOCALE.en;

export function getCharacterSpecs(
  locale: UiLocale = 'en'
): Readonly<Record<CharacterId, CharacterSpec>> {
  return pickLocale(CHARACTER_SPECS_BY_LOCALE, locale);
}

export function getCharacterSpec(
  id: CharacterId,
  locale: UiLocale = 'en'
): CharacterSpec {
  const specs = getCharacterSpecs(locale);
  return specs[id] ?? specs.ddochi;
}

export function resolveCharacterText(
  id: CharacterId,
  locale: UiLocale = 'en'
): CharacterTextSpec {
  const texts = pickLocale(CHARACTER_TEXTS, locale);
  return texts[id] ?? texts.ddochi;
}

const NAME_OVERRIDES = new Map<string, CharacterId>([
  ['ops lead', 'ddochi'],
  ['coordinator', 'ddochi'],
  ['총괄', 'ddochi'],
  ['보안', 'security'],
  ['security', 'security'],
  ['iac', 'iac'],
  ['클라우드 운영', 'cloud_ops'],
  ['cloud ops', 'cloud_ops'],
  ['cloud_ops', 'cloud_ops'],
  ['비용', 'cost'],
  ['cost', 'cost'],
  ['사내 도구', 'internal_tools'],
  ['internal tools', 'internal_tools'],
  ['internal_tools', 'internal_tools'],
  ['업무 보조', 'personal_assist'],
  ['personal assist', 'personal_assist'],
  ['personal_assist', 'personal_assist'],
  ['cve', 'cve'],
  ['문서 리뷰', 'doc_review'],
  ['doc review', 'doc_review'],
  ['doc_review', 'doc_review'],
  ['봇 월드', 'bot_world'],
  ['bot world', 'bot_world'],
  ['bot-world', 'bot_world'],
  ['bot_world', 'bot_world'],
  ['总管', 'ddochi'],
  ['协调', 'ddochi'],
  ['安全', 'security'],
  ['成本', 'cost'],
  ['工具', 'internal_tools'],
  ['助理', 'personal_assist'],
  ['助手', 'personal_assist'],
  ['文档', 'doc_review'],
  ['机器人世界', 'bot_world'],
]);

type ThemeGeometry = {
  id: ThemeId;
  bgPath: string;
  designSize: [number, number];
  bossDeskPos: [number, number];
  officeDoorPos: [number, number];
  automationBoardPos: [number, number];
  botDesks: readonly BotDeskSlot[];
  overflowGrid: OverflowGrid;
  designedOverflow?: readonly OfficePoint[];
  officeNavigation?: OfficeNavigation;
  officeInteractions?: OfficeInteractions;
};

const THEME_GEOMETRIES: Readonly<Record<ThemeId, ThemeGeometry>> = Object.freeze({
  startup_office: {
    id: 'startup_office',
    bgPath: THEME_BG_PATHS.startup_office,
    designSize: [1376, 768],
    // Floor-level avatar and landmark anchors measured on the painted backdrop.
    bossDeskPos: [820, 160],
    officeDoorPos: [1290, 630],
    automationBoardPos: [156, 129],
    botDesks: [
      { slot: 0, x: 173, y: 313, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 1, x: 282, y: 313, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 2, x: 421, y: 313, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 3, x: 525, y: 313, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 4, x: 172, y: 396, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 5, x: 276, y: 396, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 6, x: 422, y: 396, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 7, x: 525, y: 396, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 8, x: 171, y: 483, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 9, x: 276, y: 483, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 10, x: 422, y: 483, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 11, x: 526, y: 483, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 12, x: 173, y: 571, facing: 'right', workerOffset: [-50.85, -1] },
      { slot: 13, x: 282, y: 571, facing: 'right', workerOffset: [-50.85, -1] },
    ],
    overflowGrid: { originX: 422, originY: 571, stepX: 124, stepY: 88, cols: 2 },
    designedOverflow: [[422, 571], [525, 571], [172, 658], [276, 658], [423, 658], [525, 658]],
    officeNavigation: {
      spineX: 909,
      upperLaneY: 187,
      storageDivider: { innerSpineX: 632, lowerLaneY: 672 },
      workLanes: [321, 404, 491, 579, 667],
      activity: [[1000, 269], [1098, 269], [1194, 286], [1135, 180]],
      living: [[1028, 499], [1112, 558], [1124, 718]],
    },
    officeInteractions: {
      screens: [
        [153, 232, 41, 18], [261, 232, 41, 18], [400, 232, 41, 18], [502, 233, 42, 17],
        [152, 315, 41, 18], [254, 315, 42, 18], [401, 315, 43, 18], [503, 315, 41, 19],
        [151, 402, 41, 18], [255, 401, 41, 19], [402, 402, 41, 18], [503, 402, 42, 18],
        [153, 490, 41, 18], [261, 490, 42, 18], [401, 490, 43, 18], [504, 490, 41, 18],
        [151, 578, 42, 19], [255, 578, 41, 19], [402, 578, 43, 19], [504, 578, 42, 19],
      ],
      keepsakePoints: [
        [210, 266], [319, 266], [458, 266], [562, 266],
        [209, 349], [313, 349], [459, 349], [562, 350],
        [208, 436], [313, 436], [459, 436], [563, 436],
        [210, 524], [319, 524], [459, 524], [562, 524],
        [209, 613], [313, 613], [460, 613], [562, 613],
      ],
      bossScreen: [643, 102, 32, 17],
      spots: {
        tea: { foot: [1028, 499], hostFoot: [1066, 503], prop: [977, 409], detail: [982, 391], laneY: 558 },
        sofa: { foot: [1124, 718], hostFoot: [1164, 718], prop: [1123, 675], detail: [1158, 651] },
        stretch: { foot: [1098, 269], prop: [1098, 253], detail: [1098, 205] },
        yoga: { foot: [1000, 269], prop: [1000, 253], detail: [1000, 205] },
        dumbbell: { foot: [1135, 180], prop: [1200, 157], detail: [1200, 138] },
        books: { foot: [740, 399], hostFoot: [785, 399], prop: [740, 341], detail: [731, 323] },
        cycle: { foot: [1194, 286], prop: [1194, 271], detail: [1215, 223] },
        arcade: { foot: [1163, 619], hostFoot: [1206, 619], prop: [1185, 571], detail: [1185, 547] },
      },
    },
  },
  corporate_office: {
    id: 'corporate_office',
    bgPath: THEME_BG_PATHS.corporate_office,
    designSize: [1376, 768],
    bossDeskPos: [750, 200],
    officeDoorPos: [1015, 625],
    automationBoardPos: [245, 195],
    botDesks: [
      { slot: 0, x: 468, y: 276, facing: 'right', workerOffset: [-42, 22] },
      { slot: 1, x: 885, y: 458, facing: 'right', workerOffset: [-42, 20] },
      { slot: 2, x: 356, y: 448, facing: 'right', workerOffset: [-42, -18] },
      { slot: 3, x: 618, y: 320, facing: 'right', workerOffset: [42, 22] },
      { slot: 4, x: 202, y: 368, facing: 'left', workerOffset: [38, 18] },
      { slot: 5, x: 604, y: 466, facing: 'left', workerOffset: [42, 18] },
      { slot: 6, x: 456, y: 560, facing: 'left', workerOffset: [-42, 20] },
      { slot: 7, x: 1078, y: 422, facing: 'left', workerOffset: [42, 18] },
      { slot: 8, x: 760, y: 668, facing: 'right', workerOffset: [-42, 10] },
      { slot: 9, x: 602, y: 612, facing: 'right', workerOffset: [-42, 16] },
      { slot: 10, x: 472, y: 392, facing: 'right', workerOffset: [42, -18] },
      { slot: 11, x: 108, y: 428, facing: 'right', workerOffset: [-38, 18] },
      { slot: 12, x: 794, y: 538, facing: 'left', workerOffset: [42, 16] },
      { slot: 13, x: 910, y: 578, facing: 'left', workerOffset: [42, -10] },
    ],
    overflowGrid: { originX: 890, originY: 160, stepX: 130, stepY: 74, cols: 3 },
  },
  cozy_cafe: {
    id: 'cozy_cafe',
    bgPath: THEME_BG_PATHS.cozy_cafe,
    designSize: [1376, 768],
    bossDeskPos: [775, 215],
    officeDoorPos: [1155, 635],
    automationBoardPos: [185, 270],
    botDesks: [
      { slot: 0, x: 305, y: 390, facing: 'right', workerOffset: [-40, 20] },
      { slot: 1, x: 515, y: 290, facing: 'right', workerOffset: [-40, 20] },
      { slot: 2, x: 205, y: 485, facing: 'right', workerOffset: [-40, 18] },
      { slot: 3, x: 635, y: 365, facing: 'left', workerOffset: [40, 18] },
      { slot: 4, x: 785, y: 445, facing: 'left', workerOffset: [40, 18] },
      { slot: 5, x: 415, y: 575, facing: 'right', workerOffset: [-40, 18] },
      { slot: 6, x: 565, y: 520, facing: 'left', workerOffset: [40, 18] },
      { slot: 7, x: 805, y: 635, facing: 'left', workerOffset: [40, 12] },
      { slot: 8, x: 655, y: 695, facing: 'left', workerOffset: [40, 10] },
      { slot: 9, x: 945, y: 505, facing: 'left', workerOffset: [40, 16] },
      { slot: 10, x: 370, y: 445, facing: 'left', workerOffset: [40, 18] },
      { slot: 11, x: 485, y: 355, facing: 'right', workerOffset: [-40, 18] },
      { slot: 12, x: 485, y: 645, facing: 'right', workerOffset: [-40, 14] },
      { slot: 13, x: 630, y: 595, facing: 'left', workerOffset: [40, 16] },
    ],
    overflowGrid: { originX: 885, originY: 390, stepX: 126, stepY: 86, cols: 3 },
  },
  cyber_ops: {
    id: 'cyber_ops',
    bgPath: THEME_BG_PATHS.cyber_ops,
    designSize: [1376, 768],
    bossDeskPos: [760, 185],
    officeDoorPos: [1030, 620],
    automationBoardPos: [315, 175],
    botDesks: [
      { slot: 0, x: 490, y: 265, facing: 'right', workerOffset: [-40, 20] },
      { slot: 1, x: 645, y: 355, facing: 'left', workerOffset: [40, 18] },
      { slot: 2, x: 160, y: 395, facing: 'right', workerOffset: [38, 18] },
      { slot: 3, x: 395, y: 465, facing: 'right', workerOffset: [-40, 18] },
      { slot: 4, x: 565, y: 415, facing: 'left', workerOffset: [40, 18] },
      { slot: 5, x: 935, y: 435, facing: 'left', workerOffset: [40, 18] },
      { slot: 6, x: 1065, y: 505, facing: 'left', workerOffset: [40, 14] },
      { slot: 7, x: 635, y: 575, facing: 'right', workerOffset: [-40, 16] },
      { slot: 8, x: 785, y: 655, facing: 'right', workerOffset: [-40, 12] },
      { slot: 9, x: 490, y: 545, facing: 'right', workerOffset: [-40, 18] },
      { slot: 10, x: 795, y: 515, facing: 'left', workerOffset: [40, 16] },
      { slot: 11, x: 1015, y: 385, facing: 'left', workerOffset: [40, 18] },
      { slot: 12, x: 325, y: 385, facing: 'right', workerOffset: [-40, 18] },
      { slot: 13, x: 695, y: 470, facing: 'left', workerOffset: [40, 18] },
    ],
    overflowGrid: { originX: 855, originY: 280, stepX: 126, stepY: 86, cols: 3 },
  },
});

function buildThemeConfig(themeId: ThemeId, locale: UiLocale): ThemeConfig {
  const geom = THEME_GEOMETRIES[themeId];
  const s = tStrings(locale);
  return {
    id: geom.id,
    name: s.themeFull[themeId],
    bgPath: geom.bgPath,
    designSize: geom.designSize,
    bossDesk: { x: geom.bossDeskPos[0], y: geom.bossDeskPos[1], label: s.landmarks.bossDesk },
    officeDoor: { x: geom.officeDoorPos[0], y: geom.officeDoorPos[1], label: s.landmarks.officeDoor },
    automationBoard: {
      x: geom.automationBoardPos[0],
      y: geom.automationBoardPos[1],
      label: s.landmarks.automationBoard,
    },
    botDesks: geom.botDesks,
    overflowGrid: geom.overflowGrid,
    ...(geom.designedOverflow ? { designedOverflow: geom.designedOverflow } : {}),
    ...(geom.officeNavigation ? { officeNavigation: geom.officeNavigation } : {}),
    ...(geom.officeInteractions ? { officeInteractions: geom.officeInteractions } : {}),
  };
}

const THEME_CONFIGS_BY_LOCALE: Readonly<Record<UiLocale, Readonly<Record<ThemeId, ThemeConfig>>>> =
  Object.freeze({
    en: Object.freeze({
      startup_office: buildThemeConfig('startup_office', 'en'),
      corporate_office: buildThemeConfig('corporate_office', 'en'),
      cozy_cafe: buildThemeConfig('cozy_cafe', 'en'),
      cyber_ops: buildThemeConfig('cyber_ops', 'en'),
    }),
    ko: Object.freeze({
      startup_office: buildThemeConfig('startup_office', 'ko'),
      corporate_office: buildThemeConfig('corporate_office', 'ko'),
      cozy_cafe: buildThemeConfig('cozy_cafe', 'ko'),
      cyber_ops: buildThemeConfig('cyber_ops', 'ko'),
    }),
    'zh-CN': Object.freeze({
      startup_office: buildThemeConfig('startup_office', 'zh-CN'),
      corporate_office: buildThemeConfig('corporate_office', 'zh-CN'),
      cozy_cafe: buildThemeConfig('cozy_cafe', 'zh-CN'),
      cyber_ops: buildThemeConfig('cyber_ops', 'zh-CN'),
    }),
  });

export const THEME_CONFIGS: Readonly<Record<ThemeId, ThemeConfig>> = THEME_CONFIGS_BY_LOCALE.en;
export const THEME_CATALOG = THEME_CONFIGS;

export function resolveThemeName(themeId: ThemeId, locale: UiLocale = 'en'): string {
  return tStrings(locale).themeFull[themeId];
}

export function resolveLandmarkLabel(kind: LandmarkKind, locale: UiLocale = 'en'): string {
  return tStrings(locale).landmarks[kind];
}

export function getThemeConfig(themeId: string, locale: UiLocale = 'en'): ThemeConfig {
  const configs = pickLocale(THEME_CONFIGS_BY_LOCALE, locale);
  return isValidThemeId(themeId) ? configs[themeId] : configs.startup_office;
}

export function resolveThemeAssetPath(themeId: string): string {
  return isValidThemeId(themeId) ? THEME_BG_PATHS[themeId] : THEME_BG_PATHS.startup_office;
}

export function resolveCharacterSpritePath(charId: string, pose: SpritePose = 'idle'): string {
  const id = isValidCharacterId(charId) ? charId : 'ddochi';
  return pose === 'sit' ? CHARACTER_SIT_SPRITE_PATHS[id] : CHARACTER_SPRITE_PATHS[id];
}

export type SpritePose = 'idle' | 'sit';
/** Full monitor remains above the rear-facing seating silhouette. Also used for helper spacing and hit tests. */
/** Consistent studio helper size in seated, queued, walking and exiting poses. */
export const OFFICE_ADJACENT_HELPER_SCALE = 0.47;

/** Fit a tag between the current column's glass and the next, including visible stagger below. */
export function officeSeatTag(
  screens: readonly OfficeScreen[], slot: number
): { x: number; width: number } | undefined {
  const monitor = screens[slot];
  if (!monitor) return undefined;
  const possibleBelow = screens[slot + 4];
  const left = Math.max(monitor[0]+monitor[2], possibleBelow ? possibleBelow[0]+possibleBelow[2] : 0)+3;
  const n = slot%4 === 3 ? undefined : screens[slot+1];
  const nb = slot%4 === 3 ? undefined : screens[slot+5];
  const right = Math.min(left+70, n ? n[0]-3 : Infinity, nb ? nb[0]-3 : Infinity);
  const width = Math.max(42,right-left);
  return { x: left+width*.5, width };
}

export const OFFICE_MONITOR_SEAT_SCALE = 0.70;
const STUDIO_SEAT_OFFSET: SeatedSeatOffset = Object.freeze([0, 0]);

/**
 * 座椅由 sit.png（联排工位用独立的 sit-back.png）提供。
 * 旧主题保留逐席坐姿偏移，使姿势仍然对齐原工作区地面和桌子。
 * 只作用于静止坐姿；行走/站姿/拖拽/自定义头像坐标不变。
 */
export type SeatedSeatOffset = readonly [number, number];

/** 溢出座位（idx >= theme.botDesks.length）或未量到椅子的 slot 用这个默认值 */
export const SEATED_SEAT_OVERFLOW_OFFSET: SeatedSeatOffset = Object.freeze([0, 8]);

export const SEATED_SEAT_OFFSETS: Readonly<Record<ThemeId, readonly SeatedSeatOffset[]>> =
  Object.freeze({
    startup_office: Object.freeze(
      THEME_GEOMETRIES.startup_office.botDesks.map(() => STUDIO_SEAT_OFFSET)
    ),
    corporate_office: Object.freeze([
      [2, 15], // 0
      [-20, 6], // 1
      [-43, 18], // 2
      [-42, 20], // 3
      [2, 17], // 4
      [-20, 12], // 5
      [25, -12], // 6
      [7, 33], // 7
      [-20, 12], // 8
      [-22, 13], // 9
      [-15, 8], // 10
      [-32, 58], // 11
      [-13, -7], // 12
      [-35, 16], // 13
    ]),
    cozy_cafe: Object.freeze([
      [-33, 28], // 0
      [-42, 43], // 1
      [-53, -20], // 2
      [-57, 17], // 3
      [-58, 15], // 4
      [-32, 27], // 5
      [-60, 17], // 6
      [-53, 15], // 7
      [-50, 18], // 8
      [0, 8], // 9：附近无底图椅子，用默认值
      [22, 23], // 10
      [-32, 15], // 11
      [23, 27], // 12
      [-7, 21], // 13
    ]),
    cyber_ops: Object.freeze([
      [-30, 13], // 0
      [-60, 10], // 1
      [33, 15], // 2
      [-40, 5], // 3
      [17, -23], // 4
      [47, -2], // 5
      [33, -12], // 6
      [-22, 12], // 7
      [-38, 42], // 8
      [-13, 18], // 9
      [-18, 34], // 10
      [0, 32], // 11
      [60, 40], // 12
      [0, 8], // 13：附近无底图椅子，用默认值
    ]),
  });

export function resolveSeatedSeatOffset(themeId: string, slotIndex: number): SeatedSeatOffset {
  if (!isValidThemeId(themeId)) return SEATED_SEAT_OVERFLOW_OFFSET;
  if (themeId === 'startup_office') return STUDIO_SEAT_OFFSET;
  const row = SEATED_SEAT_OFFSETS[themeId];
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= row.length) {
    return SEATED_SEAT_OVERFLOW_OFFSET;
  }
  return row[slotIndex] ?? SEATED_SEAT_OVERFLOW_OFFSET;
}

/**
 * 选精灵：坐姿读 <id>/sit.png，其余读 idle.png。
 * fallbackSpritePath 是 sit.png 缺失或加载失败时回退用的 idle.png。
 */
export function resolveActorSprite(
  charId: string,
  seated: boolean,
  towardMonitor = false
): { spritePath: string; fallbackSpritePath: string | null } {
  if (!seated) {
    return { spritePath: resolveCharacterSpritePath(charId), fallbackSpritePath: null };
  }
  if (towardMonitor && (isPoolCharacterId(charId) || charId === 'worker_helper')) {
    return { spritePath: `../assets/characters/${charId}/sit-back.png`, fallbackSpritePath: resolveCharacterSpritePath(charId, 'sit') };
  }
  return {
    spritePath: resolveCharacterSpritePath(charId, 'sit'),
    fallbackSpritePath: resolveCharacterSpritePath(charId),
  };
}

export function fnv1aHash(text: string): number {
  const bytes = new TextEncoder().encode(text);
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const b of bytes) {
    hash ^= BigInt(b);
    hash = (hash * prime) & mask;
  }
  return Number(hash % BigInt(POOL_CHARACTER_IDS.length));
}

const KEYWORD_CHARACTER_RULES: ReadonlyArray<readonly [CharacterId, RegExp]> = [
  ['cost', /(?:cost|finops|billing|budget|비용|예산|成本|费用|预算|计费)/],
  ['cve', /(?:cve|advisory|vuln|audit|scan|취약점|감사|漏洞)/],
  ['ddochi', /(?:coord|lead|orchestr|manager|dispatcher|조율|총괄|리더|팀장|协调|统筹|总管|队长|调度)/],
  ['iac', /(?:(?:^|[^a-z])iac(?:$|[^a-z])|infra|terraform|pulumi|ansible|k8s|kubernetes|devops|인프라|基础设施)/],
  [
    'security',
    /(?:security|appsec|infosec|secops|(?:^|[^a-z])sec(?:$|[^a-z]|bot)|(?:^|[^a-z])o?auth(?!or)|guard|보안|인증|安全|认证|鉴权)/,
  ],
  [
    'cloud_ops',
    /(?:cloud|(?:^|[^a-z])ops(?:$|[^a-z])|(?:^|[^a-z])sre(?:$|[^a-z])|deploy|on-?call|monitor|운영|온콜|云端|云平台|部署|监控|值班)/,
  ],
  ['internal_tools', /(?:tool|(?:^|[^a-z])ci(?:$|[^a-z])|cicd|ci\/cd|build|(?:^|[^a-z])auto|도구|자동화|工具|自动化|构建|流水线)/],
  ['doc_review', /(?:(?:^|[^a-z])docs?(?:$|[^a-z])|document|review|(?:^|[^a-z])qa(?:$|[^a-z])|(?:^|[^a-z])test|리뷰|문서|文档|评审|审查|测试)/],
  ['personal_assist', /(?:assist|help|plan|note|(?:^|[^a-z])pm(?:$|[^a-z])|보조|기획|助理|助手|日程|笔记)/],
  ['bot_world', /(?:bot[\s_-]?world|(?:^|[^a-z])world(?:$|[^a-z])|월드|机器人世界)/],
];

export function resolveCharacterId(botId: string, botName: string): CharacterId {
  const safeBotId = typeof botId === 'string' ? botId : '';
  const safeBotName = typeof botName === 'string' ? botName : '';
  const normalized = safeBotName.trim().toLowerCase();
  const override = NAME_OVERRIDES.get(normalized) ?? NAME_OVERRIDES.get(safeBotName);
  if (override) return override;
  for (const [charId, pattern] of KEYWORD_CHARACTER_RULES) {
    if (pattern.test(normalized)) {
      return charId;
    }
  }
  const idx = fnv1aHash(safeBotId);
  return POOL_CHARACTER_IDS[idx] ?? 'ddochi';
}

export function resolveCharacterIdWithPrefs(
  botAppearances: Record<string, CharacterId>,
  botId: string,
  botName: string
): CharacterId {
  if (botAppearances && typeof botId === 'string' && Object.hasOwn(botAppearances, botId)) {
    const custom = botAppearances[botId];
    if (isPoolCharacterId(custom)) {
      return custom;
    }
  }
  return resolveCharacterId(botId, botName);
}

const OVERFLOW_MIN_SEPARATION_PX = 72;

function isHudExclusionZone(x: number, y: number, designH: number): boolean {
  return x < 260 && y > designH - 110;
}

function isClearOverflowCell(
  x: number,
  y: number,
  theme: ThemeConfig,
  placed: ReadonlyArray<readonly [number, number]>,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  designH: number,
  minPeerSpacingX: number,
  minPeerSpacingY: number
): boolean {
  if (x < minX || x > maxX || y < minY || y > maxY) return false;
  if (isHudExclusionZone(x, y, designH)) return false;

  for (const desk of theme.botDesks) {
    if (Math.hypot(x - desk.x, y - desk.y) < OVERFLOW_MIN_SEPARATION_PX) {
      return false;
    }
  }
  for (const landmark of [theme.officeDoor, theme.bossDesk, theme.automationBoard]) {
    if (Math.hypot(x - landmark.x, y - landmark.y) < OVERFLOW_MIN_SEPARATION_PX) {
      return false;
    }
  }
  for (const [px, py] of placed) {
    if (Math.abs(px - x) < minPeerSpacingX && Math.abs(py - y) < minPeerSpacingY) {
      return false;
    }
    if (Math.hypot(px - x, py - y) < OVERFLOW_MIN_SEPARATION_PX) {
      return false;
    }
  }
  return true;
}

export function deskPosition(theme: ThemeConfig, index: number): [number, number, [number, number]] {
  if (index < theme.botDesks.length) {
    const slot = theme.botDesks[index];
    return [slot.x, slot.y, slot.workerOffset];
  }
  const designW = Math.max(200, theme.designSize[0]);
  const designH = Math.max(200, theme.designSize[1]);
  const minX = 95;
  const maxX = Math.max(minX, designW - 95);
  const minY = 145;
  const maxY = Math.max(minY, designH - 72);

  const isStudio = theme.id === 'startup_office';
  const workerOffset: [number, number] = isStudio ? [-50.85, -1] : [-38, 20];
  const overflowIdx = Math.max(0, index - theme.botDesks.length);
  const cols = Math.max(1, theme.overflowGrid.cols);
  const stepX = Math.max(124, theme.overflowGrid.stepX);
  const stepY = Math.max(68, theme.overflowGrid.stepY);
  const clampedOriginX = Math.max(minX, Math.min(maxX, theme.overflowGrid.originX));
  const clampedOriginY = Math.max(minY, Math.min(maxY, theme.overflowGrid.originY));

  const placed: Array<[number, number]> = theme.designedOverflow?.map(([x, y]) => [x, y]) ?? [];
  if (overflowIdx < placed.length) {
    const [x, y] = placed[overflowIdx];
    return [x, y, workerOffset];
  }
  const minPeerSpacingX = Math.max(118, stepX * 0.9);
  const minPeerSpacingY = Math.max(60, stepY * 0.85);

  // Pass 1: primary overflowGrid area on the right/configured zone
  for (let y = clampedOriginY; !theme.designedOverflow && y <= maxY && placed.length <= overflowIdx; y += stepY) {
    for (let col = 0; col < cols && placed.length <= overflowIdx; col++) {
      const x = clampedOriginX + col * stepX;
      if (
        isClearOverflowCell(
          x,
          y,
          theme,
          placed,
          minX,
          maxX,
          minY,
          maxY,
          designH,
          minPeerSpacingX,
          minPeerSpacingY
        )
      ) {
        placed.push([x, y]);
      }
    }
  }

  // Pass 2: secondary full-canvas scan for large fleets (e.g. 30-45+ bots)
  if (placed.length <= overflowIdx) {
    // 21+ are extra spots between physical chairs; don't move them into the lounge or main aisle.
    const rows = isStudio
      ? [694, 611, 527, 443, 359, 275, 191]
      : Array.from({ length: Math.floor((maxY - minY) / stepY) + 1 }, (_, i) => minY + i * stepY);
    const columns = isStudio ? [606, 690, 774, 858, 972, 1061, 1150, 1240, 104, 225, 348, 470]
      : Array.from({ length: Math.floor((maxX - minX - 15) / stepX) + 1 }, (_, i) => minX + 15 + i * stepX);
    for (const y of rows) {
      for (const x of columns) {
        if (placed.length > overflowIdx) break;
        if (isClearOverflowCell(x, y, theme, placed, minX, maxX, minY, maxY, designH,
          isStudio ? OVERFLOW_MIN_SEPARATION_PX : minPeerSpacingX,
          isStudio ? OVERFLOW_MIN_SEPARATION_PX : minPeerSpacingY)) {
          placed.push([x, y]);
        }
      }
    }
  }

  if (overflowIdx < placed.length) {
    const [x, y] = placed[overflowIdx];
    return [x, y, workerOffset];
  }

  // Pass 3: deterministic lap-offset fallback if every non-overlapping cell is occupied
  const baseList: Array<[number, number]> =
    placed.length > 0 ? placed : [[clampedOriginX, clampedOriginY]];
  const baseIdx = overflowIdx % baseList.length;
  const lap = Math.floor(overflowIdx / baseList.length);
  const [baseX, baseY] = baseList[baseIdx];
  const lapOffsetX = (lap % 2 === 1 ? 1 : -1) * Math.min(28, lap * 16);
  const lapOffsetY = (lap * 14) % Math.max(16, Math.floor(stepY * 0.5));
  let x = Math.max(minX, Math.min(maxX, baseX + lapOffsetX));
  let y = Math.max(minY, Math.min(maxY, baseY + lapOffsetY));

  if (
    !isClearOverflowCell(x, y, theme, [], minX, maxX, minY, maxY, designH, 0, 0)
  ) {
    x = baseX;
    y = baseY;
  }
  return [x, y, workerOffset];
}
