// Police share an immutable hull and material. Each car has its own pose.
const cruiser=new T.Mesh(hulls[1],new T.ShaderMaterial({
    uniforms:{...wetUniforms,livery:{value:new T.Vector3(.13,.21,.39)},power:{value:.76},braking:{value:0}},
    vertexShader:craft.material.vertexShader,fragmentShader:craft.material.fragmentShader,side:T.DoubleSide
}));
cruiser.scale.copy(craft.scale);
// Narrow shafts taper from the headlamps into the rain.
const lampBeam=new T.ShaderMaterial({
    uniforms:wetUniforms,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;varying float facing;
        void main(){
            v=uv;
            vec4 eye=modelViewMatrix*(instanceMatrix*vec4(position,1.));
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
const flashes=[new T.Color(),new T.Color()];
// Both sides of the additive light volume can be drawn in one pass.
lampBeam.forceSinglePass=true;
// Both cones have the same normal matrix. Share the vertices, lighting and
// draw call within each car, including every cloned pursuit vehicle.
const headlamps=new T.InstancedMesh(beamShape,lampBeam,2);
headlamps.position.set(0,.045,-9.6);headlamps.scale.y=.48;
headlamps.setMatrixAt(0,matrix.makeTranslation(-.73,0,0));
headlamps.setMatrixAt(1,matrix.makeTranslation(.73,0,0));
craft.add(headlamps);cruiser.add(headlamps.clone());
function rearCamera(){
    const x=pos.x+Math.sin(yaw)*8,z=pos.z-Math.cos(yaw)*8;
    craft.visible=safe(x,pos.y+2.1,z);
    if(craft.visible)camera.position.set(x,pos.y+2.1,z);
    else camera.position.copy(pos);
    camera.lookAt(pos.x-Math.sin(yaw)*10,pos.y-.75,pos.z+Math.cos(yaw)*10);
    sky.position.copy(camera.position);
}
// Sample exhaust positions on the simulation clock so curves survive slow frames.
const effectsRoot=new T.Group();
scene.add(effectsRoot);
const historySize=32;
const ribbons=Array.from({length:historySize},()=>({left:new T.Vector3(),right:new T.Vector3(),t:-10,power:0}));
let ribbonCursor=0,ribbonTime=0;
const lineGeo=new T.BufferGeometry(),lines=new T.BufferAttribute(new Float32Array(2*6*historySize*3),3);
const dye=new T.BufferAttribute(new Float32Array(lines.array.length),3);
lineGeo.setAttribute('position',lines);lineGeo.setAttribute('color',dye);
const streamers=new T.Mesh(lineGeo,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,
    vertexColors:true,blending:T.AdditiveBlending,opacity:.77,depthWrite:false}));
streamers.material.forceSinglePass=true;streamers.frustumCulled=false;effectsRoot.add(streamers);
function recordTrails(dt){
    ribbonTime+=dt;
    if(ribbonTime<1/60)return;
    ribbonTime-=1/60;
    const r=ribbons[ribbonCursor];
    ribbonCursor=(ribbonCursor+1)%historySize;
    r.t=time;r.power=motion.burst>0?1:motion.slide*Math.min(1,Math.abs(motion.slip)*2.8);
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    for(const s of [-1,1]){
        const x=s*1.25;
        (s<0?r.left:r.right).set(pos.x+x*cos-2.65*sin,pos.y-.12+x*Math.sin(motion.bank),pos.z+x*sin+2.65*cos);
    }
}
const sparksGeo=new T.BufferGeometry(),specks=new T.BufferAttribute(new Float32Array(38*6),3);
sparksGeo.setAttribute('position',specks);
const sparks=new T.LineSegments(sparksGeo,new T.LineBasicMaterial({color:0xff9f40,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}));
sparks.frustumCulled=false;effectsRoot.add(sparks);
const debris=Array.from({length:38},()=>new T.Vector3());
let sparkTime=-2;
function impactSparks(point,impact){
    wetUniforms.impactOrigin.value.copy(point);
    sparkTime=time;
    for(const v of debris)v.set(Math.random()-.5,Math.random()-.36,Math.random()-.5).multiplyScalar(Math.min(42,impact*1.31));
}
function drawEffects(){
    effectsRoot.visible=true;
    const elapsed=time-sparkTime;
    wetUniforms.blast.value=Math.max(0,1-elapsed*5);
    sparks.visible=elapsed<.53;
    if(sparks.visible){
        const origin=wetUniforms.impactOrigin.value;
        debris.forEach((v,i)=>{
            for(let k=0;k<2;k++){
                const t=Math.max(0,elapsed-.046*k);
                specks.setXYZ(2*i+k,origin.x+v.x*t,origin.y+v.y*t-12*t*t,origin.z+v.z*t);
            }
        });
        sparks.material.opacity=1-elapsed/.53;specks.needsUpdate=true;
    }
    let n=0;
    function vertex(r,side,s){
        const p=r[side],glow=r.power*Math.max(0,1-(time-r.t)*2);
        lines.setXYZ(n,p.x,p.y+s*.14*glow,p.z);
        dye.setXYZ(n++,glow*.23,glow*.92,glow*1.5);
    }
    for(let i=1;i<historySize;i++){
        const a=ribbons[(ribbonCursor+i-1)%historySize],b=ribbons[(ribbonCursor+i)%historySize];
        if(!a.power && !b.power || a.left.distanceToSquared(b.left)>25)continue;
        for(const side of ['left','right']){
            vertex(a,side,-1);vertex(a,side,1);vertex(b,side,1);
            vertex(a,side,-1);vertex(b,side,1);vertex(b,side,-1);
        }
    }
    streamers.visible=chase && craft.visible && n>0;
    if(streamers.visible){
        lineGeo.setDrawRange(0,n);
        uploadPrefix(lines,n);uploadPrefix(dye,n);
    }
}
