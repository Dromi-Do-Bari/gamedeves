// The photo set reuses the flight hull and paint. Render only after input,
// with a floor reflection, depth-limited defocus and soft highlight diffusion.
const photo={active:false,dirty:false,angle:0,elevation:0,pose:0,origin:false};
const booth=new T.Scene(),bounceScene=new T.Scene();
const lens=new T.PerspectiveCamera(36,2,.09,105);
const print=target(true),bounce=target(true);
print.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
print.samples=Math.min(renderer.capabilities.maxSamples,4);
const screenSize=new T.Vector2(),keySpot=new T.Vector2(),nozzleSpot=new T.Vector2();
const stageUniforms={...wetUniforms,screenSize:{value:screenSize},floorMirror:{value:bounce.texture}};
const deckShader=new T.ShaderMaterial({
    uniforms:stageUniforms,
    vertexShader:`
    varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,
    fragmentShader:atmosphere+`
    varying vec3 p;
    uniform sampler2D floorMirror;
    uniform vec2 screenSize;
    void main(){
        vec2 uv=p.xz;
        float noise=grain(uv*.041)*.45+grain(uv*.34)*.32+grain(uv*1.35)*.23;
        vec2 m=mod(uv+1.6,3.2);
        float seam=1.-smoothstep(.0,.015,min(m.x,m.y));
        vec3 ray=normalize(p-cameraPosition);
        vec2 q=gl_FragCoord.xy/screenSize+vec2(.007,.032)*(noise-.49);
        vec3 reflected=texture2D(floorMirror,clamp(q,0.,1.)).rgb;
        float wet=smoothstep(.22,.57,noise);
        float gold=exp(-abs(p.z+4.4)*.26);
        float cool=exp(-abs(p.z-3.1)*.29);
        vec3 c=vec3(.105,.114,.165)+gold*vec3(.97,.51,.099)+cool*vec3(.081,.215,.49);
        float lines=abs(abs(uv.x)-2.29),stripe=1.-smoothstep(.099,.107,lines);
        stripe+=1.-smoothstep(.04,.049,abs(lines-.214));
        c+=stripe*vec3(.72,.57,.327)*smoothstep(.23,.44,noise);
        c*=.45+.89*noise;
        c*=1.-.41*seam;
        c+=pow(reflected,vec3(.4545))*(.16+.38*wet);
        vec2 edge=max(abs(uv)-vec2(1.05,2.4),vec2(0.));
        // Broad suspended shadow and blue spill from the lift plate.
        c*=1.-.76*exp(-dot(edge,edge)*.87);
        vec2 lift=vec2(uv.x*.57,(uv.y-.64)*.34);
        c+=vec3(.035,.41,.69)*exp(-dot(lift,lift))*(.54+wet*.52);
        c=mix(c,vec3(.17,.18,.246),smoothstep(8.,27.,length(uv)));
        gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(2.2)),1.);
    }`
});
const deck=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),deckShader);
deck.position.y=-1.52;booth.add(deck);
const stageSky=new T.Mesh(new T.SphereGeometry(49,40,18),new T.ShaderMaterial({
    uniforms:wetUniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:atmosphere+`
        varying vec3 p;
        void main(){
            vec3 ray=normalize(p-cameraPosition);
            float a=atan(ray.x,-ray.z)*.159155;
            vec3 towers=texture2D(river,vec2(.49+.126*sin(a*6.283),.516+.218*ray.y)).rgb;
            float amber=exp(-abs(ray.z-.86)*2.6);
            vec3 c=towers*vec3(.62,.54,.88)+mix(vec3(.078,.173,.383),vec3(.84,.403,.141),amber)*(.76+.4*ray.y);
            gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
        }`
}));
stageSky.renderOrder=4;booth.add(stageSky);
const studioCar=new T.Mesh(hulls[1],hangarPaint),echo=new T.Mesh(hulls[1],hangarPaint);
echo.position.y=2*deck.position.y;echo.scale.y=-1;bounceScene.add(echo);booth.add(studioCar);
// A circular arcade of luminaires around the hover pad.
function arcadeLights(){
    const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),240);
    const mat=new T.Matrix4(),tint=new T.Color();
    m.count=0;
    for(let i=0;i<28;i++){
        const a=i/28*2*Math.PI;
        function shape(x,y,z,w,h,d,c){
            mat.makeRotationY(a);
            mat.scale(new T.Vector3(w,h,d));
            mat.setPosition(Math.sin(a)*z+Math.cos(a)*x,y,Math.cos(a)*z-Math.sin(a)*x);
            m.setMatrixAt(m.count,mat);m.setColorAt(m.count++,tint.set(c));
        }
        const tone=i%7<4?0xffaf54:0x5caaff;
        shape(0,4.1,14,.58,10,.82,0x151c29);
        shape(0,3.3,13.55,.13,7.6,.12,tone);
        shape(1.58,-.72,14,3.3,1.66,.54,0x15192a);
        shape(1.58,.105,13.67,3.18,.065,.09,tone);
        shape(1.58,4.85,13.8,3.42,.51,.73,0x182439);
        shape(1.62,4.61,13.41,2.36,.097,.083,0xffe6bc);
        shape(-.51,.59,12.6,.163,.163,.17,0xffedb2);
        if(i%3===0)shape(1.33,1.9,17,1.36,3.8,1,0x141626);
    }
    booth.add(m);
}
arcadeLights();
const darkroom=new T.ShaderMaterial({
    uniforms:{scatterMap,litAir,source:{value:print.texture},depth:{value:print.depthTexture},glow:{value:softA.texture},
        screenSize:{value:screenSize},focus:{value:0},farPlane:{value:105},nozzle:{value:nozzleSpot},key:{value:keySpot},gain:{value:new T.Vector2()}},
    depthTest:false,depthWrite:false,vertexShader:resolveEdges.vertexShader,
    fragmentShader:`
    varying vec2 v;
    uniform sampler2D source,depth,glow,scatterMap;
    uniform bool litAir;
    uniform vec2 screenSize,nozzle,key;
    uniform float focus,farPlane;
    uniform vec2 gain;
    float distanceAt(vec2 uv){
        float z=texture2D(depth,uv).r;
        return .09*farPlane/(farPlane-z*(farPlane-.09));
    }
    float flare(vec2 center){
        vec2 d=(v-center)*vec2(screenSize.x/screenSize.y,1.);
        vec2 q=abs(mat2(.79,.613,-.613,.79)*d);
        float r=length(d);
        return .64*exp(-r*22.)+2.6*exp(-r*122.)+.95*exp(-min(q.x,q.y)*490.-r*11.);
    }
    void main(){
        float z=distanceAt(v);
        float coc=clamp((abs(1.-focus/z)-(focus>5.?.27:.145))*.04,0.,.019);
        vec3 c=texture2D(source,v).rgb;
        if(coc>.00045){
            vec2 dir=vec2(1.,0.);float total=1.;
            for(int i=1;i<=21;i++){
                dir=mat2(-.737,.675,-.675,-.737)*dir;
                vec2 at=v+coc*sqrt(float(i)/21.)*dir*vec2(screenSize.y/screenSize.x,1.);
                float depth2=distanceAt(at);
                float wt=smoothstep(.21,.57,depth2/z);
                vec3 tap=texture2D(source,at).rgb;
                wt*=1.+2.8*max(tap.r,tap.b);
                c+=tap*wt;total+=wt;
            }
            c/=total;
        }
        if(litAir)c+=texture2D(scatterMap,v).rgb;
        c+=texture2D(glow,v).rgb*.71;
        c+=gain.x*flare(nozzle)*vec3(.035,.49,1.)+gain.y*flare(key)*vec3(.62,.49,.32);
        float r=length((v-.5)*vec2(.93,1.1));
        c*=1.08-.8*r*r;
        c=c*(1.+.18*c)/(1.+.5*c);
        c=pow(c,vec3(.935,.97,1.045));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        c+=(noise-.5)*.016;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
    }`
});
// Render one paused city exposure with the real flight shader and weather.
// Repack for the photo lens, then invalidate the culling cache for flight.
function cityExposure(){
    const visible=craft.visible,at=craft.position.clone(),rot=craft.quaternion.clone();
    const previousSky=sky.position.clone();
    craft.position.copy(pos);craft.rotation.set(motion.nose,-yaw,motion.bank,'YXZ');
    craft.visible=true;sky.position.copy(lens.position);
    repack=true;packCity(lens);
    renderer.setRenderTarget(print);
    renderer.render(scene,lens);
    gatherShafts(lens);
    litAir.value=shaftGeometry.instanceCount>0;
    if(litAir.value){
        scatterLight(lens,print);
        scatterMap.value=shaftLight.texture;
    }
    craft.visible=visible;craft.position.copy(at);craft.quaternion.copy(rot);
    sky.position.copy(previousSky);repack=true;
}
function framePhoto(){
    litAir.value=false;
    const macro=photo.pose===1,city=photo.pose===3;
    echo.geometry=studioCar.geometry=craft.geometry;
    const ratio=width/height;
    const factor=orbit?.moved?Math.min(1,850/width):Math.min(1920/width,Math.sqrt(1760000/width/height),Math.max(devicePixelRatio,1.6));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false);
    renderer.domElement.style.transform='';renderer.setViewport(0,0,w,h);
    screenSize.set(w,h);print.setSize(w,h);
    bounce.setSize(Math.ceil(w*.42),Math.ceil(h*.42));
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    const a=photo.angle-(city?yaw:0),e=photo.elevation;
    const center=city?pos:macro?new T.Vector3(1.09,.12,2.93):new T.Vector3(0,-.055,0);
    const dist=(city?8.23:macro?3.27:9.94)*Math.max(1,1.89/ratio);
    lens.aspect=ratio;lens.far=city?1600:105;lens.fov=city?42:macro?35:36;lens.updateProjectionMatrix();
    // When parked against a tower, try the nearest unobstructed angle.
    for(let i=0;i<24;i++){
        const angle=a+(i%2?1:-1)*Math.ceil(i*.5)*Math.PI/12;
        lens.position.set(Math.sin(angle)*Math.cos(e),Math.sin(e),Math.cos(angle)*Math.cos(e)).multiplyScalar(dist).add(center);
        if(!city || lineOfSight(center,lens.position))break;
    }
    lens.lookAt(center);lens.updateMatrixWorld();
    const u=darkroom.uniforms;
    u.focus.value=dist-(macro?.4:1.9);
    u.farPlane.value=lens.far;
    const nozzle=new T.Vector3(1.54,-.15,3.29).project(lens);
    nozzleSpot.set(nozzle.x*.5+.5,nozzle.y*.5+.5);
    const light=new T.Vector3(.72,.053,-3.58).project(lens);
    keySpot.set(light.x*.5+.5,light.y*.5+.5);
    u.gain.value.set(macro?.36*Math.max(0,Math.cos(a)):0,macro?0:.51*Math.max(0,-Math.cos(a)));
    if(city){
        u.gain.value.set(0,0);
        cityExposure();
    }else{
        renderer.setRenderTarget(bounce);renderer.render(bounceScene,lens);
        renderer.setRenderTarget(print);renderer.render(booth,lens);
    }
    diffuseHighlights(print);
    screenQuad.material=darkroom;renderer.setRenderTarget(null);renderer.render(passScene,screenCamera);
    photo.dirty=false;
}
function posePhoto(i){
    photo.pose=i;photo.angle=[2.29,.49,.71,-.61][i];photo.elevation=[.114,.143,.17,.072][i];
    for(const [k,b] of [...$('poses').children].entries())b.setAttribute('aria-pressed',i===k);
    photo.dirty=true;
}
function openPhoto(){
    photo.origin=!terminal.hidden;
    // Release the multisampled city buffers before allocating a large still.
    colorFrame.dispose();
    photo.active=true;
    $('photo').hidden=false;$('photo').classList.remove('clean');
    $('photoModel').textContent=activeHull().name.toUpperCase();
    $('menu').hidden=terminal.hidden=true;
    document.body.classList.remove('in-panel');
    posePhoto(0);
}
function closePhoto(){
    if(!photo.active)return;
    $('photo').hidden=true;photo.active=false;orbit=null;
    print.dispose();bounce.dispose();sizeTargets();
    if(photo.origin){
        terminal.hidden=false;document.body.classList.add('in-panel');showroom();
    }else $('menu').hidden=false;
}
$('photoMenu').onclick=$('photoGarage').onclick=openPhoto;
$('exitPhoto').onclick=closePhoto;
[...$('poses').children].forEach((b,i)=>b.onclick=()=>posePhoto(i));
let orbit;
$('photo').onpointerdown=e=>{
    if(e.target.closest('button'))return;
    $('photo').setPointerCapture(e.pointerId);
    orbit={id:e.pointerId,x:e.clientX,y:e.clientY,a:photo.angle,h:photo.elevation,moved:false};
};
$('photo').onpointermove=e=>{
    if(orbit?.id!==e.pointerId)return;
    const x=e.clientX-orbit.x,y=e.clientY-orbit.y;
    if(Math.abs(x)+Math.abs(y)<4 && !orbit.moved)return;
    orbit.moved=true;
    photo.angle=orbit.a-x*.008;
    photo.elevation=clamp(orbit.h+y*.006,.026,.64);
    if(photo.pose===1)photo.angle=clamp(photo.angle,-.62,1.28);
    photo.dirty=true;
};
$('photo').onpointerup=e=>{
    if(orbit?.id!==e.pointerId)return;
    if(!orbit.moved)$('photo').classList.toggle('clean');
    if(orbit.moved)photo.dirty=true;
    orbit=null;
};
$('photo').onpointercancel=()=>{orbit=null;photo.dirty=true};
