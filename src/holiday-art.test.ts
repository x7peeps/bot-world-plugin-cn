import { assert, test } from 'orca/testing';
import { HOLIDAY_ART, paintHolidayIcon, type HolidayTheme } from '../shared/holiday-art.ts';
import { HOLIDAYS } from '../shared/holiday-calendar.ts';

function stamp(theme:HolidayTheme, size:number) {
  const pixels=new Map<number,string>();
  let draws=0;
  const ctx={
    fillStyle:'#abcdef',
    fillRect(x:number,y:number,w:number,h:number){
      draws++;
      assert.ok([x,y,w,h].every(Number.isInteger));
      assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=Math.round(size) && y+h<=Math.round(size),theme.motif);
      for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++){
        const index=j*Math.round(size)+i;
        assert.ok(!pixels.has(index),'overpaint in '+theme.motif);
        pixels.set(index,this.fillStyle);
      }
    },
  };
  paintHolidayIcon(ctx as unknown as CanvasRenderingContext2D,theme,Math.round(size)/2,Math.round(size)/2,size);
  assert.equal(ctx.fillStyle,'#abcdef');
  assert.ok(draws<=64,'bound the number of draws per icon');
  return pixels;
}

test('each calendar holiday ships its own local stamp and wearable palette',()=>{
  assert.deepEqual(Object.keys(HOLIDAY_ART).sort(),HOLIDAYS.map(h=>h.id).sort());
  const names=new Set<string>(),shapes=new Set<string>();
  for(const {id} of HOLIDAYS){
    const theme=HOLIDAY_ART[id];
    assert.equal(theme.id,id);
    names.add(theme.motif);
    const palette=[theme.primary,theme.secondary,theme.accent,theme.light,theme.dark];
    assert.equal(new Set(palette).size,5);
    for(const color of palette)assert.match(color,/^#[a-f0-9]{6}$/i);
    const full=stamp(theme,11);
    shapes.add([...full.keys()].sort((a,b)=>a-b).join(','));
    assert.ok(full.size>24 && full.size<121,theme.motif);
    assert.ok(new Set(full.values()).size>=3,theme.motif);
    for(const size of [7,10.5,16,18,22])assert.ok(stamp(theme,size).size>0);
    assert.equal(stamp(theme,0).size,0);
  }
  assert.equal(names.size,HOLIDAYS.length);
  assert.equal(shapes.size,HOLIDAYS.length);
});

test('the first launch theme pairs a red hat with a ribbon-wrapped gift and changes for January',()=>{
  const {christmas,newYear,eve}=HOLIDAY_ART;
  assert.equal(christmas.hat,'santa');
  assert.equal(christmas.motif,'gift');
  const gift=stamp(christmas,11);
  assert.equal(gift.get(4*11+2),christmas.primary);
  assert.equal(gift.get(8*11+5),christmas.accent);
  assert.equal(gift.get(8*11+3),christmas.secondary);
  assert.equal(newYear.motif,'fireworks');
  assert.equal(eve.motif,'clock');
});

test('every holiday has the same dates and palette in all three versions of the calendar',async()=>{
  const {readFileSync}=await import('node:fs');
  const {HOLIDAY_STRINGS}=await import('../shared/i18n-holiday.ts');
  const {holidayDate}=await import('../shared/holiday-calendar.ts');
  const calendar=readFileSync(decodeURIComponent(new URL('../docs/holidays.md',import.meta.url).pathname),'utf8');
  const rows=calendar.split('\n').filter(row=>row.startsWith('|') && row.includes(' → '));
  assert.equal(rows.length,HOLIDAYS.length*3);
  for(const {id} of HOLIDAYS){
    const date=holidayDate(id,2027)!;
    const start=new Date(Date.parse(date)-3*86400000).toISOString().slice(5,10);
    for(const locale of ['zh-CN','en','ko'] as const){
      const name=HOLIDAY_STRINGS[locale].names[id];
      const row=rows.find(r=>r.startsWith('|'+name+'|'));
      assert.ok(row?.includes(start+' → '+date.slice(5)),locale+' '+id+' window');
      assert.ok(row?.includes(HOLIDAY_ART[id].primary) && row.includes(HOLIDAY_ART[id].secondary),locale+' '+id+' colors');
    }
  }
});
