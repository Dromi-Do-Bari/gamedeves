// Instanced ribbons stay thin at a distance and have a sub-pixel falloff.
// Actual fall speed and apparent streak length are independent of frame rate.
const rainGeo=new T.InstancedBufferGeometry();
rainGeo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3));
rainGeo.setIndex([0,1,2,1,3,2]);
const drops=new Float32Array(5300*4);
for(let i=0;i<drops.length;i++)drops[i]=Math.random();
rainGeo.setAttribute('drop',new T.InstancedBufferAttribute(drops,4));
const rain=new T.Mesh(rainGeo,new T.ShaderMaterial({
    uniforms:{...climate,roof:{value:new T.Vector3(0,-9999,0)},along:{value:new T.Vector3()},clock:wetUniforms.clock,motionBlur:{value:new T.Vector3()},
        pixel:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
    uniform float clock,storm,rainfall,daylight;
    uniform vec3 motionBlur,solar,roof,along;
    uniform vec2 pixel;
    attribute vec4 drop;
    varying float alpha;
    varying vec2 uv0;
    varying vec3 color0;
    void main(){
        float box=drop.w>.75?16.:46.;
        vec3 velocity=vec3(1.+storm*4.+sin(clock*.65)*.7,-13.-drop.w*8.,.8+storm*2.);
        vec3 offset=mod(drop.xyz*box+velocity*clock-cameraPosition+.5*box,box)-.5*box;
        vec4 a=projectionMatrix*viewMatrix*vec4(cameraPosition+offset,1.);
        vec4 b=projectionMatrix*viewMatrix*vec4(cameraPosition+offset+(velocity-motionBlur)*(.013+.006*drop.w),1.);
        vec2 shift=(b.xy/max(.1,b.w)-a.xy/max(.1,a.w))/pixel;
        vec2 side=normalize(vec2(-shift.y,shift.x)+.0001);
        vec4 vertex=mix(a,b,position.y);
        float dist=length(offset);
        vertex.xy+=side*pixel*position.x*vertex.w*clamp(2.4/max(.4,dist),.77,2.);
        gl_Position=vertex;
        uv0=position.xy;
        float brightness=pow(max(0.,dot(normalize(offset),solar)),12.)*daylight*(1.-storm);
        alpha=(1.-smoothstep(.15,.5,dist/box))*smoothstep(.8,2.,dist)*(.16+.48*rainfall)*(.65+.35*drop.w);
        vec3 local=cameraPosition+offset-roof;
        float depth=abs(dot(local,along));
        float across=abs(dot(local.xz,vec2(-along.z,along.x)));
        if(abs(local.y)<10. && depth<30. && across<8.)alpha=0.;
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
    u.pixel.value.set(2/renderer.domElement.width,2/renderer.domElement.height);
    if(observing)u.motionBlur.value.set(0,0,0);
    else u.motionBlur.value.set(speed*Math.sin(yaw),motion.vertical,-speed*Math.cos(yaw));
    rainGeo.instanceCount=Math.floor([2700,1100,3800,5300][quality]*climate.rainfall.value);
}
// Integrate inscattered light up to the nearest opaque surface, in a low
// resolution buffer. Linear eye distance comes from the resolved depth texture.
const air=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
const volume=new T.ShaderMaterial({
    uniforms:{...wetUniforms,depth:{value:null},eye:{value:new T.Matrix4()},lens:{value:new T.Vector2()}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:atmosphere+lightingGLSL+`
    varying vec2 v;
    uniform sampler2D depth;
    uniform mat4 eye;
    uniform vec2 lens;
    void main(){
        float z=texture2D(depth,v).r;
        vec3 ray=mat3(eye)*vec3((v*2.-1.)*lens,-1.);
        float farPlane=1600.,nearPlane=.4;
        float range=min(260.,length(ray)*nearPlane/(1.-z*(1.-nearPlane/farPlane)));
        vec3 origin=eye[3].xyz;
        vec3 dir=normalize(ray);
        float phase=pow(max(0.,dot(dir,solar)),8.);
        float jitter=grain(gl_FragCoord.xy/256.);
        float opacity=0.,rays=0.;
        for(int i=0;i<10;i++){
            vec3 p=origin+dir*((float(i)+jitter)*.1*range);
            vec3 q=(sunVP*vec4(p,1.)).xyz*.5+.5;
            float light=step(q.z-.0004,texture2D(sunDepth,q.xy).r);
            light=mix(light,.42,smoothstep(.42,.51,max(abs(q.x-.5),abs(q.y-.5))));
            float wind=grain(p.xz*.0019+p.y*.00085+clock*.00038);
            float density=(.28+1.7*wind*wind)*(.35+exp(-abs(p.y-24.)*.016));
            float stepFog=range*.000105*density;
            rays+=stepFog*light;
            opacity+=stepFog;
        }
        vec3 fog=vec3(.11,.24,.34)*opacity*(.44+storm*1.35);
        fog+=vec3(.97,.53,.225)*rays*(.64+phase*2.7)*sunlightPower();
        gl_FragColor=vec4(fog,opacity);
    }`
});
function scatter(){
    const u=volume.uniforms;
    u.depth.value=colorFrame.depthTexture;
    u.eye.value.copy(camera.matrixWorld);
    u.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    screenQuad.material=volume;
    renderer.setRenderTarget(air);renderer.render(passScene,screenCamera);
}
