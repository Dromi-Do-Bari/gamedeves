// Merge each prototype once, then stream transforms and per-instance colours.
// Local +Z is the direction of travel. Joint numbers select the animated parts.
const townShader=new T.ShaderMaterial({
    uniforms:wetUniforms,side:T.DoubleSide,
    vertexShader:`
    uniform float clock;
    attribute vec3 pigment;
    attribute float part;
    attribute vec2 stride;
    varying vec3 tint,N,P,local;varying float finish;
    varying float glow;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
        vec3 p=position,n=normal;
        float id=abs(part),side=sign(part);
        float phase=stride.x;
        if(id>=10.){
            float stepAngle=(.93*sin(phase)-.07*sin(3.*phase))*side;
            if(id==10. || id==11.){
                if(id==11.){
                    float bend=.70*max(0.,side*cos(phase));
                    p.yz=rot(bend)*(p.yz-vec2(.48,0.))+vec2(.48,0.);
                    n.yz=rot(bend)*n.yz;
                }
                float hip=-.43*stepAngle;
                p.yz=rot(hip)*(p.yz-vec2(.90,0.))+vec2(.90,0.);
                n.yz=rot(hip)*n.yz;
            }else if(id==12.){
                float swing=.36*stepAngle;
                p.yz=rot(swing)*(p.yz-vec2(1.39,0.))+vec2(1.39,0.);
                n.yz=rot(swing)*n.yz;
            }
            p.y-=.07*stepAngle*stepAngle;
        }
        if(id==6.){
            vec2 hub=vec2(side*1.1,sign(p.z)*1.02);
            p.xz=rot(clock*44.)*(p.xz-hub)+hub;
        }
        local=position;finish=id;
        P=(instanceMatrix*vec4(p,1.)).xyz;
        N=normalize(mat3(instanceMatrix)*n);
        tint=pigment;
        if(id==1. || id==13.)tint*=instanceColor;
        glow=(id==2. || id==15.)?1.:id==3.?.51:0.;
        if(id==4.)glow=step(0.,sin(clock*12.+side*1.57));
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:climateGLSL+lightingGLSL+`
    varying vec3 tint,N,P,local;
    varying float glow,finish;
    uniform sampler2D grit;
    void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),d=P-cameraPosition;
        vec3 eye=normalize(d),r=reflect(eye,n);
        float len=length(d),rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
        float sun=max(0.,dot(n,solar))*sunlightPower();
        float light=detail && len<155.?lightAt(P+n*.22):.62;
        vec3 c=tint*(.27+.11*daylight+.24*max(n.y,0.));
        c+=sun*tint*vec3(.87,.54,.31)*light;
        float fabric=step(9.5,finish);
        float window=1.-step(.25,abs(finish-5.));
        if(len<140.){
            vec3 env=environment(r,P);
            env=mix(env,mistColor(r),smoothstep(.17,.55,r.y));
            float grain=texture2D(grit,vec2(local.x+local.z,local.y)*.45).r;
            c*=.93+grain*.14;
            c+=env*(.115+rim*.63+window*.59)*(1.-fabric*.68);
            float highlight=pow(max(0.,dot(r,solar)),mix(105.,25.,fabric));
            c+=vec3(1.,.66,.35)*highlight*light*sunlightPower();
            c+=vec3(.18,.45,.56)*max(0.,-n.y)*.32;
        }
        c+=vec3(.16,.27,.39)*rim;
        if(detail && len<100.)c+=localLight(P,n)*(.26+tint*.38);
        // Warm storefront bounce on the side of the jacket facing the glass.
        if(fabric>.5){
            vec2 rel=mod(P.xz,100.)-50.;
            c+=vec3(.27,.105,.046)*max(0.,dot(n.xz,-rel/max(.1,length(rel))))*(.4+tint);
        }
        c=mix(c,tint*1.24,glow);
        c=mix(c,mistColor(eye),extinction(len,(P.y+cameraPosition.y)*.5));
        gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
        #include <colorspace_fragment>
    }`
});
const shapes={
    box:new T.BoxGeometry(),round:new T.SphereGeometry(.5,8,6),
    tube:new T.CylinderGeometry(.5,.5,1,8),coat:new T.CylinderGeometry(.40,.50,1,8),
    canopy:umbrellaGeometry(),
    leg:cloth([[.16,-.5],[.36,-.46],[.42,-.33],[.38,-.24],[.48,.06],[.49,.32],[.41,.46],[.1,.5]]),
    bag:cloth([[.05,-.5],[.39,-.47],[.5,-.35],[.49,.29],[.43,.44],[.21,.5]]),
    parka:cloth([[0,-.5],[.45,-.5],[.5,-.45],[.45,-.08],[.415,.12],[.50,.34],[.49,.40],[.31,.48],[0,.5]])
};
const townsfolk=[];
function prototypeMesh(capacity,build){
    const verts=[],norms=[],colors=[],parts=[],indices=[];
    function piece(x,y,z,w,h,d,color,role=0,shape='box',tilt=0){
        const src=(typeof shape==='string'?shapes[shape].clone():shape).scale(w,h,d).rotateX(tilt).translate(x,y,z);
        const {position,normal}=src.attributes;
        const offset=parts.length;
        for(const i of src.index.array)indices.push(offset+i);
        for(let i=0;i<position.count;i++){
            verts.push(position.getX(i),position.getY(i),position.getZ(i));
            norms.push(normal.getX(i),normal.getY(i),normal.getZ(i));
            colors.push((color>>16)/255,(color>>8&255)/255,(color&255)/255);
            parts.push(role);
        }
    }
    build(piece);
    const geo=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',verts,3],['normal',norms,3],['pigment',colors,3],['part',parts,1]])
        geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    geo.setIndex(indices);
    geo.setAttribute('stride',new T.InstancedBufferAttribute(new Float32Array(capacity*2),2));
    const mesh=new T.InstancedMesh(geo,townShader,capacity);
    mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    scene.add(mesh);townsfolk.push(mesh);
    return mesh;
}
function place(mesh,x,y,z,angle,size,tint,phase=0){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    const k=mesh.count++,c=Math.cos(angle)*size,s=Math.sin(angle)*size;
    matrix.set(c,0,s,x, 0,size,0,y, -s,0,c,z, 0,0,0,1);
    mesh.setMatrixAt(k,matrix);
    mesh.instanceColor.setXYZ(k,(tint>>16)/255,(tint>>8&255)/255,(tint&255)/255);
    mesh.geometry.attributes.stride.setXY(k,phase,0);
}
// Three clears updateRanges after upload. Reuse the range object, even
// when a mesh was culled or hidden during the previous presentation.
function uploadPrefix(attribute,count){
    if(!count)return;
    const range=attribute.prefixRange ??= {start:0,count:0};
    range.count=count*attribute.itemSize;
    attribute.updateRanges[0]=range;
    attribute.needsUpdate=true;
}
function uploadTown(){
    for(const m of townsfolk){
        m.visible=m.count>0;
        if(!m.visible)continue;
        uploadPrefix(m.instanceMatrix,m.count);
        uploadPrefix(m.instanceColor,m.count);
        if(m===distantWalker || walkers.includes(m))uploadPrefix(m.geometry.attributes.stride,m.count);
    }
}
const ink=0x141b2a,white=0xf5fbff,blueGlass=0x284363;
const pedestrianColors=[0xf67a25,0xffcf48,0xb7e6db,0x334963,0x678eff,0x23dbb2,0xe54465,0xaf88ff];
function walker(umbrella,skin,hair){
    return prototypeMesh(90,p=>{
        // Waterproof jacket with a hood, seam tape, two front pockets and a zip.
        const long=skin===0x8e573d || skin===0x925439;
        p(0,1.14,0,.49,long?.76:.64,.334,white,13,'parka');
        p(0,1.44,-.047,.445,.22,.346,0x8995ac,13,'round',-.24);
        p(0,1.51,-.015,.145,.24,.14,skin,14,'tube');
        p(0,1.642,0,.228,.296,.243,skin,14,'round');
        p(0,1.704,-.025,.245,.21,.258,hair,14,'round');
        if(!umbrella){
            p(0,1.631,-.066,.322,.426,.335,0xb7c0cc,13,'round',-.3);
            p(0,1.766,.052,.302,.058,.24,0xb7c0cc,13,'round',.11);
        }
        p(0,1.562,.089,.211,.142,.144,0x1b2331,14,'round');
        p(0,1.655,.089,.24,.089,.125,0x0d1520,14,'round');
        p(0,1.666,.15,.166,.009,.01,0x87faff,15);
        p(0,1.455,.038,.329,.123,.275,0x2d3242,14,'round');
        p(0,1.16,.145,.017,.504,.023,ink,14);
        p(0,1.2,-.192,.357,.469,.234,0x182634,14,'bag');
        p(0,1.144,-.278,.298,.191,.107,0x384556,14,'round');
        p(0,1.272,-.303,.196,.014,.017,0x88efe9,15);
        for(const s of [-1,1]){
            p(.123*s,1.635,.008,.047,.142,.13,0x202838,14,'round');
            p(.14*s,1.63,.016,.027,.063,.071,0x597382,14,'round');
            p(.137*s,1.30,.106,.039,.334,.059,0x253040,14,'round',.08);
            p(.108*s,1.015,.128,.145,.144,.075,0xadb7c5,13,'round');
            p(.108*s,1.078,.151,.117,.012,.02,ink,14);
            p(.108*s,1.365,.143,.115,.016,.018,0xc3e6ee,14);
            // Articulated thighs, knee pads, trouser cuffs, boots and separate soles.
            p(s*.101,.67,0,.191,.503,.21,0x273446,10*s,'leg');
            p(s*.101,.468,.056,.17,.159,.124,0x1d2330,11*s,'round');
            p(s*.101,.295,0,.158,.424,.163,0x31384a,11*s,'leg');
            p(s*.101,.134,0,.158,.174,.196,ink,11*s,'tube');
            p(s*.101,.164,0,.16,.017,.20,0x647486,11*s,'tube');
            p(s*.101,.079,.053,.169,.145,.303,0x151b27,11*s,'round');
            p(s*.101,.034,.058,.175,.057,.31,0x3e4651,11*s,'round');
            const bent=umbrella&&s===1,arm=bent?14:12*s;
            p(s*.222,1.348,-.002,.177,.214,.20,0xb1b5b5,13,'round');
            p(s*.236,1.227,-.009,.156,.38,.177,0x334358,arm,'leg',.12);
            p(s*.236,1.255,-.004,.16,.029,.18,0x95afb8,arm,'tube',.12);
            p(s*.247,bent?1.105:.939,bent?.104:.026,.14,.322,.156,0x2b3544,arm,'leg',bent?1.86:-.46);
            p(s*.247,bent?1.157:.796,bent?.241:.109,.11,.152,.117,0x151827,arm,'round',-.32);
        }
        if(umbrella){
            p(.246,1.59,.243,.017,1.04,.017,0x989fab,14,'tube');
            p(.246,1.145,.243,.041,.206,.041,ink,14,'tube');
            p(.246,1.879,.243,1.405,.447,1.405,0x252731,14,'canopy');
            p(.246,1.891,.243,1.438,.454,1.438,white,13,'canopy');
            p(.246,2.127,.243,.04,.113,.04,0x33394d,14,'tube');
        }
    });
}
const walkers=[walker(false,0xc58864,0x281e29),walker(true,0x925439,0x191729),
    walker(false,0x8e573d,0x151b29),walker(true,0xf2bc9e,0x5d362a)];
const distantWalker=prototypeMesh(450,p=>{
    p(0,1.23,0,.52,.78,.34,white,13);
    p(0,1.64,0,.29,.28,.29,0x987866,14);
    for(const side of [-1,1])p(.11*side,.49,0,.19,.92,.19,ink,10*side);
});
const promenade=prototypeMesh(260,p=>{
    p(0,2.05,0,.1,4.1,.1,0x547082);
    p(0,.35,0,.29,.7,.29,ink);
    p(0,4.14,.42,.17,.12,1.04,0x40546a);
    p(0,4.02,.64,.21,.08,.54,0xffdb9c,2);
    p(0,2,-.08,.11,1.96,.07,0x76ffff,2);
});
const contact=new T.InstancedMesh(new T.PlaneGeometry(1.13,1.35).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`varying vec2 v;void main(){
            v=uv-.5;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
        fragmentShader:`varying vec2 v;void main(){
            gl_FragColor=vec4(.001,.002,.006,.78*(1.-smoothstep(.0,.5,length(v))));
        }`
    }),420);
