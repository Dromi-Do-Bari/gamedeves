"""Read back the actual instance, bloom and depth-clipped scatter paths in WebGL2."""
import os
from playwright.sync_api import sync_playwright
from vesper_start import enter


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 320})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        localStorage.vesperLesson='skip';localStorage.vesperQuality='0'""")
    page.goto(os.getenv('VESPER_URL', 'http://127.0.0.1:8765/'), timeout=90000)
    enter(page)
    stats = page.evaluate("""()=>{
        function check(ok,msg){if(!ok)throw Error(msg)}
        function energy(rt){
            const data=new Uint8Array(rt.width*rt.height*4);
            renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,data);
            let total=0;
            for(let i=0;i<data.length;i+=4)total+=data[i]+data[i+1]+data[i+2];
            return total;
        }
        check(reliefReady===2,'relief readiness');
        for(const map of [artwork.baseMap,artwork.reliefMap])
            check(map.value.image.width===512 && map.value.image.height===512,'material atlas');
        reset();clearPatrol();weather=2;forecast(0,true);keys.KeyW=true;
        for(let i=0;i<108;i++)advance(.1);
        renderer.info.autoReset=false;
        const draw=()=>{renderer.info.reset();frame(prev+1000/60);return renderer.info.render.calls};
        const full=draw(),programs=renderer.info.programs.length;
        check(cityPatrol.wave===3 && cityPatrol.crew.length===3,'storm pursuit');
        for(const batch of [towers,decks]){
            const g=batch.geometry,a=g.attributes;
            check(g.isInstancedBufferGeometry && g.instanceCount>0,'city draw');
            let stride=0;
            for(const attr of [a.center0,a.span,a.spec]){
                check(attr.isInstancedBufferAttribute && attr.count>=g.instanceCount,'capacity');
                stride+=attr.itemSize*attr.array.BYTES_PER_ELEMENT;
            }
            check(stride===28,'compact instance bytes');
        }
        let signs=0;
        for(const {i,j,ad} of activeTiles)if(ad){
            check(outlines[((j&15)*16+(i&15))*4+3]===9+ad,'reflected sign');
            signs++;
        }
        const beams=shaftGeometry.instanceCount;
        check(beams>0 && beams<=shaftCapacity && signs>0 && litAir.value,'light population');
        check(energy(softA)>0 && energy(shaftLight)>0,'empty light pass');
        const reducedWidth=colorFrame.width;
        scale=.88;applyViewport();draw();
        check(extract.uniforms.extent.value.x===colorFrame.viewport.z/reducedWidth,'bloom bounds');
        scale=.64;applyViewport();
        const reduced=draw();
        check(!litAir.value && !shaftGeometry.instanceCount && !resolveEdges.uniforms.cityLight.value,'lean');
        scale=1;applyViewport();draw();
        check(litAir.value && resolveEdges.uniforms.cityLight.value,'recovery');
        check(programs===renderer.info.programs.length,'quality recompile');
        // A ray normal to a poster must return that very texel, not the
        // reflected horizon. The neighbouring pixel looks through the
        // material shader at two different levels of rain.
        const tile=activeTiles.find(t=>t.ad),b=tile.b,side=Math.sign(tile.ad);
        const probe=target();probe.setSize(2,1);
        const fixture=new T.ShaderMaterial({
            uniforms:{...wetUniforms,
                start:{value:new T.Vector3(b.x,b.h*.58,b.z+side*44)},
                dir:{value:new T.Vector3(0,0,-side)},poster:{value:Math.abs(tile.ad)-1}},
            vertexShader:resolveEdges.vertexShader,
            fragmentShader:climateGLSL+skylineGLSL+reliefGLSL+`
                uniform vec3 start,dir;uniform float poster;
                void main(){
                    if(gl_FragCoord.x<1.){
                        vec3 actual=traceDistrict(start,dir,vec3(0.),.1);
                        vec2 at=(vec2(mod(poster,2.),floor(poster*.5))+.5)*vec2(.5,.25);
                        float t=44.-skylineAt(floor(start.xz*.01)).y-1.33;
                        vec3 want=textureLod(neon,at,1.4+.012*t).rgb*1.52;
                        gl_FragColor=vec4(abs(want-actual),1.);
                    }else{
                        Finish dry=readFinish(vec2(0.,1.),vec2(.25),0.);
                        Finish wet=readFinish(vec2(0.,1.),vec2(.25),1.);
                        gl_FragColor=vec4(dry.rough,wet.rough,0.,1.);
                    }
                }`
        });
        screenQuad.material=fixture;
        renderer.setRenderTarget(probe);renderer.render(passScene,screenCamera);
        const pixels=new Uint8Array(8);
        renderer.readRenderTargetPixels(probe,0,0,2,1,pixels);
        check(Math.max(...pixels.slice(0,3))<5 && pixels[3]===255,'wrong reflected poster '+pixels);
        check(pixels[4]>pixels[5] && pixels[5]>0,'roughness under rain '+pixels);
        probe.dispose();fixture.dispose();screenQuad.material=resolveEdges;
        // Fix a crosswise cone ten metres away. Cover it with an opaque plane
        // at two metres, then move that plane behind the full volume.
        const sceneTest=new T.Scene(),eye=new T.PerspectiveCamera(60,2,.4,100);
        const wall=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshBasicMaterial());
        sceneTest.add(wall);
        const a=shaftGeometry.attributes;
        shaftGeometry.instanceCount=1;
        a.origin.setXYZW(0,-5,0,-10,.6);
        a.axis.setXYZW(0,1,0,0,10);
        a.dye.setXYZW(0,.15,.44,.72,.18);
        for(const attr of [a.origin,a.axis,a.dye])uploadPrefix(attr,1);
        function measure(z){
            wall.position.z=z;
            renderer.setRenderTarget(colorFrame);renderer.render(sceneTest,eye);
            renderer.info.reset();scatterLight(eye,colorFrame);
            check(renderer.info.render.calls===1,'shaft batching');
            return energy(shaftLight);
        }
        const hidden=measure(-2),partial=measure(-10),visible=measure(-25);
        check(!hidden && partial>0 && partial<visible,'depth clipping '+[hidden,partial,visible]);
        check(renderer.getContext().getError()===0,'WebGL');
        return {full,reduced,beams,signs,hidden,partial,visible};
    }""")
    print(stats)
    assert not errors, errors[:2]
    browser.close()
