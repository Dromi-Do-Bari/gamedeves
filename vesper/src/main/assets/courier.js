// The career is saved together with the city, so an interrupted handoff
// can never leave a paid order on the player's manifest.
const career={credits:0,deliveries:0,motor:0,brakes:0,vertical:0,job:null};
const goods=['Плазменные ячейки','Семена для теплиц','Кассеты с архивом','Запчасти для дронов'];
const fragile=['Оптика для телескопа','Голографические линзы','Сердечник реактора','Живые кораллы'];
const equipment=[
    {key:'motor',name:'Двигатель',stat:n=>(58+7*n)*3.6,unit:'км/ч'},
    {key:'brakes',name:'Тормоза',stat:n=>58*58/(2*(90+30*n)),unit:'м со 209 км/ч'},
    {key:'vertical',name:'Подъёмники',stat:n=>35+8*n,unit:'м/с'}
];
const prices=[120,240,400];
function station(i,j){
    const b=block(i,j);
    return {x:b.x,y:b.h+7,z:b.z,name:names[b.type]+' · '+String(10+Math.floor(hash(i,j,250)*90))};
}
function offersAt(origin,angle){
    const stations=[];
    const i=Math.floor(origin.x/100), j=Math.floor(origin.z/100);
    // Prefer a nearby rooftop in front, avoiding a forced U-turn after accepting.
    for(let r=9;r<=36;r*=2){
        for(let x=i-r;x<=i+r;x++)for(let z=j-r;z<=j+r;z++){
            if(block(x,z).port)stations.push(station(x,z));
        }
        if(stations.length>=4)break;
        stations.length=0;
    }
    if(!stations.length)return [];
    const nearest=p=>Math.hypot(p.x-origin.x,p.z-origin.z,p.y-origin.y)
        -.34*((p.x-origin.x)*Math.sin(angle)-(p.z-origin.z)*Math.cos(angle));
    stations.sort((a,b)=>nearest(a)-nearest(b));
    const from=stations.shift(), offers=[];
    for(const long of [false,true]){
        const ideal=long?680:300;
        const distance=p=>Math.hypot(p.x-from.x,p.z-from.z);
        const cost=p=>Math.abs(distance(p)-ideal)+(p.name===from.name?100:0)
            +hash(p.x,p.z,career.deliveries+19)*130;
        stations.sort((a,b)=>cost(a)-cost(b));
        const to=stations.shift(), meters=Math.round(distance(to));
        offers.push({from,to,meters,loaded:false,damaged:false,
            title:(long?fragile:goods)[career.deliveries%goods.length],
            pay:Math.max(120,70+10*Math.round(meters/50)),bonus:long?90:0});
    }
    return offers;
}
function currentStop(){
    const job=career.job;
    return job && (job.loaded?job.to:job.from);
}
function landingAdvice(p,speed){
    const stop=currentStop();
    const d=Math.hypot(p.x-stop.x,p.z-stop.z);
    const vertical=stop.y-p.y;
    if(d>32)return d<85?'Подлетите ближе':null;
    if(vertical>1)return 'Поднимитесь на '+Math.ceil(vertical)+' м';
    if(vertical< -42)return 'Снизьтесь на '+Math.ceil(-vertical-42)+' м';
    if(Math.abs(speed)*3.6>64)return 'Тормозите до 64 км/ч';
    return '';
}
function settleOrder(){
    const job=career.job;
    if(!job || !job.loaded)return 0;
    const total=job.pay+(job.damaged?0:job.bonus);
    career.credits+=total;
    career.deliveries++;
    career.job=null;
    return total;
}
function upgrade(key){
    const price=prices[career[key]];
    if(!price || career.credits<price)return false;
    career.credits-=price;
    career[key]++;
    return true;
}
