"""Play the opening quest with real multitouch and preserve an existing pilot."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 760, 'height': 366}, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
        if(!localStorage.vesper2)localStorage.vesper2=JSON.stringify({
            seed:912,pos:[100,80,0],yaw:1,career:{credits:140,motor:3,body:2,brakes:1,hp:72}
        });
    """)
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page, 'school')
    assert page.evaluate('lesson.active && lesson.stage===-3 && career.body===1')
    page.evaluate('step(3)')
    assert page.evaluate('!speed && !cityPatrol.target')
    cdp = page.context.new_cdp_session(page)

    def gesture(kind, points, condition):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=[
            dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(points)]))
        page.wait_for_function(condition, polling=16, timeout=5000)

    def center_of(selector):
        box = page.locator(selector).bounding_box()
        return box['x']+box['width']/2, box['y']+box['height']/2

    gas = center_of('#gas')
    gesture('Start', [(112, 256), gas], "pedals.has('gas')")
    page.evaluate('step(2)')
    assert page.evaluate('lesson.stage===-2 && speed>=25 && pos.y===83')
    gesture('Move', [(112, 190), gas], 'lift>.8')
    page.evaluate('step(2)')
    assert page.evaluate('lesson.stage===-1 && pos.y>=101')
    gesture('End', [], 'wheel.hidden')
    gesture('Start', [center_of('#brake')], "pedals.has('brake')")
    page.evaluate('step(2)')
    assert page.evaluate('lesson.stage===0 && speed===0 && pos.y===83')
    gesture('End', [], 'pedals.size===0')
    drift = center_of('#drift')
    center, right = (112, 256), (174, 256)
    gesture('Start', [center, gas], "pedals.has('gas') && !wheel.hidden")
    page.evaluate('step(4)')
    assert page.evaluate("lesson.stage===1 && Math.abs(pos.z+40)<1 && !cityPatrol.target")
    gesture('Move', [(47, 256), gas], 'turn<0')
    page.evaluate('step(.6)')
    assert page.evaluate('lesson.stage===1 && !yaw')
    gesture('Move', [right, gas], 'turn>.8')
    page.evaluate('step(.3)')
    assert page.evaluate('lesson.stage===2 && speed===58')
    gesture('Move', [right, drift], "pedals.has('drift')")
    page.evaluate('step(1.3)')
    assert page.evaluate('lesson.stage===4 && motion.meters>=12 && !motion.hit')
    gesture('Move', [center, gas], "turn===0 && pedals.has('gas')")
    page.evaluate('step(.55);frame(prev+16)')
    assert page.evaluate('lesson.stage===5 && motion.burst>0 && pos.x>35 && Math.abs(pos.z+100)<10 && !motion.hit')
    gesture('End', [], 'wheel.hidden')
    assert page.evaluate('JSON.parse(localStorage.vesper2).seed===912')
    page.tap('#skipLesson')
    assert page.evaluate("""!lesson.active && seed===912 && career.hp===72 && pos.x===100 && yaw===1 &&
        career.credits===180 && career.motor===3 && career.body===2 && localStorage.vesperLesson==='done'""")
    page.reload(timeout=90000)
    enter(page)
    assert page.evaluate('!lesson.active && career.credits===180')
    page.tap('#pause')
    page.tap('#training')
    assert page.evaluate('lesson.active')
    page.evaluate("""keys.KeyW=true;step(2);keys.KeyE=true;step(2);
        release();keys.KeyS=true;step(1);release();keys.KeyW=true;step(3);turn=1;keys.Space=true;step(1.5);
        keys.Space=false;turn=0;step(.2)""")
    assert page.evaluate('lesson.stage===5 && motion.burst>0')
    page.tap('#skipLesson')
    assert page.evaluate('career.credits===180 && !lesson.active')
    page.evaluate('delete localStorage.vesperLesson')
    page.reload(timeout=90000)
    enter(page, 'school')
    page.tap('#skipLesson')
    page.reload(timeout=90000)
    enter(page)
    assert page.evaluate("!lesson.active && localStorage.vesperLesson==='skip' && pos.x===100 && career.hp===72")
    page.tap('#pause')
    page.tap('#challenge')
    assert page.evaluate('!paused && cityPatrol.wave===2 && cityPatrol.crew.length===2')
    assert not errors, errors[:2]
    print('OK: two-thumb tutorial, reward once, saved flight, skip, replay, instant pursuit')
    browser.close()
