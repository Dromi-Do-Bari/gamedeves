// A transmitting copy keeps the velocity it had at launch. Banking away,
// changing altitude or bleeding speed can all separate the two signatures.
const decoy={
    at:new T.Vector3(),v:new T.Vector3(),age:0,active:false,cooldown:0,split:0,
    gap:0,range:32,hold:.85,life:4
};
const echoHull=new T.Mesh(craft.geometry,new T.ShaderMaterial({
    uniforms:{clock:wetUniforms.clock,opacity:{value:0}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
    varying float rim;
    void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    varying float rim;
    uniform float clock,opacity;
    void main(){
        float line=step(.51,fract(gl_FragCoord.y*.25-clock*3.));
        vec3 glow=mix(vec3(.015,.39,.9),vec3(.21,1.,.75),line);
        gl_FragColor=vec4(glow,opacity*(.14+.26*line+.54*rim*rim));
    }`
}));
echoHull.scale.copy(craft.scale);echoHull.visible=false;scene.add(echoHull);
function stopEcho(){
    decoy.active=echoHull.visible=false;
    decoy.age=decoy.split=decoy.gap=0;
}
function rechargeEcho(seconds){
    decoy.cooldown=Math.max(0,decoy.cooldown-seconds);
}
function launchEcho(){
    if(paused || run || lesson.active || !cityPatrol.target || decoy.active || decoy.cooldown>0)return;
    const d=decoy,thrust=Math.max(52,speed+6);
    d.active=true;d.cooldown=career.channel===1?15:20;
    d.at.copy(pos);
    d.v.set(Math.sin(yaw)*thrust,pos.y<286?4:-4,-Math.cos(yaw)*thrust);
    echoHull.geometry=craft.geometry;
    echoHull.rotation.set(.075,-yaw,motion.bank,'YXZ');
    cityPatrol.lock=Math.max(0,cityPatrol.lock-.45);
    lastHud=-1;
    soundFX('echo');
    notify('ЭХО　/　Смени высоту или тормози');
}
$('echoBtn').onpointerdown=launchEcho;
function moveEcho(dt){
    const d=decoy;
    rechargeEcho(dt);
    if(!d.active)return;
    d.age+=dt;
    d.at.addScaledVector(d.v,dt);
    if(!safe(d.at.x,d.at.y,d.at.z,1.3,.7) || d.age>=d.life){
        stopEcho();notify('Эхо погасло　/　Занос ускорит заряд');
        return;
    }
    d.gap=d.at.distanceTo(pos);
    d.split=d.gap>=d.range?d.split+dt:0;
}
function paintEcho(){
    const active=!!cityPatrol.target && !lesson.active && !run && !observing;
    const button=$('echoBtn');
    if(button.hidden===active){
        button.hidden=!active;
        document.body.classList.toggle('has-echo',active);
        pedalBounds=null;
    }
    const d=decoy;
    echoHull.visible=active && d.active;
    if(!active)return;
    if(d.active){
        echoHull.position.copy(d.at);
        echoHull.material.uniforms.opacity.value=Math.min(1,d.age*7,(d.life-d.age)*4);
    }
    const state=d.active?'live':d.cooldown?'empty':'ready';
    const word=d.active?'В ЭФИРЕ':d.cooldown?Math.ceil(d.cooldown)+' с':'ГОТОВО';
    if(button.className!==state)button.className=state;
    if($('echoState').textContent!==word)$('echoState').textContent=word;
}
function echoMeter(w,h){
    const d=decoy;
    if(!d.active)return;
    const acquired=d.gap>=d.range,x=w*.5,span=Math.min(205,w*.31),y=h*.695;
    g.save();
    g.fillStyle='#080822ed';g.fillRect(x-span*.5-5,y-15,span+10,28);
    g.font='900 12px system-ui';g.fillStyle=acquired?'#e7ff42':'#65ffed';
    g.textAlign='center';
    g.fillText(acquired?'ДЕРЖИ ДИСТАНЦИЮ':'ЭХО   '+Math.floor(d.gap)+' / '+d.range+' м',x,y,span);
    g.fillRect(x-span*.5,y+5,span*(acquired?d.split/d.hold:d.gap/d.range),3);
    g.restore();
}
