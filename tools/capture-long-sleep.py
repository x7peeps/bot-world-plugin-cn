"""Static actual StageRenderer proof for sofa/desk sleep and wake. No video/audio."""
import argparse,json,pathlib,subprocess
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=pathlib.Path);a=p.parse_args();a.dest.mkdir(parents=True,exist_ok=True)
proc=subprocess.Popen(['node','tools/map-preview-server.mjs'],stdout=subprocess.PIPE,text=True)
try:
 url=proc.stdout.readline().strip();assert url.startswith('http://127.0.0.1:')
 with sync_playwright() as p:
  b=p.chromium.launch()
  page=b.new_page(viewport={'width':1376,'height':768})
  page.goto(url+'?count=20&showcase=long-sleep&light=night',wait_until='domcontentloaded',timeout=90000)
  expect(page.locator('html')).to_have_attribute('data-render-ready','true',timeout=60000)
  sleep=page.evaluate('qaLongSleep()')
  assert sleep['asleep'] and len(sleep['sofa'])==2 and len(sleep['desk'])>=2 and all(v is None for v in sleep['sleepFilms']),sleep
  page.screenshot(path=str(a.dest/'一小时未工作-沙发与工位长睡.png'),timeout=60000)
  wakes=page.evaluate('qaWake()')
  assert wakes['waking'] and wakes['atDesk'] and wakes['workScreen'],wakes
  page.screenshot(path=str(a.dest/'收到任务-醒来回座.png'),timeout=60000)
  page.close();b.close()
 (a.dest/'长睡醒来验收.json').write_text(json.dumps({'synthetic':True,'before':sleep,'after':wakes},ensure_ascii=False,indent=2))
finally:
 proc.terminate()
 try:proc.wait(6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
