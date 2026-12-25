const hud=$('hud'), g=hud.getContext('2d');
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const keys={}, pos=new T.Vector3();
let yaw=0,speed=0,turn=0,count=0,paused=false,cell='',time=0,prev=0;
let pitch=-.105,lookId,lookY;
window.addEventListener('pointerdown',e=>{
    if(paused || docking || e.target.closest('button,#zone'))return;
    lookId=e.pointerId;lookY=e.clientY;
});
window.addEventListener('pointermove',e=>{
    if(e.pointerId===lookId){
        pitch=clamp(pitch+(lookY-e.clientY)*.005,-1.18,.88);
        lookY=e.clientY;
    }
});
window.addEventListener('pointerup',e=>{if(lookId===e.pointerId)lookId=null});
let reverseDelay=0;
let lastHud=-1,width,height,stickId,goal=new T.Vector3(), message=0;
function reset(){
    pos.set(0,83,0);goal.set(0,83,-290);
    pitch=-.105;yaw=speed=count=0;cell='';
    stopMotion();lastPose.copy(pos);lastYaw=yaw;
}
reset();
try{
    const data=JSON.parse(localStorage.vesper1);
    if(data){seed=data.seed;pos.fromArray(data.pos);goal.fromArray(data.goal);yaw=data.yaw;count=data.count;Object.assign(career,data.career);}
}catch(e){}
// The sprint temporarily borrows the camera. Never overwrite the free-flight save.
let flight=null,elapsed=0,running=false,best=0;
const course=[[0,83,-290],[300,110,-300],[300,60,-600],[0,90,-600],[0,130,-1000]];
function toggleRace(){
    if(flight){
        pos.copy(flight.pos);goal.copy(flight.goal);
        ({count,yaw,pitch}=flight);
        flight=null;cell='';stopMotion();
    }else{
        save();
        flight={pos:pos.clone(),goal:goal.clone(),yaw,pitch,count};
        reset();elapsed=0;running=false;
        try{best=Number(localStorage['sprint5:'+seed])||0}catch(e){best=0}
    }
    message=0;lastHud=-1;followSnap=true;release();$('resume').click();
}
$('race').onclick=toggleRace;
function finish(){
    const record=!best || elapsed<best;
    if(record){
        best=elapsed;
        try{localStorage['sprint5:'+seed]=best}catch(e){}
    }
    const result=(record?'Новый рекорд':'Финиш')+' · '+elapsed.toFixed(2)+' с   /   Лучшее '+best.toFixed(2)+' с';
    toggleRace();suspendFlight();
    $('status').textContent=result;
    $('resume').textContent='Свободный полёт';
}
function save(){
    if(flight)return;
    try{localStorage.vesper1=JSON.stringify({seed,pos:pos.toArray(),goal:goal.toArray(),yaw,count,career});}catch(e){}
}
function release(){
    center();lookId=null;reverseDelay=0;pedals.clear();
    for(const id of ['gas','brake'])$(id).classList.remove('held');
    for(const k in keys)keys[k]=false;
}
window.suspendFlight=()=>{
    save();release();paused=true;
    document.body.classList.remove('in-panel');
    $('alert').hidden=true;
    $('terminal').hidden=true;
    $('menu').hidden=false;
    $('land').hidden=$('notice').hidden=true;
    $('desk').hidden=!!flight || !!docking;
    $('race').hidden=!!docking;
    $('race').textContent=flight?'Выйти из спринта':'Спринт';
    $('resume').textContent='Продолжить';
    $('next').hidden=!!flight || !!docking;
    $('status').textContent='Код города '+seed+'   /   Колец пройдено '+count;
};
$('pause').onclick=suspendFlight;
function resumeFlight(){
    document.body.classList.remove('in-panel');
    remainder=0;lastPose.copy(pos);lastYaw=yaw;
    paused=false;prev=performance.now();
    $('menu').hidden=$('terminal').hidden=true;
    lastHud=-1;
}
$('resume').onclick=resumeFlight;
$('next').onclick=()=>{
    if(!confirm('Сгенерировать другой город? Маршрут и текущий заказ сбросятся. Кредиты и улучшения останутся.'))return;
    career.job=null;seed=Math.floor(Math.random()*999999);reset();followSnap=true;save();$('resume').click();
};
window.onblur=release;
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendFlight()});
window.onkeydown=e=>{
    if(!paused && !docking)keys[e.code]=true;
    if(e.code==='KeyC' && !e.repeat)setView(!chase);
    if(e.code==='Space' && !e.repeat){e.preventDefault();beginLanding()}
    if(e.code==='KeyJ' && !e.repeat && !flight && !docking)paused?resumeFlight():openTerminal();
    if(e.code==='Escape'&&!e.repeat)paused?$('resume').click():suspendFlight();
};
window.onkeyup=e=>keys[e.code]=false;
const zone=$('zone'),wheel=$('wheel');
let originX,originY,lift=0;
function axis(delta){
    const range=clamp(height*.14,38,86);
    return Math.sign(delta)*clamp((Math.abs(delta)-7)/(range-7),0,1);
}
function drag(e){
    if(e.pointerId!==stickId)return;
    turn=axis(e.clientX-originX);
    lift=axis(originY-e.clientY);
    $('rim').setAttribute('transform','rotate('+turn*68+' 80 80)');
    $('knob').setAttribute('cy',80-lift*46);
}
zone.onpointermove=drag;
zone.onpointerdown=e=>{
    if(paused || docking || stickId!=null)return;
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
const pedals=new Map();
for(const id of ['gas','brake']){
    const button=$(id);
    button.onpointerdown=e=>{
        if(paused || docking || pedals.has(id))return;
        pedals.set(id,e.pointerId);
        button.setPointerCapture(e.pointerId);
        button.classList.add('held');
    };
    button.onlostpointercapture=e=>{
        if(pedals.get(id)!==e.pointerId)return;
        pedals.delete(id);button.classList.remove('held');
        if(id==='brake')reverseDelay=0;
    };
}
function level(key){return flight?0:career[key]}
function resize(){
    width=innerWidth;height=innerHeight;
    hud.width=width;hud.height=height;
    sizeTargets();
    camera.aspect=width/height;camera.updateProjectionMatrix();
}
window.onresize=resize;
const ring=new T.Mesh(new T.TorusGeometry(13,.65,6,48),new T.MeshBasicMaterial({color:0xffe477}));
scene.add(ring);
// Additive light halos on rooftop beacons.
const glowCanvas=document.createElement('canvas');
glowCanvas.width=glowCanvas.height=64;
const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
gradient.addColorStop(0,'#ffffffff');gradient.addColorStop(.15,'#ff254ba0');gradient.addColorStop(1,'#ff004400');
ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
const points=new T.BufferGeometry();
const halos=new T.Points(points,new T.PointsMaterial({size:9,map:new T.CanvasTexture(glowCanvas),
    blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
halos.frustumCulled=false;scene.add(halos);
const beacons=new T.BufferAttribute(new Float32Array(225*3),3);
points.setAttribute('position',beacons);
function updateLights(){
    beacons.array.set(streetLights);beacons.needsUpdate=true;
    points.setDrawRange(0,streetLights.length/3);
}
// Fixed world-space lanes. Recycle a car only after it has left the visible corridor.
const cars=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),720);
cars.frustumCulled=false;scene.add(cars);
const trafficPaint=[0x304668,0x76505b,0x707a8b,0x475179].map(c=>new T.Color(c));
const headlights=new T.Color(0xcdffff),tailLights=new T.Color(0xff1837),windscreen=new T.Color(0x101a28);
const lights=new T.BufferGeometry();
const lightsPosition=new T.BufferAttribute(new Float32Array(144*6),3);
const lightsColor=new T.BufferAttribute(new Float32Array(144*6),3);
lights.setAttribute('position',lightsPosition);lights.setAttribute('color',lightsColor);
const lampGlow=glowCanvas.cloneNode();
const lg=lampGlow.getContext('2d'),fade=lg.createRadialGradient(32,32,0,32,32,32);
fade.addColorStop(0,'#fff');fade.addColorStop(.21,'#ffffff8a');fade.addColorStop(1,'#ffffff00');
lg.fillStyle=fade;lg.fillRect(0,0,64,64);
const lamps=new T.Points(lights,new T.PointsMaterial({size:7,map:new T.CanvasTexture(lampGlow),
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
lamps.frustumCulled=false;scene.add(lamps);
function carPart(x,y,z,w,h,d,c){
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    cars.setMatrixAt(cars.count,matrix);
    cars.setColorAt(cars.count++,c);
}
function vehicles(){
    cars.count=0;
    let light=0;
    const radius=quality===1?2:4;
    for(let along=0;along<2;along++){
        const axis=along?pos.x:pos.z;
        const base=along?pos.z:pos.x;
        const center=Math.round(axis/100);
        for(let lane=center-radius;lane<=center+radius;lane++)for(let j=0;j<8;j++){
            const id=j+along*8,dir=j%2?1:-1;
            const path=lane*100+dir*6;
            const t=hash(lane,id,35)*800+time*dir*(23+hash(lane,id,37)*21);
            const v=t-800*Math.round((t-base)/800);
            const x=along?path:v,z=along?v:path;
            const height=19+Math.floor(j/2)*24+along*8;
            // Traffic yields above the player, with a continuous falloff at 32 m.
            const gap=(x-pos.x)**2+(z-pos.z)**2;
            const proximity=Math.max(0,1-gap/1024);
            const y=height+proximity*proximity*8*Math.exp(-((pos.y-height)**2)/54);
            carPart(x,y,z,along?2.65:6,.96,along?6:2.65,trafficPaint[(j+lane)&3]);
            carPart(x,y+.74,z,along?2.1:3.6,.64,along?3.6:2.1,windscreen);
            for(let s=-1;s<=1;s+=2){
                const ax=x+(along?0:s*dir*3),az=z+(along?s*dir*3:0);
                const tint=s>0?headlights:tailLights;
                carPart(ax,y,az,along?2.44:.21,.28,along?.21:2.44,tint);
                lightsPosition.setXYZ(light,ax,y,az);
                lightsColor.setXYZ(light++,tint.r,tint.g,tint.b);
            }
        }
    }
    lights.setDrawRange(0,light);
    lightsColor.needsUpdate=lightsPosition.needsUpdate=true;
    cars.instanceMatrix.needsUpdate=cars.instanceColor.needsUpdate=true;
}
function move(dt){
    if(docking)approach(dt);
    else pilot(dt);
    const cx=Math.floor(pos.x/100),cz=Math.floor(pos.z/100);
    if(cell!==cx+','+cz){
        cell=cx+','+cz;generate(cx,cz);updateLights();
        $('district').textContent=names[region(cx,cz)].toUpperCase();
        save();
    }
    if(!deliveryActive() && goal.distanceTo(pos)<13){
        count++;message=time+1.6;
        if(flight){
            if(count===course.length){finish();return}
            goal.fromArray(course[count]);
        }else{
            const a=Math.round(yaw/(Math.PI/2))+Math.floor(hash(count,87)*3)-1;
            goal.set(Math.round(pos.x/100)*100+Math.round(Math.sin(a*Math.PI/2))*400,
                35+Math.floor(hash(count,42)*115),
                Math.round(pos.z/100)*100-Math.round(Math.cos(a*Math.PI/2))*400);
            save();
        }
    }

}
const hudDelta=new T.Vector3(),hudMark=new T.Vector3();
function display(){
    const w=width,h=height;
    g.clearRect(0,0,w,h);
    const shade=g.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#03071ad9');shade.addColorStop(.24,'#05071a00');
    shade.addColorStop(.68,'#03071a00');shade.addColorStop(1,'#03071ade');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    const delta=hudDelta.copy(waypoint).sub(pos),bearing=Math.atan2(delta.x,-delta.z)-yaw;
    const dir=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const distance=Math.round(delta.length());
    const mark=hudMark.copy(waypoint).project(camera);
    let x=clamp((mark.x+1)*w/2,36,w-36),y=clamp((1-mark.y)*h/2,85,h*.69);
    if(Math.abs(dir)>Math.PI/2){x=dir>0?w-36:36;y=h*.5}
    g.fillStyle='#ffea86';g.textAlign='center';g.font='bold 14px monospace';
    g.shadowColor='#080a23';g.shadowBlur=5;
    g.fillStyle='#070927bf';g.fillRect(x-35,y-24,70,21);
    g.fillStyle=deliveryActive() && !career.job.loaded?'#75ffe1':'#ffe582';
    g.fillText((x<=36?'◀ ':x>=w-36?'▶ ':'◇ ')+distance+'м',x,y-8);
    if(!deliveryActive() && message>time)g.fillText('МАРШРУТ  +1',w/2,h*.33);
    g.shadowBlur=0;
    // Heading-up radar of the surrounding city blocks.
    const r=Math.min(46,h*.105);
    g.save();g.translate(w-r-22,h*.22+r*.6);
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle='#071328bb';g.fill();
    g.strokeStyle='#85ffff99';g.stroke();g.clip();
    g.save();g.rotate(-yaw);g.scale(r/245,r/245);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const b=block(i+Math.floor(pos.x/100),j+Math.floor(pos.z/100));
        if(!b.water){
            g.fillStyle=b.h>pos.y?'#ec709b':'#397394';
            g.fillRect(b.x-pos.x-b.w/2,b.z-pos.z-b.d/2,b.w,b.d);
        }
    }
    g.restore();
    g.fillStyle='#ffdd66';g.beginPath();g.arc(Math.sin(dir)*Math.min(r-5,Math.hypot(delta.x,delta.z)*r/245),-Math.cos(dir)*Math.min(r-5,Math.hypot(delta.x,delta.z)*r/245),3,0,7);g.fill();
    g.fillStyle='white';g.fillText('▲',0,5);g.restore();
    if(time-lastHud<.1)return;lastHud=time;
    obstacleAdvice();
    if(deliveryActive()){
        const deltaY=Math.round(waypoint.y-pos.y);
        const guide=!$('alert').hidden?'Цель '+waypoint.y+' м':deltaY>0?'↑ '+deltaY+' м':deltaY<0?'↓ '+(-deltaY)+' м':'На высоте';
        $('route').innerHTML='<small>'+(career.job.loaded?'ДОСТАВИТЬ':'ЗАБРАТЬ')+'　'+guide+'</small>'+currentStop().name;
    }else $('route').textContent=(flight?count+'/5   '+(running?elapsed.toFixed(1)+' с':'СТАРТ'):'◈ '+count)+'   /   ЦЕЛЬ '+Math.round(goal.y)+' м';
    const readout='<small>ВЫСОТА '+Math.round(pos.y)+' М</small>'+(speed<-.1?'R  ':'')+Math.round(Math.hypot(speed,motion.lateral)*3.6)+' км/ч';
    if($('info').innerHTML!==readout)$('info').innerHTML=readout;
}
function frame(ms){
    const delta=prev?Math.max(0,(ms-prev)/1000):tick;
    prev=ms;
    if(!paused){
        advance(delta);
        if(!paused){
            followCamera(delta);
            ring.position.copy(goal);ring.lookAt(camera.position);
            updateLanding();
            vehicles();
            renderCity(delta);
            display();
        }
    }
    requestAnimationFrame(frame);
}
window.addEventListener('DOMContentLoaded',()=>{
    lastPose.copy(pos);lastYaw=yaw;
    move(0);
    resize();
    requestAnimationFrame(frame);
});
