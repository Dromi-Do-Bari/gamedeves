// A single geometry pass feeds the edge filter for all four pixel densities.
// Keep the facade atlas, reflected horizon, low fog and sunset lighting.

const streetShader=new T.ShaderMaterial({
    uniforms:wetUniforms,
    vertexShader:climateGLSL+facingBoxGLSL+`
        attribute vec4 spec;
        flat varying vec4 paint;
        flat varying vec3 normal0,size0;
        varying vec3 world;
        varying vec2 face;
        flat varying float sun,pattern;
        void main(){
            paint=spec;
            vec3 corner=boxPosition(normal0);
            world=(instanceMatrix*vec4(corner,1.)).xyz;
            size0=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
            vec3 local=corner*size0;
            face=vec2(dot(local,vec3(normal0.z,0.,-normal0.x)),local.y);
            sun=max(0.,dot(normal0,solar))*sunlightPower();
            // All curtain glass within a single box belongs to the same block.
            pattern=fract(dot(floor(instanceMatrix[3].xz*.01),vec2(.71,.34)));
            gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
    fragmentShader:climateGLSL+skylineGLSL+`
        uniform sampler2D towers,arcade,neon,grit;
        flat varying vec4 paint;
        flat varying vec3 normal0,size0;
        varying vec3 world;
        varying vec2 face;
        flat varying float sun,pattern;
        void main(){
            vec3 view=world-cameraPosition;
            float d=length(view);
            view/=max(.1,d);
            vec3 c=paint.rgb;
            float side=abs(normal0.y),style=paint.a;
            vec3 light=vec3(.53,.225,.064)*sun;
            if(style>3.5){
                float id=floor(style-3.5);
                vec2 uv=clamp(face/vec2(30.,15.)+.5,.005,.995);
                c=texture2D(neon,(uv+vec2(mod(id,2.),floor(id*.5)))*.5).rgb*1.14;
            }else if(style>2.5){
                vec2 uv=vec2(fract(face.x/16.7),clamp(face.y/4.56+.5,.01,.99));
                uv.y=(uv.y+mod(floor(face.x/16.7)+2.,4.))*.25;
                c=texture2D(arcade,uv).rgb*.95;
            }else if(style>1.5 || (world.y<5.1 && normal0.y>.5)){
                vec2 q=world.xz*.002;
                float ripple=texture2D(grit,world.xz*vec2(.014,.081)).r-.5;
                vec3 reflection=texture2D(river,vec2(q.x+q.y,.5-.28*view.y+.043*ripple)).rgb;
                vec3 ray=reflect(view,vec3(0.,1.,0.));
                float glint=max(0.,dot(ray,solar));
                float shine=glint*glint;shine*=shine;shine*=shine;
                float grazing=1.-abs(view.y);
                reflection+=vec3(1.,.51,.162)*sunlightPower()*shine*shine*(.82+.83*ripple);
                c=reflection*(.18+.37*rainfall+.38*grazing*grazing)+vec3(.017,.041,.09);
                if(!lightweight && d<152.){
                    vec2 local=abs(mod(world.xz,100.)-50.);
                    float kerb=1.-smoothstep(.0,4.7,abs(max(local.x,local.y)-45.2+ripple));
                    c+=vec3(.12,.34,.49)*kerb*rainfall*(.62+ripple);
                }
                if(style<1.5){
                    float across=size0.x>size0.z?world.z:world.x;
                    c+=vec3(.42,.28,.09)*step(abs(mod(across+50.,100.)-50.),.12)*step(.45,fract((world.x+world.z)*.18));
                }
            }else if(style<.5 && side<.5){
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
                float lamp=smoothstep(.41,.8,max(pane.r,pane.g));
                vec3 interior=mix(vec3(.69,.86,1.13),vec3(1.32,1.11,.88),lamp);
                float trim=1.-smoothstep(.18,1.6,edge);
                float above=smoothstep(.0,1.,world.y*.008);
                float bevel=1.-smoothstep(.06,.68,abs(face.x-width*.5));
                pane=pane*interior*(.61+.38*pattern+.22*above)+sheen+light*(.48+.65*pane.b);
                pane+=paint.rgb*trim*.24+vec3(1.,.48,.13)*lamp*(.13+.39*(1.-daylight));
                pane+=vec3(.98,.56,.28)*bevel*sun;
                float neon=1.-smoothstep(0.,5.,size0.y*.5-face.y);
                pane+=neon*neon*paint.rgb*(.18+.28*rainfall);
                c=mix(paint.rgb*.15,pane,smoothstep(.04,.94,edge));
            }else if(style>.5 && max(max(c.x,c.y),c.z)>.65){
                c=c*1.1+.125;
            }else{
                vec2 uv=side>.5?world.xz:face;
                vec3 panel=texture2D(towers,fract(uv*.12)*.5).rgb;
                c=panel*vec3(.31,.38,.48)+c*.16+light*.64;
            }
            float fog=extinction(d,.46*world.y+.54*cameraPosition.y);
            vec3 haze=mistColor(view)+vec3(.003,.051,.081)*(1.-smoothstep(5.,83.,world.y));
            c=mix(c,haze,fog);
            c*=vec3(1.02,1.,1.025);
            gl_FragColor=vec4(c*c,1.);
        }`
});
const skyShader=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:wetUniforms,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:climateGLSL+`
        varying vec3 v;
        void main(){
            vec3 n=normalize(v);
            float lat=asin(n.y)*.31831;
            vec2 uv=vec2(atan(n.x,-n.z)*.159155+.56358,clamp((lat*.414+max(0.,lat-.095)*.88+.08594)*1.7067,.02,.997));
            vec3 cloud=texture2D(sunset,uv).rgb;
            float d=distance(solar,n);
            vec3 c=mix(vec3(.018,.034,.103)+cloud.b*.105,cloud*cloud*vec3(1.04,.84,1.07)+vec3(.017,.068,.173),daylight);
            c+=vec3(.91,.42,.085)*sunlightPower()*exp(-d*3.1)*.34;
            c=mix(c,vec3(.1,.17,.26)*(.55+.84*cloud.b),storm);
            c+=sunlightPower()*vec3(1.,.58,.22)*(.67*exp(-d*6.)+1.6*(1.-smoothstep(.013,.015,d)));
            c=mix(mistColor(n),c,smoothstep(-.075,.13,n.y));
            // A banded disc behind the skyline, anchored to the sky.
            float bars=smoothstep(.15,.24,fract((n.y-solar.y)*64.+.5));
            float disk=(1.-smoothstep(.078,.081,d))*sunlightPower();
            c=mix(c,mix(vec3(1.,.23,.27),vec3(1.,1.,.63),smoothstep(-.075,.04,n.y-solar.y)),
                disk*mix(bars,1.,smoothstep(-.015,.01,n.y-solar.y)));
            gl_FragColor=vec4(c*c,1.);
        }`
});
const towers=new T.InstancedMesh(geo,streetShader,20000);
towers.frustumCulled=false;
const sky=new T.Mesh(new T.SphereGeometry(1300,20,12),skyShader);
sky.renderOrder=10;scene.add(towers,sky);
