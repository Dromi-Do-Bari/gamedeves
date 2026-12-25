// Cars, their lights and the course all occupy the city in world space.
// A cut changes only the lens and camera pose, never the scene or the clock.
const eventScene=new T.Group();
scene.add(eventScene);
const racers=[[2.45,.54,.15],[1.3,.24,1.98],[.15,1.75,1.24],[.14,.18,.25],[.14,.18,.25]].map(rgb=>{
    const shader=craft.material;
    const material=new T.ShaderMaterial({
        uniforms:{...wetUniforms,livery:{value:new T.Vector3(...rgb)},power:{value:.76},braking:{value:0}},
        vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader,side:T.DoubleSide
    });
    const car=new T.Mesh(craft.geometry,material);
    car.scale.copy(craft.scale);eventScene.add(car);return car;
});
// Narrow shafts taper from the headlamps into the rain.
const lampBeam=new T.ShaderMaterial({
    uniforms:wetUniforms,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;varying float facing;
        void main(){
            v=uv;
            vec4 eye=modelViewMatrix*vec4(position,1.);
            facing=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
            gl_Position=projectionMatrix*eye;
        }`,
    fragmentShader:`varying vec2 v;varying float facing;uniform float rainfall;
        void main(){
            float beam=pow(v.y,3.)*(.11+rainfall*.18)*smoothstep(.0,.63,facing);
            gl_FragColor=vec4(.55,.82,1.,beam);
            #include <colorspace_fragment>
        }`
});
const beamShape=new T.CylinderGeometry(.13,1.44,12,16,1,true).rotateX(Math.PI/2);
const flashes=[0xff184b,0x207eff].map(color=>new T.MeshBasicMaterial({color}));
for(const car of [craft,...racers.slice(3)]){
    for(let i=0;i<2;i++){
        const s=i*2-1;
        const beam=new T.Mesh(beamShape,lampBeam);
        beam.position.set(s*.73,.045,-9.6);beam.scale.y=.48;
        car.add(beam);
        if(car!==craft){
            const bar=new T.Mesh(new T.BoxGeometry(.78,.17,.42),flashes[i]);
            bar.position.set(s*.41,1.21,.06);car.add(bar);
            const grille=bar.clone();grille.position.set(s*.35,-.1,-3.61);grille.scale.set(.55,.56,.27);
            car.add(grille);
        }
    }
}
// Recycle one buffer for both rails, gates, warning stripes and starting lights.
const courseMesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),480);
courseMesh.frustumCulled=false;eventScene.add(courseMesh);
const segment=new T.Object3D(),tint=new T.Color(),origin=new T.Vector3();
function selectTrack(track){
    eventScene.visible=true;buildHalls(track);
    $('movieTitle').textContent=track.name;
    $('slate').textContent='VESPER    /    0'+(track.index+1)+'    ·    '+track.district;
}
function drawCourse(r){
    const t=r.track;
    courseMesh.count=0;
    function anchor(d,x,y){t.sample(d,x,y,origin)}
    function line(x,y,w,h,depth,color,roll=0,z=0){
        segment.rotation.set(origin.slope,-origin.heading,roll,'YXZ');
        segment.position.set(origin.x+Math.cos(origin.heading)*x-Math.sin(origin.heading)*z,
            origin.y+y,origin.z+Math.sin(origin.heading)*x+Math.cos(origin.heading)*z);
        segment.scale.set(w,h,depth);segment.updateMatrix();
        const i=courseMesh.count++;
        courseMesh.setMatrixAt(i,segment.matrix);
        courseMesh.setColorAt(i,tint.setHex(color));
    }
    const cyan=0x44fff4,red=0xff1748,steel=0x233145,white=0xf5ffff;
    for(let d=Math.floor((r.d-68)/10)*10;d<Math.min(t.length,r.d+330);d+=10){
        if(t.halls.some(h=>Math.abs(h.d-d)<34))continue;
        const c=nextCorner(t,d),bend=c && Math.abs(c.d-d)<62;
        for(const s of [-1,1]){
            anchor(d,9.3*s,-1.47);
            line(0,0,.17,.13,bend?4.8:6.5,bend?0xffab33:cyan);
            if(d%30===0){
                line(0,.8,.2,2.4,.36,steel);
                line(0,2,.22,.38,.38,white);
            }
            if(bend && s!==c.sign){
                for(const k of [-1,1])line(0,3.8+k*.49,1.62,.31,.16,0xffaf27,-k*c.sign*.67);
            }
        }
    }
    for(const gate of t.gates){
        if(gate.d<r.d-60 || gate.d>r.d+310)continue;
        anchor(gate.d,gate.side,0);
        if(gate.hazard){
            for(const s of [-1,1]){
                line(s*3.35,-1,.27,7.6,.41,steel);
                line(s*3.35,2.8,.39,.45,.5,red);
            }
            for(let i=0;i<6;i++)line(0,2.45-i*1.35,6.7,.1,.16,red);
            for(let i=-1;i<=1;i++)for(const s of [-1,1])line(i*2.15,.42,2.35,.2,.3,0xff3543,s*.85);
        }else{
            for(const s of [-1,1]){
                line(s*2.9,0,.17,7.55,.24,cyan);
                line(s*3.04,-.2,.22,6.1,.42,steel);
                for(const h of [-2.7,2.7])line(s*2.47,h,.9,.13,.18,white);
            }
            for(const h of [-3.8,3.8])line(0,h,5.97,.18,.28,cyan);
        }
    }
    for(const d of [0,t.length]){
        if(d<r.d-70 || d>r.d+360)continue;
        anchor(d,0,0);
        for(const s of [-1,1]){
            line(10*s,0,.61,17,1.35,steel);
            line(9.67*s,0,.1,17,1.37,d?white:cyan);
        }
        line(0,7.7,20.18,1.55,1.44,steel);
        for(let i=0;i<26;i++)line(i*.76-9.5,7.35+.68*(i%2),.76,.68,1.52,d?white:cyan);
        if(!d)for(let i=-1;i<=1;i++){
            const ready=r.phase==='countdown' && r.shot>=(i+1)*.7;
            line(i*1.34,6.3,1,.65,1,r.phase==='run'?cyan:ready?red:steel);
        }
    }
    courseMesh.instanceMatrix.needsUpdate=courseMesh.instanceColor.needsUpdate=true;
}
const framing=new T.Vector3();
function directRace(dt){
    const r=run,t=r.track,u=r.shot;
    // Render between simulation steps, including through the 90° turns.
    const lag=r.phase==='run'?tick-clamp(remainder,0,tick):0;
    const d=r.d-speed*lag,a=r.side-r.laneSpeed*lag,h=r.up-r.upSpeed*lag;
    lightHalls(r,d);
    const intro=r.phase==='intro', ending=r.phase==='outro'||r.phase==='result';
    const closing=ending && r.caught,reverse=lookBack && r.phase==='run';
    const bob=Math.sin(time*2.64)*.065,braking=pedals.has('brake')||keys.KeyS;
    const power=intro?.54:ending?.16:motion.thrust;
    t.sample(d,a,h,craft.position);craft.position.y+=bob;
    craft.rotation.set(craft.position.slope+motion.nose,-craft.position.heading-r.laneSpeed*.008+r.twist,motion.bank+r.twist*.68,'YXZ');
    craft.material.uniforms.power.value=power;
    craft.material.uniforms.braking.value=braking || closing?1:0;
    for(const p of plumes){
        p.scale.y=.26+power*(1.9+.08*Math.sin(time*35))+(r.boost>0?2.54:0);
        p.position.z=3.28+p.scale.y*.5;
    }
    for(let i=0;i<5;i++){
        const car=racers[i],bot=i===3 && r.raid?r.raid:r.opponents[i];
        const gap=intro?14+u*.88:r.gap;
        const at=bot?bot.d+bot.v*(r.wreck?u*.248:-lag):d-gap-(i===4&&!closing?5:0);
        car.visible=bot?Math.abs(at-d)<275:intro||r.active;
        if(!car.visible)continue;
        const within=t.halls.some(h=>Math.abs(h.d-at)<35);
        const side=bot?bot.side:clamp(a,-2.85,2.85)+(i===3?-1:1)*(closing?4.05:4.7);
        const up=bot?bot.up:closing?h+.28:h+1.24+Math.sin(time+i)*.3;
        const p=t.sample(at,within?clamp(side,-5.5,5.5):side,clamp(up,-4,4)+.11*Math.cos(time*3+i),car.position);
        const c=nextCorner(t,at);
        const bank=c?-c.sign*.35*clamp(1-Math.abs(at-c.d)/40,0,1):0;
        car.rotation.set(p.slope,-p.heading+(bot?.kickX||0)*.021,bank-(bot?.vx||0)*.02,'YXZ');
    }
    const pulse=.5+.5*Math.sin(time*16);
    flashes[0].color.setRGB(.2+1.9*pulse,.006,.02);
    flashes[1].color.setRGB(.008,.04+.16*(1-pulse),2.1-1.9*pulse);
    surfaceUniforms.sirenPos.value.copy(racers[3].position).y+=1.2;
    if(racers[3].visible)surfaceUniforms.sirenTint.value.set(pulse,.08,1-pulse);
    else surfaceUniforms.sirenTint.value.setScalar(0);

    let lens=60;
    function shot(offset,x,y,focus,ax,ay,fov,roll=0){
        t.sample(d+offset,x,y,camera.position);
        t.sample(d+focus,ax,ay,framing);
        camera.lookAt(framing);camera.rotateZ(roll);lens=fov;
    }
    craft.visible=chase||intro||ending||reverse;
    if(r.wreck){
        craft.visible=false;
        const s=r.wreck.side<0?-1:1;
        if(u<1.17){
            const kick=Math.sin(u*48)*.14*Math.exp(-u*4);
            shot(-8.9+.9*u,a-s*(3.25+u),h+1.6+kick,0,a,h-.19,42+u*5,-s*.079+kick*.13);
        }else{
            const k=(u-1.17)/1.78;
            shot(-4.2-k*6.2,a-s*(6.9+3.1*k),h+1.3+k*2.7,-1.7,a-s*1.1,h-1.1*k,48+6*k,s*.104*(1.-k));
        }
    }else if(intro){
        if(u<1.85)shot(-27+u*5,-8+u*3,14-u*4,11,0,1,55-u*4,-.038);
        else if(u<3.65){
            const s=u-1.85;
            shot(7.4-s*.34,4.45-s*3.5,1.44-s*.54,0,0,.24,36,.023);
        }else if(u<5.12){
            const s=u-3.65;
            shot(-8.25-u*.88,-.25-s*1.75,1.72,-14-u*.88,-4.7,1.76,44,-.066);
        }else{
            const k=(7-u)/1.88;
            shot(-10.2+4*k,4*k,2.47-k*1.67,10-11*k,0,.49,62-k*22,-.045*k);
        }
    }else if(ending){
        if(u<1.68)shot(9-u*1.65,a-4.1,h+.08+u*.53,0,a,h+.41,42,.058);
        else if(u<3.04)shot(-6.8,a+3.1,h+1.1,0,a,h+.24,39,-.05);
        else{
            const k=Math.min(1,(u-3.04)/1.56);
            shot(-10-k*6,2.2-5*k,h+4+7*k,closing?-1:7,a,h,51,-.02);
        }
    }else if(r.cut && !reverse){
        craft.visible=true;
        const k=r.cut.elapsed/r.cut.duration,s=r.cut.side;
        if(r.cut.kind==='hall'){
            // Low rear-quarter rig through the vault, then merge into chase view.
            const end=T.MathUtils.smoothstep(k,.53,1);
            shot(-6.8-4.9*end,clamp(a+s*(3.85-3.85*end),-6,6),clamp(h+.45+2*end,-4,4),
                1.5+8.5*end,a,h+.31,54+16*end,-s*.092*(1-end));
        }else{
            const flank=r.raid?.sign||s;
            if(k<.63)shot(8.9-k*2,clamp(a+flank*(.5+k*3),-8,8),h+1.49,-3,a*.5,h+.65,52,-flank*.065);
            else shot(-10.8,flank*7.2,h+2.36,2,a*.64,h+.27,64,flank*.081);
        }
    }else if(reverse){
        shot(7,a,h+2.55,-12,a*.55,h+.14,62);
    }else{
        const shake=Math.sin(time*47)*r.hit*.085;
        const back=10.2+speed*.021;
        const boost=r.boost>0;
        const target=62+speed*.107+(boost?9:0);
        const fov=r.phase==='ready'?62:damp(camera.fov,target,7,Math.min(dt,.1));
        if(chase)shot(-back,a*.88,h+2.47+shake,10,a,h+.49,fov,motion.bank*.13+shake*.19);
        else shot(0,a,h+.8+shake,12,a,h+.46,fov,motion.bank*.34);
    }
    if(!r.wreck && r.phase==='run' && t.halls.some(hall=>Math.abs(hall.d-d)<50)){
        const center=t.sample(d,0,0,framing);
        camera.position.y=clamp(camera.position.y,center.y-4.85,center.y+4.85);
    }
    camera.fov=lens;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    // Keep the chase camera clear even when a patrol car cuts in behind.
    if(!intro && !ending && !r.wreck){
        for(const car of racers){
            if(car.visible && car.position.distanceToSquared(camera.position)<15)car.visible=false;
        }
    }
    drawCourse(r);drawDamage(r);updateTrails(r);
}
// Short, additive exhaust ribbons on the interceptor and the player's boost.
// Project the tail back along the rounded course instead of a straight ray.
const wakeVertices=new T.BufferAttribute(new Float32Array(4*12*6*3),3);
const wakeColors=new T.BufferAttribute(new Float32Array(wakeVertices.array.length),3);
const wakes=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
}));
wakes.geometry.setAttribute('position',wakeVertices);
wakes.geometry.setAttribute('color',wakeColors);
wakes.frustumCulled=false;eventScene.add(wakes);
const exhaustTrack=new T.Vector3(),wakeA=new T.Vector3(),wakeB=new T.Vector3();
function updateTrails(r){
    let n=0;
    function stream(car,d,side,up,length,police){
        if(!car.visible)return;
        for(const s of [-1,1]){
            wakeA.set(s*1.54,-.15,3.3).multiplyScalar(.81).applyQuaternion(car.quaternion).add(car.position);
            const c=police?(s<0?[1,.008,.035]:[.015,.15,1]):[.02,.58,1];
            for(let i=1;i<=12;i++){
                const k=i/12;
                r.track.sample(d-2.67-length*k,side+1.25*s,up-.13,exhaustTrack);
                wakeB.copy(exhaustTrack);
                for(const j of [0,1,2,2,1,3]){
                    const p=j<2?wakeA:wakeB,fade=1-(j<2?k-1/12:k);
                    wakeVertices.setXYZ(n,p.x,p.y+(j%2?1:-1)*.12*fade,p.z);
                    const f=fade*fade*.72;
                    wakeColors.setXYZ(n++,c[0]*f,c[1]*f,c[2]*f);
                }
                wakeA.copy(wakeB);
            }
        }
    }
    if(r.phase==='run'){
        if(r.boost>0)stream(craft,r.d,r.side,r.up,8,false);
        if(r.raid)stream(racers[3],r.raid.d,r.raid.side,r.raid.up,12,true);
    }
    wakes.visible=n>0;
    wakes.geometry.setDrawRange(0,n);
    if(n)wakeVertices.needsUpdate=wakeColors.needsUpdate=true;
}
