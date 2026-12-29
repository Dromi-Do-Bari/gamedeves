// The same control points drive the miniature maps and the flight path.
let gridReturn=false,routeChoice=0;
function chooseRoute(index){
    routeChoice=index;
    for(const [i,button] of [...$('routes').children].entries())
        button.setAttribute('aria-pressed',i===index);
}
function openGrid(){
    if(radio.home || lesson.active || observing || cityPatrol.target || photo.active || !terminal.hidden)return;
    gridReturn=paused;
    suspendFlight();
    $('menu').hidden=true;$('championship').hidden=false;
    const container=$('routes');
    container.replaceChildren();
    for(const track of courses){
        const {index,points}=track,button=document.createElement('button');
        const record=career.bests[seed+'-'+index];
        const max=Math.max(...points.map(p=>p[0])),min=Math.min(...points.map(p=>p[0]));
        const map=points.map(([x,y,z])=>[7-z*186/-points.at(-1)[2],9+(max-x)*52/(max-min)]);
        const color=['#66fff0','#ff6d98','#ffa544'][index],end=map.at(-1);
        button.innerHTML='<small>0'+(index+1)+'　/　'+track.district+'　·　'+(track.length/1000).toFixed(2)+' км</small>'+
            '<svg viewBox="0 0 200 70" fill="none" stroke-linejoin="round" stroke-linecap="round">'+
            '<polyline points="'+map.join(' ')+'" stroke="#0c0a23" stroke-width="9"/>'+
            '<polyline points="'+map.join(' ')+'" stroke="'+color+'" stroke-width="4"/>'+
            '<circle cx="7" cy="'+map[0][1]+'" r="5" fill="#14102b" stroke="white" stroke-width="3"/>'+
            '<rect x="'+(end[0]-5)+'" y="'+(end[1]-5)+'" width="10" height="10" fill="#ecff51"/></svg>'+
            '<strong>'+track.name.toUpperCase()+'</strong><span>'+track.difficulty+'　·　'+
            (record?'Рекорд '+raceTime(record):'Победа от '+(220+index*35)+' кр.')+'</span>';
        button.onclick=()=>chooseRoute(index);
        container.appendChild(button);
    }
    chooseRoute(career.selected);raceMusic.badge();mixDrive(true);
}
function closeGrid(){
    $('championship').hidden=true;
    if(gridReturn)suspendFlight();
    else resumeFlight();
}
function showResult(){
    const r=run;
    radio.result(r);
    $('raceName').textContent=r.track.name.toUpperCase()+'　/　'+r.track.district;
    $('rank').textContent=r.caught?'Перехват':placeNames[r.place-1];
    $('prize').textContent=r.caught?'Патруль закрыл коридор':raceTime(r.clock)+'　+ '+r.paid+' кр.';
    $('record').textContent=r.caught?'Заряжай нитро за соперником. Рывок сбивает захват.':
        (r.record?'Новый рекорд!':'Лучшее время　'+raceTime(r.best))+(r.clean?'　·　Чистый заезд +50':'');
}
$('races').onclick=()=>cityPatrol.target?notify('Сначала уйди от патруля'):openGrid();
$('raceMenu').onclick=$('routeMenu').onclick=openGrid;
$('cancelGrid').onclick=closeGrid;
$('raceNow').onclick=()=>beginRace(routeChoice);
$('garageExit').onclick=$('leaveRace').onclick=freeFlight;
$('restart').onclick=$('again').onclick=()=>beginRace(career.selected,true);
$('skip').onclick=skipScene;
$('nitro').onpointerdown=useBoost;
const acid='#ecff43',aqua='#62ffed',berry='#ff2066',pitchBlack='#0e0820';
// A hand-set title card in screen space. Keep the typography at UI
// resolution while the underlying camera can switch pixel densities.
function headline(text,x,y,size,fill,limit,angle=-.05){
    g.save();
    g.translate(x,y);g.rotate(angle);g.transform(1,0,-.24,1,0,0);
    g.textAlign='left';g.font='1000 '+size+'px system-ui';g.lineJoin='round';
    g.scale(Math.min(1,limit/g.measureText(text).width),1);
    g.strokeStyle=pitchBlack;g.lineWidth=size*.165;
    g.strokeText(text,0,0);
    g.strokeStyle=berry;g.lineWidth=size*.054;
    g.strokeText(text,.028*size,.046*size);
    g.fillStyle=fill;g.fillText(text,0,0);
    g.restore();
}
function tag(text,x,y,width,size,color=acid,bg=pitchBlack){
    g.save();g.translate(x,y);g.transform(1,0,-.14,1,0,0);
    g.fillStyle=bg;g.fillRect(-width*.5,-size,width,size*1.95);
    g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';
    g.font='900 '+size+'px system-ui';g.fillText(text,0,0,width-10);
    g.restore();
}
function titles(r,w,h){
    const t=r.shot,intro=r.phase==='intro',i=r.track.index;
    const bar=Math.floor(h*.064);
    g.fillStyle=pitchBlack;g.fillRect(0,0,w,bar);g.fillRect(0,h-bar,w,bar);
    g.fillStyle=acid;
    for(let k=0;k<6;k++)g.fillRect(w*.044+k*10,h*.03,6,2);
    g.font='bold '+Math.max(9,h*.027)+'px monospace';g.textAlign='right';
    g.fillText('VESPER    /    0'+(i+1)+'   +   '+r.track.district,w*.958,h*.042);
    if(!intro){
        headline(r.caught?'ПЕРЕХВАТ':placeNames[r.place-1].toUpperCase(),w*.052,h*.84,h*.144,r.caught?'#fff':acid,w*.66);
        return;
    }
    const slide=1-Math.min(1,t/.36);
    if(t<1.85){
        g.translate(-w*.54*slide**3,0);
        const x=w*.045,y=h*.885;
        g.save();g.translate(x,y);g.rotate(-.07);g.transform(1,0,-.24,1,0,0);
        g.fillStyle=berry;g.fillRect(-6,h*-.048,w*.51,h*.064);
        g.fillStyle=pitchBlack;g.fillRect(-7,h*.025,w*.4,h*.014);
        for(let j=1;j<=4;j++)g.fillRect(w*(.51+.015*j),-h*.048,w*.009,h*.064);
        g.restore();
        tag('ЗАЕЗД  0'+(i+1)+'   /   '+(r.track.length/1000).toFixed(2)+' КМ',x+.108*w,h*.683,.214*w,h*.032,pitchBlack,acid);
        headline(r.track.name.toUpperCase(),x,y,h*.158,'#fffbea',w*.49,-.07);
    }else if(t<3.65){
        tag('ТВОЯ МАШИНА',w*.131,h*.67,w*.17,h*.033,pitchBlack,aqua);
        headline(activeHull().name.toUpperCase(),w*.046,h*.844,h*.154,'white',w*.45);
    }else if(t<5.12){
        tag('СОПЕРНИК   /   0'+(i+1),w*.157,h*.68,w*.209,h*.033,pitchBlack,acid);
        headline(['ОСА','ФАНТОМ','ГРОМ'][i],w*.05,h*.85,h*.158,acid,w*.37);
    }else{
        tag('04 ПИЛОТА   /   01 ПОБЕДИТЕЛЬ',w*.5,h*.153,w*.326,h*.037,acid);
    }
}
function displayRace(w,h){
    const r=run,u=r.shot;
    lastHud=time;
    g.save();
    if(cinemaActive())titles(r,w,h);
    else if(r.phase!=='result')drawRaceHud(r,u,w,h);
    if(r.investigation)radio.raceHud(r,w,h);
    g.restore();
}
function drawRaceHud(r,u,w,h){
    const size=Math.max(11,h*.036);
    const launched=r.phase==='run',counting=r.phase==='countdown';
    if(r.hit>.08 && launched){
        g.strokeStyle='rgba(255,32,89,'+r.hit*.82+')';g.lineWidth=28*r.hit;g.strokeRect(0,0,w,h);
    }
    // Place, time and the other pilots on the same ribbon of distance.
    headline(r.place+' / 4',.041*w,.141*h,h*.115,acid,.165*w);
    tag(raceTime(r.clock),.103*w,h*.207,.132*w,size,'white');
    const x=w*.27,l=w*.46,y=h*.07;
    g.fillStyle=pitchBlack;g.fillRect(x-2,y-2,l+4,7);
    g.fillStyle='#755f90';g.fillRect(x,y,l,3);
    g.fillStyle=aqua;g.fillRect(x,y,l*r.d/r.track.length,3);
    for(let i=0;i<3;i++){
        g.fillStyle=['#ff9541','#ff3588','#00ebce'][i];
        g.fillRect(x+l*Math.min(1,r.opponents[i].d/r.track.length)-2,y-3,5,9);
    }
    g.fillStyle=acid;g.fillRect(x+l*r.d/r.track.length-3,y-5,6,13);
    if(!launched){
        if(!counting){
            tag('УДЕРЖИВАЙ ГАЗ ДЛЯ СТАРТА',.5*w,.245*h,.39*w,size*1.16,pitchBlack,acid);
            tag('Нажми нитро на сигнал «ЖМИ!»',.5*w,.337*h,.41*w,size*.91,'white');
        }else{
            const last=u>=1.65,n=last?'ЖМИ!':String(3-Math.floor(u/.7));
            const width=last?w*.33:h*.16;
            if(!r.armed)headline(n,(w-width)*.5,h*.435,h*.29,last?acid:'white',width);
            tag(r.armed==='early'?'СЛИШКОМ РАНО':r.armed?'ПУСК ГОТОВ':last?'НИТРО!':'ПРИГОТОВЬСЯ',w*.5,h*.72,w*.28,size*1.12,last?pitchBlack:'white',last?acid:pitchBlack);
        }
    }else{
        const turn=nextCorner(r.track,r.d),left=turn?turn.d-r.d:Infinity;
        if(left<160){
            const sign=turn.sign>0?'ВПРАВО  »':'«  ВЛЕВО';
            tag((left<76 && speed>58?'ТОРМОЗИ　':'')+sign+'　'+Math.max(0,Math.ceil(left))+' м',w*.5,h*.165,w*.33,size*1.21,pitchBlack,acid);
        }else if(r.canPass){
            tag('ВЫЙДИ ИЗ ПОТОКА　/　ОБГОН +18%',w*.5,h*.165,w*.36,size,aqua);
        }else if(r.boost>0 || r.draft || r.alert>0){
            tag(r.boost>0?(r.overdrive?'РАЗРЯД':'НИТРО'):r.draft?'В ПОТОКЕ   +12% / с':'ПАТРУЛЬ НА ХВОСТЕ',w*.5,h*.165,w*.26,size*1.06,acid);
        }
        if(r.active){
            tag((r.locks>0?'ЗАХВАТ  '+Math.ceil(r.locks*100)+'%':'ПАТРУЛЬ  '+Math.round(r.gap)+' м'),.132*w,h*.304,w*.193,size,'white',r.locks>.65?berry:pitchBlack);
            g.fillStyle=berry;g.fillRect(w*.036,h*.343,w*.193*r.locks,4);
        }
    }
    const fuel=counting?(r.armed?'•':u>=1.65?'ЖМИ!':'СТАРТ'):Math.floor(r.charge)+'%';
    if($('fuel').textContent!==fuel){
        $('fuel').textContent=fuel;
        $('nitro').classList.toggle('empty',counting?u<1.65 || !!r.armed:r.charge<40);
        $('nitro').classList.toggle('full',counting?u>=1.65 && !r.armed:r.charge>=100);
    }
    if(r.boost>0){
        // Tapered speed lines in the outer field only. One batched path,
        // deterministic motion, no particles growing with speed.
        g.save();
        g.translate(w*.5,h*.49);g.scale(w*.56,h*.61);
        g.fillStyle=r.overdrive?'#ff8bcaab':'#b0ffff97';
        g.beginPath();
        for(let i=0;i<34;i++){
            const angle=i*2.39996,x=Math.cos(angle),y=Math.sin(angle);
            const k=(i*.618+time*2.1)%1;
            const start=.53+.47*k;
            const length=(r.overdrive?.48:.29)*(1.-k*.6);
            const edge=(.001+.004*k)*Math.min(1,r.boost*5);
            g.moveTo(x*start,y*start);
            g.lineTo(x*(start+length)-y*edge,y*(start+length)+x*edge);
            g.lineTo(x*(start+length)+y*edge,y*(start+length)-x*edge);
            g.closePath();
        }
        g.fill();g.restore();
    }
    const velocity=Math.round(speed*3.6);
    tag(velocity+' КМ/Ч',w*.5,h*.89,w*.166,size*1.32,'white');
    g.fillStyle='#231c38';g.fillRect(.413*w,h*.947,w*.17,5);
    g.fillStyle=r.charge>=100?berry:acid;g.fillRect(.413*w,h*.947,w*.17*r.charge*.01,5);
}
