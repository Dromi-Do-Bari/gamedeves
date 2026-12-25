// Alternate between lane assist and the city's world-space flight model.
// A projection is used for navigation and scenery only. A shortcut must
// actually reach the finish, regardless of the nearest point on the course.
const finishRadius=14;
function courseNavigation(t){
    const markers=[],probe=new T.Vector3(),vec=new T.Vector3();
    const end=t.sample(t.length,0,0,new T.Vector3());
    for(let d=0;d<t.length;d+=8)markers.push(t.sample(d,0,0,new T.Vector3()));
    markers.push(end);
    function nearest(p,out){
        let min=Infinity,at=0;
        for(let i=1;i<markers.length;i++){
            const a=markers[i-1],b=markers[i];
            vec.subVectors(b,a);
            const k=clamp(probe.subVectors(p,a).dot(vec)/vec.lengthSq(),0,1);
            const ds=probe.addScaledVector(vec,-k).lengthSq();
            if(ds<min){min=ds;at=(i-1)*8+k*(Math.min(t.length,i*8)-(i-1)*8)}
        }
        t.sample(at,0,0,out);
        return at;
    }
    return {end,nearest};
}
for(const t of courses)Object.assign(t,courseNavigation(t));
function newRoute(){
    return {open:false,shortcut:false,seek:false,edgeTime:0,joinDelay:0,
        anchor:new T.Vector3(),runMeters:0,claimed:new Set(),trail:[],trailAge:0};
}
function routeLabel(){
    const r=run,btn=$('detour');
    btn.hidden=!r || !['ready','run'].includes(r.phase);
    const label=!r?.open?'С ТРАССЫ':r.seek?'К ФИНИШУ':'К ТРАССЕ';
    if(btn.textContent!==label)btn.textContent=label;
    btn.classList.toggle('open',!!r?.open);
}
const hallPoint=new T.Vector3();
function inHall(mesh,x,y,z){
    return hallPoint.set(x,y,z).applyMatrix4(mesh.userData.worldToHall);
}
function navigable(x,y,z){
    if(!safe(x,y,z))return false;
    if(!run?.open)return true;
    for(let i=0;i<run.track.halls.length;i++){
        const m=concourses[i];
        if(Math.abs(x-m.position.x)>62 || Math.abs(z-m.position.z)>62)continue;
        const p=inHall(m,x,y,z);
        if(Math.abs(p.z)>hallDepth+2.7 || Math.abs(p.x)>15.8)continue;
        if(Math.abs(p.x)<clearSide && Math.abs(p.y)<clearUp)continue;
        if(p.y<81 || (p.y<122 && Math.abs(p.x)>8.1 && Math.abs(p.z)<12))return false;
    }
    return true;
}
function projectRoute(r){
    const a=r.anchor;
    r.d=r.track.nearest(pos,a);
    r.side=(pos.x-a.x)*Math.cos(a.heading)+(pos.z-a.z)*Math.sin(a.heading);
    r.up=pos.y-a.y;
}
function leaveCourse(r){
    stopCut(r);r.raid=null;r.spark=null;
    r.open=true;r.seek=false;r.edgeTime=0;
    r.launchD=r.d;r.launchDistance=Math.max(1,pos.distanceTo(r.track.end));
    motion.angular=0;motion.lateral=r.laneSpeed;motion.vertical=r.upSpeed;
    r.laneSpeed=r.upSpeed=r.twist=0;
    projectRoute(r);
    pitch=-.105;followSnap=true;
    routeLabel();lastHud=-1;
    notify('Свободный руль  ·  Лети к финишу');
}
function joinCourse(r){
    const a=r.anchor,t=r.track;
    if(pos.distanceToSquared(a)>95 || Math.abs(r.up)>5 || Math.abs(r.side)>8.5)return false;
    const inside=t.halls.find(h=>r.d>=h.front && r.d<h.exit);
    if(inside && (Math.abs(r.side)>clearSide || Math.abs(r.up)>clearUp))return false;
    r.side=clamp(r.side,-7.1,7.1);r.up=clamp(r.up,-4.45,4.45);
    r.open=r.seek=false;r.entered=!!inside;
    r.hall=t.halls.filter(h=>h.exit<r.d).length;
    r.next=t.gates.filter(g=>g.d<r.d).length;
    r.joinDelay=.7;r.edgeTime=0;r.trailAge=0;
    r.laneSpeed=r.upSpeed=motion.lateral=motion.angular=motion.vertical=0;
    t.sample(r.d,r.side,r.up,pos);yaw=pos.heading;lastPose.copy(pos);lastYaw=yaw;
    followSnap=true;routeLabel();notify('Автопилот трассы');lastHud=-1;
    return true;
}
function changeRoute(){
    const r=run;
    if(!r || paused || !['ready','run'].includes(r.phase))return;
    if(!r.open){leaveCourse(r);return}
    if(!r.seek && joinCourse(r))return;
    r.seek=!r.seek;routeLabel();
    notify(r.seek?'Подлети к голубому маркеру':'Курс на финиш');
}
$('detour').onclick=changeRoute;
function steerOff(r,steer,climb,dt,bend){
    r.joinDelay=Math.max(0,r.joinDelay-dt);
    const pushing=(Math.abs(steer)>.84 && steer*r.side>5.85) ||
        (Math.abs(climb)>.84 && climb*r.up>3.74);
    const exit=pushing && !r.entered && !r.joinDelay && !bend && speed>10;
    r.edgeTime=exit?r.edgeTime+dt:0;
    if(r.edgeTime>.18){
        r.track.sample(r.d,r.side,r.up,pos);yaw=pos.heading;
        leaveCourse(r);
    }
    return exit;
}
function routeProgress(r){
    if(!r.open)return r.d/r.track.length;
    return clamp(1-(1-r.launchD/r.track.length)*pos.distanceTo(r.track.end)/r.launchDistance,0,.999);
}
function flyRoute(r,dt,previous){
    r.shortcut=true;
    pilot(dt);
    if(speed<0)speed=0;
    if(motion.hit>.15){
        if(!r.hit)raceSound('hit');
        r.hit=Math.max(r.hit,motion.hit);r.clean=false;
        if(motion.hit>.5)r.boost=0;
    }
    projectRoute(r);
    // A projection jumping streets is not a gate crossing.
    if(r.anchor.distanceToSquared(pos)<95 && previous.d<r.d && r.d-previous.d<2){
        for(const h of r.track.halls){
            if(previous.d<h.front && r.d>=h.front && Math.abs(r.side)<clearSide && Math.abs(r.up)<clearUp)rewardHall(r,h);
        }
        for(const g of r.track.gates){
            if(previous.d<g.d && r.d>=g.d && Math.abs(r.side-g.side)<4)takeGate(r,g);
        }
    }
    if(r.seek)joinCourse(r);
}
function takeGate(r,gate){
    if(gate.hazard){
        if(Math.abs(r.side-gate.side)<3.35 && r.up<2.8 && r.up> -5.3){
            impact(r,.51);notify('Удар о заслон');return;
        }
        if(!r.open && !r.claimed.has(gate)){
            r.bonus+=10;r.charge+=12;notify('Чистый проход  +12%');r.claimed.add(gate);
        }
    }else if(!r.claimed.has(gate) && Math.abs(r.side-gate.side)<2.8 && Math.abs(r.up)<3.8){
        r.charge+=30;r.bonus+=10;r.claimed.add(gate);notify('Нитро  +30%');raceSound('gate');
    }
}
// Keep a short breadcrumb trail so a pursuing car follows a detour around
// buildings instead of jumping to the closest street on the marked course.
function rememberPath(r){
    const list=r.trail;
    if(!list.length || list[list.length-1].distanceToSquared(pos)>=4){
        const p=list.length>=114?list.shift():new T.Vector3();
        list.push(p.copy(pos));
    }
}
const behind=new T.Vector3();
function followTrail(r,car,meters,side){
    const list=r.trail;
    let a=pos;
    for(let i=list.length-1;i>=0;i--){
        const b=list[i],length=a.distanceTo(b);
        if(length>0 && meters<=length){
            car.position.lerpVectors(a,b,meters/length);
            const dir=behind.subVectors(a,b).normalize();
            const angle=Math.atan2(dir.x,-dir.z);
            const x=car.position.x+side*Math.cos(angle),z=car.position.z+side*Math.sin(angle);
            if(navigable(x,car.position.y+1,z))car.position.set(x,car.position.y+1,z);
            car.rotation.set(Math.asin(clamp(dir.y,-1,1)),-angle,0,'YXZ');
            return;
        }
        meters-=length;a=b;
    }
    car.position.copy(a);car.position.x+=side;car.position.z+=meters;
    car.rotation.set(0,0,0);
}
function directOpenRoute(r,dt){
    lightHalls(r,r.d);
    followCamera(dt);
    if(lookBack)rearCamera();
    if(r.phase==='outro' || r.phase==='result'){
        craft.visible=true;
        const angle=yaw+Math.min(r.shot,4.6)*.59;
        camera.position.copy(pos).add(new T.Vector3(-Math.sin(angle)*9,2.4,Math.cos(angle)*9));
        if(!navigable(camera.position.x,camera.position.y,camera.position.z))camera.position.copy(pos).y+=6;
        camera.lookAt(pos);sky.position.copy(camera.position);
    }
    for(let i=0;i<5;i++){
        const car=racers[i],b=r.opponents[i];
        if(b){
            const p=r.track.sample(b.d,b.side,b.up,car.position);
            car.visible=pos.distanceToSquared(p)<300*300 && b.d<r.track.length+80;
            car.rotation.set(p.slope,-p.heading,0,'YXZ');
        }else{
            car.visible=r.active;
            if(car.visible)followTrail(r,car,r.gap+(i-3)*6,i===3?-3:3);
        }
        if(car.visible && car.position.distanceToSquared(camera.position)<15)car.visible=false;
    }
    patrolLight(racers[3]);
    drawCourse(r);drawDamage(r);wakes.visible=false;
}
function rearCamera(){
    const x=pos.x+Math.sin(yaw)*8,z=pos.z-Math.cos(yaw)*8;
    craft.visible=navigable(x,pos.y+2.1,z);
    if(craft.visible)camera.position.set(x,pos.y+2.1,z);
    else camera.position.copy(pos);
    camera.lookAt(pos.x-Math.sin(yaw)*10,pos.y-.75,pos.z+Math.cos(yaw)*10);
    sky.position.copy(camera.position);
}
function showDestination(r,w,h){
    const target=r.seek?r.anchor:r.track.end;
    const delta=hudDelta.copy(target).sub(pos),bearing=Math.atan2(delta.x,-delta.z)-yaw;
    const az=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const mark=hudMark.copy(target).project(camera);
    let x=clamp((1+mark.x)*w/2,65,w-65),y=clamp((1-mark.y)*h/2,h*.33,h*.63);
    if(Math.abs(az)>Math.PI/2){x=az>0?w-65:65;y=h*.38}
    if(x<w*.29)y=Math.max(h*.55,y);
    if(x>w*.73)y=Math.min(h*.39,y);
    const label=r.seek?'ТРАССА':'ФИНИШ';
    const alt=Math.round(delta.y);
    const dir=az>.22?' →':az<-.22?'← ':'';
    g.save();g.textAlign='center';
    // Keep the label above the flight path and put a sight on the actual target.
    const color=r.seek?'#73ffed':'#ffe180';
    const tx=(1+mark.x)*w/2,ty=(1-mark.y)*h/2;
    if(Math.abs(az)<Math.PI/2 && tx>0 && tx<w && ty>0 && ty<h){
        g.strokeStyle=color;g.lineWidth=2;
        g.beginPath();g.arc(tx,ty,clamp(1700/delta.length(),6,26),0,Math.PI*2);g.stroke();
    }
    if(x>=w*.29 && x<=w*.73)y=clamp(y-21,h*(r.alert>0?.38:.32),h*.43);
    g.translate(x,y);
    g.fillStyle='#061320e8';g.fillRect(-53,-32,106,38);
    g.font='800 11px system-ui';g.fillStyle=color;
    g.fillText((az<0?dir:'')+label+(az>0?dir:''),0,-18);
    g.fillStyle='#fff';g.fillText(Math.round(delta.length())+' м   '+(alt>3?'↑ '+alt:alt< -3?'↓ '+(-alt):'◆'),0,-3);
    g.restore();
}
