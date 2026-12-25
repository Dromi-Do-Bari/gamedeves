// The photo set reuses the flight hull and paint. Render only after input,
// with a floor reflection, depth-limited defocus and soft highlight diffusion.
const photo={active:false,dirty:false,angle:0,elevation:0,pose:0,cache:[],origin:false};
const booth=new T.Scene(),bounceScene=new T.Scene();
const lens=new T.PerspectiveCamera(36,2,.09,105);
const print=target(true),bounce=target(true);
print.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
print.samples=Math.min(renderer.capabilities.maxSamples,4);
const screenSize=new T.Vector2(),keySpot=new T.Vector2(),rimSpot=new T.Vector2();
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
        float ao=1.-.92*exp(-dot(edge,edge)*2.1);
        vec2 contact=abs(uv)-vec2(1.57,2.06);
        ao*=1.-.99*exp(-dot(contact,contact)*11.);
        c*=ao;
        c=mix(c,vec3(.17,.18,.246),smoothstep(8.,27.,length(uv)));
        gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(2.2)),1.);
    }`
});
const deck=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),deckShader);
deck.position.y=-.96;booth.add(deck);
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
const studioCar=new T.Mesh(hulls[1],clearCoat),echo=new T.Mesh(hulls[1],clearCoat);
echo.position.y=-1.92;echo.scale.y=-1;bounceScene.add(echo);booth.add(studioCar);
// A circular arcade of luminaires around the elevated parking pad.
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
        shape(1.58,-.38,14,3.3,.99,.54,0x15192a);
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
    uniforms:{source:{value:print.texture},depth:{value:print.depthTexture},glow:{value:softA.texture},
        screenSize:{value:screenSize},focus:{value:0},rim:{value:rimSpot},key:{value:keySpot},gain:{value:0}},
    depthTest:false,depthWrite:false,vertexShader:compose.vertexShader,
    fragmentShader:`
    varying vec2 v;
    uniform sampler2D source,depth,glow;
    uniform vec2 screenSize,rim,key;
    uniform float focus,gain;
    float distanceAt(vec2 uv){
        float z=texture2D(depth,uv).r;
        return .09*105./(105.-z*104.91);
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
        c+=texture2D(glow,v).rgb*.71;
        c+=gain*(flare(rim)*vec3(1.,.53,.125)+flare(key)*vec3(.58,.42,.26));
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
function framePhoto(){
    const b=career.body,macro=photo.pose===1;
    const geo=photo.cache[b]||(photo.cache[b]=sportsHull(b,true));
    echo.geometry=studioCar.geometry=geo;
    const ratio=width/height;
    const factor=orbit?.moved?Math.min(1,850/width):Math.min(1920/width,Math.sqrt(1760000/width/height),Math.max(devicePixelRatio,1.6));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    if(renderer.domElement.width!==w || renderer.domElement.height!==h)renderer.setSize(w,h,false);
    screenSize.set(w,h);print.setSize(w,h);
    bounce.setSize(Math.ceil(w*.42),Math.ceil(h*.42));
    for(const rt of [softA,softB])rt.setSize(Math.ceil(w/4),Math.ceil(h/4));
    const a=photo.angle,e=photo.elevation;
    const center=macro?new T.Vector3(1.49,-.015,-1.89):new T.Vector3(0,.035,0);
    const dist=(macro?3.92:9.33)*Math.max(1,1.89/ratio);
    lens.aspect=ratio;lens.fov=macro?35:36;lens.updateProjectionMatrix();
    lens.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(dist).add(center);
    lens.lookAt(center);lens.updateMatrixWorld();
    const u=darkroom.uniforms;
    u.focus.value=dist-(macro?.49:2.08);
    const wheel=new T.Vector3(1.79+(b===2?.145:0),-.35,-2.61).project(lens);
    rimSpot.set(wheel.x*.5+.5,wheel.y*.5+.5);
    const light=new T.Vector3(.97,.304,-3.15).project(lens);
    keySpot.set(light.x*.5+.5,light.y*.5+.5);
    u.gain.value=(macro?1.38:.49)*Math.max(0,Math.sin(a))*Math.max(0,Math.cos(a-2.12));
    const prevPower=clearCoat.uniforms.power.value;
    clearCoat.uniforms.studio.value=true;clearCoat.uniforms.power.value=.23;
    renderer.setRenderTarget(bounce);renderer.render(bounceScene,lens);
    renderer.setRenderTarget(print);renderer.render(booth,lens);
    clearCoat.uniforms.studio.value=false;clearCoat.uniforms.power.value=prevPower;
    drawPass(extract,print,softA,1/w,1/h);
    drawPass(blur,softA,softB,1/softA.width,0);
    drawPass(blur,softB,softA,0,1/softB.height);
    screenQuad.material=darkroom;renderer.setRenderTarget(null);renderer.render(passScene,screenCamera);
    photo.dirty=false;
}
function posePhoto(i){
    photo.pose=i;photo.angle=[2.315,2.057,.72][i];photo.elevation=[.135,.121,.19][i];
    for(const [k,b] of [...$('poses').children].entries())b.setAttribute('aria-pressed',i===k);
    photo.dirty=true;
}
function openPhoto(){
    photo.origin=!terminal.hidden;
    // Release the multisampled city buffers before allocating a large still.
    colorFrame.dispose();reflection.dispose();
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
    if(photo.pose===1)photo.angle=clamp(photo.angle,.94,2.65);
    photo.dirty=true;
};
$('photo').onpointerup=e=>{
    if(orbit?.id!==e.pointerId)return;
    if(!orbit.moved)$('photo').classList.toggle('clean');
    if(orbit.moved)photo.dirty=true;
    orbit=null;
};
$('photo').onpointercancel=()=>{orbit=null;photo.dirty=true};
