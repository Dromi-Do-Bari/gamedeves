// The old save remains intact for 0.7. Only the free-flight pose, wallet and
// upgrades carry over to the championship. An event never owns the saved pose.
const career={credits:0,motor:0,brakes:0,vertical:0,wins:0,finishes:0,bests:{},medals:{},selected:0};
const prices=[120,240,400];
const equipment=[
    {key:'motor',name:'Двигатель',stat:n=>(74+2*n)*3.6,unit:'км/ч'},
    {key:'brakes',name:'Тормоза',stat:n=>92+15*n,unit:'м/с²'},
    {key:'vertical',name:'Подъёмники',stat:n=>10+2*n,unit:'м/с'}
];
function upgrade(key){
    const price=prices[career[key]];
    if(!price || career.credits<price)return false;
    career.credits-=price;career[key]++;return true;
}
const tracks=[
    {name:'Красная линия',district:'ПРИЗМА',difficulty:'Старт',
        radio:['Четыре пилота. Один выход из сектора.','Патруль, перекрыть коридор!','Держись в потоке. На финише оторвёмся.'],points:[
        [0,83,0],[0,71,-600],[500,92,-600],[500,66,-1100],[100,79,-1100],[100,112,-1700]]},
    {name:'Мёртвая зона',district:'ВЕРФИ',difficulty:'Сложно',
        radio:['На верфях глушат связь. Видишь огни?','Пилоты, сбросить скорость!','На тормоз перед поворотом. Потом жми нитро.'],points:[
        [0,63,0],[0,62,-400],[-400,101,-400],[-400,74,-800],[200,63,-800],[200,82,-1200],[-200,129,-1200],[-200,74,-1900]]},
    {name:'Нулевой час',district:'ЗЕНИТ',difficulty:'Эксперт',
        radio:['Последний заезд. Дальше только небо.','Все звенья на перехват!','Красные заслоны бери сверху. Увидимся за чертой.'],points:[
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
    if(!seconds)return '—';
    const centis=Math.round(seconds*100);
    return Math.floor(centis/6000)+':'+(centis%6000/100).toFixed(2).padStart(5,'0');
}
let run=null,lookBack=false;
const cinemaActive=()=>run && (run.phase==='intro' || run.phase==='outro' || run.phase==='wreck');
function racePhase(phase){
    stopCut(run);
    run.phase=phase;run.shot=0;lastHud=-1;
    if(phase==='ready'||phase==='run')$('notice').hidden=true;
    document.body.dataset.phase=phase;
    if(phase==='ready'||phase==='intro'||phase==='result'||phase==='outro')release();
    if(phase==='ready')speed=0;
    $('skip').hidden=!cinemaActive();
    $('result').hidden=phase!=='result';
    $('dispatch').hidden=phase!=='ready';
    $('backView').hidden=phase!=='run';
    $('nitro').hidden=phase!=='run';
    $('startTip').hidden=phase!=='ready';
    $('hint').hidden=true;
    $('caption').textContent='';
    if(phase==='result')showResult();
}
function beginRace(index=career.selected,fast=false){
    if(flight)toggleRace();
    leaveObservation();
    const home=run?run.home:{pos:pos.clone(),goal:goal.clone(),yaw,pitch,count};
    const track=courses[index];
    career.selected=index;
    stopMotion();cell='';followSnap=true;release();
    run={track,home,clock:0,d:0,side:0,up:0,place:4,charge:56,boost:0,
        next:0,locks:0,gap:33,hit:0,draft:false,bonus:0,clean:true,alert:0,active:false,
        opponents:[-5.3,1.3,5.5].map((side,i)=>({side,d:[6,14,24][i],v:0,up:0,kickX:0,kickY:0})),
        laneSpeed:0,upSpeed:0,twist:0,contact:0,hall:0,entered:false,cut:null,
        nextRaid:5.25,raid:null,wreck:null,wrecks:0,restart:0};
    racePhase(fast?'ready':'intro');
    if(!fast)run.d=-88;
    updateGrid();
    selectTrack(track);updateDistrict();save();
    $('brakeLabel').textContent='ВИРАЖ';
    document.body.classList.add('racing');
    $('notice').hidden=$('result').hidden=true;
    $('dispatch').textContent='ТРАССЫ';
    $('district').textContent=track.name.toUpperCase();
    $('guidance').textContent='Цельтесь в центр пролёта. Красные заслоны обходите сверху или сбоку. Бирюзовые ворота заряжают нитро. Ускоряйтесь, чтобы сорвать таран.';
    resumeFlight();
}
function freeFlight(){
    if(!run){resumeFlight();return}
    const h=run.home;
    pos.copy(h.pos);goal.copy(h.goal);({yaw,pitch,count}=h);
    stopCut(run);clearHangar();run=null;release();stopMotion();followSnap=true;cell='';lastHud=-1;
    eventScene.visible=false;surfaceUniforms.sirenTint.value.setScalar(0);
    document.body.classList.remove('racing');delete document.body.dataset.phase;
    for(const id of ['result','skip','backView','nitro','startTip','notice'])$(id).hidden=true;
    $('dispatch').hidden=false;$('dispatch').textContent='ГОНКИ';
    $('hint').hidden=false;
    $('guidance').textContent='Поворот и высота — слева. Для заднего хода удерживайте тормоз после остановки. Спринт — пять колец на время.';
    $('brakeLabel').textContent='ЗАДНИЙ ХОД';
    updateDistrict();resumeFlight();save();
}
function skipScene(){
    if(!run || paused)return;
    if(run.phase==='intro'){racePhase('ready');run.d=0;updateGrid()}
    else if(run.phase==='outro')racePhase('result');
    else if(run.phase==='wreck')recover(run);
}
function updateGrid(){
    const r=run;
    r.track.sample(r.d,r.side,r.up,pos);
    yaw=pos.heading;pitch=-.11;
    for(const [i,other] of r.opponents.entries())other.d=r.d+[6,14,24][i];
    lastPose.copy(pos);lastYaw=yaw;
}
function useBoost(){
    if(!run || paused || run.phase!=='run' || run.boost>0)return;
    if(run.charge<40){notify('Нужно 40% нитро');return}
    run.charge-=40;run.boost=1.86;run.locks=Math.max(0,run.locks-.44);
    raceSound('boost');
}
function raceResult(caught){
    const r=run;
    if(r.phase!=='run')return;
    r.raid=null;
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
    racePhase('outro');save();raceSound(caught?'caught':'finish');
}
function nextCorner(track,d){return track.corners.find(c=>c.d>d-22)}
function cornerLimit(d){return d<38?47:d<85?58:88}
function impact(r,amount,loss){
    if(r.hit>.4)return;
    r.clean=false;r.hit=1;speed*=loss;r.boost=0;
    if(r.active)r.locks=Math.min(1,r.locks+amount);
    raceSound('hit');
}
function pilotRace(dt){
    const r=run;
    if(!dt || r.phase==='result')return;
    r.shot+=dt;
    const gas=pedals.has('gas')||keys.KeyW;
    if(r.phase==='wreck'){
        if(r.shot>=2.95)recover(r);
        return;
    }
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
        if(r.shot>=2.1){racePhase('run');raceSound('go')}
        return;
    }
    const previous={x:r.side,y:r.up,d:r.d};
    r.twist*=Math.exp(-dt*5.8);
    r.contact=Math.max(0,r.contact-dt);
    r.restart=Math.max(0,r.restart-dt);
    const steer=clamp(turn+!!keys.KeyD-!!keys.KeyA,-1,1);
    const climb=clamp(lift+!!keys.KeyE-!!keys.KeyQ,-1,1);
    const brake=pedals.has('brake')||keys.KeyS;
    r.clock+=dt;r.hit=Math.max(0,r.hit-dt*1.72);r.boost=Math.max(0,r.boost-dt);
    r.alert=Math.max(0,r.alert-dt);
    const limit=74+career.motor*2+(r.boost>0?34:0);
    const before=speed;
    if(brake)speed=Math.max(0,speed-(92+career.brakes*15)*dt);
    else if(gas || r.boost>0 || r.restart>0)speed=speed>limit?Math.max(limit,speed-23*dt):Math.min(limit,speed+dt*(r.boost>0?58:37));
    else speed=Math.max(0,speed-dt*(11+.002*speed*speed));
    const corner=nextCorner(r.track,r.d),remaining=corner?corner.d-r.d:Infinity;
    const bend=corner?corner.sign*Math.max(0,1-Math.abs(remaining)/41):0;
    const slip=Math.max(0,speed-43)*.45;
    r.laneSpeed=damp(r.laneSpeed,steer*15-bend*slip,8,dt);
    r.upSpeed=damp(r.upSpeed,climb*(10+2*career.vertical),9,dt);
    r.side+=dt*r.laneSpeed;r.up+=dt*r.upSpeed;
    motion.bank=damp(motion.bank,-steer*.36-bend*.52,8,dt);
    motion.nose=damp(motion.nose,r.upSpeed*.011-clamp((speed-before)/dt*.0014,-.115,.115),8,dt);
    motion.thrust=damp(motion.thrust,r.boost>0?1.55:gas?.88:.04,12,dt);
    motion.hit=r.hit;
    r.d+=speed*dt;
    crossHall(r,previous);
    if(r.wreck)return;
    const gate=r.track.gates[r.next];
    if(gate && r.d>=gate.d){
        r.next++;
        if(gate.hazard){
            if(Math.abs(r.side-gate.side)<3.35 && r.up<2.8){
                impact(r,.16,.51);notify('Удар о заслон');
            }else{r.bonus+=10;r.charge+=12;notify('Чистый проход  +12%')}
        }else if(Math.abs(r.side-gate.side)<2.8 && Math.abs(r.up)<3.8){
            r.charge+=30;r.bonus+=10;notify('Нитро  +30%');raceSound('gate');
        }
    }
    r.place=1;r.draft=false;
    for(let i=0;i<3;i++){
        const bot=r.opponents[i];
        const c=nextCorner(r.track,bot.d);
        const desired=Math.min(68+5.25*i+3.3*r.track.index+2.4*Math.sin(r.clock*.91+i*3),
            c?cornerLimit(c.d-bot.d)+i*3.4:95);
        bot.v+=clamp(desired-bot.v,-69*dt,(29+i*2.7)*dt);
        bot.d+=bot.v*dt;
        const side=[-5,0,5][i]+Math.sin(.97*r.clock+i)*1.08;
        // The middle pilot vaults low barriers. The flankers stay in their lanes.
        const wall=i===1 && r.track.gates.find(g=>g.hazard && g.d>bot.d-15);
        const rise=wall?clamp((92-wall.d+bot.d)/66,0,1):0;
        positionRival(r,bot,side,3.8*rise,dt);
        const lead=bot.d-r.d;
        if(lead>0)r.place++;
        if(lead>6 && lead<32 && Math.abs(bot.side-r.side)<2.4 && Math.abs(r.up-bot.up)<2.3)r.draft=true;
    }
    if(r.active)patrolRaid(r,dt);
    confine(r);
    r.track.sample(r.d,r.side,r.up,pos);yaw=pos.heading;
    r.charge=clamp(r.charge+dt*((r.draft?12:0)+(speed>34?1.9:0)),0,100);
    if(r.clock>=5.2){
        if(!r.active){r.active=true;r.alert=2;raceSound('alert')}
        const policeSpeed=71+r.track.index*2+Math.min(5,r.clock*.1)-Math.abs(bend)*19;
        // Patrol closes from the side at first contact, then has to match our pace.
        const intercept=15*clamp(7.2-r.clock,0,1);
        r.gap=clamp(r.gap+dt*(speed-policeSpeed-intercept),4,88);
        r.locks=clamp(r.locks+dt*(r.gap<16?.32:r.gap<34?-.065:-.17),0,1);
    }
    if(r.locks>=1)raceResult(true);
    else if(r.d>=r.track.length)raceResult(false);
}
