// Sweep rounded sections along the length of a vehicle. Each ring stores
// longitudinal position, half-width, lower/upper edges and corner radius.
function bodyShell(sections){
    const vertices=[],faces=[];
    const stride=12;
    for(const [z,w,b,t,r] of sections){
        const cut=Math.min(w*.99,(t-b)*.499,r);
        const first=vertices.length/3;
        for(let side=0;side<4;side++){
            const x=(side<2?1:-1)*(w-cut),y=(side===0||side===3)?b+cut:t-cut;
            for(let j=0;j<3;j++){
                const angle=(side-1+j*.5)*Math.PI*.5;
                vertices.push(x+cut*Math.cos(angle),y+cut*Math.sin(angle),z);
            }
        }
        if(!first)continue;
        for(let i=0;i<stride;i++){
            const a=first+i,b=first+(i+1)%stride;
            faces.push(a-stride,b-stride,a,a,b-stride,b);
        }
    }
    const last=vertices.length/3-stride;
    const base=vertices.length/3,cap=base+stride;
    vertices.push(...vertices.slice(0,3*stride),...vertices.slice(-3*stride));
    for(let i=1;i<stride-1;i++)faces.push(base,base+i+1,base+i,cap,cap+i,cap+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    return geo;
}
function cloth(profile){
    return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),10);
}
// Twelve slightly bowed panels with a scalloped edge and a darker underside.
function umbrellaGeometry(){
    const geo=new T.BufferGeometry(),verts=[],indices=[];
    const count=36;
    for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count;
        for(let j=0;j<5;j++){
            const t=j/4,r=.5*t;
            const y=.5*(1.-t*t)-(i%3===0?.092*t:0.);
            verts.push(r*Math.cos(a),y,r*Math.sin(a));
            if(!j)continue;
            const l=i*5+j,k=(i+1)%count*5+j;
            indices.push(l-1,k,l,k-1,k,l-1);
        }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
