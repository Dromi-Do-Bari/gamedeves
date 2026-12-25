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
        uniforms:{source:{value:null},stepUV:{value:new T.Vector2()},glow:{value:softA.texture}},
        depthWrite:false,depthTest:false,
        vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`uniform sampler2D source,glow;uniform vec2 stepUV;varying vec2 v;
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
    vec3 c=texture2D(source,v).rgb;
    c+=texture2D(glow,v).rgb*.78;
    c*=1.07-.38*dot(v-.5,v-.5);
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
    const cap=[1320,900,1750,2020][quality];
    const factor=Math.min(devicePixelRatio*(quality===3?1.55:quality===2?1.35:1),cap/width,Math.sqrt(cap*cap*.57/width/height))*scale;
    const w=Math.round(width*factor),h=Math.round(height*factor);
    renderer.setSize(w,h,false);
    colorFrame.samples=quality>=2?Math.min(renderer.capabilities.maxSamples,4):0;
    colorFrame.setSize(quality===1?1:w,quality===1?1:h);
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    const ratio=quality===3?.68:.45;
    reflection.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
    if(quality!==3 && surfaceUniforms.sunDepth.value){
        sunlightTarget.dispose();
        surfaceUniforms.sunDepth.value=null;
    }
    surfaceMode();shadowDirty=true;
    $('quality').textContent='Графика · '+presets[quality];
}
$('quality').onclick=()=>{
    quality=(quality+1)%presets.length;cell='';scale=1;frameCount=frameSum=0;
    try{localStorage.vesperQuality=quality}catch(e){}
    sizeTargets();
};
const reflectedCamera=new T.PerspectiveCamera();
const refDir=new T.Vector3();
function drawReflection(){
    const cam=reflectedCamera;
    cam.projectionMatrix.copy(camera.projectionMatrix);
    // A single planar pass favours wet asphalt when looking along a road,
    // smoothly returning to sea level as the camera moves up or over the canals.
    const {x,y,z}=camera.position;
    const edge=Math.min(Math.abs(x-100*Math.round(x/100)),Math.abs(z-100*Math.round(z/100)));
    const road=quality===3?clamp((16-edge)/9,0,1)*clamp((60-y)/32,0,1):0;
    wetUniforms.mirrorLevel.value=.5+road*4.5;
    cam.position.copy(camera.position);cam.position.y=2*wetUniforms.mirrorLevel.value-y;
    cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y*=-1;
    camera.getWorldDirection(refDir);refDir.y*=-1;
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
// Rain falls in a moving 56 m volume, so it follows perspective, bank and airspeed.
const rainGeo=new T.BufferGeometry();
const droplets=new Float32Array(1500*6);
for(let i=0;i<droplets.length;i+=6){
    for(let k=0;k<3;k++)droplets[i+k]=droplets[i+k+3]=Math.random()*56;
}
rainGeo.setAttribute('position',new T.BufferAttribute(droplets,3));
const rain=new T.LineSegments(rainGeo,new T.ShaderMaterial({
    uniforms:{clock:wetUniforms.clock,wind:{value:new T.Vector3()}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;uniform vec3 wind;varying float weight;
    void main(){
        float end=mod(float(gl_VertexID),2.);
        vec3 p=mod(position+vec3(1.,-23.,1.)*clock-cameraPosition+28.,56.)-28.;
        weight=.29*(1.-smoothstep(8.,28.,length(p)))*(.15+.85*end);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p+wind*end,1.);
    }`,
    fragmentShader:`varying float weight;void main(){gl_FragColor=vec4(.35,.52,.7,weight);
    #include <colorspace_fragment>
    }`
}));
rain.frustumCulled=false;scene.add(rain);
function renderCity(dt){
    if(quality===0 && dt>0){
        frameSum+=Math.min(.1,dt);frameCount++;
        if(frameCount>=72){
            const mean=frameSum/frameCount;
            const next=clamp(scale+(mean>.031?-.12:mean<.018?.06:0),.68,1);
            if(next!==scale){scale=next;sizeTargets()}
            frameCount=frameSum=0;
        }
    }
    wetUniforms.clock.value=time;
    rain.material.uniforms.wind.value.set(1-speed*Math.sin(yaw),-23-motion.vertical,speed*Math.cos(yaw)).multiplyScalar(.018);
    if(observing)rain.material.uniforms.wind.value.set(.018,-.414,0);
    rainGeo.setDrawRange(0,[1800,680,3000,3000][quality]);
    wetUniforms.reflecting.value=quality>=2;
    if(quality===3)sunlightPass();
    if(quality>=2)drawReflection();
    renderer.setRenderTarget(quality===1?null:colorFrame);
    renderer.render(scene,camera);
    if(quality!==1){
        drawPass(extract,colorFrame,softA,1/colorFrame.width,1/colorFrame.height);
        drawPass(blur,softA,softB,1/softA.width,0);
        drawPass(blur,softB,softA,0,1/softB.height);
        drawPass(compose,colorFrame,null);
    }
}
