#!/usr/bin/env python3
"""Static local StageRenderer QA only. No video, capture recording, screen or real Orca data."""
import argparse,json,pathlib,subprocess
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=pathlib.Path);a=p.parse_args()
dest=a.dest.resolve();dest.mkdir(parents=True,exist_ok=True)
proc=subprocess.Popen(['node',str(root/'tools/map-preview-server.mjs')],stdout=subprocess.PIPE,text=True,cwd=root)
def compare(a,b,rect):
  A=Image.open(dest/a).convert('RGB');B=Image.open(dest/b).convert('RGB')
  if rect:A=A.crop(rect);B=B.crop(rect)
  return sum(1 for px in ImageChops.difference(A,B).getdata() if max(px)>28)
try:
 url=proc.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:') and url.endswith('/preview/')
 base=url.removesuffix('/preview/')
 with sync_playwright() as p:
  browser=p.chromium.launch()
  report={}
  for light,reduced in [('day',False),('night',False),('night',True)]:
   ctx=browser.new_context(viewport={'width':1376,'height':768},device_scale_factor=1,reduced_motion='reduce' if reduced else 'no-preference')
   page=ctx.new_page();errors=[];external=[]
   page.on('pageerror',lambda err:errors.append(str(err)))
   page.on('request',lambda req:external.append(req.url) if not req.url.startswith(base) else None)
   page.goto(url+f'?showcase=christmas&holiday=christmas&light={light}&weather=clear&count=20&helpers=1',wait_until='domcontentloaded')
   page.locator("html[data-render-ready=true]").wait_for(state="attached",timeout=30000)
   assert page.evaluate('qaChristmasDress()')=={'coworkers':20,'assistants':20,'owner':True,'hatDraws':40}
   tag='夜间-减弱动态' if reduced else '雪夜' if light=='night' else '白天'
   coords={'全景':0,'驯鹿雪橇':2800,'礼物降落':6000,'落下礼物':8250}
   for phase,ms in coords.items():
    if reduced and phase not in ('全景','驯鹿雪橇'): continue
    page.evaluate('(ms)=>qaChristmasAt(ms)',ms);page.wait_for_timeout(140)
    page.screenshot(path=str(dest/f'{tag}-{phase}.png'),timeout=30_000)
   if not reduced:
    page.evaluate('qaChristmasPause()');page.wait_for_timeout(170)
    page.screenshot(path=str(dest/f'{tag}-暂停.png'),timeout=30_000)
    flight=compare(f'{tag}-全景.png',f'{tag}-驯鹿雪橇.png',(195,10,520,85))
    parcel=compare(f'{tag}-落下礼物.png',f'{tag}-暂停.png',(720,670,820,733))
    assert flight>90 and parcel>21,(flight,parcel)
   else:
    flight=compare(f'{tag}-全景.png',f'{tag}-驯鹿雪橇.png',(195,10,520,85));parcel=0
    assert flight<35,flight
   assert not errors and not external,(errors,len(external))
   report[tag]={'actors':20,'assistants':20,'owner':True,'paintedBotAndHelperHats':40,'windowFlightPixelsChanged':flight,'treeParcelRemovedOnPausePixels':parcel,
                'audioRequests':0,'recorded':False,'privateData':False}
   ctx.close()
  browser.close()
 (dest/'节日实绘验收.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
finally:
 proc.terminate()
 try:proc.wait(6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
