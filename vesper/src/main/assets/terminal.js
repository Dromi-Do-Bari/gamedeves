const panel=$('panel'),terminal=$('terminal');
let preview=0, garageOpen=false;
function openTerminal(garage=false){
    if(flight)return;
    suspendFlight();
    $('menu').hidden=true;
    terminal.hidden=false;document.body.classList.add('in-panel');
    garageOpen=garage;
    preview=career.selected;
    drawTerminal();
}
function drawTerminal(){
    $('tracks').classList.toggle('chosen',!garageOpen);
    $('garage').classList.toggle('chosen',garageOpen);
    $('balance').textContent=career.credits+' кр.';
    panel.replaceChildren();
    if(garageOpen)showGarage();
    else showTracks();
    drawChart();
}
function action(html,style,fn){
    const button=document.createElement('button');
    button.className=style;
    button.innerHTML=html;
    button.onclick=fn;
    panel.appendChild(button);
    return button;
}
function showGarage(){
    const locked=run && ['countdown','run','outro','wreck'].includes(run.phase);
    $('mapCaption').innerHTML='Vesper S–01<strong>Победы　'+career.wins+'</strong>Финиши　'+career.finishes;
    for(const item of equipment){
        const level=career[item.key],price=prices[level];
        const description=Math.round(item.stat(level))+(price?' → '+Math.round(item.stat(level+1)):'')+' '+item.unit;
        const btn=action('<em>'+(price?price+' кр.':'МАКС.')+'</em><strong>'+item.name+' · '+level+'/3</strong><span>'+description+'</span>','',()=>{
            if(upgrade(item.key)){save();drawTerminal()}
        });
        btn.disabled=locked || !price || career.credits<price;
    }
    panel.insertAdjacentHTML('beforeend',locked?'<p>Улучшения доступны между заездами.</p>':'<p>Нажмите на улучшение для покупки. В спринте действует заводская настройка.</p>');
}
function showTracks(){
    for(const t of courses){
        const id=seed+'-'+t.index,medal=career.medals[id];
        const open=career.bests[id+'-open'];
        action('<em>'+raceTime(career.bests[id])+(open?'<small>Город '+raceTime(open)+'</small>':'')+'</em><small>0'+(t.index+1)+'　'+t.difficulty+
            (medal?'　/　'+medal+' место':'')+'</small><strong>'+t.name+'</strong>',preview===t.index?'short':'',()=>{
                preview=t.index;drawTerminal();
            });
    }
    action(run && run.phase==='run'?'Прервать заезд и начать новый':'На старт　→','primary',()=>beginRace(preview));
}
function drawChart(){
    const map=$('map'),c=map.getContext('2d'),w=map.clientWidth,h=map.clientHeight;
    map.width=w*2;map.height=h*2;c.scale(2,2);
    if(garageOpen){drawCar(c,w,h);return}
    const t=courses[preview],pts=t.points;
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
    const midX=(Math.min(...xs)+Math.max(...xs))/2;
    const scale=Math.min((w-42)/(Math.max(...xs)-Math.min(...xs)),(h-92)/-Math.min(...zs));
    const x=a=>w/2+scale*(a-midX),z=a=>h-74+scale*a;
    for(let i=0;i<w;i+=17)for(let j=0;j<h;j+=17){
        c.fillStyle=(i+j)%3?'#102740':'#132d48';c.fillRect(i,j,14,14);
    }
    c.beginPath();
    const p=new T.Vector3();
    for(let d=0;d<=t.length;d+=8){t.sample(d,0,0,p);c.lineTo(x(p.x),z(p.z))}
    c.strokeStyle='#7dffef';c.lineWidth=3;c.shadowBlur=10;c.shadowColor='#12afa5';c.stroke();c.shadowBlur=0;
    c.strokeStyle='#ffae48';c.lineWidth=2;
    for(const hall of t.halls){
        t.sample(hall.d,0,0,p);
        c.strokeRect(x(p.x)-4,z(p.z)-4,8,8);
    }
    for(const gate of t.gates){
        t.sample(gate.d,0,0,p);
        c.fillStyle=gate.hazard?'#ff466e':'white';c.fillRect(x(p.x)-2,z(p.z)-2,4,4);
    }
    for(const end of [0,pts.length-1]){
        c.fillStyle=end?'#ffca65':'white';
        c.beginPath();c.arc(x(pts[end][0]),z(pts[end][2]),5,0,Math.PI*2);c.fill();
    }
    $('mapCaption').innerHTML=t.district+'<strong>'+t.name+'</strong>'+(t.length/1000).toFixed(2)+' км　/　'+t.corners.length+' поворотов';
}
function drawCar(c,w,h){
    // Pixel-art side profile of the S–01.
    const u=Math.min(w/82,(h-70)/36);
    c.translate(w/2,(h-65)/2);c.scale(u,u);
    function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
    const mint='#70ffee',metal='#617c99',dark='#0a1126',red='#ff5385';
    for(let i=-16;i<=16;i+=4)rect(-38,i,76,.14,'#204052');
    for(let i=-36;i<=36;i+=4)rect(i,-16,.14,32,'#204052');
    c.shadowBlur=12;c.shadowColor=mint;
    rect(-24,10,13,1,mint);rect(14,10,12,1,mint);c.shadowBlur=0;
    rect(-28,0,57,6,dark);rect(-26,-6,16,7,metal);rect(-23,-5,12,6,dark);
    rect(-11,-6,22,6,metal);rect(-8,-9,16,5,metal);rect(-6,-8,13,4,'#47a3c2');
    rect(-5,-7,7,4,'#184668');rect(3,-8,1,6,dark);rect(7,-6,4,3,mint);
    rect(10,-4,5,3,metal);rect(-29,-2,49,6,'#bec9d7');rect(19,-1,10,5,'#beccdd');
    rect(-30,1,61,4,metal);rect(-29,4,58,2,dark);rect(-9,0,15,4,'#ef566f');
    rect(-8,-1,2,6,'#fb9571');rect(-14,3,31,1,dark);
    for(const x of [-25,13]){
        rect(x+2,1,10,8,dark);rect(x,3,14,5,dark);rect(x+2,4,10,2,metal);
        rect(x+4,4,6,1,mint);rect(x+1,8,12,1,mint);
    }
    rect(-31,-1,5,2,red);rect(25,0,6,1,mint);rect(-28,-9,1,7,metal);rect(-28,-10,1,1,red);
}
$('dispatch').onclick=$('desk').onclick=$('tracks').onclick=()=>openTerminal();
$('garage').onclick=()=>openTerminal(true);
$('close').onclick=resumeFlight;
window.addEventListener('resize',()=>{if(!terminal.hidden)drawChart()});
function closeTerminal(){resumeFlight()}
let noticeUntil=0;
function notify(text){
    $('notice').textContent=text;$('notice').hidden=false;noticeUntil=time+1.25;
}
$('skip').onclick=skipScene;
$('nitro').onpointerdown=useBoost;
$('backView').onpointerdown=e=>{
    if(paused)return;
    $('backView').setPointerCapture(e.pointerId);lookBack=true;
};
$('backView').onlostpointercapture=()=>lookBack=false;
$('free').onclick=$('roam').onclick=freeFlight;
$('again').onclick=$('replay').onclick=()=>beginRace(career.selected,true);
$('forward').onclick=()=>beginRace((career.selected+1)%courses.length);
$('choose').onclick=()=>openTerminal(true);
function showResult(){
    const r=run;
    $('flag').textContent=r.track.name.toUpperCase()+(r.shortcut?'   /   СВОЙ ПУТЬ':'')+'     /     '+Math.round(r.finalD)+' М';
    $('outcome').textContent=r.caught?'Патруль настиг тебя':placeNames[r.place-1];
    $('split').textContent=r.caught?'Уходи от захвата на нитро.':raceTime(r.clock)+'   ·   '+(r.record?'Личный рекорд':'Лучшее  '+raceTime(r.best));
    $('prize').textContent='+'+r.paid+' кр.    /    Баланс  '+career.credits+' кр.'+
        (r.wrecks?'    /    Аварии  '+r.wrecks:'');
}
function displayRace(w,h){
    const r=run;
    if(cinemaActive()){
        if(r.phase==='wreck'){
            $('titles').hidden=true;
            $('caption').textContent=r.shot>.98?'Разрушение корпуса     /     +1,65 с':'';
            return;
        }
        const intro=r.phase==='intro';
        $('titles').hidden=!intro || r.shot>1.85;
        $('caption').textContent=intro?(r.shot<1.85?'':r.track.radio[r.shot<3.65?0:r.shot<5.12?1:2]):
            r.caught?'Двигатели заглушить. Вы окружены.':r.place===1?'Первый на линии. Патруль отстал.':'Сектор пройден. Преследование снято.';
        return;
    }
    if(r.phase==='result')return;
    const pct=clamp(routeProgress(r),0,1);
    g.save();
    g.fillStyle='#061522bd';g.fillRect(0,0,w,4);g.fillStyle='#69ffe7';g.fillRect(0,0,w*pct,4);
    g.textAlign='center';g.shadowBlur=6;g.shadowColor='#000';
    if(r.phase==='countdown' || (r.phase==='run' && r.clock<.6)){
        g.fillStyle='#fdffff';g.font='italic 1000 '+Math.round(h*.16)+'px system-ui';
        g.fillText(r.phase==='run'?'ГАЗ':Math.max(1,3-Math.floor(r.shot/.7)),w/2,h*.46);
    }
    if(r.phase==='run'){
        const c=nextCorner(r.track,r.d),dist=c?c.d-r.d:Infinity;
        const gate=r.track.gates[r.next];
        const alarm=r.locks>.1;
        if(r.active){
            // Reflect approaching strobes on the edge of the cockpit.
            if(r.gap<21){
                const opacity=(1-r.gap/21)*(.22+.13*Math.cos(time*16));
                const light=g.createLinearGradient(0,h,0,h*.6);
                light.addColorStop(0,Math.sin(time*16)>0?'#e71642':'#1475fc');
                light.addColorStop(1,'transparent');
                g.globalAlpha=opacity;g.fillStyle=light;
                g.fillRect(0,h*.6,w,h*.4);g.globalAlpha=1;
            }
            const x=.04*w,y=.27*h,length=Math.min(158,w*.22);
            g.fillStyle='#050e1dd9';g.fillRect(x-5,y-17,length+10,30);
            g.fillStyle=alarm?'#ff577d':'#ffb9ab';g.textAlign='left';g.font='bold '+clamp(h*.032,10,16)+'px system-ui';
            g.fillText((alarm?'ЗАХВАТ  '+Math.round(r.locks*100)+'%':'ПАТРУЛЬ  '+Math.round(r.gap)+' М'),x,y);
            g.fillStyle='#833344';g.fillRect(x,y+5,length,3);
            g.fillStyle='#ff5379';g.fillRect(x,y+5,length*r.locks,3);
        }
        let cue='';
        const entry=r.track.halls[r.hall];
        if(r.open){if(!lookBack && r.clock>.6)showDestination(r,w,h)}
        else if(entry && entry.front-r.d<155 && !r.entered){
            const danger=Math.abs(r.side)>clearSide || Math.abs(r.up)>clearUp;
            cue=(danger?'К ЦЕНТРУ!':'ПРОЛЁТ')+'   '+Math.ceil(entry.front-r.d)+' М';
            if(danger)g.shadowColor='#ff341b';
        }else if(r.raid && !r.raid.retreat)cue='ТАРАН   ·   ЖМИ НИТРО';
        else if(r.alert>0)cue='ПАТРУЛЬ НА ХВОСТЕ';
        else if(dist<145 && dist>0)cue=(c.sign>0?'ВПРАВО  →':'←  ВЛЕВО')+'   '+Math.ceil(dist)+' М';
        else if(!r.cut && gate && gate.hazard && gate.d-r.d<155)cue='ЗАСЛОН   ↑   '+Math.ceil(gate.d-r.d)+' М';
        else if(r.draft)cue='В ПОТОКЕ   +12% / С';
        if(r.open && !lookBack && r.alert>0)cue='ПАТРУЛЬ НА ХВОСТЕ';
        if(cue){
            g.textAlign='center';g.font='800 '+clamp(h*.034,11,19)+'px system-ui';
            g.fillStyle='#ffe793';g.fillText(cue,w/2,h*.261);
        }
        if(r.hit>.08){g.strokeStyle='rgba(255,60,55,'+r.hit+')';g.lineWidth=16;g.strokeRect(0,0,w,h)}
    }
    g.restore();
    if(time-lastHud<.055)return;
    lastHud=time;
    $('route').innerHTML='<small>'+r.place+' / 4　·　'+Math.round(pct*100)+'%</small>'+(r.clock?raceTime(r.clock):'0:00.00');
    const detail=r.open?'ВЫСОТА '+Math.round(pos.y)+' М':Math.ceil((1-pct)*r.track.length)+' М ДО ФИНИША';
    $('info').innerHTML='<small>'+detail+'</small><strong>'+Math.round(speed*3.6)+'</strong> км/ч';
    $('charge').textContent=Math.floor(r.charge)+'%';
    $('nitro').style.setProperty('--charge',r.charge+'%');
    $('nitro').classList.toggle('empty',r.charge<40);
}
