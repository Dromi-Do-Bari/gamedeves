// The garage and photo set use the flight mesh, with a fixed lighting rig.
// Share the selected livery but leave weather and in-flight thrust untouched.
const hangarPaint=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...wetUniforms,livery:craft.material.uniforms.livery},
    vertexShader:craft.material.vertexShader,
    fragmentShader:atmosphere+`
        uniform vec3 livery;
        varying vec3 color0,p,n,body;
        varying float mode;
        float strip(float d,float w,float blur){
            return 1.-smoothstep(w,w+max(blur,fwidth(d)),abs(d));
        }
        vec3 radiance(vec3 r){
            vec3 env=environment(r,p)*vec3(.69,.78,.95);
            env=mix(env,vec3(.78,.86,.98),smoothstep(.22,.96,r.y)*.86);
            float u=r.y+.045*r.z+.026*p.y;
            float key=strip(u-.26,.028,.04)+.44*strip(u-.32,.008,.016);
            float bank=strip(r.x+r.y*.32+p.x*.03+.25,.055,.06)*max(0.,r.y);
            vec3 gold=vec3(1.,.51,.153);
            env+=mix(1.38*gold,vec3(.07,.61,1.4),smoothstep(-.4,.74,r.z))
                *(key+.24*strip(u-.26,.12,.17));
            env+=vec3(.78,1.13,1.32)*bank+vec3(.14,.37,.73)*strip(u+.08,.011,.036);
            env+=gold*strip(r.y+.64,.08,.28)*.93;
            float h=max(0.,dot(normalize(vec3(-.2,.19,-.98)),r));
            return env+gold*(1.7*pow(h,9.)+5.*pow(h,95.)+6.*pow(h,750.));
        }
        void main(){
            vec3 v=normalize(cameraPosition-p),N=normalize(n);
            if(dot(N,v)<0.)N=-N;
            float rim=pow(1.-clamp(dot(N,v),0.,1.),4.);
            vec3 r=reflect(-v,N);
            vec3 env=radiance(r);
            float sun=max(0.,dot(N,normalize(vec3(.67,.54,-.74))));
            vec3 light=vec3(.19,.235,.32)+vec3(.27,.31,.405)*max(N.y,0.);
            light+=(.11+.89*sun)*vec3(1.,.669,.32);
            vec3 c=color0*light+env*(.096+.26*rim);
            if(mode<.5 && color0.r>.49 && color0.b>.58){
                float flake=grain(body.xz*4.5+body.y*2.);
                c=color0*livery*light*(.74+.11*flake)+env*(.32+.41*rim);
            }else if(mode>.5 && mode<1.5){
                c=vec3(.013,.031,.067)+env*(.2+.49*rim)*vec3(.62,.85,1.);
            }else if(mode>1.5)c=color0*1.25;
            if(mode>3.5 && body.z>3.1){
                vec2 q=vec2(abs(body.x)-1.54,body.y+.15);
                float radius=length(q);
                float blades=sin(atan(q.y,q.x)*16.+radius*18.);
                c=c*(.6+.24*blades)*smoothstep(.03,.13,radius);
                c+=vec3(.66,1.,1.)*strip(radius-.213,.008,.017);
                c+=vec3(.18,.67,.91)*(1.-smoothstep(.04,.115,radius));
            }
            if(mode<1.5)c=c*(1.+c*.105)/(1.+c*.515);
            gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(2.2)),1.);
            #include <colorspace_fragment>
        }`
});
