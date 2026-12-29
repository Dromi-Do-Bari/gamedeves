// Flight and the photo set reuse the same pair of low-resolution glow targets.
const presets=['Авто','Экономия','Средняя','Высокая'];
let quality=0,scale=1,frameSum=0,frameCount=0;
try{quality=clamp(parseInt(localStorage.vesperQuality)||0,0,presets.length-1)}catch(e){}
const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer,colorSpace:T.SRGBColorSpace});
const colorFrame=target(true),softA=target(),softB=target();
colorFrame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
const bloomTexture={value:softA.texture},scatterMap={value:null},litAir={value:false};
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
        uniforms:{...climate,bloomTexture,scatterMap,litAir,lightweight:wetUniforms.lightweight,lensSun,cityLight:{value:false},extent:{value:new T.Vector2(1,1)},rush:{value:0},clock:wetUniforms.clock,source:{value:null},stepUV:{value:new T.Vector2()}},
        depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`uniform bool lightweight,litAir,cityLight;uniform vec4 lensSun;uniform sampler2D source,bloomTexture,scatterMap;uniform float clock,rainfall,rush;uniform vec2 stepUV,extent;varying vec2 v;
        void main(){`+fragmentShader+'\n}'
    });
}
// Keep a single backing store even when the internal viewport changes.
// Clamp every tap to the last rendered texel so a smaller frame never leaks
// the previous frame into the top or right edge during upscaling.
const resolveEdges=pass(`
    vec2 hi=extent-stepUV*.5;
    vec2 lens=v;
    float bead=0.;
    // Refract the existing resolve taps at the rim, outside the flight path.
    float rim=max(abs(v.x-.5),abs(v.y-.5));
    if(!lightweight && rainfall>.54 && rim>.3){
        vec2 grid=vec2(8.*lensSun.w,8.);
        vec2 cell=floor(v*grid);
        float seed=fract(dot(cell,vec2(.4163,.8219))+.137*cell.x*cell.y);
        float age=fract(clock*(.25+.13*seed)+seed*31.);
        vec2 drop=vec2(.25+.5*fract(seed*7.37),.79-.52*age*age);
        vec2 local=(fract(v*grid)-drop)*vec2(1.,.89-age*.34);
        float r2=dot(local,local);
        float amount=smoothstep(.54,.91,rainfall)*smoothstep(.3,.48,rim)*seed*
            smoothstep(.0,.08,age)*(1.-smoothstep(.72,1.,age));
        lens-=local/grid*amount*.85*(1.-smoothstep(.001,.009,r2));
        bead=amount*(1.-smoothstep(.001,.0035,abs(r2-.005)))*local.y;
    }
    vec2 uv=clamp(lens*extent,stepUV*.5,hi);
    vec3 c=texture2D(source,uv).rgb;
    const vec3 luma=vec3(.265,.64,.095);
    vec2 h=stepUV*.84;
    vec2 lo=max(uv-h,stepUV*.5),up=min(uv+h,hi);
    vec3 ne=texture2D(source,up).rgb,sw=texture2D(source,lo).rgb;
    vec3 nw=texture2D(source,vec2(lo.x,up.y)).rgb,se=texture2D(source,vec2(up.x,lo.y)).rgb;
    vec3 surround=(ne+sw+nw+se)*.25;
    // Ink the dark side of hard edges. Keep the centre of signs luminous.
    float ink=dot(surround-c,luma);
    float outline=smoothstep(.045,.31,ink);
    // Recover small coloured lights from the four existing antialiasing taps.
    vec3 peak=max(max(ne,sw),max(nw,se));
    vec3 bleed=max(peak-.54,vec3(0.));
    c=mix(c,surround,.14)*(1.-outline*.69);
    c+=bleed*.098+max(c-surround,vec3(0.))*.115;
    if(cityLight){
        // Radiance is added before the square root and print quantisation.
        vec3 glow=texture2D(bloomTexture,lens).rgb;
        if(litAir)c+=texture2D(scatterMap,lens).rgb;
        c+=glow*(.47+.16*rainfall)*(1.-.62*smoothstep(.15,.83,dot(c,luma)));
    }
    ${diffusion}
    c=sqrt(max(c,vec3(0.)))+bead*vec3(.8,1.3,1.6);
    float value=dot(c,luma);
    vec3 violet=vec3(.063,.012,.114);
    c=mix(vec3(value),c,1.25)*vec3(1.075,1.,1.015);
    c=(c-.22)*1.16+.22+violet*(1.-smoothstep(.0,.47,value));
    c+=vec3(.085,.009,-.038)*smoothstep(.32,.78,value);
    // Tiny, screen-locked print dots break up the steps in the deep gradients.
    vec2 dotCell=mod(floor(gl_FragCoord.xy),2.);
    float tint=dot(dotCell,vec2(.5,.75))-dotCell.x*dotCell.y;
    c=mix(c,floor(c*16.+.26+.56*tint)/16.,.58);
    vec2 ray=v-.5;
    c*=1.045-.41*dot(ray,ray);
    if(rush>.02){
        float line=atan(ray.y,ray.x)*29.;
        float seed=fract(floor(line)*.38197);
        float streak=smoothstep(.93,.995,fract(line+seed))*
            smoothstep(.18+.19*seed,.61,length(ray))*(.5+.5*sin(clock*19.+seed*92.));
        c+=rush*streak*vec3(.34,.83,.97);
    }
    gl_FragColor=vec4(c,1.);
`);
const extract=pass(`
    vec3 c=vec3(0.);
    for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
        vec3 a=texture2D(source,clamp(v*extent+vec2(float(x),float(y))*stepUV,
            stepUV*.5,extent-stepUV*.5)).rgb;
        c+=a*smoothstep(.22,.91,max(a.r,max(a.b,a.g)));
    }
    gl_FragColor=vec4(c*.25,1.);`);
