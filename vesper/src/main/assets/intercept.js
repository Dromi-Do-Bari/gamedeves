// Escalate only while observed. The grid patrols and the responding fleet
// share the same pursuit, collision, visibility and escape rules.
const waves=[
    {name:'Патруль',at:0},
    {name:'Перехват',at:1.25},
    {name:'Кордон',at:5.5}
];
function resetWaves(c,wave){
    c.wave=wave;c.exposure=0;c.requestAt=0;c.speeding=0;c.lost=0;c.dodged=0;
    c.barrier=null;c.nextBlock=0;c.blocks=0;
}
resetWaves(cityPatrol,0);
function updateWaves(c,dt){
    let lost=Infinity;
    for(const u of c.crew)lost=Math.min(lost,u.lost);
    c.lost=lost;
    if(!lost)c.exposure+=dt;
    const next=waves[c.wave];
    if(next && c.exposure>=next.at){
        c.wave++;soundFX('alert');
        notify('Волна '+c.wave+'  ·  '+next.name);
    }
    if(!lost && c.joined<c.wave && c.duration>=c.requestAt){
        c.requestAt=c.duration+.25;
        callUnit(c);
    }
    if(c.wave===3 && !lost && !c.barrier && c.duration>=c.nextBlock)deployBlock(c);
    if(c.barrier)crossBlock(c);
}
// A finite, stationary EMP curtain across a clear straight. There is always
// time to take a side street and space above or below the marked field.
const barrierCenter=new T.Vector3(),barrierSide=new T.Vector3(),barrierProbe=new T.Vector3();
function deployBlock(c){
    c.nextBlock=c.duration+.3;
    if(speed<30 || Math.abs(motion.angular)>.38 || motion.slide>.15)return;
    const heading=Math.round(yaw/(Math.PI/2))*Math.PI/2;
    if(Math.abs(heading-yaw)>.14)return;
    const fx=Math.round(Math.sin(heading)),fz=-Math.round(Math.cos(heading));
    const across=fx?pos.z:pos.x,street=Math.round(across/100)*100;
    if(Math.abs(street-across)>9)return;
    const distance=Math.max(210,groundSpeed()*3.4);
    const y=clamp(pos.y,17,302);
    barrierCenter.set(fx?pos.x+fx*distance:street,y,fz?pos.z+fz*distance:street);
    if(Math.abs(y-pos.y)>6 || !lineOfSight(pos,barrierCenter))return;
    // Check both pylons and the space between them, including the bridge deck.
    for(let i=-1;i<=1;i++){
        barrierProbe.copy(barrierCenter);
        barrierProbe.y+=i*5.5;
        barrierSide.copy(barrierProbe);barrierSide.x+=fz*10;barrierSide.z-=fx*10;
        barrierProbe.x-=fz*10;barrierProbe.z+=fx*10;
        if(!lineOfSight(barrierSide,barrierProbe))return;
    }
    c.blocks++;
    c.barrier={at:barrierCenter.clone(),fx,fz,heading,distance,previous:distance,age:c.duration};
    c.nextBlock=c.duration+13;
    soundFX('alert');
}
// A pulse arms just this field. The sweep below still determines whether
// the pilot really flew through it, skirted it or missed it entirely.
function canInvert(b){
    return b.distance>0 && b.distance<=100 && Math.abs(pos.y-b.at.y)<=6 &&
        Math.abs((b.at.x-pos.x)*b.fz-(b.at.z-pos.z)*b.fx)<=9 &&
        speed*(Math.sin(yaw)*b.fx-Math.cos(yaw)*b.fz)>0;
}
function invertCordon(){
    const b=cityPatrol.barrier;
    if(paused || !b || b.inverted || !canInvert(b))return;
    b.inverted=true;lastHud=-1;
    soundFX('echo');
}
$('pulse').onpointerdown=invertCordon;
function showPulse(b){
    const button=$('pulse');
    if(button.hidden===!!b){
        button.hidden=!b;
        document.body.classList.toggle('blocked',!!b);
        pedalBounds=null;
    }
    if(!b)return;
    const state=b.inverted?'used':canInvert(b)?'ready':'';
    if(state!==button.className)button.className=state;
    instrument('pulseTip',b.inverted?'ОТКРЫТО':state?'ЖМИ!':b.distance>100?'СО 100 М':'В ЦЕНТР');
}
function crossBlock(c){
    const b=c.barrier;
    const dx=b.at.x-pos.x,dz=b.at.z-pos.z;
    b.distance=dx*b.fx+dz*b.fz;
    const side=Math.abs(dx*b.fz-dz*b.fx);
    if(b.distance<=0 && b.previous>0){
        // Use the crossing point even when the boost covers most of a metre per tick.
        const f=b.previous/(b.previous-b.distance);
        const point=barrierProbe.lerpVectors(lastPose,pos,f);
        const offset=Math.abs((b.at.x-point.x)*b.fz-(b.at.z-point.z)*b.fx);
        if(offset<=9 && Math.abs(b.at.y-point.y)<=6){
            if(b.inverted){
                b.success=true;motion.burst=1.5;c.dodged++;rechargeEcho(7);
                soundFX('boost');notify('Импульс  ·  Рывок');
            }else{
                speed*=.58;motion.lateral*=.58;motion.burst=0;
                damage(19,point);
                notify('ЭМИ  ·  Потеря тяги');
            }
        }else if(offset<32){
            c.dodged++;rechargeEcho(7);soundFX('escape');notify('Обход кордона  ·  +35 при отрыве');
        }
        c.barrier=null;
    }else if(side>56 || b.distance>360 || c.duration-b.age>8)c.barrier=null;
    b.previous=b.distance;
}

