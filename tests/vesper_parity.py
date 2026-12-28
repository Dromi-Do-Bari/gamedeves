"""Optional deterministic framebuffer comparison with Vesper 0.15.0.

Run both builds on localhost. This compares the 3D framebuffer before the
browser composites the touch controls, including rain, MSAA and reflections.
"""
import base64
import os
from io import BytesIO

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright


SCENES = [
    ('launch', 'shot(.1,1)'),
    ('crossing', 'shot(4.8,1)'),
    ('intercept', 'shot(2,3)'),
    ('chase', 'shot(3.9,2)'),
    ('rear', 'lookBack=true;shot(.2,2)'),
    ('slide', 'lookBack=false;turn=.63;keys.Space=true;shot(.5,1)'),
    ('economy', "$('quality').click();shot(.1,1)"),
    ('medium', "$('quality').click();shot(.1,2)"),
    ('high', 'shot(.1,2)'),
]


def capture(browser, url):
    page = browser.new_page(viewport={'width': 680, 'height': 328})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        localStorage.vesperLesson='skip';localStorage.vesperQuality='0'""")
    page.goto(url, timeout=90000)
    page.wait_for_function('loadedArt.size===5', polling=100, timeout=90000)
    page.evaluate("""()=>{
        reset();clearPatrol();prev=100;keys.KeyW=true;renderer.info.autoReset=false;
        let seed=731;
        Math.random=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
        for(let i=0;i<drops.length;i++)drops[i]=Math.random();
        rainGeo.attributes.drop.needsUpdate=true;
        window.shot=(seconds,mode)=>{
            weather=mode;forecast(0,true);
            for(let i=0;i<Math.round(seconds*10);i++)advance(.1);
            renderer.info.reset();
            frame(prev+1000/60);
            const state=[time,...pos.toArray(),cityPatrol.wave,cityPatrol.crew.length,
                quality,scale,colorFrame.samples,colorFrame.viewport.z,colorFrame.viewport.w,
                rainGeo.instanceCount];
            if(renderer.getContext().getError())throw Error('WebGL');
            return [state,renderer.info.render.triangles,renderer.domElement.toDataURL().split(',')[1]];
        };
    }""")
    results = {}
    for scene, command in SCENES:
        if scene == 'high':
            page.evaluate("$('quality').click()")
            page.wait_for_function("surfaceUniforms.texReady.value", polling=100, timeout=90000)
        state, triangles, data = page.evaluate(command)
        assert not errors, errors[:2]
        image = Image.open(BytesIO(base64.b64decode(data))).convert('RGB')
        results[scene] = state, triangles, image
    page.close()
    return results


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        previous = capture(browser, os.environ['VESPER_BASELINE_URL'])
        current = capture(browser, os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'))
        browser.close()
    for scene, _ in SCENES:
        state, old_count, old_image = previous[scene]
        new_state, count, image = current[scene]
        assert state == new_state and image.size == old_image.size, scene
        assert count < old_count, scene
        diff = ImageChops.difference(old_image, image)
        avg = sum(ImageStat.Stat(diff).mean)/3
        # Fraction of pixels with >8 levels of error in any RGB channel.
        r, g, b = diff.split()
        hist = ImageChops.lighter(r, ImageChops.lighter(g, b)).histogram()
        changed = sum(hist[9:])/sum(hist)
        print(scene, old_count, '->', count, 'RGB mean absolute error',
              round(avg, 5), 'changed pixels (%)', round(changed*100, 4))
        assert avg < .25 and changed < .005, scene


if __name__ == '__main__':
    main()
