"""Run python3 tools/capture-office.py DESTINATION [scene ...] with Node 22.13+ and Playwright Chromium."""
import argparse
from base64 import b64encode
from collections import Counter
from itertools import combinations
from math import dist
import json
import re
from pathlib import Path
import subprocess
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright

HOLIDAY_SCENES = {'christmas':'mixed', 'newYear':'mixed', 'lunarNewYear':'mixed', 'seollal':'mixed',
                  'holiday-hits':'baseline', 'holiday-brief':'dispatch', 'holiday-break':'concurrent'}
SCENES = [*HOLIDAY_SCENES, 'i18n', 'heading', 'coffee-chat', 'walk-chat', 'mixed', 'breaks', 'sit', 'smoke', 'drink', 'phone', 'game', 'meeting', 'talk', 'dispatch', 'security', 'walking', 'drag', 'menu', 'names', 'monitors', 'fitness', 'concurrent', 'wave', 'lock', 'drag-mouse', 'drag-touch', 'drag-swap', 'deliverables', 'downtime']


def exercise_menu(page, destination):
    def click(name):
        page.get_by_role('button', name=name, exact=True).click(timeout=3000)

    def open_brief():
        click('主人活动')
        click('全员分发')

    def deliveries():
        return page.evaluate('qaMenu.sent')

    open_brief()
    assert page.locator('select').input_value() == 'qa-0'
    click('仅播放动画')
    assert page.evaluate("qaMenu.activity()==='dispatch'")
    assert not deliveries()
    click('主人活动')
    click('回座')
    open_brief()
    message = '请各自检查负责模块，汇总需要协助的事项。'
    page.locator('textarea').fill(message)
    page.screenshot(path=destination / 'menu.png')
    click('核对发送')
    click('返回修改')
    assert page.locator('textarea').input_value() == message
    click('核对发送')
    page.keyboard.press('Escape')
    assert not deliveries()
    open_brief()
    page.locator('textarea').fill(message)
    click('核对发送')
    page.screenshot(path=destination / 'review.png')
    assert not deliveries()
    click('确认发送')
    assert deliveries() == [{'ids': [f'qa-{n}' for n in range(14)], 'message': message}]
    click('主人活动')
    click('面对面')
    assert page.locator('select').input_value() == 'qa-10'
    page.locator('textarea').fill('本地测试')
    click('核对发送')
    page.evaluate('qaMenu.context.payload.allowQuickSend=false')
    click('确认发送')
    assert len(deliveries()) == 1
    page.keyboard.press('Escape')
    page.evaluate('qaMenu.context.payload.allowQuickSend=true')
    for field, disabled in [('demo', True), ('redact', True), ('payload.allowQuickSend', False),
                             ('snapshot.runtime.connected', False), ('snapshot.initialSyncComplete', False)]:
        page.evaluate(f'qaMenu.context.{field}={json.dumps(disabled)};qaMenu.refresh()')
        open_brief()
        assert page.locator('textarea').count() == 0
        assert page.get_by_role('button', name='核对发送').count() == 0
        page.keyboard.press('Escape')
        page.evaluate(f'qaMenu.context.{field}={json.dumps(not disabled)};qaMenu.refresh()')
    assert len(deliveries()) == 1


