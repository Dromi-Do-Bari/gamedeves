// Instanced ribbons stay thin at a distance and have a sub-pixel falloff.
// Actual fall speed and apparent streak length are independent of frame rate.
const rainGeo=new T.InstancedBufferGeometry();
rainGeo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
rainGeo.setIndex([0,1,2,1,3,2]);
const drops=new Float32Array(5300*4);
for(let i=0;i<drops.length;i++)drops[i]=Math.random();
// The immutable field lives in world space. Only upload ribbons whose swept
// segment can reach the frustum, preserving their original blending order.
const visibleDrops=new T.InstancedBufferAttribute(new Float32Array(drops.length),4);
visibleDrops.setUsage(T.DynamicDrawUsage);
rainGeo.setAttribute('drop',visibleDrops);
let rainPopulation=0,rainWind=0;
const rain=new T.Mesh(rainGeo,new T.ShaderMaterial({
    uniforms:{...surfaceUniforms,wind:{value:new T.Vector2()},motionBlur:{value:new T.Vector3()},
        pixel:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
    uniform float storm,rainfall,daylight;
    uniform vec2 wind;
    uniform vec3 motionBlur,solar,sirenPos,sirenTint;
    uniform vec2 pixel;
    attribute vec4 drop;
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float box=drop.w>.75?16.:46.;
        vec3 velocity=vec3(wind.x,-13.-drop.w*8.,wind.y);
        vec3 offset=drop.xyz;
        vec4 eye=vec4(mat3(viewMatrix)*offset,1.);
        vec4 a=projectionMatrix*eye;
        eye.xyz+=mat3(viewMatrix)*(velocity-motionBlur)*(.013+.006*drop.w);
        vec4 b=projectionMatrix*eye;
        vec2 shift=(b.xy/max(.1,b.w)-a.xy/max(.1,a.w))/pixel;
        vec2 side=normalize(vec2(-shift.y,shift.x)+.0001);
        vec4 vertex=mix(a,b,position.y);
        float dist=length(offset);
        vertex.xy+=side*pixel*position.x*vertex.w*clamp(2.4/max(.4,dist),.77,2.);
        gl_Position=vertex;
        uv0=position.xy;
        float brightness=pow(max(0.,dot(offset/dist,solar)),12.)*daylight*(1.-storm);
        alpha=(1.-smoothstep(.15,.5,dist/box))*smoothstep(.8,2.,dist)*(.16+.48*rainfall)*(.65+.35*drop.w);
        vec3 lamp=sirenPos-cameraPosition-offset;
        color0=mix(vec3(.27,.46,.74),vec3(1.,.61,.3),brightness);
        color0+=sirenTint*1.35/(1.+.007*dot(lamp,lamp));
    }`,
    fragmentShader:`
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float mask=(1.-abs(uv0.x))*smoothstep(.0,.68,uv0.y)*(1.-smoothstep(.81,1.,uv0.y));
        gl_FragColor=vec4(color0,alpha*mask);
        #include <colorspace_fragment>
    }`
}));
rain.frustumCulled=false;rain.renderOrder=4;scene.add(rain);
function updateRain(dt=0){
    const u=rain.material.uniforms;
    const storm=climate.storm.value;
    rainWind+=dt*storm;
    u.wind.value.set(1+4*storm+.7*Math.sin(time*.65),.8+2*storm);
    u.pixel.value.set(2/colorFrame.viewport.z,2/colorFrame.viewport.w);
    if(opening.active)u.motionBlur.value.set(0,0,-opening.speed);
    else if(observing)u.motionBlur.value.set(0,0,0);
    else{
        const s=Math.sin(yaw),c=Math.cos(yaw);
        u.motionBlur.value.set(speed*s+motion.lateral*c,motion.vertical,-speed*c+motion.lateral*s);
    }
    rainPopulation=Math.floor((lean()?560:[1400,560,3600,5300][quality])*climate.rainfall.value);
    const eye=camera.position,m=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements;
    const dx=time+4*rainWind-1.077*Math.cos(time*.65)-eye.x;
    const dy=-13*time-eye.y,dz=.8*time+2*rainWind-eye.z;
    // Allow a full exposure of relative motion at grazing angles, plus
    // ribbon width and projection round-off. Do not pop at screen edges.
    const margin=.019*(u.motionBlur.value.length()+23)+.09;
    const sx=margin*Math.sqrt(1+p[0]*p[0]),sy=margin*Math.sqrt(1+p[5]*p[5]);
    const out=visibleDrops.array;
    let n=0;
    for(let i=0;i<rainPopulation*4;i+=4){
        const w=drops[i+3],box=w>.75?16:46;
        let x=drops[i]*box+dx,y=drops[i+1]*box+dy-8*time*w,z=drops[i+2]*box+dz;
        x-=Math.floor(x/box+.5)*box;
        y-=Math.floor(y/box+.5)*box;
        z-=Math.floor(z/box+.5)*box;
        const d2=x*x+y*y+z*z;
        if(d2>=.25*box*box || d2<=.64)continue;
        const depth=-(m[2]*x+m[6]*y+m[10]*z);
        if(depth<camera.near-margin || Math.abs(m[0]*x+m[4]*y+m[8]*z)*p[0]>depth+sx ||
            Math.abs(m[1]*x+m[5]*y+m[9]*z)*p[5]>depth+sy)continue;
        out[n++]=x;out[n++]=y;out[n++]=z;out[n++]=w;
    }
    rainGeo.instanceCount=n/4;
    uploadPrefix(visibleDrops,n/4);
}
