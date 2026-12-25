const hud=$('hud'), g=hud.getContext('2d');
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const keys={}, pos=camera.position;
let yaw=0,speed=0,turn=0,thrust=0,count=0,paused=false,cell='',time=0,prev=0;
let pitch=-.105,lookId,lookY;
window.addEventListener('pointerdown',e=>{
    if(paused || e.target.closest('button,#stick'))return;
    lookId=e.pointerId;lookY=e.clientY;
});
window.addEventListener('pointermove',e=>{
    if(e.pointerId===lookId){
        pitch=clamp(pitch+(lookY-e.clientY)*.005,-1.18,.88);
        lookY=e.clientY;
    }
});
window.addEventListener('pointerup',e=>{if(lookId===e.pointerId)lookId=null});
let lastHud=-1,width,height,stickId,goal=new T.Vector3(), message=0;
function reset(){
    pos.set(0,83,0);goal.set(0,83,-290);
    pitch=-.105;yaw=speed=count=0;cell='';
}
reset();
try{
    const data=JSON.parse(localStorage.vesper1);
    if(data){seed=data.seed;pos.fromArray(data.pos);goal.fromArray(data.goal);yaw=data.yaw;count=data.count;}
}catch(e){}
function save(){
    try{localStorage.vesper1=JSON.stringify({seed,pos:pos.toArray(),goal:goal.toArray(),yaw,count});}catch(e){}
}
function release(){
    turn=thrust=0;stickId=null;$('knob').style.transform='';
    for(const k in keys)keys[k]=false;
}
window.suspendFlight=()=>{save();release();paused=true;$('menu').hidden=false;
    $('status').textContent='Код города '+seed+'   /   Колец пройдено '+count;};
