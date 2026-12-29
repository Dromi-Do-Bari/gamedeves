"""Street patrol visibility, pursuit, escape, arrest and two-body momentum."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 640, 'height': 308}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("""window.requestAnimationFrame=()=>0;localStorage.vesperLesson='skip';
            window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
        """)
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        enter(page)
        results = page.evaluate("""()=>{
            const c=cityPatrol;
            const start=()=>{
                release();clearPatrol();reset();keys.KeyW=true;step(3.9);
                check(c.target && c.target.model.visible && !c.lock,'visible speeding trigger');
            };
            // A legal pass and a brief speed spike are not sufficient.
            clearPatrol();reset();pos.z=-140;speed=39;step(1);
            check(c.range<25 && !c.target,'legal pass');
            speed=47;step(.2);check(!c.target,'short observation');
            start();
            const clock=c.clock;suspendFlight();advance(.2);check(c.clock===clock,'pause');
            check($('next').disabled,'no city switch while pursued');
            openTerminal();check([...panel.children].filter(b=>b.tagName==='BUTTON').every(b=>b.disabled),'chassis lock');
            resumeFlight();keys.KeyW=true;
            const wallet=career.credits;
            step(1.5);
            check(c.crew.length===2 && !c.lock && c.crew.every(u=>u.model.visible),'actual backup');
            step(30);
            check(!c.target && c.rest>0 && speed>50 && c.peak===3,'outrun');
            check(career.escapes===1 && career.credits>wallet && career.longest>10,'reward');
            const paid=career.credits;
            start();
            step(.7);keys.KeyW=false;keys.KeyS=true;step(.7);keys.KeyS=false;step(2);
            check(c.lock>0 && c.target,'capture timer');
            step(3);check(!c.target && c.rest>0 && !speed && !c.lock,'stop and release');
            check(career.credits===paid && career.escapes===1,'no fine or escape pay');
            start();
            stopMotion();keys.KeyW=false;
            const unit=c.target;
            for(const x of [100,-100]){
                pos.set(x,83,-300);
                if(pos.distanceTo(unit.at)<155 && !lineOfSight(unit.at,pos))break;
            }
            check(safe(pos.x,pos.y,pos.z) && pos.distanceTo(unit.at)<155 && !lineOfSight(unit.at,pos),'cover');
            step(2.8);check(c.target && !c.lock,'blocked sight');
            step(.5);check(!c.target && c.rest>0 && career.escapes===2,'lost sight');

            // A deliberate low-speed ram is a separate cause of pursuit.
            clearPatrol();reset();pos.set(4,84,-148);speed=36;
            advance(tick);check(c.target && speed<36 && c.target.velocity.z< -18,'ram');
            clearPatrol();
            const response=bodies.map((b,i)=>{
                reset();career.body=i;
                const u={at:new THREE.Vector3(0,83,-5.44),kg:1840,velocity:new THREE.Vector3(0,0,-12)};
                speed=58;motion.lateral=4;
                const before=speed*b.kg+12*u.kg;
                check(cruiserImpact(u),'swept hull');
                check(speed>0 && speed<58 && motion.lateral===4,'normal impulse');
                check(Math.abs(speed*b.kg-u.velocity.z*u.kg-before)<.00001,'linear momentum');
                const v=speed;cruiserImpact(u);check(speed===v,'separating pair');
                return [b.kg,Math.round(speed*10)/10,Math.round(-u.velocity.z*10)/10];
            });
            check(response[0][1]<response[1][1] && response[1][1]<response[2][1],'mass response');
            return response;
        }""")
        print('Mass in kg, post-contact player and patrol speeds in m/s', results)
        assert not errors, errors[:2]
        print('OK: visibility, reinforcements, evasion, arrest, cooldown and ram physics')
        browser.close()


if __name__ == '__main__':
    main()
