"""A selected file stays on this device. Test with a generated calibration tone."""
import io
import math
import os
import wave
from array import array

from playwright.sync_api import sync_playwright
from vesper_start import enter


def tone():
    data = io.BytesIO()
    with wave.open(data, 'wb') as output:
        output.setparams((1, 2, 22050, 0, 'NONE', ''))
        output.writeframes(array('h', (int(1200 * math.sin(i / 11)) for i in range(22050 * 5))).tobytes())
    return data.getvalue()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 320}, has_touch=True, is_mobile=True)
    js, tap = page.evaluate, page.tap
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.add_init_script('''window.requestAnimationFrame=()=>0;
        const NativeAudio=Audio;
        window.Audio=function(){return window.localAudio=new NativeAudio()};
    ''')
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page, 'titleRaces')
    assert js('!raceMusic.active && $("removeTrack").hidden && localAudio.paused')
    with page.expect_file_chooser() as picker:
        tap('#pickTrack')
    js('suspendFlight()')
    assert js('!$("championship").hidden && $("menu").hidden')
    picker.value.set_files({'name': 'Проверка длинного имени 73.1 из местной коллекции.wav',
                            'mimeType': 'audio/wav', 'buffer': tone()})
    page.wait_for_function('localAudio.readyState>=1', polling=50)
    assert js('''$("trackName").textContent.startsWith("Проверка") && !$("removeTrack").hidden &&
        localAudio.paused && localAudio.loop && !raceMusic.picking && localAudio.src.startsWith("blob:")''')
    for w, h in [(568, 300), (760, 366), (900, 410)]:
        page.set_viewport_size(dict(width=w, height=h))
        assert js('''$("pickTrack").getBoundingClientRect().left>document.querySelector("#championship h2").getBoundingClientRect().right
            && $("removeTrack").getBoundingClientRect().right<$("cancelGrid").getBoundingClientRect().left''')
    tap('#raceNow')
    page.wait_for_function('raceMusic.active && localAudio.currentTime>.12', polling=40)
    tap('#skip')
    js('suspendFlight()')
    assert js('paused && !raceMusic.active && localAudio.paused')
    tap('#music')
    tap('#resume')
    assert js('!musicOn && !raceMusic.active')
    js('suspendFlight()')
    tap('#music')
    tap('#resume')
    page.wait_for_function('raceMusic.active', polling=40)
    js('freeFlight()')
    assert js('localAudio.paused && !run && !raceMusic.active')
    tap('#races')
    tap('#removeTrack')
    assert js('!localAudio.src && $("removeTrack").hidden && !JSON.stringify(localStorage).includes("Проверка")')
    tap('#raceNow')
    assert js('!raceMusic.active && musicOn')
    assert not [r for r in requests if 'Проверка' in r or 'prologue.mp4' in r]
    assert not errors, errors[:2]
    print('OK: local track, picker focus, filename layout, race start, pause, music switch, exit and removal')
    browser.close()
