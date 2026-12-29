"""Start screen, offline sound, onboarding and the ambulance epilogue."""
import os

from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 720, 'height': 344}, has_touch=True, is_mobile=True)
    js, tap = page.evaluate, page.tap
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
        window.draw=()=>{lastHud=-1;frame(prev+1000/60)};
    """)
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page, None)
    assert js("""paused && !driveAudio && !time && loadUnits===9 && $("cover").naturalWidth>900 &&
        broadcast.score.duration>47.95 && broadcast.fx.duration>80 &&
        ['fm','rush','number','window','promise','check','first','signal','pursuit','race',
         'choice','medic','saved','live',...prompts].every(k=>broadcast.cuts[k]) &&
        Object.values(broadcast.cuts).every(([o,d])=>d>0 && o>=0 && o+d<=broadcast.fx.duration)""")
    for w, h in [(568, 300), (760, 366), (900, 410)]:
        page.set_viewport_size(dict(width=w, height=h))
        assert js("""[...$('launchpad').children].every(b=>{
            const r=b.getBoundingClientRect();
            return r.x>=0 && r.bottom<innerHeight && r.right<innerWidth && r.height>=25;
        })""")
    tap('#station')
    assert js("!!driveAudio.voice && driveAudio.ctx.state!=='closed'")
    tap('#titleSound')
    assert js("!enabled && !driveAudio.voice && localStorage.vesperAudio==='off'")
    tap('#titleSound')
    tap('#startStory')
    assert js('paused && opening.active && !$("coldOpen").hidden')
    tap('#skipOpening')
    assert js('paused && $("radioTitle").textContent==="Двойник" && !!driveAudio.voice')
    js('window.previousVoice=driveAudio.voice')
    tap('#replayLine')
    assert js('driveAudio.voice!==previousVoice')
    tap('#respond')
    assert js('lesson.active && lesson.story && lesson.stage===-3 && !paused')
    js('window.gasLine=driveAudio.voice;showCue(-2);showCue(-1)')
    assert js('gasLine.key==="gas" && driveAudio.voice===gasLine && lesson.stage===-1')
    page.wait_for_function('driveAudio.voice?.key==="brake"', polling=40, timeout=8000)
    tap('#skipLesson')
    assert js('paused && !lesson.active && $("radioTitle").textContent==="Чужой номер"')
    tap('#dismiss')
    tap('#pause')
    tap('#speech')
    tap('#music')
    tap('#homeBtn')
    tap('#titleRaces')
    assert js('!$("championship").hidden && paused')
    tap('#cancelGrid')
    js("career.chapter=4;career.channel=1;career.hp=62;save()")
    page.reload(timeout=90000)
    enter(page, None)
    assert js('!speechOn && !musicOn && enabled && $("storyName").textContent==="Белый шум"')
    tap('#startStory')
    assert js('!driveAudio.voice && $("replayLine").hidden')
    tap('#respond')
    js("keys.KeyW=true;step(2);draw()")
    tap('#pulse')
    assert js('!cityPatrol.barrier.inverted')
    js("step(5)")
    assert js('paused && !radio.home && !career.relay && career.credits===0 && career.hp===62')
    for replay in range(2):
        tap('#respond')
        js('keys.KeyW=true;step(4.5);draw()')
        assert js('canInvert(cityPatrol.barrier) && $("pulse").className==="ready"')
        tap('#pulse')
        js('step(.2);draw()')
        assert js("curtain.material.uniforms.inverted.value && !career.relay" if not replay else
                  "curtain.material.uniforms.inverted.value && career.relay")
        js("step(2)")
        assert js('''paused && $("radioTitle").textContent==="Путь открыт" && !radio.home &&
            career.relay && JSON.parse(localStorage.vesper2).career.credits===100 && career.hp===62''')
        tap('#respond')
        if not replay:
            tap('#air')
    js("""clearPatrol();reset();career.hp=100;keys.KeyW=true;
        for(let i=0;i<160 && !cityPatrol.barrier;i++)advance(.1);
        for(let i=0;i<50 && cityPatrol.barrier?.distance>80;i++)advance(.1);
        draw()""")
    assert js('cityPatrol.wave===3 && canInvert(cityPatrol.barrier)')
    page.keyboard.press('v')
    js('window.gate=cityPatrol.barrier;step(1.6);draw()')
    assert js('gate.success && motion.burst>0 && career.hp===100 && $("pulse").hidden')
    js('suspendFlight()')
    assert js('$("homeBtn").disabled && !driveAudio.voice && !flightGL.getError()')
    assert not errors, errors[:2]
    print('OK: title, sound, replay, preferences, training, retry, reward once, wave 3 pulse')
    browser.close()
