"""Drift, boost and chassis tests against the Android WebView scripts."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 740, 'height': 350}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("""window.requestAnimationFrame=()=>0;localStorage.vesperLesson='skip';
            window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
        """)
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        enter(page)
        data = page.evaluate("""()=>{
            function straight(){
                clearPatrol();release();reset();pos.y=300;
                keys.KeyW=true;step(1);
                const one=speed;
                speed=150/3.6;keys.KeyW=false;keys.KeyS=true;
                const z=pos.z;
                while(speed>0 && z-pos.z<100)advance(tick);
                return [one,z-pos.z];
            }
            function drift(fps,held){
                clearPatrol();release();reset();pos.y=300;remainder=0;
                speed=58;keys.KeyW=!held;keys.Space=held;turn=1;
                for(let i=0;i<fps;i++)advance(1/fps);
                const slip=Math.abs(motion.slip),d=motion.meters;
                keys.Space=false;turn=0;keys.KeyW=true;
                for(let i=0;i<fps;i++)advance(1/fps);
                return [slip,d,speed,pos.x,pos.z];
            }
            const data=bodies.map((b,i)=>{
                career.body=i;
                const [one,stop]=straight();
                const normal=drift(60,false);
                const series=[12,20,30,60,120].map(fps=>drift(fps,true));
                const first=series[0];
                check(first[0]>normal[0]*2 && first[1]>slideGoal && first[2]>maxSpeed(),'slide and boost '+i);
                check(series.every(s=>s.every((v,k)=>Math.abs(v-first[k])<.00001)),'frame dependence');
                return [b.kg,one,stop,...first.slice(0,3)].map(v=>Math.round(v*100)/100);
            });
            for(let i=1;i<3;i++){
                check(data[i][1]<data[i-1][1] && data[i][2]>data[i-1][2],'thrust and braking');
            }
            career.body=1;
            const start=career.credits;
            clearPatrol();reset();release();speed=58;pos.y=300;
            keys.Space=true;step(1);keys.Space=false;step(.2);
            check(!motion.burst && career.credits===start,'straight drift farming');
            turn=1;keys.Space=true;step(.8);
            check(motion.meters>slideGoal,'earned slide');
            damage(19,pos);keys.Space=false;step(.1);
            check(!motion.burst && career.credits===start,'impact cancel');
            keys.Space=true;step(.8);keys.KeyS=true;step(.1);
            check(!motion.burst && career.credits===start,'brake cancel');
            release();reset();keys.KeyW=true;step(4.9);
            keys.KeyW=false;keys.Space=true;turn=1;step(.9);
            const meters=Math.floor(motion.meters);
            check(cityPatrol.target && meters>=slideGoal,'pursuit drift');
            keys.Space=false;turn=0;keys.KeyW=true;step(.8);
            check(career.credits===start+Math.floor(meters/3)*2 && motion.burst>0,'double reward');
            check(speed>78 && pos.x>55 && Math.abs(pos.z+300)<15 && !motion.hit,'exit through intersection');
            suspendFlight();const at=pos.clone();advance(.2);check(at.equals(pos),'pause');
            return data;
        }""")
        print('kg, m/s after 1 s, braking metres, slip radians, slide metres, exit speed', data)
        assert not errors, errors[:2]
        print('OK: three masses, drift vs steering, 12–120 fps, impact and brake cancellation, pursuit bonus')
        browser.close()


if __name__ == '__main__':
    main()
