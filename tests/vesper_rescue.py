"""Ambulance pickup and high-speed interceptions, independent of render distance."""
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
            const onRoute=(along,offset=0)=>{
                const l=contactLane;
                sampleLane(l,0,along,7,0);
                pos.set(along?l.path:l.at,l.y+.7+offset,along?l.at:l.path);
            };
            damage(5,pos);check(career.hp===100,'no scrape damage');
            damage(46,pos);check(career.hp<100,'impact');
            const damaged=career.hp;
            damage(46,pos);check(career.hp===damaged,'debounce');
            career.hp=20;time=3;
            onRoute(1,4);serviceHull();check(career.hp===20,'vertical clearance');
            onRoute(1);pos.x+=4;serviceHull();check(career.hp===20,'side clearance');
            onRoute(1);serviceHull();check(career.hp===55,'heal 35');
            time+=8;onRoute(1);serviceHull();check(career.hp===55,'no repeat while touching');
            pos.set(0,200,0);serviceHull();onRoute(0);serviceHull();
            check(career.hp===90,'other direction');
            pos.set(0,200,0);serviceHull();onRoute(1);serviceHull();
            check(career.hp===90,'global cooldown');
            pos.set(0,200,0);serviceHull();time+=7;onRoute(1);serviceHull();
            check(career.hp===100 && rescue.repair===10,'cap at 100');
            for(const fps of [12,30,60,120]){
                for(const q of [0,1,2,3]){
                    quality=q;reset();clearPatrol();remainder=0;
                    time=0;rescue.last=-10;rescue.touching=false;
                    onRoute(1);pos.z+=84;career.hp=48;speed=34;keys.KeyW=true;
                    for(let i=0;i<fps*1.25;i++)advance(1/fps);
                    check(career.hp===83 && JSON.parse(localStorage.vesper2).career.hp===83,'moving pickup '+fps+' '+q);
                }
            }
            quality=0;career.hp=1;motion.contact=0;damage(40,pos);serviceHull();
            check(career.hp===50 && !speed,'recovery');
            let encounters=0;
            career.motor=3;
            for(const y of [28,44,60,83,100,130,165,200]){
                for(let lane=0;lane<5;lane++){
                    reset();release();clearPatrol();remainder=0;
                    pos.set(lane*100,y,0);keys.KeyW=true;
                    let first=false;
                    for(let i=0;i<125;i++){
                        step(.1);
                        if(c.wave===1)first=true;
                        if(c.crew.some(u=>u.role===1)){
                            const u=c.crew.find(u=>u.role===1);
                            check(first && c.wave===2 && u.model.visible && pos.distanceTo(u.at)>25,'real interception');
                            encounters++;break;
                        }
                    }
                }
            }
            check(encounters===40,'upgraded motor misses');
            clearPatrol();reset();release();pos.y=220;
            for(let i=0;i<75;i++){speed=40;step(.1)}
            check(!c.target && !c.speeding,'scanner under limit');
            keys.KeyW=true;step(2);check(c.speeding>1 && !c.target,'warning');
            speed=25;keys.KeyW=false;step(.1);check(!c.speeding,'cancel speed alert');
            return encounters;
        }""")
        print('OK: HP, moving pickups at 12–120 fps, cooldown, emergency repair, interceptions', results)
        assert not errors, errors[:2]
        browser.close()


if __name__ == '__main__':
    main()
