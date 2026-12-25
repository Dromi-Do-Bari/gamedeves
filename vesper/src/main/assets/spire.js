// A through-building concourse. Its local +Z is the entrance and -Z the exit.
// Reuse a single instanced kit across all the spires in a district.
const spireColors=[0xffad43,0x24f5f2,0xff427e];
const spireParts=new T.BoxGeometry();
const spireSurface=new T.ShaderMaterial({
    uniforms:wetUniforms,
    vertexShader:`
    varying vec3 p,q,n,localNormal,base;
    void main(){
        vec4 pt=instanceMatrix*vec4(position,1.);
        q=pt.xyz;
        p=(modelMatrix*pt).xyz;
        localNormal=normalize(mat3(instanceMatrix)*normal);
        n=mat3(modelMatrix)*localNormal;
        base=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:atmosphere+lightingGLSL+`
    varying vec3 p,q,n,localNormal,base;
    uniform sampler2D towers,mirror;
    uniform mat4 mirrorVP;
    uniform bool inMirror,hallMirror,texReady;
    uniform float hallWeight;
    uniform highp sampler2DArray albedo,bumps;
    uniform vec3 carOrigin,impactOrigin;
    uniform float blast;
    void main(){
        if(inMirror && hallMirror && q.y< -5.17)discard;
        vec3 view=normalize(p-cameraPosition);
        vec3 N=normalize(n);
        vec3 ray=reflect(view,N);
        float fresnel=pow(1.-abs(dot(N,view)),4.);
        float dist=length(cameraPosition-p);
        vec2 uv=abs(localNormal.y)>.6?q.xz:abs(localNormal.x)>.6?q.zy:q.xy;
        float g=grain(uv*.041);
        vec2 perturb=vec2(0.);
        float roughness=.6;
        float rain=rainfall*grain(uv*vec2(.13,.006));
        float outside=smoothstep(26.,31.,abs(q.z));
        float interior=(1.-outside)*(1.-smoothstep(5.32,6.,abs(q.y)));
        float metal=step(.02,base.b);
        vec2 seam=abs(fract(uv*vec2(.5,.75))-.5);
        float edge=smoothstep(.467,.5,max(seam.x,seam.y));
        vec3 c=base*(.52+.35*g+.22*rain-.29*edge);
        if(detail && texReady && dist<105. && metal>.5){
            // A brushed plate floor and ribbed cladding catch passing lights.
            vec3 coord=vec3(uv*.28,abs(localNormal.y)>.6?3.:4.);
            vec4 texel=texture(albedo,coord);
            perturb=texture(bumps,coord).xy*2.-1.;
            roughness=texel.a;
            vec3 tangent=normalize(abs(N.y)>.7?vec3(1.,0.,0.):cross(N,vec3(0.,1.,0.)));
            N=normalize(N+.44*(tangent*perturb.x+cross(N,tangent)*perturb.y));
            ray=reflect(view,N);
            c=(c+.074)*(.52+texel.rgb*.86);
            g=texel.g;
        }
        float sun=max(0.,dot(N,solar))*sunlightPower()*outside;
        c+=sun*vec3(.36,.195,.065)*(.27+.5*metal);
        vec3 reflected=mix(environment(ray,p),skyColor(ray),smoothstep(.05,.46,ray.y));
        c+=reflected*(.16+.43*fresnel+.15*rain)*(1.-interior*.76);
        if(base.b<.001 && base.r<.05){
            // Reflective curtain wall, recessed glass between vertical fins.
            c=texture2D(towers,fract(uv*vec2(.039,.042))).rgb*vec3(.54,.65,.82);
            c+=reflected*(.2+.49*fresnel)+vec3(.22,.098,.035)*sun;
            c*=1.-edge*.24;
        }
        float rib=abs(mod(q.z+3.,6.)-3.);
        vec3 light=vec3(1.,.51,.19)*exp(-rib*1.17);
        light+=vec3(.04,.45,.82)*exp(-abs(abs(q.x)-5.9)*.81);
        c+=interior*light*(.27+.37*g);
        if(interior>0. && N.y>.7){
            vec3 diff=p-carOrigin;
            float wet=.4+.53*grain(uv*vec2(.41,.073));
            if(hallMirror && !inMirror && abs(q.y+5.295)<.04){
                vec4 projected=mirrorVP*vec4(p,1.);
                vec2 at=projected.xy/projected.w*.5+.5+perturb*.029+vec2(.0,(wet-.61)*.012);
                vec3 reflection=pow(texture2D(mirror,at).rgb,vec3(.4545));
                float amount=clamp(.19+.57*fresnel+.33*wet-.23*roughness,.08,.75);
                c=mix(c,reflection,hallWeight*amount);
            }
            float glow=exp(-abs(abs(q.x)-4.5)*1.62)*wet;
            c+=glow*vec3(.18,.75,1.);
            c+=vec3(.04,.52,.86)*exp(-dot(diff.xz,diff.xz)*.12);
            c+=vec3(.4,.065,.037)*exp(-abs(rib)*2.5)*wet;
            c*=.98-.56*exp(-dot(diff.xz,diff.xz)*.46);
        }
        c+=patrolFlash(p,N)+localLight(p,N)*.6;
        c+=vec3(1.,.37,.085)*blast/(1.+.13*dot(p-impactOrigin,p-impactOrigin));
        if(max(base.r,max(base.g,base.b))>.89)c=base*(1.15+.16*cos(clock*7.-q.z*.3));
        c=mix(c,mistColor(view),extinction(dist,p.y)*.87);
        gl_FragColor=vec4(pow(max(vec3(0.),c),vec3(2.2)),1.);
        #include <colorspace_fragment>
    }`
});
const concourses=[];
function makeSpire(mesh,theme){
    const dark=0x202c40,steel=0x535f72,glass=0x000000,bronze=0xad7e45;
    const accent=spireColors[theme],ice=0x74f4ff;
    const part=new T.Object3D(),color=new T.Color();
    mesh.count=0;
    function put(x,y,z,w,h,d,c,roll=0){
        part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.z=roll;part.updateMatrix();
        const i=mesh.count++;
        mesh.setMatrixAt(i,part.matrix);mesh.setColorAt(i,color.setHex(c));
    }
    function beam(x,y,x2,y2,z,thick,depth,c){
        put((x+x2)/2,(y+y2)/2,z,Math.hypot(x2-x,y2-y),thick,depth,c,Math.atan2(y2-y,x2-x));
    }
    put(0,-75.3,0,27,140,60,glass);
    put(0,39.3,0,27,68,60,glass);
    put(0,5.55,0,15,.55,60,steel);
    put(0,-5.58,0,15,.57,60,steel);
    // Stepped crowns with opposing spires. Both elevations are fully modelled.
    for(const s of [-1,1]){
        put(s*10.54,0,0,6.3,11,60,dark);
        put(s*12.7,7,0,3,179,56,steel);
        put(s*10.8,84,0,2.4,48,17,dark);
        put(s*10.8,113,0,.32,16,1.3,accent);
        put(s*6.38,4.96,0,1.8,.29,60,dark);
        put(s*6.28,4.78,0,.15,.085,60,ice);
        put(s*4.49,-5.25,0,.12,.05,60,ice);
        put(s*7.31,-3.3,0,.16,.13,60,accent);
        put(s*7.29,1.33,0,.19,.09,60,ice);
        for(let z=-27;z<=27;z+=6){
            put(s*7.36,0,z,.21,10.5,.51,steel);
            put(s*7.18,.1,z,.16,8.75,.14,accent);
            put(s*4,5.16,z,6.7,.26,.42,dark);
            put(s*3.86,5,z,5.4,.11,.21,accent);
            put(s*5.88,-5.22,z,.44,.065,2.35,accent);
            for(let k=0;k<3;k++)put(s*7.225,-1.7+.66*k,z+2.9,.12,.18,4,steel);
        }
        for(const face of [-1,1]){
            const z=face*30;
            put(s*10.53,0,z,6.2,12,.52,steel);
            put(s*11.41,6,z,3.8,166,1.31,dark);
            put(s*12.8,8,z+face*.76,.24,159,.29,bronze);
            put(s*11.9,8,z+face*.76,.11,149,.17,accent);
            put(s*8.46,0,z+face*.31,2,14,.67,dark);
            put(s*7.44,0,z+face*.82,.23,10.7,.36,accent);
            for(const sign of [-1,1]){
                const h=sign*5.45;
                put(s*3.9,h,z+face*.45,7.88,.45,.73,accent);
                put(s*3.9,h*1.21,z,8.1,1.76,.81,dark);
                beam(s*7.7,h,s*11,h*1.91,z+face*.91,.42,.55,bronze);
                beam(s*8.8,h,s*11,h*1.67,z+face*1.13,.14,.27,accent);
            }
            // Inlaid diamond and buttresses framing the aperture.
            beam(0,8,s*4.2,13,z+face*.8,.25,.46,accent);
            beam(s*4.2,13,0,18,z+face*.8,.25,.46,accent);
            beam(s*2.7,9,s*9.6,22,z+face*.57,.66,.72,bronze);
            for(let k=0;k<6;k++){
                put(s*(.55+k*1.49),36,z,.27,55,.52,steel);
                beam(s*9.2,-4+k*1.5,s*7.9,-3+k*1.5,z+face*1.01,.22,.33,0xff4436);
            }
        }
        put(0,13,s*31,.92,3.5,.42,ice);
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
}
function buildHalls(track){
    clearHangar();
    track.halls.forEach((h,i)=>{
        if(!concourses[i]){
            const mesh=new T.InstancedMesh(spireParts,spireSurface,384);
            mesh.layers.enable(2);eventScene.add(mesh);
            concourses.push(mesh);
        }
        const mesh=concourses[i];
        const p=track.sample(h.d,0,0,mesh.position);
        mesh.rotation.set(p.slope,-p.heading,0,'YXZ');
        makeSpire(mesh,h.theme);mesh.computeBoundingSphere();mesh.updateMatrixWorld(true);
        mesh.userData.worldToHall=mesh.matrixWorld.clone().invert();
    });
    shadowDirty=true;
}
function clearHangar(){
    for(const m of concourses)m.visible=false;
    wetUniforms.hallWeight.value=wetUniforms.blast.value=0;
    rain.material.uniforms.roof.value.set(0,-9999,0);
    wetUniforms.carOrigin.value.set(0,-9999,0);
    shadowDirty=true;
}
function lightHalls(r,d){
    const u=wetUniforms;
    u.carOrigin.value.copy(pos);
    u.hallWeight.value=0;u.blast.value=0;
    const cover=rain.material.uniforms;
    cover.roof.value.set(0,-9999,0);
    for(let i=0;i<r.track.halls.length;i++){
        const hall=r.track.halls[i],mesh=concourses[i],delta=d-hall.d;
        mesh.visible=r.open?pos.distanceToSquared(mesh.position)<575*575:delta<230 && delta> -575;
        if(r.open){
            const p=inHall(mesh,pos.x,pos.y,pos.z);
            if(Math.abs(p.x)>8 || Math.abs(p.y)>7)continue;
        }
        if(Math.abs(delta)>65)continue;
        u.hallWeight.value=1-T.MathUtils.smoothstep(Math.abs(delta),26,39);
        u.hallTint.value.setHex(spireColors[hall.theme]);
        u.hallAxis.value.set(Math.sin(mesh.position.heading),0,-Math.cos(mesh.position.heading));
        u.hallCenter.value.copy(mesh.position);
        u.hallNormal.value.set(0,1,0).applyQuaternion(mesh.quaternion);
        cover.roof.value.copy(mesh.position);
        cover.along.value.copy(u.hallAxis.value);
    }
}
