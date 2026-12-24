import {readDisplayInventory} from '../shared/display-inventory.ts';
import {DEFAULT_OFFICE_FIXTURES,OFFICE_FIXTURES,safeOfficeFixturePlacements,type OfficeFixturePlacements} from '../shared/office-fixture-placement.ts';
import {photoOfficeFloorPlan} from '../shared/office-floor-plan.ts';
import {exactTokenBoard} from '../shared/token-board.ts';
import {DEFAULT_PHOTO_LAYOUT,safePhotoLayout} from '../shared/photo-layout-contract.ts';
import {MOVIE_BOARD_IDS,safeMovieBoardPlacements} from '../shared/movie-billboards.ts';
import {exactVersionBoard} from '../shared/office-prop-placement.ts';
import {
  type AtmosphereMode,
  type BotWorldDocumentData,
  type CharacterId,
  DEFAULT_BOTWORLD_DOCUMENT,
  type DeskCoordinate,
  MAX_BOT_APPEARANCES,
  MAX_CUSTOM_DESK_POSITIONS,
  type WeatherMode,
  isPoolCharacterId,
  isSafeKey,
  isValidAtmosphereMode,
  isValidThemeId,
  isValidWeatherMode,
  sanitizeCustomDeskPositions,
  sanitizeTeamZones,
  teamZonesEqual,
  toPlainSafeRecord,
  validateBotWorldDocument,
} from '../src/types.ts';

const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;

function sanitizeSelectedBotId(val: unknown): string | null {
  return typeof val === 'string' &&
    isSafeKey(val) &&
    val.length <= 128 &&
    !CONTROL_CHAR_RE.test(val)
    ? val
    : null;
}

function normalizeAppearances(raw: unknown): Record<string, CharacterId> {
  const map = new Map<string, CharacterId>();
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [botId, charId] of Object.entries(raw as Record<string, unknown>)) {
      if (map.size >= MAX_BOT_APPEARANCES) break;
      if (
        isSafeKey(botId) &&
        botId.length <= 128 &&
        !CONTROL_CHAR_RE.test(botId) &&
        isPoolCharacterId(charId)
      ) {
        map.set(botId, charId);
      }
    }
  }
  return toPlainSafeRecord(map);
}

function deskCoordEquals(a: DeskCoordinate | undefined, b: DeskCoordinate | undefined): boolean {
  if (a === undefined && b === undefined) return true;
  if (a === undefined || b === undefined) return false;
  return a.x === b.x && a.y === b.y;
}

