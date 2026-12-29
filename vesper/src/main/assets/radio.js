// FM 73.1. The episode borrows a clear avenue in the current city. Its
// training flights never replace the garage's saved parking spot or hull health.
const radio=(()=>{
    const pages=[
        ['Чужой номер',
         'Каждая турбина поёт по-своему. Сравню твой звук с записью финиша. Если они разные, смогу оспорить штраф.',
         'Держи газ и лети сквозь кольца. После второго тяни руль вверх до 101 м и отпусти.',
         'НАЙТИ СИГНАЛ'],
        ['Два следа',
         'Слышишь? У тебя два мотора, а на записи три. Пока я ищу двойника, сбей патруль со следа. «Эхо» создаст ложную цель.',
         'Набери 90 км/ч. Нажми «Эхо» и сразу тяни руль вверх. Оторвись от копии на 32 м и удержи разрыв.',
         'УЙТИ ОТ ПАТРУЛЯ'],
        ['На одной волне',
         'Поймала источник! На «Красной линии» кто-то подменяет номера всех пилотов. Мне нужна запись до самого финиша.',
         'Лети в потоке за соперником 1,2 с или возьми двое бирюзовых ворот. Затем финишируй на любом месте.',
         'НА КРАСНУЮ ЛИНИЮ'],
        ['Кому верить?',
         'Это стартовая арка! Она меняла номера, чтобы прикрыть гонщиков. Чужие штрафы летели к тебе. Уже сняла. Что делаем с записью?',
         'За дело +180 кр. Выбери модуль. Позже его можно сменить здесь же.',
         'СТЕРЕТЬ'],
        ['Своя частота','','','']
    ];
    const markers=[
        new T.Vector3(0,83,-142),new T.Vector3(0,87,-290),new T.Vector3(0,101,-470)
    ];
    const radius=10;
    const ring=new T.Mesh(new T.PlaneGeometry(26,26),new T.ShaderMaterial({
        uniforms:{clock:wetUniforms.clock},
        transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        vertexShader:`varying vec2 p;
        void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float clock;
        varying vec2 p;
        void main(){
            float d=length(p);
            float a=atan(p.y,p.x);
            float edge=abs(d-10.);
            float width=max(.13,fwidth(d)*.8);
            float tube=1.-smoothstep(.0,width,edge);
            float glow=.47/(1.+8.*edge*edge);
            float band=step(.24,fract(a*1.90986-clock*.42))*(1.-smoothstep(.16,.16+width,abs(d-11.)));
            float ticks=step(.78,fract(a*7.63944))*(1.-smoothstep(.28,.28+width,abs(d-9.16)));
            float wave=.11*(1.-smoothstep(.0,1.8,abs(d-10.*fract(clock*.59))));
            vec3 c=mix(vec3(.03,.91,.92),vec3(.94,1.,.34),band);
            gl_FragColor=vec4(c+vec3(.45,.3,.28)*tube,min(1.,glow+band+ticks+tube+wave));
        }`
    }));
    ring.visible=false;scene.add(ring);
    let home=null,beacon=0,fromMenu=false,entering=false,waiting=false;
    const panel=$('transmission'),body=document.body;
    let intro=false,dispatch=false,lineKey='';
    function transmit(key){
        lineKey=key;
        $('replayLine').hidden=!enabled || !speechOn || !broadcast;
        mixDrive(true);playClip('tune',.13);say(key);
    }
    $('replayLine').onclick=()=>say(lineKey);
    const raceBrief=pages[2][1];
    function begin(){
        if(!terminal.hidden || !panel.hidden || photo.active)return;
        if(!career.prologue && !career.chapter && !cityPatrol.target && !run && !lesson.active && !home && !observing){
            opening.start(paused);return;
        }
        open();
    }
    function restart(){
        // Preserve the one-time awards, including pre-0.20 saves.
        career.chapter=career.channel=career.relay=career.prologue=0;
        pages[2][1]=raceBrief;
        init();save();
    }
    function init(){
        if(!Number.isInteger(career.chapter) || career.chapter<0 || career.chapter>4)career.chapter=0;
        if(![1,2].includes(career.channel) || career.chapter!==4)career.channel=0;
        if(career.chapter)career.prologue=1;
        if(career.chapter===4)career.episodePaid=1;
        if(career.relay)career.relayPaid=1;
        $('frequency').textContent=career.chapter<4?'◉ СЮЖЕТ　'+(career.chapter+1)+'/4':'◉ ЭФИР　73.1';
        $('airMenu').textContent=career.chapter<4?'Сюжет':'Эфир';
    }
    function open(reason='',prologue=false,voice='first'){
        if(opening.active || run || lesson.active || observing || home || photo.active || !terminal.hidden || !panel.hidden)return;
        if(cityPatrol.target){notify('Уходи от патруля, чтобы выйти в эфир');return}
        fromMenu=paused && !reason;
        suspendFlight();
        $('menu').hidden=true;
        const index=career.chapter,choice=index>=3;
        const [title,line,goal,button]=pages[index];
        $('fileNumber').textContent='ЧУЖОЙ НОМЕР　/　'+(index===4?'ФИНАЛ':'0'+(index+1)+'　ИЗ　04');
        $('onAir').textContent='●　ПРЯМОЙ ЭФИР';
        $('dismiss').textContent=fromMenu?'К паузе　×':'В город　×';
        $('radioTitle').textContent=title;
        const quiet=career.channel===1;
        $('radioText').textContent=index===4?(quiet?
            'Запись стёрта. Я шепнула пилотам, как обойти арку. Если услышишь в шуме два щелчка, это я.':
            'Запись услышал весь город. Арку отключили, а пилоты теперь выходят на старт под своими именами.'):line;
        $('objective').textContent=reason || (index===4?
            (quiet?'Включён «Тихий канал». Эхо готово за 15 с вместо 20.':'Включён «Открытый канал». На старте 72% нитро вместо 56%.'):goal);
        if(index===3 && career.episodePaid)$('objective').textContent='Выбери модуль заново. Награду за это дело ты уже получил.';
        $('alternative').hidden=!choice;
        $('respond').textContent=index===4?(fromMenu?'К ПАУЗЕ':'В ГОРОД'):choice?'СТЕРЕТЬ  ·  ЭХО −5 С':(reason?'ПОВТОРИТЬ':button)+'　»';
        $('alternative').textContent=index===4?(quiet?'СМЕНИТЬ НА НИТРО':'СМЕНИТЬ НА ЭХО'):'В ЭФИР  ·  НИТРО +16%';
        intro=prologue;dispatch=index===4;
        if(intro){
            $('fileNumber').textContent='ПРОЛОГ　/　ВЕРФИ　02:17';
            $('radioTitle').textContent='Двойник';
            $('radioText').textContent='Я Мира. Моя студия над твоим ангаром. Ты всё ещё на стоянке, а на Верфях уже финишировал борт с твоим номером. Штраф пришёл тебе.';
            $('objective').textContent='Пока патруль ищет ангар, проверим управление на закрытой улице. Я буду на связи.';
            $('respond').textContent='ПРОЙТИ УРОК';
            $('alternative').hidden=false;
            $('alternative').textContent='Я УЖЕ УМЕЮ';
        }else if(dispatch){
            $('radioTitle').textContent='Белый шум';
            $('fileNumber').textContent='ЭПИЛОГ　/　ЛИНИЯ 03';
            $('radioText').textContent=(quiet?'На тихом канале два щелчка.':'В прямой эфир пробилась сирена.')+
                ' Скорая застряла у кордона. Открой проход передатчиком, и за тобой пройдут медики.';
            $('objective').textContent=reason || 'Лети прямо. За 100 м нажми «Импульс» над тормозом и пройди сквозь бирюзовое поле.'+(career.relayPaid?'':' +100 кр.');
            $('respond').textContent=reason?'ЕЩЁ РАЗ':'К КОРДОНУ';
        }
        panel.hidden=false;
        transmit(intro?voice:['signal','pursuit','race','choice','medic'][index]);
    }
    function dismiss(){
        stopSpeech();
        panel.hidden=true;
        if(fromMenu)suspendFlight();
        else resumeFlight();
    }
    function setChannel(channel){
        dispatch=false;transmit('live');
        if(career.chapter===3 && !career.episodePaid)career.credits+=180;
        career.channel=channel;career.chapter=4;
        init();save();
        $('radioTitle').textContent=channel===1?'Тихий канал':'Открытый канал';
        $('radioText').textContent=channel===1?'Запись стёрта. Пилоты получили предупреждение. Никто не узнает, кто им помог.':
            'Запись ушла в эфир. Десятки пилотов отозвались на твоей частоте. Арку отключили ещё до рассвета.';
        $('objective').textContent=channel===1?'«Эхо» перезаряжается за 15 секунд.':'Стартовый запас нитро на всех трассах вырос до 72%.';
        $('respond').textContent='В ГОРОД　»';$('alternative').hidden=true;
        $('fileNumber').textContent='ЧУЖОЙ НОМЕР　/　ФИНАЛ';
        fromMenu=false;
    }
    function start(){
        stopSpeech();
        if(intro){panel.hidden=true;startLesson(true);return}
        if(career.chapter===4 && !dispatch){dismiss();return}
        if(career.chapter===3){setChannel(1);return}
        panel.hidden=true;
        if(career.chapter===2){
            entering=true;beginRace(0);entering=false;
            return;
        }
        home={pos:pos.clone(),yaw,pitch,hp:career.hp,cooldown:decoy.cooldown};
        body.classList.add('sortie');$('hint').hidden=true;
        startSortie();
    }
    function startSortie(){
        clearPatrol();resetGrid();
        beacon=0;waiting=career.chapter===1;
        // The pursuit starts only once the pilot is moving.
        pos.set(0,waiting?101:83,waiting?-470:0);
        yaw=0;pitch=-.085;career.hp=100;decoy.cooldown=0;
        if(career.chapter===4){
            cityPatrol.barrier={at:new T.Vector3(0,83,-270),fx:0,fz:-1,heading:0,distance:270,previous:270,age:0};
        }
        updateDistrict();resumeFlight();save();
    }
    function leaveSortie(){
        if(!home)return;
        clearPatrol();resetGrid();
        pos.copy(home.pos);yaw=home.yaw;pitch=home.pitch;
        career.hp=home.hp;decoy.cooldown=home.cooldown;
        showPulse(null);home=null;ring.visible=false;body.classList.remove('sortie');
        updateDistrict();resumeFlight();save();
    }
    function nextPage(failure=''){
        if(!failure)career.chapter++;
        leaveSortie();init();open(failure);
        fromMenu=false;
    }
    function flyingLesson(){
        return home && (career.chapter===0 || career.chapter===4 || waiting);
    }
    function escort(){
        const b=cityPatrol.barrier;
        crossBlock(cityPatrol);
        if(cityPatrol.barrier && Math.abs(pos.y-83)<65 && pos.z<=45)return;
        leaveSortie();
        if(!b.success){
            open(b.inverted?'Ты облетел поле. Чтобы открыть коридор, пройди сквозь него по центру.':
                'Кордон всё ещё закрыт. Держи газ. Когда «Импульс» загорится бирюзовым, нажми его вторым пальцем.');
            return;
        }
        const reward=!career.relayPaid;
        if(reward)career.credits+=100;
        career.relay=career.relayPaid=1;save();
        suspendFlight();$('menu').hidden=true;
        fromMenu=intro=dispatch=false;
        $('onAir').textContent='●　ПРЯМОЙ ЭФИР';
        $('dismiss').textContent='В город　×';
        $('fileNumber').textContent='ЭПИЛОГ　/　СВЯЗЬ ВОССТАНОВЛЕНА';
        $('radioTitle').textContent='Путь открыт';
        $('radioText').textContent='Врачи только что вышли на связь. Просили тебя поблагодарить. Успели в больницу до того, как закрыли мосты.';
        $('objective').textContent=(reward?'+100 кр.　':'')+'В погоне «Импульс» даёт рывок при пролёте сквозь поле и на 7 с ускоряет перезарядку «Эха».';
        $('alternative').hidden=true;$('respond').textContent='В ГОРОД　»';
        panel.hidden=false;transmit('saved');
    }
    function step(){
        if(!home)return;
        if(career.chapter===4){escort();return}
        if(career.chapter===1){
            if(waiting && (Math.abs(pos.x)>60 || Math.abs(pos.z+470)>150)){
                nextPage('Патруль потерял твой след. Держи газ и лети прямо до перехвата.');
            }else if(waiting && speed>=25 && callUnit(cityPatrol,true)){
                waiting=false;
                notify('МИРА　/　Жми «Эхо» и уходи вверх');
            }
            return;
        }
        const target=markers[beacon];
        // Test the plane crossing even on a frame containing ten physics steps.
        if(lastPose.z>=target.z && pos.z<target.z){
            const f=(lastPose.z-target.z)/(lastPose.z-pos.z);
            const x=lastPose.x+f*(pos.x-lastPose.x);
            const y=lastPose.y+f*(pos.y-lastPose.y)-target.y;
            if(x*x+y*y>radius*radius){
                nextPage('Вне кольца. Держись по центру улицы и следи за подсказкой высоты.');return;
            }
            soundFX('gate');
            if(++beacon===markers.length){nextPage();return}
        }
        if(Math.abs(pos.x)>60 || pos.z>45 || Math.abs(pos.y-target.y)>75)
            nextPage('Сигнал потерян. Лети прямо и меняй только высоту.');
    }
    function pursuitEnded(caught,fooled){
        if(!home || career.chapter!==1)return;
        if(!caught)pages[2][1]=(fooled?'Они погнались за копией!':'Хвост чист!')+
            ' Пока они искали тебя, я нашла источник. На «Красной линии» подменяют номера всех пилотов. Нужна запись до финиша.';
        nextPage(caught?'Патруль перехватил тебя. Отпусти газ, нажми «Эхо» и сразу затормози.':'');
    }
    function present(){
        ring.visible=!!home && career.chapter===0;
        if(ring.visible)ring.position.copy(markers[beacon]);
    }
    function hud(w,h){
        if(!home)return;
        const size=Math.max(11,h*.033);
        if(career.chapter===4){
            const b=cityPatrol.barrier;
            const tip=b.inverted?'ПРОХОДИ ЧЕРЕЗ ПОЛЕ':canInvert(b)?'ЖМИ «ИМПУЛЬС»':b.distance>100?'ДЕРЖИ ГАЗ　/　ЛЕТИ ПРЯМО':'ВЕРНИСЬ В ЦЕНТР';
            tag('КОРДОН　'+Math.ceil(b.distance)+' М',w*.5,h*.11,w*.29,size,aqua);
            tag(tip,w*.5,h*.19,w*.36,size,pitchBlack,b.inverted || canInvert(b)?aqua:acid);
            return;
        }
        if(career.chapter===1){
            const tip=waiting?'МИРА　/　НАБЕРИ 90 КМ/Ч':decoy.active?'НАБИРАЙ ВЫСОТУ ИЛИ ТОРМОЗИ':
                decoy.cooldown?'ОТОРВИСЬ ОТ ПАТРУЛЯ':'НАЖМИ «ЭХО» НАД ТОРМОЗОМ';
            tag(tip,w*.5,h*.14,w*.38,size,acid);return;
        }
        const target=markers[beacon];
        const dy=Math.round(target.y-pos.y),dist=Math.max(0,Math.round(pos.z-target.z));
        const cue=Math.abs(dy)<6?'ДЕРЖИ КУРС':(dy>0?'↑  ВЫШЕ НА ':'↓  НИЖЕ НА ')+Math.abs(dy)+' М';
        tag('МАЯК　0'+(beacon+1)+' / 03　　'+dist+' М',w*.5,h*.106,w*.29,size,aqua);
        tag(cue,w*.5,h*.188,w*.265,size*1.05,pitchBlack,acid);
        if(!beacon && speed<4)tag('УДЕРЖИВАЙ ГАЗ',w*.5,h*.72,w*.23,size,'white');
    }
    function startRace(index){
        const story=index===0 && career.chapter===2 && (entering || !!run?.investigation);
        body.classList.toggle('investigating',story);
        return story;
    }
    function finishRace(r){
        if(r.caught)return;
        career.passes+=r.passes;
        if(!r.investigation || r.scan<1 || career.chapter!==2)return;
        career.chapter=3;init();
    }
    function result(r){
        const logged=r.investigation && !r.caught && r.scan>=1;
        $('intercepted').hidden=!logged;
        $('again').hidden=logged;
        $('routeMenu').hidden=r.investigation;
        $('record').hidden=false;
        $('tape').hidden=!r.investigation;
        $('tape').textContent=logged?'ЗАПИСЬ ГОТОВА　/　МИРА НА СВЯЗИ':'ЗАПИСЬ '+Math.floor(r.scan*100)+'%　/　НУЖЕН ФИНИШ И 100%';
    }
    function raceHud(r,w,h){
        if(r.phase==='ready'){
            tag('1,2 С В ПОТОКЕ ИЛИ ДВОЕ ВОРОТ',w*.5,h*.71,w*.36,h*.034,aqua);
        }else if(r.phase==='run'){
            const label=r.scan>=1?'ФАЙЛ ГОТОВ　/　К ФИНИШУ':'ЗАПИСЬ　'+Math.floor(r.scan*100)+'%';
            tag(label,w*.5,h*.256,w*.26,h*.033,r.scan>=1?acid:aqua);
        }
    }
    $('respond').onclick=start;
    $('alternative').onclick=()=>{
        if(intro){panel.hidden=true;resumeFlight();open();return}
        setChannel(career.chapter===4 && career.channel===2?1:2);
    };
    $('dismiss').onclick=dismiss;
    $('air').onclick=$('airMenu').onclick=begin;
    $('quitFlight').onclick=leaveSortie;$('retryFlight').onclick=startSortie;
    $('intercepted').onclick=()=>{freeFlight();open()};
    return {get home(){return home},init,begin,restart,open,dismiss,step,flyingLesson,pursuitEnded,present,hud,startRace,finishRace,
        result,raceHud,leaveRace(){body.classList.remove('investigating')},
        suspend(){panel.hidden=true;$('airMenu').disabled=lesson.active || !!cityPatrol.target}};
})();
