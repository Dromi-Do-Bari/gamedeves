// Local +Z points forward. Each section is swept through twelve vertices,
// allowing six detailed body styles to share the same instanced material.
const taxiYellow=0xffbc28,brakeRed=0xff2241,lampWhite=0xb3ffff;
function shell(p,x,sections,color,role=0){
    p(x,0,0,1,1,1,color,role,bodyShell(sections));
}
function chassis(p,length,width,base){
    const l=length/2,w=width/2;
    shell(p,0,[[-l,w*.87,-.31,.27,.15],[-l+.35,w,-.44,.42,.18],[l-.56,w,-.43,.39,.19],[l,w*.81,-.26,.21,.12]],base,1);
    p(0,-.38,0,width*.86,.23,length*.94,ink);
    for(const s of [-1,1]){
        for(const z of [-1,1]){
            p(s*w*.82,-.39,z*l*.63,.51,.49,length*.29,0x1e2833,0,'round');
            p(s*w*.81,-.56,z*l*.63,.567,.08,length*.172,0x65eaff,2,'round');
        }
        p(s*w*.52,.06,l,width*.29,.16,.075,ink);
        p(s*w*.54,.076,l+.035,width*.27,.074,.056,lampWhite,2);
        p(s*w*.54,.095,-l,width*.29,.115,.079,brakeRed,2);
        p(s*w*.65,-.04,-l,.24,.059,.069,0xff9832,2);
    }
    p(0,-.09,-l-.03,.46,.134,.05,0xe9a33b);
    p(0,-.135,l,width*.42,.16,.057,ink);
}
function sedan(p,taxi){
    const w=taxi?1.19:1.34,length=taxi?5.5:5.9;
    const paint=taxi?taxiYellow:white,role=taxi?0:1;
    chassis(p,length,w*2,paint);
    const top=taxi?1.18:.91;
    shell(p,0,[[-2.15,w*.79,.28,.4,.05],[-1.16,w*.82,.28,top,.16],
        [.43,w*.80,.30,top,.18],[1.84,w*.86,.30,.40,.048]],0x0b1626,5);
    shell(p,0,[[-1.39,w*.68,top-.15,top-.075,.03],[-1,w*.71,top-.025,top+.066,.04],
        [.36,w*.70,top-.018,top+.06,.036],[.8,w*.67,top-.093,top-.035,.02]],paint,role);
    for(const s of [-1,1]){
        shell(p,w*s*.86,[[-length*.49,.14,-.27,.20,.09],[-1.51,.255,-.39,.49,.11],
            [.56,.184,-.31,.33,.13],[1.64,.25,-.32,.42,.13],[length*.475,.106,-.16,.17,.08]],paint,role);
        p(s*w*.815,.65,-.36,.1,top-.35,.11,ink);
        p(s*w*.86,.44,.94,.18,.13,.29,paint,role,'round');
        p(s*(w+.025),-.08,.012,.075,.105,3.98,ink);
        p(s*w*.83,-.19,-length*.49,.32,.14,.12,0x68c8ef,2);
        if(taxi){
            for(let i=0;i<8;i++)p(s*1.243,.19,-1.7+i*.48,.032,.123,.23,ink);
        }else{
            p(s*1.17,.54,-2.46,.12,.58,.75,ink);
            p(s*1.368,-.16,.24,.1,.047,4.36,0x5ffef9,2);
        }
    }
    if(taxi){
        p(0,1.31,-.1,.94,.25,.43,ink);
        p(0,1.32,-.1,.95,.18,.45,0xffbd36,2);
    }else p(0,.82,-2.53,2.95,.067,.42,ink);
}
const taxi=prototypeMesh(170,p=>sedan(p,true));
const coupe=prototypeMesh(170,p=>sedan(p,false));
function cabin(p,z,w,h){
    shell(p,0,[[z-2.7,w,.26,h,.22],[z-1.11,w,.26,h,.25],[z-.22,w*.93,.25,h*.48,.16],[z,w*.86,.17,h*.39,.13]],0xabc4d6);
    shell(p,0,[[z-2,w+.02,.86,h-.18,.10],[z-1.13,w+.03,.87,h-.12,.13],
        [z-.01,w*.899,.75,h*.44,.06]],0x102336,5);
    for(let i=0;i<3;i++)p(0,.4+.112*i,z-.013,w*.95,.075,.13,ink);
    for(const s of [-1,1]){
        p(s*w,1.14,z-.96,.38,.103,.25,ink);
        p(s*(w+.14),1.27,z-.96,.136,.3,.2,0x2c4556);
        p(s*w*.74,h+.023,z-1.65,.32,.07,.45,0xffae33,2);
    }
}
const medical=prototypeMesh(90,p=>{
    chassis(p,6.65,2.75,white);
    shell(p,0,[[-3.26,1.23,.25,1.72,.16],[-3.10,1.34,.22,1.88,.18],[.79,1.34,.2,1.88,.16],[1.42,1.29,.21,1.65,.12]],0xe3eff4);
    cabin(p,3.32,1.27,1.72);
    for(const s of [-1,1]){
        p(0,.84,s*3.34,.23,1.18,.08,0x33ff9f,2);
        p(0,.84,s*3.34,1.12,.24,.08,0x33ff9f,2);
    }
    p(0,1.95,1.55,1.89,.2,.64,ink);
    for(const s of [-1,1]){
        p(s*1.35,.61,-1.2,.06,.24,4.12,0xff522d);
        p(s*1.36,1.22,-.9,.05,.27,1.02,brakeRed,2);
        p(s*1.36,1.22,-.9,.05,.93,.27,brakeRed,2);
        p(s*.59,2.08,1.55,.76,.22,.52,s>0?0xff1523:0x297cff,4*s);
        p(s*.58,1.29,-3.27,.96,.53,.04,blueGlass,5);
        p(s*1.03,-.39,-3.15,.42,.56,1.06,ink);
    }
});
const truck=prototypeMesh(90,p=>{
    chassis(p,11,3.35,0xc0cddb);
    shell(p,0,[[-5.48,1.54,.18,2.97,.1],[-5.28,1.62,.24,3.08,.14],[2.65,1.62,.26,3.08,.14]],white,1);
    cabin(p,5.49,1.62,2.47);
    for(const s of [-1,1]){
        for(let i=0;i<10;i++)p(1.63*s,1.72,-5.22+i*.83,.09,2.65,.11,0x5d6a77);
        p(s*1.662,1.32,-1.32,.09,.11,8.26,0xffbc52,2);
        p(s*.76,1.71,-5.5,1.46,2.47,.05,0x3c4653);
        for(let j=0;j<2;j++)p(s*(.29+j*.89),1.61,-5.55,.07,2.59,.08,0x97a8b2);
        p(s*1.34,2.85,-5.53,.24,.09,.05,brakeRed,2);
        for(const z of [-3.9,3.9])p(s*1.41,-.43,z,.93,.79,3.3,ink,0,'round');
    }
});
const bus=prototypeMesh(90,p=>{
    chassis(p,15,3.5,0xa0ccff);
    shell(p,0,[[-7.43,1.53,.14,2.41,.28],[-6.93,1.74,.22,2.63,.32],[5.75,1.74,.2,2.65,.32],
        [6.97,1.65,.2,2.34,.31],[7.54,1.45,.21,1.07,.15]],white,1);
    shell(p,0,[[-7.478,1.44,.85,2.12,.13],[-6.9,1.76,.86,2.28,.13],[5.96,1.76,.88,2.36,.13],
        [7.03,1.70,.81,2.32,.12],[7.59,1.45,.84,1.13,.14]],0x101f33,5);
    for(let i=0;i<3;i++){
        p(0,2.693,-4.58+3.18*i,2.77,.16,2.8,0x33404b);
        for(let k=0;k<4;k++)p(0,2.796,-5.5+3.18*i+.51*k,2.27,.062,.28,ink);
    }
    for(const s of [-1,1]){
        for(let i=0;i<9;i++){
            const z=-6.1+i*1.46;
            p(s*1.765,1.64,z,.033,.95,1.337,i%3?0xffcc89:0x87b8cd,3);
            p(s*1.79,1.98,z,.024,.048,1.33,0xffe6bc,2);
            p(s*1.792,1.40,z,.035,.49,.53,0x212633);
            p(s*1.795,1.674,z,.056,.323,.34,0x2a2333,0,'round');
        }
        p(1.76*s,.57,0,.06,.072,13.43,0x7dfffc,2);
        p(1.64*s,-.30,0,.41,.42,13.9,ink);
        p(1.4*s,1.36,-7.471,.104,1.27,.093,brakeRed,2);
        for(let j=0;j<6;j++)p(s*.94,.34+j*.08,-7.47,.68,.054,.096,ink);
        for(const z of [-5.3,4.97])p(s*1.58,-.34,z,.77,.71,3.25,0x344354,0,'round');
    }
    p(0,2.02,7.23,1.81,.129,.072,0xffa43e,2);
    p(0,1.81,-7.51,1.44,.124,.056,0xff9331,2);
    p(0,1.31,-7.493,.062,.79,.07,ink);
});
const drone=prototypeMesh(90,p=>{
    shell(p,0,[[-.87,.42,.03,.35,.08],[-.44,.6,-.13,.44,.13],[.52,.62,-.13,.37,.1],[.96,.29,.05,.25,.08]],0xc7d7e1);
    p(0,.06,.83,.44,.21,.25,0x142434,5,'round');
    p(0,-.61,0,1.04,.069,1.19,0x25394b);
    p(0,-.5,0,1,.82,1.15,0xe68c34);
    p(0,-.51,0,.16,.85,1.18,ink);
    for(const s of [-1,1])for(const z of [-1.02,1.02]){
        p(s*.53,.19,z,1.28,.14,.19,ink);
        p(s*1.1,.38,z,.28,.32,.28,0x9ca5c5,0,'tube');
        p(s*1.1,.57,z,1.54,.052,.11,0x3c5a73,s*6);
        p(s*1.1,.2,z,.17,.1,.21,z>0?lampWhite:brakeRed,2);
    }
});
const smallVehicle=prototypeMesh(420,p=>{
    p(0,0,0,2.54,.74,5.9,white,1);
    p(0,.49,0,2.2,.58,3.24,blueGlass,5);
    // The existing point-light batch supplies the lamps at this distance.
});
const fleet=[taxi,coupe,truck,bus,medical,drone];
const lengths=[5.5,5.9,11,15,6.65,2.4];
const carPaint=[0xd8dee8,0x6bb8d7,0xea6852,0xa3a5b6,0x636692,0x42c8ac];
const vehicleLights=new T.BufferGeometry();
const lightPosition=new T.BufferAttribute(new Float32Array(1024*3),3);
const lightColor=new T.BufferAttribute(new Float32Array(1024*3),3);
vehicleLights.setAttribute('position',lightPosition);vehicleLights.setAttribute('color',lightColor);
const glowMap=document.createElement('canvas');
glowMap.width=glowMap.height=48;
const lampContext=glowMap.getContext('2d'),lampFade=lampContext.createRadialGradient(24,24,0,24,24,24);
lampFade.addColorStop(0,'#fff');lampFade.addColorStop(.21,'#ffffff8a');lampFade.addColorStop(1,'#ffffff00');
lampContext.fillStyle=lampFade;lampContext.fillRect(0,0,48,48);
const lamps=new T.Points(vehicleLights,new T.PointsMaterial({size:4.2,opacity:.74,map:new T.CanvasTexture(glowMap),
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
lamps.frustumCulled=false;scene.add(lamps);
const lampTints=[new T.Color(brakeRed),new T.Color(lampWhite)];
let lampCount=0;
const streetForward=new T.Vector3();
const trafficView=new T.Frustum(),trafficSphere=new T.Sphere();
function inView(x,y,z,r){
    // Retain reflected traffic for the two presets with a second camera.
    if(observing)return !behindView(x,z,r);
    trafficSphere.center.set(x,y,z);trafficSphere.radius=r;
    if(quality<2)return trafficView.intersectsSphere(trafficSphere);
    return !behindView(x,z,r) &&
        (trafficView.intersectsSphere(trafficSphere) || mirrorFrustum.intersectsSphere(trafficSphere));
}
// A vertical reflection keeps the same horizontal heading. Only trim instances
// behind both cameras, and keep the full circle when looking up or down.
function behindView(x,z,margin){
    return (x-camera.position.x)*streetForward.x+(z-camera.position.z)*streetForward.z < -margin;
}
function transitVehicle(id,x,y,z,along,dir,paint,street=false){
    if(!inView(x,y,z,9))return;
    const d=Math.hypot(camera.position.x-x,camera.position.y-y,camera.position.z-z);
    if(d>(lean()?158:quality===0?246:405))return;
    const far=d>(lean()?25:quality===0?41:quality===3?155:110);
    const heading=along?(dir>0?0:Math.PI):dir*Math.PI/2;
    const size=street?.77:1;
    if(id===4)recordMedic(x,y,z);
    const mesh=far && (id!==4 || d>85)?smallVehicle:fleet[id];
    place(mesh,x,y,z,heading,size,paint);
    if(street && !far && !lean()){
        matrix.makeRotationY(heading);
        matrix.elements[8]*=lengths[id]*size*1.35;
        matrix.elements[10]*=lengths[id]*size*1.35;
        matrix.setPosition(x,5.035,z);
        skids.setMatrixAt(skids.count++,matrix);
    }
    for(const k of [-1,1]){
        const end=(far?6:lengths[id])*size*.5*k*dir;
        const tint=lampTints[k===1?1:0];
        lightPosition.setXYZ(lampCount,x+(along?0:end),y,z+(along?end:0));
        lightColor.setXYZ(lampCount++,tint.r,tint.g,tint.b);
    }
}
function vehicles(){
    for(const m of townsfolk)m.count=0;
    camera.getWorldDirection(streetForward);
    if(quality>=2)prepareReflection();
    trafficView.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(Math.abs(streetForward.y)>.24)streetForward.set(0,0,0);
    rescue.count=lampCount=skids.count=0;
    const cx=Math.floor(camera.position.x/100),cz=Math.floor(camera.position.z/100);
    const radius=lean()?2:quality===0?3:4;
    for(let along=0;along<2;along++){
        const axis=along?camera.position.x:camera.position.z;
        const base=along?camera.position.z:camera.position.x;
        const center=Math.round(axis/100);
        for(let lane=center-radius;lane<=center+radius;lane++){
            // Stacked sky lanes have distinct crossing altitudes.
            const horizon=lean()?170:quality===0?258:415;
            if(Math.abs(lane*100-axis)>horizon+18)continue;
            for(let j=0;j<8;j++){
                sampleLane(laneSample,lane,along,j,base);
                const {path,dir,kind,t,spacing,at:v,y}=laneSample;
                const line=j+along*8,total=spacing===800?1:3;
                for(let k=0;k<total;k++){
                    const u=v+(k===0?0:k===1?spacing:-spacing);
                    if(Math.abs(u-base)>horizon)continue;
                    const x=along?path:u,z=along?u:path;
                    const proximity=Math.max(0,1-((x-pos.x)**2+(z-pos.z)**2)/1024);
                    const lift=kind===4 || !proximity?0:proximity*proximity*8*Math.exp(-((pos.y-y)**2)/54);
                    const paint=Math.floor(hash(lane,Math.round((u-t)/spacing),line)*carPaint.length);
                    transitVehicle(kind,x,y+lift,z,along,dir,carPaint[paint]);
                }
            }
            // Two-way surface lanes use alternating green phases at each junction.
            if(Math.abs(lane*100-axis)>190 || camera.position.y>172)continue;
            for(const dir of [-1,1]){
                const phase=time/14+along*.5;
                const green=Math.min(1,(phase-Math.floor(phase))*2);
                const progress=green*green*(3-2*green);
                const street=lane*100+dir*3;
                for(let n=-2;n<=2;n++)for(let tail=0;tail<(quality===1?1:2);tail++){
                    const v=(Math.floor(phase)+progress)*100*dir-dir*(13+tail*21);
                    const u=v+100*(Math.round((base-v)/100)+n);
                    const x=along?street:u,z=along?u:street;
                    if(Math.hypot(x-camera.position.x,z-camera.position.z)>200)continue;
                    const index=Math.round((u-v)/100)*dir*2+tail;
                    const kind=[0,1,1,2,0,3][Math.floor(hash(index,lane,66+along)*6)];
                    transitVehicle(kind,x,5.75,z,along,dir,carPaint[Math.floor(hash(index,lane,773)*6)],true);
                }
            }
        }
    }
    skids.visible=skids.count>0;
    uploadPrefix(skids.instanceMatrix,skids.count);
    uploadPrefix(lightColor,lampCount);
    uploadPrefix(lightPosition,lampCount);
    vehicleLights.setDrawRange(0,lampCount);

    crowd(cx,cz);
    uploadTown();
}

// Street vehicles displace road reflections and throw a cool glow onto the
// pavement. Reuse the transforms of the body pool, including in stopped queues.
const skids=new T.InstancedMesh(new T.PlaneGeometry(4.5,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`varying vec2 v;void main(){
            v=uv-.5;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
        fragmentShader:`varying vec2 v;void main(){
            float width=abs(v.x);
            float mask=(1.-smoothstep(.19,.5,width))*(1.-smoothstep(.30,.5,abs(v.y)));
            vec3 c=vec3(.001,.003,.009)+vec3(.018,.21,.35)*smoothstep(.14,.41,width);
            gl_FragColor=vec4(c,mask*.89);
            #include <colorspace_fragment>
        }`
    }),180);
skids.frustumCulled=false;scene.add(skids);