def exercise_languages(page, destination):
    # Switch while composing and again while reviewing. No real delivery path is loaded.
    dialog = page.locator('dialog[open]')
    entry = page.locator('.bw-life > .bw-office-entry')
    locales = ('zh-CN', 'en', 'ko', 'zh-CN')
    draft = 'QA 31415'
    entry.click(timeout=3000)
    automatic = dialog.get_by_role('button',name='空闲自动活动')
    assert automatic.get_attribute('aria-pressed')=='true'
    automatic.click()
    assert automatic.get_attribute('aria-pressed')=='false'
    automatic.click()
    assert automatic.get_attribute('aria-pressed')=='true'

    def switch(locale):
        frame = page.evaluate('locale=>qaI18n(locale)', locale)
        words = frame['copy']
        assert entry.get_attribute('title') == dialog.get_attribute('aria-label') == words['title']
        assert dialog.locator('h2').inner_text() == words['title']
        assert all(item in frame['drawn'] for item in frame['expected']), frame
        assert all(b.get_attribute('title') == b.inner_text() for b in dialog.locator('button').all())
        rendered = dialog.evaluate("""node => [node.innerText, ...Array.from(
            node.querySelectorAll('[title],[aria-label],[placeholder]'),
            e => [e.title, e.getAttribute('aria-label'), e.placeholder].join(' '))].join(' ')""")
        text = rendered + ' '.join(frame['drawn'])
        assert 'PRIVATE_FIXTURE' not in text and not page.evaluate('qaMenu.sent')
        if locale != 'zh-CN':
            assert not re.search(r'[㐀-鿿]', text), text
            assert bool(re.search('[가-힣]', text)) == (locale == 'ko')
        return words

    def action(key):
        dialog.get_by_role('button', name=words[key], exact=True).click(timeout=3000)

    for mode, expected_id in [('talk', 'qa-10'), ('dispatch', 'qa-0'), ('security', 'qa-1')]:
        words = switch('zh-CN')
        action(mode)
        dialog.locator('textarea').fill(draft)
        for i, locale in enumerate(locales):
            words = switch(locale)
            for key in ('sit','smoke','drink','phone','autoActivity','game','meeting','talk','dispatch','security','preview','review'):
                assert dialog.get_by_role('button', name=words[key], exact=True).count() == 1, (locale, key)
            picker = dialog.locator('select')
            assert picker.input_value() == expected_id
            assert picker.get_attribute('aria-label') == words['contacts' if mode == 'talk' else 'chooseHost']
            field = dialog.locator('textarea')
            assert field.input_value() == draft
            assert field.get_attribute('aria-label') == field.get_attribute('placeholder') == words['placeholder']
            if mode == 'dispatch' and i < 3:
                page.screenshot(path=destination / f'i18n-{locale}.png')
        action('review')
        for i, locale in enumerate(locales):
            words = switch(locale)
            assert dialog.locator('pre').inner_text() == draft
            assert words['recipients'] in dialog.locator('h3').inner_text()
            assert dialog.get_by_role('button', name=words['confirm'], exact=True).count() == 1
            assert expected_id in dialog.inner_text()
            if mode == 'dispatch' and i < 3:
                page.screenshot(path=destination / f'i18n-review-{locale}.png')
        action('edit')
        assert dialog.locator('textarea').input_value() == draft
    page.keyboard.press('Escape')
    assert not page.evaluate('qaMenu.sent')


def detail(page, path, x, y, width, height, scale=3):
    # Magnify the existing bitmap without changing StageRenderer layout or input.
    canvas = page.locator('canvas')
    canvas.evaluate("""(node, [x,y,s]) => Object.assign(node.style, {
        transformOrigin:'0 0', imageRendering:'pixelated',
        transform:'scale('+s+') translate('+(-x)+'px,'+(-y)+'px)'
    })""", [x, y, scale])
    try:
        page.screenshot(path=path, clip=dict(x=0, y=0, width=width*scale, height=height*scale))
    finally:
        canvas.evaluate("node => { node.style.transform=''; node.style.imageRendering='' }")


def exercise_swap(page, destination):
    before = page.evaluate('qaDrag()')
    a = before['desk']
    b = page.evaluate("qaDesk.state('qa-5').desk")
    guest = next(v for v in before['visits'] if v['botId'] == 'qa-4')
    assert guest['kind'] == 'sofa' and guest['phase'] == 'action'
    page.locator('canvas').screenshot(path=destination / 'drag-swap-away.png')
    page.mouse.move(b['x'], b['y']-35)
    page.mouse.down()
    page.mouse.move(a['x'], a['y']-35, steps=8)
    page.mouse.up()
    after = page.evaluate('qaDrag()')
    assert after['desk']['slot'] == b['slot'], after
    assert page.evaluate("qaDesk.state('qa-5').desk.slot") == a['slot']
    for visit in before['visits']:
        if visit['botId'] != 'qa-4':
            assert visit in after['visits'], after
    seated = page.evaluate('qaDrag(1200)')
    assert seated['desk']['slot'] == b['slot'] and seated['neighbourFilm'] == 'ops', seated
    for actor, desk in [(seated['actor'], b), (seated['neighbour'], a)]:
        left, _, right, bottom = actor['box']
        assert actor['src'].endswith('/sit-back.png') and left < desk['x'] < right, actor
        assert abs(bottom-desk['y']) < 12, actor


