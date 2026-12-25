// A single volumetric marker follows the active stop, independently of streamed chunks.
const beacon=new T.Group();
const beaconLight=new T.MeshBasicMaterial({color:0x79ffea});
const beaconBeam=new T.ShaderMaterial({
    uniforms:{tone:{value:new T.Color(0x79ffea)}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 tone; varying vec2 v;void main(){
        float fade=pow(1.-v.y,2.);
        float strips=.19+.18*step(.91,fract(v.x*16.));
        gl_FragColor=vec4(tone,fade*strips);
    }`
});
const beam=new T.Mesh(new T.CylinderGeometry(11,11,45,32,1,true),beaconBeam);
beam.position.y=22.5;
beacon.add(beam);
const beaconRings=[];
for(let i=0;i<3;i++){
    const hoop=new T.Mesh(new T.TorusGeometry(11,.25,5,48),beaconLight);
    hoop.rotation.x=Math.PI/2;
    beaconRings.push(hoop);
    beacon.add(hoop);
}
scene.add(beacon);
let docking=null,noticeUntil=0;
const waypoint=new T.Vector3();
function notify(text){
    $('notice').textContent=text;
    $('notice').hidden=false;
    noticeUntil=time+3;
}
function deliveryActive(){return !flight && !!career.job}
function updateLanding(){
    if(time>=noticeUntil || docking)$('notice').hidden=true;
    const active=deliveryActive();
    beacon.visible=active;
    ring.visible=!active;
    $('dispatch').hidden=!!flight;
    $('route').classList.toggle('delivery',active);
    if(!active){
        $('land').hidden=true;
        waypoint.copy(goal);
        return;
    }
    const stop=currentStop();
    waypoint.set(stop.x,stop.y,stop.z);
    const color=career.job.loaded?0xffbe52:0x69ffe5;
    beacon.position.set(stop.x,stop.y-4.5,stop.z);
    beaconLight.color.setHex(color);
    beaconBeam.uniforms.tone.value.copy(beaconLight.color);
    beaconRings[1].position.y=2+Math.sin(time*3)*.65;
    beaconRings[2].position.y=5+Math.sin(time*3)*.65;
    const advice=landingAdvice(pos,Math.hypot(speed,motion.lateral));
    $('land').hidden=advice===null;
    if(advice!==null)$('notice').hidden=true;
    $('land').disabled=!!advice || !!docking;
    $('land').textContent=docking?'Стыковка…':advice || 'ПОСАДКА';
}
function beginLanding(){
    if(paused || docking || !deliveryActive() || landingAdvice(pos,Math.hypot(speed,motion.lateral))!=='')return;
    release();stopMotion();
    const dest=career.job.to;
    const delta=career.job.loaded?0:Math.atan2(dest.x-waypoint.x,waypoint.z-dest.z)-yaw;
    docking={start:pos.clone(),end:waypoint.clone(),progress:0,startPitch:pitch,
        yaw,rotation:Math.atan2(Math.sin(delta),Math.cos(delta))};
    $('dispatch').disabled=true;
    $('notice').hidden=true;
}
$('land').onclick=beginLanding;
function approach(dt){
    docking.progress=Math.min(1,docking.progress+dt/1.35);
    const t=docking.progress, ease=t*t*(3-2*t);
    pos.lerpVectors(docking.start,docking.end,ease);
    yaw=docking.yaw+docking.rotation*ease;
    pitch=docking.startPitch*(1-ease)-.105*ease-.45*Math.sin(Math.PI*t);
    if(t<1)return;
    docking=null;
    release();
    $('dispatch').disabled=false;
    if(!career.job.loaded){
        career.job.loaded=true;
        const to=career.job.to;

        notify('Груз на борту · '+to.name);
    }else{
        const payment=settleOrder();
        notify('Доставлено　+'+payment+' кр.　·　Баланс '+career.credits+' кр.');
    }
    lastHud=-1;
    save();
}

// Give an altitude cue when a tall building hides the courier's direct route.
function obstacleAdvice(){
    const alertBox=$('alert');
    alertBox.hidden=true;
    if(!deliveryActive() || docking || paused)return;
    const dx=waypoint.x-pos.x,dz=waypoint.z-pos.z;
    const distance=Math.hypot(dx,dz);
    let clear=0;
    for(let d=5;d<Math.min(distance-32,135);d+=5){
        const x=pos.x+d*dx/distance,z=pos.z+d*dz/distance;
        if(!safe(x,pos.y,z)){
            const roof=block(Math.floor(x/100),Math.floor(z/100));
            const mast=!roof.port && Math.abs(roof.x-x)<10 && Math.abs(roof.z-z)<10;
            clear=Math.max(clear,roof.h+(mast?32:8),52);
        }
    }
    if(clear){
        alertBox.textContent='На пути здание · поднимитесь до '+clear+' м';
        alertBox.hidden=false;
    }
}
