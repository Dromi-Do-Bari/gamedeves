const T=THREE, $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:false,powerPreference:'high-performance'});
progressBoot('Подготовка графики');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(68,1,.4,1600);
const names=['Лотос','Верфи','Призма','Зенит','Радиопорт'];
const palette=[0xfb235e,0xff9439,0x00ddef,0x9c60fc,0x15dfbd];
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
const matrix=new T.Matrix4(),tiles=new Map(),offsets=[],streetLights=[];
for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)offsets.push([i,j]);
offsets.sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d);
// Axis-aligned city instances need six floats plus four bytes, both in the
// district cache and on the GPU. Collision boxes remain full precision.
function blockBuffer(capacity){
    return {
        boxes:new Float32Array(capacity*6),colors:new Uint8Array(capacity*4),count:0,
        write(x,y,z,w,h,d,color,style){
            if(this.count*6===this.boxes.length){
                const m=new Float32Array(this.boxes.length*2),c=new Uint8Array(this.colors.length*2);
                m.set(this.boxes);c.set(this.colors);this.boxes=m;this.colors=c;
            }
            const n=this.count++,a=n*6,b=n*4;
            const m=this.boxes,c=this.colors;
            m[a]=x;m[a+1]=y;m[a+2]=z;m[a+3]=w;m[a+4]=h;m[a+5]=d;
            c[b]=color>>16;c[b+1]=color>>8;c[b+2]=color;c[b+3]=style;
        },
        geometry(){return this.boxes.slice(0,this.count*6)},
        paint(){return this.colors.slice(0,this.count*4)}
    };
}
const fullBlock=blockBuffer(192),farBlock=blockBuffer(48),skyBlock=blockBuffer(12);
// Direct-mapped hot cache for collision rays, radar and nearby pedestrians.
// Cells are keyed by both coordinates, including across negative grid lines.
const nearbyTiles=new Array(256);
function cellSlot(i,j){return (i&15)|((j&15)<<4)}
let citySeed;
function cityTile(i,j){
    if(seed!==citySeed){tiles.clear();nearbyTiles.fill(null);citySeed=seed}
    const slot=cellSlot(i,j),hot=nearbyTiles[slot];
    if(hot && hot.i===i && hot.j===j)return hot;
    const key=i+','+j;
    let tile=tiles.get(key);
    if(tile){nearbyTiles[slot]=tile;return tile}
    // Keep an immutable list of the actual structural boxes even when the
    // renderer uses a cheaper skyline. The bridge crosses a tile boundary.
    const solids=[];
    let shell=0,light,projector,ad=0;
    fullBlock.count=farBlock.count=skyBlock.count=0;
    function box(x,y,z,w,h,d,color,style=1){
        fullBlock.write(x,y,z,w,h,d,color,style);
        if(style===0 || style>=4 || h>9 && w===.56 || y===46 && h===5)
            skyBlock.write(x,y,z,w,h,d,color,style);
        if(h>=1.4 && (Math.max(w,d)>=8 || style===0) || style>=4 || h>8 && w>=.5)
            farBlock.write(x,y,z,w,h,d,color,style);
        // Exclude decals, fine cables and trim. The road is below minimum altitude.
        if(y+h*.5>8 && w>=.4 && d>=.4 && h>=.3)
            solids.push({x,y,z,rx:w*.5,ry:h*.5,rz:d*.5});
    }
    const b=block(i,j),{x,z,type,w,d,h,water,port}=b,col=palette[type];
    const rand=k=>hash(i,j,k);
    if(bridge(i,j+1)){
        solids.push({x,y:46,z:z+50,rx:5,ry:2.5,rz:45});
        for(const s of [-1,1])solids.push({x:x+s*5,y:46,z:z+50,rx:.2,ry:.65,rz:44});
    }
    build();
    // A conservative envelope includes bridges and signs that protrude
    // beyond the building. Most 120 Hz queries lie in clear street lanes.
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const wall of solids){
        x0=Math.min(x0,wall.x-wall.rx);x1=Math.max(x1,wall.x+wall.rx);
        y0=Math.min(y0,wall.y-wall.ry);y1=Math.max(y1,wall.y+wall.ry);
        z0=Math.min(z0,wall.z-wall.rz);z1=Math.max(z1,wall.z+wall.rz);
    }
    tile={i,j,b,solids,x0,x1,y0,y1,z0,z1,shell,light,projector,ad,skyline:skyBlock.geometry(),tints:skyBlock.paint(),
        boxes:fullBlock.geometry(),colors:fullBlock.paint(),
        farBoxes:farBlock.geometry(),farColors:farBlock.paint()};
    tiles.set(key,tile);nearbyTiles[slot]=tile;
    return tile;
    function build(){
        // Suspended road deck and luminous lane markers.
        box(x,4,z-50,100,2,13,0x13182c);
        box(x-50,4,z,13,2,100,0x13182c);
        for(const sign of [-1,1]){
            box(x,5,z-50+sign*6,86,.14,.18,col);
            box(x-50+sign*6,5,z,.18,.14,86,col);
        }
        if(water){shell=fullBlock.count;return}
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
        box(x,11,z,78.5,.15,78.5,col);
        // A continuous shopping gallery leaves room for both pedestrian lanes.
        box(x,14.28,z,66.8,4.56,66.8,col,3);
        box(x,16.7,z,68,.32,68,0x243147);
        const tiers=type===3?4:type===0?3:2;
        for(let l=0;l<tiers;l++){
            const size=1-l*.12;
            box(x,h*(l+.5)/tiers,z,w*size,h/tiers,d*size,col,0);
            box(x,h*(l+1)/tiers,z,w*size+1,1.6,d*size+1,0x141832);
            if(type!==1 || l===1) box(x,h*(l+1)/tiers-1.2,z,w*size+.6,.62,d*size+.6,col);
        }
        // Recessed floodlights stay inside the existing structural envelope.
        if(h>31 && rand(302)<.87){
            const dir=rand(303)>.5?1:-1;
            const width=w*(1-(tiers-1)*.12);
            const px=x+dir*(port?13.4:width*.5-1.6),py=h+(port?2.19:.78);
            box(px,py,z,1.8,.24,3.8,0xbaffff);
            projector={x:px,y:py+.19,z,dir,phase:rand(304)*6.28};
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
            const mast=11+rand(5)*17;
            box(x,h+2,z,12,5,12,0x29344a);
            box(x,h+5,z,8,1,8,0x435169);
            for(const sign of [-1,1]){
                box(x+sign*3,h+7,z,1.6,4,5,0x212b41);
                box(x+sign*3,h+9,z,1.8,.24,5.4,0x6b7897);
                box(x+sign*3,h+mast*.39,z+3,.3,mast*.76,.3,0x556884);
            }
            box(x,h+mast/2,z,.56,mast,.56,0x75849e);
            box(x,h+mast*.64,z,4,.4,.4,0x697b89);
            box(x,h+mast*.68,z,1.1,2.4,1.1,0x434759);
            box(x,h+mast,z,.86,.92,.86,0xff2535);
            light=[x,h+mast,z];
        }
        if(type===4 || type===2)box(x+w*.5,h*.31,z,1,h*.56,2,col);
        if(h>54){
            const side=rand(17)<.32?-1:1;
            const y=h*.58,az=z+side*(d*.5+.8);
            box(x,y,az,31,16,1,0x091323);
            box(x,y-8,az,31,.32,1.25,col);
            const poster=Math.floor(rand(9)*8);
            ad=(poster+1)*side;
            box(x,y,az+side*.53,30,15,.04,0,4+poster);
        }
        shell=fullBlock.count;
        // Edge lights mark the physical limits of the corner and bridge.
        for(const sx of [-1,1])for(const sz of [-1,1]){
            box(x+sx*(w*.5-.16),h/tiers*.5,z+sz*d*.5,.34,h/tiers,.14,col);
            box(x+sx*38.7,12.08,z+sz*38.7,.58,.15,.58,0xffac41);
        }
        if(bridge(i,j))for(const side of [-1,1]){
            box(x+side*4.86,43.53,z-50,.32,.1,89,0xffad43);
            box(x+side*4.86,48.47,z-50,.32,.1,89,0xffad43);
        }
        // Near field: recessed storefronts, street canopies and a segmented service level.
        box(x,15.46,z,68,.10,68,0x151b27);
        for(const dir of [-1,1]){
            for(let l=-1;l<=1;l++){
                box(x+dir*33.54,14.22,z+l*16.7,.32,4.45,.29,0x172134);
                box(x+l*16.7,14.22,z+dir*33.54,.29,4.45,.32,0x172134);
            }
            box(x+dir*37.8,12.016,z,.13,.024,76,0xa48b45);
            box(x,12.016,z+dir*37.8,76,.024,.13,0xa48b45);
            if(h>42){
                const r=rand(63+dir);
                const mill=Math.max(22,h*(.37+.18*r));
                const left=x+dir*(w*.5+.64);
                // Projecting service trunks, air handlers and the rails of the window lift.
                box(left,mill*.5+9,z-2,1.65,mill-17,5.4,0x515561);
                box(left+dir*.87,mill*.5+9,z-.1,.28,mill-16,.34,0x606a71);
                box(left+dir*.87,mill*.5+9,z-3,.28,mill-16,.34,0x666671);
                for(let k=0;k<3;k++){
                    const y=20+k*(mill-20)*.4;
                    box(left+dir*.98,y,z-2,.35,.22,6,0x223447);
                }
                const face=z+dir*(d*.5+.5);
                box(x-w*.29,mill*.5+9,face,3.8,mill-17,1.35,0x495366);
                box(x-w*.29-.64,mill*.5+9,face+dir*.76,.45,mill-18,.33,0x76513b);
                box(x-w*.29+.89,mill*.5+9,face+dir*.76,.19,mill-18,.33,col);
                box(x+w*.16,19,face,10,3.6,1.4,0x3f515e);
            }
            const ventX=x+27.4*dir,ventZ=z+22*dir;
            box(ventX,17.92,ventZ,3.8,2.25,4.2,0x354854);
            box(ventX,19,ventZ,4,.13,4.3,0x546474);
            box(ventX,17.32,z,1.14,.86,44,0x354756);
            box(ventX+dir*.91,17.07,z,.29,.34,43,0x886553);
            box(x,17.28,z+dir*27.4,48,.85,1.16,0x465262);
            if(!port && h>82){
                // A stepped crown and rigging stay within the mast clearance.
                const mast=11+rand(5)*17;
                const y=h+mast*.24;
                box(x+dir*3,y,z,1.48,mast*.5,4,0x435771);
                box(x+dir*3.76,y,z,.17,mast*.5,1,col);
                if(dir>0)box(x,h+mast*.51,z,8,.45,3.4,0x667380);
                box(x+dir*3,h+mast*.61,z,1.55,1.55,1.55,0x637787);
            }
            // Overhead guide lights and mechanical access at street intersections.
            for(let l=-1;l<=1;l++){
                box(x+dir*39.12,8,z+24*l,.44,5.5,2,0x424654);
                box(x+24*l,8,z+dir*39.12,2,5.5,.44,0x424654);
            }
        }
        if(h>72 && !port){
            for(const dir of [-1,1])for(let i=0;i<3;i++){
                box(x+dir*8,h+1.5,z+i*5-7,4.3,2.1,3.8,0x455362);
                box(x+dir*8,h+2.6,z+i*5-7,3.5,.32,3.2,0x1f2737);
            }
        }
    }
}