def exercise_drag(page, destination, scene):
    # Chromium headless keeps background pages visible. Simulate the lifecycle
    # events only, sending real mouse and multi-touch input through Chromium.
    def sample(ticks=0):
        return page.evaluate('n => qaDrag(n)', ticks)

    def foreground():
        # Entire patch lies under a painted furniture mask, away from walkers.
        return page.evaluate("Array.from(document.querySelector('canvas').getContext('2d').getImageData(716,299,28,24).data)")

    empty = foreground()
    before = sample()
    assert before['actor']['src'] == 'cost/sit-back.png' and before['screen']
    page.evaluate("""() => {
        window.dispatchEvent(new Event('blur'));
        Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
    }""")
    back = sample()
    assert back['visibility'] == [True, False] and back['visits'] == before['visits']
    walkers = [v for v in back['visits'] if v['phase'] == 'outbound']
    assert len(walkers) >= 2
    elapsed = 0

    def advance(ticks):
        nonlocal elapsed
        elapsed += ticks * .025
        state = sample(ticks)
        visits = {v['botId']: v for v in state['visits']}
        for old in walkers:
            now = visits[old['botId']]
            assert now['kind'] == old['kind'] and now['phase'] == old['phase'], now
            assert abs(now['time'] - old['time'] - elapsed) < .001, now
            assert now['progress'] > old['progress'] and now['position'] != old['position'], now
        return state

    def held(ticks, point):
        state = advance(ticks)
        actor = state['actor']
        assert state['dragging'] and state['dragging']['id'] == 'qa-4', state
        assert actor['src'] == 'cost/idle.png' and actor['alpha'] > .95 and not state['screen'], actor
        x, y, right, bottom = actor['box']
        assert x < point[0] < right and y < point[1] < bottom, actor

    touch = scene == 'drag-touch'
    cdp = page.context.new_cdp_session(page)

    def fingers(action, *points):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch' + action, touchPoints=[
            dict(id=i+1, x=x, y=y) for i, (x, y) in enumerate(points)]))

    def move(point, *others):
        if touch:
            fingers('Move', point, *others)
        else:
            page.mouse.move(*point, steps=4)
        page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))')

    desk = before['desk']
    start = (desk['x'], desk['y']-35)
    if touch:
        fingers('Start', start)
    else:
        page.mouse.move(*start)
        page.mouse.down()
    x, y = walkers[0]['position']
    crossing = (x, y-35)
    move(crossing)
    held(2, crossing)
    # The second finger tries to grab a different walker. The first crosses
    # an opaque foreground mask and remains there during repeated input updates.
    x, y = sample()['visits'][1]['position']
    if touch:
        fingers('Start', crossing, (x, y-35))
    covered = (730, 315)
    move(covered, (x+60, y-35))
    for _ in range(3):
        page.wait_for_timeout(1050)
        held(40, covered)
        assert sum(abs(a-b) > 18 for a, b in zip(empty, foreground())) > 250
    page.locator('canvas').screenshot(path=destination / f'{scene}-held.png')
    floor = (821, 450)
    move(floor, (x+60, y-35))
    if touch:
        fingers('End')
    else:
        page.mouse.up()
    page.wait_for_function('() => !qaDrag().dragging', timeout=2500)
    after = advance(1)
    assert after['desk'] == desk and after['actor']['alpha'] > .95, after
    seated = sample(320)
    assert seated['desk'] == desk and seated['screen'] == before['screen'], seated
    assert seated['actor']['src'] == before['actor']['src'], seated
    assert page.evaluate("qaDesk.state('qa-4').chosen === null")
    page.locator('canvas').screenshot(path=destination / f'{scene}-seated.png')


def synthetic_pdf():
    bodies = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 160] /Contents 5 0 R >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 160] /Contents 6 0 R >>',
    ]
    for ink in (b'.15 .62 .72', b'.75 .42 .19'):
        stream=ink+b' rg 20 50 200 66 re f\n'
        bodies.append(f'<< /Length {len(stream)} >>\nstream\n'.encode()+stream+b'endstream')
    buf=b'%PDF-1.4\n'
    xs=[0]
    for i, body in enumerate(bodies,1):
        xs.append(len(buf))
        buf+=f'{i} 0 obj\n'.encode()+body+b'\nendobj\n'
    header=len(buf)
    buf+=f'xref\n0 {len(xs)}\n0000000000 65535 f \n'.encode()
    buf+=b''.join(f'{off:010d} 00000 n \n'.encode() for off in xs[1:])
    return buf+f'trailer\n<< /Root 1 0 R /Size {len(xs)} >>\nstartxref\n{header}\n%%EOF\n'.encode()


