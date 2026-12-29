const panel=$('panel'),terminal=$('terminal');
let garageOpen=false,noticeUntil=0;
function notify(text){
    $('notice').textContent=text;$('notice').hidden=false;noticeUntil=time+1.35;
}
const prices=[120,240,400];
function openTerminal(garage=false){
    suspendFlight();
    $('menu').hidden=true;
    terminal.hidden=false;document.body.classList.add('in-panel');
    garageOpen=garage;
    drawTerminal();
}
function action(html,style,fn){
    const button=document.createElement('button');
    button.className=style;
    button.innerHTML=html;
    button.onclick=fn;
    panel.appendChild(button);
    return button;
}
function drawTerminal(){
    $('bodies').classList.toggle('chosen',!garageOpen);
    $('garage').classList.toggle('chosen',garageOpen);
    $('balance').textContent=career.credits+' кр.';
    panel.replaceChildren();
    const locked=!!cityPatrol.target;
    if(garageOpen){
        for(const [key,name,unit,stat] of [
            ['motor','Двигатель','км/ч',n=>(58+7*n)*3.6],
            ['brakes','Тормоза','м/с²',n=>(90+30*n)*ratio()],
            ['vertical','Подъёмники','м/с',n=>35+8*n]
        ]){
            const level=career[key],price=prices[level];
            const desc=Math.round(stat(level))+(price?' → '+Math.round(stat(level+1)):'')+' '+unit;
            const btn=action('<em>'+(price?price+' кр.':'МАКС.')+'</em><strong>'+name+' · '+level+'/3</strong><span>'+desc+'</span>','',()=>{
                if(cityPatrol.target || !price || career.credits<price)return;
                career.credits-=price;career[key]++;save();drawTerminal();
            });
            btn.disabled=locked || !price || career.credits<price;
        }
    }else{
        bodies.forEach((b,i)=>{
            const selected=i===career.body;
            const btn=action('<em>'+b.kg+' кг</em><strong>'+b.name+(selected?'　✓':'')+'</strong><span>'+b.description+'</span>',
                selected?'chosen':'',()=>{
                    if(cityPatrol.target)return;
                    career.body=i;fitBody();save();drawTerminal();
                });
            btn.style.setProperty('--paint',b.paint);
            btn.setAttribute('aria-pressed',selected);btn.disabled=locked;
        });
    }
    const tip=locked?'Настройки доступны после погони.':garageOpen?'Зарабатывай на финишах, заносах и отрывах.':'Смена корпуса бесплатна. Улучшения общие.';
    panel.insertAdjacentHTML('beforeend','<p>'+tip+'</p>');
    $('mapCaption').innerHTML='<small>VESPER　/　0'+(career.body+1)+'</small><strong>'+activeHull().name+
        '　·　'+activeHull().kg+' кг</strong>Тормозной путь со 150 км/ч　'+(Math.pow(150/3.6,2)/(2*brakeForce()*ratio())).toFixed(1)+' м';
    showroom();
}
// Render the equipped hull into the garage using the current WebGL context.
let showroomScene,showroomCar,showroomCamera,spin=-.87;
const map=$('map');
function showroom(){
    if(terminal.hidden)return;
    if(!showroomScene){
        showroomScene=new T.Scene();
        showroomScene.background=new T.Color(0x0b1725);
        showroomCamera=new T.PerspectiveCamera(33,1,.1,80);
        showroomCar=new T.Mesh(craft.geometry,hangarPaint);
        showroomScene.add(showroomCar);
        const deck=new T.GridHelper(40,40,0x245455,0x183342);
        deck.position.y=-1;showroomScene.add(deck);
        const base=new T.Mesh(new T.RingGeometry(4.29,4.34,96),new T.MeshBasicMaterial({color:0x74ffe3,side:T.DoubleSide}));
        base.rotation.x=-Math.PI/2;base.position.y=-.94;showroomScene.add(base);
    }
    const w=map.clientWidth,h=map.clientHeight;
    map.width=w*2;map.height=h*2;
    showroomCar.geometry=craft.geometry;showroomCar.rotation.y=spin;
    showroomCamera.aspect=w/h;
    const dist=Math.max(11,14*h/w);
    showroomCamera.position.set(0,dist*.4,dist);
    showroomCamera.lookAt(0,-.8,0);showroomCamera.updateProjectionMatrix();
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    const sw=Math.min(size.x,Math.floor(size.y*w/h)),sh=Math.round(sw*h/w);
    renderer.setRenderTarget(null);
    renderer.setViewport(0,0,sw,sh);
    renderer.render(showroomScene,showroomCamera);
    map.getContext('2d').drawImage(renderer.domElement,0,size.y-sh,sw,sh,0,0,map.width,map.height);
    presentViewport();
}
let dragX;
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);dragX=e.clientX};
map.onpointermove=e=>{
    if(!map.hasPointerCapture(e.pointerId))return;
    spin+=(e.clientX-dragX)*.016;dragX=e.clientX;showroom();
};
window.addEventListener('resize',showroom);
$('dispatch').onclick=$('desk').onclick=$('bodies').onclick=()=>openTerminal();
$('garage').onclick=()=>openTerminal(true);
$('close').onclick=resumeFlight;
$('backView').onpointerdown=e=>{
    if(paused)return;
    $('backView').setPointerCapture(e.pointerId);lookBack=true;
};
$('backView').onlostpointercapture=()=>lookBack=false;
// Offer an entry cue roughly one second before the next grid crossing.
function approachTurn(){
    if(lesson.active || speed<24 || motion.held || motion.burst || Math.abs(motion.slip)>.25)return false;
    const axis=Math.round(yaw/(Math.PI/2))*Math.PI/2;
    if(Math.abs(yaw-axis)>.16)return false;
    const dx=Math.round(Math.sin(axis)),dz=-Math.round(Math.cos(axis));
    const across=dx?pos.z:pos.x;
    if(Math.abs(across-100*Math.round(across/100))>10)return false;
    const along=pos.x*dx+pos.z*dz;
    const remaining=Math.ceil(along/100)*100-along;
    return remaining/speed>.76 && remaining/speed<1.32;
}
let signalHeight=0;
// Preserve the instrument nodes and their layout as speed and range change.
function instrument(id,value){
    const node=$(id);
    if(node.textContent!==value)node.textContent=value;
}
if(window.ResizeObserver)new ResizeObserver(entries=>{
    signalHeight=entries[0].target.offsetHeight;
}).observe($('signal'));
function cockpit(w,h){
    const c=cityPatrol,active=!!c.target;
    if(!lesson.active)drawHealth(w,h);
    const slip=Math.abs(motion.slip);
    const ready=motion.meters>=slideGoal && !motion.broken && (!lesson.active || lesson.stage===4);
    const hit=motion.hit;
    if(hit>.05 || c.lock>0){
        g.strokeStyle='rgba(255,60,55,'+Math.max(hit,c.lock*.55)+')';g.lineWidth=16;g.strokeRect(0,0,w,h);
    }
    if(active){
        const lost=c.lost;
        markCordon(c,w,h);markFlanker(c,w,h);
        const l=Math.min(170,w*.24),y=h*.237;
        g.fillStyle='#061320db';g.fillRect(w*.04-4,y-15,l+8,29);
        g.fillStyle=lost?'#7bffe0':'#ffb8a7';g.font='800 11px system-ui';g.textAlign='left';
        const text=lost?'В УКРЫТИИ  '+Math.max(0,3.1-lost).toFixed(1)+' с':c.lock?'ЗАХВАТ  '+Math.ceil(c.lock*100)+'%':'ОТРЫВ  '+Math.round(c.range)+' / 155 м';
        g.fillText(text,w*.04,y);
        g.fillStyle='#394454';g.fillRect(w*.04,y+5,l,3);
        g.fillStyle=c.lock && !lost?'#ff4666':'#76ffe6';
        g.fillRect(w*.04,y+5,l*(lost?lost/3.1:c.lock||c.range/155),3);
    }
    if(c.wave && c.wave<3 || c.speeding>.1){
        const progress=c.wave?c.exposure/waves[c.wave].at:c.speeding/3.25;
        const span=Math.min(118,w*.18),y=h*.05+(signalHeight || 46);
        g.fillStyle='#16243d';g.fillRect((w-span)/2,y,span,3);
        g.fillStyle=c.lost?'#85ffdd':'#ff6576';g.fillRect((w-span)/2,y,span*Math.min(1,progress),3);
    }
    if(motion.slide>.12 || motion.burst>0){
        const span=Math.min(152,w*.22),x=w*.04+span*.5,y=h*.46;
        g.fillStyle='#04121ce6';g.fillRect(x-span*.5-6,y-16,span+12,26);
        g.fillStyle=motion.broken?'#ff978f':ready?'#ffe684':'#77fff4';
        g.textAlign='center';g.font='900 12px system-ui';
        g.fillText(motion.burst>0?'РЫВОК':motion.broken?'СБИТО':Math.round(slip*180/Math.PI)+'°　/　'+Math.floor(motion.meters)+' м',x,y);
        g.fillRect(x-span*.5,y+5,span*Math.min(1,motion.burst>0?motion.burst/1.45:motion.meters/slideGoal),3);
    }
    if(time-lastHud<.065)return;
    lastHud=time;
    const signal=$('signal');
    signal.classList.toggle('wanted',active);
    const nearby=c.nearest && c.range<175;
    const scanning=c.speeding>.1;
    instrument('waveLabel',active?'ВОЛНА '+c.wave+' / 3　·　×'+c.crew.length:
        scanning?'СКАНЕР　150':c.rest?'ОТБОЙ':nearby?'ПАТРУЛЬ　'+Math.round(c.range)+' м':
        activeHull().name.toUpperCase()+'　'+activeHull().kg+' кг');
    instrument('waveStatus',active?waves[c.wave-1].name.toUpperCase():
        scanning?'СБРОСЬ ГАЗ':c.rest?Math.ceil(c.rest)+' с':nearby?'ЛИМИТ　150':career.credits+' кр.');
    instrument('altimeter','ВЫСОТА '+Math.round(pos.y)+' М');
    instrument('velocity',(speed<-.1?'R  ':'')+Math.round(groundSpeed()*3.6));
    $('drift').classList.toggle('ready',ready);
    const entry=approachTurn();
    $('drift').classList.toggle('entry',entry);
    const tip=entry?'Вход в поворот':motion.broken?'Отпусти и повтори':ready?'Рывок · отпусти':lesson.active && lesson.stage===3?'Продолжай держать':motion.held?'До рывка  '+Math.ceil(slideGoal-motion.meters)+' м':'Держи в повороте';
    if($('driftTip').textContent!==tip)$('driftTip').textContent=tip;
}
