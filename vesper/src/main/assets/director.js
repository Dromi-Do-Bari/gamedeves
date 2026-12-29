// Cars, their lights and the course all occupy the city in world space.
// A cut changes only the lens and camera pose, never the scene or the clock.
const eventScene=new T.Group();
scene.add(eventScene);eventScene.visible=false;
const racers=[[2.45,.54,.15],[2.3,.12,.92],[.15,1.75,1.24],[.14,.18,.25],[.14,.18,.25]].map((rgb,i)=>{
    const shader=craft.material;
    const material=new T.ShaderMaterial({
        uniforms:{...wetUniforms,livery:{value:new T.Vector3(...rgb)},power:{value:.76},braking:{value:0}},
        vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader,side:T.FrontSide
    });
    const car=new T.Mesh(hulls[i<3?i:1],material);
    car.scale.copy(craft.scale);eventScene.add(car);return car;
});
// Recycle one buffer for both rails, gates, warning stripes and starting lights.
const courseMesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),480);
courseMesh.frustumCulled=false;eventScene.add(courseMesh);
const segment=new T.Object3D(),tint=new T.Color(),origin=new T.Vector3();
function selectTrack(){
    eventScene.visible=true;
    courseCell=Infinity;
}
let courseCell=Infinity,signalStep=-1;
courseMesh.setColorAt(0,tint);
function drawCourse(r){
    const t=r.track;
    const bucket=Math.floor(r.d/10);
    const lights=r.phase==='countdown'?1+Math.floor(r.shot/.7):r.phase==='run'?4:0;
    if(bucket===courseCell && lights===signalStep)return;
    courseCell=bucket;signalStep=lights;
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
    uploadPrefix(courseMesh.instanceMatrix,courseMesh.count);
    uploadPrefix(courseMesh.instanceColor,courseMesh.count);
}
const framing=new T.Vector3();
function directRace(dt){
    const r=run,t=r.track,u=r.phase==='result'?4.6:r.shot;
    // Render between simulation steps, including through the 90° turns.
    const lag=r.phase==='run'?tick-clamp(remainder,0,tick):0;
    const d=r.d-speed*lag,a=r.side-r.laneSpeed*lag,h=r.up-r.upSpeed*lag;
    const intro=r.phase==='intro', ending=r.phase==='outro'||r.phase==='result';
    const closing=ending && r.caught,reverse=lookBack && r.phase==='run';
    const bob=Math.sin(time*2.64)*.065,braking=pedals.has('brake')||keys.KeyS;
    const power=intro?.54:ending?.16:motion.thrust;
    t.sample(d,a,h,craft.position);craft.position.y+=bob;
    craft.rotation.set(craft.position.slope+motion.nose,-craft.position.heading-r.laneSpeed*.008,motion.bank,'YXZ');
    craft.material.uniforms.power.value=power;
    craft.material.uniforms.braking.value=braking || closing?1:0;
    for(const p of plumes){
        p.scale.y=.26+power*(1.9+.08*Math.sin(time*35))+(r.boost>0?2.54:0);
        p.position.z=3.28+p.scale.y*.5;
    }
    for(let i=0;i<5;i++){
        const car=racers[i],bot=r.opponents[i];
        const gap=intro?14+u*.88:r.gap;
        const at=bot?bot.d-bot.v*lag:d-gap-(i===4&&!closing?5:0);
        car.visible=bot?Math.abs(at-d)<275:intro||r.active;
        if(!car.visible)continue;
        const body=i<3?i:1;
        const distance=Math.abs(at-d);
        car.geometry=(distance>56?distantCruisers:!intro && !ending && distance>28?midCruisers:hulls)[body];
        const side=bot?bot.side:clamp(a,-2.85,2.85)+(i===3?-1:1)*(closing?4.05:4.7);
        const up=bot?bot.up:closing?h+.28:h+1.24+Math.sin(time+i)*.3;
        const p=t.sample(at,side,up+.11*Math.cos(time*3+i),car.position);
        const c=nextCorner(t,at);
        const bank=c?-c.sign*.35*clamp(1-Math.abs(at-c.d)/40,0,1):0;
        car.rotation.set(p.slope,-p.heading,bank,'YXZ');
    }
    patrolLight(racers[3]);
    strobes.count=0;
    for(let i=3;i<5;i++)if(racers[i].visible)addStrobes(racers[i],r.gap>46);
    uploadPrefix(strobes.instanceMatrix,strobes.count);
    uploadPrefix(strobes.instanceColor,strobes.count);
    burnJets(r);
    let lens=60;
    function shot(offset,x,y,focus,ax,ay,fov,roll=0){
        t.sample(d+offset,x,y,camera.position);
        t.sample(d+focus,ax,ay,framing);
        camera.lookAt(framing);camera.rotateZ(roll);lens=fov;
    }
    craft.visible=chase||intro||ending||reverse;
    if(intro){
        if(u<1.85)shot(-19+u*5,-7+u*3,9-u*3,8,0,1,54-u*4,-.085);
        else if(u<3.65){
            const s=u-1.85;
            shot(7.4-s*.34,4.45-s*3.5,1.44-s*.54,0,0,.24,36,.023);
        }else if(u<5.12){
            const s=u-3.65;
            // Each district introduces a different opponent at turbine height.
            if(t.index===0)shot(1+s*1.3,-1.7-s*.6,.08+s*1.6,7,-5.3,.65,56,.14);
            else if(t.index===1)shot(9-s,5.3-s*1.7,.15+s*1.3,15,1.3,.52,52,-.13);
            else shot(17+s,2.1+s*1.6,1.4-s*.54,23,5.5,.51,51,.1);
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
    camera.fov=lens;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    drawCourse(r);
}
// Three silhouettes: split tail, high wing, six-port rocket rack.
// All the fins and exhaust needles share a single instance buffer.
const afterburners=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),56);
const paintJets=[0xff6724,0xff258a,0x24ffb0];
eventScene.add(afterburners);
afterburners.frustumCulled=false;afterburners.setColorAt(0,tint);
function burnJets(r){
    afterburners.count=0;
    function part(x,y,z,w,h,d,color,bank=0,nose=0){
        segment.rotation.set(nose,0,bank);
        segment.position.set(x,y,z);segment.scale.set(w,h,d);
        segment.updateMatrix();segment.matrix.premultiply(car.matrix);
        afterburners.setMatrixAt(afterburners.count,segment.matrix);
        afterburners.setColorAt(afterburners.count++,tint.setHex(color));
    }
    let car;
    for(let i=0;i<3;i++){
        car=racers[i];
        if(!car.visible)continue;
        car.updateMatrix();
        const c=paintJets[i],power=.8+r.opponents[i].v*.044;
        for(let side=-1;side<=1;side+=2){
            const height=i===0?2.45:1.58;
            const x=1.47*side;
            part(x,.64,2.56,.19,height,1.25,0x141031,-side*.37,.38);
            part(x+.08*side,.69,2.86,.11,height,1.06,c,-side*.37,.38);
            if(i===1)part(x,1.42,3.37,2.95,.15,.96,c,side*.13);
            for(let j=0;j<=(i===2?2:0);j++){
                const y=-.18+j*.51,z=3.74-j*.4;
                const len=power*(1+.22*Math.sin(37*time+i*7+j*3));
                part(x,y,z-.65,.62,.49,1.45,0x23193d);
                part(x,y,z+len*.5,.34,.29,len,c);
                part(x,y,z+len*.36,.36,.15,len*.7,0xfffbc3);
            }
        }
    }
    uploadPrefix(afterburners.instanceMatrix,afterburners.count);
    uploadPrefix(afterburners.instanceColor,afterburners.count);
}
