"""Render the standalone Bot World StageRenderer with synthetic, non-public music cues."""
import argparse,json,pathlib,subprocess
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=pathlib.Path);a=p.parse_args()
a.dest.mkdir(parents=True,exist_ok=True)
fixture=subprocess.Popen(['node','tools/map-preview-server.mjs'],stdout=subprocess.PIPE,text=True)
try:
 url=fixture.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 cards={}
 with sync_playwright() as x:
  b=x.chromium.launch()
  for name,case,scene in [('唱片机-白天QQ待机','quiet','day'),('唱片机-夜间合成歌词','lesson','night'),('唱片机-直播白名单静音','capture','night')]:
   page=b.new_page(viewport={'width':1376,'height':768},reduced_motion='reduce')
   page.goto(url+f'?count=15&screens=1&light={scene}&record={case}',wait_until='domcontentloaded',timeout=90_000)
   expect(page.locator('html')).to_have_attribute('data-render-ready','true',timeout=90_000)
   painted=json.loads(page.locator('html').get_attribute('data-record-proof'))
   if case=='quiet':
    assert '待机' in painted and '♪ QQ 音乐' in painted, painted
   elif case=='capture':
    assert '♪ 2_better Music' in painted and '静音' in painted and not any('试音' in t or '雨慢慢' in t for t in painted), painted
   else:
    assert '♪ 2_better Music' in painted and any('试音' in t for t in painted) and any('雨慢慢' in t for t in painted), painted
   page.screenshot(path=str(a.dest/(name+'.png')),timeout=90_000)
   cards[name]={'frame':'1376x768','canvasWords':painted,'synthetic':True}
   page.close()
  page=b.new_page(viewport={'width':1376,'height':768})
  page.goto(url+'?count=20&showcase=record-idle&light=day&record=quiet',wait_until='domcontentloaded',timeout=90000)
  expect(page.locator('html')).to_have_attribute('data-render-ready','true',timeout=60000)
  visit=page.evaluate('qaRecordIdle()')
  assert visit['stillLeisure'] and visit['position']==[943,686],visit
  page.screenshot(path=str(a.dest/'唱片机-空闲同事拨唱针.png'),timeout=60000)
  assert page.evaluate('qaRecordWork()') is False
  cards['唱片机-空闲同事拨唱针']={'synthetic':True,'visit':visit,'workPreemption':True,'audioPlayed':False}
  page.close()
  b.close()
 (a.dest/'唱片机验收.json').write_text(json.dumps(cards,ensure_ascii=False,indent=2))
finally:
 fixture.terminate()
 try:fixture.wait(timeout=6)
 except subprocess.TimeoutExpired:fixture.kill();fixture.wait()
