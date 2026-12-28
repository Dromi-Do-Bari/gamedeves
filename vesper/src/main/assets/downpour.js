// Instanced ribbons stay thin at a distance and have a sub-pixel falloff.
// Actual fall speed and apparent streak length are independent of frame rate.
const rainGeo=new T.InstancedBufferGeometry();
rainGeo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
rainGeo.setIndex([0,1,2,1,3,2]);
const drops=new Float32Array(5300*4);
for(let i=0;i<drops.length;i++)drops[i]=Math.random();
rainGeo.setAttribute('drop',new T.InstancedBufferAttribute(drops,4));
const rain=new T.Mesh(rainGeo,new T.ShaderMaterial({
    uniforms:{...surfaceUniforms,clock:wetUniforms.clock,wind:{value:0},motionBlur:{value:new T.Vector3()},
        pixel:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
    uniform float clock,storm,rainfall,daylight,wind;
    uniform vec3 motionBlur,solar,sirenPos,sirenTint;
    uniform vec2 pixel;
    attribute vec4 drop;
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float box=drop.w>.75?16.:46.;
        // Integrate gusts rather than multiplying instantaneous wind by uptime.
        vec3 velocity=vec3(1.,-13.-drop.w*8.,.8);
        vec3 gust=vec3(4.*wind-1.077*cos(clock*.65),0.,2.*wind);
        vec3 offset=mod(drop.xyz*box+velocity*clock+gust-cameraPosition+.5*box,box)-.5*box;
        // Both smoothstep factors are identically zero at these limits.
        // Clip the entire ribbon before computing its screen-space width.
        velocity+=vec3(4.*storm+.7*sin(clock*.65),0.,2.*storm);
        float d2=dot(offset,offset);
        if(d2>=.25*box*box || d2<=.64){
            gl_Position=vec4(0.,0.,2.,1.);return;
        }
        vec4 a=projectionMatrix*viewMatrix*vec4(cameraPosition+offset,1.);
        vec4 b=projectionMatrix*viewMatrix*vec4(cameraPosition+offset+(velocity-motionBlur)*(.013+.006*drop.w),1.);
        vec2 shift=(b.xy/max(.1,b.w)-a.xy/max(.1,a.w))/pixel;
        vec2 side=normalize(vec2(-shift.y,shift.x)+.0001);
        vec4 vertex=mix(a,b,position.y);
        float dist=sqrt(d2);
        vertex.xy+=side*pixel*position.x*vertex.w*clamp(2.4/max(.4,dist),.77,2.);
        gl_Position=vertex;
        uv0=position.xy;
        float brightness=pow(max(0.,dot(normalize(offset),solar)),12.)*daylight*(1.-storm);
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
    u.wind.value+=dt*climate.storm.value;
    u.pixel.value.set(2/colorFrame.viewport.z,2/colorFrame.viewport.w);
    if(observing)u.motionBlur.value.set(0,0,0);
    else{
        const s=Math.sin(yaw),c=Math.cos(yaw);
        u.motionBlur.value.set(speed*s+motion.lateral*c,motion.vertical,-speed*c+motion.lateral*s);
    }
    rainGeo.instanceCount=Math.floor((lean()?560:[1400,560,3600,5300][quality])*climate.rainfall.value);
}