export function mergeBotWorldDocuments(
  base: BotWorldDocumentData,
  outside: BotWorldDocumentData,
  mine: BotWorldDocumentData
): BotWorldDocumentData {
  const baseTheme = isValidThemeId(base?.themeId) ? base.themeId : DEFAULT_BOTWORLD_DOCUMENT.themeId;
  const mineTheme = isValidThemeId(mine?.themeId) ? mine.themeId : baseTheme;
  const outsideTheme = isValidThemeId(outside?.themeId) ? outside.themeId : baseTheme;
  const themeId = mineTheme !== baseTheme ? mineTheme : outsideTheme;

  const baseAtm: AtmosphereMode = isValidAtmosphereMode(base?.atmosphereMode)
    ? base.atmosphereMode
    : 'auto';
  const mineAtm: AtmosphereMode = isValidAtmosphereMode(mine?.atmosphereMode)
    ? mine.atmosphereMode
    : baseAtm;
  const outsideAtm: AtmosphereMode = isValidAtmosphereMode(outside?.atmosphereMode)
    ? outside.atmosphereMode
    : baseAtm;
  const atmosphereMode = mineAtm !== baseAtm ? mineAtm : outsideAtm;

  const baseWeather: WeatherMode = isValidWeatherMode(base?.weatherMode)
    ? base.weatherMode
    : 'auto';
  const mineWeather: WeatherMode = isValidWeatherMode(mine?.weatherMode)
    ? mine.weatherMode
    : baseWeather;
  const outsideWeather: WeatherMode = isValidWeatherMode(outside?.weatherMode)
    ? outside.weatherMode
    : baseWeather;
  const weatherMode = mineWeather !== baseWeather ? mineWeather : outsideWeather;

  const baseRedact =
    typeof base?.redactMode === 'boolean' ? base.redactMode : DEFAULT_BOTWORLD_DOCUMENT.redactMode;
  const mineRedact = typeof mine?.redactMode === 'boolean' ? mine.redactMode : baseRedact;
  const outsideRedact = typeof outside?.redactMode === 'boolean' ? outside.redactMode : baseRedact;
  const redactMode = mineRedact !== baseRedact ? mineRedact : outsideRedact;

  const baseSelected = sanitizeSelectedBotId(base?.selectedBotId);
  const mineSelected = sanitizeSelectedBotId(mine?.selectedBotId);
  const outsideSelected = sanitizeSelectedBotId(outside?.selectedBotId);
  const selectedBotId = mineSelected !== baseSelected ? mineSelected : outsideSelected;

  const baseApp = normalizeAppearances(base?.botAppearances);
  const outApp = normalizeAppearances(outside?.botAppearances);
  const mineApp = normalizeAppearances(mine?.botAppearances);

  const mergedAppearances = new Map<string, CharacterId>();
  const allBotIds = new Set<string>([
    ...Object.keys(baseApp),
    ...Object.keys(outApp),
    ...Object.keys(mineApp),
  ]);

  for (const botId of allBotIds) {
    if (mergedAppearances.size >= MAX_BOT_APPEARANCES) break;
    if (!isSafeKey(botId)) continue;
    const baseVal = Object.hasOwn(baseApp, botId) ? baseApp[botId] : undefined;
    const outVal = Object.hasOwn(outApp, botId) ? outApp[botId] : undefined;
    const mineVal = Object.hasOwn(mineApp, botId) ? mineApp[botId] : undefined;

    const chosen = mineVal !== baseVal ? mineVal : outVal;
    if (isPoolCharacterId(chosen)) {
      mergedAppearances.set(botId, chosen);
    }
  }

  const basePos = sanitizeCustomDeskPositions(base?.customDeskPositions);
  const outPos = sanitizeCustomDeskPositions(outside?.customDeskPositions);
  const minePos = sanitizeCustomDeskPositions(mine?.customDeskPositions);

  const mergedPositions = new Map<string, DeskCoordinate>();
  const allPosBotIds = new Set<string>([
    ...Object.keys(basePos),
    ...Object.keys(outPos),
    ...Object.keys(minePos),
  ]);

  for (const botId of allPosBotIds) {
    if (mergedPositions.size >= MAX_CUSTOM_DESK_POSITIONS) break;
    if (!isSafeKey(botId)) continue;
    const baseVal = Object.hasOwn(basePos, botId) ? basePos[botId] : undefined;
    const outVal = Object.hasOwn(outPos, botId) ? outPos[botId] : undefined;
    const mineVal = Object.hasOwn(minePos, botId) ? minePos[botId] : undefined;

    const chosen = !deskCoordEquals(mineVal, baseVal) ? mineVal : outVal;
    if (chosen !== undefined) {
      mergedPositions.set(botId, chosen);
    }
  }

  const baseZones = sanitizeTeamZones(base?.zones);
  const outZones = sanitizeTeamZones(outside?.zones);
  const mineZones = sanitizeTeamZones(mine?.zones);
  const zones = !teamZonesEqual(mineZones, baseZones) ? mineZones : outZones;

  const baseShowZones = typeof base?.showZones === 'boolean' ? base.showZones : true;
  const mineShowZones = typeof mine?.showZones === 'boolean' ? mine.showZones : baseShowZones;
  const outShowZones = typeof outside?.showZones === 'boolean' ? outside.showZones : baseShowZones;
  const showZones = mineShowZones !== baseShowZones ? mineShowZones : outShowZones;

  // Inventory plus its backup are one atomic document edit, not an object-by-object
  // merge that could resurrect a stowed item or combine conflicting positions.
  const baseStock=readDisplayInventory(base.displayInventory),mineStock=readDisplayInventory(mine.displayInventory),outsideStock=readDisplayInventory(outside.displayInventory);
  const stockMine=JSON.stringify(baseStock)!==JSON.stringify(mineStock);
  let displayInventory=stockMine?mineStock:outsideStock;
  let displayInventoryBackup=readDisplayInventory(stockMine?mine.displayInventoryBackup:outside.displayInventoryBackup);
  const baseToken=exactTokenBoard(base.tokenBoardPlacement),localToken=exactTokenBoard(mine.tokenBoardPlacement);
  const tokenBoardPlacement=JSON.stringify(baseToken)===JSON.stringify(localToken)?exactTokenBoard(outside.tokenBoardPlacement):localToken;
  const oldPlacement=exactVersionBoard(base.versionBoardPlacement);
  const localPlacement=exactVersionBoard(mine.versionBoardPlacement);
  const remotePlacement=exactVersionBoard(outside.versionBoardPlacement);
  const same=oldPlacement?.[0]===localPlacement?.[0]&&oldPlacement?.[1]===localPlacement?.[1];
  const versionBoardPlacement=same?remotePlacement:localPlacement;
  const baseMovies=safeMovieBoardPlacements(base.movieBoardPlacements);
  const mineMovies=safeMovieBoardPlacements(mine.movieBoardPlacements);
  const otherMovies=safeMovieBoardPlacements(outside.movieBoardPlacements);
  const mergedMovies=Object.fromEntries(MOVIE_BOARD_IDS.map(id=>{
    const back=baseMovies?.[id],local=mineMovies?.[id];
    return [id,back?.[0]===local?.[0]&&back?.[1]===local?.[1]?otherMovies?.[id]:local];
  }));
  const movieBoardPlacements=safeMovieBoardPlacements(mergedMovies,tokenBoardPlacement??undefined,versionBoardPlacement??undefined);
  const basePhoto=safePhotoLayout(base.photoLayout),localPhoto=safePhotoLayout(mine.photoLayout);
  const otherPhoto=safePhotoLayout(outside.photoLayout);
  let photoLayout=JSON.stringify(basePhoto)===JSON.stringify(localPhoto)?otherPhoto:localPhoto;
  const baseF=safeOfficeFixturePlacements(base.officeFixtures)??DEFAULT_OFFICE_FIXTURES;
  const mineF=safeOfficeFixturePlacements(mine.officeFixtures)??DEFAULT_OFFICE_FIXTURES;
  const outF=safeOfficeFixturePlacements(outside.officeFixtures)??DEFAULT_OFFICE_FIXTURES;
  const chosenPositions:Partial<OfficeFixturePlacements['positions']>={};
  for(const id of OFFICE_FIXTURES){
    const point=JSON.stringify(baseF.positions[id])===JSON.stringify(mineF.positions[id])?outF.positions[id]:mineF.positions[id];
    if(point)Object.defineProperty(chosenPositions,id,{value:point,enumerable:true});
  }
  const safeChoice=safeOfficeFixturePlacements({schema:1,positions:chosenPositions});
  const room=photoLayout??DEFAULT_PHOTO_LAYOUT;
  let chosenFloor=photoOfficeFloorPlan(room,safeChoice,displayInventory);
  if(!chosenFloor||chosenFloor.fixtures!==safeChoice){
    // Do not create a mixed snapshot when two independently valid edits
    // overlap. Prefer the coherent local office over a default/reset that
    // would erase its already saved inventory positions.
    const sameRoom=photoOfficeFloorPlan(room,mineF,displayInventory);
    if(sameRoom?.fixtures===mineF)chosenFloor=sameRoom;
    else{
      const coherentMine=photoOfficeFloorPlan(localPhoto??DEFAULT_PHOTO_LAYOUT,mineF,mineStock),coherentOutside=photoOfficeFloorPlan(otherPhoto??DEFAULT_PHOTO_LAYOUT,outF,outsideStock);
      if(coherentMine?.fixtures===mineF){chosenFloor=coherentMine;displayInventory=mineStock;displayInventoryBackup=readDisplayInventory(mine.displayInventoryBackup);}
      else if(coherentOutside?.fixtures===outF){chosenFloor=coherentOutside;displayInventory=outsideStock;displayInventoryBackup=readDisplayInventory(outside.displayInventoryBackup);}
      else{chosenFloor=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT);displayInventory=null;displayInventoryBackup=null;}
    }
    if(chosenFloor&&chosenFloor.placement!==room)photoLayout=chosenFloor.placement===DEFAULT_PHOTO_LAYOUT?null:chosenFloor.placement;
  }
  const officeFixtures=chosenFloor?.fixtures??DEFAULT_OFFICE_FIXTURES;
  return {
    version: 1,
    themeId,
    atmosphereMode,
    weatherMode,
    redactMode,
    selectedBotId,
    botAppearances: toPlainSafeRecord(mergedAppearances),
    customDeskPositions: toPlainSafeRecord(mergedPositions),
    ...(versionBoardPlacement?{versionBoardPlacement}:{}),
    ...(displayInventory?{displayInventory}:{}),...(displayInventoryBackup?{displayInventoryBackup}:{}),
    ...(movieBoardPlacements?{movieBoardPlacements}:{}),
    ...(photoLayout?{photoLayout}:{}),
    ...(tokenBoardPlacement?{tokenBoardPlacement}:{}),...(officeFixtures&&Object.keys(officeFixtures.positions).length?{officeFixtures}:{}),
    zones,
    showZones,
  };
}

