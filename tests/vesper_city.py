"""Street life, graphics migration and local texture loading on the Android client."""
import os
from playwright.sync_api import sync_playwright


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium',
                                    args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 600, 'height': 300}, has_touch=True, is_mobile=True)
        errors, textures = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('request', lambda r: textures.append(r.url) if '/textures/' in r.url else None)
        page.add_init_script('''window.requestAnimationFrame=()=>0;
            if(!localStorage.vesperQuality)localStorage.vesperQuality='2';''')
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'))
        page.evaluate("""()=>{
            career.job=offersAt(pos,yaw)[1];
            career.job.loaded=true;
            speed=18;
            suspendFlight();
            if($('quality').textContent!=='Графика · Средняя' || surfaceUniforms.detail.value)
                throw Error('Legacy quality');
            if($('resume').getBoundingClientRect().bottom>innerHeight)throw Error('Pause menu');
            window.before=localStorage.vesper1;
        }""")
        assert not textures
        page.wait_for_function('loadedArt.size===5', polling=100, timeout=60000)
        for value in [1, 2, 3, 0]:
            page.tap('#weather')
            assert page.evaluate('mode=>weather===mode && localStorage.vesperSky==String(mode)', value)
        page.evaluate("""()=>{
            for(const moment of [0,78,144,236]){
                time=moment;forecast(0,true);
                if(moment===0 && climate.daylight.value!==1)throw Error('Sun');
                if(moment===78 && climate.rainfall.value<.9)throw Error('Rain front');
                if(moment===144 && climate.daylight.value!==0)throw Error('Night');
            }
            time=0;forecast(0,true);
        }""")
        page.tap('#quality')
        page.wait_for_function('surfaceUniforms.texReady.value', polling=100, timeout=60000)
        assert len(set(textures)) == 5
        assert page.evaluate("""quality===3 && $('quality').textContent==='Графика · Высокая'
            && [surfaceUniforms.albedo,surfaceUniforms.bumps].every(
                t=>t.value.image.data.length===5*1024*1024*4)""")
        page.tap('#street')
        page.evaluate("""()=>{
            if(!paused || !observing || corner.water)throw Error('Observation');
            frame(prev+16);
            if(!surfaceUniforms.sunDepth.value || renderer.getContext().getError())throw Error('Lighting');
            if(!colorFrame.depthTexture || !compose.uniforms.volumetric.value ||
               air.width!==Math.ceil(colorFrame.width/4))throw Error('Volume pass');
            if(plant.count>plant.instanceMatrix.count || vaporGeo.instanceCount>vents.count ||
               towers.count>towers.instanceMatrix.count)throw Error('Scene capacity');
            window.first=camera.position.toArray();
            let types=new Set(),moved=false;
            const walk=()=>walkers.map(m=>m.instanceMatrix.array.slice(0,m.count*16).join()).join();
            const start=walk();
            for(let i=0;i<60;i++){
                time+=.25;vehicles();
                for(const m of fleet)if(m.count)types.add(m);
                if(!contact.count || !lampCount || lampCount>lightPosition.count)throw Error('Population');
                if(walk()!==start)moved=true;
            }
            if(!moved || types.size!==6)throw Error('City motion '+types.size);
        }""")
        page.mouse.move(320,130)
        page.mouse.down()
        page.mouse.move(250,160)
        page.mouse.up()
        assert page.evaluate('streetYaw>0 && streetPitch>0')
        for index in [1, 2]:
            page.tap('#angle')
            assert page.evaluate('''i=>{
                frame(prev+100);
                return streetAngle===i && camera.position.y!==first[1] && !renderer.getContext().getError();
            }''', index)
        page.tap('#leaveStreet')
        page.evaluate("""()=>{
            save();
            if(observing || paused || speed!==18 || before!==localStorage.vesper1)throw Error('Resume');
            suspendFlight();$('quality').click();
            if(quality || surfaceUniforms.albedo.value || surfaceUniforms.sunDepth.value)
                throw Error('Graphics reset');
            for(let i=0;i<3;i++)$('quality').click();
        }""")
        page.wait_for_function('surfaceUniforms.texReady.value', polling=100, timeout=60000)
        assert page.evaluate("""()=>{
            $('weather').click();$('weather').click();
            resumeFlight();frame(prev+16);
            return surfaceUniforms.sunDepth.value!==null && !renderer.getContext().getError();
        }""")
        page.reload()
        assert page.evaluate('quality===3 && career.job.loaded && !observing && weather===2 && climate.rainfall.value===1')
        assert not errors, errors[:2]
        print('OK: 0.5 migration, local materials, lighting, rain, fog, crowd, six vehicle models, cameras, cargo')
        browser.close()


if __name__ == '__main__':
    main()
