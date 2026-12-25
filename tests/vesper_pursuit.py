"""Portal collisions, pursuit shots and recovery on the actual WebView scripts."""
import os
from playwright.sync_api import sync_playwright


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                     args=['--no-sandbox', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 640, 'height': 308}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.add_init_script("""window.requestAnimationFrame=()=>0;
            window.step=n=>{for(let i=0;i<Math.round(n*20);i++)advance(.05)};
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
        """)
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        page.evaluate("""()=>{
            for(const t of courses){
                beginRace(t.index,true);
                check(t.halls.length===3+t.index,'number of buildings');
                for(const [i,h] of t.halls.entries()){
                    check(t.gates.every(g=>g.d<h.front-4 || g.d>h.exit+4),'overlapping marker');
                    check(t.corners.every(c=>Math.abs(h.d-c.d)>80),'bent concourse');
                    const mesh=concourses[i];
                    check(mesh.count<=mesh.instanceMatrix.count,'building capacity');
                    for(const d of [h.front,h.d,h.exit]){
                        const p=t.sample(d,0,0,new THREE.Vector3());
                        mesh.worldToLocal(p);
                        check(Math.hypot(p.x,p.y)<.02,'aperture not aligned with track');
                    }
                }
            }
            window.approach=(x,y,v)=>{
                beginRace(0,true);racePhase('run');
                run.d=run.track.halls[0].front-.09;
                run.side=x;run.up=y;run.next=1;speed=v;
                advance(tick);
            };
            for(const x of [-6.65,6.65]){
                approach(x,0,37);
                check(!run.wreck && run.entered && !run.clean && speed<23,'slow scrape');
                approach(x,0,108);
                check(run.wreck && run.phase==='wreck','swept facade');
            }
            approach(0,4.4,68);
            check(run.wreck && run.wrecks===1,'roof');
            approach(5.47,0,70);run.laneSpeed=15;
            advance(.025);
            check(run.side<=clearSide && run.laneSpeed<0 && speed>50 && run.spark,'glancing wall');
            approach(0,0,70);
            check(run.cut?.kind==='hall' && run.entered && run.bonus===15,'hall shot');
            keys.KeyD=true;keys.KeyW=true;
            const at=run.clock;advance(.2);directRace(.05);
            check(run.side>0 && Math.abs(run.clock-at-.2)<1e-6 && speed>70 && wetUniforms.hallWeight.value>0,'live controls');
            const t=run.cut.elapsed;
            suspendFlight();advance(.2);check(t===run.cut.elapsed,'cut pause');
            resumeFlight();
        }""")
        page.tap('#cutSkip')
        assert page.evaluate("!run.cut && run.phase==='run'")
        page.evaluate("""()=>{
            // One separating pair must receive no additional impulse. A normal
            // impact transfers forward speed, a sideswipe preserves it.
            function contact(side,d,v,vx){
                beginRace(0,true);racePhase('run');speed=74;
                const b={d,side,v,vx,up:0,vy:0,kickX:0,kickY:0};
                carContact(run,b);return b;
            }
            const away=contact(2.95,0,74,8);
            check(!away.kickX && speed===74,'separating pair');
            const glancing=contact(2.9,0,74,-12);
            check(glancing.kickX>0 && run.laneSpeed<0 && speed===74 && run.twist,'normal force');
            const frontal=contact(0,5.25,44,0);
            check(speed<65 && frontal.v>55 && speed>0,'longitudinal exchange');
            beginRace(0,true);keys.KeyW=true;
            step(8.9);
            check(!run.raid && run.gap>48,'no remote interception');
            run.gap=16;speed=52;keys.KeyW=false;
            for(let i=0;i<40 && run.cut?.kind!=='raid';i++)advance(.025);
            directRace(.04);
            check(run.cut?.kind==='raid' && racers[3].visible && wakes.visible,'interceptor');
            useBoost();advance(.05);check(run.raid.retreat && run.boost>0,'nitro escape');
            approach(-6.3,0,88);advance(.23);directRace(.04);
            check(!craft.visible && wreckage.visible && parts.length>=8,'body breakup');
            check(flecks.count>0 && smoke.visible && wetUniforms.blast.value>0,'particles');
            check(parts.every(p=>p.piece.position.toArray().every(Number.isFinite)),'fragment positions');
            window.wallet=career.credits;
            window.snapshot=()=>[run.clock,run.d,run.side,run.up,run.gap,run.locks,speed,run.wrecks,...run.opponents.map(b=>b.d)];
        }""")
        page.tap('#skip')
        page.evaluate("""()=>{
            const skipped=snapshot();directRace(.04);
            check(run.phase==='run' && !run.wreck && !wreckage.visible && !wetUniforms.blast.value,'skip');
            approach(-6.3,0,88);
            for(let i=0;i<400 && run.wreck;i++)advance(tick);
            check(run.phase==='run' && snapshot().every((n,i)=>Math.abs(skipped[i]-n)<.00001),'skip parity');
            check(career.credits===wallet && run.wrecks===1 && !run.clean,'penalty');
            keys.KeyW=true;step(1.2);
            check(run.hall===1 && run.phase==='run' && speed>50,'drive after recovery');
            suspendFlight();
        }""")
        page.tap('#stunts')
        page.evaluate("""()=>{
            approach(0,0,72);check(!run.cut && run.entered,'cuts disabled');
            freeFlight();
            check(!eventScene.visible && !wetUniforms.hallWeight.value && !wetUniforms.blast.value,'cleanup');
        }""")
        page.reload(timeout=90000)
        assert page.evaluate('!stuntCamera')
        assert not errors, errors[:2]
        print('OK: 12 passages, impact vectors, live shots, interception, breakup, recovery and preferences')
        browser.close()


if __name__ == '__main__':
    main()
