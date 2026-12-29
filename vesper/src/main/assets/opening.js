// A local movie for the story. A separately replayable comic doubles as a
// fallback if the device cannot decode AVC. Both share the same exit paths.
// No changes to the pilot, world, weather, WebGL camera or pursuit simulation.
const opening=(()=>{
    const layer=$('coldOpen'),canvas=$('comic'),pen=canvas.getContext('2d',{alpha:false});
    const studio=$('studioSheet'),docks=$('docksSheet');
    const ink='#0b071b',paper='#fff7e2',acid='#eeff42',rose='#ff2866',ice='#6cfff0';
    const cuts=[0,2.1,4.52,6.79,8.48,9.95,12.58,16.25,20.2];
    const lines=[
        [.33,'fm','Ещё не спишь? Это Мира. Семьдесят три и один.'],
        [4.67,'rush','Ух ты… Как он уходит!'],
        [9.58,'number','Погоди… Это же твой номер!'],
        [12.87,'window','А я смотрю в окно… Ты ведь здесь.'],
        [16.68,'promise','Тише. Я тебя не выдам.']
    ];
    const bars=cuts.slice(1).map(()=>$('panels').appendChild(document.createElement('i')));
    let active=false,held=false,elapsed=0,fromMenu=false,preview=false,page=-1;
    const profile={v:0,load:0,danger:0,rush:false,t:0};
    // Draw once per reveal, including when a tablet changes its viewport.
    // The full-resolution sheet stays a single decoded image. Frames are cropped
    // directly to the polygon in the page, without warping the art.
    let W,H,unit,lastBeat;
    function path(points){
        pen.beginPath();
        for(let i=0;i<points.length;i+=2)pen.lineTo(points[i]*W,points[i+1]*H);
        pen.closePath();
    }
    function panel(sheet,cell,box=[0,0,1,1],shape=null,focus=.5,zoom=1){
        if(!sheet.naturalWidth)return;
        const [left,top,w,h]=box;
        const sx=sheet.naturalWidth/2,sy=sheet.naturalHeight/2;
        const sw=sx-10,sh=sy-10,k=zoom*Math.max(W*w/sw,H*h/sh);
        const x=W*left+(W*w-sw*k)*focus,y=H*top+(H*h-sh*k)*.5;
        pen.save();
        path(shape || [left,top,left+w,top,left+w,top+h,left,top+h]);
        pen.clip();
        pen.drawImage(sheet,(cell%2)*sx+5,(cell>>1)*sy+5,sw,sh,x,y,sw*k,sh*k);
        if(sheet===docks && cell===3){
            pen.fillStyle=ink;pen.textAlign='center';pen.textBaseline='middle';
            pen.font='1000 '+(k*31)+'px system-ui';
            pen.fillText('V–731',x+444*k,y+241*k,113*k);
        }
        pen.restore();
    }
    function label(x,y,txt,size,bg=acid,color=ink,angle=-.035){
        pen.save();pen.translate(W*x,H*y);pen.rotate(angle);pen.transform(1,0,-.12,1,0,0);
        const em=unit*size;
        pen.font='italic 1000 '+em+'px system-ui';pen.textBaseline='middle';
        const length=pen.measureText(txt).width+.94*em;
        pen.fillStyle=ink;pen.fillRect(-.11*em,-.1*em,length+.23*em,em*1.72);
        pen.fillStyle=rose;pen.fillRect(.12*em,.15*em,length,em*1.45);
        pen.fillStyle=bg;pen.fillRect(0,0,length,em*1.45);
        pen.fillStyle=color;pen.fillText(txt,em*.42,em*.705);
        pen.restore();
    }
    function bubble(x,y,words,tail=1,scale=1){
        const em=unit*25*scale;
        pen.save();pen.translate(x*W,y*H);pen.rotate(tail*.023);
        pen.font='italic 900 '+em+'px system-ui';pen.textAlign='center';pen.textBaseline='middle';
        const rx=Math.max(...words.map(s=>pen.measureText(s).width))*.59+em*.85;
        const ry=em*(.63+.69*words.length);
        pen.beginPath();pen.ellipse(0,0,rx,ry,0,0,2*Math.PI);
        pen.lineWidth=em*.28;pen.strokeStyle=ink;pen.stroke();
        pen.fillStyle=paper;pen.fill();
        if(tail){
            pen.beginPath();pen.moveTo(tail*rx*.84,-ry*.44);
            pen.lineTo(tail*(rx+1.43*em),-ry*.68);
            pen.lineTo(tail*rx*.81,ry*.08);
            pen.lineJoin='round';pen.stroke();pen.fill();
        }
        pen.fillStyle=ink;
        words.forEach((s,i)=>pen.fillText(s,0,(i-(words.length-1)*.5)*em*1.17));
        pen.restore();
    }
    function divide(ax,ay,bx,by){
        pen.beginPath();pen.moveTo(ax*W,ay*H);pen.lineTo(bx*W,by*H);
        pen.lineWidth=unit*16;pen.strokeStyle=ink;pen.stroke();
        pen.lineWidth=unit*5;pen.strokeStyle=paper;pen.stroke();
    }
    function paint(force=false){
        const t=elapsed,index=cuts.findIndex(end=>end>t)-1;
        const beat=[1.61,5.84,7.63,9.5,10.5,14.61,17.92].filter(x=>x<=t).length;
        if(!force && page===index && lastBeat===beat)return;
        page=index;lastBeat=beat;
        W=canvas.width;H=canvas.height;unit=Math.min(W/1000,H/444);
        bars.forEach((p,i)=>p.className=i<page?'read':i===page?'current':'');
        $('folio').textContent='0'+(page+1)+' / 08';
        const context=['Ночной эфир','Верфи','Погоня','Финиш','Штраф. V–731','Мира','Ангар 07','Двойник'];
        const line=lines[[0,0,1,1,-1,2,3,4][page]];
        $('caption').textContent=context[page]+(line?' · '+line[2]:'');
        pen.fillStyle=ink;pen.fillRect(0,0,W,H);
        switch(page){
        case 0:
            panel(studio,0);
            label(.048,.09,'В ЭФИРЕ   /   73.1 FM',21,rose,paper);
            bubble(.239,.63,t<1.61?['Ещё не спишь?']:['Ещё не спишь?','Это Мира.']);
            break;
        case 1:
            panel(studio,0,[0,0,.4,1],[0,0,.4,0,.32,1,0,1],.8);
            panel(docks,0,[.32,0,.68,1],[.4,0,1,0,1,1,.32,1],.87);
            divide(.4,0,.32,1);
            label(.478,.09,'02:17   /   ВЕРФИ',24);
            bubble(.221,.77,['Семьдесят три','и один.'],-1,.87);
            break;
        case 2:
            panel(docks,1);
            label(.052,.09,'ВЖЖУХ!',43,acid,ink,-.094);
            bubble(.787,.743,t<5.84?['Ух ты…']:['Ух ты…','Как он уходит!'],-1,.97);
            break;
        case 3:
            panel(docks,2);
            label(.04,.77,'ФИНИШ',32,ice);
            if(t<7.63)bubble(.797,.755,['Как он уходит!'],-1,.97);
            if(t>=7.63){
                panel(docks,1,[.65,0,.35,1],[.77,0,1,0,1,1,.65,1],.92,1.08);
                divide(.77,0,.65,1);
            }
            break;
        case 4:
            panel(docks,3);
            label(.058,.118,'КАМЕРА   /   03',21,ice);
            if(t>=9.5)label(.6,.764,'ШТРАФ НАЗНАЧЕН',27,rose,paper);
            break;
        case 5:
            panel(studio,1,[0,0,1,.57],[0,0,1,0,1,.45,0,.57]);
            panel(docks,3,[0,.45,1,.55],[0,.57,1,.45,1,1,0,1],.5,1.22);
            divide(0,.57,1,.45);
            bubble(.19,.616,['Погоди…'],1);
            if(t>=10.5)label(.603,.745,'ЭТО ЖЕ ТВОЙ НОМЕР!',24,acid,ink,-.065);
            break;
        case 6:
            panel(studio,2,undefined,null,.6);
            label(.655,.1,'АНГАР 07',28,ice);
            bubble(.254,.753,['А я смотрю в окно…'],-1,.9);
            if(t>=14.61)bubble(.737,.838,['Ты ведь здесь.'],-1,.93);
            break;
        case 7:
            panel(studio,3,undefined,null,.51);
            label(.039,.075,'ЧУЖОЙ НОМЕР   /   ПРОЛОГ',17,ice);
            label(.042,.156,'ДВОЙНИК',45);
            bubble(.807,.367,t<17.92?['Тише…']:['Тише…','Я тебя не выдам.'],-1,.94);
            break;
        }
    }
    function fit(){
        if(!active || movie)return;
        const ratio=Math.min(2,devicePixelRatio,1600/canvas.clientWidth);
        canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);
        paint(true);
    }
    const film=$('film'),sub=$('filmText'),track=$('filmTrack').firstElementChild;
    const filmProfile={movie:true,v:0,load:0,danger:0,rush:false,t:0};
    const dialogue=[
        [1.86,'fm'],[5.96,'rush'],[12.29,'number'],[16.83,'window'],[20.37,'promise']
    ];
    const subtitles=[
        [1.86,3.98,'Ещё не спишь? Это Мира.'],[3.98,5.67,'Семьдесят три и один.'],
        [5.96,9.12,'Ух ты… Как он уходит!'],[12.29,13.33,'Погоди…'],
        [13.33,14.95,'Это же твой номер!'],[16.83,18.72,'А я смотрю в окно…'],
        [18.72,20.05,'Ты ведь здесь.'],[20.37,21.6,'Тише…'],[21.6,23.54,'Я тебя не выдам.']
    ];
    let movie=false,session=0,lastCue=-1,stalled=0,cc=true;
    try{cc=localStorage.vesperCaptions!=='off'}catch(e){}
    function caption(){
        const cue=subtitles.find(([a,b])=>elapsed>=a && elapsed<b);
        const value=cue?cue[2]:'';
        if(sub.textContent!==value)sub.textContent=value;
        sub.hidden=!movie || !cc;
        $('filmCC').setAttribute('aria-pressed',String(cc));
    }
    $('filmCC').onclick=()=>{
        cc=!cc;caption();
        try{localStorage.vesperCaptions=cc?'on':'off'}catch(e){}
    };
    function mode(video){
        movie=video;
        for(const node of [film,$('filmTrack'),$('filmCC'),$('filmClock')])node.hidden=!video;
        for(const node of [canvas,$('folio'),$('panels'),$('caption')])node.hidden=video;
        sub.hidden=!video || !cc;
    }
    function closeFilm(){
        session++;
        film.onended=film.onerror=film.onwaiting=film.onplaying=film.onseeking=null;
        film.pause();film.removeAttribute('src');film.load();
        movie=false;
    }
    function fallback(){
        if(!active || !movie)return;
        closeFilm();stopSpeech();mode(false);
        elapsed=0;prev=performance.now();fit();
    }
    function playFilm(){
        const id=++session;
        const fail=()=>{if(id===session && !held)fallback()};
        try{film.play().catch(fail)}catch(e){fail()}
    }
    function startFilm(){
        mode(true);
        lastCue=-1;stalled=0;
        track.style.transform='scaleX(0)';$('filmClock').textContent='00:00';
        sub.textContent='';caption();
        // Effects travel in the MP4. Speech and music still respect both switches.
        film.muted=!enabled;
        film.src='prologue.mp4';
        film.onended=()=>{if(movie && active && film.ended)finish(false)};
        film.onerror=()=>{if(film.error)fallback()};
        film.onseeking=film.onwaiting=()=>{stopSpeech();lastCue=-1};
        film.onplaying=()=>{stalled=0};
        playFilm();
    }
    function syncFilm(dt){
        // The hardware decoder owns time. A slow frame cannot advance dialogue
        // or skip the end, and a suspended player resumes within the current line.
        const t=film.currentTime;
        if(t===elapsed || film.readyState<2){
            stalled+=Math.min(.25,dt);
            if(stalled>6)fallback();
            return;
        }
        elapsed=t;stalled=0;
        if(film.ended){finish(false);return}
        track.style.transform='scaleX('+clamp(t/(film.duration||25.5),0,1)+')';
        const clock='00:'+String(Math.floor(t)).padStart(2,'0');
        if($('filmClock').textContent!==clock)$('filmClock').textContent=clock;
        caption();
        filmProfile.t=t;filmProfile.rush=t>=4.58 && t<11.75;
        mixDrive(false,filmProfile);
        let i=dialogue.length-1;
        while(i>=0 && dialogue[i][0]>t)i--;
        if(i!==lastCue){
            lastCue=i;
            if(i>=0)say(dialogue[i][1],t-dialogue[i][0]);
            else stopSpeech();
        }
    }
    function start(menu=false,watch=false,comic=false){
        if(active || run || radio.home || lesson.active || cityPatrol.target)return;
        active=true;held=false;elapsed=0;fromMenu=menu;preview=watch;
        paused=true;release();stopSpeech();resetPacing();
        document.body.classList.add('paused');
        $('menu').hidden=$('notice').hidden=$('continueOpening').hidden=true;
        $('pauseOpening').hidden=false;layer.hidden=false;$('skipOpening').textContent=watch?'К меню ×':'Пропустить »';
        $('skipOpening').focus({preventScroll:true});
        prev=performance.now();
        if(comic){mode(false);fit()}
        else startFilm();
    }
    function pause(){
        if(!active || held)return;
        if(movie){session++;film.pause();lastCue=-1}
        held=true;$('pauseOpening').hidden=true;muteDrive();resetPacing();$('continueOpening').hidden=false;
        $('continueOpening').focus({preventScroll:true});
    }
    function resume(){
        if(!active || !held)return;
        held=false;prev=performance.now();resetPacing();
        $('continueOpening').hidden=true;$('pauseOpening').hidden=false;unlockDrive();
        if(movie){playFilm();return}
        const line=lines.filter(([start])=>start<=elapsed).pop();
        if(line)say(line[1],elapsed-line[0]);
    }
    function finish(skipped=true){
        if(!active)return;
        active=held=false;layer.hidden=true;stopSpeech();
        if(movie)closeFilm();
        canvas.width=canvas.height=1;
        if(preview){openTitle();return}
        career.prologue=1;save();
        if(!fromMenu)resumeFlight();
        radio.open('',true,skipped?'first':'check');
    }
    function frame(dt){
        if(movie){syncFilm(dt);return}
        const last=elapsed;
        elapsed+=clamp(dt,0,.25);
        if(elapsed>=cuts[cuts.length-1]){finish(false);return}
        paint();
        const t=profile.t=elapsed;
        profile.rush=t>2.1 && t<10;
        profile.v=profile.rush?t<6.79?42:77:0;
        profile.load=profile.rush?.91:0;profile.danger=profile.rush?.7:0;
        mixDrive(false,profile);
        for(const [start,key] of lines)if(last<start && t>=start)say(key,t-start);
        if(last<4.52 && t>=4.52)playClip('jet',.13);
        if(last<7.63 && t>=7.63)playClip('jet',.29);
        if(last<8.48 && t>=8.48)soundFX('gate');
        if(last<9.5 && t>=9.5)playClip('tune',.15);
    }
    window.addEventListener('resize',fit);
    for(const image of [studio,docks])image.addEventListener('load',fit);
    $('skipOpening').onclick=()=>finish();
    $('pauseOpening').onclick=pause;
    $('continueOpening').onclick=resume;
    return {get movie(){return movie},get active(){return active},get held(){return held},get elapsed(){return elapsed},get page(){return page},
        start,pause,resume,finish,frame};
})();
