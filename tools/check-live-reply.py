#!/usr/bin/env python3
"""Exercise the actual private reply console in isolated Chromium. No network bridge or audio."""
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
  browser=p.chromium.launch()
  report={}
  locale_copy=[
   ('zh-CN','进入测试预览（非真实观众）','加入一组预设问答'),
   ('en','Enter test preview (not real viewers)','Add sample questions'),
   ('ko','테스트 미리 보기 (실제 시청자 아님)','예시 질문 넣기'),
  ]
  for locale,enable,preset in locale_copy:
   page=browser.new_page(viewport={'width':1060,'height':880});errors=[];external=[]
   page.on('pageerror',lambda error:errors.append(str(error)))
   page.on('request',lambda request:external.append(request.url) if not request.url.startswith(url.rsplit('/reply-check/',1)[0]) else None)
   page.goto(url+'?locale='+locale,wait_until='domcontentloaded')
   page.get_by_role('button',name=enable,exact=True).click()
   page.get_by_role('button',name=preset,exact=True).click()
   # Most recent synthetic example asks to run a command and is locked to a preset refusal.
   rows=page.locator('.bw-live-feed li')
   rows.first.locator('button').click()
   editor=page.locator('[data-live-reply]')
   expect(editor).to_have_attribute('readonly','')
   assert len(editor.input_value().encode('utf-16-le'))//2<=40
   rows.last.locator('button').click()
   expect(editor).to_have_attribute('maxlength','49')
   confirm=page.locator('[data-live-confirm]');counter=page.locator('[data-live-reply-budget]')
   assert len(editor.input_value().encode('utf-16-le'))//2<=40
   # Simulate direct DOM writes to prove maxlength alone cannot hide an over-budget draft.
   editor.evaluate("(n)=>{n.value='好'.repeat(49)+'。';n.dispatchEvent(new Event('input',{bubbles:true}));}")
   expect(counter).to_contain_text('50/49')
   expect(confirm).to_be_disabled()
   expect(page.locator('[data-live-reply-notice]')).to_be_visible()
   assert page.evaluate('qaSnapshot().cues')==[]
   if locale=='zh-CN':
    page.screenshot(path=str(dest/'50字-禁用确认.png'))
   # emoji takes two units. Exact 49 remains unchanged. Scripted clicks cannot send.
   exact='好'*47+'🙂'
   editor.fill(exact)
   expect(counter).to_contain_text('49/49')
   expect(confirm).to_be_enabled()
   confirm.evaluate('(n)=>n.click()')
   assert page.evaluate('qaSnapshot().cues')==[]
   # A too-long paste must not silently clip to a seemingly approved 49 units.
   editor.evaluate("""(n)=>{
     n.setSelectionRange(0,n.value.length);
     const data=new DataTransfer(); data.setData('text/plain','好'.repeat(49)+'。');
     n.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
   }""")
   expect(counter).to_contain_text('50/49')
   assert editor.input_value()==exact
   expect(confirm).to_be_disabled()
   editor.fill('OK')
   editor.fill(exact)
   expect(confirm).to_be_enabled()
   if locale=='zh-CN':
    page.screenshot(path=str(dest/'49字-可手动确认.png'))
   confirm.click()
   assert page.evaluate('qaSnapshot()')=={'cues':[None],'realSendRoute':False,'audioElements':0}
   assert not errors and not external,(errors,len(external))
   report[locale]={'overLimitBlocked':True,'exact49AcceptedInRehearsal':True,'overLimitPasteNotClipped':True,
      'maliciousInputFixedRefusal':True,'autoSend':False,'actualSend':False,'audio':False}
   page.close()
  page=browser.new_page(viewport={'width':1060,'height':900})
  external=[]
  page.on('request',lambda request:external.append(request.url) if not request.url.startswith(url.rsplit('/reply-check/',1)[0]) else None)
  page.goto(url+'?locale=zh-CN&companion=1',wait_until='domcontentloaded')
  page.get_by_role('button',name=locale_copy[0][1],exact=True).click()
  read=page.locator('[data-companion-preview]')
  read.click()
  block=page.locator('[data-companion-read-only]')
  block.locator('summary').click()
  expect(block).to_contain_text('已核对的授权曲目：1 首')
  expect(block).to_contain_text('Synthetic song request')
  expect(block).to_contain_text('Synthetic feedback')
  assert block.locator('button, input, [href], audio, video').count()==0 and not external
  page.screenshot(path=str(dest/'私有控台-测试点歌与建议.png'))
  read.click()
  expect(block).to_have_count(0)
  expect(page.get_by_text('接管中 · 预览已清空')).to_be_visible()
  assert page.evaluate('qaSnapshot().audioElements')==0
  report['companionReadOnly']={'localSynthetic':True,'showsSafeDetails':True,'takeoverClears':True,
     'actionsInCompanionDetails':0,'audioElements':0,'outboundRequests':0}
  page.close()
  browser.close()
 (dest/'回复长度验收.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
finally:
 proc.terminate()
 try:proc.wait(6)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
