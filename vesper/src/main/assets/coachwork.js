// The same parametric body is tessellated at flight and close-up resolutions.
// Local +Z points towards the rear, +Y up. All parts share a single draw.
const finishID={enamel:0,glass:1,tire:2,brass:3,chrome:4,carbon:5,brake:6,ice:7,red:8,
    black:9,amber:10,mesh:11,rotor:12,caliper:13,turbine:14,silver:15};
function sportsHull(model,macro=false){
    const P=[],M=[],I=[],f=finishID,pi=Math.PI,tau=2*pi;
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    const mix=(a,b,t)=>a+(b-a)*t;
    const gauss=x=>Math.exp(-x*x);
    const detail=(lo,hi)=>macro?hi:lo;
    function grid(n,m,kind,point){
        const off=M.length;
        for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
            const p=point(i/n,j/m,i,j);
            P.push(p.x,p.y,p.z);M.push(kind);
            if(i && j){
                const d=off+j*(n+1)+i,a=d-n-2,b=a+1,c=d-1;
                I.push(a,c,b,b,c,d);
            }
        }
    }
    function pipe(kind,r,path,steps,edges=detail(4,8)){
        const curve=new T.CatmullRomCurve3(path),frames=curve.computeFrenetFrames(steps,false);
        const points=curve.getSpacedPoints(steps);
        grid(edges,steps,kind,(u,v,i,j)=>points[j].clone().addScaledVector(frames.normals[j],r*Math.cos(tau*u))
            .addScaledVector(frames.binormals[j],r*Math.sin(tau*u)));
    }
    function slab(kind,c,x,y,z){
        const d=[x,y,z];
        for(let k=0;k<3;k++)for(const s of [-1,1])grid(1,1,kind,(u,v)=>{
            const q=c.clone();
            q.setComponent(k,q.getComponent(k)+d[k]*s*.5);
            for(const l of [1,2]){
                const a=(l+k)%3;
                q.setComponent(a,q.getComponent(a)+d[a]*((l===1?u:v)-.5));
            }
            return q;
        });
    }
    function ring(kind,c,axis,profile,n=detail(18,64)){
        grid(n,profile.length-1,kind,(u,v,i,j)=>{
            const [r,t]=profile[j],a=tau*u;
            const x=Math.cos(a)*r,y=Math.sin(a)*r;
            return c.clone().add(axis==='x'?V(t,y,x):V(x,y,t));
        });
    }
    const wide=model===2?.145:model===0?-.042:0;
    const axle=2.06,cy=-.206,arch=.825;
    const width=z=>1.565+wide+.231*gauss((Math.abs(z)-2.08)/1.01)
        +.069*gauss((z-2.27)/1.14)-.192*Math.pow(Math.max(0,(-z-2.69)/.76),2)-.048*Math.pow(Math.max(0,(z-2.86)/.52),2);
    const flank=z=>.423+.411*gauss((Math.abs(z)-axle)/.83)+.066*z/3-.17*gauss((z+3.45)/.45);
    const hood=z=>.43+.094*Math.tanh(z+1.85)-.235*gauss((z+3.48)/.69);
    const sill=z=>cy+Math.sqrt(Math.max(0,arch*arch-(Math.abs(z)-axle)**2));
    function outer(z,h,s){
        const t=clamp((h+.71)/1.4,0,1);
        return s*(width(z)-.139*(1-t)**3-.06*gauss((h+.21)/.2)*gauss((z+.18)/1.04));
    }
    // More longitudinal samples at the wheel wells keep the arch lip round.
    const stations=[-3.45,-3.36,-3.18];
    for(const dir of [-1,1]){
        const count=detail(16,44);
        for(let i=0;i<=count;i++)stations.push(dir*axle-arch*Math.cos(i*pi/count));
        if(dir<0)for(let k=-5;k<=5;k++)stations.push(k*.205);
    }
    stations.push(3.09,3.23,3.34);
    const zs=macro?stations.flatMap((z,i)=>i?[(stations[i-1]+z)*.5,z]:[z]):stations;
    const bumper=(u,z)=>z-Math.sign(z)*u*u*(z<0?.236:.16)*Math.pow(Math.abs(z)/3.45,12);
    function top(u,z,s){
        const y=mix(hood(z),flank(z),u*u*(3-2*u))+.018*gauss((u-.61)/.049)
            -.075*Math.pow(u,11)+.046*gauss((u-.828)/.138);
        return V(s*u*width(z)+u**9*(outer(z,y,s)-s*width(z)),y,bumper(u,z));
    }
    for(const s of [-1,1]){
        grid(detail(11,28),zs.length-1,f.enamel,(u,v,i,j)=>top(u,zs[j],s));
        for(const region of [0,1,2]){
            const rows=zs.filter(z=>region===0?z<=-axle-arch:region===1?Math.abs(z)<=axle-arch:z>=axle+arch);
            grid(detail(5,14),rows.length-1,f.enamel,(u,v,i,j)=>{
                const z=rows[j],t=top(1,z,s),y=mix(-.688,t.y,u);
                return V(outer(z,y,s),y,t.z);
            });
        }
        for(const front of [-1,1]){
            const center=front*axle;
            const cuts=zs.filter(z=>Math.abs(z-center)<=arch+1e-6);
            const arc=(i,out=0)=>{
                const z=cuts[i],h=sill(z);
                return V(outer(z,h,s)+s*out,h,bumper(1,z));
            };
            grid(cuts.length-1,detail(4,9),f.enamel,(u,v,i)=>{
                const p=arc(i),edge=top(1,cuts[i],s);
                p.lerp(edge,v);p.x+=s*.019*Math.sin(v*pi);return p;
            });
            grid(cuts.length-1,1,f.black,(u,v,i)=>arc(i,-.49*v));
            if(macro)pipe(f.enamel,.023,cuts.map((z,i)=>arc(i,.002)),52);
            // Square ends of the wheel well extend the arch down to the sill.
            for(const dir of [-1,1]){
                const z=center+dir*arch;
                grid(1,3,f.black,(u,v)=>V(outer(z,mix(-.688,cy,v),s)-.45*s*u,mix(-.688,cy,v),bumper(1,z)));
            }
        }
        // Door seams, cove, handle and intake fins are viewable in the studio.
        if(macro){
            for(const z of [-1.025,.97]){
                pipe(f.black,.008,[-.62,-.54,-.22,.13,.34].map(y=>{
                    const t=z+.11*Math.cos(y*4);return V(outer(t,y,s),y,t);
                }),14);
            }
            pipe(f.chrome,.022,[.53,.65,.82].map(z=>V(outer(z,.17,s)+.009*s,.17,z)),4);
            for(let i=0;i<4;i++)pipe(f.carbon,.025,[.53,.78,.96].map(z=>{
                const y=-.34+i*.063;return V(outer(z,y,s)+.008*s,y+.04*(z-.64),z);
            }),4);
            const badge=outer(-.858,.135,s)+s*.01;
            slab(f.brass,V(badge,.135,-.858),.019,.174,.14);
            for(let i=0;i<3;i++)slab(f.black,V(badge+s*.011,.171-i*.041,-.858),.012,.02,.094-.017*i);
            grid(12,6,f.amber,(u,v)=>{
                const z=-3.061+.071*Math.cos(u*tau)*Math.sin(v*pi),y=-.068+.038*Math.cos(v*pi);
                return V(outer(z,y,s)+.015*s*Math.sin(u*tau)*Math.sin(v*pi),y,bumper(1,z));
            });
        }
        pipe(f.carbon,.079,[-1.24,-.55,.66,1.24].map(z=>V(s*(width(z)-.09),-.648,z)),6);
        pipe(f.ice,.012,[-1.19,-.6,.6,1.17].map(z=>V(s*(width(z)-.035),-.669,z)),6);
        // Recessed front lighting and channels on the bonnet.
        const lamp=(u,v,led=false)=>{
            const z=-3.315+.414*u+.078*v;
            const p=top(.673+.105*u+v*(.164-.05*u),z,s);
            p.y+=led?.036:.016;return p;
        };
        grid(detail(6,14),detail(4,9),f.black,(u,v)=>lamp(u,v));
        for(let i=0;i<2;i++)grid(detail(6,14),2,f.ice,(u,v)=>lamp(.048+.896*u,.15+i*.43+v*.211,true));
        if(macro)for(const u of [.54,.68])pipe(u<.6?f.black:f.enamel,u<.6?.007:.014,
            [-3.34,-3,-2.5,-2.12,-1.7,-1.41].map(z=>top(u,z,s)),24);
        // The wing mirrors are mounted on short black stalks.
        pipe(f.black,.047,[V(s*1.28,.46,-.77),V(s*1.52,.59,-.76),V(s*1.74,.684,-.79)],4);
        grid(detail(8,20),detail(4,9),f.enamel,(u,v)=>V(s*(1.72+.237*Math.cos(u*tau)*Math.sin(v*pi)),
            .693+.098*Math.sin(u*tau)*Math.sin(v*pi),-.76+.16*Math.cos(v*pi)));
    }
    // Continuous smoked canopy with a floating painted roof and slim pillars.
    function canopy(u,t){
        const z=mix(-1.79,2.1,t);
        const d=Math.sin(pi*t),rise=Math.pow(Math.max(0,d),1.22);
        const x=u*(1.296-.193*rise);
        const y=.428+rise*(.849-.16*u*u-.47*Math.pow(Math.abs(u),8));
        return V(x,y,z+.23*u*u*Math.cos(pi*t));
    }
    grid(detail(18,40),detail(18,42),f.glass,(u,t)=>canopy(u*2-1,t));
    grid(detail(10,30),detail(6,18),f.enamel,(u,v)=>{
        const x=(u*2-1)*.86,p=canopy(x,.354-.023*x*x+v*.281);p.y+=.016;return p;
    });
    for(const s of [-1,1]){
        const frame=t=>canopy(s,t);
        const rim=t=>V(1.335*s,.403,-1.56+3.43*t);
        grid(detail(14,32),3,f.glass,(u,v)=>rim(u).lerp(frame(u),v));
        pipe(f.chrome,.018,[0,.2,.4,.6,.8,1].map(rim),12);
        pipe(f.enamel,.05,[0,.17,.34,.54,.67,.85,1].map(t=>canopy(s*.861,t)),detail(11,28));
        for(const t of [.34,.642])pipe(f.black,.029,[canopy(.86*s,t),frame(t),rim(t)],5);
        if(macro)for(const t of [.645,.94])pipe(f.black,.009,[-1,-.8,-.4,0,.4,.8,1].map(u=>canopy(u,t)),24);
    }
    // Fore and aft fascia, split carbon diffuser and full-width ruby light bar.
    for(const z of [-3.45,3.34]){
        grid(detail(22,56),detail(5,14),f.enamel,(u,v)=>{
            const x=u*2-1,p=top(Math.abs(x),z,Math.sign(x));
            p.y=mix(-.688,p.y,v);
            p.x=x*width(z)+Math.abs(x)**9*(outer(z,p.y,Math.sign(x))-Math.sign(x)*width(z));
            p.z+=Math.sign(z)*.072*Math.sin(v*pi)*(1-x*x);return p;
        });
        const strip=(y,h,width,kind,push)=>grid(detail(16,40),2,kind,(u,v)=>{
            const x=width*(u*2-1);
            return V(x,y+h*v+.06*(x/width)**4,bumper(Math.abs(x)/1.5,z)+Math.sign(z)*push);
        });
        // Curled lip wraps under the corners instead of a floating front strip.
        grid(detail(20,50),4,f.carbon,(u,v)=>{
            const x=2*u-1;
            return V(x*(width(z)-.067+v*.026),-.69+v*.073-.074*Math.sin(v*pi),
                bumper(Math.abs(x),z)+Math.sign(z)*(.16*Math.sin(v*pi)-.051));
        });
        if(z<0){
            strip(-.55,.448,1.26+wide,f.mesh,.086);
            strip(-.474,.037,1.17+wide,f.brass,.102);
            strip(-.028,.034,1.12,f.ice,.095);
        }else{
            strip(-.608,.566,1.55+wide,f.carbon,.106);
            strip(-.022,.32,1.596+wide,f.black,.099);
            strip(.152,.078,1.569+wide,f.red,.121);
            strip(.074,.022,1.555+wide,f.red,.122);
            strip(.421,.057,1.57+wide,f.carbon,.09);
            for(let i=-4;i<=4;i++)slab(f.black,V(i*.207,-.528,3.42),.038,.311,.405);
            for(const s of [-1,1]){
                const p=V(s*1.345,-.272,3.392);
                ring(f.chrome,p,'z',[[.305,-.1],[.316,.012],[.275,.12],[.241,.13],[.226,.075]]);
                ring(f.turbine,p,'z',[[.232,.105],[.0,.102]]);
                for(let j=0;j<3;j++)slab(f.red,V(s*(1.022+.194*j),.045,3.428-j*.04),.082,.222,.056);
            }
            if(model!==1){
                const height=model===0?.85:.677;
                slab(f.carbon,V(0,height,2.97),3.72+wide,.09,.425);
                for(const s of [-1,1]){
                    slab(f.black,V(.894*s,height-.175,2.944),.098,.39,.25);
                    slab(f.enamel,V(1.806*s,height,2.96),.084,.294,.59);
                }
            }
        }
    }
    slab(f.black,V(0,-.624,0),2.38,.094,6.43);
    // Convex sidewall, machined lip, vented disc, split spokes and hub bolts.
    for(const s of [-1,1])for(const side of [-1,1]){
        const c=V(s*(1.53+wide+(side>0?.05:0)),cy,side*axle);
        const lathe=(kind,profile,n)=>ring(kind,c,'x',profile.map(([r,x])=>[r,x*s]),n);
        // Dark liner closes the inner face of the arch, even when backlit.
        lathe(f.black,[[.814,-.247],[0,-.247]],detail(14,48));
        lathe(f.tire,macro?[[.552,-.203],[.711,-.232],[.746,-.19],[.754,.151],[.747,.192],[.724,.222],[.675,.25],[.624,.252],[.578,.236],[.558,.209]]:
            [[.556,-.188],[.753,-.19],[.748,.18],[.689,.25],[.562,.211]],detail(18,88));
        lathe(f.chrome,[[.555,-.16],[.576,.228],[.565,.25],[.533,.242],[.514,.163]],detail(16,84));
        const gold=model===0?f.silver:f.brass;
        if(!macro){lathe(gold,[[.528,.177],[.49,.18],[.125,.132],[.0,.196]],16);continue}
        lathe(f.tire,[[.626,.249],[.63,.255],[.635,.252]],80);
        lathe(f.black,[[.498,-.128],[.523,-.121],[.525,.162]],68);
        lathe(gold,[[.521,.133],[.515,.182],[.49,.18],[.475,.122]],72);
        lathe(f.rotor,[[.439,.04],[.442,.052],[.012,.052]],64);
        slab(f.caliper,c.clone().add(V(s*.089,0,.351)),.088,.376,.144);
        const point=(r,a,x)=>c.clone().add(V(s*x,Math.sin(a)*r,Math.cos(a)*r));
        for(let k=0;k<10;k++){
            const a=tau*k/10;
            for(const branch of [-1,1]){
                const p=[point(.103,a+.096,.217),point(.249,a,.134),point(.405,a+branch*.23-.077,.151),point(.503,a+branch*.259-.093,.166)];
                pipe(gold,.021,p,7,6);
                pipe(gold,.011,[p[1],point(.382,a+branch*.237-.14,.13),point(.506,a+branch*.314-.169,.126)],6,5);
            }
            for(const b of [0,.5]){
                const pin=point(.498,a+b*tau/10,0);
                ring(f.chrome,pin,'x',[[.013,.177*s],[.013,.193*s],[0,.196*s]],8);
            }
        }
        lathe(gold,[[.126,.076],[.153,.184],[.14,.24],[.085,.249],[.071,.241]],54);
        lathe(f.black,[[.079,.246],[.074,.258],[.0,.258]],44);
        lathe(f.chrome,[[.071,.258],[.068,.262],[.064,.26]],44);
        for(let k=0;k<5;k++)ring(f.chrome,point(.108,k*tau/5,0),'x',[[.023,s*.224],[.021,s*.262],[.0,s*.269]],6);
        for(let k=-1;k<=1;k++)slab(gold,c.clone().add(V(s*.264,k*.022,0)),.011,.012,.066-.013*k);
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(I);geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
    geo.setAttribute('kind',new T.Float32BufferAttribute(M,1));
    geo.computeVertexNormals();
    return geo;
}
