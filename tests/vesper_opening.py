"""Restart from a pre-0.20 save, watch the cold open and choose another ending."""
import os

from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 320}, has_touch=True, is_mobile=True)
    js, tap = page.evaluate, page.tap
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        window.saved=()=>JSON.parse(localStorage.vesper2);
        window.seek=t=>{
            while(opening.active && opening.elapsed<t-.00001)frame(prev+Math.min(.1,t-opening.elapsed)*1000);
            return camera.position.toArray();
        };
        if(!localStorage.vesper2){
            localStorage.vesperLesson='done';
            localStorage.vesperSky='1';
            localStorage.vesper2=JSON.stringify({
                seed:915,pos:[100,80,0],yaw:1,career:{
                    chapter:4,channel:2,relay:1,credits:230,hp:62,body:2,brakes:1,motor:2,
                    bests:{'915-1':36},wins:3,medals:{'915-1':2},escapes:8,legacy:42
                }});
        }
    """)
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page, None)
    tap('#startStory')
    assert js('!opening.active && $("radioTitle").textContent==="Белый шум"')
    tap('#dismiss')
    tap('#pause')
    tap('#homeBtn')
    original = js('saved()')
    for cancel in ['button', 'back', 'escape']:
        tap('#restartStory')
        assert js('$("restartDialog").open && document.activeElement===$("keepStory")')
        if cancel == 'button':
            tap('#keepStory')
        elif cancel == 'back':
            assert js('vesperBack()')
        else:
            page.keyboard.press('Escape')
        page.wait_for_function('!$("restartDialog").open', polling=50)
        assert js('saved()') == original
        assert js('!opening.active && career.chapter===4 && career.channel===2 && career.relay')
    tap('#restartStory')
    tap('#confirmStory')
    assert js('paused && opening.active && seed===731 && weather===3 && !$("coldOpen").hidden')
    assert js('!career.chapter && !career.relay && !career.channel && !career.prologue')
    reset = js('saved()')
    assert reset['career'] == dict(original['career'], chapter=0, relay=0, channel=0, prologue=0)
    assert reset == dict(original, career=reset['career'])
    assert reset['career']['episodePaid'] == reset['career']['relayPaid'] == 1
    assert js('localStorage.vesperLesson==="done" && lesson.completed && !run && !radio.home')
    views = [js('seek(1)')]
    assert js('!!driveAudio.voice && !$("slate").hidden && $("caption").textContent.includes("волне")')
    js('suspendFlight();frame(prev+30000);save()')
    assert js('opening.held && opening.elapsed<1.01 && !driveAudio.voice && !$("continueOpening").hidden')
    assert js('saved()') == reset
    tap('#continueOpening')
    assert js('!opening.held && !!driveAudio.voice')
    for stamp in [3.8, 6.9, 8.6, 12.1]:
        views.append(js(f'seek({stamp})'))
        assert js('flightGL.getError()===0 && !cityPatrol.target && !radio.home && !lesson.active')
        if stamp == 8.6:
            assert js('!$("reader").hidden && $("caption").textContent.includes("финишировал")')
        if stamp == 12.1:
            assert js('$("reader").hidden && $("slateTitle").textContent==="АНГАР 07" && craft.visible')
    assert len(set(map(tuple, views))) == 5
    js('seek(14.7)')
    assert js('''!opening.active && $("coldOpen").hidden && !$("transmission").hidden &&
        $("radioTitle").textContent==="Двойник" && seed===915 && weather===1 &&
        !time && yaw===1 && pos.x===100 && pos.y===80 && pos.z===0 && career.hp===62''')
    assert js('saved()') == dict(reset, career=dict(reset['career'], prologue=1))
    tap('#alternative')
    assert js('$("radioTitle").textContent==="Чужой номер" && !lesson.active')
    page.reload(timeout=90000)
    enter(page, None)
    tap('#startStory')
    assert js('!opening.active && !$("transmission").hidden && $("radioTitle").textContent==="Чужой номер"')
    tap('#dismiss')
    js('career.chapter=3;radio.init();radio.open()')
    tap('#respond')
    assert js('career.channel===1 && career.chapter===4 && career.credits===230')
    tap('#respond')
    tap('#air')
    assert js('!$("objective").textContent.includes("+100")')
    tap('#respond')
    js('keys.KeyW=true;for(let i=0;i<45;i++)advance(.1);frame(prev+16)')
    tap('#pulse')
    js('for(let i=0;i<22;i++)advance(.1)')
    assert js('career.relay && saved().career.credits===230 && saved().career.channel===1')
    tap('#dismiss')
    tap('#pause')
    tap('#homeBtn')
    tap('#restartStory')
    tap('#confirmStory')
    assert js('opening.active && !opening.elapsed && !career.channel && !career.relay')
    page.keyboard.press('Space')
    assert js('!opening.active && $("radioTitle").textContent==="Двойник"')
    assert not errors, errors[:2]
    print('Restart, migration, shots, suspend, skip, resume and one-time rewards passed')
    browser.close()
