// The same periodic traffic coordinates drive rendering and the fixed-step
// collision test. A rear or off-camera ambulance is still a valid pickup.
const skyHeights=[19,34,64,88],laneRates=[29,41,20,19,48,16];
const laneSample={},contactLane={};
function sampleLane(l,lane,along,j,base){
    const line=j+along*8,dir=j%2?1:-1;
    // One return lane runs at normal cruising height on every avenue.
    const rescue=j===7;
    const kind=rescue?4:Math.floor(hash(lane,line,204)*6);
    const spacing=kind===4 || quality!==1?400:800;
    const t=hash(lane,line,35)*spacing+time*dir*(laneRates[kind]+hash(lane,line,37)*4);
    l.path=lane*100+dir*(rescue?3.5:6);
    l.y=(rescue?82.3:skyHeights[j>>1]+along*9)+.18*Math.sin(t*.1);
    l.at=t-spacing*Math.round((t-base)/spacing);
    l.t=t;l.kind=kind;l.dir=dir;l.spacing=spacing;
}
const rescue={last:-10,repair:0,critical:0,touching:false,markers:[],count:0};
function ambulanceContact(x,y,z,along){
    const dy=pos.y-y;
    if(dy< -1.32 || dy>2.65 || Math.abs(pos.x-x)>7 || Math.abs(pos.z-z)>7)return false;
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    for(const [offset,r,h] of hullSections){
        if(dy<-.55-h || dy>1.92+h)continue;
        const dx=pos.x+offset*sn-x,dz=pos.z-offset*cs-z;
        const side=Math.max(0,Math.abs(along?dx:dz)-1.34);
        const end=Math.max(0,Math.abs(along?dz:dx)-3.28);
        if(side*side+end*end<(r+(career.body===2?.18:0))**2)return true;
    }
    return false;
}
function touchingMedic(){
    for(let along=0;along<2;along++){
        const axis=along?pos.x:pos.z,base=along?pos.z:pos.x;
        const lane=Math.round(axis/100);
        if(Math.abs(axis-lane*100)>13)continue;
        for(let j=0;j<8;j++){
            // Reject other lanes before computing their traffic phase or bob.
            const y=j===7?82.3:skyHeights[j>>1]+along*9;
            if(pos.y<y-1.5 || pos.y>y+2.83)continue;
            if(j!==7 && Math.floor(hash(lane,j+along*8,204)*6)!==4)continue;
            const l=contactLane;
            sampleLane(l,lane,along,j,base);
            if(l.kind!==4 || Math.abs(l.at-base)>7)continue;
            if(ambulanceContact(along?l.path:l.at,l.y,along?l.at:l.path,along))return true;
        }
    }
    return false;
}
function serviceHull(){
    if(career.hp<=0){
        if(cityPatrol.target)endChase(cityPatrol,true);
        if(paused)return; // A story failure has already restored the parked hull.
        stopMotion();release();career.hp=50;rescue.critical=time+1.6;
        notify('Аварийный ремонт  ·  50 HP');save();
    }
    const contact=touchingMedic();
    if(contact && !rescue.touching && career.hp<100 && time-rescue.last>=6){
        const gain=Math.min(35,100-career.hp);
        career.hp+=gain;rescue.last=time;rescue.repair=gain;
        soundFX('escape');notify('Скорая  ·  +'+gain+' HP');save();
    }
    rescue.touching=contact;
}
function recordMedic(x,y,z){
    const i=rescue.count++;
    const p=rescue.markers[i]||(rescue.markers[i]=new T.Vector3());
    p.set(x,y+3.45,z);
}
const crossPosition=new T.Vector3();
function drawHealth(w,h){
    const hp=career.hp,healing=time-rescue.last<1.6;
    const x=Math.round(w*.04),y=Math.round(h*.36);
    const color=healing?'#96ffbf':hp<=30?'#ff667a':hp<=55?'#ffca74':'#6ff6c5';
    g.save();
    g.fillStyle='#04121ee6';g.fillRect(x-4,y-15,105,24);
    g.font='800 11px system-ui';g.fillStyle=color;g.textAlign='left';
    g.fillText('HP   '+hp+(healing?'   +'+rescue.repair:''),x,y-3);
    g.fillStyle='#394454';g.fillRect(x,y+2,96,3);g.fillStyle=color;g.fillRect(x,y+2,.96*hp,3);
    if(hp<100 && time-rescue.last>=6){
        let near=130,medic;
        for(let i=0;i<rescue.count;i++){
            const p=rescue.markers[i],d=p.distanceTo(pos);
            if(d>=near || Math.abs(p.y-pos.y)>35)continue;
            crossPosition.copy(p).project(camera);
            if(crossPosition.z>1 || Math.abs(crossPosition.x)>.87 || Math.abs(crossPosition.y)>.58)continue;
            if(lineOfSight(pos,p)){near=d;medic=p}
        }
        if(medic){
            const p=crossPosition.copy(medic).project(camera);
            const x=(p.x+1)*w*.5,y=(1-p.y)*h*.5;
            g.translate(x,y-8);g.fillStyle='#002727f2';g.fillRect(-10,-10,20,20);
            g.fillStyle='#74ffb2';g.fillRect(-2,-7,4,14);g.fillRect(-7,-2,14,4);
            if(near>19){
                const dy=Math.round(medic.y-pos.y-2.7);
                g.fillStyle='#00171df2';g.fillRect(-32,-27,64,17);
                g.fillStyle='#9fffd1';g.textAlign='center';
                g.fillText(Math.round(near)+' м'+(Math.abs(dy)>1?' '+(dy>0?'↑':'↓')+Math.abs(dy):''),0,-15);
            }
        }
    }
    g.restore();
}