$('pause').onclick=suspendFlight;
$('resume').onclick=()=>{paused=false;$('menu').hidden=true};
$('next').onclick=()=>{
    if(!confirm('Сгенерировать другой город? Текущий маршрут и счёт сбросятся.'))return;
    seed=Math.floor(Math.random()*999999);reset();save();$('resume').click();
};
window.onblur=release;
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendFlight()});
window.onkeydown=e=>{
    keys[e.code]=true;
    if(e.code==='Escape'&&!e.repeat)paused?$('resume').click():suspendFlight();
};
window.onkeyup=e=>keys[e.code]=false;
const stick=$('stick');
function drag(e){
    if(e.pointerId!==stickId)return;
    const r=stick.getBoundingClientRect();
    turn=clamp((e.clientX-r.left-r.width/2)/(r.width*.36),-1,1);
    thrust=clamp((r.top+r.height/2-e.clientY)/(r.height*.36),-1,1);
    $('knob').style.transform='translate('+turn*70+'%,'+(-thrust*70)+'%)';
}
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);drag(e)};
stick.onpointermove=drag;
stick.onlostpointercapture=e=>{if(e.pointerId===stickId){stickId=null;turn=thrust=0;$('knob').style.transform=''}};
for(const [id,key] of [['up','KeyE'],['down','KeyQ']]){
    $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);keys[key]=true};
    $(id).onlostpointercapture=()=>keys[key]=false;
}
function resize(){
    width=innerWidth;height=innerHeight;
    hud.width=width;hud.height=height;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,1350/width));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();
}
window.onresize=resize;resize();
const ring=new T.Mesh(new T.TorusGeometry(13,.65,6,48),new T.MeshBasicMaterial({color:0xffe477}));
scene.add(ring);
// Additive light halos on rooftop beacons.
const glowCanvas=document.createElement('canvas');
glowCanvas.width=glowCanvas.height=64;
const ctx=glowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
gradient.addColorStop(0,'#ffffffff');gradient.addColorStop(.15,'#ff254ba0');gradient.addColorStop(1,'#ff004400');
ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
const points=new T.BufferGeometry();
const halos=new T.Points(points,new T.PointsMaterial({size:15,map:new T.CanvasTexture(glowCanvas),
    blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
halos.frustumCulled=false;scene.add(halos);
function updateLights(){
    const coords=[];
    for(let i=0;i<towers.count;i++){
        if(params.getX(i)===1 && params.getY(i)<.22){
            towers.getMatrixAt(i,matrix);coords.push(...matrix.elements.slice(12,15));
        }
    }
    points.dispose();points.setAttribute('position',new T.Float32BufferAttribute(coords,3));
}
const cars=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),480);
cars.frustumCulled=false;scene.add(cars);
function vehicles(){
    cars.count=0;
    function part(x,y,z,w,h,d,c){
        matrix.makeScale(w,h,d).setPosition(x,y,z);
        cars.setMatrixAt(cars.count,matrix);
        cars.setColorAt(cars.count++,c);
    }
    const body=new T.Color(0x263254),lamp=new T.Color(0xbfffff),rear=new T.Color(0xff174f);
    for(let i=0;i<120;i++){
        const along=i%2,dir=i%4<2?1:-1;
        const axis=(along?pos.x:pos.z);
        const lane=(Math.round(axis/100)+(i%9)-4)*100+dir*6;
        const y=18+Math.floor(hash(i,21)*4)*24+along*8;
        const base=along?pos.z:pos.x;
        const t=hash(i,8)*900+time*dir*(23+hash(i,1)*18);
        const v=t-900*Math.round((t-base)/900);
        const x=along?lane:v,z=along?v:lane;
        part(x,y,z,along?3:7,1.9,along?7:3,body);
        for(const s of [-1,1])part(x+(along?0:s*dir*3.5),y,z+(along?s*dir*3.5:0),along?2.8:.4,.75,along?.4:2.8,s>0?lamp:rear);
    }
    cars.instanceMatrix.needsUpdate=cars.instanceColor.needsUpdate=true;
}
function move(dt){
    const steer=turn+(keys.KeyD?1:0)-(keys.KeyA?1:0);
    yaw+=steer*dt*1.6;
    speed+=(clamp(thrust+(keys.KeyW?1:0)-(keys.KeyS?1:0),-1,1)*58-speed)*(1-Math.exp(-dt*3.5));
    const dx=Math.sin(yaw)*speed*dt,dz=-Math.cos(yaw)*speed*dt;
    const y=clamp(pos.y+((keys.KeyE?1:0)-(keys.KeyQ?1:0))*dt*35,9,310);
    if(safe(pos.x,y,pos.z))pos.y=y;
    if(safe(pos.x+dx,pos.y,pos.z))pos.x+=dx;
    if(safe(pos.x,pos.y,pos.z+dz))pos.z+=dz;
    camera.rotation.set(pitch+Math.sin(time)*.003,-yaw,-steer*.075,'YXZ');
    sky.position.copy(pos);
    const cx=Math.floor(pos.x/100),cz=Math.floor(pos.z/100);
    if(cell!==cx+','+cz){
        cell=cx+','+cz;generate(cx,cz);updateLights();
        $('district').textContent=names[region(cx,cz)].toUpperCase();
        save();
    }
    if(goal.distanceTo(pos)<13){
        count++;message=time+1.6;
        const a=Math.round(yaw/(Math.PI/2))+Math.floor(hash(count,87)*3)-1;
        goal.set(Math.round(pos.x/100)*100+Math.round(Math.sin(a*Math.PI/2))*400,
            35+Math.floor(hash(count,42)*115),
            Math.round(pos.z/100)*100-Math.round(Math.cos(a*Math.PI/2))*400);
        save();
    }
    ring.position.copy(goal);ring.lookAt(pos);
}
function display(){
    const w=width,h=height;
    g.clearRect(0,0,w,h);
    const shade=g.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#03071ad9');shade.addColorStop(.24,'#05071a00');
    shade.addColorStop(.68,'#03071a00');shade.addColorStop(1,'#03071ade');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    g.strokeStyle='#92dfff40';g.lineWidth=.8;g.beginPath();
    for(let i=0;i<150;i++){
        const x=(i*173.89+time*17)%w,y=(i*357.73+time*(320+i))%h;
        g.moveTo(x,y);g.lineTo(x-1,y-7-i%11);
    }
    g.stroke();
    const delta=goal.clone().sub(pos),bearing=Math.atan2(delta.x,-delta.z)-yaw;
    const dir=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    const distance=Math.round(delta.length());
    const mark=goal.clone().project(camera);
    let x=clamp((mark.x+1)*w/2,36,w-36),y=clamp((1-mark.y)*h/2,85,h*.69);
    if(Math.abs(dir)>Math.PI/2){x=dir>0?w-36:36;y=h*.5}
    g.fillStyle='#ffea86';g.textAlign='center';g.font='bold 14px monospace';
    g.shadowColor='#080a23';g.shadowBlur=5;
    g.fillStyle='#070927bf';g.fillRect(x-35,y-24,70,21);
    g.fillStyle='#ffe582';
    g.fillText((x<=36?'◀ ':x>=w-36?'▶ ':'◇ ')+distance+'м',x,y-8);
    if(message>time)g.fillText('МАРШРУТ  +1',w/2,h*.33);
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
    g.fillStyle='#ffdd66';g.beginPath();g.arc(Math.sin(dir)*Math.min(r-5,distance*r/245),-Math.cos(dir)*Math.min(r-5,distance*r/245),3,0,7);g.fill();
    g.fillStyle='white';g.fillText('▲',0,5);g.restore();
    if(time-lastHud<.1)return;lastHud=time;
    $('route').textContent='◈ '+count+'   /   ЦЕЛЬ '+Math.round(goal.y)+' м';
    $('info').innerHTML='<small>ВЫСОТА '+Math.round(pos.y)+' М</small>'+Math.round(Math.abs(speed)*3.6)+' км/ч';
}
function frame(ms){
    const dt=Math.min(.06,(ms-prev)/1000);prev=ms;
    if(!paused){time+=dt;move(dt);vehicles();renderer.render(scene,camera);display()}
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
