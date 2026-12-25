// Pick a straight gap between two markers so neither the entrance nor the exit
// hides another obstacle. The same distances drive scenery, cameras and contacts.
const hallDepth=30,clearSide=5.64,clearUp=4.12;
for(const t of courses){
    const centers=[300];
    const slots=[...t.gates.map(g=>g.d),t.length];
    const candidates=slots.slice(1).map((d,i)=>(d+slots[i])/2)
        .filter(d=>d>660 && t.corners.every(c=>Math.abs(c.d-d)>125));
    for(let i=1;i<3+t.index;i++){
        const goal=t.length*i/(3+t.index)+150;
        const best=candidates.filter(d=>centers.every(v=>Math.abs(v-d)>495))
            .sort((a,b)=>Math.abs(a-goal)-Math.abs(b-goal))[0];
        if(best)centers.push(best);
    }
    t.halls=centers.sort((a,b)=>a-b).map((d,i)=>({
        d,front:d-hallDepth-2.8,exit:d+hallDepth+2.8,theme:(i+t.index)%3
    }));
}
let stuntCamera=true;
try{stuntCamera=localStorage.vesperCuts!=='off'}catch(e){}
function setStuntLabel(){$('stunts').textContent='Камера в гонке · '+(stuntCamera?'кино':'обычная')}
setStuntLabel();
$('stunts').onclick=()=>{
    stuntCamera=!stuntCamera;setStuntLabel();
    if(!stuntCamera && run)stopCut(run);
    try{localStorage.vesperCuts=stuntCamera?'on':'off'}catch(e){}
};
function stopCut(r){
    r.cut=null;
    document.body.classList.remove('stunt');
    $('cutSkip').hidden=true;
}
$('cutSkip').onclick=()=>{if(run)stopCut(run)};
function startCut(r,kind,duration){
    if(!stuntCamera || lookBack || r.cut || r.phase!=='run' || speed<35)return;
    r.cut={kind,elapsed:0,duration,side:r.side>=0?-1:1};
    document.body.classList.add('stunt');$('cutSkip').hidden=false;
}
// Live camera cuts must never alter acceleration, timers or distance travelled.
function raceStep(dt){
    if(!run?.cut)return dt;
    const c=run.cut;
    c.elapsed+=dt;
    if(c.elapsed>=c.duration || lookBack || pedals.has('brake') || keys.KeyS){
        stopCut(run);return dt;
    }
    return dt;
}
function startWreck(r,hall){
    const energy=speed;
    r.wreck={hall,energy,side:r.side,up:r.up,bank:motion.bank,spin:r.laneSpeed};
    r.d=hall.front;r.track.sample(r.d,r.side,r.up,pos);
    r.clean=false;r.wrecks++;r.boost=0;r.draft=false;r.raid=null;
    speed=0;motion.thrust=0;
    racePhase('wreck');raceSound('wreck');
}
function recover(r){
    if(r.phase!=='wreck')return;
    // The penalty and the positions at restart are identical after a skip.
    const delay=1.65;
    r.clock+=delay;
    for(const bot of r.opponents)bot.d+=bot.v*delay;
    stopMotion();
    r.wreck=null;r.hit=0;r.side=r.up=r.upSpeed=r.laneSpeed=r.twist=0;
    r.gap=Math.max(22,r.gap-12);r.locks=Math.min(.4,r.locks);
    r.place=1+r.opponents.filter(b=>b.d>r.d).length;
    r.track.sample(r.d,0,0,pos);yaw=pos.heading;lastPose.copy(pos);lastYaw=yaw;
    speed=44;r.restart=1.1;r.entered=true;
    racePhase('run');notify('Резервный корпус   +1,65 с');
}
function scrape(r,side,velocity,vertical=false){
    const v=Math.abs(velocity);
    if(v<2)return;
    if(v>4){
        impact(r,1-Math.min(.31,.00082*v*v));
        r.twist=clamp(r.twist-side*v*.012,-.32,.32);
    }
    if(!r.spark || time-r.spark.at>.18)
        r.spark={at:time,d:r.d,x:r.side+(vertical?0:side*1.52),y:r.up+(vertical?side*.57:0),side};
}
function rewardHall(r,hall){
    raceSound('pass');
    if(!r.claimed.has(hall)){r.bonus+=15;r.charge+=15;r.claimed.add(hall)}
}
function crossHall(r,previous){
    const hall=r.track.halls[r.hall];
    if(!hall || r.d<hall.front)return;
    if(!r.entered){
        // Sweep the nose across the facade, even if it travelled a metre this step.
        const f=clamp((hall.front-previous.d)/Math.max(.0001,r.d-previous.d),0,1);
        const x=previous.x+(r.side-previous.x)*f,y=previous.y+(r.up-previous.y)*f;
        const missed=Math.abs(x)>clearSide || Math.abs(y)>clearUp;
        if(missed && speed>=48){startWreck(r,hall);return}
        r.entered=true;
        if(missed){
            impact(r,.56);notify('Удар о фасад');
            r.side=clamp(r.side,-5,5);r.up=clamp(r.up,-3.5,3.5);
        }else{
            rewardHall(r,hall);
            if(Math.abs(x)<4.84 && Math.abs(y)<3.15)startCut(r,'hall',Math.min(.86,55/speed));
        }
    }
    if(r.d>hall.exit){
        r.hall++;r.entered=false;
        if(r.cut?.kind==='hall')stopCut(r);
    }
}
function confine(r,leaving=false){
    const edge=r.entered?clearSide:7.1,roof=r.entered?clearUp:4.45;
    if(Math.abs(r.side)>edge){
        const sign=Math.sign(r.side);
        if(!leaving)scrape(r,sign,r.laneSpeed);
        r.side=sign*edge;
        r.laneSpeed=-sign*Math.abs(r.laneSpeed)*.39;
    }
    if(Math.abs(r.up)>roof){
        const sign=Math.sign(r.up);
        if(r.entered)scrape(r,sign,r.upSpeed,true);
        r.up=sign*roof;r.upSpeed=-sign*Math.abs(r.upSpeed)*.25;
    }
}
// Ellipsoids approximate the tapered nose and pods. Resolve overlap along
// the contact normal and exchange only closing velocity, preserving tangents.
function carContact(r,b,heavy=false){
    const dx=r.side-b.side,dy=r.up-b.up,dz=r.d-b.d;
    const q=(dx/3.08)**2+(dy/1.53)**2+(dz/5.38)**2;
    if(q>=1)return;
    let x=dx/9.4864,y=dy/2.3409,z=dz/28.9444;
    if(q<1e-8)x=1;
    const norm=Math.hypot(x,y,z);
    x/=norm;y/=norm;z/=norm;
    const close=(r.laneSpeed-b.vx)*x+(r.upSpeed-b.vy)*y+(speed-b.v)*z;
    const share=heavy?.73:.51;
    const push=Math.min(.49,(1-q)/(2*norm)+.001);
    r.side+=x*push*share;r.up+=y*push*share;r.d+=z*push*share;
    b.side-=x*push*(1-share);b.up-=y*push*(1-share);b.d-=z*push*(1-share);
    if(close>=0)return;
    const impulse=Math.min(44,-close*1.36),j=impulse*share,k=impulse-j;
    r.laneSpeed+=x*j;r.upSpeed+=y*j;speed=clamp(speed+z*j,0,114);
    b.kickX=clamp(b.kickX-x*k,-18,18);b.kickY=clamp(b.kickY-y*k,-12,12);
    b.v=clamp(b.v-z*k,0,115);
    if(close< -3.4 && !r.contact){
        r.twist=clamp((x*.65+z*Math.sign(dx))*.016*j,-.34,.34);
        r.hit=clamp(j*.042,.2,.91);r.contact=.33;r.clean=false;
        r.spark={at:time,d:r.d-z*2.35,x:r.side-x*1.46,y:r.up-y*.7,side:-Math.sign(x)||1};
        if(close< -23)r.boost=0;
        raceSound('hit');
    }
}
function positionRival(r,b,side,up,dt,heavy=false){
    const inside=r.track.halls.some(h=>b.d>h.front-15 && b.d<h.exit+8);
    const x=b.side,y=b.up;
    b.side=clamp(damp(x,side,heavy?4:3,dt)+b.kickX*dt,inside?-5.45:-7,inside?5.45:7);
    b.up=clamp(damp(y,up,5,dt)+b.kickY*dt,-3.96,3.96);
    b.vx=(b.side-x)/dt;b.vy=(b.up-y)/dt;
    b.kickX*=Math.exp(-dt*3);b.kickY*=Math.exp(-dt*3);
    if(!r.open)carContact(r,b,heavy);
}
function patrolRaid(r,dt){
    const room=nextCorner(r.track,r.d);
    const clear=(!room || room.d-r.d>127) &&
        r.track.halls.every(h=>r.d>h.exit+25 || h.front-r.d>175) &&
        r.track.gates.every(g=>!g.hazard || g.d<r.d-12 || g.d>r.d+128);
    if(!r.raid && (!r.shortcut || r.trailAge>r.gap+9) && r.clock>=r.nextRaid && clear && r.gap<34 && speed>34 && speed<65 && !r.boost && !r.restart && r.track.length-r.d>210){
        const sign=r.side<0?1:-1;
        r.raid={d:r.d-r.gap,side:sign*4.4,up:r.up+1.5,v:67,sign,age:0,kickX:0,kickY:0};
        r.nextRaid=r.clock+9;
        raceSound('alert');
    }
    const b=r.raid;
    if(!b)return;
    b.age+=dt;
    if(!b.retreat && (b.age>2.6 || !clear && b.age>1.9 || r.boost>0 || speed>=74)){
        b.retreat=true;
        if(r.boost>0){r.bonus+=25;r.locks=Math.max(0,r.locks-.22);notify('Ушёл от перехвата   +25')}
    }
    const rel=b.d-r.d;
    if(!b.shown && !b.retreat && rel> -10 && (!room || room.d-r.d>80)){
        b.shown=true;startCut(r,'raid',.65);
    }
    const desired=b.retreat?Math.max(0,speed-31):Math.min(72,speed+clamp((2-rel)*2.1,-15,28));
    b.v=damp(b.v,desired,5,dt);b.d+=b.v*dt;
    const ram=b.age>1.36 && !b.retreat;
    const side=ram?r.side+b.sign*1.85:b.sign*4.45;
    positionRival(r,b,side,b.retreat?3.9:r.up+(ram?.2:1.04),dt,true);
    if(b.retreat && (b.age>3.9 || b.d<r.d-39))r.raid=null;
}
