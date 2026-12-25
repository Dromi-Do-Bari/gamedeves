// SI units. The same thrust and braking forces act on all three chassis.
const bodies=[
    {name:'Стриж',kg:1120,color:[.1,2.1,1.65],paint:'#65ffda',description:'Быстро меняет курс. Легко сбить тараном.'},
    {name:'Вектор',kg:1560,color:[1.18,1.18,1.32],paint:'#ccdaff',description:'Баланс тяги и устойчивости в поворотах.'},
    {name:'Бастион',kg:2180,color:[2.65,.53,.12],paint:'#ff9864',description:'Дольше скользит. Уверенно теснит патруль.'}
];
const activeHull=()=>bodies[career.body];
const motion={lateral:0,vertical:0,angular:0,thrust:0,bank:0,nose:0,hit:0,slide:0,meters:0,
    held:false,burst:0,slip:0,broken:false,contact:0};
const tick=1/120;
let remainder=0;
const damp=(value,target,rate,dt)=>value+(target-value)*-Math.expm1(-rate*dt);
const groundSpeed=()=>Math.hypot(speed,motion.lateral);
const ratio=()=>1560/activeHull().kg;
const maxSpeed=()=>58+7*career.motor;
const brakeForce=()=>90+30*career.brakes;
function stopMotion(){
    for(const key of Object.keys(motion))motion[key]=0;
    speed=reverseDelay=0;
}
function cancelSlide(){
    motion.meters=motion.slide=0;
    motion.held=motion.broken=false;
}
const slideGoal=12;
function slideControl(dt,brake){
    const held=!brake && (pedals.has('drift') || keys.Space);
    if(!held && motion.held){
        const d=Math.floor(motion.meters);
        if(!brake && !motion.broken && d>=slideGoal && speed>9){
            const prize=Math.min(35,Math.floor(d/3))*(cityPatrol.target?2:1);
            career.credits+=prize;career.slides++;
            career.bestSlide=Math.max(career.bestSlide,d);
            // Vector the pod thrust toward the nose on a successful release.
            // Retain most of the slide's momentum while the side jets recenter.
            const v=groundSpeed();
            motion.lateral*=.56;
            speed=Math.sqrt(Math.max(0,.97*v*v-motion.lateral**2));
            motion.burst=Math.min(1.45,.69+d*.010);
            soundFX('boost');notify('Рывок  ·  '+d+' м   +'+prize+' кр.');
            save();
        }
        motion.meters=0;motion.broken=false;
    }
    motion.held=!!held;
    motion.slide=damp(motion.slide,held && speed>9?1:0,held?13:7,dt);
    if(brake || held)motion.burst=0;
    else motion.burst=Math.max(0,motion.burst-dt);
}
function drive(dt){
    const brake=pedals.has('brake') || keys.KeyS;
    slideControl(dt,brake);
    const boost=motion.burst>0;
    const gas=pedals.has('gas') || keys.KeyW || motion.held || boost;
    if(brake){
        motion.thrust=0;
        if(speed>0){
            reverseDelay=0;
            speed=Math.max(0,speed-brakeForce()*ratio()*dt);
        }else if((reverseDelay+=dt)>.32)speed=Math.max(-20,speed-28*ratio()*dt);
        return;
    }
    reverseDelay=0;
    motion.thrust=damp(motion.thrust,boost?1.55:gas?1:0,gas?12:19,dt);
    if(gas){
        const limit=maxSpeed()+(boost?23:0);
        const drag=8*(groundSpeed()/limit)**2;
        const thrust=speed<0?85:motion.thrust*(39+5*career.motor)-drag;
        const forward=Math.sqrt(Math.max(0,limit*limit-motion.lateral**2));
        if(speed>forward)speed=Math.max(forward,speed-dt*23*ratio());
        else speed=Math.min(forward,speed+dt*ratio()*thrust);
    }else{
        const drag=9+.003*groundSpeed()**2;
        speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*ratio()*drag);
    }
}
function damage(impact,point){
    if(impact<6)return;
    motion.hit=Math.max(motion.hit,clamp((impact-6)/48,0,1));
    if(impact>=11){
        motion.burst=0;
        if(motion.held){motion.broken=true;motion.meters=0}
    }
    if(!motion.contact){
        motion.contact=.28;
        soundFX('hit');impactSparks(point,impact);
    }
}
function pilot(dt){
    if(!dt)return;
    const steer=clamp(turn+!!keys.KeyD-!!keys.KeyA,-1,1);
    const climb=clamp(lift+!!keys.KeyE-!!keys.KeyQ,-1,1);
    const oldSpeed=speed;
    motion.hit*=Math.exp(-8*dt);
    motion.contact=Math.max(0,motion.contact-dt);
    drive(dt);
    const mass=ratio(),slide=motion.slide;
    // At large slip angles the yaw controller resists a spin but keeps
    // countersteering available. Rotate the velocity, not the flight path.
    const outward=Math.max(0,-Math.sign(steer)*motion.slip);
    const stabilize=1-slide*T.MathUtils.smoothstep(outward,.68,1.07);
    const yawRate=steer*(1.6+.62*slide)*Math.pow(mass,.35)*stabilize;
    motion.angular=damp(motion.angular,yawRate,(14-5*slide)*mass,dt);
    const angle=motion.angular*dt;
    yaw+=angle;
    const side=motion.lateral,ca=Math.cos(angle),sa=Math.sin(angle);
    const grip=(6.5-5.86*slide)*mass;
    motion.lateral=(side*ca-speed*sa)*Math.exp(-grip*dt);
    speed=speed*ca+side*sa;
    motion.vertical=damp(motion.vertical,climb*(35+8*career.vertical),9*mass,dt);
    const y=clamp(pos.y+motion.vertical*dt,9,310);
    if(safe(pos.x,y,pos.z))pos.y=y;
    else{damage(Math.abs(motion.vertical),pos);motion.vertical=0}
    if(y===9||y===310)motion.vertical=0;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let vx=s*speed+c*motion.lateral, vz=-c*speed+s*motion.lateral;
    // Resolve each surface normal separately, preserving tangential travel.
    if(safe(pos.x+vx*dt,pos.y,pos.z))pos.x+=vx*dt;
    else{damage(Math.abs(vx),pos);vx*=-.12;vz*=.96}
    if(safe(pos.x,pos.y,pos.z+vz*dt))pos.z+=vz*dt;
    else{damage(Math.abs(vz),pos);vz*=-.12;vx*=.96}
    speed=s*vx-c*vz;
    motion.lateral=c*vx+s*vz;
    if(Math.abs(speed)<.001)speed=0;
    motion.slip=Math.atan2(motion.lateral,Math.max(1,Math.abs(speed)));
    if(motion.held && !motion.broken && slide>.6 && Math.abs(motion.slip)>.28 && speed>11){
        motion.meters+=dt*groundSpeed();
    }
    motion.bank=damp(motion.bank,-clamp(motion.angular*speed*.005,-.51,.51),6*mass,dt);
    motion.nose=damp(motion.nose,clamp(motion.vertical*.005-(speed-oldSpeed)/dt*.0017,-.24,.24),7,dt);
}
const lastPose=new THREE.Vector3();
let lastYaw=0;
function advance(seconds){
    if(paused)return;
    remainder+=Math.min(.25,seconds);
    while(remainder+1e-10>=tick){
        lastPose.copy(pos);lastYaw=yaw;
        remainder-=tick;time+=tick;
        move(tick);
    }
}
