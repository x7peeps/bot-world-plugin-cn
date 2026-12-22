import type { HolidayTheme } from './holiday-art.ts';
import { paintOwnerOutfit } from './holiday-outfit.ts';
import type { PartyFrame, PartyKind, PartyPose } from './office-party.ts';

/** Walkable point behind the north desk. Align with the center of the tabletop. */
export const OWNER_DESK_FOOT = [692, 108] as const;
export type OwnerDeskAction = 'sit' | 'smoke' | 'drink' | 'phone';

const ink = '#172039', brass = '#edaa46', gold = '#ffe485', skin = '#ffd595';
// Colour the small pixel primitives directly. A canvas filter per pixel box
// forces a separate compositing pass on software-rendered WebViews.
function pixels(ctx: CanvasRenderingContext2D, light=1) {
  return (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = light===1 || color[0]!=='#' ? color : color.replace(/[0-9a-f]{2}/gi,
      channel=>Math.min(255,Math.round(parseInt(channel,16)*light)).toString(16).padStart(2,'0'));
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
}

/** The owner faces south. The visitor sees the walnut modesty panel, not the drawer pulls. */
export const OWNER_DESK_LABEL = [OWNER_DESK_FOOT[0],149] as const;
export function paintOwnerFurniture(ctx:CanvasRenderingContext2D, x:number, y:number, scale:number,
    bg:HTMLImageElement|null, light:number, occupied:boolean) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  const box = pixels(ctx, light);
  // Replace the old north-facing monitor with a strip of the adjacent wall from the same lighting pass.
  if (bg) ctx.drawImage(bg,682,96,39,20,-55,-12,46,20);
  box('#47241c',-75,41,136,17);
  box('#703922',-74,42,134,14);
  box('#83472a',-73,43,132,2);
  for(const x of [-70,55]) box('#cb8345',x,45,2,8);
  // Desk pad, notebook with binding on the owner's left (viewer right), and right-handed cup.
  box('#522e24',-56,8,110,27);
  box('#8a5840',-55,9,108,24);
  box('#43353a',-54,10,106,22);
  box('#2e222a',30,6,17,9);
  box('#624c46',31,6,15,7);
  box('#af8655',32,6,13,1);
  box('#a55437',24,15,17,15);
  box('#ffdf9b',24,16,16,13);
  box('#d67747',24,18,16,11);
  box('#77322b',38,18,2,11);
  box('#f1b169',27,23,8,2);
  box('#efd7ac',-49,16,7,6);
  box('#593329',-47,17,3,3);
  box('#312333',-45,14,13,13);
  box('#e5cda2',-44,14,11,11);
  box('#fff3cb',-44,13,11,6);
  box('#743622',-43,14,9,4);
  // Keyboard is on the near edge, space bar nearest the hands.
  box(ink,-18,6,36,10);
  box('#849298',-17,7,34,8);
  for(let i=-16;i<16;i+=4) for(const row of [10,13]) box('#263244',i,row,3,2);
  box('#e7dec6',-8,7,16,2);
  box(ink,-28,8,7,9);
  box('#b9cfd0',-27,9,5,6);
  // Rear housing, vents and hinge. Only the owner-facing edge leaks light.
  box(ink,-12,32,24,4);
  box('#74838a',-11,33,22,2);
  box(ink,-21,15,42,18);
  box(occupied?'#98e6fa':'#687078',-20,15,40,1);
  box('#465264',-20,17,40,14);
  box('#354055',-19,21,38,10);
  for(let i=-17;i<=16;i+=3) box(ink,i,19,2,1);
  box('#1e2537',-5,24,10,9);
  box('#849092',-3,25,6,9);
  box('#4c5360',-2,25,4,8);
  ctx.restore();
}

