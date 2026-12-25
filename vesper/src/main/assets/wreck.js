// Split the actual non-indexed hull once, retaining the paint, glass and
// light attributes on every triangle. Keep a separate pivot for each assembly.
const wreckage=new T.Group();
const parts=[];
function splitCar(){
    const bins=Array.from({length:10},()=>[]);
    const attributes=craft.geometry.attributes,v=attributes.position;
    for(let i=0;i<v.count;i+=3){
        const x=(v.getX(i)+v.getX(i+1)+v.getX(i+2))/3;
        const y=(v.getY(i)+v.getY(i+1)+v.getY(i+2))/3;
        const z=(v.getZ(i)+v.getZ(i+1)+v.getZ(i+2))/3;
        const side=x>0?1:0;
        const id=Math.abs(x)>1.21?(z<0?2:4)+side:
            z< -2.02?6+side:y>.57 && z<2?1:z>2.65 && y>.5?8:z>2.9?9:0;
        bins[id].push(i,i+1,i+2);
    }
    bins.forEach((indices,i)=>{
        if(!indices.length)return;
        const geo=new T.BufferGeometry();
        for(const key of ['position','base','kind']){
            const a=attributes[key],data=new Float32Array(indices.length*a.itemSize);
            indices.forEach((src,dst)=>{
                for(let j=0;j<a.itemSize;j++)data[dst*a.itemSize+j]=a.array[src*a.itemSize+j];
            });
            geo.setAttribute(key,new T.BufferAttribute(data,a.itemSize));
        }
        const p=geo.attributes.position;
        for(let j=0;j<p.count;j++){
            const crush=Math.max(0,-p.getZ(j)-1.04);
            p.setZ(j,p.getZ(j)+crush*.56);
            p.setY(j,p.getY(j)+crush*(.13+.14*Math.sin(13*p.getX(j))));
            if(crush>.15)geo.attributes.kind.setX(j,0);
        }
        geo.computeVertexNormals();geo.computeBoundingBox();
        const pivot=geo.boundingBox.getCenter(new T.Vector3());
        geo.translate(-pivot.x,-pivot.y,-pivot.z);
        const piece=new T.Mesh(geo,craft.material);
        parts.push({piece,pivot,i});wreckage.add(piece);
    });
}
wreckage.scale.setScalar(.81);
const shatter=new T.Group(),flecks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),320);
flecks.frustumCulled=false;shatter.add(flecks);
const sparkObject=new T.Object3D(),sparkAxis=new T.Vector3(0,0,1),sparkDir=new T.Vector3();
// A small deterministic particle pool. Each trajectory is a function of impact
// time, so camera cuts and changes in refresh rate do not change the debris.
const shards=Array.from({length:320},(_,i)=>({
    x:(hash(i,8)-.5)*39,y:(hash(i,37)-.42)*29,z:hash(i,54)*24,
    delay:hash(i,22)*.115,size:.014+hash(i,3)*.035,life:.45+hash(i,6)*.75
}));
const smoke=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    uniforms:{grit:wetUniforms.grit,age:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
    varying vec2 offset;varying float id;
    void main(){
        id=float(gl_InstanceID);
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=position.xy*instanceMatrix[0].x;
        offset=uv-.5;gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    uniform sampler2D grit;
    uniform float age;
    varying vec2 offset;varying float id;
    void main(){
        vec2 st=offset*.038+vec2(id*.57,age*.012);
        float n=texture2D(grit,st).r*.52+texture2D(grit,st*2.7).r*.3+texture2D(grit,st*5.2).r*.18;
        float r=length(offset)+n*.18;
        float density=(1.-smoothstep(.2,.525,r))*smoothstep(.11,.47,n);
        float hot=clamp(1.34-age*1.52-r*1.37+sin(id*32.)*.21,0.,1.);
        vec3 c=mix(vec3(.038,.041,.054)*(.11+n),vec3(1.,.092,.005),smoothstep(.18,.49,hot));
        c+=vec3(1.,.78,.27)*smoothstep(.4,.99,hot);
        gl_FragColor=vec4(c,density*.86);
        #include <colorspace_fragment>
    }`
}),28);
smoke.frustumCulled=false;shatter.add(smoke);
eventScene.add(wreckage,shatter);
function drawDamage(r){
    const w=r.wreck,s=r.spark,age=w?r.shot*.248:s?time-s.at:100;
    wreckage.visible=smoke.visible=!!w;
    shatter.visible=!!w || age<.46;
    if(!shatter.visible)return;
    const a=shatter.position;
    if(w){
        if(!parts.length)splitCar();
        const sign=w.side<0?-1:1,energy=clamp(w.energy/74,.7,1.48);
        r.track.sample(r.d,w.side,w.up,wreckage.position);
        wreckage.rotation.set(wreckage.position.slope,-wreckage.position.heading,w.bank,'YXZ');
        r.track.sample(r.d+2.38,w.side,w.up,a);
        wetUniforms.impactOrigin.value.copy(a);
        wetUniforms.blast.value=4.8*Math.exp(-age*6)+.28;
        for(const {piece,pivot,i} of parts){
            const k=i===0?.12:i===1?.37:1;
            const side=i%2?1:-1;
            const twist=age*k*energy;
            piece.position.copy(pivot);
            piece.position.x+=age*(side*k*(3.7+i*.36)-sign*3+w.spin*.13);
            piece.position.z+=age*energy*(2.4+k*(3+1.85*Math.sin(i)));
            piece.position.y+=(i===1?6.7:Math.cos(i*13.8)*k*6)*age-6.06*age*age;
            piece.rotation.set(twist*(i%3-1)*4.3+age*.64,-sign*age+twist*side*3.1,twist*(2.8+Math.cos(i)*3.2));
        }
        smoke.material.uniforms.age.value=age;
        smoke.count=quality===1?11:28;
        for(let i=0;i<smoke.count;i++){
            const obj=shards[i];
            const size=(1.1+age*7.8)*(.65+obj.size*12);
            matrix.makeScale(size,size,size).setPosition(obj.x*.1*(age+.26),
                age*(3+obj.y*.24),obj.z*.121*(age+.065));
            smoke.setMatrixAt(i,matrix);
        }
        smoke.instanceMatrix.needsUpdate=true;
    }else{
        r.track.sample(s.d,s.x,s.y,a);
    }
    shatter.rotation.y=-a.heading;
    flecks.count=0;
    const count=w?(quality===1?130:320):52;
    for(let i=0;i<count;i++){
        const f=shards[i],t=age-f.delay*(w?1:.27);
        if(t<0 || t>f.life*(w?1:.36))continue;
        const hot=i%4!==0,scale=w?1:.55,width=f.size*scale;
        sparkDir.set(f.x*scale,f.y*scale,(w?1:-1)*f.z*scale);
        sparkObject.position.copy(sparkDir).multiplyScalar(t);
        sparkObject.position.y-=4.905*t*t;
        sparkDir.y-=9.81*t;
        sparkObject.quaternion.setFromUnitVectors(sparkAxis,sparkDir.normalize());
        if(!hot)sparkObject.rotateX(t*21+i);
        sparkObject.scale.set(hot?width:width*5,width,hot?width*14:width*7);
        sparkObject.updateMatrix();
        const j=flecks.count++;
        flecks.setMatrixAt(j,sparkObject.matrix);
        flecks.setColorAt(j,tint.setHex(!hot?(i%8?0x9fe0ef:0x344961):i%3===0?0xffefad:0xff7623));
    }
    flecks.instanceMatrix.needsUpdate=true;
    if(flecks.instanceColor)flecks.instanceColor.needsUpdate=true;
}
