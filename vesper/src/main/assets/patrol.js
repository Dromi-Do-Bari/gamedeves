function patrolLight(car){
    const pulse=.5+.5*Math.sin(time*16);
    flashes[0].color.setRGB(.2+1.9*pulse,.006,.02);
    flashes[1].color.setRGB(.008,.04+.16*(1-pulse),2.1-1.9*pulse);
    if(car?.visible){
        surfaceUniforms.sirenPos.value.copy(car.position).y+=1.2;
        surfaceUniforms.sirenTint.value.set(pulse,.08,1-pulse);
    }else surfaceUniforms.sirenTint.value.setScalar(0);
}
// Cruisers fly along the grid even before the player approaches. Their
// periodic positions depend on the city clock, not the player's speed.
const cityPatrol={units:[],target:null,lock:0,rest:0,clock:0,duration:0,joined:0,peak:0,crew:[],nearest:null,range:Infinity};
const patrolRoot=new T.Group();
scene.add(patrolRoot);
patrolRoot.visible=false;
for(let i=0;i<8;i++){
    const model=cruiser.clone();
    patrolRoot.add(model);
    cityPatrol.units.push({model,kg:1840,velocity:new T.Vector3(),at:model.position,seen:0,dir:i%4<2?1:-1});
}
function clearPatrol(){
    const c=cityPatrol;
    c.crew.length=0;c.duration=c.joined=c.peak=c.clock=0;c.target=c.nearest=null;c.rest=c.lock=0;c.range=Infinity;
    for(const unit of c.units){unit.seen=0;unit.departing=false}
    patrolRoot.visible=false;patrolLight(null);
}
const radarProbe=new T.Vector3(),chaseDelta=new T.Vector3();
function lineOfSight(a,b){
    const n=Math.ceil(a.distanceTo(b)/5);
    for(let i=1;i<n;i++){
        const p=radarProbe.lerpVectors(a,b,i/n);
        if(!safe(p.x,p.y,p.z))return false;
    }
    return true;
}
function cruiseUnit(unit,i,clock){
    const ns=i%2===0;
    // Two staggered copies of each route. Wrap only outside radar range.
    const lane=(i%4<2?0:100)+(i>=4?200:0);
    const axis=ns?pos.x:pos.z,along=ns?pos.z:pos.x;
    const road=lane+400*Math.round((axis-lane)/400)+unit.dir*4;
    const phase=(i===0?-153:145+i*47)+unit.dir*(ns?-1:1)*clock*(18+i%4*2);
    const offset=phase+620*Math.round((along-phase)/620);
    const altitude=[84,115,66,95][i%4]+Math.sin(clock*.91+i)*.26;
    unit.at.set(ns?road:offset,altitude,ns?offset:road);
    unit.velocity.set(ns?0:unit.dir,0,ns?-unit.dir:0).multiplyScalar(18+i%4*2);
    unit.model.rotation.set(0,ns?(unit.dir>0?0:Math.PI):-unit.dir*Math.PI/2,0);
}
const contactNormal=new T.Vector3(),contactVelocity=new T.Vector3(),contactPoint=new T.Vector3();
// Resolve an ellipsoidal hull pair once along the contact normal. The two
// impulses are equal and opposite, so a light car takes the larger speed change.
function cruiserImpact(u){
    const dx=u.at.x-pos.x,dy=u.at.y-pos.y,dz=u.at.z-pos.z;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const x=dx*c+dz*s,z=dx*s-dz*c;
    const q=(x/3.2)**2+(dy/1.53)**2+(z/5.45)**2;
    if(q>=1)return false;
    const nx=x/10.24,nz=z/(5.45**2);
    const normal=contactNormal.set(nx*c+nz*s,dy/(1.53**2),nx*s-nz*c);
    const length=normal.length();
    if(length<1e-6)normal.set(c,0,s);else normal.divideScalar(length);
    const invCar=1/activeHull().kg,invUnit=1/u.kg;
    const push=Math.min(.46,(1-q)/Math.max(.01,2*length)+.002)/(invCar+invUnit);
    const p=contactPoint.copy(pos).addScaledVector(normal,-push*invCar);
    if(safe(p.x,p.y,p.z))pos.copy(p);
    p.copy(u.at).addScaledVector(normal,push*invUnit);
    if(safe(p.x,p.y,p.z))u.at.copy(p);
    const v=contactVelocity.set(speed*s+motion.lateral*c,motion.vertical,-speed*c+motion.lateral*s);
    const closing=v.dot(normal)-u.velocity.dot(normal);
    if(closing<=0)return true;
    const impulse=1.28*closing/(invCar+invUnit);
    u.velocity.addScaledVector(normal,impulse*invUnit);
    v.addScaledVector(normal,-impulse*invCar);
    speed=v.x*s-v.z*c;motion.lateral=v.x*c+v.z*s;motion.vertical=v.y;
    motion.angular+=clamp((z*(normal.x*c+normal.z*s)-x*(normal.x*s-normal.z*c))*impulse*invCar*.026,-1.3,1.3);
    damage(impulse*invCar,p.lerpVectors(pos,u.at,.5));
    return true;
}
function dispatchUnit(c,u,ram){
    const first=!c.crew.length;
    if(first)c.duration=c.joined=c.peak=c.lock=0;
    u.lost=0;u.alert=first?1.35:.65;
    c.crew.push(u);c.joined++;
    c.peak=Math.max(c.peak,c.crew.length);
    soundFX('alert');
    notify(!first?'Подкрепление  ·  '+c.crew.length+' патруля':ram?'Погоня  ·  Таран патруля':'Погоня  ·  Превышение 150 км/ч');
}
function endChase(c,caught){
    if(caught){
        stopMotion();release();soundFX('caught');
        notify('Патруль остановил машину');
    }else{
        const pay=45+25*c.peak+Math.min(90,Math.floor(c.duration*2));
        career.escapes++;career.credits+=pay;career.longest=Math.max(career.longest,Math.floor(c.duration));
        soundFX('escape');notify('Отрыв  ·  +'+pay+' кр.');
    }
    for(const u of c.crew)u.departing=true;
    c.crew.length=0;c.target=null;c.rest=12;c.lock=0;
    for(const u of c.units)u.seen=0;
    save();
}
function pursue(u,index,dt,visible){
    const v=u.velocity;
    u.alert=Math.max(0,u.alert-dt);
    u.lost=visible?0:u.lost+dt;
    const delta=chaseDelta.subVectors(pos,u.at);
    const distance=delta.length();
    // Officers need time to turn around. The first alert leaves the passing
    // lane clear. A second cruiser aims to one side to avoid stacking.
    if(!u.alert && visible){
        if(index){
            delta.x+=Math.cos(yaw)*(index===1?5:-5);
            delta.z+=Math.sin(yaw)*(index===1?5:-5);
        }
        const target=Math.min(index?51:49,Math.max(0,(distance-3)*3)+groundSpeed()*.85);
        delta.normalize().multiplyScalar(target);
    }else if(!visible)delta.setScalar(0);
    else delta.copy(v);
    v.add(delta.sub(v).clampLength(0,dt*62));
    const a=u.at;
    for(const axis of ['x','y','z']){
        const old=a[axis];a[axis]+=dt*v[axis];
        if(!safe(a.x,a.y,a.z)){a[axis]=old;v[axis]=0}
    }
    if(v.lengthSq()>1){
        const desired=Math.atan2(-v.x,-v.z);
        const angle=u.model.rotation.y;
        const diff=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle));
        u.model.rotation.set(Math.asin(v.y/v.length()),angle+clamp(diff,-dt*4,dt*4),clamp(diff*.16,-.34,.34),'YXZ');
    }
    if(distance<6)cruiserImpact(u);
}
function cityWatch(dt){
    const c=cityPatrol;
    c.clock+=dt;c.rest=Math.max(0,c.rest-dt);
    c.nearest=null;c.range=Infinity;
    for(let i=0;i<c.units.length;i++){
        const u=c.units[i];
        if(u.departing){
            u.at.y+=dt*28;
            u.departing=pos.distanceToSquared(u.at)<190*190;
        }
        const chasing=c.crew.includes(u);
        if(!u.departing && !chasing)cruiseUnit(u,i,c.clock);
        const d=pos.distanceTo(u.at);
        u.model.visible=d<190;
        if(!u.model.visible){u.seen=0;continue}
        if(d<c.range){c.range=d;c.nearest=u}
        if(u.departing || chasing || c.rest)continue;
        // Only a player closing on the cruiser can initiate a ram chase.
        let ram=false;
        if(d<6){
            const s=Math.sin(yaw),cs=Math.cos(yaw);
            const aim=chaseDelta.subVectors(u.at,pos).normalize();
            const approach=(s*speed+cs*motion.lateral)*aim.x+(-cs*speed+s*motion.lateral)*aim.z;
            ram=approach>12 && approach-u.velocity.dot(aim)>8 && cruiserImpact(u);
        }
        const backup=c.crew.length>0;
        const near=backup?c.joined<3 && c.duration>6*c.joined && d<115:d<66 && groundSpeed()*3.6>150;
        u.seen=near && lineOfSight(u.at,pos)?u.seen+dt:0;
        if(c.crew.length<3 && (ram || u.seen>.42))dispatchUnit(c,u,ram);
    }
    if(!c.crew.length)return;
    c.duration+=dt;c.range=Infinity;
    let exposed=false;
    for(let i=c.crew.length-1;i>=0;i--){
        const u=c.crew[i],d=pos.distanceTo(u.at);
        const clear=d<156 && lineOfSight(u.at,pos);
        if(d>155 || u.lost>3.1){
            u.departing=true;c.crew.splice(i,1);continue;
        }
        pursue(u,i,dt,clear);
        if(d<c.range){c.target=u;c.range=d}
        if(clear && d<15 && groundSpeed()<36 && !u.alert)exposed=true;
    }
    if(!c.crew.length){endChase(c,false);return}
    c.lock=clamp(c.lock+dt*(exposed?.28:-.46),0,1);
    if(c.lock>=1)endChase(c,true);
}
function showPatrol(){
    patrolRoot.visible=true;
    const c=cityPatrol;
    if(lookBack)rearCamera();
    for(const u of c.units)if(u.at.distanceToSquared(camera.position)<11)u.model.visible=false;
    patrolLight((c.target||c.nearest)?.model);
}
function cityRadar(w,h,x,y,radius){
    const c=cityPatrol;
    g.save();
    for(const u of c.units){
        if(!u.model.visible)continue;
        const rel=hudDelta.copy(u.at).sub(pos),a=Math.atan2(rel.x,-rel.z)-yaw;
        const d=Math.min(radius-5,Math.hypot(rel.x,rel.z)*radius/245);
        const active=c.crew.includes(u);
        g.fillStyle=active?'#ff3b5f':'#88bcff';g.beginPath();
        g.arc(x+Math.sin(a)*d,y-Math.cos(a)*d,active?4:2.7,0,Math.PI*2);g.fill();
    }
    if(c.target){
        const rel=hudDelta.copy(c.target.at).sub(pos),angle=Math.atan2(rel.x,-rel.z)-yaw;
        g.translate(x,y);g.rotate(angle);g.fillStyle='#ff6761';
        g.beginPath();g.moveTo(-5,-radius-6);g.lineTo(5,-radius-6);g.lineTo(0,-radius+2);g.fill();
    }
    g.restore();
}