// One draw for the emitter bodies, one for the scrolling warning field.
const cordon=new T.Group();
cordon.visible=false;patrolRoot.add(cordon);
const emitters=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),36);
emitters.count=0;
function emitterPart(x,y,z,w,h,d,color){
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    emitters.setMatrixAt(emitters.count,matrix);
    emitters.setColorAt(emitters.count++,new T.Color(color));
}
for(const s of [-1,1]){
    const x=s*9.5;
    emitterPart(x,0,0,.85,12.7,.64,0x1d2837);
    emitterPart(x-s*.31,0,0,.21,12.4,.74,0xffcf61);
    for(const sign of [-1,1]){
        const y=sign*5.5;
        emitterPart(x,y,0,1.52,1.88,1.4,0x17233c);
        emitterPart(x,y,0,1.63,.43,1.45,s<0?0xff3048:0x398bff);
        emitterPart(x+s*.91,y-.24,0,.72,1.1,1.3,0x536076);
        emitterPart(x+s*.91,y-.24,0,.75,.14,1.36,0x99faff);
    }
    for(let j=-2;j<=2;j++)emitterPart(x,j*1.67,0,.92,.16,.75,0xff9140);
}
cordon.add(emitters);
const curtain=new T.Mesh(new T.PlaneGeometry(18,12),new T.ShaderMaterial({
    uniforms:{clock:wetUniforms.clock,inverted:{value:false}},side:T.DoubleSide,transparent:true,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;uniform bool inverted;
        void main(){
            vec2 p=v-.5;
            float edge=step(.462,abs(p.y));
            float band=step(.54,fract((p.x+p.y*.47)*11.-clock*.6));
            float scan=pow(.5+.5*cos(p.y*69.-clock*4.),9.);
            float pulse=.5+.5*sin(clock*7.);
            float arrow=1.-smoothstep(.028,.046,abs(abs(fract(p.x*3.+.5)-.5)*.51+p.y-.11));
            vec3 c=vec3(1.,.23,.035)*(.21+.08*pulse+.19*scan);
            c+=vec3(1.,.64,.18)*edge*(.23+.82*band);
            c+=vec3(1.,.93,.48)*arrow*(.8+.2*pulse);
            if(inverted)c=vec3(.06,.98,.91)*(.12+edge+arrow+scan*.2);
            gl_FragColor=vec4(c,1.);
        }`
}));
cordon.add(curtain);
function drawCordon(c){
    const b=c.barrier;
    showPulse(b);cordon.visible=!!b;
    if(!b)return;
    curtain.material.uniforms.inverted.value=!!b.inverted;
    cordon.position.copy(b.at);cordon.rotation.y=-b.heading;
}
function markCordon(c,w,h){
    const b=c.barrier;
    if(!b || lookBack)return;
    const dy=b.at.y-pos.y;
    const pass=Math.abs(dy)>6;
    const dir=dy>0?'↓':'↑';
    const y=h*.247;
    g.save();
    g.fillStyle='#061320ef';g.fillRect(w/2-106,y-16,212,25);
    g.font='900 12px system-ui';g.textAlign='center';
    g.fillStyle=pass?'#70ffdc':'#ffd584';
    const tip=b.inverted?'ПРОХОД':pass?'ВЫСОТА ОК':dir+' '+Math.ceil(7-Math.abs(dy))+' м';
    g.fillText('ЭМИ　'+Math.ceil(b.distance)+' м　/　'+tip,w*.5,y+1);
    g.restore();
}

// A reserve arrives ahead on an unobstructed approach. It never relocates a
// patrol the pilot can already see. Police still obey acceleration and range.
const approachPoint=new T.Vector3(),approachVector=new T.Vector3();
function callUnit(c,manual=false){
    const u=c.units.find(u=>u.reserve && !u.departing && !c.crew.includes(u));
    if(!u)return false;
    const dx=Math.sin(yaw),dz=-Math.cos(yaw);
    const side=c.joined===2?-1:1;
    for(const angle of [0,.45,-.45,1.57,-1.57,Math.PI]){
        const x=Math.sin(yaw+angle),z=-Math.cos(yaw+angle);
        for(const range of [108,78,52]){
            const p=approachPoint.set(pos.x+range*x-8*z*side,clamp(pos.y+3,12,307),pos.z+range*z+8*x*side);
            if(!safe(p.x,p.y,p.z,3,1.7) || !lineOfSight(pos,p))continue;
            u.at.copy(p);
            u.model.visible=true;
            u.velocity.set(12*dx+2*side*dz,-1,12*dz-2*side*dx);
            u.model.rotation.set(0,-yaw,0);
            dispatchUnit(c,u,false);
            u.alert=1.22;
            c.target=u;c.range=pos.distanceTo(u.at);
            if(manual)notify('Вызов принят  ·  Уходи от патруля');
            return true;
        }
    }
    return false;
}
function watchSpeed(c,dt){
    if(c.crew.length || c.rest || groundSpeed()*3.6<=150){
        c.speeding=0;return;
    }
    c.speeding+=dt;
    if(c.speeding>=3.25 && !callUnit(c))c.speeding=3;
}
function challenge(){
    const c=cityPatrol;
    if(c.target || lesson.active)return;
    if(paused)resumeFlight();
    if(callUnit(c,true)){
        c.rest=0;c.exposure=waves[1].at;
        updateWaves(c,0);
        notify('Перехват  ·  Оторвись на 155 м');
    }else notify('Вылети на открытую улицу');
}
$('challenge').onclick=challenge;

// Mark the actual flanker, even if a closer cruiser wins the radar arrow.
function markFlanker(c,w,h){
    const u=c.crew.find(car=>car.role===1 && !car.lost);
    if(!u)return;
    const d=pos.distanceTo(u.at);
    const p=approachVector.copy(u.at);p.y+=2.3;p.project(camera);
    if(p.z>1 || p.z<0 || Math.abs(p.x)>.85 || Math.abs(p.y)>.68 || d<8)return;
    const x=(p.x+1)*w*.5,y=(1-p.y)*h*.5;
    g.save();g.translate(x,y);
    g.strokeStyle='#ff546e';g.lineWidth=2;
    g.beginPath();g.moveTo(-6,-8);g.lineTo(0,-3);g.lineTo(6,-8);g.stroke();
    if(!c.barrier && y>h*.31){
        g.textAlign='center';g.fillStyle='#280820ec';g.fillRect(-53,-29,106,17);
        g.fillStyle='#ff9bad';g.font='800 10px system-ui';g.fillText('ПЕРЕХВАТ  '+Math.round(d)+' м',0,-17);
    }
    g.restore();
}
