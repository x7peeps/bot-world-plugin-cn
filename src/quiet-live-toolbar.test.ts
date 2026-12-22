import {test,assert} from 'orca/testing';
import {readFileSync} from 'node:fs';
import {LIVE_TOOLBAR_HIDE_MS} from '../shared/quiet-live-toolbar.ts';
import {LIVE_CAPTURE_MENU_COPY} from '../shared/i18n-live-capture-menu.ts';

const file=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('only the original toolbar can temporarily occupy the collapsed live drawer',()=>{
  const drawer=file('shared/quiet-live-toolbar.ts');
  assert.equal(LIVE_TOOLBAR_HIDE_MS,1800);
  assert.match(drawer,/this\.toolbar\.before\(this\.marker\);this\.pocket\.append\(this\.toolbar\)/);
  assert.match(drawer,/this\.marker\.replaceWith\(this\.toolbar\)/);
  assert.doesNotMatch(drawer,/cloneNode|replaceChildren\(/);
  assert.match(drawer,/this\.hide\(\)/);
  for(const input of ["'pointerenter'","'pointerleave'","e.key==='Tab'","e.key==='Alt'","'focus'","'click'"])
    assert.ok(drawer.includes(input),input);
});
test('capture menu is explicit and contains five actions; no default private console or automatic write path',()=>{
  const menu=file('shared/live-capture-menu.ts');
  assert.match(menu,/actions=\['start','stop','copy','test','private'\] as const/);
  assert.match(menu,/if\(!event\.isTrusted\|\|document\.hidden/);
  assert.match(menu,/if\(action==='private'\)\{this\.close\(\);this\.privateRoom/);
  assert.match(menu,/if\(ev\.key==='Escape'\)/);
  assert.doesNotMatch(menu,/window\.open|tts|MediaRecorder|mediaDevices|companionTestAction/);
  assert.doesNotMatch(file('live-output/index.html'),/bw-office-capture-menu|bw-live-quiet-toolbar|bw-live-console/);
  assert.deepEqual(Object.keys(LIVE_CAPTURE_MENU_COPY),['zh-CN','en','ko']);
  assert.equal(LIVE_CAPTURE_MENU_COPY['zh-CN'].test,'测试预览（非真实观众）');
  assert.doesNotMatch(Object.values(LIVE_CAPTURE_MENU_COPY['zh-CN']).join(' '),/已撤销画面变黑|本机采集源|不要采集此窗口|平台直播状态未核实/);
});
