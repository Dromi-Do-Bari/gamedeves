// North-west asphalt, south-west concrete, north-east rainscreen, south-east steel.
// The relief map keeps normal XY in RG and roughness in B. Metalness is a
// property of the selected material. Both maps use the same UV gradients.
let reliefReady=0;
function loadRelief(color,data){
    function load(url){
        const map=new T.TextureLoader().load(url,()=>{reliefReady++;finishBoot()},undefined,bootFail);
        return {value:map};
    }
    artwork.baseMap=load(color);
    artwork.reliefMap=load(data);
}
const reliefGLSL=`
uniform sampler2D baseMap,reliefMap;
struct Finish {vec3 base;vec2 slope;float rough;};
Finish readFinish(vec2 tile,vec2 uv,float wet){
    // Use the gradients before wrapping, and fade to the tile mean at distance.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float footprint=max(dot(dx,dx),dot(dy,dy));
    float border=min(.48,.004+sqrt(footprint)*.68);
    vec2 coord=.5*(tile+clamp(fract(uv),vec2(border),vec2(1.-border)));
    vec3 channel=textureGrad(reliefMap,coord,dx*.5,dy*.5).rgb;
    vec3 base=textureGrad(baseMap,coord,dx*.5,dy*.5).rgb;
    return Finish(base*base,(channel.rg*2.-1.)*(1.-wet*.76),
        mix(clamp(channel.b,.22,.93),.105,wet));
}
// Cook-Torrance direct reflection with GGX, Schlick Fresnel and Smith masking.
// All inputs and the returned radiance are linear.
vec3 directBRDF(vec3 n,vec3 v,vec3 l,vec3 base,float rough,float metal){
    vec3 h=normalize(v+l+vec3(.00001));
    float nv=max(.025,dot(n,v)),nl=max(0.,dot(n,l)),nh=max(0.,dot(n,h));
    float a=rough*rough,a2=a*a;
    float m=nh*nh*(a2-1.)+1.;
    float D=a2/(3.141593*m*m);
    float k=(rough+1.)*(rough+1.)*.125;
    float vis=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
    vec3 f0=mix(vec3(.04),base,metal);
    vec3 F=f0+(1.-f0)*pow(clamp(1.-dot(v,h),0.,1.),5.);
    return nl*((1.-F)*(1.-metal)*base*.31831+F*vis*D);
}
`;
