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
    return new T.MeshBasicMaterial({map,side:T.FrontSide});
});
const plane=new T.PlaneGeometry(30,15);

// Keep each tower in its own tile. Only the entering street is built when crossing a block.
const tiles=new Map();
const offsets=[];
for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)offsets.push([i,j]);
offsets.sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d);
let citySeed;
const streetLights=[];
function generate(cx,cz){
    shadowDirty=true;
    if(seed!==citySeed){tiles.clear();citySeed=seed}
    for(const [key,t] of tiles)if(Math.abs(t.i-cx)>7||Math.abs(t.j-cz)>7)tiles.delete(key);
    streetLights.length=0;
    let count=0,adCount=0;
    for(const [dx,dz] of offsets){
        if(quality===1 && (Math.abs(dx)>5 || Math.abs(dz)>5))continue;
        const i=cx+dx,j=cz+dz;
        const key=i+','+j;
        let tile=tiles.get(key);
        if(!tile){
            const start=count;
            towers.count=count;
            const tileData=buildTile(i,j);
            count=towers.count;
            tile={i,j,...tileData,
                matrices:towers.instanceMatrix.array.slice(start*16,count*16),
                colors:params.array.slice(start*4,count*4)};
            tiles.set(key,tile);
        }else{
            towers.instanceMatrix.array.set(tile.matrices,count*16);
            params.array.set(tile.colors,count*4);
            count+=tile.colors.length/4;
        }
        if(tile.light)streetLights.push(...tile.light);
        if(tile.ad && dx*dx+dz*dz<=16){
            if(!ads[adCount]){
                const mesh=new T.Mesh(plane,posters[0]);
                ads.push(mesh);scene.add(mesh);
            }
            const ad=ads[adCount++],{x,y,z,angle,index}=tile.ad;
            ad.visible=true;ad.material=posters[index];
            ad.position.set(x,y,z);ad.rotation.y=angle;
        }
    }
    for(let i=adCount;i<ads.length;i++)ads[i].visible=false;
    towers.count=count;
    // The sea is drawn last so hidden water never needs reflection shading.
    box(cx*100,0,cz*100,2000,1,2000,0,2);
    towers.instanceMatrix.clearUpdateRanges();params.clearUpdateRanges();
    towers.instanceMatrix.addUpdateRange(0,towers.count*16);
    params.addUpdateRange(0,towers.count*4);
    towers.instanceMatrix.needsUpdate=params.needsUpdate=true;
}
function buildTile(i,j){
    const data={};
    const {x,z,type,w,d,h,water,port}=block(i,j), col=palette[type];
    const rand=k=>hash(i,j,k);
    // Suspended road deck and luminous lane markers.
    box(x,4,z-50,100,2,13,0x13182c);
    box(x-50,4,z,13,2,100,0x13182c);
    for(const sign of [-1,1]){
        box(x,5,z-50+sign*6,99,.35,.4,col);
        box(x-50+sign*6,5,z,.4,.35,99,col);
    }
    if(water)return data;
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
        data.ad={x,y,z:az+side*.56,angle:side===1?0:Math.PI,index:Math.floor(rand(9)*words.length)};
    }
    return data;
}
