"""Close passes, pursuit waves and automatic graphics scaling in the shipped engine."""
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
            const b=block(0,-1),v=new T.Vector3(),p=new T.Vector3();
            const checkClear=(angle,why)=>{
                const at=p.clone();
                v.set(41,0,0);
                const contact=resolveBuildings(p,v,angle);
                check(!contact && p.equals(at) && v.x===41,why);
            };
            for(let body=0;body<bodies.length;body++){
                career.body=body;
                p.set(b.x,35,b.z+b.d/2+3.6);
                for(let a=0;a<360;a+=5)checkClear(a*Math.PI/180,'turn near facade '+body);
                // Recessed upper floor, then the open air above the roof beside the mast.
                p.set(b.x,80,b.z+b.d*.44+1.7);
                checkClear(Math.PI/2,'setback clearance');
                p.set(b.x+14,b.h+6,b.z);
                checkClear(0,'beside mast');
                p.set(b.x,35,b.z+b.d/2+1.25);
                v.set(42,0,-3);
                check(resolveBuildings(p,v,Math.PI/2)===3 && v.z===0 && v.x===42,'graze');
            }
            check(!safe(b.x,b.h+7,b.z),'solid mast');
            check(!lineOfSight(new T.Vector3(b.x-40,35,b.z),new T.Vector3(b.x+40,35,b.z)),'solid tower');
            let decks=0;
            for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
                if(!bridge(i,j))continue;
                decks++;
                for(const z of [j*100-.3,j*100+.3]){
                    const x=i*100+50;
                    check(!safe(x,46,z) && safe(x+6,46,z),'bridge seam');
                    p.set(x,49.5,z);checkClear(0,'above bridge');
                    p.set(x,42.5,z);checkClear(0,'below bridge');
                }
            }
            check(decks>0,'bridge coverage');

            const c=cityPatrol;
            function start(){
                release();clearPatrol();reset();remainder=0;keys.KeyW=true;
            }
            const traces=[];
            for(let body=0;body<bodies.length;body++){
                career.body=body;fitBody();start();
                let first=0,second=0,third=0,passed=false;
                for(let i=1;i<=240;i++){
                    if(c.barrier && c.barrier.distance<=43)lift=1;
                    if(c.dodged){lift=0;passed=true}
                    step(.1);
                    if(!first && c.wave===1)first=i;
                    if(!second && c.wave===2)second=i;
                    if(!third && c.wave===3)third=i;
                    if(c.crew.length){
                        check(c.crew.length<=c.wave && c.lock===0,'no early backup or speed arrest');
                        if(c.crew.length===3)check(c.crew[2].kg===2180,'heavy unit');
                    }
                    if(passed)break;
                }
                check(first>0 && second-first>=12 && second-first<=14 && third-second>=42 && third-second<=44,'wave timing');
                check(passed && c.dodged===1 && c.peak===3 && speed>55,'fly over field '+body);
                const balance=career.credits;
                for(let i=0;i<265 && c.target;i++)step(.1);
                const reward=45+25*c.peak+50+35+Math.min(90,Math.floor(c.duration*2));
                check(c.rest>0 && !c.barrier && career.credits-balance===reward,'escape bonus once');
                traces.push([bodies[body].name,first/10,second/10,third/10,reward]);
            }
            career.body=1;fitBody();start();step(10);showPatrol();
            check(cordon.visible && c.barrier.distance>165 && c.blocks===1,'early warning');
            step(3);showPatrol();
            check(!cordon.visible && !c.barrier && !c.dodged && speed<40 && !c.lock,'EMP crossing');
            step(1);check(speed>55,'recover after EMP');
            start();step(3.9);keys.KeyW=false;stopMotion();
            const exposure=c.exposure;
            pos.set(100,83,-300);
            step(2);
            check(c.exposure===exposure && c.lost>1.9,'cover freezes escalation');
            step(1.3);
            check(!c.target && !c.wave && !c.barrier,'break visibility');

            const adapt=(n,dt)=>{for(let i=0;i<n;i++)adaptQuality(dt)};
            adapt(60,.065);
            check(lean() && scale===.52,'adaptive floor');
            adapt(100,.016);
            check(scale===.52,'recovery hysteresis');
            adapt(20,.016);
            check(scale>.52,'slow recovery');
            $('quality').click();
            adapt(120,.08);
            check(quality===1 && scale===1,'manual setting');
            frame(100);
            check(towers.geometry.instanceCount>0 && towers.geometry.instanceCount<=towers.geometry.attributes.spec.count && wetUniforms.lightweight.value,'lean render');
            check(renderer.getContext().getError()===0,'WebGL');
            return {decks,traces};
        }""")
        print('Bridge seams and wave timings', results)
        assert not errors, errors[:2]
        print('OK: close passes, wave timing, EMP, reward, cover, graphics adaptation')
        browser.close()


if __name__ == '__main__':
    main()