contact.frustumCulled=false;scene.add(contact);
const balustrade=prototypeMesh(64,p=>{
    p(0,.95,0,77.4,.08,.14,0x607a8c);
    p(0,.45,0,77.4,.05,.06,0x314453);
    for(let i=-9;i<=9;i++)p(i*4.25,.48,0,.11,.96,.11,0x263645);
});
function crowd(cx,cz){
    contact.count=0;contact.visible=false;
    const radius=lean()?56:quality===0?88:quality===3?205:150;
    if(camera.position.y>radius+13)return;
    const close=lean()?14:quality===0?20:quality===3?44:30;
    const count=[22,14,28,40][quality];
    for(const [dx,dz] of offsets){
        if(Math.abs(dx)>3 || Math.abs(dz)>3)continue;
        const i=cx+dx,j=cz+dz;
        const b=cityTile(i,j).b;
        const range=Math.hypot(b.x-camera.position.x,12-camera.position.y,b.z-camera.position.z);
        if(b.water || range>radius+58 || !inView(b.x,12,b.z,60))continue;
        for(let side=0;side<4;side++){
            const a=side*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a);
            if(range<radius)place(balustrade,b.x+sn*38.65,12,b.z+cs*38.65,a,1,white);
            for(let k=-2;k<=2;k++){
                const x=b.x+cs*k*16+sn*38,z=b.z-sn*k*16+cs*38;
                if(inView(x,12,z,3) && Math.hypot(x-camera.position.x,12-camera.position.y,z-camera.position.z)<radius)
                    place(promenade,x,12,z,a+Math.PI,1,white);
            }
        }
        // Opposing pedestrian lanes circle the podium, clear of the tower footprint.
        for(let k=0;k<count;k++){
            const dir=k%2?-1:1;
            const r=dir>0?35.7:37.05;
            const speed=1.13+hash(i,j,dir+131)*.44;
            const travel=time*speed;
            const u=(k*8/count+hash(i,j,325)*7+dir*travel/r+80000)%8;
            // Blend two tangents around each corner along a quadratic arc.
            const bend=2.7;
            const side=Math.floor((u-bend/r)/2),a=side*Math.PI/2;
            const cs=Math.cos(a),sn=Math.sin(a),s=(u-2*side-1)*r;
            const q=Math.max(0,(s-r+bend)/(2*bend));
            const across=s-bend*q*q,out=r-bend*q*q;
            const x=b.x+across*cs+out*sn,z=b.z+out*cs-across*sn;
            if(!inView(x,12,z,2))continue;
            const d=Math.hypot(x-camera.position.x,12-camera.position.y,z-camera.position.z);
            if(d>radius)continue;
            const kind=Math.floor(hash(i,j,k+510)*4);
            const color=pedestrianColors[Math.floor(hash(i,j,k+430)*pedestrianColors.length)];
            const heading=a+dir*Math.PI/2+Math.atan2(q,1-q);
            const bodyScale=.93+hash(i,j,k+77)*.12;
            place(d<close?walkers[kind]:distantWalker,x,12,z,heading,bodyScale,color,travel*4.65+k);
            if(d<close){
                matrix.makeRotationY(heading).setPosition(x,12.018,z);
                contact.setMatrixAt(contact.count++,matrix);
            }
        }
    }
    contact.visible=contact.count>0;uploadPrefix(contact.instanceMatrix,contact.count);
}