// Collision, radar and visibility share the procedural blocks, never GPU buffers.
const emptyLane=[];
function solidsAt(x,z,y,r,h){
    const t=cityTile(Math.floor(x/100),Math.floor(z/100));
    if(x+r<t.x0 || x-r>t.x1 || z+r<t.z0 || z-r>t.z1 || y+h<t.y0 || y-h>t.y1)return emptyLane;
    return t.solids;
}
function safe(x,y,z,radius=.08,halfHeight=.08){
    const boxes=solidsAt(x,z,y,radius,halfHeight);
    for(let i=0;i<boxes.length;i++){
        const b=boxes[i];
        if(Math.abs(y-b.y)<b.ry+halfHeight && Math.abs(x-b.x)<b.rx+radius && Math.abs(z-b.z)<b.rz+radius)return false;
    }
    return true;
}
function lineOfSight(a,b){
    // Slab intersections catch even a thin billboard. No extra padding for a ray.
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const x0=Math.floor(Math.min(a.x,b.x)/100),x1=Math.floor(Math.max(a.x,b.x)/100);
    const z0=Math.floor(Math.min(a.z,b.z)/100),z1=Math.floor(Math.max(a.z,b.z)/100);
    const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x),low=Math.min(a.y,b.y),high=Math.max(a.y,b.y);
    const near=Math.min(a.z,b.z),far=Math.max(a.z,b.z);
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const tile=cityTile(i,j);
        if(right<tile.x0 || left>tile.x1 || far<tile.z0 || near>tile.z1 || high<tile.y0 || low>tile.y1)continue;
        const walls=tile.solids;
        for(let k=0;k<walls.length;k++){
            const w=walls[k];
            const x=w.x-a.x,y=w.y-a.y,z=w.z-a.z;
            if(Math.abs(y)>w.ry+Math.abs(dy) || Math.abs(x)>w.rx+Math.abs(dx) || Math.abs(z)>w.rz+Math.abs(dz))continue;
            let near=0,far=1;
            if(dx){near=Math.max(near,x/dx-w.rx/Math.abs(dx));far=Math.min(far,x/dx+w.rx/Math.abs(dx))}
            if(dy){near=Math.max(near,y/dy-w.ry/Math.abs(dy));far=Math.min(far,y/dy+w.ry/Math.abs(dy))}
            if(dz){near=Math.max(near,z/dz-w.rz/Math.abs(dz));far=Math.min(far,z/dz+w.rz/Math.abs(dz))}
            if(near<=far)return false;
        }
    }
    return true;
}

