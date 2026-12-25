"""Reproducible scene counters, independent of host GPU speed or browser vsync."""
import os
from statistics import median

from playwright.sync_api import sync_playwright


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 680, 'height': 328})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.vesperLesson='skip';localStorage.vesperQuality='0'")
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        page.wait_for_function('loadedArt.size===5', polling=100, timeout=90000)
        page.evaluate("""()=>{
            reset();clearPatrol();weather=1;forecast(0,true);keys.KeyW=true;
            for(let i=0;i<50;i++)advance(.1);
            renderer.info.autoReset=false;
            window.sampleScene=()=>{
                renderer.info.reset();
                frame(prev+1000/60);
                const {triangles,calls}=renderer.info.render;
                return [triangles,calls,towers.count];
            };
        }""")
        normal = [page.evaluate('sampleScene()') for _ in range(13)][3:]
        print('Auto medians (triangles, calls, city boxes)', list(map(median, zip(*normal))))
        if page.evaluate("typeof adaptQuality==='function'"):
            page.evaluate("for(let i=0;i<80;i++)adaptQuality(.08)")
            low = [page.evaluate('sampleScene()') for _ in range(5)]
            print('Reduced load medians', list(map(median, zip(*low))))
            assert page.evaluate('lean() && scale===.52 && renderer.getContext().getError()===0')
            assert max(row[0] for row in low) < min(row[0] for row in normal)
            assert page.evaluate('towers.material===streetShader && renderer.domElement.width<400')
        assert not errors, errors[:2]
        browser.close()


if __name__ == '__main__':
    main()
