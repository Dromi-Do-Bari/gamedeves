"""Race the production courses with the same fixed-step clock used on Android."""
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
            localStorage.vesper1=JSON.stringify({
                seed:731,pos:[100,80,0],goal:[100,80,-400],yaw:1,count:7,
                career:{credits:140,job:{loaded:true},deliveries:2,motor:0,brakes:1,vertical:0}
            });
            window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
        """)
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'))
        enter(page)
        page.evaluate("""()=>{
            check(!run && !eventScene.visible,'free flight by default');
            openGrid();check(paused && !$('championship').hidden,'routes');
            vesperBack();check(!paused && !run,'cancel');
        }""")
        page.tap('#races')
        page.tap('#routes button:first-child')
        page.tap('#raceNow')
        page.evaluate("""()=>{
            check(run.phase==='intro' && run.home.pos.x===100 && career.brakes===1,'migration');
            check(career.credits===140 && !('job' in career) && JSON.parse(localStorage.vesper1).career.job.loaded,'legacy save');
            const angles=new Set();
            for(const advanceBy of [.8,1.9,1.6,1.7]){
                step(advanceBy);directRace(.05);
                angles.add(camera.fov);
                check(camera.position.toArray().every(Number.isFinite) && craft.visible,'camera');
                check(courseMesh.count<courseMesh.instanceMatrix.count,'course capacity');
            }
            check(angles.size===4,'camera cuts');
            suspendFlight();const at=run.d;advance(.2);check(at===run.d && paused,'pause');
            resumeFlight();step(1.2);
            check(run.phase==='ready' && !speed && !pedals.size,'handoff');
            beginRace(0);
        }""")
        page.tap('#skip')
        assert page.evaluate("run.phase==='ready' && $('skip').hidden")
        cdp = page.context.new_cdp_session(page)

        def touch(event, *points):
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+event, touchPoints=[
                dict(x=x, y=y, id=i) for i, x, y in points]))

        def button(i, css):
            box = page.locator(css).bounding_box()
            return i, box['x']+box['width']/2, box['y']+box['height']/2

        gas = button(1, '#gas')
        touch('Start', gas)
        page.evaluate('step(1.8)')
        touch('Move', button(1, '#nitro'))
        page.wait_for_function("run.armed==='launch' && pedals.has('gas')", polling=16, timeout=5000)
        touch('End')
        page.evaluate("beginRace(0,true)")
        touch('Start', gas, (2, 160, 280))
        page.evaluate("step(2.4)")
        touch('Move', gas, (2, 192, 255))
        page.evaluate("step(.5)")
        assert page.evaluate("run.phase==='run' && run.side>0 && run.up>0 && speed>0")
        touch('Start', gas, (2, 192, 255), button(3, '#nitro'))
        assert page.evaluate("run.boost>0 && run.charge<40 && pedals.has('gas')")
        touch('End')
        touch('Start', button(4, '#backView'))
        assert page.evaluate('lookBack')
        touch('Cancel')
        assert page.evaluate('!lookBack && !pedals.size && wheel.hidden')
        page.evaluate("""()=>{
            check(driveAudio && enabled,'audio unlock');
            suspendFlight();$('sound').click();check(!enabled,'mute');resumeFlight();
            step(11);check(run.phase==='outro' && run.caught && run.paid===0,'capture');
            directRace(.04);check(racers[3].visible && racers[4].visible,'patrol');
        }""")
        page.tap('#skip')
        assert page.evaluate("run.phase==='result' && !$('result').hidden && career.credits===140")
        page.tap('#again')
        page.evaluate("""()=>{
            check(run.phase==='ready' && !run.locks && !lookBack && !keys.KeyW,'restart');
            keys.KeyW=true;step(1.3);useBoost();step(1.2);
            check(!run.boost && run.armed==='early','early launch');
            beginRace(0,true);
            keys.KeyW=true;step(1.8);useBoost();step(.7);
            check(run.boost>0 && run.charge>=56 && speed>43,'launch');
            run.boost=0;run.charge=100;useBoost();
            check(run.overdrive && run.boost>3 && run.charge===0,'overdrive');
            beginRace(0,true);keys.KeyW=true;step(2.5);
            const r=run;
            r.d=r.track.gates[0].d-1;r.side=-4.4;speed=70;
            advance(.05);check(r.next===1 && r.charge>84,'gate');
            r.d=r.track.gates[1].d-1;r.side=1;r.up=0;
            advance(.05);check(r.next===2 && speed<45 && !r.clean,'barrier');
        }""")
        results = page.evaluate("""()=>{
            const races=[];
            for(const track of courses){
                beginRace(track.index,true);
                keys.KeyW=true;
                const start=career.credits;
                for(let i=0;i<900 && run.phase!=='outro';i++){
                    if(run.phase==='run'){
                        const g=track.gates[run.next];
                        const desired=g?(g.hazard?-Math.sign(g.side)*4.3:g.side):0;
                        turn=clamp((desired-run.side-run.laneSpeed*.09)*.37,-1,1);
                        if(run.charge>=40 && speed>60)useBoost();
                    }
                    advance(.1);
                    if(!(i%5)){
                        directRace(.05);
                        check(courseMesh.count<=courseMesh.instanceMatrix.count,'markers');
                        check(safe(pos.x,pos.y,pos.z),'unsafe path '+run.d);
                    }
                }
                check(!run.caught && run.phase==='outro' && run.place===1 && run.bonus>0,'win '+track.name);
                check(run.record && run.paid>0 && career.credits===start+run.paid,'reward');
                races.push([track.name,Math.round(run.clock*100)/100,run.paid]);
                step(5);raceResult(false);
                check(run.phase==='result' && career.credits===start+run.paid,'one payout');
            }
            check(career.finishes===3 && career.wins===3,'career');
            return races;
        }""")
        print('Factory engine wins, times and credits', results)
        page.tap('#routeMenu')
        page.tap('#routes button:nth-child(2)')
        page.tap('#raceNow')
        assert page.evaluate("run.phase==='intro' && run.track.index===1 && !paused")
        page.tap('#skip')
        page.tap('#pause')
        page.tap('#leaveRace')
        assert page.evaluate("!run && !eventScene.visible && pos.x===100 && yaw===1 && !paused")
        page.tap('#dispatch')
        page.tap('#garage')
        before = page.evaluate('career.credits')
        page.tap('#panel button:first-child')
        assert page.evaluate('career.motor===1 && career.credits===' + str(before-120))
        page.tap('#close')
        page.evaluate("beginRace(1,true);keys.KeyW=true;step(6);save()")
        page.reload()
        enter(page)
        page.evaluate("""()=>{
            check(career.motor===1 && career.wins===3 && Object.keys(career.bests).length===3,'persist');
            check(!enabled && career.selected===1,'preferences');
            check(!run && !eventScene.visible && pos.x===100 && yaw===1,'restore');
            check(!surfaceUniforms.sirenTint.value.length(),'stale light');
        }""")
        assert not errors, errors[:2]
        print('OK: cinematics, controls, pursuit, gates, pay, garage, saves and free flight')
        browser.close()


if __name__ == '__main__':
    main()
