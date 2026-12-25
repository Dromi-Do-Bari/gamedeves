// Quarter-resolution glow keeps bright sources soft without blurring the geometry.
const presets=['Авто','Экономия','Средняя','Высокая'];
let quality=0,scale=1,frameSum=0,frameCount=0;
try{quality=clamp(parseInt(localStorage.vesperQuality)||0,0,presets.length-1)}catch(e){}
const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer,colorSpace:T.SRGBColorSpace});
const colorFrame=target(true),softA=target(),softB=target(),reflection=target(true);
const screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
const passScene=new T.Scene(),screenQuad=new T.Mesh(new T.PlaneGeometry(2,2));
screenQuad.frustumCulled=false;passScene.add(screenQuad);
function pass(fragmentShader){
    return new T.ShaderMaterial({
        uniforms:{...climate,rush:{value:0},clock:wetUniforms.clock,volumetric:{value:false},fogLight:{value:air.texture},source:{value:null},stepUV:{value:new T.Vector2()},glow:{value:softA.texture}},
        depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`uniform sampler2D source,glow,fogLight;uniform bool volumetric;uniform float clock,rainfall,rush;uniform vec2 stepUV;varying vec2 v;
        void main(){`+fragmentShader+'\n}'
    });
}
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
    c=c*(1.+c*.26)/(1.+c*.49);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
`);
function drawPass(material,input,out,x=0,y=0){
    material.uniforms.source.value=input.texture;
    material.uniforms.stepUV.value.set(x,y);
    screenQuad.material=material;
    renderer.setRenderTarget(out);
    renderer.render(passScene,screenCamera);
}
function sizeTargets(){
    const cap=[960,640,1536,1920][quality];
    const factor=Math.min(devicePixelRatio*(quality===3?1.55:quality===2?1.35:1),cap/width,Math.sqrt(cap*cap*.57/width/height))*scale;
    const w=Math.round(width*factor),h=Math.round(height*factor);
    repack=true;
    renderer.setSize(w,h,false);
    air.setSize(quality===3?Math.ceil(w/4):1,quality===3?Math.ceil(h/4):1);
    if(quality===3 && !colorFrame.depthTexture)colorFrame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
    if(quality!==3 && colorFrame.depthTexture){
        colorFrame.dispose();colorFrame.depthTexture=null;
    }
    colorFrame.samples=quality>=2?Math.min(renderer.capabilities.maxSamples,quality===3?4:2):0;
    towers.material=quality<2?streetShader:studioCity;
    sky.material=quality<2?skyShader:studioSky;
    colorFrame.setSize(quality<2?1:w,quality<2?1:h);
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    const ratio=quality===3?.68:.45;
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
    steadyFrames=0;
    quality=(quality+1)%presets.length;cell='';scale=1;frameCount=frameSum=0;
    try{localStorage.vesperQuality=quality}catch(e){}
    sizeTargets();
};
const reflectedCamera=new T.PerspectiveCamera();
const refDir=new T.Vector3(),planeTop=new T.Vector3(),planeNormal=new T.Vector3();
function drawReflection(){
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
    wetUniforms.mirror.value=null;
    wetUniforms.inMirror.value=true;
    sky.position.copy(cam.position);
    renderer.setRenderTarget(reflection);
    renderer.render(scene,cam);
    wetUniforms.inMirror.value=false;
    wetUniforms.mirror.value=reflection.texture;
    sky.position.copy(camera.position);
}
// Adapt only the automatic preset. Use shorter downshift and longer recovery
// windows to avoid oscillation when the phone is thermally constrained.
let steadyFrames=0;
function lean(){return quality===1 || quality===0 && scale<=.79}
function adaptQuality(dt){
    if(quality!==0 || dt<=0 || paused)return;
    frameSum+=Math.min(.1,dt);frameCount++;
    if(frameCount<12)return;
    const mean=frameSum/frameCount;
    steadyFrames=mean<.022?steadyFrames+frameCount:0;
    let next=scale;
    if(mean>.032)next=Math.max(.52,scale-(mean>.048?.24:.12));
    else if(steadyFrames>=120){next=Math.min(1,scale+.06);steadyFrames=0}
    if(next!==scale){scale=next;sizeTargets()}
    frameCount=frameSum=0;
}
function renderCity(dt){
    forecast(dt);
    const rush=clamp((groundSpeed()-49)/110+(motion.burst>0?.62:0)+motion.slide*.12,0,1);
    compose.uniforms.rush.value=damp(compose.uniforms.rush.value,rush,9,dt);
    adaptQuality(dt);
    packCity();
    wetUniforms.lightweight.value=lean();
    wetUniforms.clock.value=time;
    updateRain();
    wetUniforms.reflecting.value=quality>=2;
    if(quality===3)sunlightPass();
    if(quality>=2)drawReflection();
    renderer.setRenderTarget(quality<2?null:colorFrame);
    renderer.render(scene,camera);
    if(quality===3)scatter();
    if(quality>=2){
        drawPass(extract,colorFrame,softA,1/colorFrame.width,1/colorFrame.height);
        drawPass(blur,softA,softB,1/softA.width,0);
        drawPass(blur,softB,softA,0,1/softB.height);
        drawPass(compose,colorFrame,null);
    }
}
