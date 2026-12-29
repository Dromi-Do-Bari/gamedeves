// Decode the two local Vorbis streams before takeoff. Android unlocks the
// output only on a gesture. A missing codec must never block the game.
let driveAudio, broadcast, soundReady=false, enabled=true, musicOn=true, speechOn=true;
try{
    enabled=localStorage.vesperAudio!=='off';
    musicOn=localStorage.vesperMusic!=='off';
    speechOn=localStorage.vesperSpeech!=='off';
}catch(e){}
function readySound(bank){
    if(soundReady)return;
    broadcast=bank;soundReady=true;
    progressBoot('Настраиваем эфир');finishBoot();
}
async function loadBroadcast(pack){
    const limit=setTimeout(readySound,12000);
    try{
        const decoder=new OfflineAudioContext(1,1,32000);
        const [fx,score]=await Promise.all([pack.fx,pack.score].map(data=>{
            const raw=atob(data),bytes=new Uint8Array(raw.length);
            for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
            return decoder.decodeAudioData(bytes.buffer);
        }));
        readySound({fx,score,cuts:pack.cuts});
    }catch(e){readySound()}
    finally{clearTimeout(limit)}
}
function audioLabel(){
    $('titleSound').setAttribute('aria-pressed',String(enabled));
    $('titleSoundText').textContent=enabled?'Звук':'Без звука';
    for(const [id,title,on] of [['sound','Звук',enabled],['music','Музыка',musicOn],['speech','Мира',speechOn]]){
        $(id).textContent=title+' · '+(on?'вкл':'выкл');
        $(id).setAttribute('aria-pressed',String(on));
    }
}
audioLabel();
function unlockDrive(){
    if(!soundReady || !enabled || !window.AudioContext || document.hidden)return;
    if(!driveAudio){
        let ctx;
        try{ctx=new AudioContext()}catch(e){return}
        function bus(out,level=0){
            const node=ctx.createGain();node.gain.value=level;node.connect(out);return node;
        }
        const master=bus(ctx.destination),bed=bus(master,1),flight=bus(bed);
        const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
        function source(type,out=master){
            const gain=bus(out),filter=ctx.createBiquadFilter();
            filter.frequency.value=940;
            const osc=type?ctx.createOscillator():ctx.createBufferSource();
            if(type)osc.type=type;
            else{osc.buffer=noise;osc.loop=true}
            osc.connect(filter);filter.connect(gain);osc.start();
            return {osc,gain:gain.gain,freq:type?osc.frequency:filter.frequency};
        }
        const start=ctx.currentTime;
        function layer(buffer,offset,duration,out){
            const node=ctx.createBufferSource(),gain=bus(out);
            node.buffer=buffer;node.loop=true;
            node.loopStart=offset;node.loopEnd=Math.min(buffer.duration,offset+duration);
            node.connect(gain);node.start(start,offset);
            return {gain:gain.gain,rate:node.playbackRate};
        }
        const a=driveAudio={ctx,master,flight:flight.gain,duck:bed.gain,next:0,
            motor:source('triangle',flight),whine:source('sine',flight),wind:source(null,flight),
            slip:source(null,flight),siren:source('sine',flight),source};
        if(broadcast){
            const {fx,score,cuts}=broadcast;
            a.rain=layer(fx,...cuts.rain,bed);
            a.fan=layer(fx,...cuts.fan,flight);
            // Synchronous 12-bar loops, so changing intensity never restarts the beat.
            a.city=layer(score,0,24,bed);a.rush=layer(score,24,24,bed);
        }
    }
    const ctx=driveAudio.ctx;
    if(ctx.state==='suspended' && !ctx.startRendering)ctx.resume().catch(()=>{});
    if(!$('title').hidden || !$('transmission').hidden || !$('championship').hidden)mixDrive(true);
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,unlockDrive,{capture:true});
function stopSpeech(){
    const a=driveAudio;
    if(!a?.voice)return;
    const now=a.ctx.currentTime;
    a.voice.node.onended=null;
    a.voice.level.setTargetAtTime(0,now,.009);a.voice.node.stop(now+.04);a.voice=null;
    a.duck.cancelScheduledValues(now);a.duck.setTargetAtTime(1,now,.15);
}
function muteDrive(){
    raceMusic.pause();
    if(!driveAudio)return;
    stopSpeech();
    driveAudio.master.gain.setTargetAtTime(0,driveAudio.ctx.currentTime,.012);
    driveAudio.next=0;
}
function playClip(key,level,seek=0){
    if(!driveAudio || !broadcast?.cuts[key] || !enabled || document.hidden)return;
    const {ctx,master}=driveAudio,now=ctx.currentTime;
    const [offset,length]=broadcast.cuts[key];
    if(seek>=length)return;
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    gain.gain.value=level;node.buffer=broadcast.fx;node.connect(gain);gain.connect(master);
    node.start(now,offset+seek,length-seek);
    return {node,level:gain.gain,end:now+length-seek};
}
function say(key,seek=0){
    stopSpeech();
    if(!speechOn)return;
    const voice=playClip(key,.94,seek);
    if(!voice)return;
    const a=driveAudio;
    voice.key=key;a.voice=voice;
    a.duck.setTargetAtTime(.32,a.ctx.currentTime,.035);
    a.duck.setTargetAtTime(1,voice.end,.23);
}
$('sound').onclick=$('titleSound').onclick=()=>{
    enabled=!enabled;audioLabel();
    try{localStorage.vesperAudio=enabled?'on':'off'}catch(e){}
    if(enabled){unlockDrive();if(!$('title').hidden)say('fm')}
    else muteDrive();
};
$('music').onclick=()=>{
    musicOn=!musicOn;audioLabel();
    try{localStorage.vesperMusic=musicOn?'on':'off'}catch(e){}
};
$('speech').onclick=()=>{
    speechOn=!speechOn;audioLabel();
    try{localStorage.vesperSpeech=speechOn?'on':'off'}catch(e){}
};
function mixDrive(force=false,shot=null){
    const a=driveAudio;
    if(!a || !enabled || document.hidden)return;
    const now=a.ctx.currentTime;
    if(now<a.next && !force)return;
    a.next=now+.038;
    const rush=shot?shot.rush:!!(run || cityPatrol.target) && !paused;
    const v=shot?shot.v:groundSpeed(),load=shot?shot.load:motion.thrust;
    if(a.rush){
        a.city.gain.setTargetAtTime(musicOn && !rush?(paused?.44:.32):0,now,.21);
        a.rush.gain.setTargetAtTime((musicOn && rush && !raceMusic.active) ? .41 : 0,now,.21);
        a.rain.gain.setTargetAtTime(shot?.movie ? 0 : shot ? .17 : paused ? .085 : climate.rainfall.value*.23,now,.26);
        a.fan.gain.setTargetAtTime(.11+load*.11,now,.08);
        a.fan.rate.setTargetAtTime(.65+v*.011+load*.13,now,.1);
    }
    a.master.gain.setTargetAtTime(.85,now,.035);
    a.flight.setTargetAtTime((shot?.movie || (paused && !rush)) ? 0 : 1,now,.055);
    function mix(channel,gain,hz){
        channel.gain.setTargetAtTime(gain,now,.08);channel.freq.setTargetAtTime(hz,now,.053);
    }
    mix(a.motor,.022+.031*load,(44+v*1.14)*Math.sqrt(1560/activeHull().kg));
    mix(a.whine,.004+.00011*v,115+v*3.86+load*44);
    mix(a.wind,v*.00098,320+v*15);
    mix(a.slip,.14*motion.slide*clamp(Math.abs(motion.lateral)/20,0,1),700+v*33);
    const danger=shot?shot.danger:run?.active?clamp(1-run.gap/86,0,1):cityPatrol.target?clamp(1-cityPatrol.range/165,0,1):0;
    mix(a.siren,danger*.043,645+Math.sin((shot?shot.t:time)*6.7)*162);
}
document.addEventListener('click',e=>{
    if(e.target.closest('button') && !paused)playClip('tap',.18);
});
function soundFX(type){
    if(!driveAudio || !enabled || document.hidden)return;
    if(type==='boost')playClip('jet',.47);
    if(type==='hit')playClip('crash',.65);
    const fx={echo:['triangle',1450,91,.58,.18],go:['triangle',133,1220,.38,.15],gate:['sine',530,1370,.18,.1],
        finish:['sine',170,1130,.65,.16],miss:['triangle',195,98,.24,.14],boost:[null,2200,240,.49,.21],hit:[null,580,80,.23,.49],
        caught:['triangle',280,53,.81,.2],escape:['sine',280,920,.47,.12],alert:['sine',456,816,.3,.11]};
    const [wave,start,end,len,volume]=fx[type],a=driveAudio.source(wave),now=driveAudio.ctx.currentTime;
    a.freq.setValueAtTime(start,now);a.freq.exponentialRampToValueAtTime(end,now+len);
    a.gain.setValueAtTime(0,now);a.gain.linearRampToValueAtTime(volume,now+.009);a.gain.exponentialRampToValueAtTime(.0001,now+len);
    a.osc.stop(now+len);
}
