// One texel per block. The repeated grid follows the active neighbourhood,
// so windows reflect the actual local skyline without a cube pass.
const outlines=new Uint8Array(16*16*4);
const skylineMap=new T.DataTexture(outlines,16,16);
skylineMap.wrapS=skylineMap.wrapT=T.RepeatWrapping;
skylineMap.magFilter=skylineMap.minFilter=T.NearestFilter;
function captureSkyline(){
    outlines.fill(0);
    for(const {i,j,b,ad} of activeTiles){
        if(b.water)continue;
        const k=((j&15)*16+(i&15))*4;
        outlines[k]=Math.round(b.w*2);
        outlines[k+1]=Math.round(b.d*2);
        outlines[k+2]=b.h;
        outlines[k+3]=9+ad;
    }
    skylineMap.needsUpdate=true;
}
const skylineGLSL=`
uniform sampler2D silhouettes;
uniform bool lightweight;
vec4 skylineAt(vec2 block){
    return textureLod(silhouettes,(block+.5)/16.,0.)*vec4(63.75,63.75,255.,255.);
}
uniform sampler2D towers,neon;
// Walk only the first three blocks of the reflected ray. The occupancy
// map and atlas are the same ones used for the visible skyline.
vec3 traceDistrict(vec3 eye,vec3 r,vec3 sky,float roughness){
    vec2 cell=floor(eye.xz*.01);
    vec2 stepDir=mix(vec2(-1.),vec2(1.),step(vec2(0.),r.xz));
    vec2 inv=stepDir/max(abs(r.xz),vec2(.0001));
    vec2 next=((cell+.5+.5*stepDir)*100.-eye.xz)*inv;
    for(int i=0;i<3;i++){
        vec4 box=skylineAt(cell);
        vec2 offset=(cell*100.+50.-eye.xz)*inv;
        vec2 halfSpan=box.xy*abs(inv);
        vec2 nearT=offset-halfSpan,farT=offset+halfSpan;
        // Signed poster index, placement and height come from the same
        // tile that generated the visible sign. Include the overhang.
        float ad=box.a-9.;
        if(box.z>0. && abs(ad)>.5 && ad*r.z<0.){
            float hit=(cell.y*100.+50.+sign(ad)*(box.y+1.33)-eye.z)*inv.y;
            vec2 local=eye.xy+hit*r.xy-vec2(cell.x*100.+50.,box.z*.58);
            if(hit>0. && abs(local.x)<15. && abs(local.y)<7.5){
                float id=abs(ad)-1.;
                vec2 uv=local*vec2(sign(ad)/30.,1./15.)+.5;
                uv=clamp(uv,.015,.985)+vec2(mod(id,2.),floor(id*.5));
                vec3 poster=textureLod(neon,uv*vec2(.5,.25),1.+roughness*4.+.012*hit).rgb;
                return mix(poster*1.52,sky,smoothstep(42.,172.,hit));
            }
        }
        float t=max(nearT.x,nearT.y);
        float y=eye.y+t*r.y;
        if(t>0. && t<min(farT.x,farT.y) && y>0. && y<box.z){
            vec2 local=eye.xz+t*r.xz-cell*100.-50.;
            float x=nearT.x>nearT.y ? stepDir.x*local.y : -stepDir.y*local.x;
            float variant=fract(dot(cell,vec2(.71,.34)));
            vec2 uv=fract(vec2(x/18.+variant,y/18.25));
            uv.y=.081+.91*uv.y;
            vec3 pane=textureLod(towers,(uv+vec2(step(.49,variant),1.))*.5,1.+roughness*3.8+.013*t).rgb;
            pane*=vec3(.71,.91,1.08)+vec3(.8,.21,.03)*smoothstep(.38,.72,pane.r);
            vec3 trim=mix(vec3(.03,.91,1.),vec3(1.,.12,.34),step(.49,variant));
            pane+=trim*(1.-smoothstep(.4,2.1,box.z-y));
            return mix(pane,sky,smoothstep(42.,163.,t)*.9+.08);
        }
        if(next.x<next.y){cell.x+=stepDir.x;next.x+=100.*abs(inv.x);}
        else{cell.y+=stepDir.y;next.y+=100.*abs(inv.y);}
    }
    return sky;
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
