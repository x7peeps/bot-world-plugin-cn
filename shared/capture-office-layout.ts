import {type AtmosphereMode,type WeatherMode,type ThemeId,type BotWorldDocumentData,isValidThemeId,isValidAtmosphereMode,isValidWeatherMode} from '../src/types.ts';
import {type LayoutPoint,type OfficeLayout,startupRoomObjects} from './office-layout.ts';
import {exactTokenBoard,TOKEN_BOARD_DEFAULT,type TokenBoardDisplay} from './token-board.ts';
import {exactVersionBoard,inventoryPropClear} from './office-prop-placement.ts';
import {safeMovieBoardPlacements,type MovieBoardPlacements} from './movie-billboards.ts';
import {safePhotoLayout,DEFAULT_PHOTO_LAYOUT} from './photo-layout-contract.ts';
import {safeOfficeFixturePlacements,DEFAULT_OFFICE_FIXTURES,type OfficeFixturePlacements} from './office-fixture-placement.ts';
import {readDisplayInventory,DISPLAY_IDS,displayVisible,type DisplayInventory} from './display-inventory.ts';
import {allFixtureBodies,photoOfficeFloorPlan} from './office-floor-plan.ts';

/** Only the currently selected capture office's anonymous, design-coordinate
 * state. This is not a global most-recent document cache, a path, or a
 * document/workspace identifier. Only explicit private capture selection or
 * updates from that capture's actual editor owner may write this snapshot. */
export const CAPTURE_OFFICE_LAYOUT_STORE='botWorld.captureOfficeLayout.v1';
export type CaptureOfficeLayout=Readonly<{
 schema:1;theme:ThemeId;atmosphere:AtmosphereMode;weather:WeatherMode;
 tokenPoint:LayoutPoint|null;versionBoardPlacement:LayoutPoint|null;
 movieBoardPlacements:MovieBoardPlacements|null;photoLayout:OfficeLayout|null;
 officeFixtures:OfficeFixturePlacements|null;displayInventory:DisplayInventory|null;
}>;
const fields=['schema','theme','atmosphere','weather','tokenPoint','versionBoardPlacement','movieBoardPlacements','photoLayout','officeFixtures','displayInventory'] as const;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** No silent clipping/defaulting at the capture write boundary. Invalid
 * proposals leave the previous fully valid selected scene intact. */
export function readCaptureOfficeLayout(raw:unknown):CaptureOfficeLayout|null{
 if(!record(raw)||Object.keys(raw).length!==fields.length||fields.some(k=>!Object.hasOwn(raw,k))||raw.schema!==1||
  !isValidThemeId(raw.theme)||!isValidAtmosphereMode(raw.atmosphere)||!isValidWeatherMode(raw.weather))return null;
 const tokenPoint=raw.tokenPoint==null?null:exactTokenBoard(raw.tokenPoint);
 if(raw.tokenPoint!=null&&!tokenPoint)return null;
 const versionBoardPlacement=raw.versionBoardPlacement==null?null:exactVersionBoard(raw.versionBoardPlacement,tokenPoint??undefined);
 if(raw.versionBoardPlacement!=null&&!versionBoardPlacement)return null;
 const movieBoardPlacements=raw.movieBoardPlacements==null?null:safeMovieBoardPlacements(raw.movieBoardPlacements,tokenPoint??undefined,versionBoardPlacement??undefined);
 if(raw.movieBoardPlacements!=null&&(!movieBoardPlacements||!record(raw.movieBoardPlacements)||
   Object.keys(raw.movieBoardPlacements).length!==Object.keys(movieBoardPlacements).length||
   Object.entries(raw.movieBoardPlacements).some(([id,p])=>JSON.stringify(p)!==JSON.stringify(movieBoardPlacements[id as keyof MovieBoardPlacements]))))return null;
 const photoLayout=raw.photoLayout==null?null:safePhotoLayout(raw.photoLayout);
 if(raw.photoLayout!=null&&!photoLayout)return null;
 const officeFixtures=raw.officeFixtures==null?null:safeOfficeFixturePlacements(raw.officeFixtures);
 if(raw.officeFixtures!=null&&!officeFixtures)return null;
 const displayInventory=raw.displayInventory==null?null:readDisplayInventory(raw.displayInventory);
 if(raw.displayInventory!=null&&!displayInventory)return null;
 const plan=photoOfficeFloorPlan(photoLayout??DEFAULT_PHOTO_LAYOUT,officeFixtures,displayInventory);
 if(!plan||plan.fixtures!==(officeFixtures??DEFAULT_OFFICE_FIXTURES))return null;
 // Explicit visible stock points must not collide with the moved studio or
 // fixtures. Historical fallback bays and implicit optional boards retain
 // the existing renderer's established placement behavior.
 const reserved=[...allFixtureBodies(plan),plan.photo.depth];
 for(const id of DISPLAY_IDS){
  const p=displayInventory?.positions[id],o=startupRoomObjects[id];
  if(p&&displayVisible(displayInventory,id)&&!inventoryPropClear({id,body:o.depth,foot:o.footprint},p,reserved))return null;
 }
 return {schema:1,theme:raw.theme,atmosphere:raw.atmosphere,weather:raw.weather,tokenPoint,versionBoardPlacement,movieBoardPlacements,photoLayout,officeFixtures,displayInventory};
}

export function captureOfficeLayoutFromDocument(doc:BotWorldDocumentData):CaptureOfficeLayout|null{
 return readCaptureOfficeLayout({schema:1,theme:doc.themeId,atmosphere:doc.atmosphereMode,weather:doc.weatherMode??'auto',
  tokenPoint:doc.tokenBoardPlacement??null,versionBoardPlacement:doc.versionBoardPlacement??null,
  movieBoardPlacements:doc.movieBoardPlacements??null,photoLayout:doc.photoLayout??null,
  officeFixtures:doc.officeFixtures??null,displayInventory:doc.displayInventory??null});
}

/** Same coordinates for the editor, operator and read-only projection. */
export function captureLayoutFields(v:CaptureOfficeLayout|null|undefined){
 return v?{versionBoardPlacement:v.versionBoardPlacement,movieBoardPlacements:v.movieBoardPlacements,photoLayout:v.photoLayout,
  officeFixtures:v.officeFixtures,displayInventory:v.displayInventory}:{};
}
export function captureLayoutToken(v:CaptureOfficeLayout|null|undefined,board:TokenBoardDisplay|null|undefined){
 return board&&v?{...board,point:v.tokenPoint??TOKEN_BOARD_DEFAULT}:board;
}

/** Only equality of the selected validated visual scope can auto-adopt. No
 * other office, active owner or provisional/default layout is overwritten. */
export function sameCaptureOfficeLayout(a:CaptureOfficeLayout|null,b:CaptureOfficeLayout|null):boolean{
 if(!a||!b)return false;
 const stable=(v:unknown):unknown=>Array.isArray(v)?v.map(stable):record(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 return JSON.stringify(stable(a))===JSON.stringify(stable(b));
}