/** Screen-space foot anchor, design-to-screen scale and action-local clock (zero for reduced motion). */
export function paintOwnerDesk(ctx: CanvasRenderingContext2D, fx: number, fy: number, scale: number,
    action: OwnerDeskAction, elapsedMs: number, light = 1, holiday?: HolidayTheme): void {
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);
  const box = pixels(ctx, light);
  const t = Math.floor(elapsedMs / 100) / 10;
  const lift = Math.min(1, Math.max(0, .5 + Math.cos(t * 1.4) * .95));
  const bob = Math.round(Math.sin(t * 2));
  // Leather chair with brass studs and a padded rim, cropped at the back edge of the tabletop.
  box('#462435', -20, -26, 40, 31);
  box('#462435', -17, -30, 34, 6);
  box('#b35f40', -17, -26, 34, 27);
  box('#743238', -13, -24, 26, 27);
  for (const x of [-17, 15]) {
    for (const y of [-23, -16, -9]) box(brass, x, y, 2, 2);
  }
  box(ink, -14, -15, 28, 20);
  box(holiday?.secondary ?? '#427793', -12, -14, 24, 16);
  box(holiday?.primary ?? '#1d3657', -10, -12, 20, 17);
  box('#f9f2ce', -6, -14, 12, 6);
  box(holiday?.light ?? brass, -2, -10, 4, 13);
  if (holiday) {
    box(holiday.dark, -10, -1, 20, 4);
    box(holiday.accent, -3, -2, 6, 5);
    box(holiday.dark, -1, -1, 2, 3);
  }

  ctx.save();
  ctx.translate(0, bob);
  box(ink, -13, -35, 26, 20);
  box(ink, -10, -38, 20, 25);
  box(skin, -11, -30, 22, 13);
  box('#f4a670', -8, -17, 16, 2);
  box('#435374', -9, -36, 16, 3);
  box(ink, -11, -32, 4, 6);
  box(ink, 7, -32, 4, 4);
  const gaze = action === 'phone' ? 2 : 0;
  for (const x of [-6, 3]) box(ink, x + gaze, -25 + gaze, 3, t % 4.6 > 4.4 ? 1 : 4);
  box('#9e5043', -2, -19, 4, 2);
  if (holiday) {
    paintOwnerOutfit(ctx, holiday, 0, 0, 1, true);
  } else {
    // Gold three-point crown matches the roaming avatar.
    box('#84462b', -10, -43, 20, 7);
    box(brass, -9, -44, 18, 6);
    for (const x of [-9, -2, 5]) box(gold, x, x === -2 ? -51 : -48, 4, x === -2 ? 10 : 7);
    box('#3ccadc', -2, -43, 4, 4);
  }
  ctx.restore();

  box(ink, -17, -4, 12, 9);
  box(skin, -15, 0, 8, 7);
  if (action === 'phone') {
    const y = -13 + bob;
    box(ink, 1, y - 3, 14, 20);
    box('#47c5f6', 3, y - 1, 10, 15);
    box('#dbfaff', 4, y + 1 + Math.floor(t * 8) % 7, 8, 4);
    box(skin, 12, y + 7 - Math.round(Math.sin(t * 8) * 2), 7, 7);
    box('rgba(82,212,255,.24)', 0, -19, 11, 5);
  } else if (action === 'sit') {
    box(ink, 5, -4, 12, 9);
    box(skin, 7, 0, 8, 7);
  } else {
    const x = Math.round(16 - lift * 11), y = Math.round(-5 - lift * (13 - bob));
    box(ink, x + 1, y + 2, 7, 2 - y);
    box(ink, x - 2, y + 1, 12, 9);
    if (action === 'drink') {
      // Stemmed glass with a ruby bowl; tip toward the mouth.
      ctx.save();
      ctx.translate(x + 3, y + 3);
      ctx.rotate(-lift * .7);
      box('#ffedcf', -6, -8, 12, 8);
      box('#a1194a', -5, -5, 10, 6);
      box('#de4560', -3, 1, 6, 2);
      box('#ffedcf', -1, 3, 2, 7);
      box('#ffedcf', -5, 10, 10, 2);
      ctx.restore();
    } else {
      box('#cf803c', x - 4, y - 1, 6, 3);
      box('#fff8e0', x + 2, y - 1, 10, 3);
      box('#ff6029', x + 12, y - 1, 3, 3);
      for (let i = 0; i < 5; i++) {
        const age = (t * .64 + i / 5) % 1;
        box('rgba(246,246,255,' + (.85 - age * .7) + ')', x + 12 + Math.sin(age * 7) * 4,
          y - 5 - age * 21, 3 + Math.floor(age * 5), 3);
      }
    }
    box(skin, x, y + 2, 8, 6);
  }
  ctx.restore();
}

/** Wordless cues. No text, titles or conversation content enters this renderer. */
export function paintPartyCue(ctx: CanvasRenderingContext2D, fx: number, fy: number, scale: number,
    kind: PartyKind, elapsedMs: number): void {
  const frame = Math.floor(elapsedMs / 180);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);
  // Clear the roaming avatar's name tag and point toward the speaker.
  ctx.translate(0, -100 + Math.round(Math.sin(frame / 2) * 2));
  const box = pixels(ctx);
  const accent = kind === 'security' ? '#ff9378' : '#6de8df';
  box(ink, -20, -10, 40, 20);
  box(ink, -17, -13, 34, 26);
  box(ink, -4, 12, 8, 4);
  box(accent, -2, 11, 4, 3);
  if (kind === 'game') {
    box('#f6e9ce', -13, -6, 26, 10);
    for (const x of [-13, 7]) box('#f6e9ce', x, 3, 6, 4);
    box(ink, -11, -2, 8, 3);
    box(ink, -9, -4, 3, 7);
    box(frame % 2 ? '#ee4875' : brass, 4, -1, 3, 3);
    box(frame % 2 ? brass : '#ee4875', 8, -4, 3, 3);
  } else if (kind === 'dispatch' || kind === 'security') {
    box(accent, -12, -4, 12, 8);
    box(accent, -4, -6, 6, 12);
    box(accent, 1, -8, 4, 16);
    box(gold, -9, 4, 4, 5);
    for (const y of [-6, 0, 6]) box(gold, 8 + frame % 3, y - 1, 4, 2);
  } else {
    for (let i = 0; i < 3; i++) {
      const x = i * 9 - 12;
      const y = frame % 3 === i ? -5 : -2;
      box(i === 1 ? gold : accent, x, y, 6, 6);
      if (kind === 'meeting') box(accent, x - 1, y + 7, 8, 3);
    }
  }
  ctx.restore();
}

