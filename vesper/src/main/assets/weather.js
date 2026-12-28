// Embedded data URLs keep texture uploads same-origin in the offline WebView.
const artwork={},loadedArt=new Set();
function cityMap(key,url){
    const map=new T.TextureLoader().load(url,()=>loadedArt.add(key));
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
    vec3 base=mix(vec3(.054,.095,.21),vec3(.207,.355,.52),daylight);
    float facing=max(0.,dot(ray,solar));
    base=mix(base,vec3(.17,.28,.36),storm*.8);
    float cube=facing*facing*facing;
    return base+sunlightPower()*(cube*cube)*vec3(.76,.344,.122);
}
float extinction(float d,float y){
    float layer=exp(-max(0.,y-8.)*.012);
    return 1.-exp(-d*((.00065+.00185*layer)*(1.+2.8*storm)+d*.0000025));
}
vec3 environment(vec3 r,vec3 world){
    vec2 uv=vec2(atan(r.x,-r.z)*.159155+.12,asin(clamp(r.y,-1.,1.))*.31831+.5);
    uv.x+=dot(world.xz,vec2(.00091,.00077));
    uv.y=.48+(uv.y-.5)*.51;
    return texture2D(river,uv).rgb;
}
`;
