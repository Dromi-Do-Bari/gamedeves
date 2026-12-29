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
// Only one face per axis can face a perspective camera on an opaque box.
// Reuse each positive face for its opposite, with the original UV orientation,
// winding and diagonal.
const geo=new T.BoxGeometry();
const boxIndices=geo.index.array;
geo.setIndex([0,12,24].flatMap(start=>Array.from(boxIndices.slice(start,start+6))));
const facingBoxGLSL=`
    attribute vec3 center0,span;
    vec3 boxPosition(out vec3 outward){
        vec3 toEye=cameraPosition-center0;
        float side=dot(toEye,normal)<0.?-1.:1.;
        outward=normal*side;
        // BoxGeometry mirrors X and Z on the end faces and Y and Z on top.
        vec3 flip=normal.y>.5?vec3(1.,side,side):vec3(side,1.,side);
        return position*flip;
    }
`;
function boxBatch(material,capacity){
    const g=new T.InstancedBufferGeometry();
    g.setIndex(geo.index);
    for(const key of ['position','normal'])g.setAttribute(key,geo.attributes[key]);
    for(const key of ['center0','span','spec']){
        const attr=key==='spec'?new T.InstancedBufferAttribute(new Uint8Array(capacity*4),4)
            :new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
        g.setAttribute(key,attr.setUsage(T.DynamicDrawUsage));
    }
    g.instanceCount=0;
    const mesh=new T.Mesh(g,material);
    mesh.frustumCulled=false;
    return mesh;
}
