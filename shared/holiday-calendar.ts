// Only civil dates enter the calendar. UTC below is an arithmetic coordinate,
// never the timezone used to decide which day it is on the viewer's device.
export const HOLIDAY_REGIONS = ['CN','KR','US','INTL'] as const;
export type HolidayRegion = typeof HOLIDAY_REGIONS[number];

type Rule =
  | {kind:'fixed'; month:number; day:number}
  | {kind:'weekday'; month:number; weekday:number; occurrence:number}
  | {kind:'chinese'|'dangi'; month:number; day:number};
const fixed=(month:number,day:number):Rule=>({kind:'fixed',month,day});
const lunar=(month:number,day:number,kind:'chinese'|'dangi'='chinese'):Rule=>({kind,month,day});
function festival<T extends string>(id:T,regions:readonly HolidayRegion[],rule:Rule,priority=10) {
  return {id,regions,rule,priority};
}

export const HOLIDAYS = [
  festival('newYear',HOLIDAY_REGIONS,fixed(1,1),40),
  festival('lunarNewYear',['CN'],lunar(1,1),30),
  festival('seollal',['KR'],lunar(1,1,'dangi'),20),
  festival('lantern',['CN'],lunar(1,15),30),
  festival('valentine',HOLIDAY_REGIONS,fixed(2,14)),
  festival('women',['CN','INTL'],fixed(3,8)),
  festival('earth',HOLIDAY_REGIONS,fixed(4,22)),
  festival('labor',['CN','KR','INTL'],fixed(5,1)),
  festival('childrenKR',['KR'],fixed(5,5)),
  festival('children',['CN','INTL'],fixed(6,1)),
  festival('dragonBoat',['CN'],lunar(5,5),30),
  festival('independence',['US'],fixed(7,4)),
  festival('qixi',['CN'],lunar(7,7),30),
  festival('liberation',['KR'],fixed(8,15)),
  festival('usLabor',['US'],{kind:'weekday',month:9,weekday:1,occurrence:1}),
  festival('midAutumn',['CN'],lunar(8,15),30),
  festival('chuseok',['KR'],lunar(8,15,'dangi'),20),
  festival('national',['CN'],fixed(10,1)),
  festival('hangul',['KR'],fixed(10,9)),
  festival('halloween',['US','INTL'],fixed(10,31)),
  festival('thanksgiving',['US'],{kind:'weekday',month:11,weekday:4,occurrence:4}),
  festival('christmas',HOLIDAY_REGIONS,fixed(12,25)),
  festival('eve',HOLIDAY_REGIONS,fixed(12,31)),
] as const;
export type HolidayId = typeof HOLIDAYS[number]['id'];
export type HolidaySettings = {
  enabled:boolean;
  regions:readonly HolidayRegion[];
  preview:HolidayId|null;
  timeZone:string;
};
export function defaultHolidaySettings():HolidaySettings {
  return {enabled:true,regions:[...HOLIDAY_REGIONS],preview:null,timeZone:''};
}

const DAY=86_400_000;
const iso=(timestamp:number)=>new Date(timestamp).toISOString().slice(0,10);
const definitions=new Map(HOLIDAYS.map(h=>[h.id,h] as const));

// ICU releases can disagree at midnight. In 2027 the two new years even
// fall on different civil dates. Pin release calendars for deterministic play.
// https://www.hko.gov.hk/en/gts/time/conversion.htm
// https://www.korea.kr/briefing/pressReleaseView.do?newsId=156768474
const releaseDates:Readonly<Record<number,Partial<Record<HolidayId,string>>>>={
  2026:{lunarNewYear:'02-17',lantern:'03-03',dragonBoat:'06-19',qixi:'08-19',midAutumn:'09-25',seollal:'02-17',chuseok:'09-25'},
  2027:{lunarNewYear:'02-06',lantern:'02-20',dragonBoat:'06-09',qixi:'08-08',midAutumn:'09-15',seollal:'02-07',chuseok:'09-15'},
};

