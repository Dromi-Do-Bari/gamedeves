"""Exercise the actual RAF loop, GPU fences and pause lifecycle, without manual stepping."""
import os

from playwright.sync_api import sync_playwright
from vesper_start import enter


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 640, 'height': 308}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("localStorage.vesperLesson='skip'")
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        enter(page)
        page.wait_for_function('time>.15 && fences.every(Boolean)', timeout=60000)
        assert page.evaluate('!renderer.domElement.style.transform && flightGL.getError()===0')
        page.tap('#races')
        assert page.evaluate('paused && fences.every(f=>!f)')
        page.tap('#raceNow')
        page.wait_for_function('run.shot>.15')
        page.tap('#skip')
        page.keyboard.down('w')
        page.wait_for_function('run.phase==="run" && speed>1', timeout=90000)
        page.keyboard.up('w')
        page.tap('#pause')
        stamp = page.evaluate('time')
        page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
        assert page.evaluate('time') == stamp
        page.tap('#resume')
        page.wait_for_function('t=>time>t+.05', arg=stamp)
        assert page.evaluate('!flightGL.getError() && !renderer.domElement.style.transform')
        assert not errors, errors[:2]
        print('OK: live RAF, presentation fences, cinematic skip and pause/resume')
        browser.close()


if __name__ == '__main__':
    main()
