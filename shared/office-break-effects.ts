import type {HolidayTheme} from './holiday-art.ts';
import type { OfficeInteractions } from './assets-catalog.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';

type ActorMotion = { slide: number; rise: number; turn: number; squash: number };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const k = clamp(n); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Offset only the motion inside a visit, preserving pickup and return timing.
export function activityProgress(a:OfficeBreakVisual):number {
  return a.progress + .055*(a.slot??0)*Math.sin(Math.PI*a.progress);
}

export function officeBreakActorMotion(a: OfficeBreakVisual, sharing=false): ActorMotion {
  const still = { slide: 0, rise: 0, turn: 0, squash: 1 };
  if (a.phase !== 'action') return still;
  const p = activityProgress(a);
  const blend = smooth(p / .18) * smooth((1 - p) / .17);
  const breath = Math.sin((a.time+.47*(a.slot??0)) * 3.2);
  if (a.kind === 'tea') {
    const sip = Math.sin(Math.PI * clamp((p - .49) / .32));
    return { slide: -3 * blend, rise: 3 * sip, turn: -.08 * sip, squash: 1 };
  }
  if(a.longSleep&&a.kind==='nap')return {slide:2,rise:-1,turn:-.23,squash:.83+.018*breath};
  if(a.longSleep&&a.kind==='sofa')return {slide:0,rise:23,turn:(a.slot===2?.28:-.34)+.016*breath,squash:.86};
  if (a.kind === 'sofa' && sharing) {
    const lean = a.slot===1 ? 1 : a.slot===2 ? -1 : 0;
    return { slide: 0, rise: 25*blend, turn: (.22*lean+.035*breath)*blend, squash: 1-(.14-.03*breath)*blend };
  }
  if (a.kind === 'sofa') return { slide: -8 * blend, rise: 28 * blend, turn: -.68 * blend, squash: 1 - .23 * blend + .027 * breath * blend };
  if (a.kind === 'stretch' || a.kind === 'yoga') {
    const flex = Math.sin(a.time * 1.55) * (a.kind==='stretch'?1:-1);
    return { slide: flex * 9, rise: Math.abs(flex) * 7, turn: flex * .23, squash: 1 + Math.abs(flex) * .11 };
  }
  if (a.kind === 'phone'||a.kind==='slack') return { slide: 4 * blend, rise: -2 * blend, turn: -.11 * blend + .035 * breath * blend, squash: 1 };
  if (a.kind === 'books') return {slide:-2*blend,rise:0,turn:.035*blend*Math.sin(a.time*2.5+(a.slot??0)),squash:1};
  if (a.kind === 'cycle') return {slide:-8,rise:16,turn:0,squash:1};
  if (a.kind === 'dumbbell') return still;
  if (a.kind==='records') {
    const reach=Math.max(0,1-Math.abs(p-.31)/.16);
    return {slide:reach*6,rise:0,turn:reach*.13,squash:1};
  }
  if (a.kind === 'window') return {slide:0,rise:0,turn:.034*breath*blend,squash:1};
  if (a.kind === 'arcade') return {slide:.9*blend*Math.sin(a.time*6+(a.slot??0)*2),rise:0,turn:.05*blend,squash:1};
  const doze = smooth((p - .11) / .26) * smooth((.85 - p) / .13);
  const wake = Math.sin(Math.PI * clamp((p - .76) / .24));
  return { slide: 4 * doze, rise: -2 * doze + 7 * wake, turn: -.23 * doze + .07 * wake * Math.sin(a.time * 38), squash: 1 - .21 * doze + .035 * breath * doze };
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, v: number, fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, u, v, 0, 0, Math.PI * 2); ctx.fill();
}

