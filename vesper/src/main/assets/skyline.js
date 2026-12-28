// One texel per block. The repeated grid follows the active neighbourhood,
// so windows reflect the actual local skyline without a cube pass.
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
