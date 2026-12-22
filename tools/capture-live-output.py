#!/usr/bin/env python3
"""Local read-only 1920×1080 acceptance, with synthetic input and an actual browser soak."""
import argparse, json, os, pathlib, re, statistics, subprocess, time
from playwright.sync_api import sync_playwright

PACK=pathlib.Path(__file__).resolve().parents[1]
INIT="""() => {
 const fn=CanvasRenderingContext2D.prototype.clearRect;
 window.qaPaints=0;
 CanvasRenderingContext2D.prototype.clearRect=function(x,y,w,h){
   if(this.canvas.parentElement?.id==='capture') window.qaPaints++;
   return fn.call(this,x,y,w,h);
 };
}"""
def snap(page):
 return page.evaluate("""() => {
   const c=document.querySelector('#capture canvas'),r=c.getBoundingClientRect();
   return {width:c.width,height:c.height,frame:window.qaPaints,ready:document.querySelector('#capture').dataset.transport,
     canvasWidth:r.width,canvasHeight:r.height,documentWidth:innerWidth,documentHeight:innerHeight,
     hid:document.querySelector('#hud').hidden,text:document.body.innerText,
     black:c.getContext('2d').getImageData(c.width*.48,c.height*.48,1,1).data.slice(0,3).join(',')};
 }""")
def wait_condition(page, expression, timeout=75_000, arg=None):
 end=time.monotonic()+timeout/1000
 while time.monotonic()<end:
  if page.evaluate(expression,arg):return
  page.wait_for_timeout(140)
 raise AssertionError('Browser condition did not settle: '+expression+'; '+str(snap(page)))
def p_metrics(session):
 return {m['name']:m['value'] for m in session.send('Performance.getMetrics')['metrics']}
def rss_cpu(pids):
 proc=subprocess.run(['ps','-o','pid=,rss=,%cpu=','-p',','.join(map(str,pids))],capture_output=True,text=True)
 vals=[line.split() for line in proc.stdout.splitlines() if len(line.split())==3]
 return {'processes':len(vals),'processRssMiB':round(sum(int(v[1]) for v in vals)/1024,2),
         'hostCpuInstantPercent':round(sum(float(v[2]) for v in vals),2)}
