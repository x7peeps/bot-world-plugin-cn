"""Synthetic group fitness acceptance on the actual Bot World Canvas."""
import argparse,json,pathlib,subprocess
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=pathlib.Path);a=p.parse_args()
a.dest.mkdir(parents=True,exist_ok=True)
proc=subprocess.Popen(['node','tools/map-preview-server.mjs'],stdout=subprocess.PIPE,text=True)
try:
 url=proc.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 evidence={}
 with sync_playwright() as p:
  b=p.chromium.launch()
  for scenario,name in [('fitness-group','八个实体运动位'),('fitness-owner','主人和同事一起骑车')]:
   page=b.new_page(viewport={'width':1376,'height':768});errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url+f'?count=20&showcase={scenario}&light=day',wait_until='domcontentloaded',timeout=90000)
   expect(page.locator('html')).to_have_attribute('data-render-ready','true',timeout=60000)
   state=page.evaluate('qaWorkout()')
   assert not errors,errors
   if scenario=='fitness-group':
    assert len(state['visits'])==8 and len({tuple(v['position']) for v in state['visits']})==8,state
    for f in ('cycle','dumbbell','stretch','yoga'):
     assert {v['slot'] for v in state['visits'] if v['phase']=='action' and v['kind']==f}=={0,1},state
   else:
    assert state['owner']['slot']==1 and state['owner']['kind']=='cycle',state
    assert any(v['kind']=='cycle' and v['slot']==0 for v in state['visits']),state
   evidence[scenario]=state
   page.screenshot(path=str(a.dest/(name+'.png')),timeout=60000)
   page.evaluate('qaNextExercise()')
   page.screenshot(path=str(a.dest/(name+'-动作后帧.png')),timeout=60000)
   page.close()
  b.close()
 (a.dest/'多人健身验收.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2))
finally:
 proc.terminate()
 try:proc.wait(timeout=6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