type Pixel = ReturnType<typeof pixels>;
function arcadeMatch(box: Pixel, owner: PartyPose, guest: PartyPose, ms: number) {
  const a = '#62f9fa', b = '#ff82af';
  // Screen inset of the painted arcade cabinet, with a tiny two-paddle rally.
  box('rgba(60,225,255,.16)', 1160, 541, 47, 24);
  box('#09213f', 1164, 545, 39, 16);
  for (let y = 546; y < 561; y += 4) box('#365977', 1183, y, 1, 2);
  const wave = (period: number) => 1 - Math.abs(2 * ((ms / period) % 1) - 1);
  const y = 547 + 9 * wave(640);
  box(a, 1166, 546 + 9 * wave(1920), 2, 5);
  box(b, 1199, 550 + Math.cos(ms * Math.PI / 960) * 3, 2, 5);
  box('#fff9cd', 1168 + 28 * wave(960), y, 3, 3);
  for (const [i,p] of [guest,owner].entries()) {
    const color = i ? b : a;
    const tap = (Math.floor(ms / 150) + i) % 2;
    const x = p.footX + (i ? -6 : 10), py = p.footY - (i ? 18 : 15) + tap;
    box(ink, x-11, py-5, 22, 10);
    box(color, x-9, py-4, 18, 7);
    box(ink, x-7, py-1, 5, 2);
    box(ink, x-6, py-3, 2, 5);
    box(tap ? gold : ink, x+3, py-1, 2, 2);
    box(tap ? ink : gold, x+6, py-3, 2, 2);
    for (const dx of [-12,7]) {
      box(ink, x+dx-1, py, 7, 6);
      box(skin, x+dx, py+1, 5, 4);
    }
  }
}

/** In design coordinates, after the actors. No outside state or message body is needed. */
export function paintPartyActivity(ctx: CanvasRenderingContext2D, frame: PartyFrame, elapsedMs: number, reduced: boolean) {
  if (frame.phase !== 'hold') return;
  const host = frame.owner ?? (frame.leaderId ? frame.bots.get(frame.leaderId) : undefined);
  if (!host) return;
  const guests = [...frame.bots.values()].filter(p => p !== host);
  if (!guests.length) return;
  const box = pixels(ctx);
  const ms = reduced ? 0 : elapsedMs;
  ctx.save();
  if (frame.kind === 'game') {
    arcadeMatch(box,host,guests[0],ms);
    paintPartyCue(ctx,host.footX-21,host.footY-2,1,'game',ms);
  } else if (frame.kind === 'talk' || frame.kind === 'meeting') {
    const turn = Math.floor(ms / 1500);
    const speaker = turn % 2 ? guests[Math.floor(turn / 2) % guests.length] : host;
    // Place a compact speech balloon beside the current speaker instead of covering the back row.
    const side = speaker.footX > host.footX ? -1 : 1;
    const x = speaker.footX + side * 31;
    const y = speaker.footY - (speaker === host ? 42 : 32);
    paintPartyCue(ctx,x,y+60,.6,frame.kind,ms);
    for (let i=0; i<2; i++) box(ink,x-side*(10+i*3),y+3+i*2,4,3);
  } else {
    const color = frame.kind === 'security' ? '#ff9378' : '#6de8df';
    // A small loudspeaker sits in the host's hand. Stagger the same card around the ring.
    paintPartyCue(ctx,host.footX+27,host.footY+37,.55,frame.kind,ms);
    for (const [i,p] of guests.entries()) {
      const phase = reduced ? 1 : (frame.progress - i / guests.length * .72) / .24;
      if (phase < 0) continue;
      const t = Math.min(1,phase);
      const dir = p.footX < host.footX ? -1 : 1;
      const x = host.footX + dir*23 + (p.footX - host.footX - dir*46)*t;
      const y = host.footY-9 + (p.footY - host.footY-4)*t - Math.sin(t*Math.PI)*8;
      // Keep the moving notes inside the assembly and behind intervening faces.
      if (guests.some(q => Math.abs(q.footX-x)<24 && y>q.footY-54 && y<q.footY-15)) continue;
      box(ink,x-7,y-5,14,11);
      box(color,x-6,y-4,12,9);
      box('#fff7d7',x-4,y-3,8,6);
      box(ink,x-3,y-2,6,1);
      box(ink,x-3,y,4,1);
    }
  }
  ctx.restore();
}