def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('dest',type=pathlib.Path);ap.add_argument('--seconds',type=int,default=120);ap.add_argument('--sample',type=int,default=15)
 a=ap.parse_args()
 if a.seconds<75 or a.sample<5 or a.seconds>86400:raise ValueError('Expected sane wall time and sample interval')
 dest=a.dest.resolve();dest.mkdir(parents=True,exist_ok=True)
 import tempfile
 with tempfile.TemporaryDirectory(prefix='bw-capture-acceptance-') as tmp:
  d=pathlib.Path(tmp); ready,meta,show=d/'ready.json',d/'report.json',d/'show-safe-hud'
  fixture=subprocess.Popen(['node','--experimental-transform-types',str(PACK/'tools/live-output-fixture.mjs'),str(ready),str(meta),str(show)],
    stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,env={**os.environ,'BW_FIXTURE_HUD':'0'})
  stats=[]
  try:
   start=time.monotonic()
   while not ready.exists():
    if fixture.poll() is not None:raise RuntimeError('Synthetic fixture did not start: '+fixture.stderr.read().decode(errors='replace')[-600:])
    if time.monotonic()-start>20:raise RuntimeError('Synthetic fixture did not start in time')
    time.sleep(.1)
   key=json.loads(ready.read_text())
   if not re.match(r'^http://127\.0\.0\.1:[0-9]+/capture/#key=[a-f0-9]{48}$',key['url']):raise RuntimeError('Not the isolated fixture')
   with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
    page.add_init_script('('+INIT+')()')
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(key['url'],wait_until='domcontentloaded',timeout=90_000)
    wait_condition(page,"document.querySelector('#capture')?.dataset.transport==='ready' && window.qaPaints>6")
    wait_condition(page,"!document.querySelector('#rehearsal').hidden")
    before=snap(page)
    assert (before['width'],before['height'],before['canvasWidth'],before['canvasHeight'])==(1920,1080,1920,1080),before
    assert before['hid'] and '#key=' not in page.url and '试播预览' in before['text'],before
    assert not page.locator('button,input,dialog,iframe,video').count()
    page.screenshot(path=str(dest/'1080p-办公室采集源.png'))
    session=page.context.new_cdp_session(page);session.send('Performance.enable')
    sys=browser.new_browser_cdp_session()
    pid_list=[int(row['id']) for row in sys.send('SystemInfo.getProcessInfo')['processInfo']] + [key['pid']]
    t0=time.monotonic(); tprev=t0; perf0=p_metrics(session); prev=perf0; paint0=snap(page)['frame']; old_paint=paint0
    tested_hud=False; tested_recovery=False; remaining=a.seconds
    while remaining>0:
     elapsed=time.monotonic()-t0
     if not tested_hud and elapsed>15:
      show.touch(exist_ok=False)
      wait_condition(page,"!document.querySelector('#hud').hidden",timeout=70000)
      p=page.locator('#hud').inner_text()
      assert '办公室' in p and 'PRIVATE' not in p,p
      page.screenshot(path=str(dest/'1080p-已审测试HUD.png'));tested_hud=True
     if not tested_recovery and tested_hud and elapsed>46:
      await_route=lambda route:route.abort()
      page.route('**/capture-state',await_route)
      seen=snap(page)['frame']
      wait_condition(page,"document.querySelector('#capture').dataset.transport==='retrying'",timeout=15000)
      wait_condition(page,"x=>window.qaPaints>x",arg=seen)
      assert snap(page)['hid']
      page.unroute('**/capture-state',await_route)
      wait_condition(page,"document.querySelector('#capture').dataset.transport==='ready'",timeout=35000)
      tested_recovery=True
     page.wait_for_timeout(min(remaining,a.sample)*1000)
     wall=time.monotonic(); perf=p_metrics(session); paints=snap(page)['frame']
     report={'wallSinceStartSec':round(wall-t0,1),'actualDrawFps':round((paints-old_paint)/(wall-tprev),2),
       'jsUsedMiB':round(perf.get('JSHeapUsedSize',0)/1024/1024,2),'mainThreadTaskPercent':round((perf.get('TaskDuration',0)-prev.get('TaskDuration',0))*100/(wall-tprev),2)}
     report.update(rss_cpu(pid_list)); stats.append(report)
     print(json.dumps(report),flush=True)
     prev,tprev,old_paint=perf,wall,paints
     remaining=a.seconds-(wall-t0)
    assert tested_hud and tested_recovery and not errors and statistics.median(n['actualDrawFps'] for n in stats)>0.3,(tested_hud,tested_recovery,errors)
    raw=session.send('Performance.getMetrics')
    page.close();browser.close()
  finally:
   fixture.terminate()
   try:fixture.wait(timeout=10)
   except subprocess.TimeoutExpired:fixture.kill();fixture.wait()
   feed=json.loads(meta.read_text()) if meta.exists() else {}
   total={'samples':stats,'server':feed,'browserStdHeadless':True,'network':'only the synthetic loopback fixture',
     'wallSeconds':stats[-1]['wallSinceStartSec'] if stats else 0}
   if stats:
    total['medianTaskPct']=statistics.median(a['mainThreadTaskPercent'] for a in stats)
    total['medianActualDrawFps']=statistics.median(a['actualDrawFps'] for a in stats)
    total['maxProcessRssMiB']=max(a['processRssMiB'] for a in stats)
    total['heapRangeMiB']=[min(a['jsUsedMiB'] for a in stats),max(a['jsUsedMiB'] for a in stats)]
   (dest/'实际持续采样.json').write_text(json.dumps(total,indent=2,ensure_ascii=False))
if __name__=='__main__':main()
