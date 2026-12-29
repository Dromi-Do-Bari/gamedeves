"""Play FM 73.1 with the WebView controls and a migrated pilot."""
import os

from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 760, 'height': 366}, has_touch=True, is_mobile=True)
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
        window.saved=()=>JSON.parse(localStorage.vesper2);
        localStorage.vesperLesson='done';
        if(!localStorage.vesper2)localStorage.vesper2=JSON.stringify({
            seed:731,pos:[100,80,0],yaw:1,career:{credits:140,hp:72,slides:3,bests:{'731-1':36}}
        });
    """)
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page)
    js, tap = page.evaluate, page.tap
    assert js('career.chapter===0 && career.channel===0 && !lesson.active')
    tap('#pause')
    tap('#airMenu')
    assert js('opening.active && vesperBack() && !$("transmission").hidden')
    assert js('vesperBack() && paused && !$("menu").hidden')
    tap('#resume')
    tap('#air')
    assert js('vesperBack() && !paused')
    tap('#air')
    tap('#respond')
    js('keys.KeyW=true;step(11)')
    assert js('!radio.home && paused && !career.chapter && career.hp===72 && pos.x===100')
    tap('#respond')
    tap('#pause')
    tap('#quitFlight')
    assert js('!paused && !radio.home && career.credits===140 && yaw===1')
    tap('#air')
    tap('#respond')
    cdp = page.context.new_cdp_session(page)

    def gesture(kind, points, condition):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=[
            dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(points)]))
        page.wait_for_function(condition, polling=16, timeout=5000)

    box = page.locator('#gas').bounding_box()
    gas = (box['x']+box['width']/2, box['y']+box['height']/2)
    gesture('Start', [(102, 269), gas], "pedals.has('gas') && !wheel.hidden")
    js('step(6.9);frame(prev+16)')
    assert js('!cityPatrol.target && saved().pos[0]===100 && saved().career.hp===72')
    gesture('Move', [(102, 202), gas], 'lift>.9')
    js('step(.6)')
    gesture('Move', [(102, 269), gas], 'lift===0')
    js('step(4)')
    gesture('End', [], 'wheel.hidden')
    assert js('paused && !radio.home && saved().career.chapter===1')
    page.reload(timeout=90000)
    enter(page)
    assert js('!radio.home && pos.x===100 && career.hp===72 && career.chapter===1')
    tap('#air')
    tap('#respond')
    js('keys.KeyW=true;step(2.1);career.hp=0;step(.1)')
    assert js('paused && !radio.home && career.chapter===1 && career.hp===72')
    tap('#respond')
    js('keys.KeyW=true;step(2.1);frame(prev+16)')
    assert js('!!cityPatrol.target && !decoy.cooldown')
    tap('#echoBtn')
    js('step(.6);frame(prev+16)')
    assert js('echoHull.visible && decoy.gap<32 && decoy.split===0 && decoy.cooldown>19')
    js('keys.KeyE=true;step(3)')
    assert js('paused && !radio.home && !cityPatrol.target && career.escapes===1 && career.chapter===2')
    assert js('saved().career.chapter===2 && !decoy.active && !decoy.cooldown')
    tap('#respond')
    assert js("run.investigation && run.phase==='intro'")
    tap('#skip')
    js('keys.KeyW=true;step(3.9);run.scan=0;raceResult(false);skipScene()')
    assert js('career.chapter===2 && $("intercepted").hidden')
    tap('#again')
    js('keys.KeyW=true;step(55)')
    assert js("run.phase==='result' && run.investigation && run.scan===1 && career.chapter===3")
    credits = js('career.credits')
    tap('#intercepted')
    tap('#alternative')
    assert js('career.channel===2 && career.chapter===4 && career.credits') == credits+180
    tap('#respond')
    assert js("!paused && !run && pos.x===100 && career.hp===72 && career.bests['731-1']===36")
    page.reload(timeout=90000)
    enter(page)
    js("beginRace(1,true)")
    assert js('!run.investigation && run.charge===72 && career.channel===2')
    # One clean pass pays once. Set the relative distance either side of the pass.
    js("""keys.KeyW=true;step(3.8);run.charge=0;
        window.rival=run.opponents[0];
        rival.d=run.d+12;run.side=rival.side;step(.4);
        rival.d=run.d-9;run.side=-3.3;advance(tick)""")
    assert js('rival.passed && run.passes===1 && run.bonus===15 && run.charge>=18')
    js('step(.1)')
    assert js('run.passes===1 && run.bonus===15')
    js('freeFlight()')
    tap('#air')
    tap('#alternative')
    tap('#respond')
    assert js('career.channel===1 && saved().career.credits') == credits+180
    js('callUnit(cityPatrol,true);launchEcho()')
    assert js('decoy.active && decoy.cooldown===15')
    js('rechargeEcho(5);stopEcho();launchEcho()')
    assert js('!decoy.active && decoy.cooldown===10 && !flightGL.getError()')
    assert not errors, errors[:2]
    print('OK: touch, abort, retry, migration, hull, pursuit, race, pass and both radio endings')
    browser.close()
