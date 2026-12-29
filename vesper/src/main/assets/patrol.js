function patrolLight(car){
    const pulse=.5+.5*Math.sin(time*16);
    flashes[0].setRGB(.2+1.9*pulse,.006,.02);
    flashes[1].setRGB(.008,.04+.16*(1-pulse),2.1-1.9*pulse);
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
for(let i=0;i<11;i++){
    const model=cruiser.clone();model.visible=false;
    patrolRoot.add(model);
    cityPatrol.units.push({model,reserve:i>=8,kg:1840,velocity:new T.Vector3(),at:model.position,seen:0,dir:i%4<2?1:-1});
}
function clearPatrol(){
    stopEcho();
    const c=cityPatrol;
    resetWaves(c,0);
    c.crew.length=0;c.duration=c.joined=c.peak=c.clock=0;c.target=c.nearest=null;c.rest=c.lock=0;c.range=Infinity;
    for(const unit of c.units){unit.seen=0;unit.departing=false;unit.model.visible=false}
    patrolRoot.visible=false;patrolLight(null);
}
const chaseDelta=new T.Vector3();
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
    if(first){resetWaves(c,1);c.duration=c.joined=c.peak=c.lock=0}
    u.role=c.joined;
    u.kg=u.role===2?2180:1840;
    u.model.geometry=u.role===2?hulls[2]:hulls[1];
    u.lost=0;u.alert=first?1.35:.65;
    c.crew.push(u);c.joined++;
    c.peak=Math.max(c.peak,c.crew.length);
    soundFX('alert');
    notify(!first?(u.role===2?'Тяжёлый патруль':'Перехватчик рядом'):ram?'Погоня  ·  Таран патруля':'Погоня  ·  Превышение 150 км/ч');
}
function endChase(c,caught){
    const fooled=decoy.active && decoy.split>=decoy.hold;
    stopEcho();
    if(caught){
        stopMotion();release();soundFX('caught');
        notify('Патруль остановил машину');
    }else{
        const pay=45+25*c.peak+25*(c.wave-1)+35*c.dodged+Math.min(90,Math.floor(c.duration*2));
        career.escapes++;career.credits+=pay;career.longest=Math.max(career.longest,Math.floor(c.duration));
        soundFX('escape');notify((fooled?'Эхо сработало':'Отрыв')+'  ·  +'+pay+' кр.');
    }
    for(const u of c.crew)u.departing=true;
    c.crew.length=0;c.target=null;c.rest=12;c.lock=0;
    c.barrier=null;c.wave=0;c.lost=0;
    for(const u of c.units)u.seen=0;
    save();
    radio.pursuitEnded(caught,fooled);
}
function pursue(u,index,dt,visible){
    const v=u.velocity;
    u.alert=Math.max(0,u.alert-dt);
    u.lost=visible?0:u.lost+dt;
    // Keep actual sight loss and collisions tied to the real pilot.
    const spoof=decoy.active && lineOfSight(u.at,decoy.at);
    const delta=chaseDelta.subVectors(spoof?decoy.at:pos,u.at);
    const distance=delta.length();
    // Officers need time to turn around. The first alert leaves the passing
    // lane clear. A second cruiser aims to one side to avoid stacking.
    if(!u.alert && (visible || spoof)){
        // Flankers aim ahead of a turn. Heavy units have more momentum,
        // lower steering acceleration and try to close the outside lane.
        if(u.role && !spoof){
            const lead=clamp((distance-12)/65,0,1)*(u.role===1?.51:.24);
            const sx=Math.sin(yaw),cx=Math.cos(yaw);
            const flank=u.role===1?4:-4;
            delta.x+=cx*flank+(speed*sx+motion.lateral*cx)*lead;
            delta.z+=sx*flank+(-speed*cx+motion.lateral*sx)*lead;
        }
        const target=Math.min(49+u.role*2,Math.max(0,(distance-3)*3)+(spoof?48:groundSpeed()*.85));
        delta.normalize().multiplyScalar(target);
    }else if(!visible)delta.setScalar(0);
    else delta.copy(v);
    v.add(delta.sub(v).clampLength(0,dt*(u.role===2?46:62)));
    const a=u.at;
    a.addScaledVector(v,dt);
    resolveBuildings(a,v,-u.model.rotation.y,false);
    if(v.lengthSq()>1){
        const desired=Math.atan2(-v.x,-v.z);
        const angle=u.model.rotation.y;
        const diff=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle));
        u.model.rotation.set(Math.asin(v.y/v.length()),angle+clamp(diff,-dt*4,dt*4),clamp(diff*.16,-.34,.34),'YXZ');
    }
    if(u.at.distanceToSquared(pos)<36)cruiserImpact(u);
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
        if(!u.departing && !chasing){
            if(u.reserve){u.model.visible=false;continue}
            cruiseUnit(u,i,c.clock);
        }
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
        const near=backup?c.joined<c.wave && d<115:d<66 && groundSpeed()*3.6>150;
        u.seen=near && lineOfSight(u.at,pos)?u.seen+dt:0;
        if((!backup || c.joined<c.wave) && (ram || u.seen>.42))dispatchUnit(c,u,ram);
    }
    watchSpeed(c,dt);
    if(!c.crew.length)return;
    if(decoy.active && decoy.split>=decoy.hold){endChase(c,false);return}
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
        if(!decoy.active && clear && d<15 && groundSpeed()<36 && !u.alert)exposed=true;
    }
    if(!c.crew.length){endChase(c,false);return}
    updateWaves(c,dt);
    c.lock=clamp(c.lock+dt*(exposed?.28:-.46),0,1);
    if(c.lock>=1)endChase(c,true);
}
const distantCruisers=bodies.map((_,i)=>buildCar(i,true,true).geometry);
const midCruisers=bodies.map((_,i)=>buildCar(i,false,true).geometry);
// One beacon batch for every visible officer, including the grille lights.
const strobes=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),cityPatrol.units.length*4);
// Instance colours must exist before compiling the shared beacon shader.
strobes.setColorAt(0,flashes[0]);
strobes.frustumCulled=false;strobes.count=0;patrolRoot.add(strobes);
function addStrobes(model,far){
    model.updateMatrix();
    for(let i=0;i<2;i++){
        const side=i*2-1;
        matrix.makeScale(.78,.17,.42).setPosition(side*.41,1.21,.06).premultiply(model.matrix);
        strobes.setMatrixAt(strobes.count,matrix);
        strobes.setColorAt(strobes.count++,flashes[i]);
        if(far)continue;
        matrix.makeScale(.429,.0952,.1134).setPosition(side*.35,-.1,-3.61).premultiply(model.matrix);
        strobes.setMatrixAt(strobes.count,matrix);
        strobes.setColorAt(strobes.count++,flashes[i]);
    }
}
function showPatrol(){
    patrolRoot.visible=true;drawCordon(cityPatrol);
    const c=cityPatrol;
    if(lookBack)rearCamera();
    strobes.count=0;patrolLight((c.target||c.nearest)?.model);
    const detailRange=lean()?32:quality===0?50:110;
    for(const u of c.units){
        if(!u.model.visible)continue;
        const d2=u.at.distanceToSquared(camera.position);
        if(d2<11){u.model.visible=false;continue}
        const far=d2>detailRange*detailRange;
        const body=u.role===2 && c.crew.includes(u)?2:1;
        const mid=d2>Math.max(14,colorFrame.viewport.w*.035)**2;
        u.model.geometry=(far?distantCruisers:mid?midCruisers:hulls)[body];
        for(const part of u.model.children)part.visible=!far;
        addStrobes(u.model,far);
    }
    uploadPrefix(strobes.instanceMatrix,strobes.count);
    uploadPrefix(strobes.instanceColor,strobes.count);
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
    if(decoy.active){
        const rel=hudDelta.copy(decoy.at).sub(pos),a=Math.atan2(rel.x,-rel.z)-yaw;
        const d=Math.min(radius-4,Math.hypot(rel.x,rel.z)*radius/245);
        g.strokeStyle='#65ffed';g.lineWidth=1.6;
        g.beginPath();g.arc(x+Math.sin(a)*d,y-Math.cos(a)*d,4,0,Math.PI*2);g.stroke();
    }
    if(c.barrier){
        const b=c.barrier;
        g.save();g.translate(x,y);g.rotate(-yaw);
        const dx=(b.at.x-pos.x)*radius/245,dz=(b.at.z-pos.z)*radius/245;
        const k=Math.min(1,(radius-5)/Math.hypot(dx,dz));
        g.translate(dx*k,dz*k);g.rotate(b.heading);
        g.fillStyle='#ffae3e';g.fillRect(-6,-1.5,12,3);
        g.restore();
    }
    if(c.target){
        const rel=hudDelta.copy(c.target.at).sub(pos),angle=Math.atan2(rel.x,-rel.z)-yaw;
        g.translate(x,y);g.rotate(angle);g.fillStyle='#ff6761';
        g.beginPath();g.moveTo(-5,-radius-6);g.lineTo(5,-radius-6);g.lineTo(0,-radius+2);g.fill();
    }
    g.restore();
}
