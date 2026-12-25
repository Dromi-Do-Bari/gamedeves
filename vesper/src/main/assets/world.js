const T=THREE, $=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:false,powerPreference:'high-performance'});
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
function safe(x,y,z){
    const b=block(Math.floor(x/100),Math.floor(z/100));
    if(b.water) return true;
    const dx=Math.abs(x-b.x), dz=Math.abs(z-b.z);
    if(bridge(Math.floor(x/100),Math.round(z/100)) && Math.abs(z-Math.round(z/100)*100)<46 && Math.abs(y-46)<5 && dx<9) return false;
    if(y<19 && dx<42 && dz<42) return false;
    // Allow the aircraft's underside and side pods to clear the ventilation deck.
    if(y<21 && dx<33 && dz<33 && (dx>22 || dz>22))return false;
    if(y<b.h+6 && dx<b.w/2+5 && dz<b.d/2+5) return false;
    return b.port || !(y<b.h+31 && dx<10 && dz<10);
}
const matrix=new T.Matrix4();
function box(x,y,z,w,h,d,color,style=1){
    const i=towers.count++;
    matrix.makeScale(w,h,d).setPosition(x,y,z);
    towers.setMatrixAt(i,matrix);
    params.setXYZW(i,(color>>16)/255,((color>>8)&255)/255,(color&255)/255,style);
}
// Keep each tower in its own tile. Only the entering street is built when crossing a block.
const tiles=new Map();
const offsets=[];
for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)offsets.push([i,j]);
offsets.sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d);
let citySeed;
const streetLights=[];
function generate(cx,cz){
    shadowDirty=true;
    placeVents(cx,cz);
    if(seed!==citySeed){tiles.clear();citySeed=seed}
    for(const [key,t] of tiles)if(Math.abs(t.i-cx)>7||Math.abs(t.j-cz)>7)tiles.delete(key);
    streetLights.length=0;
    let count=0;
    for(const [dx,dz] of offsets){
        if(quality===1 && (Math.abs(dx)>5 || Math.abs(dz)>5))continue;
        const i=cx+dx,j=cz+dz;
        const key=i+','+j;
        let tile=tiles.get(key);
        if(!tile){
            const start=count;
            towers.count=count;
            const tileData=buildTile(i,j);
            const end=towers.count;
            tile={i,j,...tileData,
                matrices:towers.instanceMatrix.array.slice(start*16,end*16),
                colors:params.array.slice(start*4,end*4)};
            tiles.set(key,tile);
        }
        // Fine structure is cached with the block and uploaded only near the camera.
        const near=dx*dx+dz*dz<=[10,4,16,24][quality];
        const n=near?tile.colors.length/4:tile.shell;
        towers.instanceMatrix.array.set(tile.matrices.subarray(0,n*16),count*16);
        params.array.set(tile.colors.subarray(0,n*4),count*4);
        count+=n;
        if(tile.light)streetLights.push(...tile.light);
    }
    towers.count=count;
    // The sea is drawn last so hidden water never needs reflection shading.
    box(cx*100,0,cz*100,2000,1,2000,0,2);
    towers.instanceMatrix.clearUpdateRanges();params.clearUpdateRanges();
    towers.instanceMatrix.addUpdateRange(0,towers.count*16);
    params.addUpdateRange(0,towers.count*4);
    towers.instanceMatrix.needsUpdate=params.needsUpdate=true;
}
function buildTile(i,j){
    const data={},start=towers.count;
    const {x,z,type,w,d,h,water,port}=block(i,j), col=palette[type];
    const rand=k=>hash(i,j,k);
    // Suspended road deck and luminous lane markers.
    box(x,4,z-50,100,2,13,0x13182c);
    box(x-50,4,z,13,2,100,0x13182c);
    for(const sign of [-1,1]){
        box(x,5,z-50+sign*6,86,.14,.18,col);
        box(x-50+sign*6,5,z,.18,.14,86,col);
    }
    if(water){data.shell=towers.count-start;return data}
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
        data.light=[x,h+mast,z];
    }
    if(type===4 || type===2)box(x+w*.5,h*.31,z,1,h*.56,2,col);
    if(h>54){
        const side=rand(17)<.32?-1:1;
        const y=h*.58,az=z+side*(d*.5+.8);
        box(x,y,az,31,16,1,0x091323);
        box(x,y-8,az,31,.32,1.25,col);
        box(x,y,az+side*.53,30,15,.04,0,4+Math.floor(rand(9)*4));
    }
    data.shell=towers.count-start;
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
    return data;
}