const lunarCache=new Map<string,string|null>();
function lunarDate(id:HolidayId,year:number,rule:Extract<Rule,{kind:'chinese'|'dangi'}>):string|null {
  if(year<1900||year>2100)return null;
  const pinned=releaseDates[year]?.[id];
  if(pinned)return year+'-'+pinned;
  const key=year+id;
  if(lunarCache.has(key))return lunarCache.get(key)!;
  let result:string|null=null;
  try {
    const fmt=new Intl.DateTimeFormat('en-US',{
      calendar:rule.kind,timeZone:'UTC',numberingSystem:'latn',month:'numeric',day:'numeric',
    });
    if(fmt.resolvedOptions().calendar===rule.kind){
      // Start at earliest possible new year + minimum intervening lunations.
      // A year can include a leap month. Exact month match excludes e.g. "6bis".
      const first=Date.UTC(year,0,20)+(29*(rule.month-1)+rule.day-1)*DAY;
      for(let i=0;i<=72;i++){
        const t=first+i*DAY;
        const parts=fmt.formatToParts(t);
        if(parts.find(p=>p.type==='month')?.value===String(rule.month) &&
           parts.find(p=>p.type==='day')?.value===String(rule.day)){
          result=iso(t);
          break;
        }
      }
    }
  } catch {
    // No calendar support. Never substitute a Gregorian date for a lunar one.
  }
  lunarCache.set(key,result);
  return result;
}

export function holidayDate(id:HolidayId,year:number):string|null {
  if(!Number.isInteger(year)||year<1000||year>9999)return null;
  const r=definitions.get(id)?.rule;
  if(!r)return null;
  if(r.kind==='fixed')return iso(Date.UTC(year,r.month-1,r.day));
  if(r.kind==='weekday'){
    const first=new Date(Date.UTC(year,r.month-1,1));
    const offset=(r.weekday-first.getUTCDay()+7)%7+7*(r.occurrence-1);
    return iso(first.getTime()+offset*DAY);
  }
  return lunarDate(id,year,r);
}

// Cache the current zone formatter, including invalid-zone fallback. Hours are
// never inferred by adding 24h to a local midnight (DST days can be shorter).
let zoneName='';
let formatter:Intl.DateTimeFormat|undefined;
function civilDay(now:Date,timeZone:string):number {
  if(timeZone!==zoneName){
    zoneName=timeZone;
    formatter=undefined;
    if(timeZone){
      try {
        formatter=new Intl.DateTimeFormat('en-US',{timeZone,calendar:'gregory',numberingSystem:'latn',
          year:'numeric',month:'numeric',day:'numeric'});
      } catch { /* Fall back to the device calendar. */ }
    }
  }
  if(!formatter)return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  const parts=formatter.formatToParts(now);
  const get=(part:string)=>Number(parts.find(p=>p.type===part)?.value);
  return Date.UTC(get('year'),get('month')-1,get('day'));
}

let previous:{day:number;mask:number;id:HolidayId|null}|undefined;
export function resolveHoliday(now:Date,settings:HolidaySettings):HolidayId|null {
  if(!settings.enabled)return null;
  if(settings.preview&&definitions.has(settings.preview))return settings.preview;
  if(!Number.isFinite(now.getTime())||!settings.regions.length)return null;
  const day=civilDay(now,settings.timeZone);
  const mask=HOLIDAY_REGIONS.reduce((m,r,i)=>settings.regions.includes(r)?m|(1<<i):m,0);
  if(previous?.day===day&&previous.mask===mask)return previous.id;
  const year=new Date(day).getUTCFullYear();
  let id:HolidayId|null=null;
  let best=-Infinity;
  for(const h of HOLIDAYS){
    if(!h.regions.some(r=>settings.regions.includes(r)))continue;
    const nextYear=h.id==='newYear'&&day>=Date.UTC(year,11,29);
    const date=holidayDate(h.id,nextYear?year+1:year);
    if(!date)continue;
    const remaining=(Date.parse(date)-day)/DAY;
    if(remaining<0||remaining>3)continue;
    // Actual day always wins. Otherwise choose the nearest date, except
    // New Year's countdown takes over from Eve on Dec 29–30. Ties use
    // CN lunar, KR lunar, then fixed dates, in stable calendar order.
    const score=(remaining===0?1000:nextYear?500:0)-100*remaining+h.priority;
    if(score>best){best=score;id=h.id;}
  }
  // The Petal office keeps its Christmas installation from Dec 20 through
  // Jan 5. The existing New Year's countdown and actual daily themes still win.
  if(!id&&((day>=Date.UTC(year,11,20))||day<=Date.UTC(year,0,5))&&
    definitions.get('christmas')!.regions.some(r=>settings.regions.includes(r)))id='christmas';
  previous={day,mask,id};
  return id;
}
