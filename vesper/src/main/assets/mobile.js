// A single geometry pass feeds the edge filter for all four pixel densities.
// Keep the facade atlas, reflected horizon, low fog and sunset lighting.

const blockVertex=climateGLSL+facingBoxGLSL+`
        attribute vec4 spec;
        flat varying vec4 paint;
        flat varying vec3 normal0,size0;
        varying vec3 world;
        varying vec2 face;
        flat varying float sun,pattern;
        void main(){
            paint=vec4(spec.rgb/255.,spec.a);
            vec3 corner=boxPosition(normal0);
            world=center0+corner*span;
            size0=span;
            vec3 local=corner*size0;
            face=vec2(dot(local,vec3(normal0.z,0.,-normal0.x)),local.y);
            sun=max(0.,dot(normal0,solar))*sunlightPower();
            // All curtain glass within a single box belongs to the same block.
            pattern=fract(dot(floor(center0.xz*.01),vec2(.71,.34)));
            gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`;
// Water and the low road decks use the ray traversal shader. Keep its samplers,
// slab tests and temporary registers out of every tower fragment.
const blockFragment=climateGLSL+lightingGLSL+skylineGLSL+reliefGLSL+`
        uniform sampler2D arcade,grit;
        flat varying vec4 paint;
        flat varying vec3 normal0,size0;
        varying vec3 world;
        varying vec2 face;
        flat varying float sun,pattern;
        uniform float clock;
        void main(){
            vec3 view=world-cameraPosition;
            float d=length(view);
            view/=max(.1,d);
            vec3 c=paint.rgb;
            float side=abs(normal0.y),style=paint.a;
            vec3 light=vec3(.53,.225,.064)*sun;
            #ifndef DECK
            if(style>3.5){
                float id=floor(style-3.5);
                vec2 uv=clamp(face/vec2(30.,15.)+.5,.005,.995);
                c=texture2D(neon,(uv+vec2(mod(id,2.),floor(id*.5)))*vec2(.5,.25)).rgb*1.16;
                vec2 inset=min(uv,1.-uv);
                float border=min(inset.x*2.,inset.y);
                c+=vec3(.24,.69,.79)*(1.-smoothstep(.006,.029,border));
            }else if(style>2.5){
                vec2 uv=vec2(fract(face.x/16.7),clamp(face.y/4.56+.5,.01,.99));
                uv.y=(uv.y+mod(floor(face.x/16.7)+2.,4.))*.25;
                c=texture2D(arcade,uv).rgb*.95;
            }else
            #else
            if(style>1.5 || normal0.y>.5){
                bool road=style<1.5;
                vec2 p=world.xz;
                float rough=texture2D(grit,p*.0016).r;
                float wet=road?mix(.09,.86,smoothstep(.15,.83,rough+.48*rainfall)):1.;
                float ripple=texture2D(grit,p*vec2(.012,.049)-clock*vec2(.004,.012)).r-.5;
                float wave=texture2D(grit,p.yx*vec2(.019,.028)+clock*vec2(.013,.016)).r-.5;
                float strength=road?.014+rainfall*.045:.064+.09*rainfall;
                vec3 normal=normalize(vec3(wave*strength,1.,ripple*strength));
                float near=1.-smoothstep(102.,192.,d);
                float micro=road?.38:.095;
                vec3 paving=vec3(.0);
                if(road && !lightweight && near>0.){
                    Finish asphalt=readFinish(vec2(0.,1.),p/7.,wet*.92);
                    normal=normalize(normal+vec3(asphalt.slope.x,0.,asphalt.slope.y)*.87*near);
                    micro=mix(micro,asphalt.rough,near);
                    wet=mix(wet,clamp(wet+(.54-micro)*.48,.06,1.),near);
                    paving=asphalt.base*(1.-wet*.66)*vec3(.29,.38,.54);
                    paving+=directBRDF(normal,-view,solar,asphalt.base,micro,0.)*
                        sunlightPower()*vec3(1.,.51,.18);
                }
                vec3 ray=reflect(view,normal);
                vec3 reflection=environment(ray,world)*vec3(.66,.83,.97);
                reflection=mix(reflection,vec3(.13,.21,.365),storm*.46);
                float glint=max(0.,dot(ray,solar));
                float shine=glint*glint;shine*=shine;shine*=shine;
                float grazing=1.-abs(view.y);
                reflection+=vec3(1.,.48,.142)*sunlightPower()*shine*shine*(.98+.88*ripple);
                if(!lightweight && near>0. && ray.y>0.)
                    reflection=mix(reflection,traceDistrict(world,ray,reflection,micro),near);
                float fresnel=.38+.61*grazing*grazing;
                c=reflection*(.12+wet*fresnel)+vec3(.022,.038,.077)*(.6+rough);
                c=sqrt(c*c+near*paving);
                if(near>.0){
                    vec2 local=abs(mod(p,100.)-50.);
                    float kerb=1.-smoothstep(.0,4.7,abs(max(local.x,local.y)-45.2+ripple));
                    c+=vec3(.08,.51,.73)*kerb*rainfall*(.87+ripple)*near;
                    // Ripples stretch the reflected red and blue edge lights down the avenue.
                    float gap=(max(local.x,local.y)-41.5)+wave*2.7;
                    vec3 spill=mix(vec3(.98,.04,.22),vec3(.02,.53,.88),step(0.,ray.x+ray.z));
                    c+=spill*near*wet*(.36+.44*ripple)/(1.+gap*gap*.21);
                    vec3 lamp=sirenPos-world;
                    vec3 delta=lamp-ray*max(0.,dot(lamp,ray));
                    c+=sirenTint*wet*near*1.25/(1.+.057*dot(delta,delta)+.00031*dot(lamp,lamp));
                }
                if(road){
                    float across=size0.x>size0.z?world.z:world.x;
                    c+=vec3(.42,.28,.09)*step(abs(mod(across+50.,100.)-50.),.12)*step(.45,fract((world.x+world.z)*.18));
                }
            }else
            #endif
            #ifndef DECK
            if(style<.5 && side<.5){
                float id=step(.49,pattern);
                vec2 tc=vec2(face.x/18.+pattern,world.y/18.25);
                vec2 uv=fract(tc);
                uv.y=.081+.91*uv.y;
                float width=abs(normal0.x)>.5?size0.z:size0.x;
                float edge=min(width*.5-abs(face.x),size0.y*.5-abs(face.y));
                vec3 pane=textureGrad(towers,(uv+vec2(id,1.))*.5,dFdx(tc)*.5,dFdy(tc)*.5).rgb;
                float rim=1.-abs(dot(normal0,view));
                vec3 r=reflect(view,normal0);
                vec3 sheen=windowLight(world,r,normal0,rim,d,paint.rgb);
                // Group lit rooms into suites. Vertical ribs and service floors
                // break up the repeating glass grid without more meshes.
                vec2 floorId=floor(tc*vec2(2.,1.));
                float suite=fract(dot(floorId,vec2(.5167,.7183))+pattern*13.4);
                float lamp=smoothstep(.31,.77,max(pane.r,pane.g));
                vec3 bank=mix(vec3(.39,.67,.95),vec3(1.,.345,.47),step(.46,pattern));
                bank=mix(bank,vec3(1.,.67,.24),step(.81,suite));
                vec3 interior=mix(vec3(.69,.86,1.13),vec3(1.32,1.11,.88),lamp);
                float trim=1.-smoothstep(.18,1.6,edge);
                float above=smoothstep(.0,1.,world.y*.008);
                float bevel=1.-smoothstep(.06,.68,abs(face.x-width*.5));
                vec3 glass=mix(vec3(.47,.67,1.),vec3(.83,.39,.79),pattern);
                pane=pane*interior*glass*(.43+.42*pattern+.28*above)+sheen*.72+light*(.48+.65*pane.b);
                float close=1.-smoothstep(80.,290.,d);
                float spine=abs(fract(tc.x*.5)-.5);
                float rib=1.-smoothstep(.008,.04,spine);
                pane*=1.-rib*close*.76;
                pane+=bank*(.28+suite)*lamp;
                float tower=1.-smoothstep(.25,1.08,width*.5-abs(face.x));
                float strip=1.-smoothstep(.02,.064,abs(fract(tc.y*.5+pattern)-.5));
                pane+=bank*close*(.63*tower+.41*strip*step(.49,pattern)+.15*rib*suite);
                pane+=vec3(.04,.37,.45)*(.2+lamp)*step(.76,suite)*close;
                pane+=paint.rgb*trim*.24+vec3(1.,.48,.13)*lamp*(.13+.39*(1.-daylight));
                pane+=vec3(.98,.56,.28)*bevel*sun;
                float neon=1.-smoothstep(0.,5.,size0.y*.5-face.y);
                pane+=neon*neon*paint.rgb*(.18+.28*rainfall);
                c=mix(paint.rgb*.15,pane,smoothstep(.04,.94,edge));
            }else
            #endif
            if(style>.5 && max(max(c.x,c.y),c.z)>.65){
                c=c*1.1+.125;
            }else{
                vec2 uv=side>.5?world.xz:face;
                if(!lightweight && d<154.){
                    bool roof=side>.5;
                    bool plate=roof && world.y>18.;
                    vec2 tile=roof?(plate?vec2(1.,0.):vec2(0.)):vec2(1.,1.);
                    float metal=plate?.84:roof?.0:.26;
                    float wet=rainfall*(roof?.85:.31);
                    Finish mat=readFinish(tile,uv/(plate?4.8:roof?8.:6.),wet);
                    vec3 tangent=roof?vec3(1.,0.,0.):vec3(normal0.z,0.,-normal0.x);
                    vec3 bitangent=roof?vec3(0.,0.,1.):vec3(0.,1.,0.);
                    vec3 n=normalize(normal0+.76*(mat.slope.x*tangent+mat.slope.y*bitangent));
                    vec3 base=mat.base*vec3(.41,.78,1.15)+c*c*.18;
                    if(!roof){
                        // Preserve the mechanical panels under the weathered cladding.
                        vec3 panels=texture2D(towers,fract(uv*.12)*.5).rgb;
                        base=base*.45+panels*panels*vec3(.39,.55,.84);
                    }
                    vec3 brdf=directBRDF(n,-view,solar,base,mat.rough,metal);
                    vec3 lin=base*(vec3(.12,.17,.28)+.11*daylight)+brdf*vec3(1.48,.76,.32)*sunlightPower();
                    vec3 r=reflect(view,n);
                    float rim=pow(1.-clamp(dot(n,-view),0.,1.),4.);
                    vec3 env=environment(r,world);
                    if(roof && wet>.32 && d<89. && r.y>0.)
                        env=mix(env,traceDistrict(world,r,env,mat.rough),1.-smoothstep(55.,89.,d));
                    lin+=env*env*(.042+metal*.18+.56*rim+wet*.27)*(1.-.84*mat.rough);
                    vec3 coat=sqrt(lin)+patrolFlash(world,n)*.72;
                    if(d>105.){
                        vec3 farPanel=texture2D(towers,fract(uv*.12)*.5).rgb;
                        coat=mix(coat,farPanel*vec3(.31,.38,.48)+c*.16+light*.64,smoothstep(105.,154.,d));
                    }
                    c=coat;
                }else{
                    vec3 panel=texture2D(towers,fract(uv*.12)*.5).rgb;
                    c=panel*vec3(.31,.38,.48)+c*.16+light*.64;
                }
            }
            float fog=extinction(d,world.y);
            // Slow wind in world space keeps banks from sliding with the view.
            if(!lightweight && rainfall>.24 && d>38.){
                vec2 q=mix(world.xz,cameraPosition.xz,.39)-clock*vec2(1.7,.64);
                float bank=textureLod(grit,q*.000081,0.).r-.48;
                fog+=fog*(1.-fog)*rainfall*smoothstep(38.,102.,d)*bank*1.38;
            }
            vec3 flash=sirenPos-cameraPosition;
            vec3 delta=flash-view*clamp(dot(view,flash),0.,d);
            c+=sirenTint*rainfall*min(d*.04,1.)*.21/(1.+.028*dot(delta,delta)+.0003*dot(flash,flash));
            vec3 haze=mistColor(view)+vec3(-.052,.161,.16)*(1.-smoothstep(5.,83.,world.y));
            c=mix(c,haze,fog);
            c*=vec3(1.02,1.,1.025);
            gl_FragColor=vec4(c*c,1.);
        }`;
