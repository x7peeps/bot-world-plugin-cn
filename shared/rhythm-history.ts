import {RHYTHM_LEVELS,RHYTHM_MAX_SCORE,starsFor,type RhythmResult,type RhythmStars} from './rhythm-engine.ts';

/** An app-local key only, never a device account, bot id, workspace id or network address. */
export const RHYTHM_STORAGE_KEY='botWorld.rhythmPractice.v1';
const PROFILE_LIMIT=16,MAX_BYTES=32_768,MAX_ROUNDS=100_000,MAX_TIME=RHYTHM_LEVELS[3].duration*MAX_ROUNDS,MAX_RECENT=64;
const idPattern=/^[a-z0-9-]{1,64}$/u;
export type ProfileKind='human'|'bot';
export type BoardSort='practice'|'rounds'|'level'|'score'|'combo';
type BaseStat={practiceMs:number;rounds:number;bestScore:number;bestCombo:number;stars:RhythmStars};
export type RhythmProfile={id:string;kind:ProfileKind;name:string;levels:BaseStat[];practiceMs:number;rounds:number;topLevel:number;bestScore:number;bestCombo:number};
type StoredProfile=Pick<RhythmProfile,'id'|'name'|'kind'|'levels'>;
export type RhythmData={v:1;profiles:StoredProfile[];recent:string[];selected:string};
export interface RhythmStorage{getItem(key:string):string|null;setItem(key:string,value:string):void;}
const clearStat=():BaseStat=>({practiceMs:0,rounds:0,bestScore:0,bestCombo:0,stars:0});
const freshProfile=(id:string,kind:ProfileKind,name:string):StoredProfile=>({id,kind,name,levels:RHYTHM_LEVELS.map(clearStat)});
const fresh=():RhythmData=>({v:1,profiles:[freshProfile('me','human',''),freshProfile('bot-demo','bot','Bot 01')],recent:[],selected:'me'});
const whole=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
function shape(v:unknown,keys:string[]):v is Record<string,unknown>{
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
}
export function cleanRhythmName(value:unknown):string|null{
  if(typeof value!=='string'||value.length>64)return null;
  const text=value.normalize('NFC').trim().replace(/ {2,}/gu,' ');
  return text&&!/\p{N}{5,}/u.test(text)&&Array.from(text).length<=20&&text.length<=28&&/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ·_-]*$/u.test(text)?text:null;
}
function readStat(raw:unknown,level:number):BaseStat|null{
  if(!shape(raw,['practiceMs','rounds','bestScore','bestCombo','stars']))return null;
  const {practiceMs,rounds,bestScore,bestCombo,stars}=raw;
  const l=RHYTHM_LEVELS[level];
  if(!whole(rounds,MAX_ROUNDS)||!whole(practiceMs,MAX_TIME)||!whole(bestScore,RHYTHM_MAX_SCORE)||
    !whole(bestCombo,l.cues.length)||!whole(stars,3)||practiceMs>rounds*l.duration||practiceMs%l.duration||
    rounds===0&&(practiceMs||bestCombo||bestScore||stars)||stars>0&&(!bestCombo||!practiceMs))return null;
  return {practiceMs,rounds,bestScore,bestCombo,stars:stars as RhythmStars};
}
function parse(data:unknown):RhythmData|null{
  if(!shape(data,['v','profiles','recent','selected'])||data.v!==1||!Array.isArray(data.profiles)||
    !data.profiles.length||data.profiles.length>PROFILE_LIMIT||!Array.isArray(data.recent)||data.recent.length>MAX_RECENT||
    data.recent.some(x=>typeof x!=='string'||!idPattern.test(x))||new Set(data.recent).size!==data.recent.length||
    typeof data.selected!=='string')return null;
  const profiles:StoredProfile[]=[];
  for(const p of data.profiles){
    if(!shape(p,['id','kind','name','levels']))return null;
    const {id,kind,name,levels}=p;
    if(typeof id!=='string'||!idPattern.test(id)||profiles.some(x=>x.id===id)||kind!=='human'&&kind!=='bot'||
      id==='me'&&kind!=='human'||!(id==='me'&&name==='')&&(!cleanRhythmName(name)||name!==cleanRhythmName(name))||
      !Array.isArray(levels)||levels.length!==RHYTHM_LEVELS.length)return null;
    const stats=levels.map(readStat);
    if(stats.some(x=>!x))return null;
    profiles.push({id,kind,name:name as string,levels:stats as BaseStat[]});
  }
  if(!profiles.some(p=>p.id==='me')||!profiles.some(p=>p.id===data.selected))return null;
  return {v:1,profiles,recent:[...data.recent],selected:data.selected};
}
export function loadRhythmData(raw:unknown):{status:'ok'|'empty'|'invalid';data:RhythmData}{
  if(raw===null||raw===undefined)return {status:'empty',data:fresh()};
  if(typeof raw==='string'&&raw.length<=MAX_BYTES){
    try{const data=parse(JSON.parse(raw));if(data)return {status:'ok',data};}catch{}
  }
  return {status:'invalid',data:fresh()};
}
function profile(p:StoredProfile):RhythmProfile{
  let practiceMs=0,rounds=0,topLevel=0,bestScore=0,bestCombo=0;
  p.levels.forEach((s,i)=>{
    practiceMs+=s.practiceMs;rounds+=s.rounds;
    if(s.stars)topLevel=Math.max(topLevel,i+1);
    bestScore=Math.max(bestScore,s.bestScore);bestCombo=Math.max(bestCombo,s.bestCombo);
  });
  return {...p,levels:p.levels.map(s=>({...s})),practiceMs,rounds,topLevel,bestScore,bestCombo};
}
export function sortRhythmProfiles(data:RhythmData,by:BoardSort,kind:ProfileKind){
  const primary:Record<BoardSort,'practiceMs'|'rounds'|'topLevel'|'bestScore'|'bestCombo'>={practice:'practiceMs',rounds:'rounds',level:'topLevel',score:'bestScore',combo:'bestCombo'};
  const key=primary[by];
  return data.profiles.filter(p=>p.kind===kind).map(profile).sort((a,b)=>
    b[key]-a[key]||b.practiceMs-a.practiceMs||b.rounds-a.rounds||b.bestScore-a.bestScore||b.bestCombo-a.bestCombo||
    (a.id==='me'?-1:b.id==='me'?1:a.id<b.id?-1:a.id>b.id?1:0));
}
function validResult(v:RhythmResult){
  const l=RHYTHM_LEVELS[v?.level];
  return !!l&&typeof v.automated==='boolean'&&whole(v.score,RHYTHM_MAX_SCORE)&&whole(v.hits,l.cues.length)&&
    whole(v.longestCombo,v.hits)&&v.total===l.cues.length&&v.stars===starsFor(v.hits,v.total)&&v.crown===(v.stars===3)&&
    v.effectiveMs===(v.hits?l.duration:0);
}
let counter=0;
function profileId(){return 'p-'+Date.now().toString(36)+'-'+(++counter).toString(36)+'-'+Math.random().toString(36).slice(2,8);}
export class RhythmHistory{
  private current=fresh();
  private store:RhythmStorage|undefined;
  persistence:'durable'|'volatile'|'damaged'='durable';
  constructor(store?:RhythmStorage){this.store=store;if(!store)this.persistence='volatile';this.refresh();}
  get data(){return structuredClone(this.current);}
  refresh(){
    if(this.persistence!=='durable'||!this.store)return;
    try{
      const got=loadRhythmData(this.store.getItem(RHYTHM_STORAGE_KEY));
      if(got.status==='invalid'){this.persistence='damaged';return;}
      // Do not discard another pane's newer records or load malformed data.
      this.current=got.data;
    }catch{this.persistence='volatile';}
  }
  private save(){
    if(this.persistence!=='durable'||!this.store)return;
    try{this.store.setItem(RHYTHM_STORAGE_KEY,JSON.stringify(this.current));}
    catch{this.persistence='volatile';}
  }
  profile(id:string){
    const p=this.current.profiles.find(x=>x.id===id);return p?profile(p):null;
  }
  highestUnlocked(id:string){
    const p=this.profile(id);if(!p)return 0;
    if(p.kind==='bot')return RHYTHM_LEVELS.length-1;
    let next=0;while(next<RHYTHM_LEVELS.length-1&&p.levels[next].stars>0)next++;
    return next;
  }
  select(id:string){this.refresh();if(!this.profile(id))return false;this.current.selected=id;this.save();return true;}
  add(raw:string,kind:ProfileKind){
    this.refresh();const name=cleanRhythmName(raw);
    if(!name||kind!=='human'&&kind!=='bot'||this.current.profiles.length>=PROFILE_LIMIT)return null;
    const id=profileId();this.current.profiles.push(freshProfile(id,kind,name));this.current.selected=id;this.save();return id;
  }
  rename(id:string,raw:string){
    this.refresh();const p=this.current.profiles.find(x=>x.id===id),name=cleanRhythmName(raw);
    if(!p||!name)return false;
    p.name=name;this.save();return true;
  }
  remove(id:string){
    this.refresh();
    const index=this.current.profiles.findIndex(p=>p.id===id);
    if(index<0||id==='me')return false;
    this.current.profiles.splice(index,1);
    if(this.current.selected===id)this.current.selected='me';
    this.save();return true;
  }
  reset(){
    this.current=fresh();
    if(this.store)this.persistence='durable';
    this.save();return this.persistence==='durable';
  }
  record(id:string,roundId:string,result:RhythmResult){
    this.refresh();
    const p=this.current.profiles.find(x=>x.id===id);
    if(!p||!idPattern.test(roundId)||this.current.recent.includes(roundId)||!validResult(result)||
      result.automated!==(p.kind==='bot')||result.level>this.highestUnlocked(id))return false;
    const stats=p.levels[result.level];
    if(stats.rounds>=MAX_ROUNDS)return false;
    stats.practiceMs+=result.effectiveMs;stats.rounds++;
    stats.bestScore=Math.max(stats.bestScore,result.score);
    stats.bestCombo=Math.max(stats.bestCombo,result.longestCombo);
    stats.stars=Math.max(stats.stars,result.stars) as RhythmStars;
    this.current.recent=[...this.current.recent.slice(-(MAX_RECENT-1)),roundId];
    this.save();return true;
  }
}
