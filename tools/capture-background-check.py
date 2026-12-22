#!/usr/bin/env python3
"""Real Chromium with injected hidden+RAF starvation, not a physical occlusion claim. No recording."""
import argparse, json, pathlib, subprocess, tempfile, time
from playwright.sync_api import sync_playwright, expect
PACK=pathlib.Path(__file__).resolve().parents[1]
HOOK="""(() => {
  const native=window.requestAnimationFrame.bind(window), cancel=window.cancelAnimationFrame.bind(window);
  window.__fixtureHidden=false;window.__paintCount=0;window.__frameTexts=[];let mockId=0;
  window.requestAnimationFrame=cb=>window.__fixtureHidden?-1-++mockId:native(cb);
  window.cancelAnimationFrame=id=>{if(id>=0)cancel(id);};
  window.fixtureHide=()=>{window.__fixtureHidden=true;Object.defineProperties(document,{
    hidden:{configurable:true,get:()=>true},visibilityState:{configurable:true,get:()=>'hidden'}
  });document.dispatchEvent(new Event('visibilitychange'));};
  const p=CanvasRenderingContext2D.prototype,clear=p.clearRect,text=p.fillText;
  p.clearRect=function(...a){if(this.canvas.parentElement?.id==='capture'){window.__paintCount++;window.__frameTexts=[];}
     return clear.apply(this,a);};
  p.fillText=function(s,...a){if(this.canvas.parentElement?.id==='capture')window.__frameTexts.push(s);return text.call(this,s,...a);};
})();"""
def metrics(c):
 return {x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}
def paint(page):
 return page.evaluate("""()=>({
  frames:window.__paintCount,transport:document.querySelector('#capture').dataset.transport,
  light:document.querySelector('canvas').getContext('2d').getImageData(925,500,1,1).data.slice(0,3).join(','),
  usage:window.__frameTexts.includes('1'),track:window.__frameTexts.includes('Synthetic test two')
 })""")
def until(page, fn, seconds):
 until_time=time.monotonic()+seconds
 while time.monotonic()<until_time:
  if page.evaluate(fn):
   return
  page.wait_for_timeout(100)
 raise RuntimeError('Synthetic scene prerequisite missing: '+fn+' '+str(paint(page)))
def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('destination',type=pathlib.Path)
 ap.add_argument('--seconds',type=int,default=42)
 a=ap.parse_args()
 if not 30<=a.seconds<=120: raise ValueError('Choose 30–120 real seconds')
 a.destination.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='bw-bg-local-') as d:
  ready=pathlib.Path(d)/'ready'
  proc=subprocess.Popen(['node','--experimental-transform-types',str(PACK/'tools/capture-background-fixture.mjs'),str(ready)],
   stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
  try:
   for _ in range(120):
    if ready.exists():break
    if proc.poll() is not None:raise RuntimeError('Isolated source did not start')
    time.sleep(.1)
   data=json.loads(ready.read_text())
   def send(op,expected):
    proc.stdin.write(json.dumps({'op':op})+'\n');proc.stdin.flush()
    if proc.stdout.readline().strip()!=expected:raise RuntimeError('Fixture did not acknowledge')
   with sync_playwright() as pw:
    browser=pw.chromium.launch();page=browser.new_page(viewport={'width':1920,'height':1080})
    page.add_init_script(HOOK)
    errors=[];page.on('pageerror',lambda err:errors.append(type(err).__name__))
    count=0
    def track(r):
     nonlocal count
     if r.url.endswith('/capture-state'):count+=1
    page.on('response',track)
    page.goto(data['url'],wait_until='domcontentloaded')
    expect(page.locator('#capture')).to_have_attribute('data-transport','ready',timeout=22_000)
    page.wait_for_function('window.__paintCount>6',timeout=25_000)
    expect(page.locator('#rehearsal')).to_be_visible()
    assert page.locator('button,input,dialog,video,audio').count()==0
    cs=page.context.new_cdp_session(page);cs.send('Performance.enable')
    # Hold the existing document and link, replacing only visibility and display cadence.
    page.evaluate('window.fixtureHide()')
    before=paint(page);pm=metrics(cs);n=count;start=time.monotonic()
    page.wait_for_timeout(2600);send('step','changed')
    until(page,"()=>window.__frameTexts.includes('你好呀！')&&window.__frameTexts.includes('测试 · 非真实观众')",5)
    page.screenshot(path=str(a.destination/'01-试播合成挥手及办公室.png'))
    until(page,"()=>window.__frameTexts.includes('1')&&window.__frameTexts.includes('Synthetic test two')",12)
    page.wait_for_timeout(max(0,(a.seconds-(time.monotonic()-start))*1000))
    wall=time.monotonic()-start;after=paint(page);metrics2=metrics(cs)
    assert document_ready(after) and after['frames']>before['frames']+20 and count>n+7 and after['track'] and after['usage'],(before,after,count-n)
    assert not errors,errors
    assert page.evaluate('document.hidden') is True
    stop_at=time.monotonic();send('stop','revoked')
    expect(page.locator('#capture')).to_have_attribute('data-transport','stopped',timeout=7000)
    revoke=round((time.monotonic()-stop_at)*1000,1);halt1=paint(page)
    page.wait_for_timeout(750);halt2=paint(page)
    assert halt1['light']=='7,11,14' and halt1==halt2,(halt1,halt2)
    assert page.evaluate("sessionStorage.getItem('bw24:source-capability')===null")
    out={'renderer':'Actual 1920x1080 Chromium; injected document.hidden and zero rAF. No physical coverage, OBS or platform.',
     'hiddenWallSec':round(wall,2),'frames':after['frames']-before['frames'],'fps':round((after['frames']-before['frames'])/wall,2),
     'stateResponses':count-n,'rendererMainThreadPct':round((metrics2['TaskDuration']-pm['TaskDuration'])*100/wall,1),
     'heapMiB':[round(pm['JSHeapUsedSize']/1024**2,2),round(metrics2['JSHeapUsedSize']/1024**2,2)],
     'syntheticQqAndTokenStateChanged':True,'stopToProtectiveBlackMs':revoke,'blackAndDrawCounterStayStopped':True}
    (a.destination/'独立Chromium后台回归.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
    print(json.dumps(out,ensure_ascii=False));browser.close()
  finally:
   if proc.poll() is None:
    try:proc.stdin.write('{"op":"exit"}\n');proc.stdin.flush();proc.stdin.close();proc.wait(timeout=6)
    except (OSError,subprocess.TimeoutExpired):proc.terminate();proc.wait(timeout=5)
def document_ready(state):return state['transport']=='ready' and state['light']!='7,11,14'
if __name__=='__main__':main()
