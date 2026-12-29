#version 330
in vec3 p,n,c,local;
in vec2 st;
flat in int kind;
out vec4 frag;
uniform vec3 eye;
uniform sampler2D plate,banner,grain;
uniform int vehicle;
uniform float phase;
#include
void main(){
    vec3 N=normalize(n),V=normalize(eye-p);
    float d=distance(eye,p),rim=max(0.,1.-abs(dot(N,V)));
    vec3 r=reflect(-V,N);
    vec3 outc=c*.067;
    if(kind==1 || kind==2) {
        vec2 q=vec2(local.x+.44*local.y,local.z+.74*local.y);
        vec3 s=texture(grain,q*.65).rgb;
        float drops=smoothstep(.86,.95,s.b);
        r=normalize(r+vec3(s.rg-.5,0.)*(.018+drops*.19));
        vec3 env=sky(r);
        float glaze=.24+pow(rim,3.)*.84;
        vec3 rose=vec3(1.,.026,.092),cyan=vec3(.039,.62,1.);
        float flash=.5+.5*sin(time*18.);
        float sweep=fract((r.z*12.+p.z+1.3*r.y)*.035)-.5;
        float strip=abs(fract(r.x*1.72+r.y*.7+.81*sweep)-.5);
        float z=smoothstep(-.15,.17,r.y);
        vec3 sign=mix(rose,cyan,smoothstep(-.6,.6,r.x));
        env+=sign*(.39*(1.-smoothstep(.0,.17,strip))+1.4*(1.-smoothstep(.01,.031,strip)))*(.12+.94*z);
        env+=vec3(.61,.44,.67)*pow(max(0.,r.y),2.);
        env+=vec3(1.,.78,.52)*(1.-smoothstep(.0,.044,abs(sweep)))*z;
        env+=sign*(.19+flash*.2)*(.6-.52*N.y);
        float l=clamp(dot(N,normalize(vec3(-.6,.94,.33))),0.,1.);
        float hood=smoothstep(.35,.8,N.y);
        float highlight=pow(max(0.,dot(r,normalize(vec3(-.72,.42,-.57)))),45.);
        float key=.44+.28*sin(.12*p.z+.3*p.x)+.33*highlight;
        vec3 chrome=env*glaze*(.4+1.17*l+.22*z);
        outc=c*(.164+.56*l+.14*N.y+env*.43)*(.67+.53*key)+
           chrome*(.32+.25*key)+vec3(1.,.51,.16)*highlight*.57;
        if(vehicle==0)outc*=vec3(1.13,.58,.67);
        if(vehicle==2)outc*=vec3(.692,.838,.924);
        // Sodium lamps glint on the clear coat as we pass them.
        outc+=vec3(1.,.46,.17)*(.32+.14*key)*smoothstep(.42,.5,sweep)*hood;
        float redShift=vehicle==2?.27:.84;
        outc+=redShift*.31*vec3(.78,.022,.043)*exp(-abs(r.x+.47)*16.)*step(.24,N.y);
        if(kind==2)outc=c+env*(.042+.28*pow(rim,2.));
        outc*=.972+.056*s.r;
        outc+=drops*(.1+.63*glaze)*sign;
        float brake=max(.0,local.z-1.84);
        outc+=rose*max(0.,1.-abs(local.y-.158)*6.)*.28*brake;
        outc+=cyan*max(.0,1.-abs(local.y+.17)*4.)*brake;
        outc*=.57+.43*smoothstep(-.31,.16,local.y);
    }else if(kind==3)outc=c*c*3.1+c*.85;
    else if(kind==4)outc=vehicle==1?vec3(.004,.038,.128):texture(plate,st).rgb*vec3(1.37,1.,.65);
    else if(kind==9)outc=texture(banner,st).rgb*2.;
    else if(kind==6||kind==7)outc=c*(.45+5.*step(0.,sin(phase)*(kind==6?1.:-1.)));
    else if(kind==5||kind==10){
        vec2 q=p.xz*vec2(.102,.94)+time*.05;
        vec2 f=texture(grain,q*.057).rg*.4+texture(grain,q*.31).gb*.3+texture(grain,q).rg*.3-.5;
        vec3 ref=sky(normalize(r+vec3(f.x,.06+f.y,0.)*(kind==5?.47:.19)));
        outc=ref*(kind==5?.64:.43)+vec3(.008,.003,.022);
        if(kind==10){
            float g=length(p.xz);
            float contact=exp(-dot(p.xz*p.xz,vec2(.61,.18)));
            vec2 tile=abs(fract(p.xz*.5+.5)-.5);
            outc*=1.-.7*smoothstep(.488,.5,max(tile.x,tile.y));
            outc+=vec3(.44,.248,.01)*(1.-smoothstep(.032,.058,abs(g-3.85)));
            for(int i=-1;i<2;i+=2){
                vec2 dv=p.xz-vec2(.62*float(i),2.52);
                dv.x+=f.x*.14;
                outc+=vec3(.012,.69,1.26)*exp(-abs(dv.x)*6.-abs(dv.y-.53)*1.3);
                outc+=vec3(1.,.04,.078)*exp(-abs(dv.x)*2.-abs(dv.y)*2.)*.44;
                outc+=vec3(.036,.4,.7)*exp(-abs(p.x-float(i)*1.1)*5.-p.z*p.z*.45);
            }
            outc*=1.-.95*contact;
        }
    }else if(kind==8){
        vec2 uv=vec2(p.x+p.z,p.y)*vec2(1.43,.97);
        float f=hash(floor(uv));
        vec2 a=fract(uv);
        outc+=vec3(.018,.014,.035);
        outc+=step(.62,f)*f*step(.24,a.x)*step(.48,a.y)*mix(vec3(.128,.45,.72),vec3(.82,.43,.21),step(.88,f));
    }else{
        outc+=vec3(.014,.007,.022)+max(0.,N.y)*c*.17;
    }
    outc=mix(outc,vec3(.067,.041,.134),1.-exp(-.009*max(0.,d-8.)));
    frag=vec4(outc,1.);
}
