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
            while(opening.active && !opening.movie && opening.elapsed<t-.00001)frame(prev+Math.min(.1,t-opening.elapsed)*1000);
            return $("comic").toDataURL("image/jpeg",.5).length;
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
    for end in ('skip', 'watch'):
        tap('#readComic')
        assert js('opening.active && !opening.page && paused && $("title").hidden')
        js('seek(10.9)')
        assert js('opening.page===5 && $("caption").textContent.includes("твой номер")')
        tap('#pauseOpening')
        js('frame(prev+5000)')
        assert js('opening.held && opening.elapsed<11 && !driveAudio.voice')
        tap('#continueOpening')
        if end == 'skip':
            tap('#skipOpening')
        else:
            js('seek(20.6)')
        assert js('!opening.active && !$("title").hidden && $("transmission").hidden && !time')
        assert js('saved()') == original
    tap('#watchFilm')
    page.wait_for_function('opening.movie && $("film").currentTime>.1', polling=50, timeout=15000)
    tap('#filmCC')
    assert js('$("filmText").hidden && localStorage.vesperCaptions==="off"')
    tap('#filmCC')
    assert js('vesperBack() && !opening.active && $("film").paused && !$("title").hidden')
    assert js('saved()') == original
    # Decoder unavailable. Same prologue and controls without touching the save.
    js('window.realPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=()=>Promise.reject(Error("codec"));true')
    tap('#watchFilm')
    js('HTMLMediaElement.prototype.play=realPlay;true')
    assert js('opening.active && !opening.movie && $("film").hidden && !$("comic").hidden')
    js('window.idle=renderer.info.render.frame')
    views = [js('seek(1)')]
    assert js('driveAudio.voice.key==="fm" && $("studioSheet").naturalWidth>1700 && $("docksSheet").naturalWidth>1700')
    js('suspendFlight();frame(prev+30000);save()')
    assert js('opening.held && opening.elapsed<1.01 && !driveAudio.voice && !$("continueOpening").hidden')
    assert js('saved()') == original
    tap('#continueOpening')
    assert js('!opening.held && !!driveAudio.voice')
    for index, stamp in enumerate([2.8, 5.9, 7.2, 9.7, 11.3, 15.2, 18.55], 1):
        views.append(js(f'seek({stamp})'))
        assert js('flightGL.getError()===0 && !cityPatrol.target && !radio.home && !lesson.active')
        assert js('renderer.info.render.frame===idle && seed===915 && weather===1 && !time')
        assert js('opening.page') == index
        assert js('$("folio").textContent') == f'0{index+1} / 08'
        if index == 6:
            assert js('$("caption").textContent.includes("Ты ведь здесь")')
    assert min(views)>10000 and len(set(views))==8
    js('seek(20.6)')
    assert js('!opening.active && !$("title").hidden && $("transmission").hidden && !time')
    assert js('saved()') == original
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
    assert js('paused && opening.active && seed===915 && weather===1 && !$("coldOpen").hidden')
    assert js('!career.chapter && !career.relay && !career.channel && !career.prologue')
    reset = js('saved()')
    assert reset['career'] == dict(original['career'], chapter=0, relay=0, channel=0, prologue=0)
    assert reset == dict(original, career=reset['career'])
    assert reset['career']['episodePaid'] == reset['career']['relayPaid'] == 1
    assert js('localStorage.vesperLesson==="done" && lesson.completed && !run && !radio.home')
    js('window.idle=renderer.info.render.frame')
    page.wait_for_function('opening.movie && $("film").currentTime>.08', polling=50, timeout=15000)
    assert js('$("film").videoWidth>=960 && $("film").duration>25 && !$("film").muted')
    js('suspendFlight();frame(prev+30000);save()')
    assert js('opening.held && $("film").paused && !driveAudio.voice && !$("continueOpening").hidden')
    assert js('saved()') == reset
    tap('#continueOpening')
    assert js('!opening.held && !$("film").paused')
    js('$("film").playbackRate=4')
    page.wait_for_function('!opening.active', polling=80, timeout=20000)
    assert js('renderer.info.render.frame===idle && !$("film").hasAttribute("src")')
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
    print('Movie preview, CC, decoder fallback, comic, restart, migration, pause, skip and one-time rewards passed')
    browser.close()
