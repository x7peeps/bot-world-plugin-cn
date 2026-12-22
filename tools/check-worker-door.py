#!/usr/bin/env python3
"""Actual StageRenderer in a synthetic loopback QA tab; generates only still images."""
import argparse,json,pathlib,subprocess
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('dest',type=pathlib.Path);ap.add_argument('--before',action='store_true');a=ap.parse_args()
dest=a.dest.resolve();dest.mkdir(parents=True,exist_ok=True)
proc=subprocess.Popen(['node',str(root/'tools/map-preview-server.mjs')],stdout=subprocess.PIPE,text=True,cwd=root)
try:
 url=proc.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:') and url.endswith('/preview/')
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  page=b.new_page(viewport={'width':1376,'height':768},device_scale_factor=1)
  errors=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda e:external.append(e.url) if not e.url.startswith(url.removesuffix('/preview/')) else None)
  page.goto(url+'?showcase=worker-door&count=20&light=day',wait_until='domcontentloaded')
  page.locator('html[data-render-ready=true]').wait_for(state='attached',timeout=20_000)
  read=lambda:page.evaluate('qaWorkerDoor()')
  shown=read()
  visible=[x for x in shown if x['alpha']>.18]
  door=lambda x: abs(x['x']-1290)<14 and 612<=x['y']<=641
  at_door=sum(door(x) for x in visible)
  if a.before:
   assert at_door==18,(at_door,shown)
   page.screenshot(path=str(dest/'修前-18个历史助手堆门口.png'))
  else:
   assert at_door==0 and {x['id'] for x in visible}=={'working-fixture','waiting-fixture'},shown
   page.screenshot(path=str(dest/'修后-门口清空活跃助手保留.png'))
   page.evaluate('qaWorkerDone()')
   left=False
   for i in range(38):
    page.evaluate('qaWorkerAdvance(5)')
    frame=read()
    if any(x['phase']=='threshold' and door(x) for x in frame):
     left=True
     page.screenshot(path=str(dest/'修后-真结束经过门口淡出.png'))
     break
   assert left,read()
   page.evaluate('qaWorkerAdvance(80)')
   assert [x['id'] for x in read()]==['working-fixture']
  assert not errors and not external,(errors,external)
  (dest/('修前统计.json' if a.before else '修后统计.json')).write_text(json.dumps({'stagedHelpers':len(visible),'atDoor':at_door,'actualLiveAtDesks':2,'noRecording':True},indent=2))
  b.close()
finally:
 proc.terminate()
 try:proc.wait(6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
