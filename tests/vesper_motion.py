"""Frame-independent flight, glancing collisions and the four graphics presets."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium',
                                    args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 640, 'height': 320}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        # Drive the game's actual clock ourselves, without competing with browser vsync.
        page.add_init_script("window.requestAnimationFrame=()=>0;localStorage.vesperLesson='skip'")
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'))
        enter(page)
        distances = page.evaluate("""()=>{
            const samples=[];
            for(const fps of [12,20,30,60,120]){
                reset();release();remainder=0;keys.KeyW=true;
                for(let i=0;i<fps*2;i++)advance(1/fps);
                samples.push(-pos.z);
            }
            return samples;
        }""")
        assert min(distances) > 60 and max(distances)-min(distances)<1e-6, distances
        print('Two-second flight at 12/20/30/60/120 fps:', distances)
        page.evaluate("""()=>{
            reset();release();
            const b=block(0,-1);
            // The nose projects 2.46 m along Z at this angle and travels .35 m in one tick.
            pos.set(b.x,35,b.z+b.d/2+2.56);
            yaw=.55;speed=50;
            pilot(tick);
            const tangent=Math.sin(yaw)*speed+Math.cos(yaw)*motion.lateral;
            const normal=-Math.cos(yaw)*speed+Math.sin(yaw)*motion.lateral;
            if(tangent<20 || normal<0 || !safe(pos.x,pos.y,pos.z))throw Error('Wall response');
            reset();keys.KeyW=true;turn=.5;
            advance(.2);
            if(motion.angular<=0 || motion.angular>=.8 || motion.bank>=0 || motion.lateral>=0)
                throw Error('Expected angular inertia, banking and lateral drift');
            release();advance(.2);
            if(motion.angular>.1)throw Error('Steering did not settle');
            reset();move(0);
            const oldTile=tiles.get('0,0');
            generate(1,0);
            if(oldTile!==tiles.get('0,0') || tiles.size>225)throw Error('Streaming');
            for(let i=0;i<4;i++){
                frame(1200+i*16);
                if(renderer.getContext().getError())throw Error('WebGL error '+quality);
                suspendFlight();
                $('quality').click();
                $('view').click();
                resumeFlight();
            }
            if(!chase || quality!==0)throw Error('Settings');
        }""")
        page.reload(timeout=120000)
        enter(page)
        assert page.evaluate('chase && quality===0')
        assert not errors, errors
        print('OK: collision, steering, streaming, WebGL modes, camera and preferences')
        browser.close()


if __name__ == '__main__':
    main()
