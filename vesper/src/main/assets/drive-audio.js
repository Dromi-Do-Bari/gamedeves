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
            wind:source(),siren:source('sine'),source};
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
    const now=ctx.currentTime,v=Math.abs(speed);
    function mix(channel,gain,hz){
        channel.gain.setTargetAtTime(gain,now,.08);channel.freq.setTargetAtTime(hz,now,.053);
    }
    master.setTargetAtTime(run?.phase==='result'?0:.72,now,.055);
    mix(motor,.043+.041*motion.thrust,44+v*1.14);
    mix(whine,.008+.00019*v,115+v*3.86+motion.thrust*44);
    mix(wind,v*.0014,320+v*15);
    const danger=!run && cityPatrol.target?clamp(1-cityPatrol.target.at.distanceTo(pos)/165,0,1):run?.active?clamp(1-run.gap/114,0,1):run?.phase==='intro' && run.shot>3.64 && run.shot<5.12?.7:0;
    mix(siren,danger*.069,656+Math.sin(time*7.3)*190);
}
function raceSound(type){
    if(!driveAudio || !enabled)return;
    const fx={wreck:[null,4400,53,1.42,.88],pass:[null,270,1620,.53,.18],boost:[null,2200,240,.49,.21],hit:[null,580,80,.23,.49],gate:['sine',580,1170,.16,.13],
        go:['triangle',245,750,.29,.15],caught:['triangle',280,53,.81,.2],finish:['sine',280,920,.47,.12],alert:['sine',456,816,.3,.11]};
    const [wave,start,end,len,volume]=fx[type],a=driveAudio.source(wave),now=driveAudio.ctx.currentTime;
    a.freq.setValueAtTime(start,now);a.freq.exponentialRampToValueAtTime(end,now+len);
    a.gain.setValueAtTime(0,now);a.gain.linearRampToValueAtTime(volume,now+.009);a.gain.exponentialRampToValueAtTime(.0001,now+len);
    a.osc.stop(now+len);
}
