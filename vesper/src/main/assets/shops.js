// The glass and door frames sit in front of a recessed, separately sampled interior.
function makeArcade(){
    const stores=[
        ['K O I','RAMEN  •  24 H','#ff5e43','#ffbd6e'],
        ['NEXUS','TECH  /  REPAIR','#43f4eb','#859eff'],
        ['SORA','COFFEE   +   TEA','#ff8aaf','#ffdb95'],
        ['夜市','NIGHT  MARKET','#b585ff','#75ebff']
    ];
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
    canvas.width=1024;canvas.height=1024;
    function rect(x,y,w,h,fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}
    function text(str,x,y,size,color){
        g.fillStyle=color;g.font='900 '+size+'px sans-serif';g.textAlign='center';g.fillText(str,x,y);
    }
    for(let i=0;i<4;i++){
        const [name,subtitle,neon,tone]=stores[i];
        g.save();g.translate(0,i*256);
        // Left half of each row contains the back wall.
        const wall=g.createLinearGradient(0,0,0,256);
        wall.addColorStop(0,'#1c1a31');wall.addColorStop(.38,tone);
        wall.addColorStop(.88,'#2c2034');wall.addColorStop(1,'#101125');
        rect(0,0,512,256,wall);
        for(let x=0;x<512;x+=18)rect(x,52,1,132,'#07192744');
        for(let shelf=0;shelf<3;shelf++){
            const y=122+26*shelf;
            for(let x=20;x<490;x+=10){
                const k=(x*31+shelf*17+i*11)%23,h=7+k*.46;
                rect(x,y-h,8,h,[neon,'#1c2638','#374255',tone,'#8e4642'][k%5]);
                rect(x+1,y-h+3,6,2,'#ffefe59a');
            }
            rect(0,y,512,5,'#352837');rect(0,y+5,512,1,tone);
        }
        for(let x=48;x<512;x+=84){
            rect(x-1,58,2,34,'#130f29');
            g.shadowBlur=18;g.shadowColor=tone;
            rect(x-14,84,28,8,'#fff7dd');g.shadowBlur=0;
        }
        rect(0,179,512,61,'#282437');rect(0,182,512,3,neon);
        for(let x=28;x<500;x+=54){
            rect(x,198,30,7,'#111627');rect(x+13,202,4,36,'#111627');
            rect(x+4,236,22,4,'#101122');
        }
        // Right half is a transparent overlay. The texture stores straight alpha.
        g.translate(512,0);
        const trim='#0b1021';
        rect(0,0,512,68,trim);rect(0,7,512,2,neon);
        rect(0,63,512,4,neon);rect(0,68,512,176,'#0c18294f');
        g.shadowBlur=13;g.shadowColor=neon;
        text(name,134,48,44,neon);text(subtitle,356,42,18,'#fff4d7');
        g.shadowBlur=0;
        for(const x of [0,83,165,245,325,405,492])rect(x,66,5,186,trim);
        rect(0,68,18,188,trim);rect(493,68,19,188,trim);
        rect(15,100,480,4,trim);rect(0,239,512,17,trim);
        rect(0,250,512,2,'#373547');rect(90,110,66,49,'#212238');
        text('OPEN',123,141,16,neon);
        rect(253,166,4,31,'#ccd5dc');rect(313,166,4,31,'#ccd5dc');
        for(let k=0;k<8;k++)rect(408,110+k*6,84,2,'#233040a1');
        g.restore();
    }
    const atlas=new T.CanvasTexture(canvas);
    atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return atlas;
}
