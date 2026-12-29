"""Render passes, mobile frame budget and touch-controlled body inspection."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 640, 'height': 320}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("""window.requestAnimationFrame=()=>0;
            localStorage.vesperLesson='skip';localStorage.vesperQuality='0'""")
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        enter(page)
        page.wait_for_function('loadedArt.size===5', polling=100, timeout=90000)
        page.evaluate("""()=>{
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
            window.draw=()=>{
                frame(prev+1000/60);
                check(renderer.getContext().getError()===0,'WebGL');
            };
            const jitter=[.022,.011,.021,.012,.008,.001,.005,.033,.016];
            let elapsed=0,simulated=0;
            for(const interval of jitter){
                elapsed+=interval;
                const dt=flightInterval(interval);
                check(dt>0,'positive step');
                simulated+=dt;
            }
            check(Math.abs(elapsed-simulated-clockDebt)<1e-8,'jitter compensation');
            check(flightInterval(.21)===10*tick && clockDebt===0,'long stall');
            check(Math.abs(flightInterval(frameBudget)-frameBudget)<1e-8,'no catch-up queue');
            for(let i=0;i<120;i++)measurePursuit(i%10===0?.033:frameBudget,true);
            measurePursuit(.5,false);
            check(pursuitMeter.frames===120 && pursuitMeter.late===12,'pursuit samples only');
            check(percentile95(pursuitMeter)===33,'pursuit P95');
            for(let i=0;i<60;i++)measureFrame(i%10===0?.033:.016);
            check(meter.fps===56 && meter.p95===33,'frame times');
            for(let i=0;i<12;i++)adaptQuality(.022);
            check(scale<1 && scale>.8,'react to sustained 22 ms frames');
            for(let i=0;i<120;i++)adaptQuality(.0167);
            check(scale>.92 && scale<=1,'recovery');
            draw();
            check(screenQuad.material===resolveEdges && colorFrame.width===renderer.domElement.width,'resolve');
            // Validate actual filter output on a stair-stepped diagonal. Flat
            // black and white areas must remain distinct after the resolve.
            const size=32,pixels=new Uint8Array(size*size*4);
            for(let y=0;y<size;y++)for(let x=0;x<size;x++){
                const k=4*(y*size+x);
                pixels.fill(x>y*.5+7?255:0,k,k+3);pixels[k+3]=255;
            }
            const texture=new T.DataTexture(pixels,size,size);
            texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
            const result=target();result.setSize(size,size);
            lensSun.value.z=0;
            drawPass(resolveEdges,{texture},result,1/size,1/size);
            renderer.readRenderTargetPixels(result,0,0,size,size,pixels);
            let partial=0;
            for(let y=1;y<size-1;y++)for(let x=0;x<size;x++){
                const r=pixels[4*(y*size+x)];
                if(x<4)check(r<80 && pixels[4*(y*size+x)+2]>r,'violet ink');
                if(x>27)check(r>200,'flat highlight');
                if(r>85 && r<200)partial++;
            }
            check(partial>=20 && partial<150,'diagonal antialiasing '+partial);
            renderer.setRenderTarget(null);result.dispose();texture.dispose();
            resetBudget();
            const previousScale=scale;
            for(let i=0;i<3;i++)adaptQuality(.034);
            check(lean() && scale===previousScale-.24,'early downshift');
            for(let i=0;i<120;i++)adaptQuality(frameBudget);
            check(!lean() && scale>.79,'probe higher quality');
            for(let i=0;i<3;i++)adaptQuality(.034);
            const stable=scale;
            for(let i=0;i<120;i++)adaptQuality(frameBudget);
            check(lean() && stable===scale && recoveryWindow===240,'prevent oscillation');
            draw();
            window.compact=renderer.domElement.style.transform;
            check(!compact && renderer.getViewport(new T.Vector4()).z===colorFrame.width,'fixed canvas');
            // A 120Hz display should enqueue 60 complete frames. A busy GPU
            // keeps the last image intact, does not move the simulation clock.
            resetPacing();
            let rendered=0;
            for(let i=0;i<120;i++)if(canPresent(100+i*1000/120,flightGL))rendered++;
            check(rendered===60,'high-refresh pacing');
            for(const hz of [90,120,144]){
                resetPacing();resetBudget();scale=1;applyViewport();
                let count=0;
                for(let i=0;i<2*hz;i++){
                    if(canPresent(100+i*1000/hz,flightGL)){
                        count++;adaptQuality(scheduledInterval);
                    }
                }
                check(count===120 && scale===1,'refresh cadence '+hz);
            }
            resetPacing();
            const pending={};fences[fenceIndex]=pending;
            const mock={TIMEOUT_EXPIRED:1,clientWaitSync:(sync,flags,timeout)=>{
                check(sync===pending && !flags && !timeout,'non-blocking fence');
                return 1;
            }};
            const saved=prev;
            check(!canPresent(1200,mock) && prev===saved,'backpressure');
            fences[fenceIndex]=null;resetPacing();
            window.startState=[pos.toArray(),time,career.hp,career.credits,quality];
        }""")
        page.tap('#pause')
        assert 'P95 33' in page.inner_text('#status')
        assert '12 из 120' in page.inner_text('#chaseStats')
        page.evaluate('measurePursuit(.017,true);check(pursuitMeter.frames===1 && !pursuitMeter.late,"new pursuit")')
        page.tap('#photoMenu')
        page.evaluate("""()=>{
            draw();
            check(paused && photo.active && !photo.dirty && studioCar.material===hangarPaint && craft.material!==hangarPaint,'studio');
            check(print.samples===Math.min(4,renderer.capabilities.maxSamples),'samples');
            check(studioCar.geometry===craft.geometry && echo.geometry===craft.geometry,'flight hull');
            check(hulls.every(g=>g.attributes.base && g.attributes.kind.array.includes(4)),'thrusters');
            check($('poses').children[1].textContent==='Турбина','engine close-up');
            for(const hull of hulls){
                const index=hull.index.array;
                check(new Set(index).size<index.length*.8,'reuse vertices');
                for(const attr of Object.values(hull.attributes)){
                    for(let i=0;i<index.length;i++){
                        if(i===index[i])continue;
                        for(let c=0;c<attr.itemSize;c++){
                            if(attr.array[i*attr.itemSize+c]!==attr.array[index[i]*attr.itemSize+c])
                                throw Error('different hull attribute');
                        }
                    }
                }
            }
            check(plumes.every(p=>Math.abs(p.position.x)===1.54 && p.position.y===-.15),'jet alignment');
            window.still=renderer.info.render.frame;
            draw();
            check(renderer.info.render.frame===still,'idle redraw');
        }""")
        page.locator('#poses button').nth(1).tap()
        page.evaluate('draw()')
        assert page.evaluate('photo.pose===1 && screenQuad.material===darkroom')
        page.mouse.move(360, 170)
        page.mouse.down()
        page.mouse.move(270, 183)
        page.evaluate('draw();check(photo.angle>1 && print.width<=640,"orbit")')
        page.mouse.up()
        page.evaluate('draw();check(print.width>640,"full resolution")')
        page.locator('#poses button').nth(3).tap()
        page.evaluate("""()=>{
            const poses=()=>JSON.stringify([craft.position,craft.rotation,craft.visible,
                camera.position,camera.quaternion,sky.position,wetUniforms.clock.value]);
            const before=poses();
            draw();
            check(photo.pose===3 && lens.far===1600 && lineOfSight(pos,lens.position),'city view');
            check(poses()===before && repack && !renderer.domElement.style.transform,'restore scene');
            const stamp=renderer.info.render.frame;
            draw();
            check(renderer.info.render.frame===stamp,'paused city idle');
        }""")
        page.touchscreen.tap(288, 174)
        assert not page.locator('#exitPhoto').is_visible()
        page.touchscreen.tap(288, 174)
        page.tap('#exitPhoto')
        assert page.evaluate("""paused && !photo.active && !$('menu').hidden &&
            JSON.stringify(startState)===JSON.stringify([pos.toArray(),time,career.hp,career.credits,quality])""")
        page.tap('#desk')
        for body in (0, 2, 1):
            page.locator('#panel button[aria-pressed]').nth(body).tap()
            page.tap('#photoGarage')
            page.evaluate("""i=>{
                draw();
                check(career.body===i && craft.geometry===hulls[i],'selected hull');
                check(showroomCar.geometry===craft.geometry && studioCar.geometry===craft.geometry,'same hull');
                check(hangarPaint.uniforms.livery===craft.material.uniforms.livery,'paint');
                check(vesperBack() && !terminal.hidden,'return from inspection');
            }""", body)
        page.tap('#photoGarage')
        page.locator('#poses button').nth(2).tap()
        page.evaluate("""()=>{
            draw();check(photo.pose===2,'rear');
            check(vesperBack() && !terminal.hidden,'return to garage');
            check(vesperBack() && !paused,'return to flight');
            draw();
            check(renderer.domElement.style.transform===compact && !repack,'flight viewport');
            for(let i=0;i<2;i++){
                suspendFlight();$('quality').click();resumeFlight();draw();
                if(i===0)check(screenQuad.material===resolveEdges,'economy smoothing');
                else check(screenQuad.material===resolveEdges && !colorFrame.samples,'shared filter');
            }
        }""")
        assert not errors, errors[:2]
        print('OK: frame telemetry, adaptive resolution, AA, poses, orbit and return to flight')
        browser.close()


if __name__ == '__main__':
    main()