const streetShader=new T.ShaderMaterial({
    uniforms:wetUniforms,vertexShader:blockVertex,fragmentShader:blockFragment
});
const roadShader=new T.ShaderMaterial({
    uniforms:wetUniforms,vertexShader:blockVertex,fragmentShader:blockFragment,defines:{DECK:1}
});
const skyShader=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:wetUniforms,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:climateGLSL+`
        uniform float clock;
        uniform sampler2D grit;
        varying vec3 v;
        void main(){
            vec3 n=normalize(v);
            float lat=asin(n.y)*.31831;
            vec2 uv=vec2(atan(n.x,-n.z)*.159155+.56358,clamp((lat*.414+max(0.,lat-.095)*.88+.08594)*1.7067,.02,.997));
            vec3 cloud=texture2D(sunset,uv).rgb;
            float d=distance(solar,n);
            vec3 c=mix(vec3(.034,.009,.094)+cloud*vec3(.32,.058,.33),cloud*cloud*vec3(1.04,.84,1.07)+vec3(.017,.068,.173),daylight);
            c+=vec3(.91,.42,.085)*sunlightPower()*exp(-d*3.1)*.34;
            if(storm>0.){
                vec2 wind=n.xz/(.35+max(n.y,0.))*.016-vec2(.0001,.00004)*clock;
                float cover=texture2D(grit,wind).r*.68+texture2D(grit,wind*2.7).r*.32;
                c=mix(c,vec3(.111,.16,.276)*(.34+.68*cover+.87*cloud.b),storm);
            }
            c+=sunlightPower()*vec3(1.,.58,.22)*(.67*exp(-d*6.)+1.6*(1.-smoothstep(.013,.015,d)));
            float horizon=1.-smoothstep(.05,.46,abs(n.y));
            c+=vec3(.34,.048,.155)*horizon*horizon*(1.-daylight);
            c=mix(mistColor(n),c,smoothstep(-.075,.24,n.y));
            // A banded disc behind the skyline, anchored to the sky.
            float bars=smoothstep(.15,.24,fract((n.y-solar.y)*64.+.5));
            float disk=(1.-smoothstep(.078,.081,d))*sunlightPower();
            c=mix(c,mix(vec3(1.,.23,.27),vec3(1.,1.,.63),smoothstep(-.075,.04,n.y-solar.y)),
                disk*mix(bars,1.,smoothstep(-.015,.01,n.y-solar.y)));
            gl_FragColor=vec4(c*c,1.);
        }`
});
const towers=boxBatch(streetShader,20000);
// Six deck pieces per block at most, plus the single plane below the city.
const decks=boxBatch(roadShader,225*6+1);
const sky=new T.Mesh(new T.SphereGeometry(1300,20,12),skyShader);
sky.renderOrder=10;scene.add(towers,decks,sky);
