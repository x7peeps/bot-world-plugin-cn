"""Run python3 tools/capture-office.py DESTINATION [scene ...] with Node 22.13+ and Playwright Chromium."""
import argparse
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright

SCENES = ['mixed', 'breaks', 'sit', 'smoke', 'drink', 'phone', 'game', 'meeting', 'talk', 'dispatch', 'security', 'walking', 'drag', 'menu']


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


def capture(page, url, destination, scene):
    query = dict(count=14, screens=1)
    if scene != 'baseline':
        query['showcase'] = scene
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
    if scene == 'menu':
        exercise_menu(page, destination)
    else:
        page.locator('canvas').screenshot(path=destination / f'{scene}.png')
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
                page = browser.new_page(viewport={'width': 1376, 'height': 768}, device_scale_factor=1)
                capture(page, url, cfg.destination, scene)
                page.close()
            browser.close()
    finally:
        if host:
            host.terminate()
            host.wait()


if __name__ == '__main__':
    main()
