const tracks=[
    {name:'Красная линия',district:'ПРИЗМА',difficulty:'Старт',
        points:[
        [0,83,0],[0,71,-600],[500,92,-600],[500,66,-1100],[100,79,-1100],[100,112,-1700]]},
    {name:'Мёртвая зона',district:'ВЕРФИ',difficulty:'Сложно',
        points:[
        [0,63,0],[0,62,-400],[-400,101,-400],[-400,74,-800],[200,63,-800],[200,82,-1200],[-200,129,-1200],[-200,74,-1900]]},
    {name:'Нулевой час',district:'ЗЕНИТ',difficulty:'Эксперт',
        points:[
        [0,101,0],[0,74,-500],[300,65,-500],[300,105,-900],[-200,143,-900],[-200,86,-600],[-600,63,-600],[-600,73,-1300],[0,122,-1300],[0,87,-1900]]}
];
// Round corners with a quadratic Bézier inside the intersection. Resample
// by distance so travel speed, race positions and trail length agree in bends.
function raceCourse(track,index){
    const path=[],corners=[],points=track.points.map(p=>new T.Vector3(...p));
    const at0=points[0],last=points[points.length-1];
    let cursor=at0.clone(),length=0;
    function append(p){
        const prev=path[path.length-1];
        if(prev)length+=prev.p.distanceTo(p);
        path.push({p,d:length});
    }
    function straight(end){
        const n=Math.ceil(cursor.distanceTo(end)/2);
        for(let i=1;i<=n;i++)append(cursor.clone().lerp(end,i/n));
        cursor=end;
    }
    append(cursor);
    for(let i=1;i<points.length-1;i++){
        const point=points[i],incoming=point.clone().sub(points[i-1]).normalize();
        const outgoing=points[i+1].clone().sub(point).normalize();
        const a=point.clone().addScaledVector(incoming,-22),b=point.clone().addScaledVector(outgoing,22);
        straight(a);
        const start=length;
        for(let k=1;k<=32;k++){
            const t=k/32;
            append(a.clone().lerp(point,t).lerp(point.clone().lerp(b,t),t));
        }
        corners.push({d:(start+length)/2,sign:incoming.x*outgoing.z-incoming.z*outgoing.x>0?1:-1});
        cursor=b;
    }
    straight(last);
    let angle=0;
    for(let i=0;i<path.length;i++){
        const dir=path[Math.min(path.length-1,i+1)].p.clone().sub(path[Math.max(0,i-1)].p).normalize();
        const delta=Math.atan2(dir.x,-dir.z)-angle;
        angle+=Math.atan2(Math.sin(delta),Math.cos(delta));
        path[i].yaw=angle;path[i].slope=Math.asin(dir.y);
    }
    function sample(d,side,up,out){
        let lo=0,hi=path.length-1;
        while(hi-lo>1){
            const m=(lo+hi)>>1;
            if(path[m].d<d)lo=m;else hi=m;
        }
        const a=path[lo],b=path[hi],t=(d-a.d)/(b.d-a.d);
        out.lerpVectors(a.p,b.p,t);
        out.heading=a.yaw+(b.yaw-a.yaw)*t;
        out.slope=a.slope+(b.slope-a.slope)*t;
        out.x+=Math.cos(out.heading)*side;
        out.z+=Math.sin(out.heading)*side;out.y+=up;
        return out;
    }
    const gates=[];
    for(let i=0,d=194;d<length-112;d+=index===0?215:179){
        if(corners.some(c=>Math.abs(c.d-d)<80))continue;
        const hazard=i%3===1 || (index===2 && i%4===3);
        gates.push({d,side:hazard?(i%2?1:-1)*1.5:(i%4<2?-1:1)*4.4,hazard});
        i++;
    }
    return {...track,index,length,corners,gates,sample};
}
const courses=tracks.map(raceCourse);
const placeNames=['Победа','Второе место','Третье место','Четвёртое место'];
function raceTime(seconds){
    if(!seconds)return '0:00.00';
    const centis=Math.round(seconds*100);
    return Math.floor(centis/6000)+':'+(centis%6000/100).toFixed(2).padStart(5,'0');
}
const cinemaActive=()=>run && (run.phase==='intro' || run.phase==='outro');
function racePhase(phase){
    pedalBounds=null;run.thumbNitro=false;
    run.phase=phase;run.shot=0;lastHud=-1;
    $('notice').hidden=true;
    document.body.dataset.phase=phase;
    if(phase==='ready'||phase==='intro'||phase==='result'||phase==='outro')release();
    if(phase==='ready')speed=0;
    $('skip').hidden=!cinemaActive();
    $('result').hidden=phase!=='result';
    $('nitro').hidden=phase!=='run' && phase!=='countdown';
    $('hint').hidden=true;
    if(phase==='result'){showResult();muteDrive()}
}
function resetGrid(){
    stopMotion();cell='';followSnap=true;release();
    for(const segment of ribbons)segment.t=-10;
    sparkTime=-2;
    $('notice').hidden=true;
}
function beginRace(index=career.selected,fast=false){
    if(lesson.active || cityPatrol.target || radio.home || !courses[index])return;
    const investigation=radio.startRace(index);
    $('championship').hidden=true;
    const home=run?run.home:{pos:pos.clone(),yaw,pitch};
    const track=courses[index];
    career.selected=index;
    clearPatrol();resetGrid();
    eventScene.add(strobes);
    run={track,home,clock:0,d:0,side:0,up:0,place:4,charge:career.channel===2?72:56,boost:0,investigation,scan:0,passes:0,
        next:0,locks:0,gap:33,hit:0,draft:false,bonus:0,clean:true,alert:0,active:false,
        opponents:[-5.3,1.3,5.5].map((side,i)=>({side,d:[6,14,24][i],v:0,up:0})),
        laneSpeed:0,upSpeed:0};
    racePhase(fast?'ready':'intro');
    if(!fast)run.d=-88;
    updateGrid();
    selectTrack();updateDistrict();save();
    $('brakeLabel').textContent='ВИРАЖ';
    document.body.classList.add('racing');
    $('notice').hidden=$('result').hidden=true;
    resumeFlight();
}
function freeFlight(){
    if(!run)return;
    const h=run.home;
    pos.copy(h.pos);({yaw,pitch}=h);
    raceMusic.pause();run=null;radio.leaveRace();resetGrid();lastHud=-1;
    patrolRoot.add(strobes);
    eventScene.visible=false;patrolLight(null);
    document.body.classList.remove('racing');delete document.body.dataset.phase;
    for(const id of ['result','skip','nitro','championship'])$(id).hidden=true;
    $('hint').hidden=false;
    $('brakeLabel').textContent='ЗАДНИЙ ХОД';
    updateDistrict();resumeFlight();save();
}
function skipScene(){
    if(!run || paused)return;
    if(run.phase==='intro'){racePhase('ready');run.d=0;updateGrid()}
    else if(run.phase==='outro')racePhase('result');
}
function updateGrid(){
    const r=run;
    r.track.sample(r.d,r.side,r.up,pos);
    yaw=pos.heading;pitch=-.11;
    for(const [i,other] of r.opponents.entries())other.d=r.d+[6,14,24][i];
    lastPose.copy(pos);lastYaw=yaw;
}
function useBoost(){
    if(!run || paused)return;
    if(run.phase==='countdown' && !run.armed){
        run.armed=run.shot>=1.65?'launch':'early';
        soundFX(run.armed==='launch'?'gate':'miss');
        return;
    }
    if(run.phase!=='run' || run.boost>0)return;
    if(run.charge<40){notify('Нужно 40% нитро');return}
    const redHot=run.charge>=100;
    run.charge-=redHot?100:40;
    run.boost=redHot?3.6:1.86;run.overdrive=redHot;
    if(redHot)notify('РАЗРЯД  ×  100%');
    run.locks=Math.max(0,run.locks-.44);
    soundFX('boost');
}
function raceResult(caught){
    const r=run;
    if(r.phase!=='run')return;
    r.caught=caught;r.finalSpeed=speed;
    if(!caught)r.d=r.track.length;
    r.finalD=r.d;r.paid=0;r.record=false;
    const k=seed+'-'+r.track.index;
    if(!caught){
        career.finishes++;
        if(r.place===1)career.wins++;
        r.paid=[220,155,105,75][r.place-1]+r.track.index*35+r.bonus+(r.clean?50:0);
        career.credits+=r.paid;
        career.medals[k]=Math.min(career.medals[k]||4,r.place);
        if(!career.bests[k] || career.bests[k]>r.clock){career.bests[k]=r.clock;r.record=true}
    }
    r.best=career.bests[k];r.boost=0;
    radio.finishRace(r);racePhase('outro');save();soundFX(caught?'caught':'finish');
}
function nextCorner(track,d){return track.corners.find(c=>c.d>d-22)}
function cornerLimit(d){return d<38?47:d<85?58:88}
function impact(r,amount,loss){
    if(r.hit>.4)return;
    impactSparks(pos,speed*.62);
    r.clean=false;r.hit=1;speed*=loss;r.boost=0;
    if(r.active)r.locks=Math.min(1,r.locks+amount);
    soundFX('hit');
}
function pilotRace(dt){
    const r=run;
    if(!dt || r.phase==='result')return;
    r.shot+=dt;
    motion.burst=r.phase==='run'?r.boost:0;
    const gas=pedals.has('gas')||keys.KeyW;
    if(r.phase==='intro'){
        const t=Math.min(1,r.shot/7);
        r.d=-88*(1-t)*(1-t);speed=25*(1-t);
        if(t===1)racePhase('ready');
        updateGrid();return;
    }
    if(r.phase==='outro'){
        const travel=r.caught?Math.min(r.finalSpeed,15):r.finalSpeed;
        r.d=r.finalD+travel*(1-Math.exp(-r.shot*1.35))/1.35;
        speed=travel*Math.exp(-r.shot*1.35);
        r.track.sample(r.d,r.side,r.up,pos);yaw=pos.heading;
        for(const bot of r.opponents)bot.d+=bot.v*dt*.47;
        motion.bank=damp(motion.bank,0,4,dt);
        motion.nose=damp(motion.nose,0,4,dt);
        r.laneSpeed=damp(r.laneSpeed,0,4,dt);
        r.gap=damp(r.gap,r.caught?1:70,1.7,dt);
        if(r.shot>4.6)racePhase('result');
        return;
    }
    if(r.phase==='ready'){
        if(gas)racePhase('countdown');
        return;
    }
    if(r.phase==='countdown'){
        if(r.shot>=2.1){
            racePhase('run');soundFX('go');
            if(r.armed==='launch'){
                speed=43;r.boost=1.28;notify('ИДЕАЛЬНЫЙ СТАРТ');
            }
        }
        return;
    }
    const steer=clamp(turn+!!keys.KeyD-!!keys.KeyA,-1,1);
    const climb=clamp(lift+!!keys.KeyE-!!keys.KeyQ,-1,1);
    const brake=pedals.has('brake')||keys.KeyS;
    r.clock+=dt;r.hit=Math.max(0,r.hit-dt*1.72);r.boost=Math.max(0,r.boost-dt);
    r.alert=Math.max(0,r.alert-dt);
    const limit=74+career.motor*2+(r.boost>0?(r.overdrive?62:34):0);
    const before=speed;
    if(brake)speed=Math.max(0,speed-(92+career.brakes*15)*dt);
    else if(gas || r.boost>0)speed=speed>limit?Math.max(limit,speed-23*dt):Math.min(limit,speed+dt*(r.boost>0?58:37));
    else speed=Math.max(0,speed-dt*(11+.002*speed*speed));
    const corner=nextCorner(r.track,r.d),remaining=corner?corner.d-r.d:Infinity;
    const bend=corner?corner.sign*Math.max(0,1-Math.abs(remaining)/41):0;
    const slip=Math.max(0,speed-43)*.45;
    r.laneSpeed=damp(r.laneSpeed,steer*15-bend*slip,8,dt);
    r.upSpeed=damp(r.upSpeed,climb*(10+2*career.vertical),9,dt);
    r.side+=dt*r.laneSpeed;r.up=clamp(r.up+dt*r.upSpeed,-4.45,4.45);
    if(Math.abs(r.side)>7.1){
        if(Math.abs(r.laneSpeed)>5)impact(r,.1,.79);
        r.side=Math.sign(r.side)*6.95;r.laneSpeed*=-.28;
    }
    motion.bank=damp(motion.bank,-steer*.36-bend*.52,8,dt);
    motion.nose=damp(motion.nose,r.upSpeed*.011-clamp((speed-before)/dt*.0014,-.115,.115),8,dt);
    motion.thrust=damp(motion.thrust,r.boost>0?1.55:gas?.88:.04,12,dt);
    motion.hit=r.hit;
    r.d+=speed*dt;
    r.track.sample(r.d,r.side,r.up,pos);yaw=pos.heading;
    const gate=r.track.gates[r.next];
    if(gate && r.d>=gate.d){
        r.next++;
        if(gate.hazard){
            if(Math.abs(r.side-gate.side)<3.35 && r.up<2.8){
                impact(r,.16,.51);notify('Удар о заслон');
            }else{r.bonus+=10;r.charge+=12;notify('Чистый проход  +12%')}
        }else if(Math.abs(r.side-gate.side)<2.8 && Math.abs(r.up)<3.8){
            if(r.investigation)r.scan=Math.min(1,r.scan+.5);
            r.charge+=30;r.bonus+=10;notify('Нитро  +30%');soundFX('gate');
        }
    }
    r.place=1;r.draft=r.canPass=false;
    for(let i=0;i<3;i++){
        const bot=r.opponents[i];
        const c=nextCorner(r.track,bot.d);
        const desired=Math.min(68+5.25*i+3.3*r.track.index+2.4*Math.sin(r.clock*.91+i*3),
            c?cornerLimit(c.d-bot.d)+i*3.4:95);
        bot.v+=clamp(desired-bot.v,-69*dt,(29+i*2.7)*dt);
        bot.d+=bot.v*dt;
        bot.side=damp(bot.side,[-5,0,5][i]+Math.sin(.97*r.clock+i)*1.08,3,dt);
        // The middle pilot vaults low barriers. The flankers stay in their lanes.
        const wall=i===1 && r.track.gates.find(g=>g.hazard && g.d>bot.d-15);
        const rise=wall?clamp((92-wall.d+bot.d)/66,0,1):0;
        bot.up=damp(bot.up,3.8*rise,5,dt);
        const lead=bot.d-r.d;
        if(lead>0)r.place++;
        if(lead>6 && lead<32 && Math.abs(bot.side-r.side)<2.4 && Math.abs(r.up-bot.up)<2.3){
            r.draft=true;
            bot.tow=(bot.tow||0)+dt;
            if(bot.tow>=.35 && !bot.passed){bot.passBy=r.clock+1.85;r.canPass=true}
        }else bot.tow=0;
        // A clean pass out of a slipstream can pay once per rival.
        if(lead<-5.4 && !bot.passed && bot.passBy>=r.clock && !r.hit){
            bot.passed=true;r.passes++;r.bonus+=15;r.charge+=18;
            notify('Обгон　+18% нитро　+15 кр.');soundFX('gate');
        }
        if(Math.abs(lead)<5.4 && Math.abs(bot.side-r.side)<2.78 && Math.abs(r.up-bot.up)<1.56){
            bot.passBy=0;
            r.laneSpeed=(r.side>=bot.side?1:-1)*9;
            if(!r.hit){r.hit=.45;speed*=.92;soundFX('hit')}
        }
    }
    if(r.investigation && r.draft)r.scan=Math.min(1,r.scan+dt/1.2);
    r.charge=clamp(r.charge+dt*((r.draft?12:0)+(speed>34?1.9:0)),0,100);
    if(r.clock>=5.2){
        if(!r.active){r.active=true;r.alert=2;soundFX('alert')}
        const policeSpeed=71+r.track.index*2+Math.min(5,r.clock*.1)-Math.abs(bend)*19;
        // Patrol closes from the side at first contact, then has to match our pace.
        const intercept=15*clamp(7.2-r.clock,0,1);
        r.gap=clamp(r.gap+dt*(speed-policeSpeed-intercept),4,88);
        r.locks=clamp(r.locks+dt*(r.gap<16?.32:r.gap<34?-.065:-.17),0,1);
    }
    if(r.locks>=1)raceResult(true);
    else if(r.d>=r.track.length)raceResult(false);
}
