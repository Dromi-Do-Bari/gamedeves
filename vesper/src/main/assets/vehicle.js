// The fuselage, air intakes, thrusters and lights share a single draw call.
// +Z points toward the tail, the craft flies along -Z.
function buildCar(body=1,distant=false,mid=false){
    const coords=[],colors=[],types=[];
    const paint=0x9caabd, dark=0x101827, frame=0x3e495a, glass=0x051322;
    const red=0xff132c, ice=0x43f5ff, amber=0xff7935;
    function tri(a,b,c,tint,kind){
        for(const v of [a,b,c]){
            coords.push(...v);
            colors.push((tint>>16)/255,(tint>>8&255)/255,(tint&255)/255);
            types.push(kind);
        }
    }
    function quad(a,b,c,d,tint,kind=0){
        tri(a,b,c,tint,kind);tri(a,c,d,tint,kind);
    }
    // Rounded corners on each hand-authored cross section produce a tapered shell.
    function loft(x,sections,tint,kind=0){
        let first,prev;
        for(const [z,w,b,t,cut] of sections){
            const r=Math.min(cut,w*.8,(t-b)*.47);
            const loop=[[-w+r,b],[w-r,b],[w,b+r],[w,t-r],[w-r,t],[-w+r,t],[-w,t-r],[-w,b+r]]
                .map(([u,v])=>[x+u,v,z]);
            if(!first)first=loop;
            else for(let j=0;j<8;j++){
                const k=(j+1)%8;
                quad(prev[j],prev[k],loop[k],loop[j],tint,kind);
            }
            prev=loop;
        }
        for(let i=1;i<7;i++){
            tri(first[0],first[i+1],first[i],tint,kind);
            tri(prev[0],prev[i],prev[i+1],tint,kind);
        }
    }
    function bar(x,y,z,w,h,d,tint,kind=0){
        // The chamfer on a grille bar projects to less than one pixel at
        // patrol distance. Keep all strips and lights, using square corners.
        if(mid){
            const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,u=z-d/2,v=z+d/2;
            const front=[[a,l,u],[b,l,u],[b,t,u],[a,t,u]];
            const back=[[a,l,v],[b,l,v],[b,t,v],[a,t,v]];
            quad(...back,tint,kind);quad(...front.slice().reverse(),tint,kind);
            for(let i=0;i<4;i++){
                const j=(i+1)%4;
                quad(front[i],front[j],back[j],back[i],tint,kind);
            }
            return;
        }
        loft(x,[-1,1].map(s=>[z+s*d/2,w/2,y-h/2,y+h/2,.035]),tint,kind);
    }
    loft(0,[[-3.55,.93,-.33,.03,.13],[-2.2,1.52,-.53,.39,.2],[.55,1.6,-.61,.38,.28],[2.65,1.5,-.51,.32,.15],[3.1,1.23,-.33,.23,.12]],dark);
    loft(0,[[-3.45,1.05,-.13,.14,.07],[-2.1,1.47,-.05,.47,.12],[.5,1.52,.06,.43,.14],[2.85,1.35,.04,.48,.12]],paint);
    loft(0,[[-2.25,1.17,.38,.46,.04],[-.83,1.01,.36,1.08,.18],[.64,1.05,.4,1.05,.15],[2.21,1.18,.4,.48,.04]],glass,1);
    loft(0,[[-.9,.87,1.01,1.08,.03],[-.48,.9,1.04,1.14,.04],[.61,.91,1,1.11,.04],[.83,.9,.95,1.04,.04]],paint);
    for(const s of [-1,1]){
        // Beyond reading distance retain the hull profile, canopy and lights.
        if(distant){
            loft(s*1.52,[[-3.08,.16,-.19,.12,.08],[-1.85,.30,-.34,.4,.14],
                [1.71,body===2?.62:.44,-.48,.54,.18],[3.1,.38,-.37,.48,.12]],paint);
            bar(s*.72,.053,-3.58,.78,.14,.08,0xc0faff,2);
            bar(s*.93,.24,3.15,.84,.13,.08,red,3);
            bar(s*1.54,-.15,3.18,.55,.49,.21,ice,4);
            continue;
        }
        // Recessed headlamps, front splitter and radiator fins.
        bar(s*.73,.015,-3.49,.72,.19,.15,dark);
        bar(s*.72,.053,-3.58,.66,.053,.04,0xc0faff,2);
        bar(s*.94,-.039,-3.573,.22,.034,.04,ice,2);
        bar(s*.83,-.31,-3.51,.91,.052,.25,frame);
        // Finned side intakes, DRL clusters and ceramic canards.
        loft(s*1.46,[[-3.29,.19,-.22,.13,.07],[-2.85,.30,-.24,.19,.09],[-2.07,.31,-.27,.33,.11]],dark);
        bar(s*1.46,.052,-3.302,.35,.049,.043,ice,2);
        bar(s*1.64,-.02,-3.28,.034,.185,.049,amber,2);
        for(let i=0;i<3;i++)bar(s*1.46,-.045-i*.06,-3.302,.32,.022,.035,frame);
        loft(s*1.18,[[-3.63,.37,-.34,-.29,.02],[-3.12,.54,-.38,-.29,.03],[-2.42,.51,-.47,-.37,.03]],dark);
        loft(s*.72,[[-3.34,.105,.15,.19,.016],[-2.6,.19,.343,.397,.022],[-2.25,.17,.43,.475,.018]],dark);
        for(let i=0;i<4;i++)bar(s*.72,.31+i*.041,-2.87+i*.156,.22+i*.021,.038,.057,frame);
        bar(s*.194,.073,-3.58,.22,.036,.035,ice,2);
        for(let i=0;i<6;i++)bar(s*(.055+i*.051),-.052,-3.56,.022,.23,.05,frame);
        loft(s*.85,[[-2.25,.04,.4,.46,.02],[-.83,.045,1.02,1.09,.025]],frame);
        // Flared side pods, heat shields and segmented wing lights.
        loft(s*1.52,[[-3.1,.16,-.16,.11,.08],[-1.85,.32,-.37,.43,.15],[.3,.24,-.39,.38,.08],[1.68,.46,-.52,.59,.19],[2.94,.39,-.32,.53,.15]],paint);
        loft(s*1.56,[[.8,.22,-.54,-.22,.1],[2.03,.47,-.6,.02,.12],[3.15,.42,-.45,.23,.13]],dark);
        loft(s*1.57,[[1.25,.25,.5,.61,.03],[2.1,.3,.49,.68,.06],[3.06,.22,.46,.72,.05]],frame);
        for(let j=0;j<5;j++)bar(s*1.58,.65+j*.012,2.1+j*.16,.39,.04,.085,dark);
        for(let i=0;i<5;i++){
            bar(s*(.55+i*.21),.34,3.187,.026,.13,.025,frame);
            bar(s*(.46+i*.18),-.287,3.104,.036,.204,.128,0x263344);
        }
        // Heat shields, reinforced canopy edge, rear struts and flared intakes.
        loft(s*1.02,[[.54,.037,.89,1.05,.026],[.9,.05,.83,.975,.027],[2.25,.098,.403,.547,.045]],frame);
        loft(s*1.53,[[1.24,.15,.41,.58,.035],[2.08,.27,.54,.67,.037],[2.91,.261,.47,.564,.041]],dark);
        bar(s*1.15,.62,2.77,.09,.31,.16,frame);
        bar(s*1.85,.30,2.96,.21,.046,.16,0xff6532,2);
        bar(s*1.92,-.06,2.15,.08,.08,1.65,ice,2);
        bar(s*1.51,.52,-1.7,.48,.055,.12,ice,2);
        bar(s*.92,.28,2.99,1.52,.35,.3,dark);
        bar(s*.98,.33,3.151,1.33,.065,.04,red,3);
        bar(s*1.18,.21,3.151,.92,.035,.04,red,3);
        for(let j=0;j<3;j++)bar(s*(1.71+j*.075),.32,3.04,.04,.18,.09,amber,2);
        bar(s*1.48,.42,2.53,.17,.46,.23,dark);
        bar(s*1.7,.86,2.76,.075,.34,.83,dark);
        bar(s*1.7,.86,3.186,.064,.24,.035,red,3);
        bar(s*1.89,.33,-.57,.42,.13,.25,dark);
        // Flush access panels, side repeaters and sill vents.
        bar(s*1.755,.13,-.45,.045,.045,2.1,dark);
        bar(s*1.775,.21,.08,.056,.06,.36,frame);
        bar(s*1.82,-.18,.18,.068,.04,1.53,ice,2);
        for(let i=0;i<5;i++)bar(s*1.94,.08,1.55+i*.139,.06,.44,.066,dark);
        bar(s*1.95,.36,-.43,.22,.06,.025,glass,1);
        // Concentric ceramic exhaust nozzles.
        function band(z,r){
            return Array.from({length:20},(_,i)=>[s*1.54+Math.cos(i*Math.PI/10)*r,-.15+Math.sin(i*Math.PI/10)*r,z]);
        }
        const disks=[[3,.36],[3.24,.34],[3.29,.29],[3.27,.23],[3.21,.2],[3.16,0]].map(v=>band(...v));
        for(let k=0;k<5;k++)for(let i=0;i<20;i++){
            const a=disks[k],b=disks[k+1],j=(i+1)%20;
            quad(a[i],a[j],b[j],b[i],[frame,0x8094ac,dark,ice,0x4bddff][k],k>=3?4:0);
        }
    }
    bar(0,.77,2.74,3.4,.085,.38,dark);
    bar(0,.795,2.936,.72,.035,.042,red,3);
    bar(0,.793,2.93,3.32,.03,.035,paint);
    bar(0,.31,3.167,.75,.048,.03,red,3);
    if(!distant)details();
    function details(){
        bar(0,.055,3.137,.74,.27,.12,0x0d1523);
        bar(0,.057,3.202,.52,.155,.016,0xffbc49);
        for(let i=-3;i<=3;i++)bar(i*.058,.049,3.219,.028,.09,.015,dark);
        for(let i=-5;i<=5;i++)bar(i*.19,-.36,3.038,.052,.23,.31,frame);
        for(let i=0;i<5;i++)bar(0,.58+i*.09,2-i*.245,2.2,.042,.082,dark);
        bar(0,.995,1,.75,.048,.046,red,3);
        bar(0,-.52,1,2.74,.06,3.47,ice,4);
        if(body===0){
            // Tall swept stabilisers and a cantilevered split wing.
            for(const s of [-1,1]){
                loft(s*1.73,[[1.27,.05,.54,.63,.03],[2.98,.09,.66,1.33,.06],[3.32,.05,.98,1.35,.03]],paint);
                bar(s*1.73,1.18,3.33,.088,.29,.03,ice,2);
                bar(s*1.34,.97,2.9,1.36,.083,.46,dark);
                bar(s*1.34,.97,3.14,1.32,.04,.03,ice,2);
            }
        }else if(body===2){
            // Outboard impact rails, layered hood and external heat sinks.
            for(const s of [-1,1]){
                loft(s*1.89,[[-3.23,.14,-.38,.22,.07],[-1.95,.28,-.48,.5,.13],[.93,.29,-.51,.49,.09],[2.4,.32,-.49,.73,.11],[3.18,.24,-.26,.59,.1]],paint);
                bar(s*2.15,-.02,.08,.23,.33,5.78,dark);
                bar(s*2.274,.064,.08,.02,.055,5.61,frame);
                bar(s*2.282,-.065,.6,.025,.034,1.03,amber,2);
                for(let i=0;i<5;i++)bar(s*2.21,.36,1.2+i*.24,.046,.33,.13,dark);
                for(const z of [-2.46,2.32])bar(s*2.28,-.076,z,.04,.05,.35,ice,2);
                bar(s*1.91,.56,3.21,.41,.068,.04,red,3);
                bar(s*1.94,.34,3.21,.24,.072,.04,amber,2);
                for(let i=0;i<5;i++)bar(s*1.9,.75,2+i*.19,.45,.095,.085,frame);
                bar(s*.72,.9,1.36,.22,.11,1.48,dark);
                bar(s*.82,-.22,-3.6,1.53,.22,.26,frame);
            }
            for(let i=0;i<4;i++)bar(0,.69+i*.09,2.12-i*.234,2.21,.072,.13,frame);
        }
    }
    const geometry=new T.BufferGeometry();
    for(const [name,array,size] of [['position',coords,3],['base',colors,3],['kind',types,1]])
        geometry.setAttribute(name,new T.Float32BufferAttribute(array,size));
    geometry.computeVertexNormals();
    // Two triangles of a panel often share a diagonal. Reuse its transformed
    // endpoints only if both flat normals match. Keep the crease on twisted
    // quads and the original vertex data for all three studio hulls.
    const index=new Uint16Array(coords.length/3);
    const normals=geometry.attributes.normal.array;
    for(let i=0;i<index.length;i++){
        index[i]=i;
        const k=i*3;
        for(let j=i-1;j>=0 && j>=i-6;j--){
            const v=j*3;
            if(coords[k]===coords[v] && coords[k+1]===coords[v+1] && coords[k+2]===coords[v+2]
                && normals[k]===normals[v] && normals[k+1]===normals[v+1] && normals[k+2]===normals[v+2]
                && types[i]===types[j] && colors[k]===colors[v] && colors[k+1]===colors[v+1] && colors[k+2]===colors[v+2]){
                index[i]=index[j];break;
            }
        }
    }
    geometry.setIndex(new T.BufferAttribute(index,1));
    const material=new T.ShaderMaterial({
        side:T.FrontSide,
        uniforms:{...wetUniforms,livery:{value:new T.Vector3(1.05,1.08,1.12)},braking:{value:0},power:{value:0}},
        vertexShader:`
        attribute vec3 base;attribute float kind;
        varying vec3 color0,p,n,body;varying float mode;
        void main(){
            p=(modelMatrix*vec4(position,1.)).xyz;
            body=position;
            vec3 local=normal;
            #ifdef PILOT
            // A shallow crown bends highlights over the panels in hull space.
            if(kind<1.5)local+=position*vec3(.082,.061,.034);
            #endif
            n=mat3(modelMatrix)*local;
            color0=base;mode=kind;
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
        defines:{PILOT:1},
        fragmentShader:climateGLSL+lightingGLSL+skylineGLSL+reliefGLSL+`
        uniform float braking,power;uniform vec3 livery,impactOrigin;
        uniform float blast,clearSun,clock;
        varying vec3 color0,p,n,body;varying float mode;
        void main(){
            vec3 c;
            if(mode>1.5){
                c=color0*(mode<2.5?1.2:mode<3.5?.92+.72*braking:.84+.66*power);
            }else{
                vec3 view=normalize(p-cameraPosition);
                vec3 normal=normalize(n);
                if(dot(normal,view)>0.)normal=-normal;
                // Hard bands of key light, cyan bounce and a two-tone reflected sky.
                vec3 r=reflect(view,normal);
                float edge=1.-abs(dot(view,normal));
                float facing=dot(normal,solar);
                float sun=sunlightPower()*clearSun;
                float key=.32+.27*step(.12,normal.y)+.16*step(.75,normal.y);
                vec3 paint=color0;
                if(mode<.5 && color0.r>.49 && color0.b>.58)paint*=livery;
                c=paint*(vec3(.69,.78,1.)*key+vec3(1.,.54,.21)*sun*step(.22,facing)*.64);
                vec3 env=mix(vec3(.09,.046,.2),vec3(.085,.42,.68),step(.04,r.y));
                env+=vec3(.32,.43,.48)*step(.48,r.y);
                // Keep the ink bands under a moving clear coat.
                vec3 city=environment(r,p);
                float rough=mode>.5?.09:.21;
                if(!lightweight){
                    // Clear coat over metal. Keep the pattern attached to the hull.
                    Finish sheet=readFinish(vec2(1.,0.),body.xz*.4+body.y*.19,.68);
                    if(mode<.5)rough=clamp(sheet.rough*(1.-rainfall*.37),.125,.34);
                    city=traceDistrict(p,r,city,rough);
                }
                env=mix(env,city,.38+.39*rainfall);
                c+=env*(.19+.23*edge+.09*rainfall);
                #ifdef PILOT
                // Reflected signage runs across the curved panels with the actual flight.
                float band=abs(fract(dot(p.xz+r.xz*12.,vec2(.014,.019))+r.y*.42)-.5);
                vec3 panel=mix(vec3(1.,.095,.27),vec3(.035,.91,1.),step(0.,body.x));
                float spec=1.-smoothstep(.016,.09,band);
                c+=panel*(.59*spec+.19*(1.-smoothstep(.0,.26,band)))*max(.0,normal.y+.18);
                c+=vec3(.8,.95,1.)*spec*spec*.21;
                #endif
                if(mode>.5)c=env*.59+vec3(.22,.38,.51)*step(.31,r.y);
                if(!lightweight){
                    float fresnel=.09+.46*edge*edge;
                    vec3 flash=directBRDF(normal,-view,solar,paint*paint,rough,mode>.5?0.:.58);
                    c=sqrt(c*c+city*city*fresnel*(1.-rough)+min(flash,vec3(1.2))*sun*vec3(.91,.67,.29));
                }
                // Opposite edges catch different banks of neon signs.
                vec3 strip=mix(vec3(1.,.14,.36),vec3(.09,.94,1.),step(0.,r.x));
                c+=strip*(.51*smoothstep(.62,.85,edge)+.34*(1.-smoothstep(.038,.085,abs(r.y-.13))));
                c+=vec3(1.,.84,.39)*smoothstep(.88,.97,dot(r,solar))*sun;
                c*=1.-.55*smoothstep(.85,.96,edge);
                c+=vec3(1.,.36,.08)*blast/(1.+.14*dot(p-impactOrigin,p-impactOrigin));
                c+=patrolFlash(p,normal);
            }
            // Segmented radial heat exchanger, a bright rim and a dark turbine hub.
            if(mode>3.5 && body.z>3.1){
                vec2 radial=vec2(abs(body.x)-1.54,body.y+.15);
                float r0=length(radial);
                float blades=sin(atan(radial.y,radial.x)*16.+clock*26.);
                c=mix(c*vec3(.09,.16,.23),c*(.69+.22*blades),smoothstep(.03,.12,r0));
                c+=vec3(.53,1.,1.)*(1.-smoothstep(.0,.027,abs(r0-.213)));
                c+=vec3(.83,.9,1.)*power*(1.-smoothstep(.04,.16,r0));
            }
            gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
            #include <colorspace_fragment>
        }`
    });
    return new T.Mesh(geometry,material);
}
const craft=buildCar();
craft.scale.setScalar(.81);
scene.add(craft);
const hulls=bodies.map((_,i)=>i===1?craft.geometry:buildCar(i).geometry);
function fitBody(){
    craft.geometry=hulls[career.body];
    craft.material.uniforms.livery.value.fromArray(activeHull().color);
}
// Soft plume cores use a shared radial texture. Exhaust length tracks throttle.
const plumes=[];
for(const side of [-1,1]){
    const exhaust=new T.Mesh(new T.ConeGeometry(.235,1,16,1,true),new T.ShaderMaterial({
        uniforms:craft.material.uniforms,transparent:true,side:T.DoubleSide,
        depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float power,clock; varying vec2 v;
        void main(){
            float flicker=.89+.11*sin(clock*26.-v.y*16.);
            vec3 exhaust=mix(vec3(.53,1.,1.),vec3(.015,.38,1.),smoothstep(.04,.62,v.y));
            gl_FragColor=vec4(exhaust,(.18+.68*power)*(1.-v.y)*flicker);
            #include <colorspace_fragment>
        }`
    }));
    exhaust.material.forceSinglePass=true;
    exhaust.rotation.x=Math.PI*.5;exhaust.position.set(side*1.54,-.15,3.3);
    plumes.push(exhaust);craft.add(exhaust);
}
// Three soft lights in one transparent draw, attached to the rear fascia.
const lampsGeo=new T.BufferGeometry();
const lampOffsets=[],quads=[],lampFaces=[];
for(let i=0;i<3;i++){
    for(let k=0;k<4;k++){
        lampOffsets.push(i===2?0:(2*i-1)*1.54,i===2?.31:-.15,i===2?3.23:3.32);
        quads.push(k&1?1:-1,k&2?1:-1);
    }
    const p=i*4;lampFaces.push(p,p+1,p+2,p+2,p+1,p+3);
}
lampsGeo.setIndex(lampFaces);
lampsGeo.setAttribute('position',new T.Float32BufferAttribute(lampOffsets,3));
lampsGeo.setAttribute('uv',new T.Float32BufferAttribute(quads,2));
const wakeLight=new T.Mesh(lampsGeo,new T.ShaderMaterial({
    uniforms:craft.material.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    varying vec2 offset;varying float stopLight,face;
    void main(){
        offset=uv;stopLight=1.-step(.1,abs(position.x));
        vec4 mv=modelViewMatrix*vec4(position,1.);
        face=smoothstep(.03,.85,dot(normalize(-mv.xyz),normalize(modelViewMatrix[2].xyz)));
        mv.xy+=offset*mix(vec2(1.41,.84),vec2(2.36,.51),stopLight);
        gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    uniform float power,braking;
    varying float stopLight,face;varying vec2 offset;
    void main(){
        float d=dot(offset,offset);
        float beam=exp(-d*5.2)+.71*exp(-offset.y*offset.y*360.-d*2.4);
        beam+=.25*max(0.,1.-d)*max(0.,1.-abs(offset.x+offset.y)*13.);
        vec3 col=mix(vec3(.017,.49,1.)*(.22+.48*power),
            vec3(1.,.008,.038)*(.45+.51*braking),stopLight);
        gl_FragColor=vec4(col,beam*face);
    }`
}));
craft.add(wakeLight);
let chase=true,boom=10.4,viewYaw=0,viewPitch=-.105,followSnap=true;
try{chase=localStorage.vesperView!=='cockpit'}catch(e){}
function setView(value){
    chase=value;followSnap=true;
    $('view').textContent=chase?'Камера · сзади':'Камера · из кабины';
    try{localStorage.vesperView=chase?'chase':'cockpit'}catch(e){}
}
$('view').onclick=()=>setView(!chase);
setView(chase);
const direction=new T.Vector3(),vehiclePose=new T.Vector3();
function followCamera(delta){
    const t=clamp(remainder/tick,0,1),dt=Math.min(.1,delta);
    vehiclePose.lerpVectors(lastPose,pos,t);
    const heading=lastYaw+(yaw-lastYaw)*t;
    const focus=heading+(chase?motion.slip*motion.slide*.61:0);
    viewYaw=followSnap?focus:damp(viewYaw,focus,chase?11:25,dt);
    viewPitch=followSnap?pitch:damp(viewPitch,pitch,14,dt);
    followSnap=false;
    const hit=motion.hit*.025*Math.sin(time*56);
    const power=motion.thrust,v=Math.abs(speed);
    const bob=Math.sin(time*2.7)*.047+.017*Math.sin(time*5);
    craft.position.copy(vehiclePose);craft.position.y+=bob;
    craft.rotation.set(motion.nose, -heading, motion.bank,'YXZ');
    craft.material.uniforms.power.value=power;
    for(const plume of plumes){
        plume.scale.y=.25+power*(2.45+.08*Math.sin(time*35));
        plume.position.z=3.28+plume.scale.y*.5;
    }
    craft.material.uniforms.braking.value=(pedals.has('brake')||keys.KeyS)?1:0;
    camera.rotation.set(viewPitch+hit+motion.nose*.11,-viewYaw,motion.bank*(chase?.09:.26)+hit,'YXZ');
    camera.position.copy(vehiclePose);
    craft.visible=false;
    if(chase){
        // Retract on obstruction immediately. Ease back out once the path is clear.
        direction.set(0,.168,1).normalize().applyEuler(camera.rotation);
        let target=10.4+v*.022+motion.slide*2.25;
        const p=vehiclePose;
        for(let d=.6;d<=target;d+=.6){
            if(!safe(p.x+direction.x*d,p.y+direction.y*d,p.z+direction.z*d)){target=d-.55;break}
        }
        boom=Math.min(target,damp(boom,target,6,dt));
        camera.position.addScaledVector(direction,boom);
        craft.visible=boom>5.6;
    }
    camera.position.y+=bob*.33;
    const fov=damp(camera.fov,64+Math.min(9,v*.12)+motion.slide*3+(motion.burst>0?8:0),6,dt);
    if(Math.abs(camera.fov-fov)>.002){camera.fov=fov;camera.updateProjectionMatrix()}
    sky.position.copy(camera.position);
}
