// Loading is driven by actual texture, audio and renderer readiness. No
// countdown or continuous 3D rendering behind the start screen.
let flightReady=false;
function openTitle(){
    if(run || cityPatrol.target || radio.home || lesson.active)return;
    release();paused=true;
    document.body.classList.add('paused');
    $('menu').hidden=true;$('title').hidden=false;
    $('storyTag').textContent=career.chapter<4?(career.chapter?'ПРОДОЛЖИТЬ':'СЮЖЕТ')+'　0'+(career.chapter+1)+' / 04':
        career.relay?'ПОВТОРИТЬ ЭПИЛОГ':'ЭПИЛОГ';
    $('storyName').textContent=['Чужой номер','Два следа','На одной волне','Кому верить?','Белый шум'][career.chapter];
    mixDrive(true);
}
window.finishBoot=()=>{
    if(!flightReady || loadedArt.size!==5 || !soundReady || $('loading').hidden || $('title').classList.contains('failed'))return;
    progressBoot('В эфире');
    $('loading').hidden=true;$('launchpad').hidden=$('titleSound').hidden=false;
    openTitle();
};
function launchMode(id){
    if($('title').hidden || $('launchpad').hidden)return;
    unlockDrive();
    $('title').hidden=true;
    resumeFlight();
    stopSpeech();
    if(id==='school')startLesson();
    if(id==='titleRaces')openGrid();
    if(id==='startStory')radio.begin();
    if(id==='play')say('live');
}
for(const id of ['startStory','play','school','titleRaces'])$(id).onclick=()=>launchMode(id);
$('homeBtn').onclick=openTitle;
$('station').onclick=()=>say('fm');
