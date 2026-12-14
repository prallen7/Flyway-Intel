let atlas,layer,windRevision=0;
const readings=new Map();
const windPoints=()=>active&&!spots.some(s=>same(s,active))?[active,...spots]:spots.slice();
const windKey=s=>s.lat+','+s.lon;
function overview(){
 const bounds=windPoints().map(s=>[s.lat,s.lon]);
 if(bounds.length)atlas.fitBounds(bounds,{padding:[65,54],maxZoom:16,animate:false});
}
async function readWind(s){
 const key=windKey(s), now=Date.now(), old=readings.get(key);
 if(old&&now-old.time<600000)return old.result;
 const result=(async()=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
 const query=new URLSearchParams({latitude:s.lat,longitude:s.lon,current:'wind_speed_10m,wind_direction_10m',wind_speed_unit:'mph',timeformat:'unixtime'});
 const response=await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:controller.signal});
 if(!response.ok)throw Error();
 const {current:c}=await response.json();
 const speed=c.wind_speed_10m, angle=c.wind_direction_10m;
 if(!Number.isFinite(speed)||!Number.isFinite(c.time)||(speed>=0.5&&!Number.isFinite(angle)))throw Error();
 return {speed,angle,time:new Date(c.time*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',timeZoneName:'short'})};
 }catch{if(readings.get(key)?.time===now)readings.delete(key);return null}
 finally{clearTimeout(timer)}
 })();
 readings.set(key,{time:now,result});
 return result;
}
function paintWind(){
 const ticket=++windRevision;
 if(!atlas||!$('winds').open)return;
 layer.clearLayers();
 const points=windPoints();
 $('windList').textContent=points.length?'':'Save a spot or choose a location above to see wind here.';
 const queue=points.map(s=>{
 const selected=same(s,active);
 const row=document.createElement('button');
 row.className='windRow'+(selected?' chosen':'');
 const title=document.createElement('span'),detail=document.createElement('small');
 title.textContent=(selected?'✓ ':'')+s.name;
 row.append(title,detail);$('windList').append(row);
 const badge=document.createElement('div');
 badge.className='badge'+(selected?' chosen':'');
 const mark=L.marker([s.lat,s.lon],{title:s.name,alt:s.name,zIndexOffset:selected?1000:0,icon:L.divIcon({html:badge,className:'windIcon',iconSize:[96,46],iconAnchor:[48,46]})}).addTo(layer);
 row.onclick=()=>{choose(s.name,s.lat,s.lon);atlas.setView([s.lat,s.lon],16);};
 mark.on('click',row.onclick);
 function update(w){
 const moving=w&&w.speed>=0.5;
 const arrow=moving?'<i style="transform:rotate('+(w.angle+180)+'deg)">↑</i> ':'';
 const label=w===undefined?'Loading…':!w?'No data':moving?Math.round(w.speed)+' mph '+compass(w.angle):'Calm';
 badge.innerHTML='<b>'+esc(s.name)+'</b>'+arrow+label;
 detail.innerHTML=arrow+(moving?Math.round(w.speed)+' mph from '+compass(w.angle):label)+(w?' · '+esc(w.time):'');
 mark.getElement().setAttribute('aria-label',s.name+' '+detail.textContent);
 }
 update();
 return async()=>{const w=await readWind(s);if(ticket===windRevision)update(w)};
 });
 async function worker(){while(queue.length&&ticket===windRevision)await queue.shift()()}
 for(let i=0;i<4;i++)worker();
}
$('winds').ontoggle=()=>{
 if(!$('winds').open)return;
 if(!atlas){
 atlas=L.map('windMap',{minZoom:3,maxZoom:19}).setView([34.7,-86.6],8);
 L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'<a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Esri, Maxar, Earthstar Geographics & partners</a>'})
 .on('tileerror',()=>$('windError').textContent='Some imagery unavailable. Use the spot list below.').addTo(atlas);
 layer=L.layerGroup().addTo(atlas);
 }
 atlas.invalidateSize();overview();paintWind();
};
$('allSpots').onclick=overview;
$('reloadWind').onclick=()=>{readings.clear();paintWind()};
setInterval(()=>{if(!document.hidden&&$('winds').open)paintWind()},600000);
