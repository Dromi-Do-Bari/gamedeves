const hud=$('hud'), g=hud.getContext('2d');
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const keys={}, pos=new T.Vector3();
let run=null;
let yaw=0,speed=0,turn=0,paused=true,cell='',time=0,prev=0;
let pitch=-.105,lookId,lookY;
window.addEventListener('pointerdown',e=>{
    if(run || paused || lesson.active || e.target.closest('button,#zone'))return;
    lookId=e.pointerId;lookY=e.clientY;
});
window.addEventListener('pointermove',e=>{
    if(e.pointerId===lookId){
        pitch=clamp(pitch+(lookY-e.clientY)*.005,-1.18,.88);
        lookY=e.clientY;
    }
});
window.addEventListener('pointerup',e=>{if(lookId===e.pointerId)lookId=null});
let reverseDelay=0,lookBack=false,lastHud=-1,width,height,stickId;
const career={chapter:0,relay:0,channel:0,prologue:0,episodePaid:0,relayPaid:0,passes:0,selected:0,wins:0,finishes:0,bests:{},medals:{},hp:100,credits:0,motor:0,brakes:0,vertical:0,body:1,escapes:0,longest:0,slides:0,bestSlide:0};
function reset(){
    pos.set(0,83,0);
    pitch=-.105;yaw=0;cell='';
    stopMotion();lastPose.copy(pos);lastYaw=yaw;
}
reset();
try{
    const data=JSON.parse(localStorage.vesper2 || localStorage.vesper1);
    if(data){
        seed=data.seed;pos.fromArray(data.pos);yaw=data.yaw;
        for(const k of Object.keys(career))if(Number.isFinite(data.career?.[k]))career[k]=data.career[k];
        for(const k of ['medals','bests']){
            const records=data.career?.[k];
            career[k]=records && typeof records==='object'?{...records}:{};
        }
        if(!Number.isInteger(career.selected) || career.selected<0 || career.selected>2)career.selected=0;
        career.hp=clamp(Math.round(career.hp),1,100);
        if(!bodies[career.body])career.body=1;
    }
}catch(e){}
if(!safe(pos.x,pos.y,pos.z))reset();
// Keep the old save's inactive fields intact for installs upgraded from 0.10.
function save(){
    if(lesson.active || opening.active)return;
    try{
        const data=JSON.parse(localStorage.vesper2||'{}');
        const origin=run?.home || radio.home;
        data.seed=seed;data.pos=(origin?.pos || pos).toArray();data.yaw=origin?.yaw ?? yaw;
        data.career={...data.career,...career,hp:radio.home?.hp ?? career.hp};
        localStorage.vesper2=JSON.stringify(data);
    }catch(e){}
}
function release(){
    if(!lesson.active || lesson.stage<1)cancelSlide();
    center();lookBack=false;lookId=null;reverseDelay=0;pedals.clear();
    for(const id of ['gas','brake','drift'])$(id).classList.remove('held');
    for(const k in keys)keys[k]=false;
}
window.suspendFlight=()=>{
    if(!$('championship').hidden && raceMusic.picking){muteDrive();return}
    if(!$('title').hidden){window.muteDrive?.();return}
    if(opening.active){opening.pause();return}
    $('homeBtn').disabled=!!cityPatrol.target;
    closePhoto();leaveObservation();
    radio.suspend();
    $('championship').hidden=true;
    $('raceMenu').disabled=lesson.active || !!cityPatrol.target;
    resetPacing();
    $('desk').disabled=$('street').disabled=$('view').disabled=lesson.active;
    save();release();paused=true;
    document.body.classList.add('paused');
    document.body.classList.remove('in-panel');
    $('terminal').hidden=true;
    $('menu').hidden=false;
    $('notice').hidden=true;
    $('training').disabled=$('challenge').disabled=$('next').disabled=!!cityPatrol.target || lesson.active;
    $('status').textContent='Город '+seed+'   /   '+career.credits+' кр.   /   Отрывов '+career.escapes+
        (meter.fps?'   /   '+meter.fps+' FPS   /   P95 '+meter.p95+' мс   /   '+colorFrame.viewport.z+' × '+colorFrame.viewport.w:'');
    const report=$('chaseStats');
    report.hidden=pursuitMeter.seconds<1;
    if(!report.hidden)report.textContent=pursuitStats();
    muteDrive();
};
$('pause').onclick=suspendFlight;
function resumeFlight(){
    leaveObservation();
    document.body.classList.remove('in-panel');
    remainder=0;lastPose.copy(pos);lastYaw=yaw;
    document.body.classList.remove('paused');
    paused=false;prev=performance.now();
    if(run)raceMusic.resume();
    clockDebt=0;resetPacing();
    meter.bins.fill(0);meter.frames=meter.seconds=0;
    $('menu').hidden=$('terminal').hidden=true;
    lastHud=-1;
}
$('resume').onclick=resumeFlight;
$('next').onclick=()=>{
    if(cityPatrol.target || !confirm('Создать другой город? Позиция сбросится. Кредиты и улучшения останутся.'))return;
    clearPatrol();seed=Math.floor(Math.random()*999999);reset();followSnap=true;save();$('resume').click();
};
window.onblur=()=>{
    if(!$('coldOpen').hidden){opening.pause();return}
    if($('title').hidden)release();
    window.muteDrive?.();
};
// Android Back exits only when a second press is made on the pause menu.
window.vesperBack=()=>{
    if($('restartDialog').open){$('restartDialog').close();return true}
    if(!$('title').hidden)return false;
    if(opening.active){opening.finish();return true}
    if(!$('transmission').hidden){radio.dismiss();return true}
    if(!$('championship').hidden){closeGrid();return true}
    if(!paused && cinemaActive()){skipScene();return true}
    if(!paused && run?.phase==='result'){freeFlight();return true}
    if(photo.active){closePhoto();return true}
    if(lesson.active && !paused){endLesson(true);return true}
    if(!terminal.hidden || observing)resumeFlight();
    else if(paused)return false;
    else suspendFlight();
    return true;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendFlight()});
