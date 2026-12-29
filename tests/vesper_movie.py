"""Real-time playback of the local prologue with the same RAF loop as the game."""
import os

from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 760, 'height': 350}, has_touch=True, is_mobile=True)
    js, tap = page.evaluate, page.tap
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page, None)
    assert not any('prologue.mp4' in url for url in requests)

    def wait(expr):
        page.wait_for_function(expr, polling=60, timeout=30000)

    tap('#titleSound')
    tap('#watchFilm')
    wait('opening.movie && opening.elapsed>.1')
    assert js('$("film").muted && !enabled && !driveAudio?.voice && !career.prologue')
    tap('#skipOpening')
    tap('#titleSound')
    tap('#startStory')
    wait('opening.movie && opening.elapsed>2 && driveAudio.voice?.key==="fm"')
    assert js('!$("film").muted && $("filmText").textContent.includes("Мира")')
    js('window.idle=renderer.info.render.frame;window.onblur()')
    wait('$("film").paused && opening.held')
    stamp = js('$("film").currentTime')
    page.wait_for_timeout(300)
    assert js('$("film").currentTime') == stamp
    assert js('!driveAudio.voice && !time && !career.prologue')
    tap('#continueOpening')
    wait('!opening.held && driveAudio.voice?.key==="fm"')
    for key, second in [('rush', 6.1), ('number', 12.5), ('window', 17.1), ('promise', 20.6)]:
        wait(f'opening.elapsed>{second}')
        assert js('driveAudio.voice?.key') == key
        assert js('!time && !career.prologue && renderer.info.render.frame===idle && !$("filmText").hidden')
    wait('!opening.active')
    assert js('''!$("transmission").hidden && career.prologue===1 && driveAudio.voice.key==="check"
        && $("film").paused && !$("film").hasAttribute("src") && !flightGL.getError()''')
    tap('#respond')
    wait('lesson.active && lesson.stage===-3 && !paused')
    assert not errors, errors[:2]
    print('OK: on-demand movie, mute, five lines, blur, resume, no 3D work, completion and first lesson')
    browser.close()
