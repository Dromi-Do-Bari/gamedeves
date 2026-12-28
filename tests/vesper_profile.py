"""Optional render-cost comparison. Run with only one browser active.
Set VESPER_BASELINE_URL to a running 0.16.0 server to compare the same
route in ABBA order. Forced readback includes GPU work, not presentation.
"""
import os
from statistics import median

from playwright.sync_api import sync_playwright


def profile(browser, url, reduced, current):
    page = browser.new_page(viewport={'width': 680, 'height': 328})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        localStorage.vesperLesson='skip';localStorage.vesperQuality='0'""")
    page.goto(url, timeout=90000)
    page.wait_for_function('loadedArt.size===5', polling=100, timeout=90000)
    page.evaluate("""reduced=>{
        if(reduced)for(let i=0;i<60;i++)adaptQuality(.065);
        reset();clearPatrol();weather=1;forecast(0,true);keys.KeyW=true;
        for(let i=0;i<50;i++)advance(.1);
        const gl=renderer.getContext(),pixel=new Uint8Array(4);
        window.sample=()=>{
            const start=performance.now();
            frame(prev+1000/60);
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            const elapsed=performance.now()-start;
            if(gl.getError()!==0)throw Error('WebGL');
            return elapsed;
        };
    }""", reduced)
    samples = [page.evaluate('sample()') for _ in range(24)][4:]
    size = page.evaluate('colorFrame.viewport.toArray().slice(2)')
    if current:
        assert size == ([283, 136] if reduced else [544, 262]), size
    else:
        assert size == ([354, 171] if reduced else [680, 328]), size
    assert not errors, errors[:2]
    page.close()
    return samples


def main():
    urls = {'current': os.getenv('VESPER_URL', 'http://127.0.0.1:8765/')}
    order = ['current']
    if os.getenv('VESPER_BASELINE_URL'):
        urls['baseline'] = os.environ['VESPER_BASELINE_URL']
        order = ['baseline', 'current', 'current', 'baseline']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        for reduced in (True, False):
            times = {key: [] for key in urls}
            print('Reduced' if reduced else 'Full', 'SwiftShader + readback')
            for key in order:
                samples = profile(browser, urls[key], reduced, key == 'current')
                times[key].extend(samples)
                print(key, round(median(samples), 2), 'ms')
            for key, samples in times.items():
                samples.sort()
                print(key, len(samples), 'frames, median', round(median(samples), 2),
                      'ms, P95', round(samples[len(samples)*95//100-1], 2), 'ms')
        browser.close()


if __name__ == '__main__':
    main()
