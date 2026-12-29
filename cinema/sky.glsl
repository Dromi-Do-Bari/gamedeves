uniform sampler2D hdr;
uniform float time;
vec3 sky(vec3 r) {
    vec2 uv=vec2(atan(r.x,-r.z)*.31831+.5,.414+asin(clamp(r.y,-1.,1.))*.91);
    uv.y=clamp(uv.y,.013,.996);
    vec3 col=texture(hdr,uv).rgb;
    return col*col*1.27;
}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
