import type { UiLocale } from '../src/types.ts';
import type { StudioAssistantActor } from './studio-assistants.ts';

const deskGestures = ['nod','lean','tap'] as const;
export type CrewGesture = 'hop' | typeof deskGestures[number];
export type CrewSticker = 'think' | 'typing' | 'sparkle' | 'heart' | 'wait' | 'check' | 'warning';
type Sample = { id: string; gesture?: CrewGesture; lift: number; slide: number; tilt: number;
  sticker?: CrewSticker; chatter?: string; alpha: number };

const chatter: Record<UiLocale,Record<'working'|'waiting',readonly string[]>> = {
  'zh-CN':{working:['哒哒','嗯嗯','好嘞'],waiting:['唔…','咕噜','等一下']},
  en:{working:['tap tap','hmm','got it'],waiting:['hmm…','bloop','one sec']},
  ko:{working:['톡톡','음음','좋아'],waiting:['음…','뽀글','잠깐']},
};
const workStickers = ['typing','think','sparkle','heart'] as const;
export const STUDIO_MAX_ASSISTANT_GESTURES = 4;
export const STUDIO_MAX_ASSISTANT_STICKERS = 3;

function seed(id: string): number {
  let n=2166136261;
  for(let i=0;i<id.length;i++) n=Math.imul(n^id.charCodeAt(i),16777619);
  return (n^(n>>>15))>>>0;
}

export function studioCrewEffects(actors: readonly StudioAssistantActor[], locale: UiLocale, reduced: boolean): Sample[] {
  if(reduced) return [];
  const samples:Sample[]=[];
  let motionCount=0, stickerCount=0;
  const families=new Set<string>();
  // The scheduler selects at most one hop. Save one motion slot for it without delaying
  // a completion sticker or synchronizing the smaller seated gestures.
  const hopping = actors.find(a => a.phase === 'working' && a.hopProgress !== undefined)?.id;
  const motionLimit = STUDIO_MAX_ASSISTANT_GESTURES - Number(hopping !== undefined);
  // Completion gets a brief visual acknowledgment before idle chatter when both compete for room.
  const ranked=actors.map(a=>({a,n:seed(a.id)})).sort((p,q)=>Number(q.a.phase==='leaving')-Number(p.a.phase==='leaving') || p.n-q.n);
  for (const {a,n} of ranked) {
    const working=a.phase==='working', waiting=a.phase==='waiting', exit=a.phase==='leaving';
    if (!working && !waiting && !exit) continue;
    const span=working ? 5.6+(n%19)*.18 : 9.4+(n%13)*.29;
    const clock=(a.age ?? 0)+((n>>>5)%110)*.086;
    const cycle=Math.floor(clock/span);
    const local=clock-cycle*span;
    const expression=(n+cycle*7)>>>0;
    let lift=0,slide=0,tilt=0,gesture:CrewGesture|undefined;
    if (working && a.id === hopping && a.hopProgress !== undefined) {
      gesture='hop';
      lift=3.2*Math.sin(Math.PI*a.hopProgress)**2;
    } else if (working && local<.90 && motionCount<motionLimit) {
      gesture=deskGestures[expression%deskGestures.length];
      const p=local/.90;
      const envelope=Math.sin(Math.PI*p)**2;
      const sign=a.facing==='Right'?1:-1;
      if (gesture==='nod') tilt=.042*envelope*Math.sin(p*Math.PI*3);
      else if (gesture==='lean') {
        slide=sign*.35*envelope;
        tilt=sign*.049*envelope;
      } else {
        // Seated typing reads as a tiny shoulder tick, not a smaller hop.
        tilt=.019*envelope*Math.sin(Math.PI*p*7);
      }
      motionCount++;
    }
    let mark:CrewSticker|undefined, text:string|undefined, alpha=0;
    const ex=exit?a.phaseAge??0:local;
    if (ex<(exit?1.25:working?1.35:.96) && stickerCount<STUDIO_MAX_ASSISTANT_STICKERS && !families.has(a.parentBotId)) {
      mark=exit ? (a.activity==='failed'?'warning':a.activity==='done'?'check':'sparkle')
        : working ? workStickers[expression%4] : 'wait';
      if (!exit && expression%3===0) text=chatter[locale][working?'working':'waiting'][Math.floor(expression/3)%3];
      alpha=Math.min(1,.25+ex*5,((exit?1.25:working?1.35:.96)-ex)*7);
      families.add(a.parentBotId);
      stickerCount++;
    }
    if (gesture || mark) samples.push({id:a.id,gesture,lift,slide,tilt,sticker:mark,chatter:text,alpha});
  }
  return samples;
}

export function createStudioCrewFrame(actors:readonly StudioAssistantActor[],locale:UiLocale,reduced:boolean){
  const effects=studioCrewEffects(actors,locale,reduced);
  return {actors,effects};
}
export type StudioCrewFrame=ReturnType<typeof createStudioCrewFrame>;
