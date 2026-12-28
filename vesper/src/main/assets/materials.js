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
const wetUniforms={...surfaceUniforms,silhouettes:{value:skylineMap},clearSun:{value:1},
    impactOrigin:{value:new T.Vector3()},blast:{value:0},
    lightweight:{value:false},clock:{value:0},grit:{value:makeNoise()},
    mirror:{value:null},mirrorLevel:{value:.5},mirrorVP:{value:new T.Matrix4()},inMirror:{value:false},reflecting:{value:false}
};
const atmosphere=climateGLSL+`
uniform sampler2D grit;
uniform float clock;
float grain(vec2 q){return texture2D(grit,q).r;}
vec3 haze(vec3 n){return mistColor(n);}
vec3 skyColor(vec3 ray){
    vec3 n=normalize(ray);
    float d=distance(solar,n);
    // Panorama was exposed at azimuth 0.601, elevation 4.04 degrees.
    // The upper crop is remapped so its solar disc tracks the shadow camera.
    vec2 polar=vec2(atan(n.x,-n.z)*.159155+.56358,asin(clamp(n.y,-1.,1.))*.31831);
    float y=.414*polar.y+max(0.,polar.y-.095)*.88;
    vec3 clouds=texture2D(sunset,vec2(polar.x,clamp((y+.08594)*1.7067,.02,.997))).rgb;
    float luma=dot(clouds,vec3(.3,.55,.15));
    vec3 night=vec3(.022,.035,.092)+vec3(.085,.113,.17)*luma;
    vec3 day=pow(clouds,vec3(1.34,1.63,1.7))*vec3(1.23,.9,.95);
    day+=vec3(.93,.34,.075)*exp(-d*6.);
    day*=vec3(.79,.88,1.)+.23*smoothstep(.22,.6,ray.y);
    vec3 sky=mix(night,day,daylight);
    vec2 flow=n.xz/(.23+max(n.y,0.))*.011;
    flow.x+=clock*.00052;
    float vapor=grain(flow)*.56+grain(flow*2.7)*.30+grain(flow*6.6)*.14;
    vec3 front=vec3(.085,.15,.235)*(.52+vapor*1.14)+luma*.12;
    sky=mix(sky,front,storm*.93);
    sky+=sunlightPower()*vec3(1.,.85,.56)*(.36*exp(-d*19.)+1.6*(1.-smoothstep(.013,.015,d)));
    return mix(mistColor(n),sky,smoothstep(-.075,.13,n.y));
}
`;
const sky=new T.Mesh(new T.SphereGeometry(1300,20,12),new T.ShaderMaterial({
    uniforms:wetUniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:atmosphere+`
    varying vec3 v;
    void main(){
        vec3 n=normalize(v);
        vec3 c=skyColor(n);
        float a=atan(n.z,n.x);
        for(int i=0;i<3;i++){
            float u=a*(75.+float(i)*23.);
            float h=grain(vec2((floor(u)+.5)/256.,.33+float(i)*.07));
            float top=h*h*.115+.015-float(i)*.041;
            if(n.y<top){
                float lit=step(.81,grain(vec2(floor(u*7.),floor(n.y*400.))/256.))*smoothstep(-.05,.08,n.y);
                c=mix(c,haze(n)*.85+lit*vec3(.21,.17,.13),.42*smoothstep(-.09,.015,n.y)*smoothstep(0.,.04,top-n.y));
            }
        }
        gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
        #include <colorspace_fragment>
    }`
}));
sky.renderOrder=10;scene.add(sky);
// Only one face per axis can face a perspective camera on an opaque box.
// Reuse each positive face for its opposite, with the original UV orientation,
// winding and diagonal. The orthographic shadow map still uses all six faces.
const shadowBox=new T.BoxGeometry(),geo=shadowBox.clone();
const boxIndices=shadowBox.index.array;
geo.setIndex([0,12,24].flatMap(start=>Array.from(boxIndices.slice(start,start+6))));
const facingBoxGLSL=`
    vec3 boxPosition(out vec3 outward){
        vec3 toEye=cameraPosition-instanceMatrix[3].xyz;
        float side=dot(toEye,normal)<0.?-1.:1.;
        outward=normal*side;
        // BoxGeometry mirrors X and Z on the end faces and Y and Z on top.
        vec3 flip=normal.y>.5?vec3(1.,side,side):vec3(side,1.,side);
        return position*flip;
    }
`;
const params=new T.InstancedBufferAttribute(new Float32Array(20000*4),4);
geo.setAttribute('spec',params);
const towers=new T.InstancedMesh(geo,new T.ShaderMaterial({
 uniforms:wetUniforms,
 vertexShader:facingBoxGLSL+`attribute vec4 spec; varying vec4 s; varying vec3 p,n,localPos,span;
 void main(){
    vec3 corner=boxPosition(n);
    vec4 world=instanceMatrix*vec4(corner,1.);
    p=world.xyz; s=spec;
    span=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
    localPos=corner*span;
    gl_Position=projectionMatrix*viewMatrix*world;
 }`,
 fragmentShader:atmosphere+skylineGLSL+surfaceGLSL+`
 varying vec4 s; varying vec3 p,n,localPos,span;
 uniform sampler2D towers,arcade,neon,mirror;
 uniform mat4 mirrorVP;
 uniform float mirrorLevel;
 uniform bool inMirror,reflecting;
 vec2 panelUV(vec2 uv,vec2 quadrant){
    return (clamp(uv,.004,.996)+quadrant)*.5;
 }
 // Different cells start their outward-moving splash rings at different times.
 vec2 ripples(vec2 ground){
    vec2 tile=ground*2.7;
    vec2 cell=floor(tile);
    float seed=grain((cell+.5)/256.);
    float age=fract(clock*1.54+seed*17.);
    vec2 delta=fract(tile)-.5+(vec2(seed,fract(seed*8.74))-.5)*.49;
    float rad=length(delta);
    float band=rad-.28*age;
    return delta*(1.-age)*cos(band*160.)*exp(-abs(band)*35.)*rainfall;
 }
 vec3 wet(vec3 view,float water,float dist){
    vec2 rip=p.xz*vec2(.024,.043)+clock*.003;
    float wave=grain(rip)+.45*grain(rip*4.2)-.72;
    vec3 rv=reflect(view,vec3(0.,1.,0.));
    if(lightweight){
        // The small buffer cannot resolve distant ripples or reflected windows.
        return haze(rv)*(.28+.17*water+.18*wave+.19*(1.-abs(view.y)))+vec3(.012,.026,.037);
    }
    vec3 env=environment(rv,p)*.76+haze(rv)*.4;
    vec4 q=mirrorVP*vec4(p.x,mirrorLevel,p.z,1.);
    vec2 at=q.xy/q.w*.5+.5;
    at+=vec2(.005,.021)*wave*(.51+water);
    if(detail && dist<48.)at+=ripples(p.xz)*.12;
    if(reflecting && all(greaterThan(at,vec2(0.))) && all(lessThan(at,vec2(1.)))){
        env=pow(texture2D(mirror,at).rgb,vec3(.4545));
    }
    float fresnel=pow(1.-abs(view.y),4.);
    float puddle=smoothstep(.3,.67,grain(p.xz*.014)+rainfall*.29);
    return env*(.31+water*.15+.29*fresnel+.30*puddle)+vec3(.012,.026,.037)*(.9+wave);
 }
 vec3 shopWindow(float u,float height){
    vec2 origin=floor((p.xz-localPos.xz)*.01);
    float row=mod(floor(u)+origin.x+3.*origin.y+step(.5,n.x),4.);
    vec2 uv=vec2(fract(u),clamp(height,.01,.99));
    vec3 front=texture2D(arcade,vec2(uv.x,(row+uv.y)*.25)).rgb;
    return front*vec3(.88,.9,.96)*(.84+.35*smoothstep(.4,.96,max(max(front.r,front.g),front.b)));
 }
 void main(){
    // Reflections use the separate street shader. No discard in this pass.
    vec3 c=s.rgb;
    vec3 view=normalize(p-cameraPosition);
    float dist=length(p-cameraPosition);
    vec3 rv=reflect(view,n);
    float sun=max(0.,dot(n,solar))*sunlightPower();
    float fr=pow(max(0.,1.-abs(dot(view,n))),3.);
    vec3 tangent=vec3(n.z,0.,-n.x);
    float lateral=dot(localPos,tangent);
    float width=abs(n.x)>.5?span.z:span.x;
    float edge=width*.5-abs(lateral);
    float yEdge=span.y*.5-abs(localPos.y);
    float rough=grain(vec2(p.x+p.z,p.y)*.12);
    if(s.a>3.5){
        float id=floor(s.a-3.5);
        vec2 uv=vec2(lateral/30.,localPos.y/15.)+.5;
        c=texture2D(neon,panelUV(uv,vec2(mod(id,2.),floor(id*.5)))).rgb;
        c*=1.08+.035*sin(uv.y*970.-clock*7.);
    }else if(s.a>2.5){
        c=shopWindow(lateral/16.7+2.,localPos.y/4.56+.5);
        if(!lightweight)c+=environment(rv,p)*(.095+.23*fr);
        c*=1.-.54*smoothstep(70.,265.,dist);
    }else if(s.a>1.5){
        c=wet(view,1.,dist);
    }else if(s.a<.5 && abs(n.y)<.5){
        vec2 origin=floor((p.xz-localPos.xz)*.01);
        float district=grain((origin+.5)/256.);
        float home=step(.49,district);
        float floors=5.;
        float storey=floor(p.y/(3.65*floors));
        float columnId=floor(lateral/18.);
        float seed=grain((origin+vec2(columnId,storey)*5.+.5)/256.);
        vec2 uv=fract(vec2(lateral/18.,p.y/(3.65*floors)));
        uv.x=mix(uv.x,1.-uv.x,step(.49,seed));
        // Sample individual horizontal strips of the window atlas. The partial
        // sixth floor is excluded to avoid clipping blinds across a tile seam.
        uv.y=mix(.081,.993,uv.y);
        vec3 room=texture2D(towers,panelUV(uv,vec2(home,1.))).rgb;
        float windows=smoothstep(.32,.68,max(room.r,room.g));
        float mask=smoothstep(.24,1.15,min(edge,yEdge));
        vec3 light=vec3(.95,.83,.76)+seed*vec3(.1,.22,.33);
        vec3 pane=room*mix(vec3(.48,.62,.78),light,windows)*(.62+.52*seed);
        if(dist<(lightweight?78.:350.)){
            vec3 env=mix(environment(rv,p)*.58,haze(rv),smoothstep(.08,.38,rv.y));
            pane+=env*(.16+.61*fr)*(1.-windows*.6);
            pane+=windowLight(p,rv,n,fr,dist,s.rgb)*.55;
        }
        c=mix(vec3(.037,.053,.08),pane,mask);
        c+=s.rgb*.19*exp(-edge*.58);
        c+=vec3(.98,.48,.12)*sun*pow(max(0.,dot(rv,solar)),54.);
        if(!detail)c+=vec3(.28,.155,.073)*sun;
    }else if(s.a>.5 && max(max(c.x,c.y),c.z)>.65){
        float rail=step(max(span.y,.01),.26);
        c=c*(1.-.26*rail)+vec3(.14);
        if(max(span.x,span.z)>75. && span.y<.3)c*=.54+.48*step(.18,fract((p.x+p.z)*.28));
    }else if(n.y>.5 && p.y<5.1){
        c=wet(view,0.,dist);
        float side=abs(span.x>span.z?localPos.z:localPos.x);
        float line=step(side,.09)*step(.38,fract((p.x+p.z)*.15));
        float at=abs(mod(dot(p.xz,step(span.zx,span.xz))+50.,100.)-50.);
        float crosswalk=step(.56,fract((span.x>span.z?p.z:p.x)*.74))*step(7.,at)*step(at,10.);
        c+=line*vec3(.42,.31,.14)+crosswalk*vec3(.23,.26,.27);
    }else if(abs(n.y)<.5 && span.y>2.){
        float panel=step(6.,span.y)*step(23.,width);
        vec2 uv=fract(vec2(lateral,p.y)/mix(6.,12.,panel));
        vec3 metal=texture2D(towers,panelUV(uv,vec2(panel,0.))).rgb;
        c=metal*vec3(.36,.44,.55)+c*.08;
        c*=.53+.47*smoothstep(.0,.8,min(yEdge,edge));
        if(!detail)c+=vec3(.18,.093,.045)*sun;
    }else{
        vec2 uv=abs(n.y)>.5?p.xz:vec2(p.x+p.z,p.y);
        vec2 panel=fract(uv/vec2(3.2,1.9));
        float groove=step(.02,min(panel.x,panel.y));
        c=mix(vec3(.05,.074,.12),c,.44)*(.55+.35*groove+.17*rough);
        if(n.y>.5)c+=haze(rv)*(.16+.48*fr)*(.6+.5*rough);
    }
    if(detail && !inMirror && (s.a<.5 || max(max(s.r,s.g),s.b)<.65)){
        c=shadeSurface(c,p,n,view,s.a,dist,span);
    }
    // A mirrored storefront appears on the sidewalk only where the reflected
    // eye ray actually strikes glass. Fragment noise breaks it into puddles.
    if(n.y>.5 && abs(span.x-78.)<.05 && dist<98.){
        vec2 a=abs(localPos.xz);
        vec3 normal=a.x>a.y?vec3(sign(localPos.x),0.,0.):vec3(0.,0.,sign(localPos.z));
        float gap=max(a.x,a.y)-33.4;
        float len=gap/max(.005,-dot(rv,normal));
        float y=len*rv.y;
        vec2 warp=vec2(rough-.5,grain(p.xz*.07)-.5);
        if(detail && dist<27.)warp+=ripples(p.xz);
        float along=dot(localPos+rv*len,vec3(normal.z,0.,-normal.x));
        if(y>0. && y<4.56 && len<36. && abs(along)<33.4){
            vec3 shop=shopWindow(along/16.7+2.+warp.x*.045,y/4.56+warp.y*.15);
            c+=shop*(.09+.34*fr+.19*rainfall)*(.64+.6*rough);
        }
    }
    float fog=extinction(dist,p.y*.46+cameraPosition.y*.54);
    vec3 mist=mistColor(view)+vec3(.014,.047,.061)*(1.-smoothstep(5.,90.,p.y));
    c=mix(c+patrolFlash(p,n),mist,fog);
    gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
 }`
}),20000);
towers.frustumCulled=false;
scene.add(towers);
// Keep the shadow submission separate. Buildings behind the pilot can
// cast visible shadows. Allocate the extra instance buffer only on High.
let casters;
const sunFrustum=new T.Frustum();
function packShadows(){
    if(!casters){
        casters=new T.InstancedMesh(shadowBox,shadowOnly,towers.instanceMatrix.count);
        casters.layers.set(2);casters.frustumCulled=false;
        casters.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(casters);
    }
    const planes=sunFrustum.setFromProjectionMatrix(surfaceUniforms.sunVP.value).planes;
    const a=casters.instanceMatrix.array;
    let count=0;
    for(const tile of shadowTiles){
        const src=tile.shadowSource;
        for(let j=0;j<tile.shadowCount;j++){
            const k=j*16;
            if(outsideBox(src,k,.1,planes))continue;
            const d=count++*16;
            a[d]=src[k];a[d+5]=src[k+5];a[d+10]=src[k+10];
            a[d+12]=src[k+12];a[d+13]=src[k+13];a[d+14]=src[k+14];
        }
    }
    // The sea plane is the final instance in every city pack.
    towers.getMatrixAt(towers.count-1,matrix);
    casters.setMatrixAt(count++,matrix);
    casters.count=count;
    uploadPrefix(casters.instanceMatrix,count);
}