export function decodeBotWorldContent(content: { kind: 'text'; text: string } | { kind: 'bytes'; bytes: ArrayBuffer }): BotWorldDocumentData {
  if (content.kind !== 'text') {
    return {
      ...DEFAULT_BOTWORLD_DOCUMENT,
      botAppearances: {},
      customDeskPositions: {},
      zones: [],
    };
  }
  const data=validateBotWorldDocument(content.text).data;
  const plan=photoOfficeFloorPlan(data.photoLayout??DEFAULT_PHOTO_LAYOUT,data.officeFixtures,data.displayInventory);
  if(!plan){
    const base=photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,data.officeFixtures,data.displayInventory);
    if(base)return {...data,photoLayout:undefined,officeFixtures:base.fixtures};
    return {...data,displayInventory:undefined,photoLayout:undefined,officeFixtures:photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,data.officeFixtures)?.fixtures};
  }
  if(data.officeFixtures&&plan.fixtures!==data.officeFixtures)return {...data,officeFixtures:plan.fixtures};
  return data;
}

export function encodeBotWorldContent(data: BotWorldDocumentData): { kind: 'text'; text: string } {
  const tokenBoardPlacement=exactTokenBoard(data.tokenBoardPlacement);
  const versionBoardPlacement=exactVersionBoard(data.versionBoardPlacement,tokenBoardPlacement??undefined);
  const movieBoardPlacements=safeMovieBoardPlacements(data.movieBoardPlacements,tokenBoardPlacement??undefined,versionBoardPlacement??undefined);
  let photoLayout=safePhotoLayout(data.photoLayout),displayInventory=readDisplayInventory(data.displayInventory);
  const plan=photoOfficeFloorPlan(photoLayout??DEFAULT_PHOTO_LAYOUT,data.officeFixtures,displayInventory);
  const defaultPlan=plan??photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,data.officeFixtures,displayInventory);
  const officeFixtures=(defaultPlan??photoOfficeFloorPlan(DEFAULT_PHOTO_LAYOUT,data.officeFixtures))?.fixtures;
  if(!plan)photoLayout=null;
  if(!defaultPlan)displayInventory=null;
  const displayInventoryBackup=readDisplayInventory(data.displayInventoryBackup);
  const safeDoc: BotWorldDocumentData = {
    version: 1,
    themeId: isValidThemeId(data.themeId) ? data.themeId : 'startup_office',
    atmosphereMode: isValidAtmosphereMode(data.atmosphereMode) ? data.atmosphereMode : 'auto',
    weatherMode: isValidWeatherMode(data.weatherMode) ? data.weatherMode : 'auto',
    redactMode: typeof data.redactMode === 'boolean' ? data.redactMode : false,
    selectedBotId: sanitizeSelectedBotId(data.selectedBotId),
    botAppearances: normalizeAppearances(data.botAppearances),
    customDeskPositions: sanitizeCustomDeskPositions(data.customDeskPositions),
    ...(versionBoardPlacement?{versionBoardPlacement}:{}),
    ...(displayInventory?{displayInventory}:{}),...(displayInventoryBackup?{displayInventoryBackup}:{}),
    ...(movieBoardPlacements?{movieBoardPlacements}:{}),
    ...(photoLayout?{photoLayout}:{}),
    ...(tokenBoardPlacement?{tokenBoardPlacement}:{}),...(officeFixtures&&Object.keys(officeFixtures.positions).length?{officeFixtures}:{}),
    zones: sanitizeTeamZones(data.zones),
    showZones: typeof data.showZones === 'boolean' ? data.showZones : true,
  };
  return {
    kind: 'text',
    text: `${JSON.stringify(safeDoc, null, 2)}\n`,
  };
}

export function startBotWorldDocSession() {
  const doc = orca.document;
  if (!doc) {
    throw new Error('This script must run inside an Orca custom editor');
  }
  return doc.session<BotWorldDocumentData>({
    decode: decodeBotWorldContent,
    encode: encodeBotWorldContent,
    merge: mergeBotWorldDocuments,
    debounceMs: 250,
  });
}
