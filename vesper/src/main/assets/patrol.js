// Race police have a fixed speed budget. A full-throttle stock car outruns
// them on every course. Taking damage never grants capture progress.
function updatePursuit(r,dt,bend,travel){
    if(r.clock<5.2)return;
    if(!r.active){r.active=true;r.alert=1.6;raceSound('alert')}
    const cruise=66+2*r.track.index-Math.abs(bend)*17;
    r.gap=clamp(r.gap+travel-cruise*dt,5,170);
    const exposed=r.gap<15 && speed<59 && !r.boost && !r.restart;
    r.locks=clamp(r.locks+dt*(exposed?.235:r.gap<19?-.15:-.32),0,1);
    if(!r.open)patrolRaid(r,dt);
}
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
const cityPatrol={units:[],target:null,lock:0,rest:0,clock:0,nearest:null,range:Infinity};
const patrolRoot=new T.Group();
scene.add(patrolRoot);
patrolRoot.visible=false;
for(let i=0;i<8;i++){
    const model=racers[3].clone();
    patrolRoot.add(model);
    cityPatrol.units.push({model,at:model.position,seen:0,dir:i%4<2?1:-1});
}
function clearPatrol(){
    const c=cityPatrol;
    c.target=c.nearest=null;c.rest=c.lock=0;c.range=Infinity;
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
    unit.model.rotation.set(0,ns?(unit.dir>0?0:Math.PI):-unit.dir*Math.PI/2,0);
}
function endChase(c,caught){
    if(caught){
        stopMotion();release();raceSound('caught');
        notify('Патруль остановил машину');
    }else notify('Погоня окончена');
    c.target.departing=true;
    c.target=null;c.rest=12;c.lock=0;
    for(const u of c.units)u.seen=0;
}
function cityWatch(dt){
    const c=cityPatrol;
    c.clock+=dt;c.rest=Math.max(0,c.rest-dt);
    c.nearest=null;c.range=Infinity;
    for(let i=0;i<c.units.length;i++){
        const u=c.units[i];
        if(u.departing){
            // Leave vertically before rejoining the pool out of sight.
            u.at.y+=dt*28;
            u.departing=pos.distanceToSquared(u.at)<190*190;
        }
        if(!u.departing && u!==c.target)cruiseUnit(u,i,c.clock);
        const d=pos.distanceTo(u.at);
        u.model.visible=d<190;
        if(!u.model.visible){u.seen=0;continue}
        if(d<c.range){c.range=d;c.nearest=u}
        if(!u.departing && !c.target){
            const speeding=speed*3.6>150 && d<66 && !c.rest && lineOfSight(u.at,pos);
            u.seen=speeding?u.seen+dt:0;
            if(u.seen>.42){
                c.target=u;u.lost=0;u.atSpeed=19;u.alert=1.35;
                raceSound('alert');notify('Погоня  ·  Превышение 150 км/ч');
            }
        }
    }
    const u=c.target;
    if(!u)return;
    const delta=chaseDelta.subVectors(pos,u.at),distance=delta.length();
    const clear=distance<180 && lineOfSight(u.at,pos);
    u.alert=Math.max(0,u.alert-dt);
    u.lost=clear?0:u.lost+dt;
    if(distance>155 || u.lost>3.1){endChase(c,false);return}
    if(clear && distance>6){
        u.atSpeed=Math.min(49,u.atSpeed+17*dt);
        const dir=delta.multiplyScalar(1/distance);
        u.at.addScaledVector(dir,Math.min(distance-6,dt*u.atSpeed));
        u.model.rotation.set(Math.asin(clamp(dir.y,-1,1)),-Math.atan2(dir.x,-dir.z),0,'YXZ');
    }
    c.lock=clamp(c.lock+dt*(clear && distance<15 && speed<36 && !u.alert?.28:-.46),0,1);
    if(c.lock>=1)endChase(c,true);
}
function showPatrol(){
    patrolRoot.visible=!flight && !observing;
    const c=cityPatrol;
    if(patrolRoot.visible && lookBack)rearCamera();
    for(const u of c.units)if(u.at.distanceToSquared(camera.position)<11)u.model.visible=false;
    patrolLight(patrolRoot.visible?(c.target||c.nearest)?.model:null);
    $('backView').hidden=!!flight;
}
function cityRadar(w,h,x,y,radius){
    if(flight)return;
    const c=cityPatrol;
    g.save();
    for(const u of c.units){
        if(!u.model.visible)continue;
        const rel=hudDelta.copy(u.at).sub(pos),a=Math.atan2(rel.x,-rel.z)-yaw;
        const d=Math.min(radius-5,Math.hypot(rel.x,rel.z)*radius/245);
        g.fillStyle=c.target===u?'#ff3b5f':'#88bcff';g.beginPath();
        g.arc(x+Math.sin(a)*d,y-Math.cos(a)*d,c.target===u?4:2.7,0,Math.PI*2);g.fill();
    }
    const target=c.target||c.nearest;
    if(target && (c.target || c.range<175)){
        const d=Math.round(target.at.distanceTo(pos));
        const msg=c.target?(c.lock>0?'ЗАХВАТ  '+Math.round(c.lock*100)+'%':'ПОГОНЯ  '+d+' М'):
            (c.rest?'ПАТРУЛЬ  ·  ОТБОЙ':'ПАТРУЛЬ  '+d+' М   /   150 КМ/Ч');
        g.fillStyle='#061320db';g.fillRect(w*.04-4,h*.235-16,192,25);
        g.fillStyle=c.target?'#ff8b89':'#a3d8ff';g.font='800 11px system-ui';g.textAlign='left';
        g.fillText(msg,w*.04,h*.235);
        if(c.target)g.fillRect(w*.04,h*.235+5,180*c.lock,3);
    }
    g.restore();
}
