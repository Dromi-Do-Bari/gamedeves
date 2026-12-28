// Motor, wind, siren and short event effects. The audio graph is created
// on a user gesture and stays silent when the WebView is in the background.
let driveAudio,enabled=true;
try{enabled=localStorage.vesperAudio!=='off'}catch(e){}
function audioLabel(){$('sound').textContent='Звук · '+(enabled?'вкл':'выкл')}
audioLabel();
function unlockDrive(){
    if(!enabled || !window.AudioContext)return;
    if(!driveAudio){
        const ctx=new AudioContext(),master=ctx.createGain();
        master.gain.value=0;master.connect(ctx.destination);
        const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
        function source(type){
            const gain=ctx.createGain(),filter=ctx.createBiquadFilter();
            gain.gain.value=0;filter.frequency.value=940;
            const osc=type?ctx.createOscillator():ctx.createBufferSource();
            if(type)osc.type=type;
            else{osc.buffer=noise;osc.loop=true}
            osc.connect(filter);filter.connect(gain);gain.connect(master);osc.start();
            return {osc,gain:gain.gain,freq:type?osc.frequency:filter.frequency};
        }
        driveAudio={ctx,master:master.gain,motor:source('triangle'),whine:source('sine'),
            wind:source(),slip:source(),siren:source('sine'),source};
    }
    const ctx=driveAudio.ctx;
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,unlockDrive,{capture:true});
function muteDrive(){
    if(driveAudio)driveAudio.master.setTargetAtTime(0,driveAudio.ctx.currentTime,.018);
}
$('sound').onclick=()=>{
    enabled=!enabled;audioLabel();
    try{localStorage.vesperAudio=enabled?'on':'off'}catch(e){}
    if(enabled)unlockDrive();else muteDrive();
};
function mixDrive(){
    if(!driveAudio || !enabled)return;
    const {ctx,master,motor,whine,wind,siren}=driveAudio;
    const now=ctx.currentTime,v=groundSpeed();
    function mix(channel,gain,hz){
        channel.gain.setTargetAtTime(gain,now,.08);channel.freq.setTargetAtTime(hz,now,.053);
    }
    master.setTargetAtTime(.72,now,.055);
    mix(motor,.043+.041*motion.thrust,(44+v*1.14)*Math.sqrt(1560/activeHull().kg));
    mix(whine,.008+.00019*v,115+v*3.86+motion.thrust*44);
    mix(wind,v*.0014,320+v*15);
    mix(driveAudio.slip,.14*motion.slide*clamp(Math.abs(motion.lateral)/20,0,1),700+v*33);
    const danger=run?.active?clamp(1-run.gap/86,0,1):cityPatrol.target?clamp(1-cityPatrol.range/165,0,1):0;
    mix(siren,danger*.069,656+Math.sin(time*7.3)*190);
}
function soundFX(type){
    if(!driveAudio || !enabled)return;
    const fx={echo:['triangle',1450,91,.58,.18],go:['triangle',133,1220,.38,.15],gate:['sine',530,1370,.18,.1],
        finish:['sine',170,1130,.65,.16],miss:['triangle',195,98,.24,.14],boost:[null,2200,240,.49,.21],hit:[null,580,80,.23,.49],
        caught:['triangle',280,53,.81,.2],escape:['sine',280,920,.47,.12],alert:['sine',456,816,.3,.11]};
    const [wave,start,end,len,volume]=fx[type],a=driveAudio.source(wave),now=driveAudio.ctx.currentTime;
    a.freq.setValueAtTime(start,now);a.freq.exponentialRampToValueAtTime(end,now+len);
    a.gain.setValueAtTime(0,now);a.gain.linearRampToValueAtTime(volume,now+.009);a.gain.exponentialRampToValueAtTime(.0001,now+len);
    a.osc.stop(now+len);
}