def exercise_deliverables(page, destination):
    def file(name, kind, mime, content):
        return dict(token=name, name=name, kind=kind, mime=mime, size=len(content),modifiedMs=1797948000000,
                    base64=b64encode(content).decode())
    image=(Path(__file__).parents[1]/'assets'/'characters'/'ddochi'/'idle.png').read_bytes()
    video=subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=0x23889f:s=192x108:r=12:d=0.6',
        '-c:v','libvpx','-an','-f','webm','pipe:1'],check=True,capture_output=True).stdout
    files=[file('交付记录.md','markdown','text/markdown','# 可验收样稿\n- 安全本地预览\n普通 <img src="https://example.invalid/test"> 字样，不加载外链。'.encode()),
           file('样片.png','image','image/png',image),file('样片.webm','video','video/webm',video),
           file('两页示例.pdf','pdf','application/pdf',synthetic_pdf()),
           file('记录.txt','text','text/plain',b'A'*122880+b'last-chunk'),
           dict(token='large',name='不支持的大文件.zip',kind='info',mime='application/octet-stream',size=35000000,modifiedMs=1797948000000,base64='')]
    page.evaluate('files=>qaDeliver.files(files)',files)
    pin=page.get_by_role('button',name='小助理 · 产物')
    pin.wait_for(timeout=5000)
    assert page.evaluate('qaDeliver.trace()') == dict(list=0,parts=0,valid=0)
    page.evaluate('qaDeliver.speech()')
    page.wait_for_function('() => qaDeliver.geometry() !== null')
    def speech_geometry():
        p=page.evaluate('qaDeliver.geometry()')
        assert p and abs(p['dpr']-2)<.01 and abs(p['text'][0]-p['head'][0])<4 and p['text'][1]<p['head'][1],p
        return p
    first=speech_geometry()
    page.screenshot(path=destination/'产物按钮与头顶气泡.png')
    page.mouse.move(275,380)
    page.mouse.wheel(0,-130)
    page.wait_for_function('x=>{const g=qaDeliver.geometry(); return g && Math.abs(g.head[0]-x)>4}', arg=first['head'][0])
    speech_geometry()
    page.screenshot(path=destination/'头顶气泡-双倍率滚轮缩放.png')
    pin.press('Enter')
    dial=page.get_by_role('dialog')
    dial.get_by_role('button',name='交付记录.md').click()
    dial.get_by_role('heading',name='可验收样稿').wait_for(timeout=5000)
    assert dial.locator('img').count()==0
    page.screenshot(path=destination/'产物-页面内Markdown.png')
    dial.get_by_role('button',name='样片.png').click()
    page.wait_for_function("()=>document.querySelector('.bw-delivery-content img')?.naturalWidth===192")
    dial.get_by_role('button',name='样片.webm').click()
    page.wait_for_function("()=>document.querySelector('.bw-delivery-content video')?.videoWidth===192")
    page.screenshot(path=destination/'产物-页面内视频.png')
    dial.get_by_role('button',name='两页示例.pdf').click()
    page.wait_for_function("""()=>{const c=document.querySelector('.bw-delivery-content canvas');
      return c && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[1]>80
        && c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[1]<220}""",timeout=7000)
    dial.get_by_role('button',name='下一页').click()
    page.wait_for_function("""()=>{const c=document.querySelector('.bw-delivery-content canvas');
      const p=c?.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;
      return p && p[0]>145 && p[0]>p[1]+50}""",timeout=7000)
    page.screenshot(path=destination/'产物-页面内PDF.png')
    dial.get_by_role('button',name='记录.txt').click()
    page.wait_for_function("()=>document.querySelector('.bw-delivery-content pre')?.textContent.endsWith('last-chunk')")
    no_read=page.evaluate('qaDeliver.trace().parts')
    dial.get_by_role('button',name='不支持的大文件.zip').click()
    assert dial.get_by_text('这份文件暂不支持页面内预览。').is_visible()
    assert page.evaluate('qaDeliver.trace().parts')==no_read
    page.evaluate('qaDeliver.lag(400)')
    dial.get_by_role('button',name='记录.txt').click()
    page.evaluate('qaDeliver.privacy(true)')
    assert dial.count()==0 and not pin.is_visible()
    page.wait_for_timeout(450)
    assert page.locator('.bw-delivery-content pre').count()==0
    page.evaluate('qaDeliver.privacy(false)')
    page.evaluate("qaDeliver.locale('en')")
    page.get_by_role('button',name='小助理 · Deliverables').wait_for()
    page.evaluate("qaDeliver.locale('ko')")
    page.get_by_role('button',name='小助理 · 산출물').wait_for()
    page.evaluate("qaDeliver.locale('zh-CN')")
    page.set_viewport_size({'width':420,'height':360})
    pin.wait_for()
    pin.click()
    assert dial.get_by_role('button',name='关闭').is_visible()
    page.screenshot(path=destination/'产物-窄窗.png')
    page.keyboard.press('Escape')
    print('synthetic viewer',page.evaluate('qaDeliver.trace()'),flush=True)


