"""Exercise the local Vesper client with touch input and deterministic physics ticks."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('VESPER_URL', 'http://127.0.0.1:8765/')


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium',
                                    args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 800, 'height': 380},
                                has_touch=True, is_mobile=True)
        page.set_default_timeout(30000)
        # Drive the same frame loop as the motion suite. Browser vsync must not
        # advance the simulated flight between the braking check and a touch.
        page.add_init_script('localStorage.vesperQuality="1";window.requestAnimationFrame=()=>0')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        # Load the v0.3 format, including an existing ring route.
        page.add_init_script("""if(!localStorage.vesper1)localStorage.vesper1=JSON.stringify({
            seed:731,pos:[0,83,0],goal:[0,83,-290],yaw:0,count:12
        })""")
        page.goto(url)
        page.wait_for_function('count===12 && cell!==""')
        page.tap('#dispatch')
        page.tap('.short')
        assert page.evaluate('career.job.pay===130 && !career.job.loaded')

        def arrive(altitude):
            # Climb, turn, accelerate, coast and brake. No teleportation.
            page.evaluate("""altitude=>{
                const end=currentStop(), tick=()=>move(1/60);
                keys.KeyE=true;
                for(let n=0;n<250 && pos.y<altitude;n++)tick();
                release();
                const target=Math.atan2(end.x-pos.x,pos.z-end.z);
                for(let n=0;n<150 && Math.abs(yaw-target)>.001;n++){
                    turn=clamp((target-yaw)*60/1.6,-1,1);
                    tick();
                }
                release();
                keys.KeyW=true;
                const distance=()=>Math.hypot(pos.x-end.x,pos.z-end.z);
                for(let n=0;n<700 && distance()>18+speed*speed/180;n++)tick();
                release();keys.KeyS=true;
                for(let n=0;n<90 && speed>0;n++)tick();
                release();
                frame(prev+1000/60);
                if(distance()>32 || $('land').hidden || $('land').disabled)throw Error('Approach failed '+JSON.stringify(pos));
            }""", altitude)
            page.tap('#land')
            page.evaluate("""()=>{
                for(let n=0;n<100 && docking;n++)move(.02);
                if(docking)throw Error('Landing failed');
                frame(prev+1000/60);
                if(renderer.getContext().getError())throw Error('WebGL after landing');
            }""")

        arrive(128)
        assert page.evaluate('career.job.loaded && !career.credits')
        page.reload()
        page.wait_for_function('career.job && career.job.loaded && cell!==""')
        arrive(177)
        assert page.evaluate('!career.job && career.credits===130 && career.deliveries===1 && count===12')
        page.tap('#dispatch')
        page.tap('#garage')
        page.locator('#panel button').first.tap()
        assert page.evaluate('career.motor===1 && career.credits===10 && !upgrade("motor")')
        page.tap('#close')
        page.reload()
        page.wait_for_function('career.motor===1 && cell!==""')
        page.tap('#dispatch')
        page.tap('.long')
        page.evaluate("""()=>{
            const order=career.job;
            save(); const before=localStorage.vesper1;
            toggleRace();
            if(level('motor')!==0 || deliveryActive())throw Error('sprint isolation');
            toggleRace();save();
            if(localStorage.vesper1!==before || !deliveryActive())throw Error('restore');
            if(settleOrder()!==0)throw Error('unloaded cargo');
            order.loaded=true;
            const full=order.pay+order.bonus;
            if(settleOrder()!==full || settleOrder()!==0)throw Error('payout');
            career.job={...order,damaged:false};
            const b=block(0,-1);
            pos.set(b.x,33,b.z+b.d/2+5.1);yaw=0;speed=50;
            pilot(.05);
            if(!career.job.damaged || settleOrder()!==order.pay)throw Error('damage');
        }""")
        assert not errors, errors
        print('OK: v0.3 save, pickup, reload, delivery, garage, sprint isolation, bonuses and collision')
        browser.close()


if __name__ == '__main__':
    run()
