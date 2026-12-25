"""Regression drives through galleries, across rooftops and past city police."""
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
            window.step=n=>{for(let i=0;i<Math.round(n*10);i++)advance(.1)};
            window.check=(ok,what)=>{if(!ok)throw Error(what)};
        """)
        page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
        page.evaluate("""()=>{
            for(const cuts of [false,true])for(const fps of [12,20,30,60,120]){
                beginRace(0,true);
                stuntCamera=cuts;keys.KeyW=true;
                for(let i=0;i<6*fps;i++)advance(1/fps);
                const start=run.d;
                for(let i=0;i<3*fps;i++)advance(1/fps);
                check(Math.abs(run.d-start-3*74)<.01 && run.hall===1 && speed===74,'gallery speed '+fps);
            }
            for(const t of courses){
                beginRace(t.index,true);keys.KeyW=true;
                step(6.6);
                const start=run.d;
                step(.4);
                check(run.cut?.kind==='hall','gallery shot');
                step(.8);
                check(!run.cut && !run.entered && run.hall===1,'gallery exit');
                if(!t.index){
                    check(Math.abs(run.d-start-1.2*74)<.01 && speed===74,'real speed through gallery');
                    step(1);
                    check(Math.abs(run.d-start-2.2*74)<.01,'real speed after gallery');
                }
                step(10);
                check(run.phase==='run' && !run.locks && !run.raid && run.gap>40,'unearned capture '+t.index);
            }
            beginRace(0,true);keys.KeyW=true;step(3.5);turn=1;step(.8);
            check(run.open && yaw>0 && speed>69,'steer beyond edge');
            beginRace(0,true);keys.KeyW=true;step(4.5);
        }""")
        page.tap('#detour')
        page.evaluate("""()=>{
            check(run.open && !run.seek,'manual flight');
            lift=1;step(.6);lift=0;
        }""")
        page.tap('#detour')
        page.evaluate("""()=>{
            check(run.open && run.seek && run.up>12,'no teleport to track');
            lift=-1;step(.9);lift=0;
            check(!run.open && run.shortcut && run.d>200 && speed===74,'rejoin');
            step(2);directRace(.05);
            check(run.hall===1 && speed===74 && !run.caught,'drive after rejoining');
            // Projecting onto the endpoint from a different altitude must not finish the race.
            beginRace(0,true);racePhase('run');changeRoute();
            pos.copy(run.track.end);pos.y+=48;advance(tick);
            check(run.phase==='run','distant finish');
        }""")
        results = page.evaluate("""()=>{
            const times=[];
            for(const track of courses){
                const record=seed+'-'+track.index;
                career.bests[record]=37;
                beginRace(track.index,true);
                changeRoute();keys.KeyW=true;
                const end=track.end;
                // Control inputs only. Climb, turn towards the final avenue and descend.
                for(let n=0;n<400 && run.phase!=='outro';n++){
                    const altitude=Math.min(283,end.y+.42*Math.max(0,pos.z-end.z-17));
                    const angle=pos.y>252?clamp((end.x-pos.x)/160,-.5,.5):0;
                    turn=clamp((angle-yaw-motion.angular*.08)*3,-1,1);
                    lift=clamp((altitude-pos.y-motion.vertical*.12)*.1,-1,1);
                    step(.1);
                    if(n%20===0)directRace(.05);
                }
                check(run.phase==='outro' && !run.caught && run.place===1 && run.open,'manual finish');
                check(pos.distanceTo(end)<=finishRadius && !run.claimed.size,'optional gates');
                check(career.bests[record]===37 && career.bests[record+'-open']===run.clock,'records');
                times.push([track.name,run.clock.toFixed(2),Math.round(run.finalD)]);
                const paid=career.credits;
                step(5);raceResult(false);
                check(run.phase==='result' && paid===career.credits,'single payment');
            }
            return times;
        }""")
        print('Manual finishes, seconds and metres', results)
        page.evaluate("""()=>{
            freeFlight();
            const c=cityPatrol;
            const start=()=>{
                clearPatrol();c.clock=0;reset();keys.KeyW=true;step(3.9);
                check(c.target && c.target.model.visible && !c.lock,'visible speeding trigger');
            };
            // Fly close to the same cruiser at a legal speed.
            clearPatrol();c.clock=0;reset();pos.z=-140;speed=39;step(1);
            check(c.range<25 && !c.target,'legal pass');
            start();
            const clock=c.clock;suspendFlight();advance(.2);check(c.clock===clock,'pause');resumeFlight();keys.KeyW=true;
            step(17);check(!c.target && c.rest>0 && speed>50,'outrun');
            start();
            keys.KeyW=false;keys.KeyS=true;step(.7);keys.KeyS=false;step(2);
            check(c.lock>0 && c.target,'capture timer');
            step(3);check(!c.target && c.rest>0 && !speed && !c.lock,'stop and release');
            start();
            // Hide one block away with a solid building between the two cars.
            stopMotion();keys.KeyW=false;
            const unit=c.target;
            for(const x of [100,-100,0]){
                pos.set(x,83,-300);
                if(pos.distanceTo(unit.at)<155 && !lineOfSight(unit.at,pos))break;
            }
            check(safe(pos.x,pos.y,pos.z) && pos.distanceTo(unit.at)<155 && !lineOfSight(unit.at,pos),'cover');
            step(2.8);check(c.target && !c.lock,'blocked sight');
            step(.5);check(!c.target && c.rest>0,'lost sight');
            start();toggleRace();step(1);
            check(flight && !c.target && !patrolRoot.visible,'sprint isolation');
            beginRace(1,true);
            check(!flight && !c.target && !patrolRoot.visible,'race isolation');
        }""")
        assert not errors, errors[:2]
        print('OK: real-time gallery, pursuit, track exit, rejoin, optional gates and city encounters')
        browser.close()


if __name__ == '__main__':
    main()
