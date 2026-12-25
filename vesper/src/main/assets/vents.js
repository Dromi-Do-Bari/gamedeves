// Exposed service plants use one pool of rotating fans and expanding vapour.
// Switch the pool with the surrounding block, independently of flight physics.
const plant=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:wetUniforms,
    vertexShader:`
    varying vec2 v;
    void main(){
        v=uv-.5;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec2 v;
    uniform float clock;
    void main(){
        float r=length(v);
        float a=atan(v.y,v.x);
        float fin=step(.02,sin(a*8.+r*8.-clock*10.));
        float wire=step(.84,cos(a*20.))+.72*step(.91,sin(r*66.));
        float face=(r<.098 || r>.46)?1.:.09+.38*fin+.48*wire;
        gl_FragColor=vec4(vec3(.061,.084,.106)*face,1.);
        #include <colorspace_fragment>
    }`
}),240);
const vaporGeo=new T.InstancedBufferGeometry();
const quadGeometry=new T.PlaneGeometry(1,1);
vaporGeo.setAttribute('position',quadGeometry.attributes.position);
vaporGeo.setIndex(quadGeometry.index);
const vents=new T.InstancedBufferAttribute(new Float32Array(112*4),4);
vaporGeo.setAttribute('outlet',vents);
const vapor=new T.Mesh(vaporGeo,new T.ShaderMaterial({
    uniforms:wetUniforms,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
    uniform float clock,storm;
    attribute vec4 outlet;
    varying vec2 v;
    varying float age,opacity;
    void main(){
        age=fract(clock*.135+outlet.w);
        vec3 p=outlet.xyz;
        p+=vec3((1.+storm*2.7)*age*age*3.35,age*8.,sin(age*4.+outlet.w)*1.6*age);
        float dist=length(p-cameraPosition);
        vec4 eye=viewMatrix*vec4(p,1.);
        v=position.xy;
        eye.xy+=v*vec2(4.+age*9.,5.+age*11.);
        opacity=(1.-smoothstep(80.,225.,dist))*smoothstep(.0,.19,age)*(1.-age);
        gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    varying vec2 v;
    varying float age,opacity;
    uniform sampler2D grit;
    uniform float storm,daylight;
    void main(){
        vec2 uv=v*.041+age*vec2(.01,-.02);
        float billow=texture2D(grit,uv).r*.68+texture2D(grit,uv*2.44).r*.32;
        float density=(1.-smoothstep(.03,.44,length(v)))*smoothstep(.24,.89,billow);
        vec3 c=mix(vec3(.14,.28,.39),vec3(.69,.58,.49),daylight*(1.-storm));
        gl_FragColor=vec4(c,density*opacity*.56);
        #include <colorspace_fragment>
    }`
}));
vapor.frustumCulled=plant.frustumCulled=false;
scene.add(plant,vapor);
function placeVents(cx,cz){
    plant.count=0;vaporGeo.instanceCount=0;
    for(const [x,z] of offsets){
        if(x*x+z*z>[10,4,16,24][quality])break;
        const b=block(cx+x,cz+z);
        if(b.water)continue;
        for(const k of [-1,1]){
            const a=b.x+27.4*k,d=b.z+22*k;
            matrix.makeScale(3.35,1,3.35).setPosition(a,19.086,d);
            plant.setMatrixAt(plant.count++,matrix);
            if(quality===1 || x*x+z*z>9 || k<0)continue;
            for(let i=0;i<3;i++){
                vents.setXYZW(vaporGeo.instanceCount++,a,18.5,d,hash(cx+x,cz+z,428)+i/3);
            }
        }
    }
    plant.instanceMatrix.needsUpdate=vents.needsUpdate=true;
}
