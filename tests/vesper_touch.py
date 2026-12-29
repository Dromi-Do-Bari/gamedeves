"""Two-thumb controls and migration from the last championship release."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 800, 'height': 380}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;localStorage.vesperLesson='skip';
        window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
        if(!localStorage.vesper2)localStorage.vesper2=JSON.stringify({
            seed:731,pos:[100,80,0],goal:[100,80,-400],yaw:1,count:7,
            career:{credits:140,motor:0,brakes:1,vertical:0,bests:{'731-1':36}}
        });
    """)
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page)
    assert page.evaluate("""!paused && terminal.hidden && !run && $('championship').hidden && $('skip').hidden
        && typeof beginRace==='function' && career.bests['731-1']===36
        && pos.x===100 && yaw===1 && career.credits===140 && career.brakes===1""")
    page.tap('#dispatch')
    page.tap('#panel button:last-of-type')
    assert page.evaluate('career.body===2 && craft.geometry===hulls[2]')
    page.tap('#garage')
    page.tap('#panel button:first-child')
    assert page.evaluate('career.motor===1 && career.credits===20')
    page.tap('#close')
    page.reload(timeout=120000)
    enter(page)
    assert page.evaluate("""career.body===2 && career.motor===1 && career.brakes===1 && career.credits===20
        && pos.x===100 && JSON.parse(localStorage.vesper2).career.bests['731-1']===36""")
    page.tap('#dispatch')
    page.tap('#panel button:nth-child(2)')
    page.tap('#close')
    cdp = page.context.new_cdp_session(page)

    def touch(kind, *points):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=[
            dict(x=x, y=y, id=i) for i, x, y in points]))

    def point(selector):
        box = page.locator(selector).bounding_box()
        return 2, box['x']+box['width']/2, box['y']+box['height']/2

    gas, drift = point('#gas'), point('#drift')
    page.evaluate('reset();pos.y=300')
    touch('Start', (1, 146, 265), gas)
    page.evaluate('step(2)')
    # Chromium can coalesce pointermove events. Let both thumbs reach their
    # targets before advancing the simulation independently of the compositor.
    touch('Move', (1, 202, 241), drift)
    page.wait_for_function("turn>0 && lift>0 && pedals.has('drift')", polling=16, timeout=5000)
    page.evaluate('step(.7)')
    assert page.evaluate("""turn>0 && lift>0 && pedals.has('drift') && !pedals.has('gas')
        && motion.meters>=slideGoal && originX===146 && originY===265""")
    touch('Move', (1, 146, 265), gas)
    page.wait_for_function("turn===0 && lift===0 && pedals.has('gas')", polling=16, timeout=5000)
    page.evaluate('step(.2)')
    assert page.evaluate("motion.burst>0 && career.credits>20 && pedals.has('gas') && !pedals.has('drift')")
    touch('End')
    assert page.evaluate('turn===0 && lift===0 && !pedals.size && wheel.hidden')
    touch('Start', (1, 357, 198), drift)
    assert page.evaluate('originX===357 && originY===198')
    touch('Move', (1, 295, 198), drift)
    page.wait_for_function("turn<0 && pedals.has('drift')", polling=16, timeout=5000)
    page.evaluate('step(.7)')
    touch('Cancel')
    page.evaluate('step(.1)')
    assert page.evaluate('!pedals.size && !motion.burst && wheel.hidden && career.slides===1')
    touch('Start', point('#brake'))
    assert page.evaluate("""()=>{
        if(!pedals.has('brake') || !wheel.hidden)return false;
        speed=45;for(let i=0;i<8;i++)drive(.05);
        if(speed!==0)return false;
        for(let i=0;i<10;i++)drive(.05);
        return speed<0;
    }""")
    touch('End')
    touch('Start', point('#backView'))
    assert page.evaluate('lookBack')
    touch('End')
    assert page.evaluate('!lookBack')
    page.tap('#pause')
    assert page.evaluate('paused && !pedals.size && driveAudio.ctx.state!=="closed"')
    page.tap('#sound')
    page.tap('#resume')
    assert page.evaluate('!paused && !enabled')
    assert not errors, errors[:2]
    print('OK: direct city start, migration, garage, gas-to-drift gesture, cancel, reverse, rear view, pause')
    browser.close()
