#!/usr/bin/env python3
"""Actual Chromium controls, an explicitly synthetic fixture and static pictures only."""
import argparse,json,pathlib,subprocess
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('dest',type=pathlib.Path);a=p.parse_args()
dest=a.dest.resolve();dest.mkdir(parents=True,exist_ok=True)
proc=subprocess.Popen(['node',str(root/'tools/map-preview-server.mjs')],stdout=subprocess.PIPE,text=True,cwd=root)
try:
 url=proc.stdout.readline().strip().replace('/preview/','/reply-check/')
 assert url.startswith('http://127.0.0.1:') and url.endswith('/reply-check/')
 with sync_playwright() as p:
  browser=p.chromium.launch(); report={}
  for locale,enable in [('zh-CN','进入测试预览（非真实观众）'),('en','Enter test preview (not real viewers)'),('ko','테스트 미리 보기 (실제 시청자 아님)')]:
   page=browser.new_page(viewport={'width':900,'height':900});errors=[];external=[]
   page.on('pageerror',lambda error:errors.append(str(error)))
   page.on('request',lambda req:external.append(req.url) if not req.url.startswith(url.rsplit('/reply-check/',1)[0]) else None)
   page.goto(url+f'?locale={locale}&manual=1',wait_until='domcontentloaded')
   page.get_by_role('button',name=enable,exact=True).click()
   page.locator('[data-companion-preview]').click()
   page.locator('[data-companion-manual] summary').click()
   input=page.locator('[data-v14=reply-input]')
   preview=page.locator('[data-v14=reply-preview]')
   input.evaluate("(n)=>{n.value='好'.repeat(49)+'。';n.dispatchEvent(new Event('input',{bubbles:true}));}")
   expect(page.locator('[data-v14=count]')).to_contain_text('50/49');expect(preview).to_be_disabled()
   input.fill('好'*48+'。');expect(preview).to_be_enabled()
   preview.evaluate('(n)=>n.click()')
   assert page.evaluate('qaManualActions()')==[]
   preview.click()
   confirm=page.locator('[data-v14=confirm]')
   expect(confirm).to_be_visible()
   expect(page.locator('[data-v14=draft]')).to_contain_text('好'*48+'。')
   assert page.evaluate('qaManualActions()')==['prepare']
   confirm.evaluate('(n)=>n.click()')
   assert page.evaluate('qaManualActions()')==['prepare']
   if locale=='zh-CN':page.screenshot(path=str(dest/'合成验证-服务预览后单条确认.png'))
   confirm.click()
   expect(page.locator('[data-v14=voice]')).to_be_visible()
   assert page.evaluate('qaManualActions()')==['prepare','commit']
   page.locator('[data-v14=voice]').click()
   expect(page.locator('[data-v14=status]')).to_contain_text('800')
   assert page.evaluate('qaManualActions()')==['prepare','commit','voice']
   assert page.locator('audio,video').count()==0 and not external and not errors
   report[locale]={'actualChromium':True,'overLimitBlocked':True,'twoTrustedClicks':True,'syntheticOnly':True,'didNotPlayAudio':True,'outbound':0}
   page.close()
  browser.close()
 (dest/'合成浏览器回归.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
finally:
 proc.terminate()
 try:proc.wait(6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
