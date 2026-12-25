const panel=$('panel'),terminal=$('terminal');
let offers=[], garageOpen=false;
function openTerminal(garage=false){
    if(flight || docking)return;
    suspendFlight();
    $('menu').hidden=true;
    terminal.hidden=false;document.body.classList.add('in-panel');
    garageOpen=garage;
    offers=career.job?[career.job]:offersAt(pos,yaw);
    drawTerminal();
}
function drawTerminal(){
    $('orders').classList.toggle('chosen',!garageOpen);
    $('garage').classList.toggle('chosen',garageOpen);
    $('balance').textContent=career.credits+' кр.';
    panel.replaceChildren();
    if(garageOpen)showGarage();
    else showJobs();
    drawChart();
}
function action(html,style,fn){
    const button=document.createElement('button');
    button.className=style;
    button.innerHTML=html;
    button.onclick=fn;
    panel.appendChild(button);
    return button;
}
function showGarage(){
    $('mapCaption').innerHTML='Курьерский аэрокар<strong>Vesper S–01</strong>Доставок: '+career.deliveries;
    for(const item of equipment){
        const level=career[item.key],price=prices[level];
        const description=Math.round(item.stat(level))+(price?' → '+Math.round(item.stat(level+1)):'')+' '+item.unit;
        const btn=action('<em>'+(price?price+' кр.':'МАКС.')+'</em><strong>'+item.name+' · '+level+'/3</strong><span>'+description+'</span>','',()=>{
            if(upgrade(item.key)){save();drawTerminal()}
        });
        btn.disabled=!price || career.credits<price;
    }
    panel.insertAdjacentHTML('beforeend','<p>Нажмите на улучшение для покупки. В спринте действует заводская настройка.</p>');
}
function showJobs(){
    if(!offers.length){
        panel.textContent='Рядом нет доступных заказов. Попробуйте другой район.';
        $('mapCaption').textContent='Свободный полёт';
        return;
    }
    const job=career.job,from=offers[0].from;
    $('mapCaption').innerHTML=(job && job.loaded?'Получатель':'Пункт выдачи')+'<strong>'+(currentStop()||from).name+'</strong>Высота '+(currentStop()||from).y+' м';

    const help='<p>Подлетите к маяку над крышей, снизьте скорость до 64 км/ч и нажмите «Посадка».</p>';
    if(job){
        panel.innerHTML='<small>'+(job.loaded?'В ПУТИ':'К ПУНКТУ ВЫДАЧИ')+'</small><h2>'+job.title+'</h2>'+
            '<p>'+job.from.name+' → '+job.to.name+'<br>Оплата '+job.pay+' кр.'+
            (job.bonus?(job.damaged?' · Премия потеряна':' + '+job.bonus+' кр. без ударов'):'')+'</p>'+help;
        action('Продолжить рейс','primary',resumeFlight);
        action('Отказаться от заказа','danger',()=>{
            if(!confirm('Прервать рейс без оплаты?'))return;
            career.job=null;save();openTerminal();
        });
        return;
    }
    panel.innerHTML='<h2>Выберите рейс</h2>';
    for(const option of offers){
        const long=!!option.bonus;
        action('<em>'+option.pay+' кр.</em><small>'+(long?'02　ХРУПКИЙ':'01　БЛИЖНИЙ')+'</small><strong>'+option.title+'</strong><span>'+
            option.to.name+'　/　'+option.meters+' м'+(long?'　+'+option.bonus+' кр. без ударов':'')+'</span>',long?'long':'short',()=>{
            career.job=option;
            message=0;save();resumeFlight();
            notify('Заберите груз · '+option.from.name);
        });
    }
    panel.insertAdjacentHTML('beforeend',help);
}
// Plot actual blocks and pickup / destination positions in a north-up map.
function drawChart(){
    const map=$('map'),c=map.getContext('2d');
    const w=map.clientWidth,h=map.clientHeight;
    map.width=w*2;map.height=h*2;c.scale(2,2);
    c.fillStyle='#0c2032';c.fillRect(0,0,w,h);
    if(garageOpen){drawCar(c,w,h);return}
    const stops=[pos,...offers.flatMap(o=>[o.from,o.to])];
    const xs=stops.map(p=>p.x),zs=stops.map(p=>p.z);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    const scale=Math.min((w-65)/(maxX-minX+100),(h-110)/(maxZ-minZ+100),.48);
    const X=x=>w/2+(x-(minX+maxX)/2)*scale;
    const Z=z=>(h-65)/2+(z-(minZ+maxZ)/2)*scale;
    // Keep work bounded if the pilot has flown far away from an active order.
    if(scale>.045){
        const cx=Math.floor((minX+maxX)/200),cz=Math.floor((minZ+maxZ)/200);
        const r=Math.ceil(Math.max(w,h)/scale/200)+1;
        for(let i=cx-r;i<=cx+r;i++)for(let j=cz-r;j<=cz+r;j++){
            const b=block(i,j);
            if(!b.water){
                c.fillStyle=b.port?'#23515b':b.h>100?'#274054':'#172f46';
                c.fillRect(X(b.x-b.w/2),Z(b.z-b.d/2),b.w*scale,b.d*scale);
            }
        }
    }
    function line(a,b,color){
        c.beginPath();c.moveTo(X(a.x),Z(a.z));c.lineTo(X(b.x),Z(b.z));
        c.strokeStyle=color;c.lineWidth=2;c.stroke();
    }
    function badge(p,text,color){
        c.beginPath();c.arc(X(p.x),Z(p.z),12,0,Math.PI*2);
        c.fillStyle=color;c.fill();c.fillStyle='#021525';c.textAlign='center';c.font='bold 12px monospace';
        c.fillText(text,X(p.x),Z(p.z)+4);
    }
    for(const job of offers)line(job.from,job.to,job.bonus?'#ff8aaa':'#74ffdd');
    if(offers.length){
        c.setLineDash([3,5]);line(pos,currentStop()||offers[0].from,'#ffeab7');
        badge(offers[0].from,'H','#ffe188');
    }
    for(const job of offers)badge(job.to,job.bonus?'02':'01',job.bonus?'#ff98b3':'#75ffe1');
    c.translate(X(pos.x),Z(pos.z));c.rotate(yaw);
    c.fillStyle='white';c.shadowColor='#080a22';c.shadowBlur=6;
    c.beginPath();c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.fill();
}
function drawCar(c,w,h){
    // Pixel-art side profile of the courier's hovercar.
    const u=Math.min(w/82,(h-70)/36);
    c.translate(w/2,(h-65)/2);c.scale(u,u);
    function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
    const mint='#70ffee',metal='#617c99',dark='#0a1126',red='#ff5385';
    for(let i=-16;i<=16;i+=4)rect(-38,i,76,.14,'#204052');
    for(let i=-36;i<=36;i+=4)rect(i,-16,.14,32,'#204052');
    c.shadowBlur=12;c.shadowColor=mint;
    rect(-24,10,13,1,mint);rect(14,10,12,1,mint);c.shadowBlur=0;
    rect(-28,0,57,6,dark);rect(-26,-6,16,7,metal);rect(-23,-5,12,6,dark);
    rect(-11,-6,22,6,metal);rect(-8,-9,16,5,metal);rect(-6,-8,13,4,'#47a3c2');
    rect(-5,-7,7,4,'#184668');rect(3,-8,1,6,dark);rect(7,-6,4,3,mint);
    rect(10,-4,5,3,metal);rect(-29,-2,49,6,'#bec9d7');rect(19,-1,10,5,'#beccdd');
    rect(-30,1,61,4,metal);rect(-29,4,58,2,dark);rect(-9,0,15,4,'#ef566f');
    rect(-8,-1,2,6,'#fb9571');rect(-14,3,31,1,dark);
    for(const x of [-25,13]){
        rect(x+2,1,10,8,dark);rect(x,3,14,5,dark);rect(x+2,4,10,2,metal);
        rect(x+4,4,6,1,mint);rect(x+1,8,12,1,mint);
    }
    rect(-31,-1,5,2,red);rect(25,0,6,1,mint);rect(-28,-9,1,7,metal);rect(-28,-10,1,1,red);
}
$('dispatch').onclick=$('desk').onclick=$('orders').onclick=()=>openTerminal();
$('garage').onclick=()=>openTerminal(true);
$('close').onclick=resumeFlight;
window.addEventListener('resize',()=>{if(!terminal.hidden)drawChart()});
