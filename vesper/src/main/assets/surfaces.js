// The high preset streams one local material at a time. Two GPU arrays hold
// colour + roughness and tangent-space normals for all five materials.
const surfaces=['asphalt_02','concrete_panels','concrete_pavement_02','metal_plate_02','exterior_wall_cladding_02'];
const surfaceUniforms={...climate,...artwork,
    detail:{value:false},texReady:{value:false},albedo:{value:null},bumps:{value:null},
    sunDepth:{value:null},sunVP:{value:new T.Matrix4()},lampOrigin:{value:new T.Vector3()},
    lampAxis:{value:new T.Vector3()},sirenPos:{value:new T.Vector3()},sirenTint:{value:new T.Vector3()}
};
let surfaceLoad=null;
function surfaceArray(bytes){
    const map=new T.DataArrayTexture(bytes,1024,1024,surfaces.length);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    map.needsUpdate=true;
    return map;
}
function loadSurface(layer,images){
    const batch=surfaceLoad;
    if(!batch || batch.index!==layer)return;
    Promise.all(images.map(uri=>new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=reject;img.src=uri;
    }))).then(([color,normal,roughness])=>{
        if(surfaceLoad!==batch || batch.index!==layer)return;
        const read=img=>{
            const g=batch.canvas.getContext('2d',{willReadFrequently:true});
            g.drawImage(img,0,0,1024,1024);
            return g.getImageData(0,0,1024,1024).data;
        };
        const base=read(color),rough=read(roughness);
        for(let i=3;i<base.length;i+=4)base[i]=rough[i-3];
        batch.a.set(base,layer*base.length);
        batch.b.set(read(normal),layer*base.length);
        batch.index++;
        nextSurface();
    }).catch(()=>surfaceError(batch));
}
function surfaceError(batch){
    if(surfaceLoad!==batch)return;
    surfaceLoad=null;
    notify('Материалы не загрузились. Выберите режим повторно.');
}
function nextSurface(){
    const batch=surfaceLoad;
    if(!batch || quality!==3)return;
    if(batch.index===surfaces.length){
        surfaceUniforms.albedo.value=surfaceArray(batch.a);
        surfaceUniforms.bumps.value=surfaceArray(batch.b);
        surfaceUniforms.texReady.value=true;
        surfaceLoad=null;return;
    }
    const script=document.createElement('script');
    script.src='textures/'+surfaces[batch.index]+'.js';
    script.onload=()=>script.remove();
    script.onerror=()=>{script.remove();surfaceError(batch)};
    document.head.appendChild(script);
}
function surfaceMode(){
    surfaceUniforms.detail.value=quality===3;
    if(quality!==3){
        surfaceLoad=null;
        for(const slot of [surfaceUniforms.albedo,surfaceUniforms.bumps]){
            if(slot.value)slot.value.dispose();
            slot.value=null;
        }
        surfaceUniforms.texReady.value=false;
    }else if(!surfaceLoad && !surfaceUniforms.texReady.value){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=1024;
        const len=1024*1024*4*surfaces.length;
        surfaceLoad={canvas,a:new Uint8Array(len),b:new Uint8Array(len),index:0};
        nextSurface();
    }
}
// The depth pass follows the currently viewed neighbourhood, not the whole city.
const sunlight=new T.OrthographicCamera(-164,164,164,-164,1,1450);
sunlight.layers.set(2);
const sunlightTarget=new T.WebGLRenderTarget(1536,1536,{
    depthTexture:new T.DepthTexture(1536,1536,T.UnsignedIntType)
});
const shadowOnly=new T.MeshDepthMaterial({side:T.DoubleSide});
const lastLight=new T.Vector3(Infinity,Infinity,Infinity);
let shadowDirty=true;
const sunAxis=climate.solar.value;
function sunlightPass(){
    const u=surfaceUniforms;
    if(observing)u.lampOrigin.value.set(0,-10000,0);
    else u.lampOrigin.value.copy(pos);
    u.lampAxis.value.set(Math.sin(yaw),-.21,-Math.cos(yaw)).normalize();
    if(!shadowDirty && lastLight.distanceToSquared(camera.position)<100)return;
    lastLight.copy(camera.position);
    sunlight.position.copy(lastLight).addScaledVector(sunAxis,710);
    sunlight.lookAt(lastLight);
    sunlight.updateMatrixWorld();
    u.sunVP.value.multiplyMatrices(sunlight.projectionMatrix,sunlight.matrixWorldInverse);
    scene.overrideMaterial=shadowOnly;
    renderer.setRenderTarget(sunlightTarget);renderer.render(scene,sunlight);
    scene.overrideMaterial=null;
    u.sunDepth.value=sunlightTarget.depthTexture;
    shadowDirty=false;
}
const lightingGLSL=`
uniform bool detail;
uniform mat4 sunVP;
uniform sampler2D sunDepth;
uniform vec3 lampOrigin,lampAxis,sirenPos,sirenTint;
vec3 patrolFlash(vec3 p,vec3 normal){
    vec3 ray=sirenPos-p;
    float d2=dot(ray,ray);
    return sirenTint*(.08+.8*max(0.,dot(normal,ray*inversesqrt(d2+.0001))))/(1.+.014*d2);
}
float lightAt(vec3 world){
    vec3 loc=(sunVP*vec4(world,1.)).xyz*.5+.5;
    float edge=max(abs(loc.x-.5),abs(loc.y-.5));
    if(edge>.5)return .7;
    float shadow=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        float depth=texture2D(sunDepth,loc.xy+vec2(float(i),float(j))/1536.).r;
        shadow+=step(loc.z-.0004,depth);
    }
    return mix(shadow/9.,.7,smoothstep(.42,.5,edge));
}
vec3 localLight(vec3 p,vec3 norm){
    vec3 d=p-lampOrigin;
    float q=dot(d,d);
    vec3 l=d*inversesqrt(max(.01,q));
    float cone=smoothstep(.88,.982,dot(l,lampAxis));
    vec3 c=vec3(.52,.8,1.)*cone*max(0.,dot(norm,-l))/(1.+q*.006);
    vec2 g=mod(p.xz,100.)-50.;
    bool along=abs(g.x)>abs(g.y);
    vec2 street=along?g.xy:g.yx;
    float lane=clamp(floor(street.y/16.+.5),-2.,2.);
    vec2 off=vec2(38.*sign(street.x),lane*16.)-street;
    vec3 pole=vec3(along?off.x:off.y,16.3-p.y,along?off.y:off.x);
    vec3 glow=mix(vec3(.37,.69,.97),vec3(1.,.60,.31),step(.5,mod(lane,2.)));
    float lamp=1./(1.+.085*dot(pole,pole));
    return c+glow*lamp*(.22+.78*max(0.,dot(norm,normalize(pole))));
}
`;
const surfaceGLSL=lightingGLSL+`
uniform bool texReady;
uniform highp sampler2DArray albedo,bumps;
// The same two green phases and 100 m spacing as the surface lanes in transit.js.
vec3 headlightPool(vec2 p,float axis){
    float dir=sign(p.x);
    float phase=clock/14.+axis*.5;
    float green=smoothstep(0.,.5,fract(phase));
    float distance=mod(p.y*dir-green*100.+13.+50.,100.)-50.;
    if(abs(distance+21.)<abs(distance))distance+=21.;
    float lateral=abs(p.x)-3.;
    float width=1.45+max(distance,0.)*.095;
    float strength=1.-smoothstep(.0,width,abs(lateral));
    vec3 beam=distance>0.?vec3(.39,.66,.82):vec3(.7,.04,.065);
    return beam*strength*(1.-smoothstep(1.,distance>0.?16.:7.,abs(distance)));
}
vec3 shadeSurface(vec3 c,vec3 p,vec3 n,vec3 view,float style,float dist,vec3 size){
    if(dist>310. || style>1.5)return c;
    vec3 N=n;
    float gloss=.4;
    float layer=style<.5?4.:(p.y<5.12?0.:(abs(size.x-78.)<.01 && n.y>.5?2.:(size.y>8.?1.:3.)));
    vec3 tangent=abs(n.x)>.5?vec3(0.,0.,-n.x):(abs(n.z)>.5?vec3(n.z,0.,0.):vec3(1.,0.,0.));
    vec3 binormal=cross(n,tangent);
    vec2 uv=vec2(dot(tangent,p),-dot(binormal,p))/(layer==1.?8.:layer==2.?3.6:4.);
    if(texReady){
        vec4 texel=texture(albedo,vec3(uv,layer));
        vec3 bump=texture(bumps,vec3(uv,layer)).xyz*2.-1.;
        N=normalize(n+(tangent*bump.x+binormal*bump.y)*(style<.5?.24:.75));
        gloss=1.-texel.a*.82;
        vec3 base=texel.rgb;
        if(style<.5)c*=.9+.2*base;
        else c=c*(.48+.85*base)+base*vec3(.055,.078,.115);
    }
    vec3 sunDir=solar;
    float facing=max(0.,dot(N,sunDir));
    float direct=lightAt(p+n*.24)*sunlightPower();
    vec3 spec=reflect(view,N);
    float power=mix(13.,125.,gloss);
    float shine=pow(max(0.,dot(spec,sunDir)),power);
    vec3 lit=c*(.65+.15*daylight+.24*direct)+vec3(1.,.57,.31)*direct*(.29*facing+shine*(.55+gloss));
    if(dist<130.)lit+=localLight(p,N)*(.29+gloss*.52);
    lit+=vec3(.11,.18,.27)*gloss*pow(1.-abs(dot(N,view)),3.);
    if(layer==0. && n.y>.5 && dist<180.){
        vec2 crossway=mod(p.xz+50.,100.)-50.;
        vec3 pool=headlightPool(crossway,1.)+headlightPool(crossway.yx,0.);
        lit+=pool*(.42+.5*gloss)*(1.-smoothstep(130.,180.,dist));
    }
    // Light spilling from the gallery onto the wet pavement.
    if(layer==2.){
        vec2 edge=abs(mod(p.xz,100.)-50.);
        float d=max(edge.x,edge.y)-33.4;
        float stripes=sin(min(edge.x,edge.y)*1.88);
        vec3 shop=mix(vec3(.12,.48,.64),vec3(.94,.39,.17),step(edge.x,edge.y));
        lit+=shop*exp(-abs(d)*.53)*(.29+.27*gloss+.07*stripes);
    }
    return mix(lit,c,smoothstep(230.,310.,dist));
}
`;
