// The same metres and +Z forward direction are used for airborne and street vehicles.
const taxiYellow=0xffbb27,brakeRed=0xff2746,lampWhite=0xb3ffff;
function chassis(p,length,width,base){
    p(0,0,0,width,.75,length,base,1);
    p(0,-.41,0,width*.93,.24,length*.92,ink);
    for(const s of [-1,1]){
        p(s*width*.32,.08,length*.5,width*.25,.19,.085,lampWhite,2);
        p(s*width*.32,.05,-length*.5,width*.24,.16,.085,brakeRed,2);
    }
}
const taxi=prototypeMesh(170,p=>{
    chassis(p,5.5,2.38,taxiYellow);
    p(0,.64,-.14,2,.75,3.4,blueGlass);
    p(0,1.04,-.14,2.06,.115,3.37,taxiYellow);
    p(0,1.26,.2,.96,.29,.45,0xffcf56,2);
    for(const s of [-1,1]){
        p(s, .68,0,.1,.79,.18,taxiYellow);
        p(s*1.193,.17,0,.045,.18,4,ink);
        for(let i=0;i<8;i++)p(s*1.22,.19,-1.7+i*.48,.019,.14,.2,white);
        p(s*1.01,-.32,-2,.42,.33,1.86,ink);
        p(s*1.01,-.32,-2.945,.29,.18,.04,0x33ddee,2);
    }
});
const coupe=prototypeMesh(170,p=>{
    chassis(p,5.9,2.68,white);
    p(0,.5,-.4,2.25,.56,3.3,blueGlass);
    p(0,.815,-.46,2.22,.12,2.6,white,1);
    p(0,.57,-2.5,3.04,.13,.52,ink);
    for(const s of [-1,1]){
        p(s*1.17,.54,-2.46,.12,.58,.75,ink);
        p(s*1.35,-.18,.24,.1,.12,4.36,0x5ffef9,2);
    }
});
const medical=prototypeMesh(90,p=>{
    chassis(p,6.65,2.75,white);
    p(0,.98,-.6,2.7,1.65,5.4,white);
    p(0,.84,2.25,2.51,.91,1.38,blueGlass);
    p(0,1.96,1.78,1.89,.2,.64,ink);
    for(const s of [-1,1]){
        p(s*1.38,.6,-.6,.06,.24,5.4,0xff342a);
        p(s*1.37,1.22,-.9,.05,.27,1.02,brakeRed,2);
        p(s*1.37,1.22,-.9,.05,.93,.27,brakeRed,2);
        p(s*.59,2.15,1.78,.76,.22,.52,s>0?0xff1523:0x297cff,4*s);
        p(s*1.03,-.39,-3.15,.42,.56,1.06,ink);
    }
});
const truck=prototypeMesh(90,p=>{
    chassis(p,11,3.35,0xc0cddb);
    p(0,1.68,-1.3,3.24,2.87,8.35,white,1);
    p(0,1.17,4.2,3.31,1.89,2.62,0x98a5b4);
    p(0,1.58,4.46,3.37,.78,2.24,blueGlass);
    p(0,2.19,4.18,3.39,.16,2.7,0xd18c28);
    for(const s of [-1,1]){
        for(let i=0;i<10;i++)p(1.63*s,1.72,-5.22+i*.83,.09,2.65,.11,0x606a76);
        p(s*1.62,1.32,-1.32,.19,.22,8.26,0xffbc52,2);
        for(const z of [-3.9,3.9])p(s*1.41,-.43,z,.93,.79,3.3,ink);
    }
});
const bus=prototypeMesh(90,p=>{
    chassis(p,15,3.5,0xa0ccff);
    p(0,1.25,0,3.5,2.33,15,white,1);
    p(0,1.64,0,3.6,1.2,15.08,blueGlass);
    p(0,2.49,0,3.58,.22,15.14,0xcdd4df);
    p(0,2.73,-3,2.86,.42,5,0x525b6a);
    for(const s of [-1,1]){
        for(let i=0;i<9;i++){
            const z=-6.42+i*1.6;
            p(s*1.81,1.68,z,.06,.81,1.36,i%3?0xffcf86:0x68afc5,2);
            p(s*1.85,1.46,z,.045,.42,.37,0x524452);
        }
        p(1.79*s,.4,0,.06,.12,15,0x7dfffc,2);
        p(1.65*s,-.4,0,.56,.58,14,ink);
    }
    p(0,2.16,7.56,2.91,.27,.12,0xffaa32,2);
});
const drone=prototypeMesh(90,p=>{
    p(0,.14,0,1.16,.52,1.6,0xd4e7ef);
    p(0,-.5,0,1,.82,1.15,0xe68c34);
    p(0,-.51,0,.16,.85,1.18,ink);
    for(const s of [-1,1])for(const z of [-1.02,1.02]){
        p(s*.53,.19,z,1.28,.14,.19,ink);
        p(s*1.1,.38,z,.28,.32,.28,0x9ca5c5,0,'tube');
        p(s*1.1,.57,z,1.54,.052,.11,0x3c5a73,s*6);
        p(s*1.1,.2,z,.17,.1,.21,z>0?lampWhite:brakeRed,2);
    }
});
const smallVehicle=prototypeMesh(420,p=>chassis(p,6,2.6,white));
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
const lamps=new T.Points(vehicleLights,new T.PointsMaterial({size:6,map:new T.CanvasTexture(glowMap),
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
lamps.frustumCulled=false;scene.add(lamps);
const lampTints=[new T.Color(brakeRed),new T.Color(lampWhite)];
let lampCount=0;
const streetForward=new T.Vector3();
// A vertical reflection keeps the same horizontal heading. Only trim instances
// behind both cameras, and keep the full circle when looking up or down.
function behindView(x,z,margin){
    return (x-camera.position.x)*streetForward.x+(z-camera.position.z)*streetForward.z < -margin;
}
function transitVehicle(id,x,y,z,along,dir,paint,street=false){
    if(behindView(x,z,9))return;
    const d=Math.hypot(camera.position.x-x,camera.position.y-y,camera.position.z-z);
    if(d>(quality===1?260:405))return;
    const far=d>(quality===1?72:quality===3?230:153);
    const heading=along?(dir>0?0:Math.PI):dir*Math.PI/2;
    const size=street?.77:1;
    const mesh=far?smallVehicle:fleet[id];
    place(mesh,x,y,z,heading,size,paint);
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
    if(Math.abs(streetForward.y)>.24)streetForward.set(0,0,0);
    lampCount=0;
    const cx=Math.floor(camera.position.x/100),cz=Math.floor(camera.position.z/100);
    const radius=quality===1?2:4;
    for(let along=0;along<2;along++){
        const axis=along?camera.position.x:camera.position.z;
        const base=along?camera.position.z:camera.position.x;
        const center=Math.round(axis/100);
        for(let lane=center-radius;lane<=center+radius;lane++){
            // Stacked sky lanes have distinct crossing altitudes.
            for(let j=0;j<8;j++){
                const path=lane*100+(j%2?6:-6),dir=j%2?1:-1;
                const line=j+along*8;
                const kind=Math.floor(hash(lane,line,204)*6);
                const rate=[29,41,20,19,48,16][kind]+hash(lane,line,37)*4;
                const spacing=quality===1?800:400;
                const t=hash(lane,line,35)*spacing+time*dir*rate;
                const v=t-spacing*Math.round((t-base)/spacing);
                const total=quality===1?1:3;
                for(let k=0;k<total;k++){
                    const u=v+(k===0?0:k===1?spacing:-spacing);
                    const x=along?path:u,z=along?u:path;
                    const y=[19,34,64,88][Math.floor(j/2)]+along*9;
                    const proximity=Math.max(0,1-((x-pos.x)**2+(z-pos.z)**2)/1024);
                    const lift=proximity*proximity*8*Math.exp(-((pos.y-y)**2)/54);
                    const paint=Math.floor(hash(lane,Math.round((u-t)/spacing),line)*carPaint.length);
                    transitVehicle(kind,x,y+lift+.18*Math.sin(t*.1),z,along,dir,carPaint[paint]);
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
    vehicleLights.setDrawRange(0,lampCount);
    lightColor.needsUpdate=lightPosition.needsUpdate=true;
    crowd(cx,cz);
    uploadTown();
}
