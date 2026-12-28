// One texel per block. The repeated grid follows the active neighbourhood,
// so the hull and the windows see the actual local skyline without a cube pass.
const outlines=new Uint8Array(16*16*4);
const skylineMap=new T.DataTexture(outlines,16,16);
skylineMap.wrapS=skylineMap.wrapT=T.RepeatWrapping;
skylineMap.magFilter=skylineMap.minFilter=T.NearestFilter;
function captureSkyline(){
    outlines.fill(0);
    for(const {i,j,b} of activeTiles){
        if(b.water)continue;
        const k=((j&15)*16+(i&15))*4;
        outlines[k]=Math.round(b.w*2);
        outlines[k+1]=Math.round(b.d*2);
        outlines[k+2]=b.h;
        outlines[k+3]=b.type*48;
    }
    skylineMap.needsUpdate=true;
}
const skylineGLSL=`
uniform sampler2D silhouettes;
uniform bool lightweight;
vec4 skylineAt(vec2 block){
    return textureLod(silhouettes,(block+.5)/16.,0.)*vec4(63.75,63.75,255.,5.3125);
}
// Approximate a reflection in curtain glass on the next row of towers.
vec3 windowLight(vec3 p,vec3 r,vec3 wall,float rim,float dist,vec3 tint){
    float facing=max(0.,dot(r,solar));
    float glow=facing*facing;glow*=glow;glow*=glow;
    float band=1.-smoothstep(.0,.48,abs(r.y-.11));
    vec3 sky=vec3(.048,.159,.315)*(.31+rim+band);
    sky+=vec3(1.,.452,.094)*glow*sunlightPower()*(1.+glow);
    float near=1.-smoothstep(68.,205.,dist);
    if(!lightweight && near>.001){
        float travel=72./max(.34,abs(dot(r,wall)));
        vec3 q=p+travel*r;
        vec4 box=skylineAt(floor(q.xz*.01));
        vec2 lateral=box.xy-abs(mod(q.xz,100.)-50.);
        float silhouette=smoothstep(-3.,3.,min(lateral.x,lateral.y))*smoothstep(-2.,3.,box.z-q.y);
        float rail=1.-smoothstep(.12,1.3,abs(q.y-.5*box.z));
        vec3 echo=vec3(.035,.078,.152)+tint*.32*rail;
        sky=mix(sky,echo,near*silhouette*.84);
    }
    return sky*(.19+.44*rim+.14*rainfall);
}
`;
const bodyOptics=skylineGLSL+`
uniform float clearSun;
uniform sampler2D towers;
// Intersect the reflected ray with the envelopes of the blocks it traverses.
// Only the pilot's body uses this path. The probe samples one facade atlas.
vec3 bodyReflection(vec3 origin,vec3 r,vec3 env){
    vec2 inv=sign(r.xz+1.e-7)/max(abs(r.xz),vec2(.0001));
    float reach=162.;
    vec4 hit=vec4(0.);
    for(int i=0;i<4;i++){
        if(lightweight && i>1)break;
        float span=19.+float(i)*41.;
        vec2 cell=floor((origin.xz+span*r.xz)*.01);
        vec4 box=skylineAt(cell);
        vec2 delta=(cell+.5)*100.-origin.xz;
        vec2 t=delta*inv,h=box.xy*abs(inv);
        vec2 first=t-h,last=t+h;
        float start=max(first.x,first.y);
        float y=origin.y+start*r.y;
        if(start>0. && start<reach && start<min(last.x,last.y) && y>0. && y<box.z){
            reach=start;
            vec2 off=r.xz*start-delta;
            hit=vec4(first.x>first.y?off.y:off.x,y,box.z,box.w);
        }
    }
    float strength=1.-smoothstep(58.,162.,reach);
    if(strength>0.){
        vec2 uv=fract(hit.xy/vec2(18.,18.25));
        uv.y=.081+.91*uv.y;
        vec3 room=textureLod(towers,(uv+vec2(step(2.,hit.w),1.))*.5,1.4+reach*.015).rgb;
        vec3 glow=mix(vec3(1.,.115,.023),vec3(.03,.78,1.),step(1.5,hit.w));
        float rail=1.-smoothstep(.22,1.24,abs(hit.y-hit.z*.5));
        vec3 facade=room*vec3(.66,.86,1.12)+glow*rail;
        env=mix(env,facade,.86*strength);
    }
    return env;
}
`;
