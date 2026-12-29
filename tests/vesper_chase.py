"""Third-wave timing and parity check at full Auto resolution.

Set VESPER_BASELINE_URL to the 0.18.0 server for a paired comparison. Each
sample includes a blocking pixel read, so this measures rendering cost, not
device FPS. Timing is informational. State and workload assertions are strict.
"""
import math
import os
from statistics import median

from playwright.sync_api import sync_playwright
from vesper_start import enter


def prepare(browser, url, errors):
    page = browser.new_page(viewport={'width': 680, 'height': 328})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        localStorage.vesperLesson='skip';localStorage.vesperQuality='0'""")
    page.goto(url, timeout=90000)
    enter(page)
    page.wait_for_function('loadedArt.size===5', polling=100, timeout=90000)
    warm = page.evaluate("""()=>{
        reset();clearPatrol();prev=100;keys.KeyW=true;weather=2;forecast(0,true);
        // Keep the drop field identical even if geometry construction uses
        // a different number of random UUIDs between builds.
        let seed=731;
        for(let i=0;i<drops.length;i++)drops[i]=(seed=(1664525*seed+1013904223)>>>0)/4294967296;
        rainGeo.attributes.drop.needsUpdate=true;
        const gl=renderer.getContext(),pixel=new Uint8Array(4);
        renderer.info.autoReset=false;
        window.capture=()=>{
            renderer.info.reset();
            const start=performance.now();
            frame(prev+1000/60);
            const submitted=performance.now()-start;
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            const elapsed=performance.now()-start;
            if(gl.getError()!==0)throw Error('WebGL');
            const {triangles,calls}=renderer.info.render;
            return {elapsed,submitted,triangles,calls,ribbons:rainGeo.instanceCount,programs:renderer.info.programs.length,
                state:[time,...pos.toArray(),speed,career.hp,cityPatrol.wave,cityPatrol.crew.length,
                       !!cityPatrol.barrier,quality,scale,colorFrame.viewport.z,colorFrame.viewport.w,
                       typeof rainPopulation==="undefined"?rainGeo.instanceCount:rainPopulation,...townsfolk.map(m=>m.count)]};
        };
        const progression=[];
        for(const count of [2,38,19,44]){
            for(let i=0;i<count;i++)advance(.1);
            const frame=capture();
            progression.push([cityPatrol.wave,frame.programs]);
        }
        return progression;
    }""")
    assert [row[0] for row in warm] == [0, 1, 2, 3], warm
    return page, [row[1] for row in warm]


def main():
    urls = {'current': os.getenv('VESPER_URL', 'http://127.0.0.1:8765/')}
    if os.getenv('VESPER_BASELINE_URL'):
        urls['baseline'] = os.environ['VESPER_BASELINE_URL']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        errors = []
        logs = {label: [] for label in urls}
        # Reverse creation order as well as alternating the first renderer in
        # each pair. A hidden tab can have a different scheduling budget.
        for order in (list(urls), list(reversed(urls))) if len(urls)>1 else (list(urls),):
            pages = {}
            for label in order:
                pages[label], programs = prepare(browser, urls[label], errors)
                print(label, 'program counts through waves 0–3', programs)
                if label == 'current':
                    assert len(set(programs)) == 1, 'Shader compilation during pursuit'
            for i in range(52):
                pair = []
                for label in (order if i % 2 else reversed(order)):
                    row = pages[label].evaluate('capture()')
                    size = [544, 262]
                    assert row['state'][6:14] == [3, 3, True, 0, 1, *size, 1400], row
                    if i >= 4:
                        logs[label].append(row)
                    pair.append(row['state'])
                assert pair[0] == pair[-1], 'Mismatched route, quality, health or traffic'
            for page in pages.values():
                page.close()
        for label, rows in logs.items():
            times = sorted(row['elapsed'] for row in rows)
            submits = sorted(row['submitted'] for row in rows)
            print(label, len(rows), 'frames. Median, P95 (ms)',
                  round(median(times), 2), round(times[math.ceil(.95*len(times))-1], 2),
                  'submit median, P95', round(median(submits), 2), round(submits[math.ceil(.95*len(rows))-1], 2),
                  'median triangles, calls', median(r['triangles'] for r in rows),
                  median(r['calls'] for r in rows), 'rain ribbons', median(r['ribbons'] for r in rows))
        if 'baseline' in logs:
            for a, b in zip(logs['baseline'], logs['current']):
                # One specialized batch isolates wet roads from the facade shader.
                assert b['triangles'] < a['triangles'] and b['calls'] <= a['calls']+1
                assert 0 < b['ribbons'] < a['ribbons']*.4
        assert not errors, errors[:2]
        browser.close()


if __name__ == '__main__':
    main()
