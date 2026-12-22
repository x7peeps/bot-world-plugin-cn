import type { ThemeId } from '../src/types.ts';
import type { OfficePoint } from './assets-catalog.ts';
import type { OfficeBreakVisual } from './office-breaks.ts';
import type { PetalFacility } from './petal-recreation.ts';
import type { SoundscapeEngine, StudioFacilityCue } from './soundscape.ts';

const CUE: Readonly<Record<PetalFacility, StudioFacilityCue>> = {
  tea: 'studio_coffee', sofa: 'studio_sofa', cycle: 'studio_cycle',
  arcade: 'studio_arcade', books: 'studio_page', stretch: 'studio_stretch',
  yoga: 'studio_stretch', dumbbell: 'studio_stretch',
};

export const STUDIO_SOUND_RADIUS = 160;
const ACTION_HEAD_SECONDS = .60;
const MIN_GAP_MS = 1850;

export type StudioSoundFrame = {
  theme: ThemeId;
  live: boolean;
  userFoot?: OfficePoint;
  owner?: OfficeBreakVisual;
  bot?: OfficeBreakVisual | null;
  reducedMotion: boolean;
};

type LastAction = { botId: string; kind: string; time: number };

/** Observes the real activity phase, with no task content, writes, or queue to replay later. */
export class StudioFacilitySounds {
  private previousOwner?: LastAction;
  private previousBot?: LastAction;
  private lastPlayedMs = -Infinity;

  constructor(
    private readonly engine: Pick<SoundscapeEngine,'playCue'>,
    private readonly nowMs: () => number = () => performance.now(),
  ) {}

  step(frame: StudioSoundFrame): StudioFacilityCue | null {
    const ownerCue = this.observe(frame.owner, true);
    const botCue = this.observe(frame.bot, false);
    if (!frame.live || frame.reducedMotion || frame.theme !== 'startup_office') return null;
    const user = frame.userFoot, position = frame.bot?.position;
    const near = user && position &&
      Math.hypot(user[0] - position[0], user[1] - position[1]) <= STUDIO_SOUND_RADIUS;
    const cue = ownerCue ?? (near ? botCue : null);
    const now = this.nowMs();
    if (!cue || now - this.lastPlayedMs < MIN_GAP_MS || !this.engine.playCue(cue)) return null;
    this.lastPlayedMs = now;
    return cue;
  }

  private observe(visit: OfficeBreakVisual | null | undefined, owner: boolean): StudioFacilityCue | null {
    const previous = owner ? this.previousOwner : this.previousBot;
    const action = visit?.phase === 'action' ? visit : undefined;
    const next = action && { botId: action.botId, kind: action.kind, time: action.time };
    if (owner) this.previousOwner = next;
    else this.previousBot = next;
    if (!next || next.time > ACTION_HEAD_SECONDS) return null;
    if (previous && previous.botId === next.botId && previous.kind === next.kind &&
        next.time >= previous.time) return null;
    return Object.hasOwn(CUE,next.kind) ? CUE[next.kind as PetalFacility] : null;
  }
}

export function bindStudioSoundscape(
  engine: SoundscapeEngine,
  read: () => Omit<StudioSoundFrame,'reducedMotion'> & { replay: boolean },
): { refresh: () => void; dispose: () => void } {
  const activity = new StudioFacilitySounds(engine);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let focused = document.hasFocus();
  let timer: number | undefined;
  let eligibleLast = false;
  const refresh = (): void => {
    const f = read();
    const playbackBlocked = !focused || document.hidden || f.replay;
    engine.setPlaybackBlocked(playbackBlocked);
    // Re-arming consumes the current phase without a sound; do not announce an
    // action that began while the surface was hidden, muted or in reduced motion.
    const keep = !playbackBlocked && f.theme==='startup_office' && f.live &&
      !reduced.matches && engine.getMode()!=='off' && engine.isUnlocked();
    activity.step({...f, live:keep && eligibleLast, reducedMotion:reduced.matches});
    eligibleLast = keep;
    if (keep && timer === undefined) timer=window.setInterval(refresh,150);
    else if (!keep && timer !== undefined) {window.clearInterval(timer);timer=undefined;}
  };
  const focus=()=>{focused=true;refresh();};
  const blur=()=>{focused=false;refresh();};
  const visible=()=>{focused=document.hasFocus();refresh();};
  window.addEventListener('focus',focus);
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',visible);
  reduced.addEventListener('change',refresh);
  return {
    refresh,
    dispose() {
      if (timer!==undefined) window.clearInterval(timer);
      timer=undefined;
      window.removeEventListener('focus',focus);
      window.removeEventListener('blur',blur);
      document.removeEventListener('visibilitychange',visible);
      reduced.removeEventListener('change',refresh);
    },
  };
}
