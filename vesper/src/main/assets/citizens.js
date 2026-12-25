// Merge each prototype once, then stream transforms and per-instance colours.
// Local +Z is the direction of travel. Joint numbers select the animated parts.
const townShader=new T.ShaderMaterial({
    uniforms:{...surfaceUniforms,clock:wetUniforms.clock},
    vertexShader:`
    uniform float clock;
    attribute vec3 pigment;
    attribute float part;
    attribute vec2 stride;
    varying vec3 tint,N,P;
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
        P=(instanceMatrix*vec4(p,1.)).xyz;
        N=normalize(mat3(instanceMatrix)*n);
        tint=pigment;
        if(id==1. || id==13.)tint*=instanceColor;
        glow=(id==2. || id==3.)?1.:0.;
        if(id==4.)glow=step(0.,sin(clock*12.+side*1.57));
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:lightingGLSL+`
    varying vec3 tint,N,P; varying float glow;
    void main(){
        vec3 n=normalize(N),d=P-cameraPosition;
        vec3 L=normalize(vec3(.24,.18,-1.));
        float sun=max(0.,dot(n,L));
        vec3 c=tint*(.42+.26*max(n.y,0.));
        c+=sun*tint*vec3(.62,.42,.3)*(detail?lightAt(P+n*.25):.65);
        c+=vec3(.17,.28,.36)*pow(1.-abs(dot(n,normalize(d))),3.);
        if(detail && length(d)<100.)c+=localLight(P,n)*(.36+tint*.4);
        c=mix(c,tint*1.28,glow);
        c=mix(c,vec3(.12,.23,.33),smoothstep(80.,415.,length(d))*.92);
        gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
        #include <colorspace_fragment>
    }`
});
const shapes={
    box:new T.BoxGeometry(),round:new T.SphereGeometry(.5,8,6),
    tube:new T.CylinderGeometry(.5,.5,1,8),coat:new T.CylinderGeometry(.40,.50,1,8),
    canopy:new T.SphereGeometry(.5,12,4,0,Math.PI*2,0,Math.PI*.52)
};
const townsfolk=[];
function prototypeMesh(capacity,build){
    const verts=[],norms=[],colors=[],parts=[],indices=[];
    function piece(x,y,z,w,h,d,color,role=0,shape='box',tilt=0){
        const src=shapes[shape].clone().scale(w,h,d).rotateX(tilt).translate(x,y,z);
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
function uploadTown(){
    for(const m of townsfolk){
        for(const attr of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.stride]){
            attr.clearUpdateRanges();
            if(m.count){
                attr.addUpdateRange(0,m.count*attr.itemSize);
                attr.needsUpdate=true;
            }
        }
    }
}
const ink=0x141b2a,white=0xf5fbff,blueGlass=0x284363;
const pedestrianColors=[0xf67a25,0xffcf48,0xb7e6db,0x334963,0x678eff,0x23dbb2,0xe54465,0xaf88ff];
function walker(umbrella,skin,hair){
    return prototypeMesh(90,p=>{
        p(0,1.14,0,.51,.64,.34,white,13,'coat');
        p(0,1.47,0,.41,.13,.31,0xc0ccd6,13,'tube');
        p(0,1.62,0,.255,.315,.255,skin,14,'round');
        p(0,1.68,-.026,.288,.24,.286,hair,14,'round');
        // Tinted visor and collar lights are readable at street-camera distance.
        p(0,1.64,.107,.232,.078,.073,0x142137,14);
        p(0,1.65,.145,.174,.017,.007,0x80eaf7,14);
        p(0,1.44,.162,.148,.04,.025,0x69e4db,14);
        p(0,1.21,-.19,.315,.39,.18,0x263645,14,'coat');
        p(0,1.25,-.28,.25,.034,.02,0xb7f0fa,14);
        for(const side of [-1,1]){
            const arm=umbrella && side===1?14:12*side;
            p(side*.113,.69,0,.176,.45,.183,0x24304a,10*side,'tube');
            p(side*.113,.30,0,.14,.42,.15,0x303d50,11*side,'tube');
            p(side*.113,.074,.053,.16,.135,.272,ink,11*side,'round');
            p(side*.244,1.23,0,.145,.38,.16,0x909db6,arm,'tube',.12);
            const bent=umbrella && side===1;
            p(side*.244,bent?1.105:.94,bent?.11:.045,.118,.3,.13,0x71879f,arm,'tube',bent?1.8:-.49);
            p(side*.244,bent?1.15:.804,bent?.26:.115,.12,.143,.12,skin,arm,'round');
        }
        if(umbrella){
            p(.24,1.6,.245,.023,.94,.023,0xb0c3cb,14,'tube');
            p(.24,1.89,.245,1.36,.53,1.36,white,13,'canopy');
            p(.24,2.16,.245,.06,.12,.06,0x33394d,14,'tube');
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
    contact.count=0;
    const radius=quality===1?88:quality===3?205:150;
    const close=quality===1?28:quality===3?76:49;
    const count=[22,14,28,40][quality];
    for(const [dx,dz] of offsets){
        if(Math.abs(dx)>3 || Math.abs(dz)>3)continue;
        const i=cx+dx,j=cz+dz;
        const b=block(i,j);
        const range=Math.hypot(b.x-camera.position.x,12-camera.position.y,b.z-camera.position.z);
        if(b.water || range>radius+58 || behindView(b.x,b.z,60))continue;
        for(let side=0;side<4;side++){
            const a=side*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a);
            if(range<radius)place(balustrade,b.x+sn*38.65,12,b.z+cs*38.65,a,1,white);
            for(let k=-2;k<=2;k++){
                const x=b.x+cs*k*16+sn*38,z=b.z-sn*k*16+cs*38;
                if(!behindView(x,z,2) && Math.hypot(x-camera.position.x,12-camera.position.y,z-camera.position.z)<radius)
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
            if(behindView(x,z,1))continue;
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
    contact.instanceMatrix.needsUpdate=true;
}
