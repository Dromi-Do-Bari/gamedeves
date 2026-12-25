// Tileable noise for clouds, brushed aluminium and small-scale surface ripples.
function makeNoise(){
    const a=new Uint8Array(256*256);
    let s=215;
    for(let i=0;i<a.length;i++){s=Math.imul(s,1664525)+1013904223|0;a[i]=s>>>24}
    const map=new T.DataTexture(a,256,256,T.RedFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    return map;
}
// Each room gets its own light temperature, ceiling strip, blinds and silhouettes.
// Mipmaps filter this detail when high floors recede below a pixel.
function makeRooms(){
    const a=document.createElement('canvas'),g=a.getContext('2d');
    a.width=a.height=1024;
    let seed=812;
    function noise(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
    const pick=arr=>arr[Math.floor(noise()*arr.length)];
    function panel(x,y,w,h,fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
        const x=i*32,y=j*32,lit=noise()<.46;
        const tint=pick(['#fff4d8','#ffb278','#9fcfff','#82cedd','#ffddaa','#a0b7f7','#c8ebff']);
        panel(x,y,32,32,'#080e1a');
        panel(x,y+26,32,1,'#243146');
        panel(x+1,y+2,30,22,lit?tint:pick(['#0d162a','#162137','#152134','#0c1421']));
        if(lit){
            const glow=g.createLinearGradient(x,y,x,y+24);
            glow.addColorStop(0,'rgba(6,10,27,.02)');
            glow.addColorStop(.46,'rgba(6,10,27,.35)');
            glow.addColorStop(1,'rgba(6,10,27,.82)');
            panel(x+1,y+2,30,22,glow);
            panel(x+5,y+4,18,1,'#fffae9');
            panel(x+2+noise()*16,y+7,2+noise()*6,17,'#162535bb');
            if(noise()<.45)for(let k=4;k<18;k+=3)panel(x+1,y+k,30,1,'#100d2277');
            if(noise()<.53)panel(x+1,y+2,30,1+noise()*9,'#212b42');
            for(let k=0;k<4;k++)panel(x+noise()*25,y+16+noise()*6,3+noise()*5,4,'#0e1c29ce');
        }
        panel(x+16,y+1,1,24,'#0b1120cc');
        panel(x,y,32,1,'#374055');
    }
    const map=new T.CanvasTexture(a);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return map;
}
const wetUniforms={...surfaceUniforms,
    clock:{value:0},grit:{value:makeNoise()},rooms:{value:makeRooms()},shops:{value:makeArcade()},
    mirror:{value:null},mirrorLevel:{value:.5},mirrorVP:{value:new T.Matrix4()},inMirror:{value:false},reflecting:{value:false}
};
const atmosphere=`
uniform sampler2D grit;
uniform float clock;
float grain(vec2 q){return texture2D(grit,q).r;}
vec3 haze(vec3 n){
    float angle=dot(n,normalize(vec3(.24,.18,-1.)));
    float light=pow(max(0.,angle),7.);
    vec3 city=mix(vec3(.095,.28,.40),vec3(.69,.33,.32),light);
    return mix(city,vec3(.034,.072,.155),smoothstep(.0,.50,n.y));
}
vec3 skyColor(vec3 n){
    vec3 sun=normalize(vec3(.24,.18,-1.));
    float d=distance(sun,n);
    vec3 sky=haze(n);
    vec2 uv=n.xz/(.13+max(n.y,0.))*.019;
    uv.x+=clock*.00036;
    float clouds=grain(uv)*.48+grain(uv*2.08)*.27+grain(uv*4.38)*.17+grain(uv*9.)*.08;
    float cover=smoothstep(.35,.68,clouds);
    sky+=vec3(.88,.45,.24)*exp(-d*7.);
    sky+=vec3(.95,.86,.63)*(1.-smoothstep(.035,.037,d));
    sky=mix(sky,vec3(.063,.097,.192)+vec3(.42,.2,.17)*exp(-d*3.),cover*.8*smoothstep(-.05,.14,n.y));
    return sky;
}
`;
const sky=new T.Mesh(new T.SphereGeometry(1300,40,24),new T.ShaderMaterial({
    uniforms:wetUniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:atmosphere+`
    varying vec3 v;
    void main(){
        vec3 n=normalize(v);
        vec3 sky=skyColor(n);
        float a=atan(n.z,n.x);
        for(int i=0;i<3;i++){
            float u=a*(75.+float(i)*23.);
            float h=grain(vec2((floor(u)+.5)/256.,.33+float(i)*.07));
            float top=h*h*.18+.025-float(i)*.042;
            if(n.y<top){
                float lit=step(.81,grain(vec2(floor(u*7.),floor(n.y*400.))/256.))*smoothstep(-.05,.08,n.y);
                sky=mix(sky,haze(n)*.58+lit*vec3(.21,.17,.13),.50*smoothstep(-.09,.015,n.y));
            }
        }
        gl_FragColor=vec4(pow(sky,vec3(2.2)),1.);
        #include <colorspace_fragment>
    }`
}));
sky.renderOrder=10;
scene.add(sky);
const geo=new T.BoxGeometry();
const params=new T.InstancedBufferAttribute(new Float32Array(10000*4),4);
geo.setAttribute('spec',params);
const towers=new T.InstancedMesh(geo,new T.ShaderMaterial({
 uniforms:wetUniforms,
 vertexShader:`attribute vec4 spec; varying vec4 s; varying vec3 p,n,localPos,span;
 void main(){
    vec4 world=instanceMatrix*vec4(position,1.);
    p=world.xyz; n=normal; s=spec;
    span=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    localPos=position*span;
    gl_Position=projectionMatrix*viewMatrix*world;
 }`,
 fragmentShader:atmosphere+surfaceGLSL+`
 varying vec4 s; varying vec3 p,n,localPos,span;
 uniform sampler2D rooms,mirror,shops;
 uniform mat4 mirrorVP;
 uniform float mirrorLevel;
 uniform bool inMirror,reflecting;
 vec3 wet(vec3 view,float water){
    vec2 rip=p.xz*vec2(.024,.043)+clock*.003;
    float wave=grain(rip)+.45*grain(rip*4.2)-.72;
    vec3 rv=reflect(view,vec3(0.,1.,0.));
    vec3 env=haze(rv);
    vec4 q=mirrorVP*vec4(p.x,mirrorLevel,p.z,1.);
    vec2 at=q.xy/q.w*.5+.5;
    at+=vec2(.005,.019)*wave*(.27+water);
    if(reflecting && all(greaterThan(at,vec2(0.))) && all(lessThan(at,vec2(1.)))){
        env=pow(texture2D(mirror,at).rgb,vec3(.45));
    }else{
        env+=texture2D(rooms,vec2((p.x+p.z)*.011,rv.y+.02*wave)).rgb*.38;
    }
    return env*(.44+water*.24+.28*pow(1.-abs(view.y),4.))+vec3(.02,.04,.063)*(.9+wave);
 }
 void main(){
    if(inMirror && p.y<5.1)discard;
    vec3 c=s.rgb;
    vec3 view=normalize(p-cameraPosition);
    float dist=length(p-cameraPosition);
    float sun=max(0.,dot(n,normalize(vec3(.24,.18,-1.))));
    float rough=grain(vec2(p.x+p.z,p.y)*.19);
    if(dist>335. && s.a<1.5){
        if(s.a<.5)c=vec3(.044,.075,.131)+.6*texture2D(rooms,vec2(p.x+p.z,p.y)/106.).rgb;
        else c*=.81;
    }else if(s.a<.5 && abs(n.y)<.5){
        float u=abs(n.x)>.5?p.z:p.x;
        float width=abs(n.x)>.5?span.z:span.x;
        float edge=width*.5-abs(abs(n.x)>.5?localPos.z:localPos.x);
        float yEdge=span.y*.5-abs(localPos.y);
        vec2 uv=vec2(u/2.5,p.y/3.45);
        float section=grain(vec2(floor((p.x-localPos.x)/100.),floor((p.z-localPos.z)/100.))/256.);
        uv.x*=section>.52?1.27:.85;
        vec3 room=texture2D(rooms,uv/32.+section).rgb;
        float mask=step(.68,edge)*step(1.2,yEdge);
        float row=fract(uv.x/5.);
        float rib=1.-smoothstep(.023,.037,abs(row-.5));
        float fr=pow(1.-abs(dot(view,n)),3.);
        vec3 rv=reflect(view,n);
        vec3 glass=texture2D(rooms,vec2(atan(rv.x,rv.z)*.7+section,rv.y*.8)).rgb;
        vec3 reflected=mix(glass*.64,haze(rv),smoothstep(-.1,.42,rv.y));
        vec3 metal=vec3(.045,.065,.105)+vec3(.09,.065,.041)*sun;
        c=metal*(.77+.30*rough)+s.rgb*.019;
        float inside=.44+.44*grain(vec2(floor(uv.x/3.),floor(uv.y))/256.);
        c+=mask*(1.-rib)*((room*mix(vec3(1.),s.rgb,.13))*inside+reflected*(.15+.62*fr));
        c+=mask*rib*vec3(.045,.055,.074);
        c+=s.rgb*.26*exp(-yEdge/2.)+s.rgb*.13*exp(-edge*.68);
        c*=.72+.28*smoothstep(8.,75.,p.y);
    }else if(s.a>2.5){
        float u=dot(vec3(n.z,0.,-n.x),localPos)/16.7+2.;
        float row=mod(floor(u)+floor((p.x-localPos.x)*.01)+floor((p.z-localPos.z)*.03)+step(.5,n.x),4.);
        vec2 uv=vec2(fract(u),clamp(localPos.y/4.56+.5,.006,.994));
        vec4 glass=texture2D(shops,vec2(.5+uv.x*.5,(row+uv.y)*.25));
        vec2 v=vec2(dot(vec3(n.z,0.,-n.x),view),view.y);
        vec2 rear=clamp(uv+v*vec2(.086,.21)/max(.4,-dot(view,n)),.006,.994);
        vec3 store=texture2D(shops,vec2(rear.x*.5,(row+rear.y)*.25)).rgb;
        c=mix(store,glass.rgb,glass.a);
        c+=haze(reflect(view,n))*.24*(1.-glass.a);
        c*=.93-.54*smoothstep(70.,265.,dist);
    }else if(s.a>1.5){
        c=wet(view,1.);
    }else if(s.a>.5 && max(max(c.x,c.y),c.z)>.65){
        c=c*.91+.20;
    }else if(n.y>.5 && p.y<5.1){
        c=wet(view,0.);
        float side=abs(span.x>span.z?localPos.z:localPos.x);
        float line=step(side,.13)*step(.51,fract((p.x+p.z)*.15));
        c+=line*vec3(.55,.38,.17);
    }else{
        vec2 uv=abs(n.y)>.5?p.xz:vec2(p.x+p.z,p.y);
        vec2 panel=fract(uv/vec2(3.2,1.9));
        float groove=step(.02,min(panel.x,panel.y));
        c=mix(vec3(.05,.074,.12),c,.44)*(.55+.35*groove+.17*rough);
        c+=vec3(.084,.056,.046)*sun;
        if(n.y>.5){
            vec3 rv=reflect(view,n);
            c+=haze(rv)*(.16+.48*pow(1.-abs(view.y),4.))*(.6+.5*rough);
        }
    }
    if(detail && !inMirror && (s.a<.5 || max(max(s.r,s.g),s.b)<.65)){
        c=shadeSurface(c,p,n,view,s.a,dist,span);
    }
    float fog=1.-exp(-dist*(.00135+dist*.0000039));
    vec3 mist=haze(view)+vec3(.02,.08,.105)*(1.-smoothstep(5.,90.,p.y));
    c=mix(c,mist,fog);
    gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
 }`
}),10000);
towers.frustumCulled=false;
towers.layers.enable(2);scene.add(towers);
