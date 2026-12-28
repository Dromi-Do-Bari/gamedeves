// Take an isolated practice flight on a real intersection. Freeze the simulation
// at each input cue so a missed gesture never carries the player into a tower.
const lesson={active:false,stage:0,completed:false,elapsed:0};
const cues=[
    ['Разгон','Зажми «Газ» правым пальцем. До поворота лети прямо.'],
    ['Поворот направо','До поворота 60 м. Коснись экрана внизу слева и потяни руль вправо до упора.'],
    ['Вход в занос','Держи руль вправо. Переведи правый палец с газа вверх на «Занос».'],
    ['Скольжение','Удерживай руль вправо и «Занос» до сигнала.'],
    ['Рывок','Верни руль в центр и отпусти «Занос».'],
    ['Поворот пройден','В городе для рывка хватает 12 м. Отпусти «Занос», когда кнопка станет золотой.']
];
function showCue(index){
    lesson.stage=index;
    if(index===4)soundFX('alert');
    document.body.dataset.step=index;
    const final=index===5;
    $('lessonName').textContent=final?'ГОТОВО  /  '+(lesson.completed?'ПРАКТИКА':'+40 КР.'):'ПЕРВЫЙ ЗАНОС   /   '+(index+1)+' ИЗ 5';
    $('lessonAction').textContent=cues[index][0];
    $('lessonText').textContent=cues[index][1];
    $('lessonFill').style.width=(final?100:index*20+10)+'%';
    $('skipLesson').textContent=final?'В город →':'Пропустить';
    $('skipLesson').classList.toggle('done',final);
}
function startLesson(){
    if(cityPatrol.target || lesson.active || radio.home || run)return;
    if(paused)resumeFlight();
    lesson.home={at:pos.clone(),yaw,pitch,chase,time,body:career.body,motor:career.motor,seed};
    release();clearPatrol();
    lesson.active=true;
    document.body.classList.add('learning');
    $('notice').hidden=true;$('hint').hidden=true;
    seed=731;career.body=1;career.motor=0;fitBody();
    chase=true;followSnap=true;reset();pos.z=30;lastPose.copy(pos);remainder=0;
    showCue(0);move(0);
}
function endLesson(success){
    if(!lesson.active)return;
    const home=lesson.home;
    const award=success && lesson.stage===5 && !lesson.completed;
    lesson.active=false;
    if(award){career.credits+=40;lesson.completed=true}
    try{localStorage.vesperLesson=lesson.completed?'done':'skip'}catch(e){}
    document.body.classList.remove('learning');
    delete document.body.dataset.step;
    release();stopMotion();clearPatrol();
    career.body=home.body;career.motor=home.motor;fitBody();seed=home.seed;
    pos.copy(home.at);lastPose.copy(pos);lastYaw=yaw=home.yaw;
    lastPositionSave=home.time;time=home.time;
    for(const segment of ribbons)segment.t=-10;
    pitch=home.pitch;chase=home.chase;
    followSnap=true;cell='';remainder=0;lastHud=-1;
    $('notice').hidden=true;
    move(0);save();
    $('hint').hidden=true;
    if(award)notify('Первый занос  ·  +40 кр.'+(career.chapter===0?'　/　Мира на связи ↖':''));
    else if(career.chapter===0)notify('↖　Сюжет　/　Мира на связи');
}
function initLesson(){
    let status;
    try{status=localStorage.vesperLesson}catch(e){}
    lesson.completed=status==='done';
    if(!status)startLesson();
}
$('skipLesson').onclick=()=>endLesson(true);
$('training').onclick=startLesson;
function practice(dt){
    const s=lesson.stage;
    const right=turn+!!keys.KeyD-!!keys.KeyA;
    const sliding=pedals.has('drift') || keys.Space;
    if(s===0){
        if(!keys.KeyW && !pedals.has('gas'))return;
        pilot(dt);
        if(pos.z<=-40)showCue(1);
    }else if(s===1){
        if(right>.8)showCue(2);
    }else if(s===2 || s===3){
        if(right<=.8){showCue(1);return}
        if(!sliding){if(s===3)showCue(2);return}
        if(s===2)showCue(3);
        pilot(dt);
        if(yaw>=1.4 && motion.meters>=slideGoal)showCue(4);
    }else if(s===4){
        if(Math.abs(right)>.15 || sliding || keys.KeyS || pedals.has('brake'))return;
        pilot(dt);
        if(motion.burst>0){
            lesson.elapsed=0;showCue(5);
        }
    }else{
        lesson.elapsed+=dt;
        if(lesson.elapsed<.65)pilot(dt);
    }
    recordTrails(dt);
}
// Dotted flight path is projected from the actual practice intersection.
const guidePoint=new T.Vector3();
function drawLesson(w,h){
    const s=lesson.stage;
    g.save();
    if(s<5){
        for(let i=0;i<32;i++){
            const t=Math.max(0,Math.min(1,(i-14)/9)),a=t*Math.PI*.5;
            guidePoint.set(30-30*Math.cos(a)+Math.max(0,i-23)*5,81,Math.max(0,14-i)*5-70-30*Math.sin(a));
            if(guidePoint.distanceToSquared(pos)<144)continue;
            guidePoint.project(camera);
            if(guidePoint.z>1 || guidePoint.z<0)continue;
            const x=(guidePoint.x+1)*w*.5,y=(1-guidePoint.y)*h*.5;
            if(y<h*.24 || y>h*.85)continue;
            const r=clamp(115*(1-guidePoint.z),1.6,4.2);
            g.fillStyle=i>=14 && i<24?'#ffd267':'#69ffe7';
            g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
        }
    }
    if(s===1 || s===2 || s===3 || s===4){
        const x=stickId==null?w*.11:originX,y=stickId==null?h*.74:originY;
        const sign=s===4?-1:1;
        const start=x+(s===4?68:0),end=start+sign*65;
        g.strokeStyle='#ffdd83';g.lineWidth=4;g.lineCap='round';
        g.beginPath();g.moveTo(start,y);g.lineTo(end,y);g.lineTo(end-sign*10,y-8);g.moveTo(end,y);g.lineTo(end-sign*10,y+8);g.stroke();
        g.beginPath();g.arc(start,y,10,0,2*Math.PI);g.stroke();
    }
    if(s===2){
        const x=w*.96-h*.12,y=h*.69;
        g.lineWidth=4;g.lineCap='round';g.strokeStyle='#ffde76';
        g.beginPath();g.moveTo(x,y+21);g.lineTo(x,y-21);g.lineTo(x-9,y-12);g.moveTo(x,y-21);g.lineTo(x+9,y-12);g.stroke();
    }
    g.restore();
}
