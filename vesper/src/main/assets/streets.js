// Street cameras borrow the current neighbourhood while flight physics stays paused.
let observing=false,streetAngle=0,streetYaw=0,streetPitch=0,streetPointer;
let corner;
function nextAngle(){
    streetAngle=(streetAngle+1)%3;
    streetYaw=streetPitch=0;
}
$('street').onclick=()=>{
    if(!paused || flight)return;
    if(run){freeFlight();suspendFlight()}
    const i=Math.round(pos.x/100),j=Math.round(pos.z/100)-1;
    for(const [dx,dz] of offsets){
        corner=block(i+dx,j+dz);
        if(!corner.water)break;
    }
    observing=true;patrolRoot.visible=false;patrolLight(null);
    streetAngle=-1;nextAngle();
    $('menu').hidden=true;
    document.body.classList.add('observing');
    craft.visible=ring.visible=false;
    prev=performance.now();
};
$('angle').onclick=nextAngle;
$('leaveStreet').onclick=resumeFlight;
function leaveObservation(){
    if(!observing)return;
    observing=false;streetPointer=null;
    document.body.classList.remove('observing');
    followSnap=true;
}
window.addEventListener('pointerdown',e=>{
    if(observing && !e.target.closest('button'))streetPointer=e;
});
window.addEventListener('pointermove',e=>{
    if(!observing || !streetPointer || streetPointer.pointerId!==e.pointerId)return;
    streetYaw+=(streetPointer.clientX-e.clientX)*.005;
    streetPitch=clamp(streetPitch+(e.clientY-streetPointer.clientY)*.005,-1.2,1.2);
    streetPointer=e;
});
function releaseStreet(e){
    if(streetPointer && e.pointerId===streetPointer.pointerId)streetPointer=null;
}
window.addEventListener('pointerup',releaseStreet);
window.addEventListener('pointercancel',releaseStreet);
function observeStreet(dt){
    time+=Math.min(.25,dt);
    const {x,z}=corner;
    if(streetAngle===0)camera.position.set(x-34.6,13.66,z+24);
    if(streetAngle===1)camera.position.set(x-50,9.4,z+18);
    if(streetAngle===2)camera.position.set(x-50,30,z+36);
    const yaw=[-.09,.06,.36][streetAngle]+streetYaw;
    const pitch=[.025,.014,-.34][streetAngle]+streetPitch;
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    sky.position.copy(camera.position);
    vehicles();renderCity(dt);
}
