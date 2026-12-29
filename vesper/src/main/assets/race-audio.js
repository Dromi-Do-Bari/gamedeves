// Only the file picked by the pilot is accessible. Stream it from a blob URL,
// never copy the bytes into a save, decoded audio buffer or upload.
const raceMusic=(()=>{
    const input=$('trackFile'),pick=$('pickTrack'),clear=$('removeTrack'),name=$('trackName');
    const audio=new Audio();
    audio.preload='metadata';audio.loop=true;audio.volume=.68;
    let url='',pilotRun=null,request=0,picking=false;
    function badge(){
        name.textContent=!url?'Свой трек':(!musicOn || !enabled)?'Музыка выкл.':name.title;
        clear.hidden=!url;
    }
    function pause(){
        request++;
        audio.pause();
    }
    function reset(message){
        pause();pilotRun=null;
        if(url){
            audio.removeAttribute('src');audio.load();
            URL.revokeObjectURL(url);url='';
        }
        name.title='';badge();
        if(message)name.textContent=message;
    }
    function fail(){
        reset('Другой файл');
        if(run && !paused)notify('Трек недоступен. Включена музыка игры');
    }
    // Start from the race launch gesture, even on WebViews that block autoplay.
    function resume(){
        if(!url || !run || run.phase==='result' || paused || !enabled || !musicOn || document.hidden)return;
        if(pilotRun!==run){
            pilotRun=run;
            audio.currentTime=0;
        }
        const id=++request;
        audio.play().catch(()=>{if(id===request)fail()});
    }
    pick.onclick=()=>{
        picking=true;
        try{input.click()}catch(e){picking=false;name.textContent='Выбор недоступен'}
    };
    input.oncancel=()=>{picking=false};
    input.onchange=()=>{
        picking=false;
        const file=input.files[0];
        if(!file)return;
        input.value='';
        reset();
        url=URL.createObjectURL(file);
        name.title=file.name.replace(/\.[^.]+$/,'') || file.name;
        audio.src=url;badge();
    };
    audio.onerror=()=>{if(url && audio.error)fail()};
    clear.onclick=()=>reset();
    window.addEventListener('focus',()=>{picking=false});
    return {get picking(){return picking},get active(){return !!url && !!run && pilotRun===run && !audio.paused},
        resume,pause,badge};
})();
