// Loading is driven by actual texture, audio and renderer readiness. No
// countdown or continuous 3D rendering behind the start screen.
let flightReady=false;
function openTitle(){
    if(opening.active || run || cityPatrol.target || radio.home || lesson.active)return;
    release();paused=true;
    document.body.classList.add('paused');
    $('menu').hidden=true;$('title').hidden=false;
    $('storyTag').textContent=career.chapter<4?(career.chapter || career.prologue?'ПРОДОЛЖИТЬ':'СЮЖЕТ')+'　0'+(career.chapter+1)+' / 04':
        career.relay?'ПОВТОРИТЬ ЭПИЛОГ':'ЭПИЛОГ';
    $('storyName').textContent=['Чужой номер','Два следа','На одной волне','Кому верить?','Белый шум'][career.chapter];
    mixDrive(true);
}
window.finishBoot=()=>{
    if(!flightReady || loadedArt.size!==5 || reliefReady!==2 || !soundReady || $('loading').hidden || $('title').classList.contains('failed'))return;
    progressBoot('В эфире');
    $('loading').hidden=true;$('launchpad').hidden=$('titleSound').hidden=$('readComic').hidden=$('watchFilm').hidden=false;
    openTitle();
};
function launchMode(id){
    if($('title').hidden || $('launchpad').hidden || $('restartDialog').open)return;
    unlockDrive();
    $('title').hidden=true;
    if(id==='readComic' || id==='watchFilm'){opening.start(false,true,id==='readComic');return}
    stopSpeech();
    if(id==='startStory' && !career.prologue && !career.chapter){opening.start();return}
    resumeFlight();
    if(id==='school')startLesson();
    if(id==='titleRaces')openGrid();
    if(id==='startStory')radio.begin();
    if(id==='play')say('live');
}
for(const id of ['startStory','play','school','titleRaces','readComic','watchFilm'])$(id).onclick=()=>launchMode(id);
$('homeBtn').onclick=openTitle;
$('station').onclick=()=>say('fm');
const restartDialog=$('restartDialog');
$('restartStory').onclick=()=>{
    if(!$('title').hidden && !restartDialog.open)restartDialog.showModal();
};
$('keepStory').onclick=()=>restartDialog.close();
$('confirmStory').onclick=()=>{
    if(!restartDialog.open)return;
    restartDialog.close();
    radio.restart();
    launchMode('startStory');
};
