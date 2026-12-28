// Instanced ribbons stay thin at a distance and have a sub-pixel falloff.
// Actual fall speed and apparent streak length are independent of frame rate.
const rainGeo=new T.InstancedBufferGeometry();
rainGeo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
rainGeo.setIndex([0,1,2,1,3,2]);
const drops=new Float32Array(5300*4);
for(let i=0;i<drops.length;i++)drops[i]=Math.random();
rainGeo.setAttribute('drop',new T.InstancedBufferAttribute(drops,4));
const rain=new T.Mesh(rainGeo,new T.ShaderMaterial({
    uniforms:{...climate,clock:wetUniforms.clock,motionBlur:{value:new T.Vector3()},
        pixel:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
    uniform float clock,storm,rainfall,daylight;
    uniform vec3 motionBlur,solar;
    uniform vec2 pixel;
    attribute vec4 drop;
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float box=drop.w>.75?16.:46.;
        vec3 velocity=vec3(1.+storm*4.+sin(clock*.65)*.7,-13.-drop.w*8.,.8+storm*2.);
        vec3 offset=mod(drop.xyz*box+velocity*clock-cameraPosition+.5*box,box)-.5*box;
        // Both smoothstep factors are identically zero at these limits.
        // Clip the entire ribbon before computing its screen-space width.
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
        color0=mix(vec3(.33,.51,.73),vec3(1.,.61,.3),brightness);
    }`,
    fragmentShader:`
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float mask=(1.-abs(uv0.x))*smoothstep(0.,.9,uv0.y);
        gl_FragColor=vec4(color0,alpha*mask);
        #include <colorspace_fragment>
    }`
}));
rain.frustumCulled=false;rain.renderOrder=4;scene.add(rain);
function updateRain(){
    const u=rain.material.uniforms;
    u.pixel.value.set(2/colorFrame.viewport.z,2/colorFrame.viewport.w);
    if(observing)u.motionBlur.value.set(0,0,0);
    else u.motionBlur.value.set(speed*Math.sin(yaw),motion.vertical,-speed*Math.cos(yaw));
    rainGeo.instanceCount=Math.floor((lean()?560:[1400,560,3600,5300][quality])*climate.rainfall.value);
}
