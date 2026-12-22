import { assert, test } from 'orca/testing';
import {
  HOLIDAYS, defaultHolidaySettings, holidayDate, resolveHoliday,
  type HolidayId, type HolidaySettings,
} from '../shared/holiday-calendar.ts';

const on=(instant:string,changes:Partial<HolidaySettings>={})=>
  resolveHoliday(new Date(instant),{...defaultHolidaySettings(),timeZone:'UTC',...changes});

test('Christmas opens December 20 to January 5 in local civil time and resets at midnight',()=>{
  const local=defaultHolidaySettings();
  assert.equal(local.timeZone,'');
  assert.equal(resolveHoliday(new Date(2026,11,19,23,59,59,999),local),null);
  assert.equal(resolveHoliday(new Date(2026,11,20,0,0,0),local),'christmas');
  assert.equal(resolveHoliday(new Date(2026,11,25,23,59,59,999),local),'christmas');
  assert.equal(resolveHoliday(new Date(2027,0,5,23,59,59,999),local),'christmas');
  assert.equal(resolveHoliday(new Date(2027,0,6,0,0,0),local),null);
  assert.equal(resolveHoliday(new Date(2026,11,20),{...local,timeZone:'Not/A_Zone'}),'christmas');
  assert.equal(resolveHoliday(new Date(NaN),local),null);
});

test('holiday calendar respects timezone changes, including elapsed hours across daylight saving',()=>{
  const t='2026-12-19T15:30:00Z';
  assert.equal(on(t,{timeZone:'Asia/Seoul'}),'christmas');
  assert.equal(on(t,{timeZone:'Asia/Shanghai'}),null);
  assert.equal(on('2027-01-06T07:59:59Z',{timeZone:'America/Los_Angeles'}),'christmas');
  assert.equal(on('2027-01-06T08:00:00Z',{timeZone:'America/Los_Angeles'}),null);
  // March 8 2026 is a 23-hour Sunday in New York.
  const ny={timeZone:'America/New_York'};
  assert.equal(on('2026-03-05T04:59:59Z',ny),null);
  assert.equal(on('2026-03-05T05:00:00Z',ny),'women');
  assert.equal(on('2026-03-09T03:59:59Z',ny),'women');
  assert.equal(on('2026-03-09T04:00:00Z',ny),null);
});

test('holiday calendar keeps the cross-year countdown while actual festival days win',()=>{
  assert.deepEqual(['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02']
    .map(t=>on(t)),['christmas','eve','newYear','newYear','eve','newYear','christmas']);
  assert.equal(on('2027-02-06'),'lunarNewYear');
  assert.equal(on('2027-02-07'),'seollal');
  assert.equal(on('2027-09-15'),'midAutumn');
  assert.equal(on('2027-09-15',{regions:['KR']}),'chuseok');
  assert.equal(on('2027-09-15',{regions:['INTL','US']}),null);
  assert.equal(on('2027-09-15',{regions:['CN','KR']}),'midAutumn');
  assert.equal(on('2027-09-15',{regions:['KR','CN']}),'midAutumn');
});

test('holiday calendar supports independent region filters, master off and explicit previews for every theme',()=>{
  const ids=HOLIDAYS.map(h=>h.id);
  assert.equal(new Set(ids).size,23);
  for(const preview of ids){
    assert.equal(on('2027-03-14',{preview,regions:[]}),preview);
    assert.equal(on('2027-03-14',{preview,enabled:false}),null);
  }
  assert.equal(on('2026-12-25',{regions:[]}),null);
  assert.equal(on('2026-12-25',{enabled:false}),null);
  assert.equal(on('2026-12-25',{preview:'unsupported' as HolidayId}),'christmas');
  assert.equal(on('2027-07-04',{regions:['KR','CN','INTL']}),null);
  assert.equal(on('2027-07-04',{regions:['US']}),'independence');
  assert.equal(on('2027-05-05',{regions:['KR']}),'childrenKR');
  assert.equal(on('2027-06-01',{regions:['CN']}),'children');
});

test('holiday calendar uses separate lunar systems, excludes leap months and supports Gregorian weekday rules',()=>{
  const dates:Record<HolidayId,string>={
    newYear:'01-01',lunarNewYear:'02-06',seollal:'02-07',lantern:'02-20',valentine:'02-14',
    women:'03-08',earth:'04-22',labor:'05-01',childrenKR:'05-05',children:'06-01',
    dragonBoat:'06-09',independence:'07-04',qixi:'08-08',liberation:'08-15',usLabor:'09-06',
    midAutumn:'09-15',chuseok:'09-15',national:'10-01',hangul:'10-09',halloween:'10-31',
    thanksgiving:'11-25',christmas:'12-25',eve:'12-31',
  };
  for(const {id} of HOLIDAYS)assert.equal(holidayDate(id,2027),'2027-'+dates[id],id);
  assert.equal(holidayDate('thanksgiving',2026),'2026-11-26');
  assert.equal(holidayDate('usLabor',2026),'2026-09-07');
  assert.equal(holidayDate('qixi',2025),'2025-08-29'); // follows leap sixth month
  assert.equal(holidayDate('lunarNewYear',2028),'2028-01-26');
  assert.equal(holidayDate('seollal',2028),'2028-01-27');
  assert.equal(holidayDate('midAutumn',2024),'2024-09-17');
  assert.equal(holidayDate('chuseok',2024),'2024-09-17');
  assert.equal(holidayDate('chuseok',1800),null);
});

test('holiday calendar four-day windows include both endpoints for lunar, fixed and variable celebrations',()=>{
  for(const id of ['lunarNewYear','seollal','dragonBoat','qixi','midAutumn','chuseok',
    'thanksgiving','usLabor','independence','hangul','liberation','women','valentine','lantern'] as const){
    const t=Date.parse(holidayDate(id,2027)!);
    const regions=[HOLIDAYS.find(h=>h.id===id)!.regions[0]];
    for(const days of [-4,-3,-2,-1,0,1]){
      const result=on(new Date(t+days*86_400_000).toISOString(),{regions});
      assert.equal(result,days>=-3&&days<=0?id:null,id+' '+days);
    }
  }
});