def exercise_downtime(page, destination):
    for kind in ['tea','arcade','window','phone','nap','sofa','slack']:
        status=page.evaluate('kind=>qaDowntime(kind)',kind)
        assert status['working'] and any(v['kind']==kind and v['phase']=='action' for v in status['visits'])
        assert len(status['visits'])<=6
        assert all(int(v['botId'][3:])%4!=0 for v in status['visits'])
        page.locator('canvas').screenshot(path=destination/f'空闲行为-{kind}.png')


def capture(page, url, destination, scene):
    query = dict(count={'heading': 1, 'coffee-chat': 10, 'walk-chat': 10, 'monitors': 8, 'wave': 11, 'concurrent': 13}.get(scene, 14), screens=1)
    scenario = HOLIDAY_SCENES.get(scene, scene)
    if scene=='downtime':
        query.update(count=20,holiday='christmas',light='night',weather='rain')
    if scenario != 'baseline':
        query['showcase'] = scenario
    if scene in HOLIDAY_SCENES:
        query['holiday'] = 'christmas' if scene.startswith('holiday-') else scene
        if scene == 'holiday-break':
            query['count'] = 13
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('response', lambda resp: errors.append(resp.url) if resp.status >= 400 else None)
    page.goto(url + '?' + urlencode(query))
    page.wait_for_function('() => document.documentElement.dataset.renderReady || document.documentElement.dataset.renderError', timeout=15000)
    state = page.evaluate('() => ({...document.documentElement.dataset})')
    if errors or 'renderError' in state:
        raise RuntimeError((errors, state.get('renderError')))
    proof = json.loads(state['proof'])
    assert 'PRIVATE_FIXTURE' not in str(proof['visibleStrings'])
    if scene in HOLIDAY_SCENES:
        assert proof['holiday'] == query['holiday']
        if scene == 'holiday-hits':
            assert proof['hitCount'] == query['count']
        if scene == 'christmas':
            detail(page, destination / 'christmas-desk.png', 570, 0, 350, 208, 3)
            detail(page, destination / 'christmas-bots.png', 100, 204, 450, 192, 3)
    if scene=='deliverables':
        exercise_deliverables(page,destination)
    if scene=='downtime':
        exercise_downtime(page,destination)
    if scene == 'sit':
        detail(page, destination / 'owner-desk.png', 560, 40, 255, 180, 4)
    if scene in ('coffee-chat', 'walk-chat'):
        first = page.evaluate('qaChat()')
        if scene == 'coffee-chat':
            assert all(v['kind'] == 'tea' and v['phase'] == 'action' for v in first['visits']), first
        else:
            assert all(v['phase'] == 'outbound' for v in first['visits']), first
        page.locator('canvas').screenshot(path=destination / f'{scene}.png')
        assert len(first['visits']) == 2 and dist(*(v['position'] for v in first['visits'])) <= 84
        for suffix in ('ab' if scene == 'coffee-chat' else 'a'):
            turn = first if suffix == 'a' else page.evaluate('speaker => qaChat(speaker)', first['speaker'])
            assert turn['text'] in turn['drawn'] and 'PRIVATE_FIXTURE' not in str(turn['drawn']), turn
            assert len(turn['visits']) == 2
            if suffix == 'b':
                assert first['speaker'] != turn['speaker'] and first['text'] != turn['text'], turn
            points = [v['position'] for v in turn['visits']]
            x, y = (round((a+b)/2) for a,b in zip(*points))
            detail(page, destination / f'{scene}-{suffix}.png', x-170, y-126, 340, 176)
    if scene == 'heading':
        right = page.evaluate('qaHeading()')
        page.locator('canvas').screenshot(path=destination / 'heading.png')
        x, y = map(round, right['position'])
        detail(page, destination / 'heading-right.png', x-96, y-100, 192, 144, 5)
        for direction in ('down','up'):
            vertical = page.evaluate('dir=>qaHeading(dir)', direction)
            assert vertical['src'] == 'ddochi/idle.png', vertical
            vx, vy = map(round, vertical['position'])
            detail(page, destination / f'heading-{direction}.png', vx-96, vy-100, 192, 144, 5)
        left = page.evaluate("qaHeading('inbound')")
        assert dist(right['position'], left['position']) < 8
        assert right['src'] == left['src'] == 'ddochi/idle.png', (right, left)
        # The original ddochi sprite faces left.
        assert right['mirrored'] and not left['mirrored'], (right, left)
        detail(page, destination / 'heading-left.png', x-96, y-100, 192, 144, 5)
        desk = page.evaluate("qaHeading('desk')")
        assert desk['src'] == 'ddochi/sit-back.png' and not desk['mirrored'], desk
        x, y = map(round, desk['position'])
        detail(page, destination / 'heading-desk.png', x-96, y-112, 192, 144, 5)
    if scene == 'names':
        painted = ''.join(proof['visibleStrings']).replace(' ', '')
        for name in proof['names']:
            assert name.replace(' ', '') in painted, (name, proof['visibleStrings'])
        assert '准备好了吗' in painted and '已完成检查' in painted
        detail(page, destination / 'names-detail.png', 12, 168, 660, 243, 2)
    if scene == 'monitors':
        # Top row: powered off, standby, owner needed, error. Second row: active.
        # Third row is unassigned. Sample lightness on the actual stage bitmap.
        off, idle, vacant = page.evaluate('''() => {
            const ctx = document.querySelector('canvas').getContext('2d');
            return [[161,236],[269,236],[159,406]].map(([x,y]) => {
                const rgba = ctx.getImageData(x,y,6,4).data;
                return rgba.reduce((s,b,i) => s + (i%4===3 ? 0 : b),0) / 72;
            });
        }''')
        assert max(off, vacant) < 25 and idle > 75, (off, idle, vacant)
        detail(page, destination / 'monitors-detail.png', 127, 194, 444, 245)
    if scene == 'concurrent':
        assert Counter(proof['visits']) == dict(tea=3, books=3, sofa=3, arcade=2), proof['visits']
        assert all(dist(a, b) >= 30 for a, b in combinations(proof['positions'], 2)), proof['positions']
        detail(page, destination / 'concurrent-cafe.png', 906, 348, 352, 187)
        detail(page, destination / 'concurrent-books.png', 602, 240, 280, 196)
        detail(page, destination / 'concurrent-lounge.png', 981, 510, 310, 252)
    if scene == 'wave':
        assert Counter(proof['visits']) == dict(tea=2, sofa=1), proof['visits']
        assert proof['drawn']['standing'] >= 3
    if scene == 'fitness':
        assert set(proof['visits']) >= {'cycle', 'stretch', 'yoga', 'dumbbell'}
        detail(page, destination / 'fitness-a.png', 933, 83, 360, 240)
        page.evaluate('qaNextExercise()')
        detail(page, destination / 'fitness-b.png', 933, 83, 360, 240)
    if scene == 'mixed':
        # Sample the first working monitor and the two hand areas independently.
        # No DOM text or avatar motion can substitute for changing screen pixels.
        page.wait_for_function('''() => {
            const ctx = document.querySelector('canvas').getContext('2d');
            const pixels = (...rect) => ctx.getImageData(...rect).data.join(',');
            const monitor = pixels(154, 317, 34, 14);
            const hands = pixels(146, 352, 14, 16) + pixels(187, 352, 14, 16);
            window.first ??= { monitor, hands };
            window.screenMoved ||= monitor !== first.monitor;
            window.handsMoved ||= hands !== first.hands;
            return window.screenMoved && window.handsMoved;
        }''', timeout=5000)
    if scene == 'drag-swap':
        exercise_swap(page, destination)
    if scene in ('drag-mouse', 'drag-touch'):
        exercise_drag(page, destination, scene)
    if scene == 'lock':
        def sample(ticks=0):
            proof=page.evaluate('ticks=>qaLock(ticks)',ticks)
            assert proof.get('neighbour') and not proof['leak'],proof
            return proof
        desk=page.evaluate("qaDesk.state('qa-4').desk")
        def drag_to_sofa():
            page.mouse.move(desk['x'],desk['y']-35)
            page.mouse.down()
            page.mouse.move(912,521,steps=8)
            page.wait_for_function("()=>document.querySelector('canvas').style.cursor==='grabbing'")
            page.mouse.move(1124,663,steps=6)
            page.mouse.up()
        before=sample()
        assert before['status']=='Working' and before.get('film')=='design'
        drag_to_sofa()
        refused=sample(20)
        assert refused['status']=='Working' and not refused.get('phase') and refused.get('film')=='design'
        assert refused['pose'].endswith('sit-back.png')
        page.locator('canvas').screenshot(path=destination/'工作拒绝活动.png')
        page.evaluate('qaLockWork(false)')
        drag_to_sofa()
        away=sample(140)
        assert away['status']=='Idle' and away['phase']=='action' and away['dark']>.4
        assert page.evaluate("qaDesk.state('qa-4').visit.kind==='sofa'")
        page.locator('canvas').screenshot(path=destination/'空闲沙发锁屏.png')
        page.evaluate('qaLockWork(true)')
        back=sample()
        assert back['status']=='Working' and not back.get('phase') and back.get('film')=='design'
        assert back['pose'].endswith('sit-back.png') and back['dark']<.4
        assert page.evaluate("qaDesk.state('qa-4').released.length===0")
        page.locator('canvas').screenshot(path=destination/'有任务同帧回座.png')
        print('work preempts rest',before,refused,away,back,flush=True)
    if scene == 'drag':
        desk = page.evaluate("qaDesk.state('qa-13').desk")
        page.mouse.move(desk['x'], desk['y']-35)
        page.mouse.down()
        page.mouse.move(912, 521, steps=8)
        page.wait_for_function("() => document.querySelector('canvas').style.cursor==='grabbing'")
        page.locator('canvas').screenshot(path=destination / 'carrying.png')
        page.mouse.move(1124, 663, steps=6)
        page.mouse.up()
        page.wait_for_function("() => qaDesk.state('qa-13').visit?.kind==='sofa' && qaDesk.state('qa-13').visit.phase==='action'", timeout=10000)
        assert page.evaluate("qaDesk.state('qa-13').released.length===0")
        page.wait_for_function("() => qaDesk.state('qa-13').visit?.time>=.9", timeout=6000)
    if scene == 'i18n':
        exercise_languages(page, destination)
    elif scene == 'menu':
        exercise_menu(page, destination)
    elif scene not in ('heading', 'lock', 'walk-chat', 'coffee-chat'):
        page.locator('canvas').screenshot(path=destination / f'{scene}.png')
    if scene == 'wave':
        points = page.evaluate('qaArrive()')
        assert len(points) == 3 and all(dist(a, b) >= 30 for a, b in combinations(points, 2)), points
        page.locator('canvas').screenshot(path=destination / 'wave-arrived.png')
    if errors:
        raise RuntimeError(errors)
    print(scene, proof['drawn'], proof.get('visits', []), flush=True)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('destination', type=Path)
    args.add_argument('scenes', nargs='*')
    args.add_argument('--url', help='Use an already running local tools/map-preview-server.mjs')
    cfg = args.parse_args()
    cfg.destination.mkdir(parents=True, exist_ok=True)
    host = None
    try:
        url = cfg.url
        if not url:
            host = subprocess.Popen(['node', Path(__file__).with_name('map-preview-server.mjs')], stdout=subprocess.PIPE, text=True)
            url = host.stdout.readline().strip()
        if not url.startswith('http://127.0.0.1:'):
            raise RuntimeError('Expected local preview server')
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            for scene in cfg.scenes or SCENES:
                page = browser.new_page(viewport={'width': 1376, 'height': 768}, device_scale_factor=2 if scene == 'deliverables' else 1, has_touch=scene == 'drag-touch')
                capture(page, url, cfg.destination, scene)
                page.close()
            browser.close()
    finally:
        if host:
            host.terminate()
            host.wait()


if __name__ == '__main__':
    main()
