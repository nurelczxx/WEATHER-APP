const $=id=>document.getElementById(id);
let place={name:"Бишкек",latitude:42.8746,longitude:74.5698,source:"default"};
let lastWeather=null;
let favorites=JSON.parse(localStorage.getItem("weatherFavorites")||"[]");
const codes={0:["Ясно","☀️"],1:["Преимущественно ясно","🌤️"],2:["Переменная облачность","⛅"],3:["Облачно","☁️"],45:["Туман","🌫️"],48:["Туман","🌫️"],51:["Морось","🌦️"],53:["Морось","🌦️"],55:["Сильная морось","🌧️"],61:["Небольшой дождь","🌦️"],63:["Дождь","🌧️"],65:["Сильный дождь","🌧️"],71:["Небольшой снег","🌨️"],73:["Снег","❄️"],75:["Сильный снег","❄️"],80:["Кратковременный дождь","🌦️"],81:["Ливень","🌧️"],82:["Сильный ливень","⛈️"],95:["Гроза","⛈️"],96:["Гроза с градом","⛈️"],99:["Гроза","⛈️"]};
function weather(code){return codes[code]||["Переменная облачность","⛅"]}
function setStatus(t){$("status").textContent=t}
function saveFavorites(){localStorage.setItem("weatherFavorites",JSON.stringify(favorites));renderFavorites()}
function renderFavorites(){
  const el=$("favoritesList");
  if(!favorites.length){el.innerHTML='<span class="empty-favorites">Пока нет сохранённых городов</span>';return}
  el.innerHTML=favorites.map((f,i)=>`<button class="favorite-city" data-index="${i}" type="button">${escapeHtml(f.name)} <span class="remove" aria-label="Удалить">×</span></button>`).join("");
  el.querySelectorAll(".favorite-city").forEach(b=>b.addEventListener("click",e=>{
    const index=Number(b.dataset.index);
    if(e.target.classList.contains("remove")){favorites.splice(index,1);saveFavorites();return}
    place={...favorites[index],source:"favorite"};loadWeather();
  }));
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function updateFavoriteButton(){
  const saved=favorites.some(f=>f.name===place.name&&Math.abs(f.latitude-place.latitude)<.01&&Math.abs(f.longitude-place.longitude)<.01);
  $("favoriteBtn").classList.toggle("active",saved);
  $("favoriteBtn").textContent=saved?"♥ В избранном":"♡ Добавить в избранное";
}
function clothingAdvice(c,d,i){
  const t=c.apparent_temperature??c.temperature_2m,wind=c.wind_speed_10m||0;
  const rain=d.hourly.precipitation_probability[i]??0,code=c.weather_code;
  let advice=t< -10?"Очень холодно: наденьте тёплую зимнюю куртку, шапку, шарф и утеплённую обувь.":
    t<0?"Морозно: подойдут зимняя куртка, тёплый свитер, шапка и перчатки.":
    t<8?"Прохладно: лучше надеть тёплую куртку или пальто, свитер и закрытую обувь.":
    t<16?"Свежо: подойдут лёгкая куртка или ветровка и удобная закрытая обувь.":
    t<23?"Комфортно: выбирайте лёгкую кофту или джемпер; можно взять дополнительный слой на вечер.":
    "Тепло: подойдут футболка и лёгкая одежда из дышащей ткани.";
  if(wind>=25)advice+=" На улице ветрено — добавьте ветровку.";
  if(rain>=40||[51,53,55,61,63,65,80,81,82,95,96,99].includes(code))advice+=" Возможны осадки — возьмите зонт или непромокаемую куртку.";
  if([71,73,75].includes(code))advice+=" Возможен снег — выбирайте тёплую обувь с нескользящей подошвой.";
  $("clothingAdvice").textContent=advice;
}
async function findCity(name){
  setStatus("Ищем город…");
  try{
    const r=await fetch("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(name)+"&count=1&language=ru&format=json");
    const d=await r.json();
    if(!d.results||!d.results.length){setStatus("Город не найден.");return}
    const c=d.results[0];place={name:c.name,latitude:c.latitude,longitude:c.longitude,source:"search"};loadWeather();
  }catch(e){setStatus("Ошибка поиска. Проверьте интернет.")}
}
async function useMyLocation(){
  if(!navigator.geolocation){setStatus("Геолокация не поддерживается браузером.");return}
  setStatus("Определяем местоположение…");
  navigator.geolocation.getCurrentPosition(async pos=>{
    const {latitude,longitude}=pos.coords;
    place={name:"Моё местоположение",latitude,longitude,source:"gps"};
    try{
      const r=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=ru&format=json`);
      const d=await r.json();if(d.results?.[0])place.name=d.results[0].name;
    }catch(e){}
    loadWeather();
  },err=>setStatus(err.code===1?"Разрешите доступ к местоположению в настройках браузера.":"Не удалось определить местоположение."),{enableHighAccuracy:false,timeout:10000});
}
async function loadWeather(){
  $("city").textContent=place.name;setStatus("Загружаем прогноз…");
  $("locationLabel").textContent=place.source==="gps"?"📍 Ваше местоположение":"Погода для выбранного города";
  try{
    const url=`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&forecast_days=2&timezone=auto`;
    const r=await fetch(url);if(!r.ok)throw Error();const d=await r.json();lastWeather=d;render(d);setStatus("Данные обновлены");updateFavoriteButton();
  }catch(e){setStatus("Не удалось загрузить погоду. Попробуйте позже.")}
}
function render(d){
  const c=d.current,[desc,icon]=weather(c.weather_code);
  $("date").textContent=new Intl.DateTimeFormat("ru-RU",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
  $("description").textContent=desc;$("temperature").textContent=Math.round(c.temperature_2m);$("weatherIcon").textContent=icon;
  $("wind").textContent=Math.round(c.wind_speed_10m);$("humidity").textContent=c.relative_humidity_2m+"%";
  const i=Math.max(0,d.hourly.time.findIndex(t=>t>=c.time));$("rain").textContent=(d.hourly.precipitation_probability[i]??0)+"%";
  clothingAdvice(c,d,i);
  const cards=[];
  for(let n=i;n<Math.min(i+6,d.hourly.time.length);n++){
    const h=new Date(d.hourly.time[n]).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    cards.push(`<article class="hour"><time>${h}</time><div class="icon">${weather(d.hourly.weather_code[n])[1]}</div><strong>${Math.round(d.hourly.temperature_2m[n])}°</strong></article>`);
  }
  $("hours").innerHTML=cards.join("");
  const vals=d.hourly.temperature_2m.slice(i,i+12),min=Math.min(...vals)-2,max=Math.max(...vals)+2;
  const pts=vals.map((v,n)=>[12+n*576/(vals.length-1),125-(v-min)/(max-min||1)*105]);
  const line=pts.map((p,n)=>(n?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
  $("chart").innerHTML=`<path d="${line}" fill="none" stroke="#aaa" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
}
$("searchForm").addEventListener("submit",e=>{e.preventDefault();const v=$("cityInput").value.trim();if(v)findCity(v)});
$("locationBtn").addEventListener("click",useMyLocation);
$("favoriteBtn").addEventListener("click",()=>{
  const index=favorites.findIndex(f=>f.name===place.name&&Math.abs(f.latitude-place.latitude)<.01&&Math.abs(f.longitude-place.longitude)<.01);
  if(index>=0)favorites.splice(index,1);
  else favorites.push({name:place.name,latitude:place.latitude,longitude:place.longitude});
  saveFavorites();updateFavoriteButton();
});
renderFavorites();updateFavoriteButton();loadWeather();
