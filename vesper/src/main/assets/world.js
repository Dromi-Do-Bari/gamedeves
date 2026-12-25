const T=THREE, $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:false,powerPreference:'high-performance'});
const scene=new T.Scene(), camera=new T.PerspectiveCamera(68,1,.4,1600);
const names=['Лотос','Верфи','Призма','Зенит','Радиопорт'];
const palette=[0xff388f,0xff963b,0x24f5ff,0xa088ff,0x38ffb6];
let seed=731;
function hash(x,z,k=0){
    let h=Math.imul(x,73856093)^Math.imul(z,19349663)^Math.imul(seed+k,83492791);
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296;
}
const region=(x,z)=>Math.floor(hash(Math.floor(x/5),Math.floor(z/5),99)*5);
function block(x,z){
    const type=region(x,z), rand=k=>hash(x,z,k);
    const water=rand(8)<.09 || (type===1 && rand(3)<.45);
    const port=!water && ((x%3===0 && (z-1)%3===0) || rand(206)<.13);
    return {type, water, port, w:34+rand(1)*32,d:38+rand(2)*26,
        h:water?0:24+Math.floor(rand(4)*[135,65,155,230,110][type]),
        x:x*100+50,z:z*100+50};
}
// Distances and dimensions use metres. Each cell reserves clear corridors along its edges.
function bridge(i,j){return hash(i,j,75)<.28 && block(i,j).h>55 && block(i,j-1).h>55}
function safe(x,y,z){
    const b=block(Math.floor(x/100),Math.floor(z/100));
    if(b.water) return true;
    const dx=Math.abs(x-b.x), dz=Math.abs(z-b.z);
    if(bridge(Math.floor(x/100),Math.round(z/100)) && Math.abs(z-Math.round(z/100)*100)<46 && Math.abs(y-46)<5 && dx<9) return false;
    if(y<16 && dx<42 && dz<42) return false;
    if(y<b.h+6 && dx<b.w/2+5 && dz<b.d/2+5) return false;
    return b.port || !(y<b.h+31 && dx<10 && dz<10);
}
const sky=new T.Mesh(new T.SphereGeometry(1300,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;void main(){
    vec3 n=normalize(v);
    float d=distance(n,normalize(vec3(.13,.21,-1.)));
    vec3 c=mix(vec3(.46,.22,.46),vec3(.025,.034,.125),smoothstep(-.07,.52,n.y));
    c+=vec3(.45,.17,.13)*exp(-9.*d);
    c+=vec3(.96,.63,.36)*(1.-smoothstep(.068,.070,d))*step(.13,fract(n.y*110.));
    gl_FragColor=vec4(c,1.);}`
}));
scene.add(sky);
const geo=new T.BoxGeometry();
const params=new T.InstancedBufferAttribute(new Float32Array(10000*4),4);
geo.setAttribute('spec',params);
const towers=new T.InstancedMesh(geo,new T.ShaderMaterial({
 vertexShader:`attribute vec4 spec; varying vec4 s; varying vec3 p,n; varying float dist;
 void main(){
    vec4 world=instanceMatrix*vec4(position,1.);
    p=world.xyz; n=normal; s=spec;
    dist=length(world.xyz-cameraPosition);
    gl_Position=projectionMatrix*viewMatrix*world;
 }`,
 fragmentShader:`varying vec4 s; varying vec3 p,n; varying float dist;
 float noise(vec2 q){return fract(sin(dot(mod(q,512.),vec2(12.9898,78.233)))*43758.54);}
 void main(){
    vec3 c=s.rgb;
    if(s.a<.5){
        float u=abs(n.x)>.5?p.z:p.x;
        vec2 g=vec2(u/2.5,p.y/3.6);
        vec2 f=fract(g);
        float r=noise(floor(g));
        float w=step(.16,f.x)*step(.49,f.y)*step(.28,r)*step(abs(n.y),.1);
        c=vec3(.022,.035,.092)+s.rgb*(.035+.055*abs(n.x)+.05*max(n.y,0.));
        c+=vec3(.03,.035,.055)*step(.84,fract(g.x*.2));
        c+=s.rgb*.08*smoothstep(.35,.5,f.y)*step(.28,r);
        c+=w*mix(s.rgb,vec3(1.,.72,.44),step(.84,r))*(.09+r*r*1.12)*(1.-.4*step(.91,f.x));
    }
    if(s.a>1.5){
        float r=sin(p.x*.8+sin(p.z*.6))*sin(p.z*1.7);
        c=vec3(.018,.04,.11)+vec3(.07,.08,.17)*(r+.9);
    }
    float fog=1.-exp(-dist*dist*.000006);
    vec3 mist=mix(vec3(.06,.13,.26),vec3(.43,.22,.45),smoothstep(-40.,155.,p.y));
    gl_FragColor=vec4(mix(c,mist,fog),1.);
 }`
}),10000);
towers.frustumCulled=false;
scene.add(towers);
const matrix=new T.Matrix4();
function box(x,y,z,w,h,d,color,style=1){
    const i=towers.count++;
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    towers.setMatrixAt(i,matrix);
    params.setXYZW(i,(color>>16)/255,((color>>8)&255)/255,(color&255)/255,style);
}
const ads=[];
const words=['夜市','NOVA','港湾','ECHO','電光','KAI','月光','LUX'];
const posters=words.map((word,i)=>{
    const canvas=document.createElement('canvas');
    canvas.width=256; canvas.height=128;
    const g=canvas.getContext('2d');
    g.fillStyle=['#e82c78','#00c9cb','#6634d0'][i%3];g.fillRect(0,0,256,128);
    g.strokeStyle='white';g.lineWidth=3;g.strokeRect(7,7,242,114);
    g.fillStyle='white';g.textAlign='center';g.font='900 72px sans-serif';g.fillText(word,128,82,220);
    g.font='bold 15px monospace';g.fillText('V E S P E R   /   0'+i,128,108);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,side:T.DoubleSide});
});
const plane=new T.PlaneGeometry(30,15);

function generate(cx,cz){
    towers.count=0;
    for(const a of ads) scene.remove(a);
    ads.length=0;
    box(cx*100,0,cz*100,2000,1,2000,0,2);
    for(let i=cx-7;i<=cx+7;i++)for(let j=cz-7;j<=cz+7;j++){
        const {x,z,type,w,d,h,water,port}=block(i,j), col=palette[type];
        const rand=k=>hash(i,j,k);
        // Suspended road deck and luminous lane markers.
        box(x,4,z-50,100,2,13,0x13182c);
        box(x-50,4,z,13,2,100,0x13182c);
        for(const sign of [-1,1]){
            box(x,5,z-50+sign*6,99,.35,.4,col);
            box(x-50+sign*6,5,z,.4,.35,99,col);
        }
        if(water) continue;
        if(bridge(i,j)){
            box(x,46,z-50,10,5,90,0x151938);
            for(const side of [-1,1])box(x+side*5,46,z-50,.4,1.3,88,col);
        }
        if(h>75){
            for(const side of [-1,1]){
                box(x+side*(w*.5-2),h*.2,z-1,5,h*.4,d+3,0x161636);
                box(x+side*(w*.5-2),h*.2,z-d*.5-2.7,.8,h*.4,.65,col);
            }
        }
        box(x,6,z,78,12,78,0x151830);
        box(x,11,z,79,.6,79,col);
        const tiers=type===3?4:type===0?3:2;
        for(let l=0;l<tiers;l++){
            const size=1-l*.12;
            box(x,h*(l+.5)/tiers,z,w*size,h/tiers,d*size,col,0);
            box(x,h*(l+1)/tiers,z,w*size+1,1.6,d*size+1,0x141832);
            if(type!==1 || l===1) box(x,h*(l+1)/tiers-1.2,z,w*size+.6,.62,d*size+.6,col);
        }
        if(port){
            // A clear, 30 m landing deck replaces the mast and antennas.
            box(x,h+1.5,z,30,1.4,30,0x0e2035);
            box(x,h+1.3,z,30.4,.4,30.4,0x39eada);
            for(const side of [-1,1]){
                box(x+side*4,h+2.25,z,1.6,.1,12,0xb3ffff);
                box(x,h+2.25,z+side*12,23,.1,.7,0x47cabc);
                box(x+side*12,h+2.25,z,.7,.1,23,0x47cabc);
            }
            box(x,h+2.25,z,8,.1,1.6,0xb3ffff);
        }else{
            if(type===3 || type===4){
                for(let l=0;l<3;l++)box(x,h+7+3*l,z,15-l*3,.7,15-l*3,col);
            }
            box(x,h+2,z,12,5,12,0x222345);
            const mast=6+rand(5)*21;
            box(x,h+mast/2,z,1,mast,1,0x353853);
            box(x,h+mast,z,1.6,1.6,1.6,0xff3559);
        }
        if(type===4 || type===2)box(x+w*.5,h*.31,z,1,h*.56,2,col);
        if(Math.abs(i-cx)<4 && Math.abs(j-cz)<4 && h>54){
            const ad=new T.Mesh(plane,posters[Math.floor(rand(9)*words.length)]);
            ad.position.set(x,h*.58,z+(j<cz?1:-1)*(d/2+1));
            if(j>=cz) ad.rotation.y=Math.PI;
            scene.add(ad);ads.push(ad);
        }
    }
    towers.instanceMatrix.needsUpdate=params.needsUpdate=true;
}