window.onkeydown=e=>{
    if($('restartDialog').open)return;
    if(!$("title").hidden){
        if(e.code==="Enter" && !e.repeat && !$("launchpad").hidden && e.target===document.body)$("startStory").click();
        return;
    }
    if(opening.active){
        if(['Escape','Enter','Space'].includes(e.code)){
            e.preventDefault();
            if(!e.repeat){
                if(e.target===$('filmCC') && e.code!=='Escape')$('filmCC').click();
                else if(e.code==='Enter' && e.target===$('pauseOpening') && !opening.held)opening.pause();
                else if(opening.held && e.code!=='Escape')opening.resume();
                else opening.finish();
            }
        }
        return;
    }
    if(e.code==="KeyV" && !e.repeat && !paused){invertCordon();return}
    if(e.code==='Escape' && !e.repeat){
        if(!window.vesperBack())resumeFlight();
        return;
    }
    if(photo.active || !$('championship').hidden || !$('transmission').hidden)return;
    if(!e.repeat && e.code==='KeyX'){launchEcho();return}
    if(!e.repeat && e.code==='KeyF' && !paused){radio.begin();return}
    if(radio.home && ['KeyJ','KeyR'].includes(e.code))return;
    if(!paused && !run && !e.repeat && e.code==='KeyR'){openGrid();return}
    if(run && e.code==='KeyJ')return;
    if(run && !paused && (e.code==='Space' || e.code==='Enter')){
        e.preventDefault();
        if(!e.repeat){
            if(cinemaActive())skipScene();
            else if(run.phase==='result')beginRace(career.selected,true);
            else useBoost();
        }
        return;
    }
    if(lesson.active && ['KeyJ','KeyC','KeyB'].includes(e.code))return;
    if(e.code==='KeyJ' && !e.repeat && !observing){terminal.hidden?openTerminal():resumeFlight();return}
    if(e.code==='KeyC' && !e.repeat && (!paused || observing))observing?nextAngle():setView(!chase);
    if(paused)return;
    if(e.code==='Space')e.preventDefault();
    if(['KeyW','KeyS','Space'].includes(e.code))$('hint').hidden=true;
    keys[e.code]=true;
    if(e.code==='KeyB')lookBack=true;
};
window.onkeyup=e=>{keys[e.code]=false;if(e.code==='KeyB')lookBack=false};
const zone=$('zone'),wheel=$('wheel');
let originX,originY,lift=0,steerDirty=false;
function axis(delta){
    const range=clamp(height*.14,38,86);
    return Math.sign(delta)*clamp((Math.abs(delta)-7)/(range-7),0,1);
}
function drag(e){
    if(e.pointerId!==stickId)return;
    turn=axis(e.clientX-originX);
    lift=axis(originY-e.clientY);
    steerDirty=true;
}
// A phone may deliver multiple touches between two frames. Apply the last
// visual position once, without delaying the continuous control inputs.
function paintSteering(){
    steerDirty=false;
    $('rim').setAttribute('transform','rotate('+turn*68+' 80 80)');
    $('knob').setAttribute('cy',80-lift*46);
}
zone.onpointermove=drag;
zone.onpointerdown=e=>{
    if(paused || stickId!=null)return;
    stickId=e.pointerId;
    zone.setPointerCapture(stickId);
    originX=e.clientX;originY=e.clientY;
    $('hint').hidden=true;
    wheel.hidden=false;
    wheel.style.left=originX+'px';
    wheel.style.top=originY+'px';
    drag(e);
};
function center(){
    turn=lift=0;stickId=null;wheel.hidden=true;
}
zone.onlostpointercapture=e=>{if(e.pointerId===stickId)center()};
// The right thumb can slide from throttle to drift and back without
// releasing capture. Independent pointers still work for separate pedals.
const pedals=new Map();
let pedalBounds=null;
function pedalTarget(name){
    // The destination is always the unpressed pedal. Read its hit area once
    // per thumb transition instead of forcing layout on every pointermove.
    return pedalBounds ??= $(name).getBoundingClientRect();
}
function pedalFor(id){
    for(const [name,pointer] of pedals)if(id===pointer)return name;
}
function releasePedal(id){
    const name=pedalFor(id);
    if(!name)return;
    pedalBounds=null;pedals.delete(name);$(name).classList.remove('held');
    if(name==='brake')reverseDelay=0;
    if(run)run.thumbNitro=false;
}
function pressPedal(name,id){
    pedalBounds=null;pedals.set(name,id);$(name).classList.add('held');
}
for(const name of ['gas','brake','drift']){
    const button=$(name);
    button.onpointerdown=e=>{
        if(paused || pedals.has(name))return;
        $('hint').hidden=true;
        pressPedal(name,e.pointerId);
        button.setPointerCapture(e.pointerId);
    };
    button.onpointermove=e=>{
        const current=pedalFor(e.pointerId);
        if(!current || current==='brake' || paused || (run && $('nitro').hidden))return;
        const next=current==='gas'?(run?'nitro':'drift'):'gas';
        const r=pedalTarget(next);
        if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom || pedals.has(next)){
            if(run)run.thumbNitro=false;
            return;
        }
        if(run){
            if(!run.thumbNitro){run.thumbNitro=true;useBoost()}
            return;
        }
        releasePedal(e.pointerId);pressPedal(next,e.pointerId);
    };
    button.onpointercancel=e=>{if(pedalFor(e.pointerId)==='drift')cancelSlide()};
    button.onlostpointercapture=e=>releasePedal(e.pointerId);
}
function resize(){
    pedalBounds=null;
    width=innerWidth;height=innerHeight;
    hud.width=width;hud.height=height;
    shade=g.createLinearGradient(0,0,0,height);
    shade.addColorStop(0,'#03071ad9');shade.addColorStop(.24,'#05071a00');
    shade.addColorStop(.68,'#03071a00');shade.addColorStop(1,'#03071ade');
    sizeTargets();
    if(photo.active)photo.dirty=true;
    camera.aspect=width/height;camera.updateProjectionMatrix();
}
// Additive light halos on rooftop beacons.
const glowCanvas=document.createElement('canvas');
glowCanvas.width=glowCanvas.height=64;
const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
gradient.addColorStop(0,'#ffffffff');gradient.addColorStop(.15,'#ff254ba0');gradient.addColorStop(1,'#ff004400');
ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
const points=new T.BufferGeometry();
const halos=new T.Points(points,new T.PointsMaterial({size:7,opacity:.81,map:new T.CanvasTexture(glowCanvas),
    blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
halos.frustumCulled=false;scene.add(halos);
const beacons=new T.BufferAttribute(new Float32Array(225*3),3);
points.setAttribute('position',beacons);
function updateLights(){
    beacons.array.set(streetLights);beacons.needsUpdate=true;
    points.setDrawRange(0,streetLights.length/3);
}
let lastPositionSave=-10,lastDisplay=-100;
let saveQueued=false;
function flushPosition(){
    saveQueued=false;
    if(!paused)save();
}
function queuePositionSave(){
    if(saveQueued || lesson.active)return;
    saveQueued=true;
    if(window.requestIdleCallback)requestIdleCallback(flushPosition,{timeout:850});
    else setTimeout(flushPosition,0);
}
let streamX=0,streamZ=0;
function updateDistrict(){
    // Roads follow grid boundaries. A tiny bank either side of the centre
    // line must not repeatedly rebuild the neighbourhood or its shadows.
    if(cell && Math.abs(pos.x-streamX*100-50)<54 && Math.abs(pos.z-streamZ*100-50)<54)return;
    const cx=Math.floor(pos.x/100),cz=Math.floor(pos.z/100);
    if(cell!==cx+','+cz){
        streamX=cx;streamZ=cz;
        cell=cx+','+cz;generate(cx,cz);updateLights();
        $('district').textContent=names[region(cx,cz)].toUpperCase();
        if(time-lastPositionSave>1){queuePositionSave();lastPositionSave=time}
    }
}
function move(dt){
    if(run){pilotRace(dt);if(dt)recordTrails(dt)}
    else if(dt && lesson.active)practice(dt);
    else if(dt){
        pilot(dt);
        moveEcho(dt);
        if(!radio.flyingLesson())cityWatch(dt);
        if(!paused){serviceHull();radio.step()}
        recordTrails(dt);
    }
    updateDistrict();
}
const hudDelta=new T.Vector3();
let shade;
function display(){
    const w=width,h=height;
    g.clearRect(0,0,w,h);
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    g.textAlign='center';g.font='bold 14px monospace';
    if(run){displayRace(w,h);return}
    if(lesson.active){drawLesson(w,h);cockpit(w,h);return}
    // Heading-up radar of the surrounding city blocks.
    const r=Math.min(46,h*.105);
    g.save();g.translate(w-r-22,h*.22+r*.6);
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle='#071328bb';g.fill();
    g.strokeStyle='#85ffff99';g.stroke();g.clip();
    g.save();g.rotate(-yaw);g.scale(r/245,r/245);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const b=cityTile(i+Math.floor(pos.x/100),j+Math.floor(pos.z/100)).b;
        if(!b.water){
            g.fillStyle=b.h>pos.y?'#ec709b':'#397394';
            g.fillRect(b.x-pos.x-b.w/2,b.z-pos.z-b.d/2,b.w,b.d);
        }
    }
    g.restore();
    g.fillStyle='white';g.fillText('▲',0,5);g.restore();
    cityRadar(w,h,w-r-22,h*.22+r*.6,r);
    cockpit(w,h);echoMeter(w,h);radio.hud(w,h);
}
// RAF intervals capture missed presentations, including short stutters
// hidden by the mean. Use an integer millisecond histogram without sorting.
const meter={frames:0,seconds:0,fps:0,p95:0,bins:new Uint16Array(251)};
// Keep the most recent pursuit separate from the rolling one-second FPS.
// Record raw RAF intervals before the simulation clock is smoothed or capped.
const pursuitMeter={active:false,seconds:0,frames:0,late:0,bins:new Uint32Array(1001)};
function measurePursuit(delta,active){
    const sample=pursuitMeter;
    if(!active){sample.active=false;return}
    if(!sample.active){
        sample.frames=sample.late=sample.seconds=0;
        sample.bins.fill(0);sample.active=true;
    }
    sample.frames++;sample.seconds+=delta;
    if(delta>.025)sample.late++;
    sample.bins[Math.min(1000,Math.round(delta*1000))]++;
}
function percentile95(sample){
    let remaining=Math.ceil(sample.frames*.95);
    for(let i=0;i<sample.bins.length;i++){
        remaining-=sample.bins[i];
        if(remaining<=0)return i;
    }
}
function pursuitStats(){
    const sample=pursuitMeter;
    const p95=percentile95(sample);
    return 'Погоня · '+Math.round(sample.seconds)+' с　'+Math.round(sample.frames/sample.seconds)+
        ' FPS　P95 '+p95+(p95===1000?'+':'')+' мс　Дольше 25 мс · '+sample.late+' из '+sample.frames;
}
function measureFrame(delta){
    meter.bins[Math.min(250,Math.round(delta*1000))]++;
    meter.frames++;meter.seconds+=delta;
    if(meter.seconds<1)return;
    meter.fps=Math.round(meter.frames/meter.seconds);
    meter.p95=percentile95(meter);
    meter.bins.fill(0);meter.frames=meter.seconds=0;
}
// Retire a short vsync scheduling error over several presentations. A real
// hitch is capped at ten simulation steps, with no long catch-up queue.
let clockDebt=0;
function flightInterval(dt){
    if(dt<=0)return 0;
    if(dt>=.04){
        const elapsed=Math.min(dt+clockDebt,10*tick);
        clockDebt=0;
        return elapsed;
    }
    const error=clamp((dt-frameBudget+clockDebt)*.68,-.008,.008);
    const step=dt+clockDebt-error;
    clockDebt=error;
    return step;
}
function frame(ms,scheduled=0){
    const delta=prev?Math.max(0,(ms-prev)/1000):tick;
    prev=ms;
    if(opening.active){
        if(!opening.held)opening.frame(delta);
    }else if(photo.active){
        if(photo.dirty)framePhoto();
    }else if(observing){
        observeStreet(delta);
    }else if(!paused){
        if(delta>0){
            measureFrame(delta);
            measurePursuit(delta,!!cityPatrol.target && !lesson.active);
        }
        // Preserve actual presentation intervals for telemetry. A 90 Hz
        // display alternates 22/11 ms while delivering exactly 60 frames.
        const interval=scheduled || delta;
        adaptQuality(interval);
        const dt=flightInterval(interval);
        advance(lesson.active && lesson.stage===3?dt*.55:dt);
        if(!paused){
            if(steerDirty)paintSteering();
            if(run)directRace(dt);else followCamera(dt);
            if(lesson.active || run)patrolRoot.visible=false;
            else showPatrol();
            paintEcho();radio.present();drawEffects();
            if(time>=noticeUntil)$('notice').hidden=true;
            if(run?.phase!=='result')mixDrive();
            vehicles();
            renderCity(dt);
            if(run || lesson.active || ms-lastDisplay>=32 || lastHud<0){
                display();lastDisplay=ms;
            }
            warmBorder();
        }
    }
}
// Allow two complete submissions in flight. If the driver still owns both,
// leave the last frame (including its HUD) on screen. Never wait for the GPU
// on the UI thread, and include skipped refreshes in the next time sample.
const fences=[null,null];
let fenceIndex=0,deadline=0,lastCallback=0,fastCallbacks=0,scheduledInterval=0,lastSlot=0;
function resetPacing(){
    lastCallback=fastCallbacks=scheduledInterval=lastSlot=deadline=0;
    for(let i=0;i<2;i++){
        if(fences[i])flightGL.deleteSync(fences[i]);
        fences[i]=null;
    }
}
function canPresent(ms,gl){
    const period=ms-lastCallback;
    lastCallback=ms;
    fastCallbacks=period>0 && period<14.8?Math.min(4,fastCallbacks+1):0;
    if(ms+.85<deadline)return false;
    const oldest=fences[fenceIndex];
    if(oldest){
        if(gl.clientWaitSync(oldest,0,0)===gl.TIMEOUT_EXPIRED)return false;
        gl.deleteSync(oldest);fences[fenceIndex]=null;
    }
    const interval=1000*frameBudget;
    // Use the display-independent deadline only while callbacks arrive
    // faster than 60 Hz. A missed slot or busy GPU retains real elapsed time.
    const onTime=deadline && ms-deadline<interval*.75;
    const slot=fastCallbacks>=2 && onTime?deadline:ms;
    scheduledInterval=lastSlot?Math.max(0,slot-lastSlot)/1000:0;
    lastSlot=slot;
    deadline=(onTime?deadline:ms)+interval;
    return true;
}
function presentFlight(ms){
    requestAnimationFrame(presentFlight);
    if(document.hidden)return;
    // Both prologues run independently of the 3D renderer and GPU fences.
    if(opening.active){
        if(!opening.held && ms-prev>=1000/30-1)frame(ms);
        return;
    }
    if(paused && !observing && !(photo.active && photo.dirty))return;
    if(!paused && run?.phase==='result' && lastHud>=0)return;
    if(!canPresent(ms,flightGL))return;
    frame(ms,scheduledInterval);
    fences[fenceIndex]=flightGL.fenceSync(flightGL.SYNC_GPU_COMMANDS_COMPLETE,0);
    fenceIndex^=1;
}
window.addEventListener('DOMContentLoaded',()=>{
    lastPose.copy(pos);lastYaw=yaw;
    fitBody();initLesson();radio.init();
    move(0);
    forecast(0,true);
    // Mobile WebViews can resize between the deferred input and render scripts.
    window.onresize=resize;
    resize();
    prepareFlight();
    progressBoot('Проверяем двигатель');flightReady=true;finishBoot();
    requestAnimationFrame(presentFlight);
});