// Repack visible blocks only after crossing a cell or moving beyond the
// guard band.
const activeTiles=[],cityFrustum=new T.Frustum(),viewBounds=new T.Box3();
const packedAt=new T.Vector3(),viewDir=new T.Vector3();
const packedFrustum=new T.Frustum();
// Reuse a packed list only while every side plane stays inside its guard
// band. Checking normals also catches changes of roll or field of view.
function insideGuard(eye){
    if(repack || packedAt.distanceToSquared(eye)>100)return false;
    for(let i=0;i<6;i++){
        if(cityFrustum.planes[i].normal.distanceToSquared(packedFrustum.planes[i].normal)>.0036)return false;
    }
    return true;
}
function outsideBox(m,k,pad,planes){
    const x=m[k],y=m[k+1],z=m[k+2],w=m[k+3]*.5,h=m[k+4]*.5,d=m[k+5]*.5;
    for(let j=0;j<6;j++){
        const plane=planes[j],n=plane.normal;
        const radius=w*Math.abs(n.x)+h*Math.abs(n.y)+d*Math.abs(n.z);
        if(n.x*x+n.y*y+n.z*z+plane.constant+radius < -pad)return true;
    }
    return false;
}
function putBox(batch,m,k,c,off){
    const attrs=batch.geometry.attributes,index=batch.geometry.instanceCount++;
    attrs.center0.setXYZ(index,m[k],m[k+1],m[k+2]);
    attrs.span.setXYZ(index,m[k+3],m[k+4],m[k+5]);
    attrs.spec.setXYZW(index,c[off],c[off+1],c[off+2],c[off+3]);
}
function uploadBoxes(batch){
    const {attributes,instanceCount}=batch.geometry;
    uploadPrefix(attributes.center0,instanceCount);
    uploadPrefix(attributes.span,instanceCount);
    uploadPrefix(attributes.spec,instanceCount);
}
let repack=true;
function generate(cx,cz){
    repack=true;
    placeVents(cx,cz);
    const reach=quality===1?4:quality===0?6:7;
    const cacheRadius=reach+1;
    for(const [key,t] of tiles)if(Math.abs(t.i-cx)>cacheRadius || Math.abs(t.j-cz)>cacheRadius){
        const index=cellSlot(t.i,t.j);
        if(nearbyTiles[index]===t)nearbyTiles[index]=null;
        tiles.delete(key);
    }
    streetLights.length=activeTiles.length=0;
    for(const [dx,dz] of offsets){
        if(Math.abs(dx)>reach || Math.abs(dz)>reach)continue;
        const t=cityTile(cx+dx,cz+dz);
        t.range2=dx*dx+dz*dz;
        activeTiles.push(t);
        if(t.light)streetLights.push(...t.light);
    }
    captureSkyline();
}
// Amortise the next row across frames, bounded by one missing block per
// presentation. Geometry, radar and collisions keep sharing the same cache.
let borderCursor=0;
function warmBorder(){
    if(groundSpeed()<4)return;
    const r=quality===1?4:quality===0?6:7;
    const i=Math.floor(pos.x/100),j=Math.floor(pos.z/100);
    const right=pos.x-i*100>50?1:-1,back=pos.z-j*100>50?1:-1;
    const along=borderCursor++%(4*r+2);
    if(along%2)cityTile(i+(r+1)*right,j+(along>>1)-r);
    else cityTile(i+(along>>1)-r,j+(r+1)*back);
}
function packCity(view=camera){
    view.getWorldDirection(viewDir);
    const eye=view.position;
    cityFrustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
    if(insideGuard(eye))return;
    repack=false;packedAt.copy(eye);packedFrustum.copy(cityFrustum);
    const near=lean()?0:[1,0,2,4][quality];
    const far=lean()?1:[4,1,6,9][quality];
    towers.geometry.instanceCount=decks.geometry.instanceCount=0;
    for(const tile of activeTiles){
        const {b,range2}=tile;
        if(lean() && range2>25)continue;
        {
            const pad=26+10*Math.sqrt(range2);
            viewBounds.min.set(b.x-57-pad,-pad,b.z-95-pad);
            viewBounds.max.set(b.x+50+pad,Math.max(52,b.h+30)+pad,b.z+50+pad);
            if(!cityFrustum.intersectsBox(viewBounds))continue;
        }
        const distant=range2>far;
        const horizon=range2>(lean()?4:quality===0?8:16);
        const colors=horizon?tile.tints:distant?tile.farColors:tile.colors;
        const boxes=horizon?tile.skyline:distant?tile.farBoxes:tile.boxes;
        // Only the closest service decks need individual railings and pipes.
        const detailed=range2<=near && (quality>=2 || eye.y<46 || range2===0);
        const n=distant || detailed?colors.length/4:tile.shell;
        // Translating the eye by 10 m and rotating a unit plane by .06
        // moves its boundary by at most 10 + .06 * distance to a vertex.
        const reach=Math.hypot(Math.abs(b.x-eye.x)+58,Math.abs(b.z-eye.z)+96,
            Math.max(Math.abs(eye.y),Math.abs(b.h+32-eye.y)));
        const guard=10.1+.061*reach;
        for(let j=0;j<n;j++){
            if(outsideBox(boxes,j*6,guard,cityFrustum.planes))continue;
            const k=j*6;
            const deck=boxes[k+1]+boxes[k+4]*.5<5.1;
            putBox(deck?decks:towers,boxes,k,colors,j*4);
        }
    }
    const water=decks.geometry.instanceCount++,attrs=decks.geometry.attributes;
    attrs.center0.setXYZ(water,eye.x,0,eye.z);
    attrs.span.setXYZ(water,2000,1,2000);
    attrs.spec.setXYZW(water,0,0,0,2);
    uploadBoxes(decks);uploadBoxes(towers);
}
