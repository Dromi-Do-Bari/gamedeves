import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':800,'height':380},has_touch=True,is_mobile=True)
 errors=[]
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.goto(os.getenv('VESPER_URL','http://127.0.0.1:8765/'))
 t.evaluate("freeFlight()")
 t.wait_for_function('window.suspendFlight && cell!=""',timeout=45000)
 c=t.context.new_cdp_session(t)
 def touch(kind,points):
    c.send("Input.dispatchTouchEvent",dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,x,y in points]))
 gas=(2,718,309)
 touch('Start',[(1,146,265)])
 touch('Start',[(1,146,265),gas])
 touch('Move',[(1,172,244),gas])
 touch('Move',[(1,178,239),gas])
 t.wait_for_function("turn>0 && lift>0 && speed>0")
 print(t.evaluate('[turn,lift,speed,originX,originY]'))
 assert t.evaluate('turn>0 && lift>0 && speed>0')
 touch('End',[])
 assert t.evaluate('turn===0 && lift===0 && !pedals.size && wheel.hidden')
 touch('Start',[(3,357,198)])
 assert t.evaluate('originX===357 && originY===198')
 touch('Cancel',[])
 touch('Start',[(4,620,323)])
 print(t.evaluate("""()=>{
 if(!pedals.has('brake') || !wheel.hidden) throw Error('brake');
 speed=45;for(let i=0;i<11;i++)drive(.05);
 if(speed!==0)throw Error('stop');
 for(let i=0;i<10;i++)drive(.05);
 if(speed>=0)throw Error('reverse');
 return speed;
 }"""))
 touch('End',[])
 print(t.evaluate("""()=>{
 suspendFlight();let before=localStorage.vesper2;
 toggleRace();elapsed=38.6;
 for(const ring of course){pos.fromArray(ring);move(0)}
 if(!paused||flight||best!==38.6||before!==localStorage.vesper2)throw Error('finish');
 return $('status').textContent
 }"""))
 assert not errors,errors
 b.close()
