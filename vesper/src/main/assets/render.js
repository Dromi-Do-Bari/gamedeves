// Quarter-resolution glow keeps bright sources soft without blurring the geometry.
const presets=['Авто','Экономия','Средняя','Высокая'];
let quality=0,scale=1,frameSum=0,frameCount=0;
try{quality=clamp(parseInt(localStorage.vesperQuality)||0,0,presets.length-1)}catch(e){}
const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer,colorSpace:T.SRGBColorSpace});
const colorFrame=target(true),softA=target(),softB=target(),reflection=target(true);
const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const passScene=new T.Scene(),screenQuad=new T.Mesh(new T.PlaneGeometry(2,2));
screenQuad.frustumCulled=false;passScene.add(screenQuad);
// Project the sun into the lens once per frame. A visibility ray through
// the existing collision grid avoids a synchronous GPU depth readback.
const disk=new T.Vector3(),lensSun={value:new T.Vector4()};
let exposed=0;
const toSun=new T.Vector3(),sunSample=new T.Vector3(Infinity,0,0);
let lit=true,sampledSeed;
function exposeSun(dt){
    const u=lensSun.value;
    disk.copy(camera.position).addScaledVector(climate.solar.value,quality===1?396:590);
    const bright=climate.daylight.value*(1-climate.storm.value);
    const visible=bright>.01 && viewDir.dot(climate.solar.value)>.4 && lineOfSight(camera.position,disk);
    if(bright>.01 && (sampledSeed!==seed || sunSample.distanceToSquared(pos)>1.44)){
        sampledSeed=seed;
        sunSample.copy(pos);toSun.copy(pos).addScaledVector(climate.solar.value,quality===1?396:590);
        lit=lineOfSight(pos,toSun);
    }
    const coat=wetUniforms.clearSun;
    coat.value=damp(coat.value,lit?1:.06,14,Math.min(dt,.1));
    exposed=damp(exposed,visible?bright:0,13,Math.min(dt,.1));
    disk.project(camera);
    u.set(.5+.5*disk.x,.5+.5*disk.y,Math.min(bright,exposed),camera.aspect);
}
const diffusion=`
    if(lensSun.z>.005){
        vec2 d=(v-lensSun.xy)*vec2(lensSun.w,1.);
        float r2=dot(d,d);
        vec2 ghost=(v-.5+.38*(lensSun.xy-.5))*vec2(lensSun.w,1.);
        float streak=1./(1.+d.x*d.x*33.+d.y*d.y*11800.);
        float halo=.23/(1.+r2*25.)+.36/(1.+r2*210.)+.24*streak;
        c+=lensSun.z*(vec3(1.,.45,.117)*halo+vec3(.012,.036,.048)/(1.+dot(ghost,ghost)*87.));
    }
`;
function pass(fragmentShader){
    return new T.ShaderMaterial({
        uniforms:{...climate,lensSun,extent:{value:new T.Vector2(1,1)},rush:{value:0},clock:wetUniforms.clock,volumetric:{value:false},fogLight:{value:air.texture},source:{value:null},stepUV:{value:new T.Vector2()},glow:{value:softA.texture}},
        depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`uniform vec4 lensSun;uniform sampler2D source,glow,fogLight;uniform bool volumetric;uniform float clock,rainfall,rush;uniform vec2 stepUV,extent;varying vec2 v;
        void main(){`+fragmentShader+'\n}'
    });
}
// Keep a single backing store even when the internal viewport changes.
// Clamp every tap to the last rendered texel so a smaller frame never leaks
// the previous frame into the top or right edge during upscaling.
const resolveEdges=pass(`
    vec2 hi=extent-stepUV*.5;
    vec2 uv=clamp(v*extent,stepUV*.5,hi);
    vec3 c=texture2D(source,uv).rgb;
    const vec3 luma=vec3(.265,.64,.095);
    // Compare opposite diagonal pairs. The lower-contrast pair lies
    // along the edge. Reuse its samples instead of a second lookup.
    vec2 h=stepUV*.66;
    vec2 lo=max(uv-h,stepUV*.5),up=min(uv+h,hi);
    vec3 ne=texture2D(source,up).rgb,sw=texture2D(source,lo).rgb;
    vec3 nw=texture2D(source,vec2(lo.x,up.y)).rgb,se=texture2D(source,vec2(up.x,lo.y)).rgb;
    float a=abs(dot(ne-sw,luma)),b=abs(dot(nw-se,luma));
    vec3 pair=mix(ne+sw,nw+se,step(b,a))*.5;
    float gain=smoothstep(.018,.135,abs(a-b));
    c=mix(c,pair,.73*gain);
    c=mix(vec3(dot(c,luma)),c,1.105);
    c=max(vec3(.0),c)*(1.13-.42*dot(v-.5,v-.5));
    ${diffusion}
    c=c*(1.+c*.2)/(1.+c*.37);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
`);
const extract=pass(`
    vec3 c=vec3(0.);
    for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
        vec3 a=texture2D(source,v+vec2(float(x),float(y))*stepUV).rgb;
        c+=a*smoothstep(.22,.91,max(a.r,max(a.b,a.g)));
    }
    gl_FragColor=vec4(c*.25,1.);`);
