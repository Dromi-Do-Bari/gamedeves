// Pursuit escalation counts time actually in sight. The pool of cruisers
// stays on the city grid, so radio calls never put a car on the player's tail.
const waves=[
    {name:'Патруль',at:0},
    {name:'Перехват',at:6},
    {name:'Кордон',at:13}
];
function resetWaves(c,wave){
    c.wave=wave;c.exposure=0;c.lost=0;c.dodged=0;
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
            speed*=.58;motion.lateral*=.58;motion.burst=0;
            damage(19,point);
            notify('ЭМИ  ·  Потеря тяги');
        }else if(offset<32){
            c.dodged++;soundFX('escape');notify('Обход кордона  ·  +35 при отрыве');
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
    uniforms:{clock:wetUniforms.clock},side:T.DoubleSide,transparent:true,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;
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
            gl_FragColor=vec4(c,1.);
        }`
}));
cordon.add(curtain);
function drawCordon(c){
    const b=c.barrier;
    cordon.visible=!!b;
    if(!b)return;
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
    const tip=pass?'ВЫСОТА ОК':dir+' '+Math.ceil(7-Math.abs(dy))+' м';
    g.fillText('ЭМИ　'+Math.ceil(b.distance)+' м　/　'+tip,w*.5,y+1);
    g.restore();
}