const blur=pass(`
    vec3 c=texture2D(source,v).rgb*.24;
    c+=.25*(texture2D(source,v+stepUV*1.35).rgb+texture2D(source,v-stepUV*1.35).rgb);
    c+=.13*(texture2D(source,v+stepUV*3.1).rgb+texture2D(source,v-stepUV*3.1).rgb);
    gl_FragColor=vec4(c,1.);`);
function diffuseHighlights(input){
    drawPass(extract,input,softA,1/input.width,1/input.height);
    drawPass(blur,softA,softB,1/softA.width,0);
    drawPass(blur,softB,softA,0,1/softB.height);
}
function drawPass(material,input,out,x=0,y=0){
    material.uniforms.source.value=input.texture;
    material.uniforms.stepUV.value.set(x,y);
    if(material===resolveEdges || material===extract){
        material.uniforms.cityLight.value=input===colorFrame && !lean();
        const vp=input.viewport;
        material.uniforms.extent.value.set(vp?vp.z/input.width:1,vp?vp.w/input.height:1);
    }
    screenQuad.material=material;
    renderer.setRenderTarget(out);
    renderer.render(passScene,screenCamera);
}
// Only the internal viewport changes. Never reposition or stretch a
// partially rendered canvas in a separate compositor transaction.
function presentViewport(){
    const canvas=renderer.domElement;
    renderer.setViewport(0,0,canvas.width,canvas.height);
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
    const cap=[544,400,640,768][quality];
    const factor=Math.min(devicePixelRatio,cap/width,Math.sqrt(cap*cap*.57/width/height));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    repack=true;
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false);
    colorFrame.setSize(w,h);applyViewport();
    shaftLight.setSize(Math.ceil(w/2),Math.ceil(h/2));
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    $('quality').textContent='Графика · '+presets[quality];
}
$('quality').onclick=()=>{
    resetBudget();
    quality=(quality+1)%presets.length;cell='';scale=1;frameCount=frameSum=0;
    try{localStorage.vesperQuality=quality}catch(e){}
    sizeTargets();
};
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
    renderer.compile(shaftScene,camera);
    for(const material of [extract,blur,resolveEdges]){
        screenQuad.material=material;
        renderer.compile(passScene,screenCamera);
    }
    renderer.setRenderTarget(null);
}
// Only illuminated volumes need depth after the city pass.
const flightGL=renderer.getContext();
const depthOnly=[flightGL.DEPTH_ATTACHMENT];
function discardDepth(){
    flightGL.invalidateFramebuffer(flightGL.FRAMEBUFFER,depthOnly);
}
function renderCity(dt){
    forecast(dt);
    const rush=run?0:clamp((groundSpeed()-49)/110+(motion.burst>0?.62:0)+motion.slide*.12,0,1);
    const amount=resolveEdges.uniforms.rush;
    amount.value=damp(amount.value,rush,9,dt);
    packCity();exposeSun(dt);
    wetUniforms.lightweight.value=lean();
    wetUniforms.clock.value=time;
    updateRain(dt);
    renderer.setRenderTarget(colorFrame);
    renderer.render(scene,camera);
    gatherShafts(camera);
    litAir.value=shaftGeometry.instanceCount>0;
    if(litAir.value){
        scatterLight(camera,colorFrame);
        scatterMap.value=shaftLight.texture;
    }else discardDepth();
    if(!lean())diffuseHighlights(colorFrame);
    drawPass(resolveEdges,colorFrame,null,1/colorFrame.width,1/colorFrame.height);
}
