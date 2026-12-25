// Velocities in the aircraft's local frame, distances in metres, angles in radians.
const motion={lateral:0,vertical:0,angular:0,thrust:0,bank:0,nose:0,hit:0};
const tick=1/120;
let remainder=0;
const damp=(value,target,rate,dt)=>value+(target-value)*-Math.expm1(-rate*dt);
function stopMotion(){
    for(const key of Object.keys(motion))motion[key]=0;
    speed=reverseDelay=0;
}
function drive(dt){
    const limit=58+7*level('motor');
    if(pedals.has('brake') || keys.KeyS){
        motion.thrust=0;
        if(speed>0){
            reverseDelay=0;
            speed=Math.max(0,speed-(90+30*level('brakes'))*dt);
        }
        else if((reverseDelay+=dt)>.32)speed=Math.max(-20,speed-28*dt);
    }else{
        reverseDelay=0;
        const gas=pedals.has('gas') || keys.KeyW;
        motion.thrust=damp(motion.thrust,gas?1:0,gas?12:19,dt);
        if(gas){
            const drag=8*(speed/limit)**2;
            speed=Math.min(limit,speed+dt*(speed<0?85:motion.thrust*(39+5*level('motor'))-drag));
        }else{
            // The hover controller brakes gently when both pedals are released.
            const drag=9+.003*speed*speed;
            speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*drag);
        }
    }
}
function pilot(dt){
    if(!dt)return;
    const steer=clamp(turn+(keys.KeyD?1:0)-(keys.KeyA?1:0),-1,1);
    const climb=clamp(lift+(keys.KeyE?1:0)-(keys.KeyQ?1:0),-1,1);
    const oldSpeed=speed;
    drive(dt);
    if(flight && (speed || steer || climb))running=true;
    motion.angular=damp(motion.angular,steer*1.6,14,dt);
    const angle=motion.angular*dt;
    yaw+=angle;
    // Rotate the velocity vector into the new body frame before applying lateral grip.
    const side=motion.lateral, ca=Math.cos(angle),sa=Math.sin(angle);
    motion.lateral=(side*ca-speed*sa)*Math.exp(-6.5*dt);
    speed=speed*ca+side*sa;
    motion.vertical=damp(motion.vertical,climb*(35+8*level('vertical')),9,dt);
    const y=clamp(pos.y+motion.vertical*dt,9,310);
    let impact=0;
    if(safe(pos.x,y,pos.z))pos.y=y;
    else{impact=Math.abs(motion.vertical);motion.vertical=0}
    if(y===9||y===310)motion.vertical=0;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let vx=s*speed+c*motion.lateral, vz=-c*speed+s*motion.lateral;
    // Resolve each surface normal separately, preserving tangential travel.
    if(safe(pos.x+vx*dt,pos.y,pos.z))pos.x+=vx*dt;
    else{impact=Math.max(impact,Math.abs(vx));vx*=-.12;vz*=.96}
    if(safe(pos.x,pos.y,pos.z+vz*dt))pos.z+=vz*dt;
    else{impact=Math.max(impact,Math.abs(vz));vz*=-.12;vx*=.96}
    speed=s*vx-c*vz;
    motion.lateral=c*vx+s*vz;
    if(Math.abs(speed)<.001)speed=0;
    motion.hit=Math.max(motion.hit*Math.exp(-10*dt),clamp((impact-6)/48,0,1));
    motion.bank=damp(motion.bank,-clamp(motion.angular*speed*.005,-.51,.51),6,dt);
    motion.nose=damp(motion.nose,clamp(motion.vertical*.005-(speed-oldSpeed)/dt*.0017,-.24,.24),7,dt);
    if(impact>12 && deliveryActive() && career.job.loaded && career.job.bonus && !career.job.damaged){
        career.job.damaged=true;
        notify('Сильный удар · премия потеряна');
        save();
    }
}
// Keep sprint timing and flight on the same clock, including after a dropped frame.
const lastPose=new THREE.Vector3();
let lastYaw=0;
function advance(seconds){
    remainder+=Math.min(.25,seconds);
    while(remainder+1e-10>=tick && !paused){
        lastPose.copy(pos);lastYaw=yaw;
        remainder-=tick;
        time+=tick;
        if(flight && running)elapsed+=tick;
        move(tick);
    }
}