function steam(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, opacity: number): void {
  for (let n = 0; n < 3; n++) {
    const phase = (time * 1.15 + n * .31) % 1;
    const px = x + (n - 1) * 3, py = y - phase * 15;
    ctx.strokeStyle = `rgba(255,244,206,${Math.sin(phase * Math.PI) * opacity})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.bezierCurveTo(px - 4, py - 4, px + 5, py - 7, px + 1, py - 10); ctx.stroke();
  }
}

function cup(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ellipse(ctx, x + 1, y + 5, 7, 2.7, '#45251f99');
  ctx.strokeStyle = '#f9d998'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x + 5, y, 3.6, 2.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e8b374'; ctx.beginPath();
  ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + 4, y + 5); ctx.quadraticCurveTo(x, y + 8, x - 4, y + 5); ctx.closePath(); ctx.fill();
  ellipse(ctx, x, y - 4, 6, 2.6, '#fff1ca');
  ellipse(ctx, x, y - 3.8, 4.5, 1.55, '#743c21');
}

/** Paint only the visual overlay; background and actor layers retain their normal depth ordering. */
export function paintOfficeBreakProps(
  ctx: CanvasRenderingContext2D,
  a: OfficeBreakVisual,
  geometry: OfficeInteractions,
  layer: 'below' | 'above',
  holiday?:HolidayTheme, reduced=false,
): void {
  if (a.manual && (a.cargoProgress ?? 0) < 1) return;
  const [x, y] = a.position;
  const p = activityProgress(a);
  const t = reduced?1.5:a.time+.47*(a.slot??0);
  if (a.phase === 'inbound' && a.kind === 'tea' && layer === 'above') {
    cup(ctx, x + (a.heading === 'Left' ? -18 : 18), y - 33);
    steam(ctx, x + (a.heading === 'Left' ? -18 : 18), y - 39, t, .5);
  }
  if (a.phase !== 'action') return;
  const blend = smooth(p / .15) * smooth((1 - p) / .12);
  if (a.kind === 'tea' && layer === 'above') {
    const spot = geometry.spots.tea;
    // The first person pours at the machine. Neighbours take cups from
    // the counter directly in front of them, never through another visitor.
    const [mx, my] = a.slot ? [x-14,spot.prop[1]+8] : spot.prop;
    const [lx, ly] = spot.detail;
    const take = smooth((p - .30) / .19);
    const sip = Math.sin(Math.PI * clamp((p - .48) / .32));
    const cx = lerp(mx, x - 17 - sip * 6, take);
    const cy = lerp(my, y - 31 - sip * 18, take) - Math.sin(Math.PI * take) * 11;
    if (!a.slot && p < .34) {
      ellipse(ctx, lx, ly, 2.1, 2.1, '#ffd086');
      const pour = smooth(p * 8) * smooth((.34 - p) * 10);
      ctx.strokeStyle = `rgba(232,162,85,${pour})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mx, my - 11); ctx.lineTo(mx + 1, my - 3); ctx.stroke();
    }
    cup(ctx, cx, cy); steam(ctx, cx, cy - 5, t, .85);
  } else if (a.kind === 'sofa' && layer === 'below') {
    const cx=x, cy=y-43;
    const px=x+9, py=y-42;
    const breathe = .5 + .5 * Math.sin(t * 3.2);
    ellipse(ctx, cx - 4, cy + 3, 20, 8 + breathe * 2, `rgba(65,26,20,${blend * .38})`);
    const pillow = ctx.createRadialGradient(px, py, 2, px, py, 15);
    pillow.addColorStop(0, `rgba(255,228,163,${blend * (.28 + breathe * .19)})`);
    pillow.addColorStop(1, 'rgba(255,228,163,0)');
    ellipse(ctx, px, py + breathe * 2, 15, 10, pillow);
  } else if (a.kind === 'phone' && layer === 'above') {
    const py = y - 38 - 2 * Math.sin(t * 7);
    const px = x + 20;
    ctx.globalAlpha *= blend;
    ctx.save(); ctx.translate(px, py); ctx.rotate(.21);
    ctx.fillStyle = '#17263d'; ctx.fillRect(-4.5, -7, 9, 14);
    ctx.fillStyle = '#77d8c5'; ctx.fillRect(-2.8, -5.5, 5.6, 9);
    ctx.fillStyle = '#cbe9e6'; ctx.fillRect(-1.4, 5, 2.8, 1); ctx.restore();
  } else if (a.kind === 'slack' && layer === 'above') {
    const px=x+20,py=y-33;
    ctx.globalAlpha*=blend;
    ctx.fillStyle='#3d2a49';ctx.fillRect(px-8,py-4,16,8);
    ctx.fillStyle='#231f36';ctx.fillRect(px-6,py+2,12,3);
    ctx.fillStyle='#ecd9ec';ctx.fillRect(px-5,py-1,4,1);ctx.fillRect(px-3.5,py-2.5,1,4);
    ctx.fillStyle='#a9efd2';ctx.fillRect(px+3,py-2,2,2);
    ctx.fillStyle='#f4aebe';ctx.fillRect(px+5,py,2,2);
  } else if (a.kind === 'window' && layer === 'above') {
    const breath=.4+.6*Math.sin(Math.PI*p);
    ctx.globalAlpha*=blend*breath*.75;
    const wx=x+3,wy=y-72;
    ctx.fillStyle=holiday?.light??'#f4d8a8';
    const n=2+Math.sin(t*1.4);
    ctx.fillRect(wx-n,wy-.65,n*2,1.3);ctx.fillRect(wx-.65,wy-n,1.3,n*2);
    ctx.fillRect(wx-9,wy+12,2,2);ctx.fillRect(wx+11,wy-7,1.6,1.6);
  } else if ((a.kind==='nap'||a.longSleep&&a.kind==='sofa') && layer==='above') {
    if (p > .25 && p < .84) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let n = 0; n < 3; n++) {
        const climb = (t * .98 + n / 3) % 1;
        ctx.font = `700 ${8 + climb * 8}px system-ui,sans-serif`;
        ctx.fillStyle = `rgba(218,236,255,${Math.sin(climb * Math.PI) * .9 * blend})`;
        ctx.fillText('z', x + 17 + climb * 16, y - (a.kind==='sofa'?61:43) - climb * 20);
      }
    } else if (p >= .84) {
      ellipse(ctx, x + 17, y - 56, 2.5, 2.5, `rgba(255,224,149,${blend})`);
    }
  }
}
