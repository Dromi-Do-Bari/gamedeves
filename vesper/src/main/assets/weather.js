// Embedded data URLs keep texture uploads same-origin in the offline WebView.
const artwork={},loadedArt=new Set();
function cityMap(key,url){
    const map=new T.TextureLoader().load(url,()=>{loadedArt.add(key);progressBoot('Загружаем город　'+loadedArt.size+' / 5');finishBoot()},undefined,bootFail);
    map.wrapS=T.RepeatWrapping;
    map.anisotropy=Math.min(2,renderer.capabilities.getMaxAnisotropy());
    artwork[key]={value:map};
}
const weatherNames=['Авто','Закат','Ливень','Ночь'];
let weather=0;
try{weather=Number(localStorage.vesperSky)|0}catch(e){}
if(!weatherNames[weather])weather=0;
const climate={
    daylight:{value:1},rainfall:{value:.44},storm:{value:0},
    solar:{value:new T.Vector3(.24,.18,-1).normalize()}
};
function forecast(dt,snap=false){
    // A passing cloud front dims the sun before the downpour reaches the street.
    const cycle=time*Math.PI/144;
    const squall=weather===0?T.MathUtils.smoothstep(Math.sin(cycle-.58),.05,.96):+(weather===2);
    const day=weather===0?T.MathUtils.smoothstep(Math.cos(cycle),-.8,.75):+(weather!==3);
    const fade=snap?1:1-Math.exp(-dt*1.65);
    const approach=(slot,v)=>slot.value+=(v-slot.value)*fade;
    approach(climate.daylight,day);
    approach(climate.storm,squall);
    approach(climate.rainfall,weather===1?.06:weather===3?.67:.34+squall*.66);
}
function showForecast(){
    $('weather').textContent='Погода · '+weatherNames[weather];
}
$('weather').onclick=()=>{
    weather=(weather+1)%weatherNames.length;
    try{localStorage.vesperSky=weather}catch(e){}
    showForecast();forecast(0,true);
};
showForecast();
const climateGLSL=`
uniform float daylight,storm,rainfall;
uniform vec3 solar;
uniform sampler2D sunset,river;
float sunlightPower(){return daylight*(1.-storm*.955);}
vec3 mistColor(vec3 ray){
    vec3 base=mix(vec3(.145,.055,.255),vec3(.245,.321,.55),daylight);
    float facing=max(0.,dot(ray,solar));
    base=mix(base,vec3(.205,.26,.475),storm*.86);
    // Warm light from the docks hangs below the cloud layer.
    float skyline=max(0.,1.-abs(ray.y-.025)*3.1);
    base+=mix(vec3(.31,.062,.141),vec3(.118,.05,.06),daylight)*skyline*skyline;
    float cube=facing*facing*facing;
    // Broad scattered light fades to a tighter warm lobe around the sun.
    float lobe=cube*cube;
    return base+lobe*(sunlightPower()*vec3(.65,.293,.123)*(1.+.39*lobe*lobe)
                     +storm*vec3(.105,.058,.094));
}
float extinction(float d,float y){
    // Integrate an exponential layer along the sightline. Use its continuous
    // horizontal limit for nearly level flight and clamp below sea level.
    float a=max(0.,cameraPosition.y)*.019;
    float b=max(0.,y)*.019;
    float layer=abs(a-b)<.04?exp(-.5*(a+b)):(exp(-a)-exp(-b))/(b-a);
    float density=.00062+.0024*layer+storm*(.00115+.0065*layer);
    return 1.-exp(-max(0.,d-5.)*(density+d*.00000265));
}
vec3 environment(vec3 r,vec3 world){
    vec2 uv=vec2(atan(r.x,-r.z)*.159155+.12,asin(clamp(r.y,-1.,1.))*.31831+.5);
    uv.x+=dot(world.xz,vec2(.00091,.00077));
    uv.y=.48+(uv.y-.5)*.51;
    return texture2D(river,uv).rgb;
}
`;
