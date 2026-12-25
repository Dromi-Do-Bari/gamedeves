// A softbox is evaluated along the reflected ray. Moving the camera or
// banking the car moves the white, gold and cyan strips over the clear coat.
const clearCoat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...wetUniforms,studio:{value:false},livery:{value:new T.Vector3(1,.97,.92)},
        power:{value:0},braking:{value:0}},
    vertexShader:`
        attribute float kind;
        varying vec3 p,n,body;
        varying float surface;
        void main(){
            body=position;surface=kind;
            n=mat3(modelMatrix)*normal;
            vec4 world=modelMatrix*vec4(position,1.);
            p=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;
        }`,
    fragmentShader:atmosphere+lightingGLSL+`
        uniform float power,braking,blast;
        uniform vec3 livery,impactOrigin;
        uniform bool studio;
        varying vec3 p,n,body;
        varying float surface;
        float stripe(float x,float width,float blur){
            return 1.-smoothstep(width,width+max(blur,fwidth(x)),abs(x));
        }
        vec3 radiance(vec3 r,float blur){
            vec3 env=environment(r,p)*vec3(.69,.78,.95);
            float noon=studio?1.:sunlightPower();
            vec3 sky=mix(vec3(.067,.097,.22),vec3(.82,.83,.94),noon);
            env=mix(env,sky,smoothstep(.22,.96,r.y)*.86);
            env+=vec3(.13,.21,.38)*smoothstep(.0,.45,r.y);
            // Long overhead lamps, a warm horizon, and moving building reflections.
            float u=r.y+.045*r.z+.015*(studio?p.y:body.y);
            float key=stripe(u-.26,.028,blur+.036)+.44*stripe(u-.32,.008,blur+.008);
            float bank=stripe(r.x+r.y*.32+(studio?p.x:body.x)*.03+.25,.055,blur+.06)*max(0.,r.y);
            float floorGlow=stripe(r.y+.64,.08,.28+blur);
            float trim=stripe(u+.08,.011,.025+blur);
            float blue=smoothstep(-.4,.74,r.z);
            vec3 tungsten=vec3(1.,.51,.153);
            env+=mix(1.38*tungsten,vec3(.07,.61,1.4),blue)*(key+.24*stripe(u-.26,.12,.17));
            env+=vec3(.78,1.13,1.32)*bank;
            env+=vec3(.14,.37,.73)*trim;
            env+=tungsten*floorGlow*(studio?.93:.21);
            env+=vec3(.24,.56,.99)*pow(max(0.,dot(r,normalize(vec3(.51,.68,.58)))),18.);
            vec3 sun=studio?normalize(vec3(-.2,.19,-.98)):solar;
            float h=max(0.,dot(sun,r));
            env+=tungsten*noon*(1.7*pow(h,9.)+5.*pow(h,95.)+6.*pow(h,750.));
            env+=vec3(1.8,.34,.09)*pow(max(0.,dot(r,normalize(vec3(-.78,.52,.06)))),29.);
            return env;
        }
        void main(){
            vec3 v=normalize(cameraPosition-p);
            vec3 N=normalize(n);
            if(dot(N,v)<0.)N=-N;
            float id=floor(surface+.5);
            vec2 tireUV=vec2(body.z-sign(body.z)*2.06,body.y+.206);
            float radius=length(tireUV);
            float angle=atan(tireUV.y,tireUV.x);
            vec2 uv=body.zy*vec2(1.,1.04)+body.x*.77;
            float grit0=grain(uv*1.7)-.5;
            if(id<1.5 && rainfall>.4 && !studio){
                vec2 bead=uv*40.,q=fract(bead)-.5;
                float r=grain((floor(bead)+.5)/256.)*.25;
                N=normalize(N+vec3(q,.06)*(1.-smoothstep(r-.02,r+.02,length(q)))*rainfall);
            }
            vec3 ref=reflect(-v,N);
            float grazing=1.-clamp(dot(N,v),0.,1.);
            float fresnel=grazing*grazing*grazing*grazing;
            vec3 key=studio?normalize(vec3(.67,.54,-.74)):solar;
            float day=studio?1.:sunlightPower()*(detail?lightAt(p+N*.34):1.);
            float facing=max(0.,dot(N,key));
            vec3 env=radiance(ref,id==2.?.14:.005);
            vec3 warm=vec3(1.,.596,.232);
            vec3 light=vec3(.11,.159,.24)+vec3(.27,.31,.405)*max(N.y,0.);
            light+=day*(.11+.89*facing)*vec3(1.,.669,.32);
            float lower=smoothstep(-.76,.52,body.y);
            vec3 c;
            if(id==0.){
                vec3 base=livery*(.92+.094*grit0);
                c=base*light*(.28+.32*lower)+env*(.17+.28*lower+.47*fresnel)*mix(vec3(1.),base,.28);
                c+=warm*.13*fresnel*day;
            }else if(id==1.){
                c=vec3(.017,.032,.066)+env*(.185+.56*fresnel);
                c*=vec3(.67,.89,1.);
            }else if(id==2.){
                float tread=step(.73,radius)*smoothstep(.3,.48,abs(fract(angle*22.+body.x*7.)-.5));
                float letters=stripe(radius-.67,.019,.005)*step(.5,sin(angle*23.))*step(.4,fract(angle*14.));
                c=(.066+.023*grit0+letters*.058)*(light+.23)+env*(.046+.115*fresnel);
                c*=1.-.6*tread;
                c+=.053*stripe(radius-.711,.002,.003);
            }else if(id==3. || id==4. || id==15.){
                vec3 alloy=id==3.?vec3(1.,.58,.193):vec3(.97,.989,1.);
                c=(light*.13+env*(.93+.26*fresnel))*alloy;
                if(!studio && id==3. && radius<.5 && abs(body.x)>1.4)
                    c*=.14+.88*smoothstep(.23,.49,abs(fract((angle+.26*radius)*1.59155)-.5));
            }else if(id==7.)c=vec3(.83,1.1,1.46);
            else if(id==8.)c=vec3(1.52,.022,.03)+braking*vec3(.85,.39,.19);
            else if(id==10.)c=vec3(1.,.277,.026);
            else if(id==13.)c=vec3(.71,.039,.018)*(light+.2)+env*.15;
            else if(id==14.){
                vec2 q=vec2(abs(body.x)-1.345,body.y+.272);
                float r=length(q);
                float blade=.64+.29*sin(atan(q.y,q.x)*16.+clock*31.);
                c=vec3(.13,.78,1.)*(stripe(r-.184,.014,.028)+blade*.37+power*.72);
                c+=vec3(.77,.94,1.)*(1.-smoothstep(.02,.135,r))*(.2+power);
            }else if(id==12.){
                vec2 cell=fract(vec2(angle*3.82,radius*37.))-.5;
                c=(env*.28+light*.33)*(.35+.65*smoothstep(.17,.21,length(cell)));
            }else{
                float pattern=1.;
                if(id==5.)pattern=.9+.1*sin((uv.x+uv.y)*580.)*sin((uv.y-uv.x)*580.);
                if(id==11.)pattern=step(.41,length(fract(body.xy*vec2(25.,34.))-.5));
                c=(light*.048+env*(.062+.17*fresnel))*pattern;
            }
            if(studio){
                float bounce=exp(-abs(body.z+3.45)*1.48)*smoothstep(.76,1.44,abs(body.x));
                c+=vec3(.72,.344,.064)*bounce*(id==0.?.9:.1);
                c+=vec3(.08,.27,.54)*pow(max(0.,dot(ref,normalize(vec3(.48,.25,.68)))),14.)*step(id,1.5);
            }
            if(!studio){
                c+=patrolFlash(p,N)+vec3(1.,.36,.08)*blast/(1.+.14*dot(p-impactOrigin,p-impactOrigin));
            }
            if(id!=7. && id!=8. && id!=14.)c=c*(1.+c*.105)/(1.+c*.515);
            gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(2.2)),1.);
            #include <colorspace_fragment>
        }`
});