const blur=pass(`
    vec3 c=texture2D(source,v).rgb*.24;
    c+=.25*(texture2D(source,v+stepUV*1.35).rgb+texture2D(source,v-stepUV*1.35).rgb);
    c+=.13*(texture2D(source,v+stepUV*3.1).rgb+texture2D(source,v-stepUV*3.1).rgb);
    gl_FragColor=vec4(c,1.);`);
const compose=pass(`
    vec2 uv=v;
    // Sparse refracting water beads collect at the edge of the canopy in a storm.
    float bead=0.;
    if(volumetric && rainfall>.48){
        vec2 g=v*vec2(46.,23.);
        float mask=smoothstep(.14,.46,length(v-.5));
        g.y+=clock*.86;
        vec2 cell=floor(g);
        float h=fract(sin(dot(mod(cell,83.),vec2(22.13,42.72)))*793.6);
        vec2 pos=fract(g)-vec2(.16+.66*h,.5+.18*sin(5.*h+clock));
        float r=.031+h*.085;
        float radius=length(pos*vec2(1.,.82));
        float w=mask*smoothstep(.48,1.,rainfall)*step(.70,h)*(1.-smoothstep(.73*r,r,radius));
        uv-=pos*w*.09;
        bead=w*smoothstep(.3*r,.86*r,radius)*max(0.,pos.y/r);
    }
    vec3 c=texture2D(source,uv).rgb;
    // Keep the car and vanishing point sharp. Only the edges streak under load.
    if(rush>.01){
        vec2 shift=(uv-.5)*rush*.016*smoothstep(.22,.58,length(uv-.5));
        for(int i=1;i<=4;i++)c+=texture2D(source,uv-shift*float(i)).rgb;
        c*=.2;
    }
    if(volumetric){
        vec4 mist=texture2D(fogLight,uv);
        c=c*(1.-.26*mist.a)+mist.rgb*.59;
    }
    vec3 bloom=texture2D(glow,uv).rgb;
    c+=bloom*.62+vec3(.14,.19,.24)*bead;
    c*=1.076-.42*dot(v-.5,v-.5);
    c=mix(vec3(dot(c,vec3(.22,.71,.07))),c,1.08);
    c=max(vec3(0.),c);
    // Filmic shoulder keeps the hue of signs and highlights in the rain.
    ${diffusion}
    c=c*(1.+c*.26)/(1.+c*.49);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
`);
function drawPass(material,input,out,x=0,y=0){
    material.uniforms.source.value=input.texture;
    material.uniforms.stepUV.value.set(x,y);
    if(material===resolveEdges){
        const vp=input.viewport;
        material.uniforms.extent.value.set(vp?vp.z/input.width:1,vp?vp.w/input.height:1);
    }
    screenQuad.material=material;
    renderer.setRenderTarget(out);
    renderer.render(passScene,screenCamera);
}
// Keep the WebView surface allocated. In lean mode let the compositor
// magnify the resolved subrectangle instead of filtering the same edge
// several times at full window resolution.
function presentViewport(){
    const {z:w,w:h}=colorFrame.viewport;
    const canvas=renderer.domElement;
    const compact=lean() && scale<1;
    renderer.setViewport(0,0,compact?w:canvas.width,compact?h:canvas.height);
    canvas.style.transform=compact?'scale('+canvas.width/w+','+canvas.height/h+')':'';
}
function applyViewport(){
    const w=colorFrame.width,h=colorFrame.height;
    const wasLean=wetUniforms.lightweight.value;
    wetUniforms.lightweight.value=lean();
    if(lean()!==wasLean)repack=true;
    colorFrame.viewport.set(0,0,Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
    presentViewport();
}
function sizeTargets(){
    const cap=[896,640,1440,1792][quality];
    const factor=Math.min(devicePixelRatio*(quality===3?1.55:quality===2?1.35:1),cap/width,Math.sqrt(cap*cap*.57/width/height));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    repack=true;
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false);
    air.setSize(quality===3?Math.ceil(w/4):1,quality===3?Math.ceil(h/4):1);
    const samples=quality>=2?Math.min(renderer.capabilities.maxSamples,quality===3?4:2):0;
    // A preset change can leave the dimensions unchanged on a capped screen.
    if(samples!==colorFrame.samples || !!colorFrame.depthTexture!==(quality===3)){
        colorFrame.dispose();
        colorFrame.depthTexture=quality===3?new T.DepthTexture(1,1,T.UnsignedIntType):null;
        colorFrame.samples=samples;
    }
    towers.material=quality<2?streetShader:studioCity;
    sky.material=quality<2?skyShader:studioSky;
    colorFrame.setSize(w,h);applyViewport();
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    const ratio=quality===3?.56:.4;
    reflection.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
    if(quality!==3 && surfaceUniforms.sunDepth.value){
        sunlightTarget.dispose();
        surfaceUniforms.sunDepth.value=null;
    }
    compose.uniforms.volumetric.value=quality===3;
    surfaceMode();shadowDirty=true;
    $('quality').textContent='Графика · '+presets[quality];
}
$('quality').onclick=()=>{
    resetBudget();
    quality=(quality+1)%presets.length;cell='';scale=1;frameCount=frameSum=0;
    try{localStorage.vesperQuality=quality}catch(e){}
    sizeTargets();
};
const reflectedCamera=new T.PerspectiveCamera();
// A mirror needs the skyline, road users and lights. Avoid rendering rain,
// steam, impact particles and transparent light cones a second time.
reflectedCamera.layers.set(3);
for(const object of [towers,sky,craft,...townsfolk,lamps,strobes,halos])object.layers.enable(3);
for(const u of cityPatrol.units)u.model.layers.enable(3);
const refDir=new T.Vector3(),planeTop=new T.Vector3(),planeNormal=new T.Vector3();
const mirrorFrustum=new T.Frustum();
function prepareReflection(){
    const cam=reflectedCamera;
    cam.projectionMatrix.copy(camera.projectionMatrix);
    // A single planar pass favours wet asphalt when looking along a road,
    // smoothly returning to sea level as the camera moves up or over the canals.
    const {x,y,z}=camera.position;
    const edge=Math.min(Math.abs(x-100*Math.round(x/100)),Math.abs(z-100*Math.round(z/100)));
    const road=quality===3?clamp((16-edge)/9,0,1)*clamp((60-y)/32,0,1):0;
    wetUniforms.mirrorLevel.value=.5+road*4.5;
    planeNormal.set(0,1,0);planeTop.set(0,wetUniforms.mirrorLevel.value,0);
    cam.position.copy(camera.position).sub(planeTop).reflect(planeNormal).add(planeTop);
    cam.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(planeNormal);
    camera.getWorldDirection(refDir).reflect(planeNormal);
    cam.lookAt(refDir.add(cam.position));cam.updateMatrixWorld();
    wetUniforms.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    mirrorFrustum.setFromProjectionMatrix(wetUniforms.mirrorVP.value);
}
function drawReflection(){
    const cam=reflectedCamera;
    wetUniforms.mirror.value=null;
    wetUniforms.inMirror.value=true;
    sky.position.copy(cam.position);
    renderer.setRenderTarget(reflection);
    const facade=towers.material;
    towers.material=streetShader;
    renderer.render(scene,cam);
    discardDepth();
    towers.material=facade;
    wetUniforms.inMirror.value=false;
    wetUniforms.mirror.value=reflection.texture;
    sky.position.copy(camera.position);
}
// Adapt only the automatic preset. Use shorter downshift and longer recovery
// windows to avoid oscillation when the phone is thermally constrained.
const frameBudget=1/60;
let steadyFrames=0,lateFrames=0,recoveryWindow=120,trialFrames=0;
function resetBudget(){
    steadyFrames=lateFrames=frameCount=frameSum=trialFrames=0;
    recoveryWindow=120;
}
function lean(){return quality===1 || quality===0 && scale<=.79}
function adaptQuality(dt){
    if(quality!==0 || dt<=0 || paused)return;
    frameSum+=Math.min(.06,dt);frameCount++;
    if(dt>frameBudget*1.23)lateFrames++;
    // Three conspicuously late frames are enough to shed work immediately.
    if(frameCount<12 && (lateFrames<3 || frameSum/frameCount<.03))return;
    const mean=frameSum/frameCount;
    const sustained=mean>frameBudget*1.085 && (lateFrames!==1 || mean>.021);
    let next=scale;
    if(sustained || lateFrames>=3){
        if(trialFrames>0)recoveryWindow=Math.min(960,recoveryWindow*2);
        steadyFrames=trialFrames=0;
        next=Math.max(.52,scale-(mean>.031?.24:mean>.023?.14:.08));
    }else{
        trialFrames=Math.max(0,trialFrames-frameCount);
        steadyFrames=mean<=frameBudget*1.034 && !lateFrames?steadyFrames+frameCount:0;
        if(steadyFrames>=recoveryWindow && scale<1){
            next=Math.min(1,scale+.06);steadyFrames=0;trialFrames=60;
        }
    }
    if(next!==scale){scale=next;applyViewport()}
    frameCount=frameSum=lateFrames=0;
}
// Include hidden objects such as the EMP field, sparks and drift ribbons
// in the initial program cache. Compile for the same offscreen colour space
// used in flight. No waiting on a shader or GPU readback in the frame loop.
function prepareFlight(){
    renderer.setRenderTarget(colorFrame);
    renderer.compile(scene,camera);
    renderer.setRenderTarget(null);
}
// Single-sample flight and mirror passes never read depth again. On a
// tile-based GPU the driver can drop it without a store to system memory.
// Keep the MSAA targets and the High fog and photo depth textures intact.
const flightGL=renderer.getContext();
const depthOnly=[flightGL.DEPTH_ATTACHMENT];
function discardDepth(){
    flightGL.invalidateFramebuffer(flightGL.FRAMEBUFFER,depthOnly);
}
function renderCity(dt){
    forecast(dt);
    const rush=clamp((groundSpeed()-49)/110+(motion.burst>0?.62:0)+motion.slide*.12,0,1);
    compose.uniforms.rush.value=damp(compose.uniforms.rush.value,rush,9,dt);
    packCity();exposeSun(dt);
    wetUniforms.lightweight.value=lean();
    wetUniforms.clock.value=time;
    updateRain();
    wetUniforms.reflecting.value=quality>=2;
    if(quality===3)sunlightPass();
    if(quality>=2)drawReflection();
    renderer.setRenderTarget(colorFrame);
    renderer.render(scene,camera);
    if(quality<2)discardDepth();
    if(quality===3)scatter();
    if(quality>=2){
        drawPass(extract,colorFrame,softA,1/colorFrame.width,1/colorFrame.height);
        drawPass(blur,softA,softB,1/softA.width,0);
        drawPass(blur,softB,softA,0,1/softB.height);
        drawPass(compose,colorFrame,null);
    }else drawPass(resolveEdges,colorFrame,null,1/colorFrame.width,1/colorFrame.height);
}
