// One back-face draw bounds all the illuminated volumes. Integrate along the
// view ray inside each finite cone, stopping at the first opaque surface.
const shaftScene=new T.Scene(),shaftLight=target();
const shaftGeometry=new T.InstancedBufferGeometry().copy(
    new T.CylinderGeometry(1,1,1,12).translate(0,.5,0));
const shaftCapacity=48;
for(const name of ['origin','axis','dye']){
    shaftGeometry.setAttribute(name,new T.InstancedBufferAttribute(
        new Float32Array(shaftCapacity*4),4).setUsage(T.DynamicDrawUsage));
}
shaftGeometry.instanceCount=0;
const shaftMaterial=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{...wetUniforms,depthMap:{value:null},clip:{value:new T.Vector2()},
        screenToDepth:{value:new T.Vector2()}},
    vertexShader:`
    attribute vec4 origin,axis,dye;
    varying vec3 exitPoint;
    flat varying vec4 source,beam,radiance;
    void main(){
        source=origin;beam=axis;radiance=dye;
        vec3 x=normalize(cross(axis.xyz,vec3(0.,1.,0.)));
        vec3 z=cross(x,axis.xyz);
        float s=position.y*axis.w;
        exitPoint=origin.xyz+s*axis.xyz+(x*position.x+z*position.z)*(origin.w+s*dye.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(exitPoint,1.);
    }`,
    fragmentShader:`
    uniform sampler2D depthMap,grit;
    uniform vec2 screenToDepth,clip;
    uniform float rainfall,clock;
    varying vec3 exitPoint;
    flat varying vec4 source,beam,radiance;
    void main(){
        vec3 sight=exitPoint-cameraPosition;
        float farT=length(sight);
        vec3 dir=-sight/farT;
        float z=texture2D(depthMap,gl_FragCoord.xy*screenToDepth).r;
        float eyeZ=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
        float first=max(0.,farT-eyeZ/max(.0001,(mat3(viewMatrix)*dir).z));
        vec3 q=exitPoint-source.xyz;
        float h=dot(q,beam.xyz),dh=dot(dir,beam.xyz);
        float end=farT;
        if(abs(dh)>.00001)end=min(end,((dh>0.?beam.w:0.)-h)/dh);
        if(first>=end)discard;
        // Solve |q_perp + t*d_perp|^2 = (radius + t*dr)^2 from
        // inside the cone. The cap bounds the interval for axial rays.
        vec3 lateral=q-h*beam.xyz,stepR=dir-dh*beam.xyz;
        float radius=source.w+h*radiance.w,dr=dh*radiance.w;
        float a=dot(stepR,stepR)-dr*dr;
        float b=dot(lateral,stepR)-radius*dr;
        float c=min(0.,dot(lateral,lateral)-radius*radius);
        float root=sqrt(max(0.,b*b-a*c));
        if(b>0.)end=min(end,-c/(root+b));
        else if(a>.000001)end=min(end,(root-b)/a);
        if(first>=end)discard;
        float stride=(end-first)*.25;
        float sum=0.;
        for(int i=0;i<4;i++){
            float t=first+(float(i)+.5)*stride;
            vec3 off=lateral+t*stepR;
            float s=(h+t*dh)/beam.w;
            float r=max(.01,radius+t*dr);
            float density=max(0.,1.-dot(off,off)/(r*r));
            sum+=density*density*(1.-smoothstep(.24,1.,s))/(r*(1.+s*2.7));
        }
        vec3 mid=exitPoint+dir*(.5*(first+end));
        float mist=textureLod(grit,(mid.xz+.4*mid.y-clock*vec2(1.7,.64))*.00073,0.).r;
        float fog=(.61+.56*rainfall)*(.79+.42*mist);
        float phase=.88+.35*max(0.,dh);
        gl_FragColor=vec4(radiance.rgb*min(3.,sum*stride)*fog*phase,1.);
    }`
});
const shafts=new T.Mesh(shaftGeometry,shaftMaterial);
shafts.frustumCulled=false;
shaftScene.add(shafts);
const shaftBounds=new T.Sphere(),beamAim=new T.Vector3();
function addShaft(x,y,z,dx,dy,dz,length,width,red,green,blue,power){
    const g=shaftGeometry;
    if(g.instanceCount>=shaftCapacity)return;
    const aim=beamAim.set(dx,dy,dz).normalize();
    shaftBounds.center.set(x,y,z).addScaledVector(aim,length*.5);
    shaftBounds.radius=length*.55;
    if(!cityFrustum.intersectsSphere(shaftBounds))return;
    const i=g.instanceCount++,attrs=g.attributes;
    attrs.origin.setXYZW(i,x,y,z,.69);
    attrs.axis.setXYZW(i,aim.x,aim.y,aim.z,length);
    attrs.dye.setXYZW(i,red*power,green*power,blue*power,width);
}
function gatherShafts(view){
    const g=shaftGeometry;
    g.instanceCount=0;
    if(lean())return;
    const eye=view.position,reach=quality===3?340:quality===2?285:225;
    if(patrolRoot.visible && cityPatrol.crew.length){
        for(const u of cityPatrol.crew){
            if(!u.model.visible)continue;
            const p=u.at,dist=pos.distanceTo(p);
            if(dist<8 || dist>132 || !lineOfSight(p,pos))continue;
            addShaft(p.x,p.y-.48,p.z,pos.x-p.x,pos.y-p.y-.9,pos.z-p.z,
                Math.min(118,dist+15),.085,.27,.68,1.,.21*(1-T.MathUtils.smoothstep(dist,102,132)));
        }
    }
    for(const tile of activeTiles){
        if(tile.range2>20)break;
        const {b,projector}=tile;
        if(!projector)continue;
        const {x,y,z,dir,phase}=projector;
        const dist=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
        if(dist>reach)continue;
        const pulse=Math.sin(time*.49+phase);
        const fade=1-T.MathUtils.smoothstep(dist,reach*.59,reach);
        const tint=b.type===1 || phase>4.5;
        const gold=b.type===1;
        const strength=fade*(.285+.17*climate.rainfall.value);
        addShaft(x,y,z,dir*(.68+.21*pulse),.83,.56*Math.cos(time*.39+phase),
            165,.118,tint?1.:.04,gold?.48:tint?.053:.56,gold?.09:tint?.53:1.,strength);
    }
    const a=g.attributes;
    uploadPrefix(a.origin,g.instanceCount);uploadPrefix(a.axis,g.instanceCount);uploadPrefix(a.dye,g.instanceCount);
}
function scatterLight(view,input){
    const u=shaftMaterial.uniforms;
    u.depthMap.value=input.depthTexture;
    u.clip.value.set(view.near,view.far);
    const vp=input.viewport;
    u.screenToDepth.value.set(vp.z/input.width/shaftLight.width,vp.w/input.height/shaftLight.height);
    renderer.setRenderTarget(shaftLight);
    renderer.render(shaftScene,view);
}
