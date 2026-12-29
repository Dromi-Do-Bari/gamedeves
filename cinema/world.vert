#version 330
in vec3 position,norm,rgb;
in float material;
in vec2 uv;
out vec3 p,n,c,local;
out vec2 st;
flat out int kind;
uniform mat4 vp,model;
void main(){
    p=(model*vec4(position,1)).xyz;
    n=mat3(model)*norm;
    c=rgb;st=uv;local=position;
    kind=int(material+.1);
    gl_Position=vp*vec4(p,1.);
}
