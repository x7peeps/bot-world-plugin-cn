import {VERSION_BOARD_COPY} from './i18n-version-board.ts';
import type {VersionBoardDisplay} from './version-board.ts';
import type {OfficePoint} from './assets-catalog.ts';
import type {UiLocale} from '../src/types.ts';
import type {BoardSwapPose} from './version-board-swap.ts';

type Phase='day'|'sunset'|'night';
const summaryGroups=[
  ['advisorGestures','coworkerRoleNames','ownerIdleRoam','officeLayout','displayStock','directStockroom','captureLayoutSync','liveAutoEntry','publicOriginals','voiceThanksV3','remainingDecor','guestGathering','protectedLiveLayout','guestDoorRecency'],
  ['versionBoard','movieBillboards','movieLightboxControls','movieImageOnly','photoCorner','ledStudio','mapLivePolish','studioRugRepair','studioOcclusion','captureLayoutRestore','roomPlay','twoLineLyrics','guestProgression','nasStudioAlbum','guestReadableNames','guestChatMoments','sharedDeskOrnaments','ornamentStockroom','regionNames','originalZoneStyle'],
  ['deliveryPreview','toolbarHints','broadcastReports','rhythmPractice','cleanBotLabels','freeFloorPlacement','preciseFloorPlacement','helperTransfers','visitorPoll','ownerAvatarReplies','ownerStateQuestions','movingTree','guestSelfWalk','noIdleGuides','treeStockroom','deliveryMediaV3'],
  ['ownerVoiceDefault','captureResolution','stableCaptureLink','liveConfiguration','compactLiveConfig','captureOfficeSelection','approvedLongReports','localCatalog','deliveryCardBatches','streamGeneration','privateAlbumRecovery','spriteRecovery','eventCountCompat','layoutSaveRecovery','albumCover'],
] as const satisfies readonly (readonly VersionBoardDisplay['changes'][number][])[];
export function versionBoardSummary(board:VersionBoardDisplay,locale:UiLocale):readonly string[]{
  const keys=new Set(board.currentChanges??board.changes),copy=VERSION_BOARD_COPY[locale].summary;
  // The detailed local-poster feature already represents the same two movie props.
  if(keys.has('movieLightboxControls'))keys.delete('movieBillboards');
  if(keys.has('ledStudio'))keys.delete('photoCorner');
  return summaryGroups.map(group=>group.filter(change=>keys.has(change)).map(change=>copy[change]).join(' · ')).filter(Boolean);
}
/** One prop: private editing paints no controls onto the capture plane. */
export function paintVersionBoard(ctx:CanvasRenderingContext2D,point:OfficePoint,board:VersionBoardDisplay,phase:Phase,locale:UiLocale,editable=false,guide?:'valid'|'invalid',swap?:Pick<BoardSwapPose,'panel'|'lift'>){
  const copy=VERSION_BOARD_COPY[locale],night=phase==='night';
  const area=(fill:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);};
  const line=(label:string,y:number,color:string,size:number,weight=600,x=0,width=102)=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.fillText(label,x,y,width);
  };
  ctx.save();ctx.translate(...point);
  ctx.fillStyle=night?'#15102094':'#30192645';
  ctx.beginPath();ctx.ellipse(0,1,39,4,0,0,Math.PI*2);ctx.fill();
  area('#594738',-29,-7,58,9); area('#907255',-33,-3,66,3);
  area(night?'#735844':'#9d6545',-12,-25,24,22);
  if(swap?.panel!=='none'){
  ctx.save();if(swap?.lift){ctx.beginPath();ctx.rect(-56,-63,112,55);ctx.clip();ctx.translate(0,-swap.lift);}
  area(night?'#745941':'#a67b57',-56,-63,112,55);
  area(night?'#967755':'#cda171',-56,-63,112,2);
  area(night?'#231d2e':'#392c3b',-53,-60,106,49);
  area(night?'#43314c':'#55425a',-52,-59,104,18);
  area('#c09868',-52,-41,104,1);
  for(const x of [-49,47])area('#c7a67d',x,-57,2,2);
  ctx.textAlign='center';ctx.textBaseline='middle';
  line(board.publishedVersion?copy.header+' · '+copy.published.replace('{version}',board.publishedVersion):copy.header,-55,'#ead2a8',5.8,700);
  line(copy.title.replace('{version}',board.runningVersion),-46,'#fff6e5',8.5,800,0,102);
  ctx.textAlign='left';
  versionBoardSummary(board,locale).forEach((change,i)=>{
    const y=-34.2+i*6.35;
    line(String(i+1)+'.',y,'#e6cfad',6.4,750,-47,10);
    line(change,y,'#f4e7f5',6.4,640,-37,87);
  });
  ctx.restore();
  }
  if(editable&&!swap){
    for(const x of [-47,-43])for(const y of [-56,-52,-48])area('#e9cc9f',x,y,2,2);
    area('#54413a',34,-8,20,12);
    area('#dbb58b',39,-5,9,2);area('#dbb58b',39,-5,2,7);area('#dbb58b',41,0,7,2);
  }
  if(guide){
    ctx.strokeStyle=guide==='valid'?'#acd68d':'#ef8f85';
    ctx.lineWidth=2;ctx.strokeRect(-57,-63,114,68);
  }
  ctx.restore();
}

/** Tiny decorative maintenance mascot, no roster identifiers or simulated
 * task output. Painted only by the bounded, floor-validated swap journey. */
export function paintBoardSwapHelper(c:CanvasRenderingContext2D,p:BoardSwapPose,phase:Phase){
 const ink='#352d3a',coat=phase==='night'?'#347b7c':'#559a91',light='#f2ddb4';
 const box=(color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 c.save();c.translate(...p.point);c.scale(p.facing,1);c.globalAlpha*=p.alpha;
 c.fillStyle='#241b2738';c.beginPath();c.ellipse(0,0,11,3,0,0,Math.PI*2);c.fill();
 box(ink,-8,-5-p.step,6,5);box(ink,2,-5+p.step,6,5);
 box(ink,-10,-20,20,15);box(coat,-8,-18,16,10);box(light,-3,-14,6,5);
 box(ink,-12,-32,24,14);box('#ac8d70',-10,-30,20,10);box('#d8f0d7',-6,-27,12,6);
 box(ink,-4,-26,2,3);box(ink,2,-26,2,3);box('#cba867',-2,-34,4,3);
 const arm=p.carry||p.lift>0;
 box(ink,8,arm?-21:-15,6,7);box(light,10,arm?-20:-14,4,4);
 if(p.carry){box(ink,11,-24,17,13);box('#b48861',12,-23,15,11);box('#43314c',14,-21,11,7);box('#e8cda4',16,-19,7,1);box('#e8cda4',17,-17,5,1);}
 c.restore();
}
