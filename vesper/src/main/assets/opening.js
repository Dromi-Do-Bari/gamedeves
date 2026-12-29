// The prologue has its own shot clock. Keep the pilot, the flight simulation,
// the pursuit AI and the autosave parked throughout the sequence.
const opening=(()=>{
    const layer=$('coldOpen'),rig=new T.Group(),target=new T.Vector3();
    const length=14.5,finishZ=-185,level=56;
    let active=false,held=false,elapsed=0,fromMenu=false,home=null;
    let arch,hangar,double,patrol,scanner,flash,jets;
    const profile={v:0,load:0,danger:0,rush:false};
    const labels=[
        ['02:17　/　СЕКТОР 03','ВЕРФИ'],
        ['73.1 FM　/　СТУДИЯ МИРЫ','АНГАР 07']
    ];
    // Paint the physical sign, scan bars and two matching registrations once.
    // These are world-space meshes, so the lens can pass under the finish line.
    function lettering(parent,text,w,h,y,z,color,base){
        const board=document.createElement('canvas');
        board.width=512;board.height=Math.round(512*h/w);
        const pen=board.getContext('2d');
        pen.fillStyle=base;pen.fillRect(0,0,board.width,board.height);
        pen.fillStyle=color;pen.textAlign='center';pen.textBaseline='middle';
        pen.font='italic 1000 '+Math.round(board.height*.93)+'px system-ui';
        pen.fillText(text,256,board.height*.46,482);
        const map=new T.CanvasTexture(board);
        map.colorSpace=T.SRGBColorSpace;
        const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
        sign.position.set(0,y,z);parent.add(sign);
        return sign;
    }
    function props(parent,build){
        const parts=[];
        build((x,y,z,w,h,d,c,roll=0)=>parts.push([x,y,z,w,h,d,c,roll]));
        const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),parts.length);
        const item=new T.Object3D(),color=new T.Color();
        parts.forEach(([x,y,z,w,h,d,c,roll],i)=>{
            item.position.set(x,y,z);item.scale.set(w,h,d);item.rotation.z=roll;item.updateMatrix();
            mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,color.setHex(c));
        });
        parent.add(mesh);
    }
    function build(){
        scene.add(rig);
        const dark=0x100f27,steel=0x302a48,cyan=0x53fff2,red=0xff2866,gold=0xfaff52;
        arch=new T.Group();arch.position.set(0,level,finishZ);rig.add(arch);
        props(arch,box=>{
            for(const s of [-1,1]){
                const x=s*10;
                box(x,0,0,1.1,21,2.1,dark);
                box(x-s*.6,0,0,.2,21,2.2,cyan);
                box(x,0,1.08,.32,20,.12,red);
                box(s*8.15,5.1,0,.55,5.1,1.6,steel,-s*.7);
                for(let j=0;j<9;j++)box(x,j*2.35-9,1.17,.82,.22,.2,cyan,s*.47);
                for(let i=0;i<17;i++){
                    const z=i*11;
                    box(s*9.25,-2.55,z,.15,.13,7.6,i%3?cyan:red);
                    box(s*9.25,-2.4,z,.3,.85,.39,steel);
                }
            }
            box(0,7.45,0,21,3.8,2,dark);
            box(0,9.42,0,21,.18,2.1,red);
            box(0,5.52,0,21,.16,2.1,gold);
            for(let i=0;i<28;i++)box((i-13.5)*.75,6+.67*(i%2),1.04,.75,.66,.12,0xfffcf6);
        });
        lettering(arch,'В Е Р Ф И    /    Ф И Н И Ш',18,1.8,8.15,1.1,'#ecff57','#150d2a');
        scanner=new T.Mesh(new T.PlaneGeometry(19,15),new T.MeshBasicMaterial({
            transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xff3279
        }));
        scanner.position.y=-2;arch.add(scanner);
        double=craft.clone();jets=double.children.slice(0,2);
        double.geometry=hulls[1];
        double.material=new T.ShaderMaterial({
            uniforms:{...wetUniforms,livery:{value:new T.Vector3(2.5,.075,.29)},power:{value:1.38},braking:{value:0}},
            vertexShader:craft.material.vertexShader,fragmentShader:craft.material.fragmentShader
        });
        // Handle the central third jet separately from the two factory nozzles.
        props(double,box=>{
            box(0,1.21,2.6,4.78,.11,.58,dark);
            box(0,1.28,2.74,4.85,.055,.23,red);
            for(const s of [-1,1]){
                box(s*1.52,.83,2.53,.1,1.04,.56,steel,s*.28);
                box(s*2.32,1.24,2.5,.13,.55,1.03,gold);
            }
            box(0,-.52,3.25,.84,.68,1.06,dark);
            box(0,-.52,3.81,.61,.43,.13,red);
            box(0,-.52,3.93,.36,.25,.44,0xfff8ba);
        });
        flash=plumes[0].clone();flash.position.set(0,-.52,4.7);double.add(flash);
        lettering(double,'V–731',1.14,.36,.1,3.78,'#150929','#ffff91');
        rig.add(double);
        patrol=[cruiser.clone(),cruiser.clone()];rig.add(...patrol);
        hangar=new T.Group();hangar.position.set(0,70,-58);rig.add(hangar);
        props(hangar,box=>{
            box(0,-1.7,0,20,1.2,19,dark);
            for(let i=-5;i<=5;i++)box(i*1.7,-1.09,0,1.63,.1,18.86,steel);
            for(const s of [-1,1]){
                box(s*3.1,-1.02,0,.09,.04,18.9,gold);
                box(s*9.8,-1.1,0,.21,.23,19,cyan);
                for(let j=-4;j<=4;j++)box(s*4,-1,j*2,1.45,.06,.26,cyan);
                box(s*8.25,2.1,-8.2,.88,7,1,dark);
                box(s*7.78,2.1,-8.2,.11,6.65,1.1,red);
                box(s*6.8,-.52,-8,1.87,1.17,1.5,0x453445);
                box(s*6.8,.12,-8,1.87,.1,1.5,gold);
            }
            box(0,5.9,-8.2,17.4,.74,1.2,dark);
            box(0,5.46,-8.2,16,.09,1.13,cyan);
        });
        lettering(hangar,' 73.1   //   ON AIR ',8,1.23,5.93,-7.55,'#ff4979','#100920');
        // Hang the matching plate above the parked craft's central diffuser.
        lettering(hangar,'V–731',.99,.29,.12,3.12,'#150929','#ffff91');
    }
    function start(menu=false){
        if(active || run || radio.home || lesson.active || cityPatrol.target)return;
        if(!rig.parent)build();
        home={time,weather,seed,rainWind,fov:camera.fov,rush:resolveEdges.uniforms.rush.value,
            brightness:wetUniforms.clearSun.value,exposed};
        fromMenu=menu;active=true;held=false;elapsed=0;
        paused=true;release();stopSpeech();resetPacing();
        document.body.classList.add('paused');
        $('menu').hidden=$('notice').hidden=$('continueOpening').hidden=true;
        layer.hidden=false;$('shutter').style.opacity=1;
        $('skipOpening').focus({preventScroll:true});
        seed=731;time=0;weather=3;forecast(0,true);
        generate(0,-2);updateLights();
        cell='';patrolRoot.visible=effectsRoot.visible=false;
        rig.visible=true;rig.add(strobes);
        prev=performance.now();
    }
    function pause(){
        if(!active || held)return;
        held=true;muteDrive();resetPacing();$('continueOpening').hidden=false;
        $('continueOpening').focus({preventScroll:true});
    }
    function resume(){
        if(!active || !held)return;
        held=false;prev=performance.now();resetPacing();
        $('continueOpening').hidden=true;unlockDrive();
        if(elapsed>=.36 && elapsed<4.53)say('fm',elapsed-.36);
        if(elapsed>=7.32 && elapsed<13.01)say('first',elapsed-7.32);
    }
    function finish(skipped=true){
        if(!active)return;
        active=held=false;rig.visible=false;layer.hidden=true;stopSpeech();
        patrolRoot.add(strobes);strobes.count=0;patrolLight(null);
        ({seed,time,weather,rainWind,exposed}=home);
        camera.fov=home.fov;camera.updateProjectionMatrix();followSnap=true;
        resolveEdges.uniforms.rush.value=home.rush;wetUniforms.clearSun.value=home.brightness;
        forecast(0,true);cell='';updateDistrict();
        career.prologue=1;save();
        if(!fromMenu)resumeFlight();
        radio.open('',true,skipped?'first':'check');
    }
    function aim(x,y,z,at,dx,dy,dz,lens,roll){
        camera.position.set(x,y,z);
        target.set(at.x+dx,at.y+dy,at.z+dz);
        camera.lookAt(target);camera.rotateZ(roll);
        camera.fov=lens;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    }
    function compose(t){
        const parked=t>=10.47;
        const u=Math.min(t,7.18),z=finishZ+(7.18-u)*38-10*(Math.max(0,u-5.12)**2-2.06**2)
            -Math.max(0,t-7.18)*15;
        const x=1.9*Math.sin(.94*t),y=level+.48*Math.cos(t*1.7);
        craft.visible=hangar.visible=parked;
        double.visible=arch.visible=!parked;
        const power=parked?.12:t<5.12?.86:1.55;
        craft.material.uniforms.power.value=power;craft.material.uniforms.braking.value=0;
        for(const plume of jets){
            plume.scale.y=power*(1.9+.08*Math.sin(time*35));
            plume.position.z=3.28+plume.scale.y*.5;
        }
        flash.scale.y=power*2.3;flash.position.z=3.96+flash.scale.y*.5;
        double.position.set(x,y,z);double.rotation.set(.019*Math.sin(t*1.7),.048*Math.cos(t*.94),-.15*Math.sin(t*.94),'YXZ');
        scanner.material.opacity=.06+.52*Math.exp(-((t-7.18)**2)*75);
        for(let i=0;i<2;i++){
            const unit=patrol[i],s=i?1:-1;
            unit.visible=!parked;
            unit.position.set(x+s*(4.6+.7*Math.sin(t*2)),y+.8+Math.sin(2*t+i),z+9+4*i+Math.max(0,t-5)*4);
            unit.rotation.set(.04,-s*.04,s*.095*Math.cos(t*2),'YXZ');
        }
        patrolLight(patrol[0]);strobes.count=0;
        if(!parked){
            for(const unit of patrol)addStrobes(unit,false);
            uploadPrefix(strobes.instanceMatrix,strobes.count);uploadPrefix(strobes.instanceColor,strobes.count);
        }
        profile.rush=!parked;profile.load=power;profile.v=parked?0:t>=7.18?15:38+Math.max(0,u-5.12)*20;
        profile.danger=parked?0:t<3?.28:t<7.3?.74:.18;
        if(t<3.12){
            aim(-10+2.7*t,y+35-9*t,z+38-5*t,double.position,0,0,-12,56,-.11+.03*t);
        }else if(t<5.12){
            const q=(t-3.12)/2;
            aim(x+5.9-3.3*q,y+.12+.72*q,z-4.9-3*q,double.position,.75,.05,1,39-.8*q,.083);
        }else if(t<7.53){
            const q=(t-5.12)/2.41;
            aim(x-2+2*q,y+1.25+.8*q,z+6.6+5*q,double.position,0,.66,-4,52+16*q,-.09+.15*q);
        }else if(!parked){
            const q=(t-7.53)/2.94;
            aim(x+3.45-2.4*q,y+.55+.13*q,z+6.9-.76*q,double.position,-1.15,.18,1.1,36+3*q,-.05);
        }else{
            const q=(t-10.47)/(length-10.47),a=-.05-.97*q;
            craft.position.copy(hangar.position);craft.position.y+=Math.sin(t*3)*.06;
            craft.rotation.set(0,0,0);
            for(const plume of plumes){plume.scale.y=.25;plume.position.z=3.4}
            const r=6.5+4.4*q;
            aim(Math.sin(a)*r,70.6+2.15*q,-58+Math.cos(a)*r,hangar.position,-.3,0,1.8-2*q,38+5*q,.035-.065*q);
        }
    }
    function overlay(t){
        const dock=t>=10.47,words=labels[+dock];
        $('slate').hidden=t>2.9 && t<11.38;
        instrument('slateLabel',words[0]);instrument('slateTitle',words[1]);
        $('reader').hidden=t<7.66 || dock;
        instrument('caption',t<.36?'':t<3.1?'Ты на волне семьдесят три и один.':t<4.53?'У микрофона Мира.':
            t<7.32?'':t<10.55?'Только что на Верфях финишировал твой борт.':t<13.01?'Вот только я вижу тебя из окна.':'');
        const fade=clamp(Math.max(1-t/.48,1-(length-t)/.55),0,1);
        $('shutter').style.opacity=fade;
    }
    function frame(delta){
        const dt=clamp(delta,0,.12),last=elapsed;
        elapsed+=dt;
        if(elapsed>=length){finish(false);return}
        time=elapsed;
        compose(elapsed);overlay(elapsed);
        mixDrive(false,profile);
        if(last<.36 && elapsed>=.36)say('fm');
        if(last<5.12 && elapsed>=5.12)soundFX('boost');
        if(last<7.18 && elapsed>=7.18)soundFX('gate');
        if(last<7.32 && elapsed>=7.32)say('first');
        if(last<10.47 && elapsed>=10.47)playClip('tune',.14);
        vehicles();renderCity(dt);
    }
    $('skipOpening').onclick=()=>finish();
    $('continueOpening').onclick=resume;
    return {get active(){return active},get held(){return held},get elapsed(){return elapsed},get speed(){return profile.v},start,pause,resume,finish,frame};
})();
